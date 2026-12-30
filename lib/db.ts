import pg, { type PoolClient } from "pg";
import { argon2, createHash } from "node:crypto";
export function digest(input: string | Buffer) {
  return createHash("sha256").update(input).digest("hex");
}
export function passwordHash(password: string, nonce: Buffer) {
  return new Promise<Buffer>((resolve, reject) =>
    argon2(
      "argon2id",
      {
        message: password,
        nonce,
        memory: 19456,
        passes: 2,
        parallelism: 1,
        tagLength: 32,
      },
      (err, hash) => (err ? reject(err) : resolve(hash)),
    ),
  );
}
export function demoPassword(id: string) {
  if (
    !/^(SECRETARY|PIC2?|MANAGER|DIRECTOR|RECORDER|CONTROL|LEAD|AUDITOR)-[AB]$/.test(
      id,
    )
  )
    throw Error("Unknown fixture");
  const password = process.env["DAT_PASSWORD_" + id.replace("-", "_")];
  if (!password || password.length < 16) throw Error("Run setup:demo first");
  return password;
}
export const standalone = process.env.DAT_TARGET === "standalone";
export function config(
  values: Record<string, string | undefined> = process.env,
) {
  const { DAT_MODE, DAT_TARGET, DATABASE_URL, DAT_SOURCE_TOKEN, DAT_ORIGIN } =
    values;
  if (DAT_TARGET === "standalone") {
    if (
      DAT_MODE !== "standalone" ||
      DAT_ORIGIN !== "http://127.0.0.1:3210" ||
      !DATABASE_URL ||
      !/^postgres:\/\/dat_(owner|app):[a-f0-9]{48}@db:5432\/dat_local$/.test(
        DATABASE_URL,
      ) ||
      !/^[a-f0-9]{64}$/.test(values.DAT_MFA_KEY ?? "") ||
      values.DAT_SCAN_MODE !== "clamd" ||
      DAT_SOURCE_TOKEN ||
      values.DAT_DEMO_FAULT ||
      values.DAT_AI_MODE ||
      values.DAT_STAMP_MODE
    )
      throw Error("Invalid standalone configuration");
    return { url: DATABASE_URL, origin: DAT_ORIGIN, token: "" };
  }
  if (DAT_TARGET !== undefined) {
    if (
      DAT_TARGET !== "server-pilot" ||
      DAT_MODE !== "synthetic" ||
      DAT_ORIGIN !== "http://127.0.0.1:3200" ||
      !DATABASE_URL ||
      !/^postgres:\/\/dat_(app|owner):[a-f0-9]{48}@db:5432\/dat_pilot$/.test(
        DATABASE_URL,
      ) ||
      !DAT_SOURCE_TOKEN ||
      !/^[a-f0-9]{48}$/.test(DAT_SOURCE_TOKEN) ||
      values.DAT_SCAN_MODE !== "isolated" ||
      values.DAT_DEMO_FAULT ||
      values.DAT_AI_MODE ||
      values.DAT_STAMP_MODE
    )
      throw Error("Invalid private server pilot configuration");
    return { url: DATABASE_URL, token: DAT_SOURCE_TOKEN, origin: DAT_ORIGIN };
  }
  if (
    DAT_MODE !== "synthetic" ||
    !DATABASE_URL ||
    !DAT_SOURCE_TOKEN ||
    DAT_SOURCE_TOKEN.length < 32 ||
    DAT_ORIGIN !== "http://127.0.0.1:3000"
  )
    throw Error("Incomplete synthetic configuration");
  const db = new URL(DATABASE_URL);
  if (
    db.hostname !== "127.0.0.1" ||
    db.pathname !== "/dat_g1" ||
    db.search ||
    db.protocol !== "postgres:" ||
    db.username !== "dat" ||
    db.port !== "55432"
  )
    throw Error("Expected isolated DAT database");
  return {
    url: DATABASE_URL,
    token: DAT_SOURCE_TOKEN,
    origin: DAT_ORIGIN,
  };
}
const globalDB = globalThis as typeof globalThis & { datPool?: pg.Pool };
export function pool() {
  return (globalDB.datPool ??= new pg.Pool({
    connectionString: config().url,
    max: 10,
    connectionTimeoutMillis: 5000,
    statement_timeout: 12000,
    idleTimeoutMillis: 2000,
  }));
}
export async function closePool() {
  const current = globalDB.datPool;
  if (current) {
    delete globalDB.datPool;
    await current.end();
  }
}
export type DB = PoolClient;
export async function tx<T>(fn: (db: DB) => Promise<T>) {
  const db = await pool().connect();
  try {
    await db.query("BEGIN");
    const result = await fn(db);
    await db.query("COMMIT");
    return result;
  } catch (e) {
    await db.query("ROLLBACK");
    throw e;
  } finally {
    db.release();
  }
}
