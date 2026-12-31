import { recordTemplate, templateId } from "./template-use.ts";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { type DB, digest } from "./db.ts";
import { type Actor, check, assignment, inbox, uuid } from "./intake.ts";
import { inspect } from "./fixtures.ts";
import { activeTools } from "./tool-policy.ts";

type Message = { text: string; by: string; at: string };
type FileRef = { name: string; hash: string };
export type Question = {
  id: string;
  revision: string;
  ask: Message;
  page: number;
  due: string;
  files: boolean;
  route?: Message & { recipient: string };
  reply?: Message & { file?: FileRef };
  closed?: Message;
  expired?: boolean;
};
export type Options = {
  maxOpen: number;
  template: string;
  files: boolean;
  hours: number;
};
const text = z.string().trim().min(3).max(900);
const ref = { revision: uuid, id: uuid };
const command = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("ASK"),
    template: templateId,
    revision: uuid,
    bookHash: z.string().length(64),
    page: z.int().positive(),
    text,
  }),
  z.strictObject({
    ...ref,
    action: z.literal("ROUTE"),
    text,
    role: z.enum(["PIC", "MANAGER"]),
  }),
  z.strictObject({
    ...ref,
    action: z.literal("REPLY"),
    text,
    file: z
      .strictObject({
        name: z.string().max(100),
        data: z.string().max(2800000),
      })
      .optional(),
  }),
  z.strictObject({ ...ref, action: z.literal("CLOSE"), text }),
  z.strictObject({ ...ref, action: z.literal("FILE") }),
]);
// Each update appends the full thread metadata. PDF bytes live in a separate
// immutable event and are only read on explicit, authorized download.
async function list(db: DB, revision: string): Promise<Question[]> {
  const res = await db.query(
    `SELECT DISTINCT ON (payload->>'id') payload FROM review_events WHERE revision=$1 AND event='CLARIFICATION' ORDER BY payload->>'id',id DESC`,
    [revision],
  );
  return res.rows
    .map((r) => r.payload)
    .sort((a, b) => a.ask.at.localeCompare(b.ask.at));
}
async function append(db: DB, user: Actor, q: Question) {
  await db.query(
    "INSERT INTO review_events(revision,actor,role,event,payload) VALUES($1,$2,$3,'CLARIFICATION',$4)",
    [q.revision, user.id, user.role, q],
  );
}
const pending = (q: Question) => !q.closed && !q.reply && !q.expired;
export async function openCount(db: DB, revision: string) {
  return (await list(db, revision)).filter(pending).length;
}
export async function expire(db: DB, user: Actor, revision: string) {
  for (const q of await list(db, revision))
    if (pending(q))
      await append(db, user, {
        ...q,
        expired: true,
        closed: {
          by: "DAT",
          text: "Ditutup otomatis saat keputusan dicatat.",
          at: new Date().toISOString(),
        },
      });
}
function view(q: Question, user: Actor) {
  if (user.role === "DIRECTOR" || user.role === "SECRETARY") return q;
  if (q.route?.recipient !== user.id) return;
  // Only the Secretary's explicit message and the recipient's own reply.
  return {
    id: q.id,
    revision: q.revision,
    ask: q.route,
    page: q.page,
    files: q.files,
    due: q.due,
    reply: q.reply?.by === user.id ? q.reply : undefined,
    closed:
      q.closed || (q.reply && q.reply.by !== user.id)
        ? { text: "Percakapan ditutup.", by: "DAT", at: "" }
        : undefined,
  };
}
export async function questions(
  db: DB,
  user: Actor,
  proposal: string,
  input?: unknown,
) {
  check(["SECRETARY", "DIRECTOR", "PIC", "MANAGER"].includes(user.role));
  const cmd = input === undefined ? null : command.parse(input);
  if (cmd)
    await db.query(
      "SELECT id FROM proposals WHERE id=$1 AND dept=$2 FOR UPDATE",
      [uuid.parse(proposal), user.dept],
    );
  const p = (await inbox(db, user, uuid.parse(proposal)))[0];
  check(p, 404, "Proposal tidak ditemukan.");
  const external = user.role === "PIC" || user.role === "MANAGER";
  const revision = cmd?.revision ?? p.revision;
  check(revision === p.revision, 409, "Muat ulang revisi aktif.");
  const all = await list(db, revision);
  const visible = () => all.map((q) => view(q, user)).filter(Boolean);
  if (!cmd) return { threads: visible() };
  if (cmd.action === "FILE") {
    const q = all.find((q) => q.id === cmd.id);
    const file = q && view(q, user)?.reply?.file;
    check(file, 404, "Lampiran tidak tersedia.");
    const data = (
      await db.query(
        "SELECT payload->>'data' AS data FROM review_events WHERE revision=$1 AND event='CLARIFICATION_FILE' AND payload->>'id'=$2",
        [revision, cmd.id],
      )
    ).rows[0]?.data;
    const bytes = Buffer.from(data ?? "", "base64");
    check(digest(bytes) === file.hash, 422, "Lampiran tidak utuh.");
    return { bytes, filename: file.name };
  }
  const active = (
    await db.query(
      `SELECT b.pages,b.hash FROM books b JOIN review_cases c ON c.revision=b.revision AND c.book_hash=b.hash WHERE c.revision=$1 AND NOT EXISTS(SELECT FROM director_decisions WHERE revision=$1)`,
      [revision],
    )
  ).rows[0];
  check(active, 409, "Klarifikasi tidak aktif.");
  const message = { text: cmd.text, by: user.id, at: new Date().toISOString() };
  if (cmd.action === "ASK") {
    check(user.role === "DIRECTOR");
    const s = (await activeTools(db, user)).settings;
    check(s.questions);
    check(
      cmd.bookHash === active.hash && cmd.page <= active.pages,
      409,
      "Periksa halaman buku.",
    );
    check(
      (
        await db.query(
          "SELECT FROM book_access WHERE actor=$1 AND revision=$2 AND book_hash=$3",
          [user.id, revision, cmd.bookHash],
        )
      ).rowCount,
      409,
      "Buka buku terlebih dahulu.",
    );
    check(
      all.filter(pending).length < s.maxOpen,
      409,
      "Batas pertanyaan terbuka tercapai.",
    );
    const q = {
      id: randomUUID(),
      revision,
      ask: message,
      page: cmd.page,
      files: s.files,
      due: new Date(Date.now() + s.hours * 3600000).toISOString(),
    };
    await recordTemplate(db, user, revision, "ASK", cmd.template, cmd.text);
    await append(db, user, q);
    all.push(q);
  } else {
    const q = all.find((q) => q.id === cmd.id);
    check(q && view(q, user), 404, "Pertanyaan tidak tersedia.");
    check(pending(q), 409, "Percakapan telah selesai.");
    if (cmd.action === "ROUTE") {
      check(user.role === "SECRETARY");
      check(!q.route, 409, "Pertanyaan sudah diteruskan.");
      await assignment(db, user, p.pic, p.manager);
      q.route = {
        ...message,
        recipient: cmd.role === "PIC" ? p.pic : p.manager,
      };
    } else if (cmd.action === "CLOSE") {
      check(user.role === "SECRETARY");
      q.closed = message;
    } else {
      check(
        user.role === "SECRETARY" ||
          (external && q.route?.recipient === user.id),
      );
      q.reply = message;
      if (cmd.file) {
        check(q.files);
        const bytes = Buffer.from(cmd.file.data, "base64");
        check(
          bytes.length <= 2097152 &&
            bytes.toString("base64") === cmd.file.data &&
            (await inspect({
              name: cmd.file.name,
              mime: "application/pdf",
              data: bytes,
            })) === "CLEAN",
          422,
          "Lampiran PDF tidak lolos pemeriksaan. Gunakan berkas uji yang diizinkan.",
        );
        q.reply.file = { name: cmd.file.name, hash: digest(bytes) };
        await db.query(
          "INSERT INTO review_events(revision,actor,role,event,payload) VALUES($1,$2,$3,'CLARIFICATION_FILE',$4)",
          [revision, user.id, user.role, { id: q.id, data: cmd.file.data }],
        );
      }
    }
    await append(db, user, q);
  }
  return { threads: visible() };
}
