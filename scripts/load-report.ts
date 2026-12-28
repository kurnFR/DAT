import pg from "pg";
import { randomBytes } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import assert from "node:assert/strict";
import { config, digest } from "../lib/db.ts";
import { session } from "../lib/identity.ts";
import { principal, report } from "../lib/reporting.ts";

// Fully disposable metadata fixture. No identities, sessions or proposals are
// inserted into the application database.
const cfg = config();
const admin = new pg.Client({ connectionString: cfg.url });
const name = "dat_load_" + randomBytes(10).toString("hex");
const db = new pg.Pool({
  connectionString: new URL("/" + name, cfg.url).href,
  max: 10,
  statement_timeout: 12000,
});
let created = false;
await admin.connect();
try {
  await admin.query("CREATE DATABASE " + name + " TEMPLATE template0");
  created = true;
  await admin.query("REVOKE CONNECT ON DATABASE " + name + " FROM PUBLIC");
  for (const file of (await readdir("db/migrations"))
    .filter((f) => /^\d{3}_.*\.sql$/.test(f))
    .sort())
    await db.query(await readFile("db/migrations/" + file, "utf8"));
  await db.query(`
 INSERT INTO departments VALUES('A','Synthetic');
 INSERT INTO users(id,name,dept,role,salt,password_hash,local_enabled)
 SELECT 'M'||n,'Manager '||n,'A','MANAGER','x','x',false FROM generate_series(0,9) n;
 INSERT INTO users(id,name,dept,role,manager,salt,password_hash,local_enabled)
 SELECT 'P'||n,'PIC '||n,'A','PIC','M'||(n%10),'x','x',false FROM generate_series(0,99) n;
 INSERT INTO proposals(dept,channel,pic,manager,uploader,title,number,category)
 SELECT 'A','MANUAL','P'||(n%100),'M'||(n%10),'P'||(n%100),'Proposal '||n,'TEST-'||n,'Benchmark' FROM generate_series(0,999) n;
 INSERT INTO drafts(id,actor,dept,fields,submitted) SELECT id,pic,dept,'{}',true FROM proposals;
 INSERT INTO revisions(proposal,evidence,draft_id) SELECT id,'{}',id FROM proposals;
 INSERT INTO revision_policies SELECT id,2 FROM revisions;
 INSERT INTO audit(revision,actor,role,event) SELECT r.id,p.pic,'PIC','SUBMITTED' FROM revisions r JOIN proposals p ON p.id=r.proposal;
 INSERT INTO users(id,name,dept,role,salt,password_hash,local_enabled) VALUES('S0','Synthetic Secretary','A','SECRETARY','x','x',false);
 INSERT INTO review_events(revision,actor,role,event) SELECT id,'S0','SECRETARY','RECEIVED' FROM revisions;
 ANALYZE;
 `);
  const members = Array.from({ length: 100 }, (_, i) =>
    i < 10 ? "M" + i : "P" + i,
  );
  const keys = await Promise.all(
    members.map(async (id) => {
      const c = await db.connect();
      try {
        return digest(await session(c, id));
      } finally {
        c.release();
      }
    }),
  );
  const url = new URL(cfg.origin + "/api/dashboard");
  const results = await Promise.all(
    keys.map(async (sid) => {
      const start = performance.now();
      const c = await db.connect();
      try {
        await c.query("BEGIN");
        const actor = await principal(c, sid);
        const output = await report(c, actor, url, false);
        await c.query("COMMIT");
        assert.equal(output.rows.length, actor.role === "PIC" ? 10 : 100);
        assert.ok(
          output.rows.every((r) =>
            actor.role === "PIC"
              ? r.pic === actor.id
              : Number(r.pic.slice(1)) % 10 === Number(actor.id.slice(1)),
          ),
        );
        JSON.stringify(output);
        return performance.now() - start;
      } finally {
        c.release();
      }
    }),
  );
  console.log(
    JSON.stringify({
      mode: "synthetic",
      concurrent: results.length,
      proposals: 1000,
      managers: 10,
      pics: 90,
      p95ms: Math.ceil(results.sort((a, b) => a - b)[94]),
      scope: "pool wait, session checks, report and serialization",
    }),
  );
} finally {
  await db.end();
  try {
    if (created) await admin.query("DROP DATABASE " + name);
  } finally {
    await admin.end();
  }
}
