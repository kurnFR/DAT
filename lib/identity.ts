import { randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { demoPickerEnabled } from "./demo-mode.ts";
import { matchesDemoAccount, themeSimulator } from "./demo-accounts.ts";
import { acceptOtp } from "./standalone.ts";
import { standalone, digest, passwordHash, type DB } from "./db.ts";
import { check } from "./intake.ts";
import { matches } from "./signatures.ts";

const provider = z.enum(["ENTRA", "SOURCE"]);
const account = z.string().regex(/^[A-Z0-9_-]{2,30}$/);
const subject = z.string().regex(/^[a-zA-Z0-9_-]{3,80}$/);
const secret = () => randomBytes(32).toString("hex");
export const issuers = {
  ENTRA: "https://entra.invalid/demo-tenant/v2.0",
  SOURCE: "https://source.invalid/demo",
};
async function log(db: DB, id: string | null, event: string, via?: string) {
  await db.query(
    "INSERT INTO identity_events(actor,event,provider) VALUES($1,$2,$3)",
    [id, event, via],
  );
}
async function invalidate(db: DB, id: string) {
  await db.query("DELETE FROM sessions WHERE actor=$1", [id]);
  await db.query("DELETE FROM identity_codes WHERE actor=$1", [id]);
}
async function issue(
  db: DB,
  id: string,
  purpose: "RESET" | "ACTIVATE" | "MFA",
) {
  const code = secret();
  await db.query(
    `INSERT INTO identity_codes VALUES($1,$2,$3,now()+interval '10 minutes')
 ON CONFLICT(actor,purpose) DO UPDATE SET hash=excluded.hash,expires_at=excluded.expires_at`,
    [id, purpose, digest(code)],
  );
  await log(db, id, "ISSUE_" + purpose);
  return { code };
}

// Only the local operator process can invoke provisioning and recovery.
export async function operate(db: DB, raw: unknown) {
  check(!standalone);
  const cmd = z
    .discriminatedUnion("action", [
      z.strictObject({
        action: z.literal("SYNC"),
        id: account,
        name: z.string().trim().min(1).max(80),
        role: z.enum(["PIC", "MANAGER"]),
        dept: z.enum(["A", "B"]),
        manager: account.optional(),
      }),
      z.strictObject({
        action: z.literal("PROVIDER"),
        provider,
        enabled: z.boolean(),
      }),
      z.strictObject({
        action: z.literal("LINK"),
        id: account,
        provider,
        subject,
      }),
      z.strictObject({
        action: z.literal("POLICY"),
        id: account,
        mfa: z.boolean(),
      }),
      z.strictObject({
        action: z.enum(["RESET", "ACTIVATE", "REVOKE", "DISABLE", "MFA"]),
        id: account,
      }),
    ])
    .parse(raw);
  if (cmd.action === "PROVIDER") {
    await db.query("UPDATE identity_providers SET enabled=$2 WHERE id=$1", [
      cmd.provider,
      cmd.enabled,
    ]);
    if (!cmd.enabled) {
      await db.query("DELETE FROM sessions WHERE provider=$1", [cmd.provider]);
      await db.query("DELETE FROM login_challenges WHERE provider=$1", [
        cmd.provider,
      ]);
    }
    await log(
      db,
      null,
      cmd.enabled ? "ENABLE_PROVIDER" : "DISABLE_PROVIDER",
      cmd.provider,
    );
    return;
  }
  const { id } = cmd;
  const u = (
    await db.query(
      "SELECT * FROM users WHERE id=$1 AND role<>'SOURCE' FOR UPDATE",
      [id],
    )
  ).rows[0];
  if (cmd.action === "SYNC") {
    check(!u || u.role === cmd.role);
    check((cmd.role === "PIC") === !!cmd.manager, 400, "Atasan tidak sesuai");
    if (cmd.manager)
      check(
        (
          await db.query(
            "SELECT 1 FROM users WHERE id=$1 AND dept=$2 AND active AND role='MANAGER' FOR SHARE",
            [cmd.manager, cmd.dept],
          )
        ).rowCount,
      );
    if (u) {
      if (u.role === "MANAGER" && u.dept !== cmd.dept)
        check(
          !(await db.query("SELECT 1 FROM users WHERE manager=$1", [id]))
            .rowCount,
          409,
          "Pindahkan bawahan dahulu",
        );
      if (u.dept !== cmd.dept || u.manager !== (cmd.manager ?? null))
        await invalidate(db, id);
      await db.query(
        "UPDATE users SET name=$2,dept=$3,manager=$4 WHERE id=$1",
        [id, cmd.name, cmd.dept, cmd.manager],
      );
    } else {
      await db.query(
        "INSERT INTO users(id,name,dept,manager,role,salt,password_hash,local_enabled) VALUES($1,$2,$3,$4,$5,$6,$7,false)",
        [
          id,
          cmd.name,
          cmd.dept,
          cmd.manager,
          cmd.role,
          randomBytes(16),
          randomBytes(32),
        ],
      );
    }
    await log(db, id, "SYNC");
    return;
  }
  check(u && u.active, 404, "Akun tidak aktif");
  switch (cmd.action) {
    case "LINK":
      // Binding is a dedicated operator decision, never inferred from email.
      await db.query("INSERT INTO identity_links VALUES($1,$2,$3)", [
        cmd.provider,
        cmd.subject,
        id,
      ]);
      await log(db, id, "LINK", cmd.provider);
      return;
    case "MFA":
      check(u.require_mfa && u.local_enabled);
      return issue(db, id, "MFA");
    case "RESET":
    case "ACTIVATE":
      check(
        cmd.action === "RESET" ? u.local_enabled : !u.local_enabled,
        409,
        "Status akun tidak sesuai",
      );
      await invalidate(db, id);
      return issue(db, id, cmd.action);
    case "POLICY":
      check(
        cmd.mfa ||
          !["DIRECTOR", "RECORDER", "CONTROL", "AUDITOR", "LEAD"].includes(
            u.role,
          ),
      );
      await db.query("UPDATE users SET require_mfa=$2 WHERE id=$1", [
        id,
        cmd.mfa,
      ]);
      break;
    case "DISABLE":
      await db.query("UPDATE users SET active=false WHERE id=$1", [id]);
      break;
  }
  await invalidate(db, id);
  await log(db, id, cmd.action);
}

async function consume(db: DB, id: string, purpose: string, code: string) {
  return (
    (
      await db.query(
        "DELETE FROM identity_codes WHERE actor=$1 AND purpose=$2 AND hash=$3 AND expires_at>now() RETURNING actor",
        [id, purpose, digest(code)],
      )
    ).rowCount === 1
  );
}

export async function credential(db: DB, input: unknown) {
  const { id, purpose, code, password } = z
    .strictObject({
      id: account,
      purpose: z.enum(["ACTIVATE", "RESET"]),
      code: z.string().length(64),
      password: z.string().min(15).max(150),
    })
    .parse(input);
  const user = (
    await db.query(
      "SELECT local_enabled FROM users WHERE id=$1 AND active AND role<>'SOURCE' FOR UPDATE",
      [id],
    )
  ).rows[0];
  check(
    user &&
      user.local_enabled === (purpose === "RESET") &&
      (await consume(db, id, purpose, code)),
    401,
    "Kode tidak berlaku",
  );
  const salt = randomBytes(16);
  await db.query(
    "UPDATE users SET salt=$2,password_hash=$3,local_enabled=true,failures=0,locked_until=NULL WHERE id=$1",
    [id, salt, await passwordHash(password, salt)],
  );
  await invalidate(db, id);
  await log(db, id, purpose);
}

export async function local(db: DB, input: unknown) {
  const { id, password, mfa } = z
    .strictObject({
      id: z.string().max(30),
      password: z.string().max(150),
      mfa: z.string().max(64).optional(),
    })
    .parse(input);
  const u = (
    await db.query(
      "SELECT *,locked_until>now() AS locked FROM users WHERE id=$1 AND active AND local_enabled AND role<>'SOURCE' FOR UPDATE",
      [id],
    )
  ).rows[0];
  if (!u || u.locked) {
    if (standalone) await passwordHash(password, randomBytes(16));
    return;
  }
  if (
    !timingSafeEqual(await passwordHash(password, u.salt), u.password_hash) ||
    (standalone
      ? !(await acceptOtp(db, u, mfa ?? ""))
      : u.require_mfa && !(await consume(db, id, "MFA", mfa ?? "")))
  ) {
    await db.query(
      "UPDATE users SET failures=(failures+1)%5,locked_until=CASE WHEN failures>=4 THEN now()+interval '5 minutes' END WHERE id=$1",
      [id],
    );
    await log(db, id, u.failures === 4 ? "LOCKED" : "LOGIN_FAILED");
    return;
  }
  await db.query("UPDATE users SET failures=0,locked_until=NULL WHERE id=$1", [
    id,
  ]);
  return id;
}

async function enabled(db: DB, via: string) {
  check(
    (
      await db.query(
        "SELECT 1 FROM identity_providers WHERE id=$1 AND enabled FOR SHARE",
        [via],
      )
    ).rowCount,
    403,
    "Penyedia tidak aktif",
  );
}
export async function challenge(db: DB, input: unknown) {
  const { provider: via } = z.strictObject({ provider }).parse(input);
  await enabled(db, via);
  const nonce = secret(),
    browser = secret();
  await db.query("DELETE FROM login_challenges WHERE expires_at<=now()");
  await db.query(
    "INSERT INTO login_challenges VALUES($1,$2,$3,now()+interval '2 minutes')",
    [digest(nonce), digest(browser), via],
  );
  return { nonce, browser };
}

// Isolated issuer simulator. No real OIDC or Entra tokens are accepted.
export async function federated(db: DB, input: unknown, browser: string) {
  const {
    provider: via,
    payload,
    signature,
  } = z
    .strictObject({
      provider,
      payload: z.string().max(2048),
      signature: z.string(),
    })
    .parse(input);
  await enabled(db, via);
  check(matches(via, payload, signature), 401, "Pernyataan tidak sah");
  const c = z
    .strictObject({
      iss: z.string(),
      sub: subject,
      tenant: z.string(),
      aud: z.string(),
      nonce: z.string().length(64),
      exp: z.int(),
      iat: z.int(),
      mfa: z.boolean(),
    })
    .parse(JSON.parse(payload));
  const now = Math.floor(Date.now() / 1000);
  check(
    c.iss === issuers[via] &&
      c.tenant === "demo-tenant" &&
      c.aud === "dat-local" &&
      c.iat <= now &&
      c.iat >= now - 120 &&
      c.exp > now &&
      c.exp <= c.iat + 120,
    401,
    "Pernyataan kedaluwarsa atau tidak sesuai",
  );
  check(
    (
      await db.query(
        "DELETE FROM login_challenges WHERE nonce_hash=$1 AND browser_hash=$2 AND provider=$3 AND expires_at>now() RETURNING provider",
        [digest(c.nonce), digest(browser), via],
      )
    ).rowCount,
    401,
    "Tantangan tidak berlaku",
  );
  const u = (
    await db.query(
      "SELECT u.id,u.require_mfa FROM identity_links l JOIN users u ON u.id=l.actor WHERE l.provider=$1 AND l.subject=$2 AND u.active AND u.role<>'SOURCE' FOR SHARE OF u",
      [via, c.sub],
    )
  ).rows[0];
  if (!u || (u.require_mfa && !c.mfa)) {
    await log(db, null, "DENY_MAPPING", via);
    return;
  }
  return { id: u.id as string, via };
}
export async function closeSession(
  db: DB,
  sid: string,
  event: "LOGOUT" | "REPLACED",
) {
  if (sid.startsWith("themes:")) {
    check(demoPickerEnabled());
    const closed = await db.query(
      "DELETE FROM demo_theme_sessions WHERE digest=$1",
      [sid],
    );
    if (closed.rowCount) await log(db, themeSimulator.id, event);
    return;
  }
  const row = (
    await db.query(
      "DELETE FROM sessions WHERE digest=$1 RETURNING actor,provider",
      [sid],
    )
  ).rows[0];
  if (row) await log(db, row.actor, event, row.provider);
}
export async function session(db: DB, id: string, via?: string) {
  const token = secret();
  await db.query(
    "INSERT INTO sessions(digest,actor,expires_at,provider,mfa_verified) SELECT $1,id,now()+interval '8 hours',$3,require_mfa FROM users WHERE id=$2",
    [digest(token), id, via],
  );
  await log(db, id, "LOGIN", via);
  return token;
}

// A demo session is never MFA evidence. Keep its storage namespace distinct
// even from a regular password login by the same synthetic user.
export function sessionKey(token: string) {
  if (token.startsWith("themes.")) return "themes:" + digest(token);
  return (token.startsWith("demo.") ? "demo:" : "") + digest(token);
}
export async function startDemo(db: DB, raw: unknown) {
  check(demoPickerEnabled(), 404, "Demo tidak tersedia.");
  const { id } = z.strictObject({ id: account }).parse(raw);
  if (id === themeSimulator.id) {
    const token = "themes." + secret();
    await db.query("DELETE FROM demo_theme_sessions WHERE expires_at<=now()");
    const opened = await db.query(
      `INSERT INTO demo_theme_sessions(digest,expires_at)
       SELECT $1, now()+interval '8 hours'
       WHERE current_database()='dat_pilot' AND current_setting('cluster_name')='dat-pilot'`,
      [sessionKey(token)],
    );
    check(opened.rowCount);
    await log(db, id, "DEMO_START");
    return token;
  }
  const user = (
    await db.query(
      `SELECT id,role,dept FROM users
    WHERE id=$1 AND active AND local_enabled AND (locked_until IS NULL OR locked_until<=now())
    AND current_database()='dat_pilot' AND current_setting('cluster_name')='dat-pilot'
    FOR SHARE`,
      [id],
    )
  ).rows[0];
  check(user && matchesDemoAccount(user), 403, "Akun demo tidak tersedia.");
  const token = "demo." + secret();
  await db.query(
    "INSERT INTO sessions(digest,actor,expires_at,mfa_verified) VALUES($1,$2,now()+interval '8 hours',false)",
    [sessionKey(token), id],
  );
  await log(db, id, "DEMO_START");
  return token;
}
