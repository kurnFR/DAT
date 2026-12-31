import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { Secret, TOTP } from "otpauth";
import { changeRule, sopCommands } from "./sop.ts";
import { z } from "zod";
import { digest, passwordHash, standalone, type DB } from "./db.ts";
import { check, type Actor } from "./intake.ts";

const account = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9_-]{2,30}$/);
const label = z.string().trim().min(1).max(80);
const ticket = z.strictObject({
  id: account,
  code: z.string().regex(/^[a-f0-9]{64}$/),
});
const key = () => Buffer.from(process.env.DAT_MFA_KEY!, "hex");
function seal(id: string, value: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  c.setAAD(Buffer.from(id));
  const encrypted = Buffer.concat([c.update(value, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), encrypted]);
}
function authenticator(id: string, sealed: Buffer) {
  const d = createDecipheriv("aes-256-gcm", key(), sealed.subarray(0, 12));
  d.setAAD(Buffer.from(id));
  d.setAuthTag(sealed.subarray(12, 28));
  const secret = Buffer.concat([
    d.update(sealed.subarray(28)),
    d.final(),
  ]).toString();
  return new TOTP({ issuer: "DAT Local", label: id, secret });
}

// A usable restore needs the original MFA key as well as the backup key.
export async function verifyEnrollmentKeys(db: DB) {
  check(standalone);
  const rows = (
    await db.query("SELECT id,otp_secret FROM users WHERE local_enabled")
  ).rows;
  for (const row of rows) authenticator(row.id, row.otp_secret);
}

// Must run under the account row lock. Never accept a counter twice.
export async function acceptOtp(
  db: DB,
  u: { id: string; otp_secret: Buffer | null; otp_counter: string | null },
  token: string,
) {
  if (!u.otp_secret || !/^\d{6}$/.test(token)) return false;
  const otp = authenticator(u.id, u.otp_secret);
  const timestamp = Date.now();
  const delta = otp.validate({ token, window: 1, timestamp });
  if (delta === null) return false;
  const counter = otp.counter({ timestamp }) + delta;
  if (u.otp_counter !== null && counter <= Number(u.otp_counter)) return false;
  await db.query("UPDATE users SET otp_counter=$2 WHERE id=$1", [
    u.id,
    counter,
  ]);
  return true;
}
async function invalidate(db: DB, id: string) {
  await db.query("DELETE FROM sessions WHERE actor=$1", [id]);
  await db.query("DELETE FROM identity_codes WHERE actor=$1", [id]);
}
async function audit(db: DB, who: string, action: string, id: string) {
  await db.query(
    "INSERT INTO account_changes(administrator,action,target) VALUES ($1,$2,$3)",
    [who, action, id],
  );
}
export async function invite(db: DB, id: string, operator: string) {
  check(standalone);
  await invalidate(db, id);
  const code = randomBytes(32).toString("hex");
  await db.query(
    "UPDATE users SET local_enabled=false,otp_secret=NULL,otp_counter=NULL,password_hash=$2,failures=0,locked_until=NULL WHERE id=$1",
    [id, randomBytes(32)],
  );
  const {
    rows: [row],
  } = await db.query(
    "INSERT INTO identity_codes(actor,purpose,hash,expires_at) VALUES($1,'ACTIVATE',$2,now()+interval '30 minutes') RETURNING expires_at",
    [id, digest(code)],
  );
  await audit(db, operator, "INVITE", id);
  return { id, code, expires: row.expires_at };
}
export async function enroll(db: DB, raw: unknown, complete: boolean) {
  check(standalone);
  const { id, code } = ticket.strip().parse(raw);
  const {
    rows: [u],
  } = await db.query(
    `SELECT u.id,u.otp_secret,u.otp_counter FROM users u JOIN identity_codes c ON c.actor=u.id
 WHERE u.id=$1 AND u.active AND NOT u.local_enabled AND c.purpose='ACTIVATE' AND c.hash=$2 AND c.expires_at>clock_timestamp() FOR UPDATE OF u,c`,
    [id, digest(code)],
  );
  check(u, 403, "Kode aktivasi salah atau kedaluwarsa.");
  if (!complete) {
    const sealed = seal(id, new Secret({ size: 20 }).base32);
    await db.query("UPDATE users SET otp_secret=$2 WHERE id=$1", [id, sealed]);
    const otp = authenticator(id, sealed);
    return { uri: otp.toString(), secret: otp.secret.base32 };
  }
  const input = ticket
    .extend({
      password: z.string().min(15).max(150),
      mfa: z.string().regex(/^\d{6}$/),
    })
    .parse(raw);
  check(
    await acceptOtp(db, u, input.mfa),
    403,
    "Kode autentikator tidak sesuai.",
  );
  const salt = randomBytes(16);
  await db.query(
    "UPDATE users SET local_enabled=true,salt=$2,password_hash=$3 WHERE id=$1",
    [id, salt, await passwordHash(input.password, salt)],
  );
  await invalidate(db, id);
  await audit(db, id, "ACTIVATE", id);
  return { id };
}

const profile = {
  name: label,
  position: label,
  email: z
    .email()
    .max(254)
    .transform((v) => v.toLowerCase()),
  manager: account.optional(),
};
const baseRole = z.enum([
  "SECRETARY",
  "PIC",
  "MANAGER",
  "DIRECTOR",
  "RECORDER",
  "LEAD",
  "AUDITOR",
  "CONTROL",
]);
const profileFields = {
  id: account,
  name: label,
  description: z.string().trim().max(500),
  base: baseRole,
};
const cmd = z.discriminatedUnion("action", [
  ...sopCommands,
  z.strictObject({
    action: z.enum(["CREATE_ROLE", "EDIT_ROLE"]),
    ...profileFields,
  }),
  z.strictObject({ action: z.literal("DELETE_ROLE"), id: account }),
  z.strictObject({ action: z.literal("RETRY_MAIL"), id: z.uuid() }),
  z.strictObject({ action: z.literal("DEPARTMENT"), id: account, name: label }),
  z.strictObject({
    action: z.literal("CREATE"),
    id: account,
    dept: account,
    role: baseRole,
    profileId: account.nullable().optional(),
    ...profile,
  }),
  z.strictObject({
    action: z.literal("EDIT"),
    id: account,
    role: baseRole.optional(),
    dept: account.optional(),
    profileId: account.nullable().optional(),
    ...profile,
  }),
  z.strictObject({
    action: z.enum(["INVITE", "DISABLE", "ENABLE", "REVOKE", "ARCHIVE"]),
    id: account,
  }),
]);
export async function administer(db: DB, user: Actor, raw?: unknown) {
  check(standalone && user.role === "ADMIN");
  if (raw === undefined) {
    const departments = (
      await db.query(
        "SELECT id,name FROM departments WHERE id<>'DAT' ORDER BY name",
      )
    ).rows;
    const users = (
      await db.query(
        "SELECT u.id,u.name,u.position,u.email,u.dept,u.manager,u.role,u.profile_id,u.active,u.local_enabled FROM users u WHERE role<>'ADMIN' AND archived_at IS NULL ORDER BY u.name",
      )
    ).rows;
    const history = (
      await db.query(
        `SELECT administrator, CASE WHEN action LIKE 'V2:%' THEN 'REVIEW_V2' WHEN action LIKE 'THEME:%' THEN 'THEME' ELSE action END action,
          CASE WHEN action LIKE 'THEME:%' THEN substring(action from 7)||' · v'||id WHEN action='REVIEW_TOOLS' THEN 'v'||id WHEN action LIKE 'V2:%' THEN substring(action from 4)||' · v'||id ELSE target END target,
          occurred_at FROM account_changes ORDER BY id DESC LIMIT 30`,
      )
    ).rows;
    const messages = (
      await db.query(
        "SELECT message_key,recipient,event,created_at,state,attempts,next_at,captured_at,envelope FROM mail_queue ORDER BY id DESC LIMIT 30",
      )
    ).rows;
    const profiles = (
      await db.query("SELECT * FROM role_profiles ORDER BY name")
    ).rows;
    const rules = (
      await db.query("SELECT * FROM current_sop ORDER BY created_at DESC")
    ).rows;
    return { departments, users, history, messages, profiles, rules };
  }
  const c = cmd.parse(raw);
  await db.query("SELECT pg_advisory_xact_lock(321012)");
  if (c.action === "SAVE_SOP" || c.action === "DELETE_SOP") {
    await audit(db, user.id, c.action, await changeRule(db, user.id, c));
    return { ok: true };
  }
  if (
    c.action === "CREATE_ROLE" ||
    c.action === "EDIT_ROLE" ||
    c.action === "DELETE_ROLE"
  ) {
    check(
      !["ADMIN", "SOURCE", ...baseRole.options].includes(c.id),
      400,
      "Kode peran bawaan dilindungi.",
    );
    const old = (
      await db.query("SELECT base FROM role_profiles WHERE id=$1", [c.id])
    ).rows[0];
    check(c.action === "CREATE_ROLE" ? !old : old, 409, "Periksa kode peran.");
    if (old && (c.action === "DELETE_ROLE" || old.base !== c.base))
      check(
        !(await db.query("SELECT FROM users WHERE profile_id=$1", [c.id]))
          .rowCount,
        409,
        "Pindahkan pengguna peran ini dahulu.",
      );
    if (c.action === "DELETE_ROLE")
      await db.query("DELETE FROM role_profiles WHERE id=$1", [c.id]);
    else
      await db.query(
        "INSERT INTO role_profiles(id,name,base,description) VALUES($1,$2,$3,$4) ON CONFLICT(id) DO UPDATE SET name=$2,base=$3,description=$4",
        [c.id, c.name, c.base, c.description],
      );
    await audit(
      db,
      user.id,
      c.action,
      c.id + (c.action === "DELETE_ROLE" ? "" : " · " + c.base),
    );
    return { ok: true };
  }
  if (c.action === "RETRY_MAIL") {
    check(
      (
        await db.query(
          "UPDATE mail_queue SET state='PENDING',next_at=now() WHERE message_key=$1 AND state='FAILED'",
          [c.id],
        )
      ).rowCount,
      409,
      "Status email sudah berubah.",
    );
  } else if (c.action === "DEPARTMENT") {
    await db.query("INSERT INTO departments(id,name) VALUES($1,$2)", [
      c.id,
      c.name,
    ]);
  } else {
    const {
      rows: [old],
    } = await db.query("SELECT * FROM users WHERE id=$1 FOR UPDATE", [c.id]);
    check(
      c.action === "CREATE"
        ? !old
        : old && !old.archived_at && old.role !== "ADMIN",
      409,
      "ID sudah dipakai atau akun tidak dapat diubah.",
    );
    if (c.action === "CREATE" || c.action === "EDIT") {
      const role = c.role ?? old.role,
        dept = c.dept ?? old.dept;
      const profileId =
        c.profileId === undefined ? (old?.profile_id ?? null) : c.profileId;
      if (profileId)
        check(
          (
            await db.query(
              "SELECT FROM role_profiles WHERE id=$1 AND base=$2",
              [profileId, role],
            )
          ).rowCount,
          409,
          "Peran khusus tidak cocok dengan akses dasar.",
        );
      if (
        old &&
        (old.role !== role ||
          old.dept !== dept ||
          old.manager !== (c.manager ?? null))
      ) {
        if (old.role === "MANAGER") await checkReports(db, c.id);
        await checkPending(db, c.id);
      }
      check(
        dept !== "DAT" &&
          (await db.query("SELECT FROM departments WHERE id=$1", [dept]))
            .rowCount,
        400,
        "Pilih departemen.",
      );
      check(
        (role === "PIC") === !!c.manager && c.manager !== c.id,
        400,
        "PIC harus memiliki manajer.",
      );
      if (c.manager)
        check(
          (
            await db.query(
              "SELECT FROM users WHERE id=$1 AND active AND role='MANAGER' AND dept=$2 FOR SHARE",
              [c.manager, dept],
            )
          ).rowCount,
          409,
          "Manajer tidak tersedia di departemen tersebut.",
        );
      if (c.action === "CREATE") {
        await db.query(
          `INSERT INTO users(id,name,dept,role,manager,email,position,profile_id,local_enabled,require_mfa,salt,password_hash)
     VALUES($1,$2,$3,$4,$5,$6,$7,$8,false,true,$9,$10)`,
          [
            c.id,
            c.name,
            dept,
            role,
            c.manager,
            c.email,
            c.position,
            profileId,
            randomBytes(16),
            randomBytes(32),
          ],
        );
      } else {
        await db.query(
          "UPDATE users SET name=$2,manager=$3,email=$4,position=$5,role=$6,dept=$7,profile_id=$8 WHERE id=$1",
          [c.id, c.name, c.manager, c.email, c.position, role, dept, profileId],
        );
        await invalidate(db, c.id);
      }
      await audit(
        db,
        user.id,
        c.action,
        c.id +
          " · " +
          dept +
          " · " +
          role +
          (profileId ? " / " + profileId : ""),
      );
      return c.action === "CREATE" ? invite(db, c.id, user.id) : { ok: true };
    } else if (c.action === "ARCHIVE") {
      await checkReports(db, c.id);
      await checkPending(db, c.id);
      await invalidate(db, c.id);
      await db.query(
        "UPDATE users SET active=false,local_enabled=false,otp_secret=NULL,otp_counter=NULL,password_hash=$2,archived_at=now(),profile_id=NULL,email=NULL WHERE id=$1",
        [c.id, randomBytes(32)],
      );
    } else if (c.action === "INVITE") {
      check(old.active, 409, "Aktifkan akun dahulu.");
      return invite(db, c.id, user.id);
    } else {
      if (c.action === "DISABLE")
        check(
          !(
            await db.query("SELECT FROM users WHERE active AND manager=$1", [
              c.id,
            ])
          ).rowCount,
          409,
          "Pindahkan PIC aktif ke manajer lain dahulu.",
        );
      if (c.action === "ENABLE" && old.manager)
        check(
          (
            await db.query("SELECT FROM users WHERE id=$1 AND active", [
              old.manager,
            ])
          ).rowCount,
          409,
          "Aktifkan manajer dahulu.",
        );
      if (c.action !== "REVOKE")
        await db.query("UPDATE users SET active=$2 WHERE id=$1", [
          c.id,
          c.action === "ENABLE",
        ]);
      await invalidate(db, c.id);
    }
  }
  await audit(db, user.id, c.action, c.id);

  return { ok: true };
}

async function checkReports(db: DB, id: string) {
  check(
    !(
      await db.query(
        "SELECT FROM users WHERE manager=$1 AND archived_at IS NULL",
        [id],
      )
    ).rowCount,
    409,
    "Pindahkan semua PIC ke manajer lain dahulu.",
  );
}
async function checkPending(db: DB, id: string) {
  const used = await db.query(
    `SELECT FROM proposals p JOIN LATERAL
 (SELECT id FROM revisions WHERE proposal=p.id ORDER BY revision_no DESC,snapshot_no DESC LIMIT 1) r ON true
 LEFT JOIN release_status rs ON rs.revision=r.id
 WHERE rs.completed_at IS NULL AND ($1 IN(p.manager,p.pic,p.uploader)
 OR EXISTS(SELECT FROM audit WHERE revision=r.id AND actor=$1)
 OR EXISTS(SELECT FROM review_events WHERE revision=r.id AND actor=$1))
 UNION ALL SELECT FROM drafts WHERE actor=$1 AND NOT submitted LIMIT 1`,
    [id],
  );
  check(
    !used.rowCount,
    409,
    "Selesaikan draf atau proposal aktif sebelum mengubah penugasan atau menghapus akun. Gunakan Nonaktifkan akun untuk segera mencabut akses.",
  );
}
