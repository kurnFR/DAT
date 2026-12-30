import { adminReport } from "../lib/appearance.ts";
import { z } from "zod";
import { pool, tx } from "../lib/db.ts";
import { policy } from "../lib/policy.ts";
import { issuers, operate } from "../lib/identity.ts";
import { sign } from "../lib/signatures.ts";

if (process.env.DAT_TARGET === "standalone")
  throw Error("Synthetic operator disabled");
// Synthetic operator shell only. Never expose this dispatcher over HTTP.
try {
  const input = JSON.parse(process.argv[2] ?? "{}");
  const result = await tx(async (db) => {
    switch (input.action) {
      case "REPORT_ACCESS":
      case "APPEARANCE_LOCKS":
        return adminReport(db, input);
      case "RELEASE_POLICY":
      case "RELEASE_POLICIES":
        return policy(db, input);
      case "DISTRIBUTION":
        return (
          await db.query(
            "SELECT * FROM delivery_status WHERE state NOT IN ('DELIVERED','SUPPRESSED') ORDER BY next_at NULLS FIRST",
          )
        ).rows;
      case "SOURCE_RESULTS":
        return (
          await db.query(
            "SELECT payload,applied_at FROM demo_source_results ORDER BY applied_at DESC",
          )
        ).rows;
      case "INCIDENTS":
        return (
          await db.query(
            "SELECT i.* FROM integration_incidents i LEFT JOIN reconciliation r ON r.incident=i.id WHERE r.incident IS NULL ORDER BY i.id DESC LIMIT 50",
          )
        ).rows;
      case "RESOLVE": {
        const { incident, note } = z
          .strictObject({
            action: z.literal("RESOLVE"),
            incident: z.int().positive(),
            note: z.string().trim().min(1).max(500),
          })
          .parse(input);
        await db.query(
          "INSERT INTO reconciliation(incident,note) VALUES($1,$2)",
          [incident, note],
        );
        return;
      }
      case "ASSERT": {
        const { provider, sub, nonce } = z
          .strictObject({
            action: z.literal("ASSERT"),
            provider: z.enum(["ENTRA", "SOURCE"]),
            sub: z.string().max(80),
            nonce: z.string().length(64),
          })
          .parse(input);
        const iat = Math.floor(Date.now() / 1000);
        const payload = JSON.stringify({
          iss: issuers[provider],
          sub,
          nonce,
          tenant: "demo-tenant",
          aud: "dat-local",
          iat,
          exp: iat + 120,
          mfa: true,
        });
        return { provider, payload, signature: sign(provider, payload) };
      }
      default:
        return operate(db, input);
    }
  });
  console.log(JSON.stringify(result ?? { ok: true }));
} catch {
  console.error("Operasi ditolak. Periksa parameter dan status simulasi.");
  process.exitCode = 1;
} finally {
  await pool().end();
}
