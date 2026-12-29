import { execFileSync } from "node:child_process";
import { timingSafeEqual } from "node:crypto";
import { existsSync, lstatSync, readFileSync, readdirSync } from "node:fs";
import { parseEnv } from "node:util";
import {
  config,
  demoPassword,
  digest,
  passwordHash,
  type DB,
} from "../lib/db.ts";
import { marker, scan } from "../lib/scanner.ts";

const roles = [
  "SECRETARY",
  "PIC",
  "PIC2",
  "MANAGER",
  "DIRECTOR",
  "RECORDER",
  "CONTROL",
  "LEAD",
  "AUDITOR",
];
const identities = ["A", "B"].flatMap((dept) =>
  roles.map((role) => ({
    dept,
    id: role + "-" + dept,
    role: role === "PIC2" ? "PIC" : role,
  })),
);
export function ensure(value: unknown, message: string): asserts value {
  if (!value) throw new Error(message);
}
export function validateConfig(values: Record<string, string | undefined>) {
  ensure(
    values.DAT_MODE === "synthetic" &&
      values.DAT_ORIGIN === "http://127.0.0.1:3000",
    "Unexpected mode or origin",
  );
  ensure(
    values.DATABASE_URL ===
      "postgres://dat:" + values.POSTGRES_PASSWORD + "@127.0.0.1:55432/dat_g1",
    "Expected isolated local database",
  );
  const secrets = [
    "POSTGRES_PASSWORD",
    "DAT_SOURCE_TOKEN",
    ...["SOURCE", "ENTRA", "INTAKE", "ACK", "CALLBACK"].map(
      (k) => "DAT_SIGN_" + k,
    ),
    ...identities.map((u) => "DAT_PASSWORD_" + u.id.replace("-", "_")),
  ].map((k) => values[k]);
  ensure(
    secrets.every((s) => s && /^[a-f0-9]{48}$/.test(s)) &&
      new Set(secrets).size === secrets.length,
    "Expected distinct setup:demo credentials",
  );
  ensure(
    !values.DAT_DEMO_FAULT &&
      !values.DAT_AI_MODE &&
      !values.DAT_STAMP_MODE &&
      ["isolated", "clamav"].includes(values.DAT_SCAN_MODE ?? "isolated"),
    "Disable fault injection before pilot",
  );
}
export function localConfig() {
  ensure(
    ![".env", ".env.production", ".env.production.local"].some((f) =>
      existsSync(f),
    ),
    "Dedicated pilot checkout required",
  );
  const file = lstatSync(".env.local");
  ensure(
    file.isFile() && (file.mode & 0o077) === 0,
    "Use a private .env.local file",
  );
  const values = parseEnv(readFileSync(".env.local", "utf8"));
  validateConfig(values);
  for (const [key, value] of Object.entries(values)) {
    ensure(
      !Object.hasOwn(process.env, key) || process.env[key] === value,
      "Environment conflicts with .env.local",
    );
  }
  process.loadEnvFile(".env.local");
  validateConfig(process.env);
  config();
}
export async function toolsReady() {
  const [major, minor] = process.versions.node.split(".").map(Number);
  ensure(major === 24 && minor >= 10, "Node 24.10+ in major 24 required");
  execFileSync("/usr/bin/pdftoppm", ["-v"], { stdio: "ignore", timeout: 5000 });
  const langs = execFileSync("/usr/bin/tesseract", ["--list-langs"], {
    encoding: "utf8",
    timeout: 5000,
  });
  ensure(langs.split(/\s+/).includes("eng"), "Missing eng");
  ensure(
    (await scan(Buffer.from("DAT synthetic pilot"))) &&
      !(await scan(Buffer.from(marker))),
    "Scanner self-test failed",
  );
}
export async function pilotDatabase(db: DB) {
  const target = (
    await db.query(
      "SELECT current_setting('cluster_name') name,current_setting('server_version_num')::int version,current_database() db",
    )
  ).rows[0];
  ensure(
    target.name === "dat-pilot" &&
      target.db ===
        (process.env.DAT_TARGET === "server-pilot" ? "dat_pilot" : "dat_g1") &&
      Math.floor(target.version / 10000) === 16,
    "Pilot database required",
  );
}
export async function validateSchema(db: DB) {
  const files = readdirSync("db/migrations")
    .filter((f) => /^\d{3}_.*\.sql$/.test(f))
    .sort();
  const versions = (
    await db.query("SELECT version,hash FROM dat_migrations ORDER BY version")
  ).rows;
  ensure(
    files.length > 0 &&
      files.length === versions.length &&
      files.every(
        (file, i) =>
          versions[i].version === i + 1 &&
          versions[i].hash === digest(readFileSync("db/migrations/" + file)),
      ),
    "Schema checksum mismatch",
  );
  return versions.length;
}
export async function validateAccounts(db: DB) {
  const users = (
    await db.query(
      "SELECT id,dept,role,active,manager,salt,password_hash,require_mfa,local_enabled,locked_until>now() locked FROM users",
    )
  ).rows;
  for (const plan of identities) {
    const u = users.find((u) => u.id === plan.id);
    ensure(
      u?.dept === plan.dept &&
        u.role === plan.role &&
        u.active &&
        u.local_enabled &&
        !u.locked &&
        (plan.role !== "PIC" || u.manager === "MANAGER-" + plan.dept) &&
        (!["DIRECTOR", "CONTROL", "RECORDER", "LEAD", "AUDITOR"].includes(
          plan.role,
        ) ||
          u.require_mfa) &&
        timingSafeEqual(
          await passwordHash(demoPassword(u.id), u.salt),
          u.password_hash,
        ),
      "Pilot account mismatch",
    );
  }
  ensure(
    users.some(
      (u) =>
        u.id === "DEMO" && u.active && u.role === "SOURCE" && u.dept === "A",
    ),
    "Demo source missing",
  );
  return identities.length;
}
