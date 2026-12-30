import { standalone, closePool, tx } from "../lib/db.ts";
import { invite } from "../lib/standalone.ts";
if (!standalone) throw Error("Standalone only");
try {
  const result = await tx(async (db) => {
    await db.query("SELECT pg_advisory_xact_lock(20261228)");
    if (process.argv[2] !== "--reset") {
      const { rowCount } = await db.query(`SELECT WHERE current_user='dat_owner'
        AND current_database()='dat_local' AND current_setting('cluster_name')='dat-standalone'
        AND NOT EXISTS (SELECT FROM users) AND NOT EXISTS (SELECT FROM departments)
        AND NOT EXISTS (SELECT FROM account_changes) AND NOT EXISTS (SELECT FROM proposals)`);
      if (rowCount) {
        await db.query(
          "INSERT INTO departments VALUES ('DAT','Administrasi DAT')",
        );
        await db.query(`INSERT INTO users(id,name,dept,role,local_enabled,require_mfa,salt,password_hash)
          VALUES ('ADMIN','Administrator DAT','DAT','ADMIN',false,true,'','')`);
      }
    }
    const {
      rows: [u],
    } = await db.query(
      "SELECT local_enabled FROM users WHERE id='ADMIN' AND role='ADMIN' AND current_user='dat_owner' FOR UPDATE",
    );
    if (!u || (u.local_enabled && process.argv[2] !== "--reset"))
      throw Error("Administrator already activated or wrong role");
    return invite(db, "ADMIN", "LOCAL_OPERATOR");
  });
  console.log(
    "ADMIN\n" + result.code + "\nExpires " + result.expires.toISOString(),
  );
} finally {
  await closePool();
}
