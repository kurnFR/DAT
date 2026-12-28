import { z } from "zod";
import { pool, tx } from "../lib/db.ts";
import { simulateAck } from "../lib/intake.ts";
import { issuers, operate } from "../lib/identity.ts";
import { sign } from "../lib/signatures.ts";

// Synthetic operator shell only. Never expose this dispatcher over HTTP.
try {
  const input = JSON.parse(process.argv[2] ?? "{}");
  const result = await tx(async (db) => {
    switch (input.action) {
      case "ACK": {
        const { proposal, revision, outcome } = z
          .strictObject({
            action: z.literal("ACK"),
            proposal: z.uuid(),
            revision: z.uuid(),
            outcome: z.enum(["REJECTED", "REVISION_REQUIRED"]),
          })
          .parse(input);
        await simulateAck(db, proposal, revision, outcome);
        return;
      }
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
