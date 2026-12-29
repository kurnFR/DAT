import { pool } from "../lib/db.ts";

// Regression tests change assignments, policies and decisions. Keep them off the UAT volume.
if (process.env.DAT_TARGET)
  throw Error("Regression tests require a disposable demo");
try {
  const { rows } = await pool().query("SHOW cluster_name");
  if (rows[0].cluster_name === "dat-pilot") {
    console.error(
      "Uji regresi diblokir pada volume UAT. Gunakan volume demo terpisah.",
    );
    process.exitCode = 1;
  }
} finally {
  await pool().end();
}
