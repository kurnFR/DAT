import { changeView, worklist } from "./worklist.ts";
import { integrationStatus } from "./integrations.ts";
import { notices } from "./notices.ts";
import { questions } from "./questions.ts";
import { toolsCenter } from "./tool-policy.ts";
import { settingsCenter } from "./v2-settings.ts";
import { demoPickerEnabled } from "./demo-mode.ts";
import { allowed, principal, report, live } from "./reporting.ts";
import { themeSimulator } from "./demo-accounts.ts";
import { preferences, themeSettings, simulatorInbox } from "./appearance.ts";
import { releaseCommand, resultFile, optedIn } from "./release.ts";
import { review } from "./review.ts";
import { stamp, validateArtifact } from "./evidence.ts";
import { current, recordReceipt } from "./intake.ts";
import {
  closeSession,
  sessionKey,
  startDemo,
  challenge,
  credential,
  local,
  federated,
  session,
} from "./identity.ts";
import { matches, envelope } from "./signatures.ts";
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { administer, enroll } from "./standalone.ts";
import { config, digest, tx, standalone } from "./db.ts";
import { allSamples } from "./fixtures.ts";
import {
  check,
  Problem,
  inbox,
  directory,
  drafts,
  detail,
  download,
  submitSource,
  submitDraft,
  saveDraft,
  requestCorrection,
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
  (standalone ? "dat_local_session=" : "dat_session=") +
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
export async function handle(req: Request) {
  try {
    const cfg = config();
    const url = new URL(req.url);
    const path = url.pathname;
    const post = req.method === "POST";
    const source = post && path === "/api/v1/integrations/proposals";
    let expectedOrigin = cfg.origin;
    check(req.method === "GET" || post, 405, "Metode tidak didukung");
    const demo = demoPickerEnabled();
    if (path === "/api/demo/start")
      check(post && demo, 404, "Demo tidak tersedia.");
    if (demo) {
      const host = req.headers.get("host")?.toLowerCase();
      if (host === "localhost:3200") expectedOrigin = "http://localhost:3200";
      check(
        host === new URL(expectedOrigin).host,
        403,
        "Buka demo di http://127.0.0.1:3200 atau http://localhost:3200.",
      );
    }
    if (standalone) {
      check(
        !source &&
          !path.startsWith("/api/federation/") &&
          !path.startsWith("/api/samples/") &&
          path !== "/api/credential" &&
          path !== "/api/consent",
        404,
        "Layanan tidak tersedia",
      );
      // Keep each loopback name paired with its own browser origin.
      const host = req.headers.get("host")?.toLowerCase();
      if (host === "localhost:3210") expectedOrigin = "http://localhost:3210";
      check(
        host === new URL(expectedOrigin).host,
        403,
        "Host tidak valid. Buka DAT di http://127.0.0.1:3210 atau http://localhost:3210.",
      );
    }
    if (post && !source)
      check(
        req.headers.get("origin") === expectedOrigin,
        403,
        "Origin tidak valid",
      );
    if (!post && path === "/api/health") {
      await tx((db) => db.query("SELECT id FROM proposals LIMIT 0"));
      return json({ ok: true, mode: standalone ? "standalone" : "synthetic" });
    }
    const token = req.headers
      .get("cookie")
      ?.match(
        standalone
          ? /(?:^|;\s*)dat_local_session=([a-f0-9]{64})(?:;|$)/
          : demo
            ? /(?:^|;\s*)dat_session=((?:(?:demo|themes)\.)?[a-f0-9]{64})(?:;|$)/
            : /(?:^|;\s*)dat_session=([a-f0-9]{64})(?:;|$)/,
      )?.[1];
    if (path === "/api/demo/start") {
      const input = await body(req);
      return await tx(async (db) => {
        const next = await startDemo(db, input);
        if (token) await closeSession(db, sessionKey(token), "REPLACED");
        return json({ ok: true }, 200, cookie(next));
      });
    }
    if (
      standalone &&
      post &&
      (path === "/api/enroll" || path === "/api/activate")
    ) {
      const input = await body(req);
      return await tx(async (db) => {
        const result = await enroll(db, input, path === "/api/activate");
        if (result.id) {
          if (token) await closeSession(db, sessionKey(token), "REPLACED");
          return json(
            { id: result.id },
            200,
            cookie(await session(db, result.id)),
          );
        }
        return json(result);
      });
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
      const raw = await read(req, 32768);
      const time = req.headers.get("x-dat-time") ?? "";
      check(
        /^\d{10}$/.test(time) &&
          Math.abs(Date.now() / 1000 - Number(time)) <= 300 &&
          matches(
            "INTAKE",
            envelope(key, time, raw.toString()),
            req.headers.get("x-dat-signature") ?? "",
          ),
        401,
        "Tanda tangan sumber ditolak",
      );
      const input = JSON.parse(raw.toString());
      return await tx(async (db) => {
        const actor = (
          await db.query(
            users + "WHERE u.id='DEMO' AND u.active FOR SHARE OF u",
          )
        ).rows[0];
        check(actor);
        await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1,1))", [
          key,
        ]);
        const recordHash = digest(
          typeof input?.sourceRecordId === "string"
            ? input.sourceRecordId.trim()
            : "",
        );
        await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1,2))", [
          recordHash,
        ]);
        await db.query("SAVEPOINT intake");
        try {
          const pinned = await db.query(
            `SELECT i.id FROM integration_incidents i LEFT JOIN reconciliation r ON i.id=r.incident
            WHERE (i.key_hash=$1 OR i.record_hash=$3) AND i.status=422 AND r.incident IS NULL AND i.request_hash<>$2
             AND NOT EXISTS(SELECT FROM receipts WHERE actor='DEMO' AND operation='SOURCE' AND key=$4) LIMIT 1`,
            [digest(key), digest(raw), recordHash, key],
          );
          check(!pinned.rowCount, 409, "Perubahan menunggu rekonsiliasi");
          const result = await submitSource(db, actor, key, input);
          return json(result, result.replay ? 200 : 201);
        } catch (e) {
          const problem =
            (e as { code?: string }).code === "23505"
              ? new Problem(409, "Identitas sudah terdaftar")
              : e;
          if (!(
            problem instanceof Problem && [409, 422].includes(problem.status)
          ))
            throw e;
          await db.query("ROLLBACK TO SAVEPOINT intake");
          const incident = (
            await db.query(
              "INSERT INTO integration_incidents(request_hash,key_hash,status,reason,record_hash) VALUES($1,$2,$3,$4,$5) RETURNING id",
              [
                digest(raw),
                digest(key),
                problem.status,
                problem.message,
                recordHash,
              ],
            )
          ).rows[0];
          return json(
            { error: problem.message, incidentId: incident.id },
            problem.status,
          );
        }
      });
    }
    if (post && path === "/api/credential") {
      const input = await body(req);
      await tx((db) => credential(db, input));
      return json({ ok: true });
    }
    if (post && path === "/api/federation/challenge") {
      const input = await body(req);
      const { nonce, browser } = await tx((db) => challenge(db, input));
      return json(
        { nonce },
        200,
        "dat_challenge=" +
          browser +
          "; HttpOnly; SameSite=Strict; Path=/api/federation; Max-Age=120",
      );
    }
    if (
      post &&
      (path === "/api/login" || path === "/api/federation/complete")
    ) {
      const input = await body(req);
      const browser =
        req.headers
          .get("cookie")
          ?.match(/(?:^|;\s*)dat_challenge=([a-f0-9]{64})(?:;|$)/)?.[1] ?? "";
      return await tx(async (db) => {
        const identity =
          path === "/api/login"
            ? { id: await local(db, input), via: undefined }
            : await federated(db, input, browser);
        if (!identity?.id)
          return json(
            { error: "Akun atau kredensial tidak sesuai. Coba lagi nanti." },
            401,
          );
        // Successful identity replacement also ends the previous browser's stream.
        if (token) await closeSession(db, sessionKey(token), "REPLACED");
        return json(
          { id: identity.id },
          200,
          cookie(await session(db, identity.id, identity.via)),
        );
      });
    }
    check(token, 401, "Silakan masuk kembali");
    const sid = sessionKey(token);
    if (post && path === "/api/logout") {
      // Delete directly instead of upgrading two concurrent shared session locks.
      await tx((db) => closeSession(db, sid, "LOGOUT"));
      return json({ ok: true }, 200, cookie(""));
    }
    if (demo && sid.startsWith("themes:")) {
      check(
        (path === "/api/inbox" && !post) || path === "/api/theme-settings",
        403,
        "Administrator demo hanya dapat mengatur tema.",
      );
      const input = post ? await body(req) : undefined;
      return await tx(async (db) => {
        check(
          (
            await db.query(
              "SELECT digest FROM demo_theme_sessions WHERE digest=$1 AND expires_at>clock_timestamp() FOR SHARE",
              [sid],
            )
          ).rowCount,
          401,
          "Sesi berakhir",
        );
        return json(
          path === "/api/inbox"
            ? await simulatorInbox(db)
            : await themeSettings(db, themeSimulator, input),
        );
      });
    }
    if (!post && path === "/api/dashboard/stream") return await live(req, sid);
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
    const evidence = post && path.match(/^\/api\/evidence\/([0-9a-f]{48})$/);
    const thread = path.match(/^\/api\/proposals\/([^/]+)\/clarifications$/);
    const workspace = post && path.match(/^\/api\/proposals\/([^/]+)\/review$/);
    const receive = post && path.match(/^\/api\/proposals\/([^/]+)\/receive$/);
    const raw =
      post && path !== "/api/logout"
        ? await read(
            req,
            isDraft
              ? 10600000
              : standalone && evidence
                ? 26000000
                : evidence || workspace || thread
                  ? 3000000
                  : 32768,
          )
        : null;
    const result = await tx(async (db) => {
      const user = await principal(db, sid);
      if (path === "/api/theme-settings")
        return json(
          await themeSettings(
            db,
            user,
            post ? JSON.parse(raw!.toString()) : undefined,
          ),
        );
      if (path === "/api/integration-status") {
        check(!post, 405, "Metode tidak didukung");
        return json(await integrationStatus(db, user));
      }
      const notice = path.match(/^\/api\/notices(?:\/([a-f0-9]{64}))?$/);
      if (notice) {
        check(!post, 405, "Metode tidak didukung");
        return json(await notices(db, user, notice[1]));
      }
      if (path === "/api/review-tools")
        return json(
          await toolsCenter(
            db,
            user,
            post ? JSON.parse(raw!.toString()) : undefined,
          ),
        );
      if (thread) {
        const result = await questions(
          db,
          user,
          thread[1],
          post ? JSON.parse(raw!.toString()) : undefined,
        );
        return result.bytes
          ? binary({ bytes: result.bytes, filename: result.filename })
          : json(result);
      }
      if (path === "/api/review-settings")
        return json(
          await settingsCenter(
            db,
            user,
            post ? JSON.parse(raw!.toString()) : undefined,
          ),
        );
      if (standalone && path === "/api/admin")
        return json(
          await administer(
            db,
            user,
            post ? JSON.parse(raw!.toString()) : undefined,
          ),
        );
      if (user.role === "ADMIN") {
        check(standalone && !post);
        if (path === "/api/admin/proposals") return json(await inbox(db, user));
        const readOnly = path.match(
          /^\/api\/(proposals|files|admin\/book|admin\/final)\/([^/]+)$/,
        );
        if (readOnly) {
          const kind = readOnly[1],
            id = z.uuid().parse(readOnly[2]);
          await db.query(
            "INSERT INTO account_changes(administrator,action,target) VALUES($1,$2,$3)",
            [user.id, kind === "proposals" ? "VIEW" : "DOWNLOAD", id],
          );
          if (kind === "files") return binary(await download(db, user, id));
          if (kind === "proposals") {
            const item = await detail(db, user, id);
            const overview = (
              await db.query(
                `SELECT EXISTS(SELECT FROM books WHERE revision=$1) AS book,
             (SELECT json_agg(json_build_object('actor',actor,'event',event,'at',occurred_at) ORDER BY id)
              FROM review_events WHERE revision=$1 AND event IN ('RECEIVED','PRINTED','FORWARDED','DECIDED','REVOKED')) AS events,
             (SELECT reason FROM director_decisions WHERE revision=$1) AS reason`,
                [item.revision],
              )
            ).rows[0];
            return json({ ...item, overview });
          }
          const file = (
            await db.query(
              kind === "admin/book"
                ? "SELECT pdf,hash FROM books WHERE revision=$1"
                : "SELECT pdf,hash FROM approval_artifacts a WHERE revision=$1 AND NOT EXISTS(SELECT FROM approval_revocations WHERE revision=a.revision)",
              [id],
            )
          ).rows[0];
          check(
            file && digest(file.pdf) === file.hash,
            404,
            "Dokumen tidak tersedia.",
          );
          return binary({
            bytes: file.pdf,
            filename:
              (kind === "admin/book" ? "buku-" : "hasil-") + id + ".pdf",
          });
        }
        check(path === "/api/inbox");
        return json({ user, preferences: await preferences(db, user) });
      }
      if (path === "/api/preferences")
        return json(
          await preferences(
            db,
            user,
            post ? JSON.parse(raw!.toString()) : undefined,
          ),
        );
      if (!post && path === "/api/dashboard")
        return json(await report(db, user, url, false));
      if (post && path === "/api/dashboard/export") {
        z.strictObject({ confirmed: z.literal(true) }).parse(
          JSON.parse(raw!.toString()),
        );
        return Response.json(await report(db, user, url, true), {
          headers: {
            ...headers,
            "Content-Disposition": 'attachment; filename="DAT-report.json"',
          },
        });
      }
      const release =
        post && path.match(/^\/api\/proposals\/([^/]+)\/release$/);
      if (release)
        return json(
          await releaseCommand(
            db,
            user,
            release[1],
            JSON.parse(raw!.toString()),
          ),
        );
      if (!post && path.startsWith("/api/results/"))
        return binary(
          await resultFile(db, user, path.slice("/api/results/".length)),
        );
      if (post && path === "/api/consent") {
        check(["PIC", "MANAGER"].includes(user.role));
        const { enabled } = z
          .strictObject({ enabled: z.boolean() })
          .parse(JSON.parse(raw!.toString()));
        await db.query(
          "INSERT INTO messaging_consent(recipient,enabled) VALUES($1,$2)",
          [user.id, enabled],
        );
        return json({ enabled });
      }
      if (evidence)
        return json(await validateArtifact(db, user, evidence[1], raw!));
      if (receive) {
        check(user.role === "SECRETARY");
        const { revision, confirmed } = z
          .strictObject({ revision: z.uuid(), confirmed: z.literal(true) })
          .parse(JSON.parse(raw!.toString()));
        const head = await current(db, user, receive[1], revision);
        check(
          confirmed && !head.reason && !head.forwarded && !head.unlocked,
          409,
          "Revisi tidak aktif",
        );
        await recordReceipt(db, user, revision);
        return json({ ok: true });
      }
      if (workspace) {
        const output = await review(
          db,
          user,
          workspace[1],
          JSON.parse(raw!.toString()),
        );
        if (output.kind === "stamp") return output;
        if (output.kind === "json") return json(output.value);
        return new Response(new Uint8Array(output.bytes), {
          headers: {
            ...headers,
            "Content-Type":
              output.kind === "png" ? "image/png" : "application/pdf",
          },
        });
      }
      if (post && path === "/api/inbox/views")
        return json(await changeView(db, user, JSON.parse(raw!.toString())));
      if (!post && path === "/api/inbox") {
        const items = await inbox(db, user);
        return json({
          user,
          preferences: await preferences(db, user),
          reporting: await allowed(db, user),
          consent: await optedIn(db, user.id),
          items,
          worklist: await worklist(db, user, items),
          drafts: await drafts(db, user),
          people: await directory(db, user),
        });
      }
      if (!post && path.startsWith("/api/samples/")) {
        const s = (await allSamples()).find(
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
        /^\/api\/(proposals|files)\/([^/]+)(\/(?:verify|book|correction))?$/,
      );
      if (match) {
        const [, kind, id, action] = match;
        if (!post && !action)
          return kind === "files"
            ? binary(await download(db, user, id))
            : json(await detail(db, user, id));
        if (post && action === "/correction" && kind === "proposals")
          return json(
            await requestCorrection(db, user, id, JSON.parse(raw!.toString())),
          );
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
    if (result instanceof Response) return result;
    return json({
      outcome: "APPROVED",
      released: false,
      stamped: await stamp(result.revision),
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
