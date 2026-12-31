import { demoPickerEnabled } from "../../lib/demo-mode.ts";
import { readFileSync } from "node:fs";
import { closePool, tx } from "../../lib/db.ts";
import { auditWorkflow } from "../../lib/workflow-audit.ts";
import {
  ensure,
  toolsReady,
  pilotDatabase,
  validateAccounts,
  validateSchema,
} from "../readiness.ts";
import { progress, seedCases } from "../pilot-cases.ts";

const prepare = process.argv[2] === "prepare";
ensure(process.env.DAT_TARGET === "server-pilot", "Private pilot required");
try {
  await toolsReady();
  const report = await tx(async (db) => {
    if (!prepare)
      await db.query(
        "SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY",
      );
    await pilotDatabase(db);
    const {
      rows: [role],
    } = await db.query(`SELECT rolname, rolsuper, rolcreaterole, rolcreatedb,
       has_schema_privilege('public','CREATE') AS can_create
       FROM pg_roles WHERE rolname=current_user`);
    ensure(
      role.rolname === (prepare ? "dat_owner" : "dat_app") &&
        !role.rolsuper &&
        !role.rolcreaterole &&
        !role.rolcreatedb &&
        role.can_create === prepare,
      "Unexpected database privileges",
    );
    const migrations = await validateSchema(db);
    if (prepare) {
      await db.query(readFileSync("deploy/server/grants.sql", "utf8"));
      await db.query(readFileSync("deploy/server/demo-themes.sql", "utf8"));
      await validateAccounts(db);
      await seedCases(db);
    }
    if (demoPickerEnabled()) {
      await db.query(
        "SELECT digest,expires_at FROM demo_theme_sessions LIMIT 0",
      );
      await db.query(
        "SELECT id,administrator,action,target,occurred_at FROM demo_theme_changes LIMIT 0",
      );
    }
    const audit = await auditWorkflow(db);
    const matrix = await progress(db);
    ensure(
      audit.consistent &&
        !matrix.some(
          ({ state }) => state === "MISSING" || state === "CONFLICT",
        ),
      "Reconciliation required",
    );
    return {
      migrations,
      ...audit,
      cases: Object.fromEntries(matrix.map((c) => [c.code, c.state])),
    };
  });
  console.log(JSON.stringify(report));
} finally {
  await closePool();
}
