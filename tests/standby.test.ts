import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  create,
  forward,
  sec,
  pic,
  req,
  director,
  command,
  approve,
} from "./review-fixture.ts";
import { deliver } from "../lib/distribution.ts";

// Leave one accepted callback with a lost reply for the isolated restore drill.
test("05F outstanding ACK stays private and visible to operations for restore reconciliation", async () => {
  const c = await create(0, undefined, true);
  await forward(c);
  assert.equal((await command(c, director, "DECIDE", approve)).status, 200);
  const decisionId = (await req(c.path, sec)).value.distribution.decision_id;
  assert.equal(
    (
      await req(c.path + "/release", sec, {
        action: "RELEASE",
        revision: c.revision,
        decisionId,
        confirmed: true,
        commandId: randomUUID(),
        reason: "",
      })
    ).status,
    200,
  );
  const job = (await req(c.path, sec)).value.jobs[0];
  assert.equal(await deliver(job.id, "LOST_ACK"), "RETRY");
  assert.equal((await req("dashboard", pic)).value.metrics.backlog.ack, 0);
  const report = (await req("dashboard", sec)).value;
  assert.ok(report.metrics.backlog.ack >= 1);
  assert.equal(
    report.rows.find((r: { revision: string }) => r.revision === c.revision)
      .failed,
    0,
  );
});
