import { pool, tx } from "../lib/db.ts";
import { auditWorkflow } from "../lib/workflow-audit.ts";

try {
  const result = await tx(async (db) => {
    await db.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY");
    return auditWorkflow(db);
  });
  console.log(JSON.stringify(result));
  if (!result.consistent || !result.counts.snapshots) process.exitCode = 1;
} finally {
  await pool().end();
}
