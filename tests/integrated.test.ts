import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { config, pool, tx, demoPassword } from "../lib/db.ts";
import { operate } from "../lib/identity.ts";
import { allSamples } from "../lib/fixtures.ts";
import { auditWorkflow } from "../lib/workflow-audit.ts";
import { handle } from "../lib/http.ts";
import { deliver } from "../lib/distribution.ts";
import {
  sec,
  pic,
  manager,
  director,
  control,
  paper,
  create,
  forward,
  login,
  command,
  req,
  open,
  approve,
  count,
  type Case,
} from "./review-fixture.ts";

process.env.DAT_AI_MODE = "offline";
const send = async (c: Case, reason = "") =>
  req(c.path + "/release", sec, {
    action: "RELEASE",
    revision: c.revision,
    confirmed: true,
    reason,
    commandId: randomUUID(),
    decisionId: (await req(c.path, sec)).value.distribution.decision_id,
  });

test("IA01 switching identity invalidates only the replaced session, including its live connection", async () => {
  const old = await login("PIC2-A"),
    independent = await login("PIC2-A");
  const bad = await req("login", old, { id: "SECRETARY-B", password: "wrong" });
  assert.equal(bad.status, 401);
  assert.equal((await req("inbox", old)).status, 200);
  const response = await handle(
    new Request(config().origin + "/api/dashboard/stream", {
      headers: { cookie: old },
    }),
  );
  const stream = response.body!.getReader();
  try {
    assert.equal(response.status, 200);
    assert.match(
      new TextDecoder().decode((await stream.read()).value),
      /event: refresh/,
    );
    const changed = await req("login", old, {
      id: "SECRETARY-B",
      password: demoPassword("SECRETARY-B"),
    });
    assert.equal(changed.status, 200);
    assert.equal(
      (await req("inbox", changed.cookie)).value.user.id,
      "SECRETARY-B",
    );
    assert.equal((await req("inbox", independent)).status, 200);
    assert.equal((await req("dashboard", old)).status, 401);
    let event = new TextDecoder().decode((await stream.read()).value);
    for (let i = 0; i < 4 && event.startsWith(":"); i++)
      event = new TextDecoder().decode((await stream.read()).value);
    assert.match(event, /event: denied/);
    assert.equal((await stream.read()).done, true);
  } finally {
    await stream.cancel();
  }
  const attempts = await Promise.all([
    req("logout", independent, {}),
    req("logout", independent, {}),
  ]);
  assert.deepEqual(
    attempts.map((r) => r.status),
    [200, 200],
  );
  assert.equal((await req("dashboard", independent)).status, 401);
});

test("IA02 forwarding shares only the forwarding Secretary's layer and preserves other drafts privately", async () => {
  const c = await create();
  const second = await login("SECRETARY-B");
  await pool().query("UPDATE users SET dept='A' WHERE id='SECRETARY-B'");
  try {
    assert.equal((await open(c, second)).status, 200);
    for (const [user, note] of [
      [sec, "shared"],
      [second, "draft"],
    ])
      assert.equal(
        (await command(c, user, "SAVE", { version: 0, marks: [], note }))
          .status,
        200,
      );
    await forward(c, true, 1, "UNAVAILABLE");
    for (const user of [director, paper, sec]) {
      const data = (await command(c, user, "OPEN")).value;
      assert.deepEqual(
        data.layers.map((l: { note: string }) => l.note),
        ["shared"],
      );
    }
    assert.equal(await count("review_layers", c), 2);
  } finally {
    await pool().query("UPDATE users SET dept='B' WHERE id='SECRETARY-B'");
  }
});

async function revise(
  c: Case,
  revision: string,
  reference: string,
  correction = false,
) {
  const id = randomUUID(),
    form = new FormData();
  const link = { proposal: c.proposal, revision };
  form.set(
    "fields",
    JSON.stringify({
      id,
      version: 0,
      number: "G3",
      title: "Demo G3",
      category: "Demo",
      pic: "PIC-A",
      manager: "MANAGER-A",
      evidence: reference,
      ...(correction
        ? { correction: link }
        : { resubmission: { ...link, next: 1, note: "Perbaikan jumlah" } }),
    }),
  );
  const f = (await allSamples())[0];
  form.append(
    "files",
    new Blob([new Uint8Array(f.data)], { type: f.mime }),
    f.name,
  );
  assert.equal((await req("drafts", pic, form)).status, 200);
  return req("submit", pic, { id, version: 1 }, id);
}
async function correctedCycle() {
  const c = await create();
  await forward(c, false, 0, "UNAVAILABLE");
  assert.equal(
    (
      await command(c, director, "DECIDE", {
        ...approve,
        outcome: "REVISION_REQUIRED",
      })
    ).status,
    200,
  );
  assert.equal((await send(c, "Perbarui jumlah")).status, 200);
  const next = await revise(c, c.revision, "E-2");
  assert.equal(next.status, 201);
  const revision = next.value.revisionId;
  assert.equal(
    (
      await req(c.path + "/correction", sec, {
        revision,
        reason: "Ganti lampiran",
      })
    ).status,
    200,
  );
  return { c, revision };
}
test("IA03 corrections cannot reintroduce approval references from a previous cycle", async () => {
  const { c, revision } = await correctedCycle();
  const stale = await revise(c, revision, " e-1 ", true);
  assert.equal(stale.status, 422);
  assert.equal((await req(c.path, sec)).value.revision, revision);
});
test("IA04 correction retains its change note and policy but needs fresh verification", async () => {
  const { c, revision } = await correctedCycle();
  const next = await revise(c, revision, "E-2", true);
  assert.equal(next.status, 201);
  const head = (await req(c.path, sec)).value;
  assert.equal(head.evidence.revisionNote, "Perbaikan jumlah");
  assert.equal(head.revision_no, 1);
  assert.equal(head.snapshot_no, 1);
  assert.equal(head.verified, false);
  assert.equal(head.versions[1].reason, "Ganti lampiran");
  const policies = await pool().query(
    "SELECT version FROM revision_policies WHERE revision=ANY($1::uuid[])",
    [[revision, head.revision]],
  );
  assert.equal(policies.rowCount, 2);
  assert.equal(policies.rows[0].version, policies.rows[1].version);
  assert.equal((await req(c.path, director)).status, 404);
  assert.equal((await req(c.path, manager)).value.results.length, 1);
});

test("IA05 loss of ACK, assignment change, replay and revocation agree across G1–G5", async () => {
  const c = await create(0, undefined, true);
  await forward(c, false, 0, "UNAVAILABLE");
  assert.equal((await command(c, director, "DECIDE", approve)).status, 200);
  assert.equal((await send(c)).status, 200);
  const job = (await req(c.path, sec)).value.jobs[0];
  const token = (await command(c, sec, "OPEN")).value.data.token;
  const file = (await command(c, sec, "FINAL")).value;
  const later = new Date("2099-01-01");
  assert.equal(await deliver(job.id, "LOST_ACK"), "RETRY");
  const before = (await req("inbox", pic)).value.user;
  const sync = (dept: string) =>
    tx((db) =>
      operate(db, {
        action: "SYNC",
        id: "PIC-A",
        name: before.name,
        role: "PIC",
        dept,
        manager: "MANAGER-" + dept,
      }),
    );
  try {
    await sync("B");
    assert.equal((await req(c.path, pic)).status, 401);
    const moved = await login("PIC-A");
    for (const who of [moved, manager]) {
      assert.equal((await req(c.path, who)).status, 404);
      assert.equal((await req("results/" + c.revision, who)).status, 404);
      assert.equal((await req("evidence/" + token, who, file)).status, 404);
      const report = await req("dashboard/export", who, { confirmed: true });
      assert.equal(report.status, 200);
      assert.ok(
        !report.value.rows.some((row: { id: string }) => row.id === c.proposal),
      );
    }
    assert.equal(await deliver(job.id, undefined, later), "RETRY");
    assert.equal(await count("publications", c), 0);
  } finally {
    await sync("A");
  }
  const restored = await login("PIC-A");
  assert.equal((await req(c.path, restored)).value.outcome, null);
  await Promise.all([
    deliver(job.id, undefined, later),
    deliver(job.id, undefined, later),
  ]);
  for (const table of [
    "director_decisions",
    "releases",
    "callbacks",
    "callback_acks",
    "demo_source_results",
    "publications",
  ])
    assert.equal(await count(table, c), 1);
  assert.equal((await req("results/" + c.revision, restored)).status, 200);
  assert.equal((await open(c, control)).status, 200);
  assert.equal(
    (
      await command(c, control, "REVOKE", {
        confirmed: true,
        reason: "Pemeriksaan internal",
      })
    ).status,
    200,
  );
  for (const who of [restored, manager]) {
    assert.equal((await req(c.path, who)).value.outcome, "REVOKED");
    assert.equal((await req("results/" + c.revision, who)).status, 404);
    assert.equal(
      (await req("evidence/" + token, who, file)).value.valid,
      false,
    );
    const item = (await req("dashboard", who)).value.rows.find(
      (r: { id: string }) => r.id === c.proposal,
    );
    assert.equal(item.revoked, true);
  }
});

test("IA06 workflow audit rejects publication without ACK but accepts a pending callback and a matched replay", async () => {
  const c = await create(0, undefined, true);
  await forward(c, false, 0, "UNAVAILABLE");
  assert.equal(
    (await command(c, director, "DECIDE", { ...approve, outcome: "REJECTED" }))
      .status,
    200,
  );
  assert.equal((await send(c, "Periksa biaya")).status, 200);
  const job = (await req(c.path, sec)).value.jobs[0];
  const check = () =>
    tx(async (db) => {
      await db.query(
        "SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY",
      );
      return auditWorkflow(db);
    });
  const waiting = await check();
  assert.deepEqual(waiting.failures, {});
  assert.ok(waiting.counts.unacknowledged >= 1);
  await assert.rejects(
    tx(async (db) => {
      await db.query(
        "INSERT INTO publications(revision,pic,manager) VALUES($1,'PIC-A','MANAGER-A')",
        [c.revision],
      );
      const result = await auditWorkflow(db);
      assert.equal(result.consistent, false);
      assert.equal(result.failures.publication, 1);
      throw Error("rollback premature publication");
    }),
    /rollback premature publication/,
  );
  assert.equal(await count("publications", c), 0);
  assert.equal(await deliver(job.id), "DELIVERED");
  assert.equal(await deliver(job.id), "SKIP");
  const done = await check();
  assert.deepEqual(done.failures, {});
  assert.equal(done.counts.unacknowledged, waiting.counts.unacknowledged - 1);
  assert.equal(done.counts.publications, waiting.counts.publications + 1);
  assert.equal(done.counts.acknowledgments, waiting.counts.acknowledgments + 1);
  const key = process.env.DAT_SIGN_ACK!;
  try {
    process.env.DAT_SIGN_ACK = randomUUID();
    const mismatch = await check();
    assert.equal(mismatch.consistent, false);
    assert.ok(mismatch.failures.envelope >= 1);
  } finally {
    process.env.DAT_SIGN_ACK = key;
  }
});

test("IA07 dashboard and export reconcile to independent WIB event counts after corrections and revocations", async () => {
  const { value: report, status } = await req("dashboard", sec);
  assert.equal(status, 200);
  const exported = await req("dashboard/export?month=" + report.month, sec, {
    confirmed: true,
  });
  assert.equal(exported.status, 200);
  assert.deepEqual(exported.value.metrics, report.metrics);
  const result = await pool().query(
    `
    WITH records AS (
      SELECT r.proposal, rec.occurred_at received, c.forwarded_at forwarded,d.decided_at decided,d.outcome,u.completed_at completed
      FROM revisions r JOIN proposals p ON p.id=r.proposal
      LEFT JOIN review_events rec ON rec.revision=r.id AND rec.event='RECEIVED'
      LEFT JOIN review_cases c ON c.revision=r.id LEFT JOIN director_decisions d ON d.revision=r.id
      LEFT JOIN publications u ON u.revision=r.id WHERE p.dept='A'
    )
    SELECT count(*)::int snapshots,
      count(DISTINCT proposal) FILTER(WHERE to_char(received AT TIME ZONE 'Asia/Jakarta','YYYY-MM')=$1)::int received,
      count(*) FILTER(WHERE to_char(received AT TIME ZONE 'Asia/Jakarta','YYYY-MM')=$1)::int receipts,
      count(*) FILTER(WHERE to_char(forwarded AT TIME ZONE 'Asia/Jakarta','YYYY-MM')=$1)::int forwards,
      count(*) FILTER(WHERE to_char(decided AT TIME ZONE 'Asia/Jakarta','YYYY-MM')=$1)::int decisions,
      count(*) FILTER(WHERE outcome='APPROVED' AND to_char(decided AT TIME ZONE 'Asia/Jakarta','YYYY-MM')=$1)::int approved,
      count(*) FILTER(WHERE to_char(completed AT TIME ZONE 'Asia/Jakarta','YYYY-MM')=$1)::int completed
    FROM records`,
    [report.month],
  );
  const { snapshots, ...metrics } = result.rows[0];
  assert.equal(report.rows.length, snapshots);
  assert.equal(exported.value.rows.length, snapshots);
  for (const [name, value] of Object.entries(metrics))
    assert.equal(report.metrics.period[name], value, name);
});
