import { spawn } from "node:child_process";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { strict as assert } from "node:assert";
import pg from "pg";
import { config } from "../lib/db.ts";

// Synthetic only. The temporary key and the encrypted archive never leave this process.
const url = new URL(config().url);
const name = "dat_drill_" + randomBytes(10).toString("hex");
const admin = new pg.Client({ connectionString: url.href });
const target = new pg.Client({
  connectionString: new URL("/" + name, url).href,
});
const useCompose = process.argv.includes("--compose");
const env = {
  NODE_ENV: "test" as const,
  PATH: process.env.PATH,
  PGHOST: url.hostname,
  PGPORT: url.port,
  PGUSER: url.username,
  PGPASSWORD: decodeURIComponent(url.password),
  PGCONNECT_TIMEOUT: "5",
};
function tool(binary: string, args: string[], input?: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    // Use the server image's matching client over its local socket.
    // Disable the pseudo-terminal to preserve the binary archive on stdin/stdout.
    const proc = useCompose
      ? spawn(
          "docker",
          [
            "compose",
            "--env-file",
            ".env.local",
            "exec",
            "-T",
            "db",
            binary,
            "-U",
            url.username,
            ...args,
          ],
          {
            env: { NODE_ENV: "test", PATH: env.PATH, HOME: process.env.HOME },
            timeout: 120000,
          },
        )
      : spawn(binary, args, { env, timeout: 120000 });
    const parts: Buffer[] = [];
    let n = 0;
    proc.stdout.on("data", (buf: Buffer) => {
      n += buf.length;
      if (n > 134217728) proc.kill();
      else parts.push(buf);
    });
    proc.stderr.on("data", () => {});
    proc.stdin.on("error", () => {});
    proc.on("error", reject);
    proc.on("close", (code) =>
      code === 0
        ? resolve(Buffer.concat(parts))
        : reject(
            Error(
              binary +
                " failed. Check the PostgreSQL client version, privileges and 128 MiB limit.",
            ),
          ),
    );
    proc.stdin.end(input);
  });
}
async function manifest(client: pg.Client) {
  await client.query("SET TIME ZONE 'UTC'");
  const tables = (
    await client.query(`SELECT tablename FROM pg_tables WHERE schemaname='public'
 AND tablename NOT IN ('sessions','identity_codes','login_challenges') ORDER BY tablename`)
  ).rows;
  const counts: Record<string, number> = {},
    hashes: Record<string, string> = {};
  for (const { tablename } of tables) {
    assert.match(tablename, /^[a-z_]+$/);
    const { rows } =
      await client.query(`SELECT count(*)::int n,encode(sha256(convert_to(coalesce(string_agg(h,'' ORDER BY h COLLATE "C"),''),'UTF8')),'hex') digest
 FROM (SELECT encode(sha256(convert_to(to_jsonb(t)::text,'UTF8')),'hex') h FROM "${tablename}" t) fingerprints`);
    counts[tablename] = rows[0].n;
    hashes[tablename] = rows[0].digest;
  }
  const check = (
    await client.query(`SELECT
 (SELECT count(*) FROM files WHERE hash<>encode(sha256(bytes),'hex'))+
 (SELECT count(*) FROM book_inputs i WHERE file_ids IS DISTINCT FROM ARRAY(SELECT id FROM files WHERE revision=i.revision ORDER BY ordinal))+
 (SELECT count(*) FROM drafts d WHERE NOT submitted AND fingerprint IS DISTINCT FROM draft_fingerprint(d.id))+
 (SELECT count(*) FROM books WHERE hash<>encode(sha256(pdf),'hex'))+
 (SELECT count(*) FROM approval_artifacts WHERE hash<>encode(sha256(pdf),'hex'))+
 (SELECT count(*) FROM director_decisions WHERE scan IS NOT NULL AND scan_hash IS DISTINCT FROM encode(sha256(scan),'hex')) bad,
 (SELECT count(*) FROM delivery_status WHERE state NOT IN ('DELIVERED','SUPPRESSED')) pending,
 (SELECT count(*) FROM callbacks c WHERE NOT EXISTS(SELECT FROM callback_acks a WHERE a.event_id=c.event_id)) unacknowledged`)
  ).rows[0];
  assert.equal(Number(check.bad), 0, "Evidence mismatch");
  return {
    counts,
    hashes,
    pending: Number(check.pending),
    unacknowledged: Number(check.unacknowledged),
  };
}
let created = false,
  connected = false;
await admin.connect();
try {
  await admin.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  const snapshot = (await admin.query("SELECT pg_export_snapshot() snapshot"))
    .rows[0].snapshot;
  const expected = await manifest(admin);
  assert.ok(
    expected.counts.books &&
      expected.counts.approval_artifacts &&
      expected.counts.delivery_jobs,
    "Run npm test on isolated demo data first",
  );
  const dump = await tool("pg_dump", [
    "--format=custom",
    "--no-owner",
    "--no-privileges",
    "--snapshot=" + snapshot,
    "--exclude-table-data=public.sessions",
    "--exclude-table-data=public.identity_codes",
    "--exclude-table-data=public.login_challenges",
    "--dbname=dat_g1",
  ]);
  await admin.query("COMMIT");
  const key = randomBytes(32),
    iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(dump), cipher.final()]);
  dump.fill(0);
  const start = performance.now();
  await admin.query("CREATE DATABASE " + name + " TEMPLATE template0");
  created = true;
  await admin.query("REVOKE CONNECT ON DATABASE " + name + " FROM PUBLIC");
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(cipher.getAuthTag());
  const plain = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  key.fill(0);
  try {
    await tool(
      "pg_restore",
      [
        "--single-transaction",
        "--exit-on-error",
        "--no-owner",
        "--no-privileges",
        "--dbname=" + name,
      ],
      plain,
    );
  } finally {
    plain.fill(0);
  }
  await target.connect();
  connected = true;
  await target.query("BEGIN READ ONLY");
  const actual = await manifest(target);
  assert.deepEqual(actual, expected);
  assert.equal(
    (
      await target.query(
        "SELECT 1 FROM sessions UNION ALL SELECT 1 FROM login_challenges UNION ALL SELECT 1 FROM identity_codes",
      )
    ).rowCount,
    0,
  );
  await target.query("COMMIT");
  console.log(
    JSON.stringify({
      drill: "synthetic",
      tables: Object.keys(actual.counts).length,
      books: actual.counts.books,
      artifacts: actual.counts.approval_artifacts,
      pending: actual.pending,
      unacknowledged: actual.unacknowledged,
      missingSnapshotRows: 0,
      hashMismatches: 0,
      restoreAndVerifyMs: Math.round(performance.now() - start),
      productionAuthorized: false,
    }),
  );
} finally {
  if (connected) await target.end();
  try {
    if (created) await admin.query("DROP DATABASE " + name);
  } finally {
    await admin.end();
  }
}
