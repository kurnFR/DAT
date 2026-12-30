import { execFileSync } from "node:child_process";
import { closePool, standalone, tx } from "../lib/db.ts";
import { ensure, validateSchema } from "../deploy/readiness.ts";
import { scannerStatus, inspectStream } from "../lib/clamd.ts";
import { verifyEnrollmentKeys } from "../lib/standalone.ts";
import { auditWorkflow } from "../lib/workflow-audit.ts";

ensure(standalone, "Standalone required");
try {
  const scan = await scannerStatus();
  console.log(JSON.stringify({ scan }));
  const sample = Buffer.from("DAT scanner readiness");
  if (process.argv[2] === "--expect-quarantine") {
    // Local application parity only. An unreachable scanner is still a failure.
    const date = Date.parse(scan.version.split("/")[2] + " UTC");
    ensure(
      /^ClamAV [^/]+\/\d+\//.test(scan.version) &&
        Date.now() - date > 86400000 &&
        !scan.ready &&
        !(await inspectStream(sample)),
      "Expected a responding scanner with expired definitions blocking uploads",
    );
    console.warn(
      "Standalone restricted: definitions expired, uploads quarantined. Full readiness check still required.",
    );
  } else {
    ensure(
      scan.ready && (await inspectStream(sample)),
      "Scanner unavailable or definitions older than 24 hours",
    );
  }
  const languages = execFileSync("/usr/bin/tesseract", ["--list-langs"], {
    encoding: "utf8",
  }).split(/\s+/);
  ensure(
    languages.includes("ind") && languages.includes("eng"),
    "Missing OCR language",
  );
  const report = await tx(async (db) => {
    await db.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY");
    const { rowCount } =
      await db.query(`SELECT FROM pg_roles WHERE rolname=current_user AND current_user='dat_app'
      AND NOT rolsuper AND NOT rolcreatedb AND NOT rolcreaterole AND NOT has_schema_privilege('public','CREATE')
      AND current_database()='dat_local' AND current_setting('cluster_name')='dat-standalone'
      AND current_setting('server_version_num')::int/10000=16
      AND (EXISTS (SELECT FROM users WHERE id='ADMIN' AND active AND role='ADMIN')
        OR (NOT EXISTS (SELECT FROM users) AND NOT EXISTS (SELECT FROM departments)
            AND NOT EXISTS (SELECT FROM proposals) AND NOT EXISTS (SELECT FROM account_changes)
            AND NOT EXISTS (SELECT FROM sop_versions)))
      AND NOT EXISTS (SELECT FROM identity_providers WHERE enabled)
      AND (SELECT settings FROM release_policies ORDER BY version DESC LIMIT 1)
      @> '{"mode":"MANUAL","automatic":false,"source":"DISABLED","manual":"DISABLED","stamp":"UJI LOKAL"}'`);
    ensure(rowCount, "Unexpected standalone privileges, database or policy");
    const migrations = await validateSchema(db);
    await verifyEnrollmentKeys(db);
    const report = await auditWorkflow(db);
    ensure(report.consistent, "Workflow reconciliation required");
    const mail = (
      await db.query(
        "SELECT state,count(*)::int AS total FROM mail_queue GROUP BY state ORDER BY state",
      )
    ).rows;
    return { migrations, mail, ...report };
  });
  console.log(JSON.stringify(report));
  ensure(
    !report.mail.some((row) => row.state === "FAILED"),
    "Check failed test mail in administration",
  );
} finally {
  await closePool();
}
