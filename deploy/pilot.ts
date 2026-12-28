import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { closePool, tx } from "../lib/db.ts";
import { auditWorkflow } from "../lib/workflow-audit.ts";
import {
  ensure,
  localConfig,
  toolsReady,
  pilotDatabase,
  validateAccounts,
  validateSchema,
} from "./readiness.ts";
import { progress, seedCases } from "./pilot-cases.ts";
import { writeEvidence } from "./evidence.ts";

const mode = process.argv[2];
let stage = "command";
function compose(args: string[]) {
  // Never dispatch a pilot to a remote Docker context.
  ensure(
    !process.env.DOCKER_HOST || process.env.DOCKER_HOST.startsWith("unix://"),
    "Local Docker only",
  );
  const [context] = JSON.parse(
    execFileSync("docker", ["context", "inspect"], {
      encoding: "utf8",
      timeout: 10000,
    }),
  );
  const socket = context.Endpoints.docker.Host;
  ensure(socket.startsWith("unix://"), "Local Docker socket required");
  execFileSync(
    "docker",
    [
      "compose",
      "-p",
      "dat-pilot",
      "--env-file",
      ".env.local",
      "-f",
      "deploy/compose.pilot.yaml",
      ...args,
    ],
    { stdio: "inherit" },
  );
}
async function snapshot() {
  return tx(async (db) => {
    await db.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY");
    await pilotDatabase(db);
    const migrations = await validateSchema(db);
    const audit = await auditWorkflow(db);
    const matrix = await progress(db);
    return { migrations, audit, matrix };
  });
}
async function main() {
  ensure(
    ["prepare", "stop", "check", "evidence", "seed"].includes(mode),
    "Unknown action",
  );
  stage = "private .env.local";
  if (mode === "prepare" && !existsSync(".env.local"))
    execFileSync(process.execPath, ["scripts/setup.mjs"]);
  if (mode === "stop") {
    stage = "local Docker Compose stop";
    compose(["stop", "db"]);
    return;
  }
  localConfig();
  process.env.NEXT_TELEMETRY_DISABLED = "1";
  if (mode !== "evidence") {
    stage = "Node 24, Poppler, Tesseract eng and scanner";
    await toolsReady();
  }
  if (mode === "prepare") {
    stage = "local Docker Compose on port 55432";
    compose(["up", "-d", "--wait", "--wait-timeout", "90", "db"]);
    stage = "pilot database migration";
    execFileSync(
      process.execPath,
      ["--experimental-strip-types", "scripts/migrate.ts", "--pilot"],
      { stdio: "pipe" },
    );
  }
  if (mode === "prepare" || mode === "seed") {
    stage = "database, identities and synthetic intake";
    const seed = await tx(async (db) => {
      await pilotDatabase(db);
      await validateSchema(db);
      await validateAccounts(db);
      const audit = await auditWorkflow(db);
      ensure(audit.consistent, "Reconcile first");
      return seedCases(db);
    });
    console.log(JSON.stringify(seed));
  }
  stage = "read-only snapshot and migration checksums";
  const { migrations, audit, matrix } = await snapshot();
  console.log(
    JSON.stringify({
      mode: "synthetic",
      migrations,
      audit,
      states: Object.fromEntries(matrix.map((c) => [c.code, c.state])),
      humanAcceptance: false,
      productionAuthorized: false,
    }),
  );
  if (mode === "evidence") {
    stage = "private UAT evidence";
    console.log(writeEvidence(matrix));
    return;
  }
  stage = "workflow and UAT fixtures";
  ensure(
    audit.consistent &&
      !matrix.some((c) => ["CONFLICT", "MISSING"].includes(c.state)),
    "Check workflow",
  );
  if (mode === "prepare") {
    stage = "local Next.js build";
    execFileSync(
      process.execPath,
      ["node_modules/next/dist/bin/next", "build", "--webpack"],
      { stdio: "inherit" },
    );
  }
  if (mode !== "seed") {
    stage = "pilot accounts, MFA and build";
    const accounts = await tx(async (db) => {
      await db.query("SET TRANSACTION READ ONLY");
      await pilotDatabase(db);
      return validateAccounts(db);
    });
    ensure(existsSync(".next/BUILD_ID"), "Build required");
    console.log(
      JSON.stringify({
        localRuntimeReady: true,
        accounts,
        workerStarted: false,
        productionAuthorized: false,
      }),
    );
  }
}
try {
  await main();
} catch {
  console.error(
    "DAT local pilot blocked at " + stage + ". See docs/PILOT_LOCAL.md",
  );
  process.exitCode = 1;
} finally {
  // If a guard failed before the first connection, do not initialize a pool.
  await closePool();
}
