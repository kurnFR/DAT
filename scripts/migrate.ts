import { readFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { demoPassword, digest, passwordHash, pool, tx } from "../lib/db.ts";
const sql = await readFile("db/migrations/001_intake.sql", "utf8");
await tx(async (db) => {
  await db.query("SELECT pg_advisory_xact_lock(20261228)");
  await db.query(
    "CREATE TABLE IF NOT EXISTS dat_migrations(version int PRIMARY KEY, hash text NOT NULL)",
  );
  const { rows } = await db.query(
    "SELECT hash FROM dat_migrations WHERE version=1",
  );
  if (rows.length) {
    if (rows[0].hash !== digest(sql)) throw Error("Applied migration changed");
    return;
  }
  await db.query(sql);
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
  await db.query("INSERT INTO dat_migrations VALUES(1,$1)", [digest(sql)]);
});
console.log("DAT G1 schema ready");
await pool().end();
