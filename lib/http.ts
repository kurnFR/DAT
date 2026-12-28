import { randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { config, digest, passwordHash, tx, type DB } from "./db.ts";
import { fixtures } from "./fixtures.ts";
import {
  check,
  Problem,
  type Actor,
  inbox,
  directory,
  drafts,
  detail,
  download,
  submitSource,
  submitDraft,
  saveDraft,
} from "./intake.ts";
import { preview, verify } from "./book.ts";

const users =
  "SELECT u.id,u.name,u.dept,u.role,d.name AS department FROM users u JOIN departments d ON u.dept=d.id ";
const headers = {
  "cache-control": "private, no-store",
  "x-content-type-options": "nosniff",
};
const json = (value: unknown, status = 200, cookie?: string) =>
  Response.json(value, {
    status,
    headers: cookie ? { ...headers, "set-cookie": cookie } : headers,
  });
const cookie = (value: string) =>
  "dat_session=" +
  value +
  "; HttpOnly; SameSite=Strict; Path=/; Max-Age=" +
  (value ? 28800 : 0);
function binary(file: { filename: string; bytes: Buffer }) {
  return new Response(new Uint8Array(file.bytes), {
    headers: {
      ...headers,
      "Content-Type": "application/octet-stream",
      "Content-Disposition":
        "attachment; filename*=UTF-8''" +
        encodeURIComponent(file.filename).replaceAll("'", "%27"),
    },
  });
}
async function read(req: Request, limit: number) {
  const reader = req.body?.getReader();
  check(reader, 400, "Isi permintaan kosong");
  const chunks: Uint8Array[] = [];
  let n = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    n += value.length;
    if (n > limit) {
      await reader.cancel();
      throw new Problem(413, "Permintaan terlalu besar");
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}
async function body(req: Request) {
  return JSON.parse((await read(req, 32768)).toString());
}
async function login(db: DB, input: unknown) {
  const { id, password } = z
    .strictObject({ id: z.string().max(30), password: z.string().max(150) })
    .parse(input);
  const u = (
    await db.query(
      "SELECT *,locked_until>now() AS locked FROM users WHERE id=$1 AND active AND role<>'SOURCE' FOR UPDATE",
      [id],
    )
  ).rows[0];
  const denied = json(
    { error: "Akun atau kata sandi tidak sesuai. Coba lagi nanti." },
    401,
  );
  if (!u || u.locked) return denied;
  if (!timingSafeEqual(await passwordHash(password, u.salt), u.password_hash)) {
    await db.query(
      "UPDATE users SET failures=(failures+1)%5,locked_until=CASE WHEN failures>=4 THEN now()+interval '5 minutes' END WHERE id=$1",
      [id],
    );
    return denied;
  }
  const token = randomBytes(32).toString("hex");
  await db.query("UPDATE users SET failures=0,locked_until=NULL WHERE id=$1", [
    id,
  ]);
  await db.query(
    "INSERT INTO sessions VALUES($1,$2,now()+interval '8 hours')",
    [digest(token), id],
  );
  return json({ id }, 200, cookie(token));
}
export async function handle(req: Request) {
  try {
    const cfg = config();
    const url = new URL(req.url);
    const path = url.pathname;
    const post = req.method === "POST";
    const source = post && path === "/api/v1/integrations/proposals";
    check(req.method === "GET" || post, 405, "Metode tidak didukung");
    if (post && !source)
      check(
        req.headers.get("origin") === cfg.origin,
        403,
        "Origin tidak valid",
      );
    if (!post && path === "/api/health") {
      await tx((db) => db.query("SELECT id FROM proposals LIMIT 0"));
      return json({ ok: true, mode: "synthetic" });
    }
    const key = req.headers.get("idempotency-key") ?? "";
    if (source) {
      const token = req.headers.get("authorization") ?? "";
      check(
        timingSafeEqual(
          Buffer.from(digest(token)),
          Buffer.from(digest("Bearer " + cfg.token)),
        ),
        401,
        "Token ditolak",
      );
      const input = await body(req);
      return await tx(async (db) => {
        const actor = (
          await db.query(
            users + "WHERE u.id='DEMO' AND u.active FOR SHARE OF u",
          )
        ).rows[0];
        check(actor);
        const result = await submitSource(db, actor, key, input);
        return json(result, result.replay ? 200 : 201);
      });
    }
    if (post && path === "/api/login") {
      const input = await body(req);
      return await tx((db) => login(db, input));
    }
    const token = req.headers
      .get("cookie")
      ?.match(/(?:^|;\s*)dat_session=([a-f0-9]{64})(?:;|$)/)?.[1];
    check(token, 401, "Silakan masuk kembali");
    const sid = digest(token);
    // Bound the upload before opening the write transaction.
    const isDraft = post && path === "/api/drafts";
    if (isDraft)
      await tx(async (db) =>
        check(
          (
            await db.query(
              "SELECT 1 FROM sessions s JOIN users u ON u.id=s.actor WHERE s.digest=$1 AND s.expires_at>now() AND u.active AND u.role IN ('PIC','SECRETARY')",
              [sid],
            )
          ).rowCount,
        ),
      );
    const raw =
      post && path !== "/api/logout"
        ? await read(req, isDraft ? 10600000 : 32768)
        : null;
    return await tx(async (db) => {
      const user: Actor = (
        await db.query(
          users +
            "JOIN sessions s ON s.actor=u.id WHERE s.digest=$1 AND s.expires_at>now() AND u.active AND u.role<>'SOURCE' FOR SHARE OF u",
          [sid],
        )
      ).rows[0];
      check(user, 401, "Sesi berakhir");
      if (post && path === "/api/logout") {
        await db.query("DELETE FROM sessions WHERE digest=$1", [sid]);
        return json({ ok: true }, 200, cookie(""));
      }
      if (!post && path === "/api/inbox")
        return json({
          user,
          items: await inbox(db, user),
          drafts: await drafts(db, user),
          people: await directory(db, user),
        });
      if (!post && path.startsWith("/api/samples/")) {
        const s = (await fixtures()).find(
          (f) => path === "/api/samples/" + f.name,
        );
        check(s, 404, "Contoh tidak ditemukan");
        return binary({ filename: s.name, bytes: s.data });
      }
      if (isDraft) {
        const form = await new Response(new Uint8Array(raw!), {
          headers: { "Content-Type": req.headers.get("content-type") ?? "" },
        })
          .formData()
          .catch(() => {
            throw new Problem(400, "Form tidak valid");
          });
        const uploads = await Promise.all(
          form.getAll("files").map(async (f) => {
            check(typeof f !== "string", 400, "Berkas tidak valid");
            return {
              name: f.name,
              mime: f.type,
              data: Buffer.from(await f.arrayBuffer()),
            };
          }),
        );
        return json(
          await saveDraft(
            db,
            user,
            JSON.parse(String(form.get("fields"))),
            uploads,
          ),
        );
      }
      if (post && path === "/api/submit") {
        const result = await submitDraft(
          db,
          user,
          key,
          JSON.parse(raw!.toString()),
        );
        return json(result, result.replay ? 200 : 201);
      }
      const match = path.match(
        /^\/api\/(proposals|files)\/([^/]+)(\/(?:verify|book))?$/,
      );
      if (match) {
        const [, kind, id, action] = match;
        if (!post && !action)
          return kind === "files"
            ? binary(await download(db, user, id))
            : json(await detail(db, user, id));
        if (post && action === "/book" && kind === "proposals") {
          const book = await preview(db, user, id, JSON.parse(raw!.toString()));
          return new Response(new Uint8Array(book.pdf), {
            headers: {
              ...headers,
              "Content-Type": "application/pdf",
              "Content-Disposition": "inline",
              "X-Book-Hash": book.hash,
              "X-Book-Pages": String(book.pages),
              "X-Book-Ranges": JSON.stringify(
                book.manifest.map((e) => [e.first, e.last]),
              ),
            },
          });
        }
        if (post && action === "/verify" && kind === "proposals")
          return json(await verify(db, user, id, JSON.parse(raw!.toString())));
      }
      throw new Problem(404, "Tidak ditemukan");
    });
  } catch (e) {
    if (e instanceof Problem) return json({ error: e.message }, e.status);
    if (e instanceof SyntaxError || e instanceof z.ZodError)
      return json({ error: "Data tidak lengkap atau tidak valid." }, 400);
    if ((e as { code?: string }).code === "23505")
      return json({ error: "Identitas sudah terdaftar." }, 409);
    console.error(
      "DAT request failed",
      e instanceof Error ? e.name : "unexpected",
    );
    return json({ error: "Layanan belum tersedia. Coba kembali." }, 503);
  }
}
