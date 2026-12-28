import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { cases, classify, progress, seedCases } from "../deploy/pilot-cases.ts";
import {
  validateConfig,
  validateSchema,
  pilotDatabase,
} from "../deploy/readiness.ts";
import { evidenceCsv } from "../deploy/evidence.ts";
import { pool, tx } from "../lib/db.ts";
import { after } from "node:test";

after(async () => {
  await pool().end();
});
test("P01 reject non-local settings, shared secrets, fault modes and mismatched database credentials", () => {
  const values = parseEnv(readFileSync(".env.local", "utf8"));
  validateConfig(values);
  for (const patch of [
    { DAT_MODE: "production" },
    { DAT_ORIGIN: "https://example.invalid" },
    { DATABASE_URL: "postgres://dat:demo@example.invalid:55432/dat_g1" },
    { POSTGRES_PASSWORD: "a".repeat(48) },
    { DAT_SIGN_CALLBACK: values.DAT_SIGN_ACK },
    { DAT_PASSWORD_LEAD_A: "" },
    { DAT_DEMO_FAULT: "OFFLINE" },
    { DAT_SCAN_MODE: "disabled" },
  ])
    assert.throws(() => validateConfig({ ...values, ...patch }));
});
test("P02 non-pilot database fails identification and schema drift stops preflight", async () => {
  await assert.rejects(tx(pilotDatabase), /Pilot database required/);
  await assert.rejects(
    tx(async (db) => {
      await validateSchema(db);
      await db.query("UPDATE dat_migrations SET hash='bad' WHERE version=1");
      await validateSchema(db);
    }),
    /Schema checksum mismatch/,
  );
  await tx(validateSchema);
});
test("P03 twelve unique combinations and both uploaders for each manual outcome", () => {
  assert.equal(
    new Set(cases.map((c) => [c.channel, c.method, c.expected].join("/"))).size,
    12,
  );
  for (const outcome of ["APPROVED", "REJECTED", "REVISION_REQUIRED"])
    assert.deepEqual(
      cases
        .filter((c) => c.channel === "MANUAL" && c.expected === outcome)
        .map((c) => c.uploader)
        .sort(),
      ["PIC-A", "SECRETARY-A"],
    );
});
test("P04 the matrix never treats missing ACKs, wrong methods or revocations as a match", () => {
  const plan = cases[0];
  const row = {
    ...plan,
    outcome: plan.expected,
    received: true,
    verified: true,
    forwarded: true,
    correction: false,
    revoked: false,
    held: false,
    released: true,
    published: true,
    acknowledged: true,
  };
  assert.equal(classify(plan, row), "MATCH");
  assert.equal(classify(plan, { ...row, acknowledged: false }), "CONFLICT");
  assert.equal(
    classify(plan, { ...row, acknowledged: false, published: false }),
    "WAIT_ACK",
  );
  assert.equal(classify(plan, { ...row, method: "PAPER" }), "MISMATCH");
  assert.equal(classify(plan, { ...row, revoked: true }), "REVOKED");
  assert.equal(
    classify(plan, { ...row, held: true, released: false, published: false }),
    "HOLD",
  );
});
test("P05 private worksheet lists P0, AT-58 to AT-79 and extended scenarios without signing off", () => {
  const matrix = cases.map((c) => ({ ...c, state: "MATCH" }));
  const csv = evidenceCsv(
    matrix,
    readFileSync("DAT_MASTER_PRD.md", "utf8"),
    "a".repeat(40),
    "2026-12-28T00:00:00Z",
  );
  const lines = csv.trim().split("\r\n").slice(1);
  assert.equal(lines.length, 66);
  assert.equal(lines.filter((l) => l.startsWith('"AT-')).length, 22);
  assert.equal(lines.filter((l) => l.startsWith('"UAT-')).length, 12);
  assert.ok(lines.every((l) => l.endsWith('"NOT_RUN"')));
  assert.ok(!csv.includes(process.env.DAT_SOURCE_TOKEN!));
});
test("P06 conflicting case number stops the whole seed without overwriting existing proposals", async () => {
  await assert.rejects(
    tx(async (db) => {
      await db
        .query(
          "INSERT INTO proposals(dept,channel,pic,manager,uploader,title,number,category) VALUES('A','MANUAL','PIC-A','MANAGER-A','PIC-A','Other','UAT-12','Demo') RETURNING id",
        )
        .then(async (result) => {
          const id = result.rows[0].id;
          await db.query(
            "INSERT INTO drafts(id,actor,dept,fields,submitted) VALUES($1,'PIC-A','A','{}',true)",
            [id],
          );
          await db.query(
            "INSERT INTO revisions(proposal,evidence,draft_id) VALUES($1,'{}',$1)",
            [id],
          );
        });
      assert.equal((await progress(db)).at(-1)?.state, "CONFLICT");
      await seedCases(db);
    }),
    /UAT number conflict/,
  );
  assert.ok((await tx(progress)).every((c) => c.state === "MISSING"));
});
