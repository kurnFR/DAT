import { readFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { demoPassword, digest, passwordHash, pool, tx } from "../lib/db.ts";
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
  if (
    process.argv.includes("--pilot") ||
    process.env.DAT_TARGET === "server-pilot"
  ) {
    const { pilotDatabase } = await import("../deploy/readiness.ts");
    await pilotDatabase(db);
  }
  await db.query("SELECT pg_advisory_xact_lock(20261228)");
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
    if (version === 1) await seed(db);
    if (version === 5 || version === 7)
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
    await db.query("INSERT INTO dat_migrations VALUES($1,$2)", [
      version,
      digest(sql),
    ]);
  }
});
console.log("DAT synthetic schema ready");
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
