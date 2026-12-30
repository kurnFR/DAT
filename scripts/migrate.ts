import { readFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import {
  standalone,
  demoPassword,
  digest,
  passwordHash,
  pool,
  tx,
} from "../lib/db.ts";
const migrations = [
  "001_intake",
  "002_books",
  "003_review_cycles",
  "004_identity",
  "005_director_review",
  "006_distribution",
  "007_monitoring",
];
await tx(async (db) => {
  if (standalone) {
    const { rowCount } =
      await db.query(`SELECT FROM pg_roles WHERE rolname=current_user AND current_user='dat_owner' AND NOT rolsuper
      AND current_database()='dat_local' AND current_setting('cluster_name')='dat-standalone'
      AND current_setting('server_version_num')::int/10000=16`);
    if (!rowCount) throw Error("Expected standalone database");
    migrations.push(
      "../standalone/008_local",
      "../standalone/009_mailbox",
      "../standalone/010_administration",
    );
  } else if (
    process.argv.includes("--pilot") ||
    process.env.DAT_TARGET === "server-pilot"
  ) {
    const { pilotDatabase } = await import("../deploy/readiness.ts");
    await pilotDatabase(db);
  }
  await db.query("SELECT pg_advisory_xact_lock(20261228)");
  const freshStandalone =
    standalone &&
    (
      await db.query(
        "SELECT to_regclass('public.dat_migrations') IS NULL AS fresh",
      )
    ).rows[0].fresh;
  await db.query(
    "CREATE TABLE IF NOT EXISTS dat_migrations(version int PRIMARY KEY, hash text NOT NULL)",
  );
  for (const [index, name] of migrations.entries()) {
    const version = index + 1;
    const sql = await readFile("db/migrations/" + name + ".sql", "utf8");
    const { rows } = await db.query(
      "SELECT hash FROM dat_migrations WHERE version=$1",
      [version],
    );
    if (rows.length) {
      if (rows[0].hash !== digest(sql))
        throw Error("Applied migration changed: " + name);
      continue;
    }
    await db.query(sql);
    if (!standalone && version === 1) await seed(db);
    if (!standalone && (version === 5 || version === 7))
      for (const dept of ["A", "B"])
        for (const role of version === 7
          ? ["LEAD", "AUDITOR"]
          : ["DIRECTOR", "RECORDER", "CONTROL"]) {
          const id = role + "-" + dept,
            salt = randomBytes(16);
          const label =
            role === "DIRECTOR"
              ? "Direktur Pribadi"
              : role === "RECORDER"
                ? "Operator Kertas"
                : role === "LEAD"
                  ? "Kepala Departemen"
                  : role === "AUDITOR"
                    ? "Auditor"
                    : "Pengendali Bukti";
          await db.query(
            "INSERT INTO users(id,name,dept,role,salt,password_hash,require_mfa) VALUES($1,$2,$3,$4,$5,$6,true)",
            [
              id,
              label + " " + dept,
              dept,
              role,
              salt,
              await passwordHash(demoPassword(id), salt),
            ],
          );
        }
    if (freshStandalone && version === 10) {
      // 008 and 010 are checksummed. Only on initial creation, before any
      // tables are visible to other sessions, discard their built-in examples.
      // A rerun or upgrade must never remove admin configuration or SOP history.
      await db.query(`TRUNCATE sop_versions;
        DELETE FROM users WHERE id='ADMIN' AND role='ADMIN' AND NOT local_enabled;
        DELETE FROM departments WHERE id='DAT';
        CREATE OR REPLACE VIEW demo_turnover AS
          SELECT NULL::text AS dept, NULL::text AS period, NULL::integer AS idr WHERE false`);
    }
    await db.query("INSERT INTO dat_migrations VALUES($1,$2)", [
      version,
      digest(sql),
    ]);
  }
  if (standalone) {
    for (const path of ["deploy/server/grants.sql", "db/standalone/grants.sql"])
      await db.query(await readFile(path, "utf8"));
  }
});
console.log(
  standalone ? "DAT standalone schema ready" : "DAT synthetic schema ready",
);
await pool().end();

async function seed(db: import("../lib/db.ts").DB) {
  for (const [dept, team, names] of [
    [
      "A",
      "Komersial",
      ["Raka Putra", "Nadia Sari", "Dimas Arya", "Laras Putri"],
    ],
    ["B", "Operasional", ["Vina Ayu", "Reza Putra", "Citra Dewi", "Bagas Adi"]],
  ] as const) {
    await db.query("INSERT INTO departments VALUES ($1,$2)", [dept, team]);
    for (const [i, role] of ["MANAGER", "SECRETARY", "PIC", "PIC"].entries()) {
      const id = (i === 3 ? "PIC2" : role) + "-" + dept;
      const salt = randomBytes(16);
      await db.query(
        "INSERT INTO users(id,name,dept,role,manager,salt,password_hash) VALUES($1,$2,$3,$4,$5,$6,$7)",
        [
          id,
          names[i],
          dept,
          role,
          role === "PIC" ? "MANAGER-" + dept : null,
          salt,
          await passwordHash(demoPassword(id), salt),
        ],
      );
    }
  }
  await db.query(
    "INSERT INTO users(id,name,dept,role) VALUES('DEMO','Aplikasi Pusat','A','SOURCE')",
  );
}
