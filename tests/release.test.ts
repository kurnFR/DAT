import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { pool, tx, digest } from "../lib/db.ts";
import { deadlines, policy, type Policy } from "../lib/policy.ts";
import { tick } from "../lib/release.ts";
import {
  acknowledge,
  deliver,
  receive,
  seal,
  runOnce,
} from "../lib/distribution.ts";
import {
  type Case,
  req,
  login,
  sec,
  director,
  paper,
  control,
  pic,
  manager,
  command,
  open,
  create,
  forward,
  approve,
  returned,
  count,
} from "./review-fixture.ts";
import { allSamples } from "../lib/fixtures.ts";
process.env.DAT_AI_MODE = "offline";
const later = new Date("2099-01-01T00:00:00Z");
const query = async (sql: string, args: unknown[] = []) =>
  (await pool().query(sql, args)).rows;
const state = async (c: Case, user = sec) => (await req(c.path, user)).value;
const request = (c: Case, body: object, actor = sec) =>
  req(c.path + "/release", actor, body);
const cmd = (c: Case, action: string) => ({
  action,
  revision: c.revision,
  confirmed: true,
  commandId: randomUUID(),
  reason: "Tinjau kembali rincian",
});
const release = async (c: Case) => ({
  ...cmd(c, "RELEASE"),
  decisionId: (await state(c)).distribution.decision_id,
});
const hold = async (c: Case, action = "HOLD") => ({
  ...cmd(c, action),
  holdVersion: (await state(c)).distribution.hold_version,
});
async function change(changes: object) {
  const v = (
    await query("SELECT max(version) version FROM release_policies")
  )[0].version;
  return tx((db) =>
    policy(db, { action: "RELEASE_POLICY", version: v, changes }),
  );
}
async function decide(c: Case, outcome = "APPROVED", isPaper = false) {
  await forward(c, isPaper, 0, "UNAVAILABLE");
  const result = await command(c, isPaper ? paper : director, "DECIDE", {
    ...(isPaper ? returned : approve),
    outcome,
  });
  assert.equal(result.status, 200, JSON.stringify(result.value));
  return c;
}
const consent = async (user: string, enabled: boolean) =>
  assert.equal((await req("consent", user, { enabled })).status, 200);

test("04A pinned WIB calendar, holiday, reminder through Hold and elapsed deadline", async () => {
  const c = await create();
  const p: Policy = (
    await query(
      "SELECT settings FROM release_policies ORDER BY version DESC LIMIT 1",
    )
  )[0].settings;
  const fri = new Date("2026-12-25T16:00:00+07:00");
  const d = deadlines(fri, "APPROVED", p);
  assert.equal(d.due?.toISOString(), "2026-12-26T09:00:00.000Z");
  assert.equal(d.reminder?.toISOString(), "2026-12-28T05:00:00.000Z");
  assert.equal(
    deadlines(fri, "APPROVED", {
      ...p,
      holidays: ["2026-12-28"],
    }).reminder?.toISOString(),
    "2026-12-29T05:00:00.000Z",
  );
  assert.equal(
    deadlines(fri, "APPROVED", { ...p, automatic: false }).due,
    null,
  );
  const settings = await change({
    startHour: 8,
    mode: "MANUAL",
    slaHours: 12,
    notify: ["PIC"],
    stamp: "DEMO INTERNAL",
  });
  assert.equal(settings.previous + 1, settings.version);
  await assert.rejects(change({ startHour: 17, endHour: 17 }));
  await assert.rejects(change({ manual: "BOTH" }));
  await decide(c);
  const before = (await state(c)).distribution;
  assert.deepEqual(before.settings, p);
  assert.equal(
    Date.parse(before.due_at) - Date.parse(before.decided_at),
    86400000,
  );
  const first = await hold(c);
  assert.equal((await request(c, first)).status, 200);
  assert.equal((await request(c, first)).value.replay, true);
  assert.equal((await request(c, { ...first, reason: "another" })).status, 409);
  assert.equal(await tick(c.revision, later), "WAIT");
  assert.equal(await tick(c.revision, later), "WAIT");
  const current = (await state(c)).distribution;
  assert.equal(current.due_at, before.due_at);
  assert.equal(current.reminder_at, before.reminder_at);
  assert.equal(
    current.events.filter((e: { action: string }) => e.action === "REMINDER")
      .length,
    1,
  );
  assert.equal((await request(c, await hold(c, "RESUME"))).status, 200);
  assert.equal(
    (await request(c, { ...first, commandId: randomUUID() })).status,
    409,
  );
  assert.equal(await tick(c.revision, later), "RELEASED");
  assert.equal(await tick(c.revision, later), "SKIP");
  const manual = await decide(await create());
  assert.equal(await tick(manual.revision, later), "SKIP");
  assert.equal((await state(manual)).distribution.due_at, null);
  await change(p);
});

test("04B manual during Hold cancels reminder, confirmation, revocation and assignment gates", async () => {
  const c = await decide(await create());
  const body = await release(c);
  const outsider = await login("PIC2-A");
  for (const actor of [pic, manager, director, control, outsider])
    assert.equal((await request(c, body, actor)).status, 403);
  assert.equal(
    (await request(c, body, await login("SECRETARY-B"))).status,
    404,
  );
  assert.equal((await request(c, { ...body, confirmed: false })).status, 400);
  assert.equal((await request(c, await hold(c))).status, 200);
  await pool().query("UPDATE users SET active=false WHERE id='MANAGER-A'");
  try {
    assert.equal((await request(c, body)).status, 409);
    assert.equal(await count("releases", c), 0);
  } finally {
    await pool().query("UPDATE users SET active=true WHERE id='MANAGER-A'");
  }
  const race = await Promise.all([
    request(c, body),
    request(c, { ...body, commandId: randomUUID() }),
  ]);
  assert.deepEqual(race.map((r) => r.status).sort(), [200, 409]);
  assert.equal(await tick(c.revision, later), "SKIP");
  assert.equal((await state(c)).distribution.reminded_at, null);
  const path = "results/" + c.revision;
  await pool().query("UPDATE users SET active=false WHERE id='MANAGER-A'");
  try {
    assert.equal((await req(path, pic)).status, 404);
    assert.deepEqual((await state(c, pic)).results, []);
  } finally {
    await pool().query("UPDATE users SET active=true WHERE id='MANAGER-A'");
  }
  assert.equal((await req(path, outsider)).status, 404);
  const file = await req(path, pic);
  assert.equal(digest(file.value), (await state(c, manager)).results[0].hash);
  const token = (
    await query("SELECT token FROM approval_artifacts WHERE revision=$1", [
      c.revision,
    ])
  )[0].token;
  assert.equal(
    (await req("evidence/" + token, manager, file.value)).value.valid,
    true,
  );
  assert.equal((await open(c, control)).status, 200);
  assert.equal(
    (await command(c, control, "REVOKE", { confirmed: true, reason: "Uji" }))
      .status,
    200,
  );
  assert.equal((await req(path, pic)).status, 404);
  assert.equal((await state(c, pic)).outcome, "REVOKED");
  assert.equal(
    (await req("evidence/" + token, manager, file.value)).value.valid,
    false,
  );
});
test("04B scheduler, manual release and Hold race. Missing stamp cannot publish", async () => {
  await change({ mode: "AUTOMATIC", delayHours: 1 });
  process.env.DAT_STAMP_MODE = "offline";
  let c: Case;
  try {
    c = await decide(await create());
  } finally {
    delete process.env.DAT_STAMP_MODE;
  }
  const d = (await state(c)).distribution;
  assert.equal(d.reminder_at, null);
  assert.equal(
    await tick(c.revision, new Date(Date.parse(d.due_at) - 1)),
    "WAIT",
  );
  assert.equal(await tick(c.revision, new Date(d.due_at)), "BLOCKED");
  assert.equal((await request(c, await release(c))).status, 409);
  assert.equal((await command(c, sec, "RETRY_STAMP")).value.stamped, true);
  const h = await hold(c),
    r = await release(c);
  const result = await Promise.all([
    request(c, h),
    tick(c.revision, later),
    request(c, r),
    tick(c.revision, later),
  ]);
  assert.equal(
    result.filter((x) => x === "RELEASED").length +
      Number(result[2].status === 200),
    1,
  );
  assert.equal(await count("releases", c), 1);
  assert.equal(await count("publications", c), 1);
  await change({ mode: "HYBRID", delayHours: 24 });
});
test("04C lost ACK, signatures, stale and mismatched envelopes, durable dedup and audited replay", async () => {
  await consent(pic, true);
  await consent(manager, true);
  const c = await decide(await create(0, undefined, true));
  assert.equal((await request(c, await release(c))).status, 200);
  const job = (await state(c)).jobs[0].id;
  const cb = (
    await query("SELECT * FROM callbacks WHERE revision=$1", [c.revision])
  )[0];
  const msg = seal("CALLBACK", cb.payload);
  await assert.rejects(receive({ ...msg, signature: "bad" }));
  await assert.rejects(receive(seal("CALLBACK", cb.payload, 1000)));
  assert.equal(await deliver(job, "LOST_ACK"), "RETRY");
  assert.equal(await count("demo_source_results", c), 1);
  assert.equal(await deliver(job), "SKIP");
  assert.equal(await deliver(job, "BAD_ACK", later), "RETRY");
  assert.equal(await deliver(job, "OFFLINE", later), "RECONCILE");
  const ack = await receive(msg);
  for (const key of ["eventId", "revisionId", "sourceSystemId"]) {
    await assert.rejects(
      acknowledge(
        c.revision,
        seal(
          "ACK",
          JSON.stringify({ ...JSON.parse(ack.payload), [key]: randomUUID() }),
        ),
      ),
    );
  }
  await assert.rejects(acknowledge(c.revision, seal("ACK", ack.payload, 1000)));
  assert.equal(await count("callback_acks", c), 0);
  assert.equal(await count("delivery_jobs", c), 1);
  for (const actor of [pic, manager]) {
    const view = await state(c, actor);
    assert.equal(view.outcome, null);
    assert.equal(view.released_at, null);
    assert.deepEqual(view.results, []);
    assert.equal(view.distribution, undefined);
    assert.equal((await req("results/" + c.revision, actor)).status, 404);
  }
  assert.equal((await state(c)).failed, true);
  assert.equal((await request(c, { ...cmd(c, "REPLAY"), job })).status, 200);
  await Promise.all([deliver(job), deliver(job)]);
  await acknowledge(c.revision, ack);
  for (const table of [
    "publications",
    "callback_acks",
    "releases",
    "demo_source_results",
  ])
    assert.equal(await count(table, c), 1);
  assert.equal(await count("delivery_jobs", c), 3);
  assert.equal((await state(c, pic)).outcome, "APPROVED");
  assert.equal(
    JSON.parse(cb.payload).sha256,
    digest((await req("results/" + c.revision, pic)).value),
  );
  await consent(pic, false);
  await consent(manager, false);
});
test("04D DAT, source, shared and disabled delivery. Opt-in, retries and withdrawal", async () => {
  for (const source of ["DAT_ONLY", "SOURCE_ONLY", "BOTH", "DISABLED"]) {
    await change({ source });
    await consent(pic, true);
    await consent(manager, true);
    const c = await decide(await create(0, undefined, true), "REJECTED");
    assert.equal((await request(c, await release(c))).status, 200);
    const callback = (await state(c)).jobs[0];
    assert.equal(await deliver(callback.id), "DELIVERED");
    const jobs = (await state(c)).jobs.filter(
      (j: { kind: string }) => j.kind === "WHATSAPP",
    );
    assert.equal(jobs.length, source === "DISABLED" ? 0 : 2);
    if (!jobs.length) continue;
    assert.equal(jobs[0].owner, source);
    process.env.DAT_WA_PAUSED = "1";
    try {
      assert.equal(
        (await req("integration-status", sec)).value.whatsappPaused,
        true,
      );
      assert.equal(await deliver(jobs[0].id), "PAUSED");
      assert.equal(
        (
          await query("SELECT state FROM delivery_status WHERE id=$1", [
            jobs[0].id,
          ])
        )[0].state,
        "PENDING",
      );
    } finally {
      delete process.env.DAT_WA_PAUSED;
    }
    assert.equal(await deliver(jobs[0].id, "PROVIDER_DOWN"), "RETRY");
    const failures = async (who: string) =>
      (await req("dashboard", who)).value.rows.find(
        (r: { revision: string }) => r.revision === c.revision,
      ).failed;
    assert.equal(await failures(sec), 1);
    assert.equal(await failures(pic), 0);
    assert.equal(await deliver(jobs[0].id, undefined, later), "DELIVERED");
    assert.equal(await failures(sec), 0);
    assert.equal(await deliver(jobs[0].id), "SKIP");
    await consent(jobs[1].recipient === "PIC-A" ? pic : manager, false);
    assert.equal(await deliver(jobs[1].id), "SUPPRESSED");
    const sent = await query("SELECT * FROM demo_messages WHERE job=$1", [
      jobs[0].id,
    ]);
    assert.equal(sent.length, 1);
    const senders = await query(
      "SELECT sender FROM demo_message_routes WHERE job=$1 ORDER BY sender",
      [jobs[0].id],
    );
    assert.deepEqual(
      senders.map((s) => s.sender),
      source === "BOTH"
        ? ["DAT", "SOURCE"]
        : [source === "SOURCE_ONLY" ? "SOURCE" : "DAT"],
    );
    assert.doesNotMatch(sent[0].body, /REJECTED|Tinjau|PIC-A/);
    assert.equal(await count("releases", c), 1);
  }
  await change({ source: "SOURCE_ONLY" });
  await consent(manager, false);
  const manual = await decide(await create());
  assert.equal((await request(manual, await release(manual))).status, 200);
  assert.equal(await count("delivery_jobs", manual), 1);
  const stats = await runOnce("OFFLINE");
  assert.ok(stats.DELIVERED >= 1);
  await consent(pic, false);
});
test("04E manual revision requires new approvals, current parent, note and renewed verification", async () => {
  const c = await decide(await create(), "REVISION_REQUIRED");
  async function submit(note: string, evidence: string, next = 1) {
    const id = randomUUID(),
      form = new FormData();
    form.set(
      "fields",
      JSON.stringify({
        id,
        version: 0,
        title: "Demo G3",
        number: "G3",
        category: "Demo",
        pic: "PIC-A",
        manager: "MANAGER-A",
        evidence,
        resubmission: {
          proposal: c.proposal,
          revision: c.revision,
          note,
          next,
        },
      }),
    );
    const f = (await allSamples())[0];
    form.append(
      "files",
      new Blob([new Uint8Array(f.data)], { type: f.mime }),
      f.name,
    );
    assert.equal((await req("drafts", sec, form)).status, 200);
    return req("submit", sec, { id, version: 1 }, id);
  }
  assert.equal((await submit("Baru", "E-2")).status, 409);
  assert.equal((await request(c, await release(c))).status, 200);
  assert.equal((await submit("Baru", "E-1")).status, 422);
  assert.equal((await submit("  ", "E-2")).status, 422);
  assert.equal((await submit("Baru", "E-2", 2)).status, 409);
  const race = await Promise.all([
    submit("Baru", "E-2"),
    submit("Baru", "E-3"),
  ]);
  assert.deepEqual(race.map((r) => r.status).sort(), [201, 409]);
  const head = await state(c, pic);
  assert.equal(head.revision_no, 1);
  assert.equal(head.verified, false);
  assert.equal(head.outcome, null);
  assert.equal(head.results[0].release_reason, "Tinjau kembali rincian");
  assert.equal(head.versions[1].note, "Baru");
  assert.equal(head.id, c.proposal);
});
for (const integrated of [false, true])
  for (const isPaper of [false, true])
    for (const outcome of ["APPROVED", "REJECTED", "REVISION_REQUIRED"]) {
      test(
        "04F " +
          (integrated ? "integrated" : "manual") +
          " " +
          (isPaper ? "paper" : "electronic") +
          " " +
          outcome,
        async () => {
          const c = await decide(
            await create(0, undefined, integrated, isPaper ? sec : pic),
            outcome,
            isPaper,
          );
          const body = await release(c);
          if (outcome !== "APPROVED") {
            assert.equal(await tick(c.revision, later), "SKIP");
            assert.equal(
              (await request(c, { ...body, reason: "  " })).status,
              422,
            );
            assert.equal((await request(c, await hold(c))).status, 409);
          }
          assert.equal((await request(c, body)).status, 200);
          assert.equal(await count("callbacks", c), Number(integrated));
          if (integrated) {
            assert.equal((await state(c, pic)).outcome, null);
            assert.equal(
              await deliver((await state(c)).jobs[0].id),
              "DELIVERED",
            );
          }
          assert.equal(await count("callback_acks", c), Number(integrated));
          for (const account of [pic, manager])
            assert.equal((await state(c, account)).outcome, outcome);
          assert.equal(await count("publications", c), 1);
        },
      );
    }
