import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { type Cycle, summarize, monthWib } from "../lib/metrics.ts";
import { adminReport } from "../lib/appearance.ts";
import { handle } from "../lib/http.ts";
import { config, pool, tx } from "../lib/db.ts";
import { operate } from "../lib/identity.ts";
import { deliver } from "../lib/distribution.ts";
import {
  create,
  forward,
  sec,
  pic,
  manager,
  req,
  director,
  command,
  approve,
  login,
} from "./review-fixture.ts";
const report = async (actor: string, query = "") => {
  const r = await req("dashboard" + query, actor);
  assert.equal(r.status, 200, JSON.stringify(r.value.error));
  return r.value;
};
const stream = async (cookie: string, last = "") => {
  const res = await handle(
    new Request(config().origin + "/api/dashboard/stream", {
      headers: { cookie, "Last-Event-ID": last },
    }),
  );
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type")!, /event-stream/);
  const reader = res.body!.getReader();
  return {
    read: async () => new TextDecoder().decode((await reader.read()).value),
    close: () => reader.cancel(),
  };
};
test("05A WIB, distinct parents vs events, SLA, revision time, Hold overlap and zero denominator", () => {
  const dt = (hour: number) =>
    new Date(Date.parse("2026-11-30T17:00Z") + hour * 3600000).toISOString();
  const c: Cycle = {
    id: "x",
    seq: "1",
    title: "X",
    number: "1",
    owner: "P",
    pic: "PIC-A",
    channel: "SOURCE",
    revision: "rev0",
    rev: 0,
    snapshot: 0,
    submitted: dt(-1),
    received: dt(0),
    forwarded: dt(1),
    decided: dt(3),
    released: dt(4),
    completed: dt(5),
    method: "PAPER",
    outcome: "REVISION_REQUIRED",
    held: false,
    revoked: false,
    holdMs: 0,
    failed: 0,
    target: 5,
    version: 2,
    current: false,
  };
  const rows = [
    c,
    {
      ...c,
      rev: 1,
      revision: "rev1",
      submitted: dt(7),
      received: dt(8),
      forwarded: dt(9),
      decided: dt(10),
      released: dt(14),
      completed: dt(16),
      outcome: "APPROVED",
      holdMs: 3600000,
      current: true,
    },
  ];
  const s = summarize(rows, "2026-12");
  assert.deepEqual(s.period, {
    received: 1,
    receipts: 2,
    forwarded: 1,
    forwards: 2,
    decided: 1,
    approvedProposals: 1,
    rejectedProposals: 0,
    revisionProposals: 1,
    decisions: 2,
    approved: 1,
    revisions: 1,
    rejected: 0,
    completed: 2,
    met: 1,
    eligible: 2,
    sla: 50,
  });
  const repeats = summarize([c, { ...c, rev: 1, revision: "rev1" }], "2026-12");
  assert.equal(repeats.period.revisions, 2);
  assert.equal(repeats.period.revisionProposals, 1);
  assert.equal(s.average.approval, 11 * 3600000);
  assert.equal(s.average.release, 4 * 3600000);
  assert.equal(s.average.ack, 1.5 * 3600000);
  assert.equal(s.totals.revision, 2 * 3600000);
  assert.equal(s.totals.hold, 3600000);
  assert.equal(s.totals.release, 5 * 3600000);
  assert.equal(s.mom.approved, null);
  assert.equal(s.yoy.received, null);
  assert.equal(monthWib(new Date(dt(0))), "2026-12");
  const until = dt(31 * 24);
  assert.equal(
    summarize([{ ...c, received: until }], "2026-12").period.received,
    0,
  );
  assert.equal(summarize(rows, "2027-01").ytd.sla, null);
  const months = summarize(
    [
      ...rows,
      { ...c, decided: "2026-11-15T00:00Z" },
      { ...c, decided: "2025-12-15T00:00Z" },
    ],
    "2026-12",
  );
  assert.equal(months.mom.decisions, 100);
  assert.equal(months.yoy.decisions, 100);
});
test("05B reports, filters and exports withhold unreleased and unacknowledged decisions", async () => {
  const lead = await login("LEAD-A", true),
    audit = await login("AUDITOR-A", true),
    peer = await login("PIC2-A"),
    wrong = await login("SECRETARY-B");
  const c = await create(0, undefined, true);
  await forward(c);
  const before = await report(pic);
  assert.equal((await command(c, director, "DECIDE", approve)).status, 200);
  const view = await report(sec);
  assert.ok(view.metrics.backlog.unreleased >= 1);
  for (const who of [lead, audit, pic, manager]) {
    const r = await report(who);
    const item = r.rows.find((a: Cycle) => a.revision === c.revision);
    assert.equal(item.outcome, null);
    assert.equal(item.decided, null);
    assert.equal(
      (await report(who, "?method=ELECTRONIC")).rows.some(
        (a: Cycle) => a.revision === c.revision,
      ),
      false,
    );
  }
  assert.equal((await report(pic)).version, before.version);
  for (const who of [peer, wrong])
    assert.ok(
      !(await report(who)).rows.some((a: Cycle) => a.id === c.proposal),
    );
  for (const who of [audit, lead]) {
    assert.equal((await req(c.path, who)).status, 404);
    assert.equal((await req(c.path + "/release", who, {})).status, 403);
  }
  const decisionId = (await req(c.path, sec)).value.distribution.decision_id;
  assert.equal(
    (
      await req(c.path + "/release", sec, {
        action: "RELEASE",
        confirmed: true,
        reason: "",
        commandId: randomUUID(),
        decisionId,
        revision: c.revision,
      })
    ).status,
    200,
  );
  const job = (await req(c.path, sec)).value.jobs[0];
  assert.ok((await report(sec)).metrics.backlog.ack >= 1);
  const exportReport = await req("dashboard/export", manager, {
    confirmed: true,
  });
  assert.equal(exportReport.status, 200);
  assert.equal(exportReport.value.version, (await report(manager)).version);
  assert.equal(
    exportReport.value.rows.find((r: Cycle) => r.id === c.proposal).outcome,
    null,
  );
  assert.equal(
    (await req("dashboard/export", manager, { confirmed: false })).status,
    400,
  );
  assert.ok(
    (await pool().query("SELECT FROM report_exports WHERE actor='MANAGER-A'"))
      .rowCount,
  );
  assert.equal(await deliver(job.id), "DELIVERED");
  assert.equal(
    (await report(manager)).rows.find((r: Cycle) => r.id === c.proposal)
      .outcome,
    "APPROVED",
  );
  assert.equal((await req("dashboard?dept=B", sec)).status, 400);
  assert.equal((await req("dashboard?month=2026-13", sec)).status, 400);
});
test("05C SSE rechecks grants, skips rollback, deduplicates reconnect and isolates other departments", async () => {
  const who = await login("SECRETARY-A"),
    b = await login("SECRETARY-B");
  const cursor = (await report(who)).version,
    foreign = (await report(b)).version;
  const live = await stream(who, cursor);
  try {
    assert.match(await live.read(), /^: heartbeat/);
    await assert.rejects(
      tx(async (db) => {
        await db.query("UPDATE users SET name='Rollback' WHERE id='PIC-A'");
        throw Error("rollback");
      }),
    );
    assert.equal((await report(who)).version, cursor);
    await create();
    assert.equal((await report(b)).version, foreign);
    let event = await live.read();
    for (let n = 0; n < 5 && event.startsWith(":"); n++)
      event = await live.read();
    assert.match(event, /event: refresh\ndata: \{\}/);
    const newCursor = (await report(who)).version;
    const reconnect = await stream(who, cursor);
    assert.match(await reconnect.read(), /event: refresh/);
    await reconnect.close();
    const current = await stream(who, newCursor);
    assert.match(await current.read(), /^: heartbeat/);
    await current.close();
    await tx((db) => operate(db, { action: "REVOKE", id: "SECRETARY-A" }));
    let result = await live.read();
    for (let n = 0; n < 5 && result.startsWith(":"); n++)
      result = await live.read();
    assert.match(result, /event: denied/);
    assert.equal((await req("dashboard", who)).status, 401);
    assert.equal(
      (await req("dashboard/export", who, { confirmed: true })).status,
      401,
    );
  } finally {
    await live.close();
  }
});
test("05D saved presentation, per-department locks, explicit reporting deny and mandatory observer MFA", async () => {
  const who = await login("AUDITOR-B", true);
  assert.equal((await req("theme-settings", who)).status, 403);
  for (const theme of [
    "Corporate",
    "Indigo",
    "Marina",
    "Orchid",
    "Cakrawala",
    "Midnight",
    "Ocean",
    "Emerald",
    "Minimal",
    "Violet",
  ])
    assert.equal(
      (
        await req("preferences", who, {
          theme,
          accent: "teal",
          motion: "reduced",
          mode: "dark",
        })
      ).status,
      200,
    );
  assert.equal(
    (await req("preferences", await login("AUDITOR-B", true))).value.settings
      .theme,
    "Violet",
  );
  const locks = (locks: object) =>
    tx((db) =>
      adminReport(db, { action: "APPEARANCE_LOCKS", dept: "B", locks }),
    );
  const access = (allowed: boolean) =>
    tx((db) =>
      adminReport(db, {
        action: "REPORT_ACCESS",
        id: "AUDITOR-B",
        reason: "Demo",
        allowed,
      }),
    );
  try {
    await locks({ theme: "Ocean" });
    assert.equal((await req("preferences", who)).value.settings.theme, "Ocean");
    assert.equal(
      (await req("preferences", who, { theme: "Violet" })).status,
      403,
    );
    assert.equal((await req("preferences", pic)).value.locks.theme, undefined);
    await assert.rejects(
      tx((db) =>
        operate(db, { action: "POLICY", id: "AUDITOR-B", mfa: false }),
      ),
    );
    await access(false);
    assert.equal((await req("dashboard", who)).status, 401);
    const denied = await login("AUDITOR-B", true);
    assert.equal((await req("dashboard", denied)).status, 403);
    assert.equal((await req("dashboard/stream", denied)).status, 403);
  } finally {
    await locks({});
    await access(true);
  }
});
test("05E sample of 100 concurrent authorized dashboard reads", async () => {
  const times = await Promise.all(
    Array.from({ length: 100 }, async () => {
      const start = performance.now();
      await report(pic);
      return performance.now() - start;
    }),
  );
  console.log(
    "DAT dashboard n=100 same synthetic user p95 ms",
    Math.round(times.sort((a, b) => a - b)[94]),
  );
});
