import { z } from "zod";
import { standalone, type DB, digest } from "./db.ts";
import { check, type Actor } from "./intake.ts";
import {
  applies,
  evaluate,
  toolDefaults,
  type Publication,
  type Signing,
  type Rule,
  type ToolData,
} from "./review-tools.ts";
import type { Analysis } from "./assistance.ts";

const text = z.string().trim().max(100);
const day = z.union([z.literal(""), z.iso.date()]);
const rule = z.strictObject({
  dept: text,
  category: text,
  from: day,
  until: day,
  limit: z.int().min(0).max(999999999999999),
  discount: z.number().min(0).max(100).nullable(),
  required: text,
  forbidden: text,
  attachment: text,
});
const schema = z.strictObject({
  playbook: z.boolean(),
  rules: z.array(rule).max(12),
  questions: z.boolean(),
  maxOpen: z.int().min(1).max(10),
  hours: z.int().min(1).max(720),
  files: z.boolean(),
  template: z.string().trim().max(300),
  seal: z.strictObject({
    pad: z.boolean(),
    required: z.boolean(),
    custom: z.boolean(),
    text: z
      .string()
      .trim()
      .regex(/^[A-Z0-9 .-]{1,20}$/),
    color: z.enum(["Hijau", "Biru", "Hitam"]),
    position: z.enum(["Kiri", "Kanan"]),
    size: z.union([z.literal(14), z.literal(18), z.literal(22)]),
  }),
});
const inputSchema = z.strictObject({
  action: z.enum(["PREVIEW", "PUBLISH"]),
  version: z.string().regex(/^\d{1,18}$/),
  settings: schema,
  reason: z.string().trim().max(240),
  key: z.string().max(64).optional(),
});
const initial: Publication = {
  actor: "",
  at: "",
  version: "0",
  reason: "",
  settings: toolDefaults,
};
async function history(
  db: DB,
  actor: string,
  limit: number,
): Promise<Publication[]> {
  if (standalone)
    return (
      await db.query<Publication>(
        `SELECT id::text AS version,administrator AS actor,occurred_at AS at,target::jsonb->>'reason' AS reason,target::jsonb->'settings' AS settings FROM account_changes WHERE action='REVIEW_TOOLS' ORDER BY id DESC LIMIT $1`,
        [limit],
      )
    ).rows;
  const rows =
    (
      await db.query(
        "SELECT settings->'reviewTools' AS entries FROM presentation WHERE actor=$1",
        [actor],
      )
    ).rows[0]?.entries ?? [];
  return rows.slice(0, limit);
}
export async function activeTools(db: DB, user: Actor) {
  return (await history(db, user.id, 1))[0] ?? initial;
}
export async function toolsCenter(
  db: DB,
  user: Actor,
  input?: unknown,
): Promise<ToolData> {
  check(
    standalone
      ? user.role === "ADMIN"
      : ["SECRETARY", "DIRECTOR"].includes(user.role),
  );
  if (input === undefined) {
    const rows = await history(db, user.id, 30);
    return { current: rows[0] ?? initial, history: rows };
  }
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const errors: Record<string, string> = {
      text: "Teks stempel memakai 1–20 huruf kapital, angka, spasi, titik atau tanda hubung.",
      maxOpen: "Jumlah pertanyaan terbuka harus antara 1 dan 10.",
      hours: "Waktu pengingat harus antara 1 dan 720 jam.",
      discount: "Batas diskon harus antara 0 dan 100 persen.",
      limit: "Plafon harus berupa bilangan bulat positif hingga 15 digit.",
      from: "Periksa tanggal mulai.",
      until: "Periksa tanggal akhir.",
      rules: "Maksimal 12 aturan per konfigurasi.",
    };
    const prefix =
      typeof issue.path[2] === "number"
        ? "Aturan " + (issue.path[2] + 1) + " · "
        : "";
    check(
      false,
      400,
      prefix +
        (errors[String(issue.path.at(-1))] ??
          "Periksa nilai " + issue.path.join(" · ") + "."),
    );
  }
  const { action, settings, version, key, reason } = parsed.data;
  check(
    !settings.seal.required || settings.seal.pad,
    400,
    "Aktifkan pad sebelum mewajibkan tanda tangan.",
  );
  check(
    !settings.playbook || settings.rules.length,
    400,
    "Tambahkan aturan Playbook.",
  );
  for (const [i, r] of settings.rules.entries()) {
    const prefix = "Aturan " + (i + 1) + " · ";
    check(
      !r.from || !r.until || r.from <= r.until,
      400,
      prefix + "Tanggal akhir mendahului tanggal mulai.",
    );
    check(
      r.limit ||
        r.required ||
        r.forbidden ||
        r.attachment ||
        r.discount !== null,
      400,
      prefix + "Isi plafon, diskon, frasa atau lampiran.",
    );
    if (r.dept)
      check(
        (standalone || r.dept === user.dept) &&
          r.dept !== "DAT" &&
          (await db.query("SELECT id FROM departments WHERE id=$1", [r.dept]))
            .rowCount,
        400,
        prefix + "Departemen tidak tersedia.",
      );
    for (const other of settings.rules.slice(0, i + 1)) {
      if (
        (r.dept && other.dept && r.dept !== other.dept) ||
        (r.category &&
          other.category &&
          r.category.toLowerCase() !== other.category.toLowerCase()) ||
        (r.from && other.until && r.from > other.until) ||
        (r.until && other.from && r.until < other.from)
      )
        continue;
      const conflicts = (a: Rule, b: Rule) =>
        !!b.forbidden &&
        a.required.toLowerCase().includes(b.forbidden.toLowerCase());
      check(
        !conflicts(r, other) && !conflicts(other, r),
        400,
        prefix + "Frasa wajib dan terlarang bertentangan.",
      );
    }
  }
  if (action === "PUBLISH")
    await db.query("SELECT pg_advisory_xact_lock(321014)");
  const rows = await history(db, user.id, 30);
  const current = rows[0] ?? initial;
  check(
    current.version === version,
    409,
    "Konfigurasi berubah. Muat ulang dan periksa kembali.",
  );
  const fingerprint = digest(JSON.stringify([user.id, version, settings]));
  if (action === "PREVIEW") {
    const lines = [
      "Total Rp 12000000",
      "Diskon 15%",
      "Klausul pembayaran 14 hari",
    ].map((quote, i) => ({
      quote,
      page: 1,
      x: 0.1,
      y: 0.1 + i * 0.1,
      w: 0.7,
      h: 0.03,
      confidence: 95,
    }));
    return {
      current,
      history: rows,
      preview: {
        key: fingerprint,
        findings: settings.playbook
          ? evaluate(settings.rules, lines, ["kontrak-1.pdf", "bukti.png"])
          : [],
      },
    };
  }
  check(
    key === fingerprint,
    409,
    "Tinjau ulang pratinjau sebelum menerbitkan.",
  );
  check(reason.length >= 3, 400, "Isi alasan penerbitan.");
  if (standalone)
    await db.query(
      "INSERT INTO account_changes(administrator,action,target) VALUES($1,'REVIEW_TOOLS',$2)",
      [user.id, JSON.stringify({ settings, reason, previous: version })],
    );
  else {
    const next = {
      actor: user.id,
      at: new Date().toISOString(),
      version: String(Number(version) + 1),
      settings,
      reason,
    };
    await db.query(
      `INSERT INTO presentation(actor,settings) VALUES($1,$2)
 ON CONFLICT(actor) DO UPDATE SET settings=presentation.settings || excluded.settings,changed_at=clock_timestamp()`,
      [user.id, { reviewTools: [next, ...rows.slice(0, 19)] }],
    );
  }
  return toolsCenter(db, user);
}
// Parent proposal lock is already held by resolveBook. Pin the first active
// configuration for this stage. A synthetic account never sets team policy.
async function snapshot<T>(
  db: DB,
  user: Actor,
  revision: string,
  hash: string,
  event: string,
  value: T | null,
): Promise<T | null> {
  const old = (
    await db.query(
      `SELECT payload FROM review_events WHERE revision=$1 AND event=$2 AND ($3::boolean OR actor=$4) ORDER BY id LIMIT 1`,
      [revision, event, standalone, user.id],
    )
  ).rows[0];
  if (old) {
    check(old.payload.hash === hash, 409, "Buku berubah.");
    return old.payload.value;
  }
  if (value)
    await db.query(
      "INSERT INTO review_events(revision,actor,role,event,payload) VALUES($1,$2,$3,$4,$5)",
      [revision, user.id, user.role, event, { hash, value }],
    );
  return value;
}
export async function signing(
  db: DB,
  user: Actor,
  revision: string,
  hash: string,
  current: Publication,
) {
  const { seal } = current.settings;
  return snapshot<Signing>(
    db,
    user,
    revision,
    hash,
    "SIGNING_POLICY",
    seal.pad || seal.custom ? { version: current.version, seal } : null,
  );
}
export async function playbook(
  db: DB,
  user: Actor,
  revision: string,
  hash: string,
  current: Publication,
  category: string,
  files: string[],
  ai: Analysis,
  decided: boolean,
) {
  const day = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
  const rules = current.settings.rules.filter((r) =>
    applies(r, user.dept, category, day),
  );
  const pinned = await snapshot<{ version: string; rules: Rule[] }>(
    db,
    user,
    revision,
    hash,
    "PLAYBOOK_POLICY",
    !decided && current.settings.playbook
      ? { version: current.version, rules }
      : null,
  );
  if (!pinned) return null;
  return {
    version: pinned.version,
    findings: evaluate(pinned.rules, ai.lines, files),
  };
}
