import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";
import { randomUUID } from "node:crypto";
import { pool } from "../lib/db.ts";
import { disabled } from "../lib/v2.ts";
import { defaults, timing, sortInbox } from "../lib/queue.ts";
import {
  req,
  sec,
  director,
  manager,
  pic,
  other,
  paper,
  create,
  command,
  open,
  approve,
  count,
} from "./review-fixture.ts";
process.env.DAT_AI_MODE = "offline";
beforeEach(async (t) => {
  const actors = ["SECRETARY-A", "DIRECTOR-A"];
  const original = await pool().query(
    "SELECT actor,settings FROM presentation WHERE actor=ANY($1)",
    [actors],
  );
  if (!("after" in t)) throw Error("Test context required");
  t.after(async () => {
    for (const actor of actors)
      await pool().query("UPDATE presentation SET settings=$2 WHERE actor=$1", [
        actor,
        original.rows.find((row) => row.actor === actor)?.settings ?? {},
      ]);
  });
});
const settings = async (who: string, on: boolean) => {
  const latest = (await req("review-settings", who)).value.current[0];
  const result = await req("review-settings", who, {
    scope: "*:*",
    version: latest?.version ?? "0",
    reason: "Antrean QA",
    flags: { ...disabled, queue: on, tracking: on, sla: on, templates: on },
  });
  assert.equal(result.status, 200);
};
const read = async (who: string) => (await req("inbox", who)).value.worklist;
test("SLA thresholds use elapsed receipt hours, never treat missing clocks as late", () => {
  const base = Date.parse("2026-12-30T01:00:00Z");
  const clock = {
    deadline: new Date(base + 36000000).toISOString(),
    target: 10,
  };
  assert.equal(timing(undefined, base), undefined);
  assert.equal(timing(clock, base), "active");
  assert.equal(timing(clock, base + 28800000), "soon");
  assert.equal(timing(clock, base + 36000000), "soon");
  assert.equal(timing(clock, base + 36000001), "late");
});
test("Account-specific favorites preserve appearance, reject other roles and stale edits", async () => {
  await settings(sec, true);
  const current = await read(sec);
  const name = "Menunggu verifikasi";
  const base = {
    actor: "SECRETARY-A",
    role: "SECRETARY",
    dept: "A",
    version: current.personal.version,
  };
  const save = {
    ...base,
    action: "SAVE",
    name,
    replace: false,
    filters: { ...defaults, stage: "verify", channel: "MANUAL" },
  };
  const send = (data: object, user = sec) => req("inbox/views", user, data);
  try {
    assert.equal((await send(save, pic)).status, 403);
    assert.equal((await send({ ...save, dept: "B" })).status, 403);
    assert.equal(
      (await send({ ...save, filters: { ...defaults, stage: "APPROVE" } }))
        .status,
      400,
    );
    const version = (await send(save)).value.version;
    assert.equal(version, base.version + 1);
    assert.equal((await send(save)).status, 409);
    const prefs = await req("preferences", sec, { density: "compact" });
    assert.equal(prefs.status, 200);
    assert.doesNotMatch(
      JSON.stringify(prefs.value),
      /inboxViews|Menunggu verifikasi/,
    );
    assert.equal((await read(sec)).personal.views[0].name, name);
    assert.equal((await read(director))?.personal, undefined);
    const updated = (
      await send({
        ...save,
        version,
        replace: true,
        filters: { ...defaults, order: "old" },
      })
    ).value;
    assert.equal(updated.views[0].filters.order, "old");
    const on = (
      await send({
        ...base,
        version: updated.version,
        action: "SHORTCUTS",
        enabled: true,
      })
    ).value;
    assert.equal(on.shortcuts, true);
    await settings(sec, false);
    assert.equal(await read(sec), undefined);
    assert.equal((await send(save)).status, 403);
    await settings(sec, true);
    assert.equal((await read(sec)).personal.shortcuts, true);
    const removed = await send({
      ...base,
      action: "REMOVE",
      name,
      version: on.version,
    });
    assert.deepEqual(removed.value.views, []);
    await req("preferences", sec, {
      density: prefs.value.locks.density ?? "roomy",
    });
  } finally {
    await settings(sec, false);
  }
});
test("Only the Director opening the forwarded book counts. Only internal inboxes see clocks and editable templates are audited", async () => {
  await settings(sec, true);
  await settings(director, true);
  try {
    const c = await create();
    const correction = {
      revision: c.revision,
      template: "file-v1",
      reason: "Lengkapi {{rincian}}",
    };
    assert.equal(
      (await req(c.path + "/correction", sec, correction)).status,
      422,
    );
    assert.equal(
      (
        await req(c.path + "/correction", sec, {
          ...correction,
          reason: "Periksa berkas halaman 1.",
        })
      ).status,
      200,
    );
    const next = await create(0, c);
    const result = await req("inbox", sec);
    const view = result.value.worklist;
    assert.equal(view.clocks[c.revision], undefined);
    const clock = view.clocks[next.revision];
    assert.ok(clock.deadline && clock.target);
    assert.equal(await read(pic), undefined);
    assert.equal(await read(manager), undefined);
    assert.equal(await read(other), undefined);
    const rows = sortInbox(
      result.value.items,
      { ...defaults, stage: "forward" },
      view,
      view.now,
    );
    assert.ok(rows.some((i) => i.revision === next.revision));
    assert.equal(
      (await command(next, sec, "PRINTED", { confirmed: true })).status,
      200,
    );
    assert.equal(
      (
        await command(next, sec, "FORWARD", {
          confirmed: true,
          aiStatus: "UNAVAILABLE",
          version: 0,
        })
      ).status,
      200,
    );
    assert.equal((await open(next, paper)).status, 200);
    assert.equal((await read(sec)).clocks[next.revision].opened, undefined);
    assert.equal((await open(next, director)).status, 200);
    const first = (await read(sec)).clocks[next.revision].opened;
    assert.ok(first);
    await open(next, director);
    assert.equal((await read(sec)).clocks[next.revision].opened, first);
    const decision = {
      ...approve,
      outcome: "REJECTED",
      reason: "Catatan internal",
      template: "revise-budget-v1",
    };
    assert.equal(
      (await command(next, director, "DECIDE", decision)).status,
      422,
    );
    assert.equal(await count("director_decisions", next), 0);
    assert.equal(
      (
        await command(next, director, "DECIDE", {
          ...decision,
          template: "reject-budget-v1",
        })
      ).status,
      200,
    );
    assert.doesNotMatch(
      JSON.stringify((await req(next.path, pic)).value),
      /Catatan internal|reject-budget-v1|REJECTED/,
    );
    const release = {
      revision: next.revision,
      action: "RELEASE",
      reason: "Alasan final sudah disunting.",
      template: "release-reject-v1",
      confirmed: true,
      commandId: randomUUID(),
      decisionId: (await req(next.path, sec)).value.distribution.decision_id,
    };
    assert.equal(
      (
        await req(next.path + "/release", sec, {
          ...release,
          reason: "{{rincian}}",
        })
      ).status,
      422,
    );
    for (let i = 0; i < 2; i++)
      assert.equal(
        (await req(next.path + "/release", sec, release)).status,
        200,
      );
    assert.equal((await read(sec)).clocks[next.revision].deadline, undefined);
    await settings(sec, false);
    const audit = await pool().query(
      "SELECT payload FROM review_events WHERE revision=$1 AND event='REASON_TEMPLATE' ORDER BY id",
      [next.revision],
    );
    assert.deepEqual(
      audit.rows.map((row) => row.payload.id),
      ["reject-budget-v1", "release-reject-v1"],
    );
    assert.equal(audit.rows[1].payload.final, release.reason);
    assert.equal(
      (await req(next.path, manager)).value.results[0].release_reason,
      release.reason,
    );
  } finally {
    await settings(sec, false);
    await settings(director, false);
  }
});
