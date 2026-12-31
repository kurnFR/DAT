import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { deliver } from "../lib/distribution.ts";
import {
  sec,
  pic,
  manager,
  director,
  paper,
  other,
  req,
  command,
  create,
  approve,
  forward,
  count,
} from "./review-fixture.ts";
import type { Notice } from "../lib/notices.ts";
process.env.DAT_AI_MODE = "offline";
const list = async (user: string): Promise<Notice[]> => {
  const result = await req("notices", user);
  assert.equal(result.status, 200);
  return result.value;
};

test("V2 integration checks expose only scoped counts, fail closed and never activate providers", async () => {
  assert.equal((await req("integration-status", "")).status, 401);
  assert.equal((await req("integration-status", pic)).status, 403);
  assert.equal(
    (await req("integration-status", director, { enable: true })).status,
    405,
  );
  const status = await req("integration-status", sec);
  assert.equal(status.status, 200);
  assert.equal(status.value.ocr, false);
  assert.equal(status.value.scanner, "simulation");
  assert.equal(status.value.externalDelivery, false);
  assert.doesNotMatch(
    JSON.stringify(status.value),
    /https?:|@|password|secret|token|PIC-A|postgres/i,
  );
  assert.equal((await req("notices", paper)).status, 403);
  assert.equal(
    (await req("notices", director, { action: "DECIDE" })).status,
    405,
  );
});

test("V2 links require a current event and recipient. A lost ACK never generates a card", async () => {
  const before = await list(pic);
  const c = await create(0, undefined, true);
  const incoming = (await list(sec))[0];
  assert.equal(incoming.event, "SUBMITTED");
  assert.deepEqual(Object.keys(incoming).sort(), [
    "event",
    "key",
    "number",
    "revision",
  ]);
  const path = "notices/" + incoming.key;
  assert.equal((await req(path, "")).status, 401);
  assert.equal((await req(path, sec)).value.revision, c.revision);
  assert.equal((await req(path, pic)).status, 404);
  await forward(c, false, 0, "UNAVAILABLE");
  assert.equal((await req(path, sec)).status, 404);
  const review = "notices/" + (await list(director))[0].key;
  assert.equal((await req(review, director)).value.revision, c.revision);
  assert.equal((await req(review, other)).status, 404);
  assert.equal(await count("director_decisions", c), 0);
  assert.equal((await command(c, director, "DECIDE", approve)).status, 200);
  assert.equal((await req(review, director)).status, 404);
  assert.deepEqual(await list(pic), before);
  assert.equal(
    (
      await req(c.path + "/release", sec, {
        action: "RELEASE",
        revision: c.revision,
        confirmed: true,
        reason: "",
        commandId: randomUUID(),
        decisionId: (await req(c.path, sec)).value.distribution.decision_id,
      })
    ).status,
    200,
  );
  const job = (await req(c.path, sec)).value.jobs[0];
  assert.equal(await deliver(job.id, "LOST_ACK"), "RETRY");
  assert.deepEqual(await list(pic), before);
  assert.equal((await list(sec))[0].event, "DELIVERY");
  assert.equal(
    await deliver(job.id, undefined, new Date("2099-01-01")),
    "DELIVERED",
  );
  const published = (await list(pic))[0];
  assert.equal(published.event, "PUBLISHED");
  assert.equal(
    (await req("notices/" + published.key, pic)).value.revision,
    c.revision,
  );
  assert.equal((await req("notices/" + published.key, manager)).status, 404);
  assert.equal((await list(manager))[0].event, "PUBLISHED");
  assert.doesNotMatch(JSON.stringify(published), /APPROVED|PIC-A|REJECTED/);
});
