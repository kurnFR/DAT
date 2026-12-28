// CI-only. Never invoke on a shared training volume.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { createServer } from "node:net";
import { config, demoPassword, digest, pool, tx } from "../lib/db.ts";
import { operate } from "../lib/identity.ts";
import { runOnce } from "../lib/distribution.ts";
import { auditWorkflow } from "../lib/workflow-audit.ts";
import { pilotDatabase } from "../deploy/readiness.ts";
import { progress } from "../deploy/pilot-cases.ts";

assert.ok(
  process.env.CI === "true" && process.env.DAT_PILOT_REHEARSAL === "disposable",
);
const { origin } = config();
const cookies = new Map();
async function call(path, actor = "", body, status = 200) {
  const res = await fetch(origin + "/api/" + path, {
    method: body ? "POST" : "GET",
    redirect: "error",
    signal: AbortSignal.timeout(45000),
    headers: {
      origin,
      cookie: cookies.get(actor) ?? "",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  assert.equal(res.status, status, path + " " + actor);
  if (path === "login") {
    const token = res.headers.get("set-cookie");
    assert.ok(token?.includes("HttpOnly") && token.includes("SameSite=Strict"));
    cookies.set(body.id, token.split(";")[0]);
  }
  return res.headers.get("content-type")?.includes("json")
    ? res.json()
    : Buffer.from(await res.arrayBuffer());
}
const sec = "SECRETARY-A",
  pic = "PIC-A",
  manager = "MANAGER-A",
  director = "DIRECTOR-A",
  paper = "RECORDER-A";
async function exercise(plan, item) {
  const path = "proposals/" + item.id;
  const { revision } = item;
  const isPaper = plan.method === "PAPER";
  const reviewer = isPaper ? paper : director;
  assert.equal(item.channel, plan.channel);
  assert.equal(item.uploader, plan.uploader);
  await call(path, "SECRETARY-B", undefined, 404);
  await call(path + "/receive", sec, { revision, confirmed: true });
  const bookHash = digest(await call(path + "/book", sec, { revision }));
  const ref = { revision, bookHash };
  const review = (actor, action, fields = {}) =>
    call(path + "/review", actor, { ...ref, action, ...fields });
  await call(path + "/verify", sec, { ...ref, confirmed: true });
  const opened = await review(sec, "OPEN");
  assert.equal(opened.ai.status, "READY");
  if (isPaper) await review(sec, "PRINTED", { confirmed: true });
  await review(sec, "FORWARD", {
    version: 0,
    confirmed: true,
    aiStatus: opened.ai.status,
  });
  assert.equal(
    digest(await call(path + "/book", reviewer, { revision })),
    bookHash,
  );
  const decision = await review(reviewer, "DECIDE", {
    version: 0,
    confirmed: true,
    method: plan.method,
    outcome: plan.expected,
    ...(isPaper ? { returned: true } : {}),
  });
  assert.equal(decision.outcome, plan.expected);
  const itemAfter = await call(path, sec);
  for (const who of [pic, manager])
    assert.equal((await call(path, who)).outcome, null);
  const release = {
    revision,
    confirmed: true,
    action: "RELEASE",
    reason:
      plan.expected === "APPROVED" ? "" : "Periksa kembali dokumen simulasi",
    decisionId: itemAfter.distribution.decision_id,
    commandId: randomUUID(),
  };
  await call(path + "/release", sec, release);
  assert.equal((await call(path + "/release", sec, release)).replay, true);
  for (const who of [pic, manager])
    assert.equal(
      (await call(path, who)).outcome,
      plan.channel === "SOURCE" ? null : plan.expected,
    );
}
let server;
try {
  await tx(async (db) => {
    await pilotDatabase(db);
    const before = await auditWorkflow(db);
    assert.ok(
      before.consistent &&
        before.counts.snapshots === 12 &&
        before.counts.decisions === 0,
    );
    assert.ok((await progress(db)).every((c) => c.state === "SUBMITTED"));
    assert.equal(
      (
        await db.query(
          "SELECT FROM review_events UNION ALL SELECT FROM sessions UNION ALL SELECT FROM book_access UNION ALL SELECT FROM identity_events",
        )
      ).rowCount,
      0,
    );
  });
  const probe = createServer();
  await new Promise((resolve, reject) =>
    probe.once("error", reject).listen(3000, "127.0.0.1", resolve),
  );
  await new Promise((resolve) => probe.close(resolve));
  server = spawn("npm", ["run", "pilot:start"], {
    detached: true,
    stdio: "inherit",
  });
  for (let i = 0; i < 120; i++) {
    assert.equal(server.exitCode, null);
    if (
      await fetch(origin + "/api/health", {
        redirect: "error",
        signal: AbortSignal.timeout(2500),
      })
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    await sleep(500);
  }
  assert.equal(server.exitCode, null);
  assert.deepEqual(await call("health"), { ok: true, mode: "synthetic" });
  await call("inbox", "", undefined, 401);
  const roles = [
    sec,
    pic,
    manager,
    director,
    paper,
    "LEAD-A",
    "AUDITOR-A",
    "CONTROL-A",
    "PIC2-A",
    "SECRETARY-B",
  ];
  for (const id of roles) {
    const password = demoPassword(id);
    const mfa = [director, paper, "LEAD-A", "AUDITOR-A", "CONTROL-A"].includes(
      id,
    )
      ? (await tx((db) => operate(db, { action: "MFA", id }))).code
      : undefined;
    assert.equal((await call("login", "", { id, password, mfa })).id, id);
    const inbox = await call("inbox", id);
    assert.equal(inbox.items.length, [sec, pic, manager].includes(id) ? 12 : 0);
  }
  const { items } = await call("inbox", sec);
  for (const plan of await tx(progress))
    await exercise(
      plan,
      items.find((item) => item.number === plan.code),
    );
  const pending = await tx(progress);
  assert.equal(pending.filter((c) => c.state === "WAIT_ACK").length, 6);
  assert.equal(pending.filter((c) => c.state === "MATCH").length, 6);
  const result = await runOnce();
  assert.equal(result.DELIVERED, 6);
  for (const row of await tx(progress))
    assert.equal(row.state, "MATCH", row.code);
  for (const who of [pic, manager, sec, director, "LEAD-A", "AUDITOR-A"]) {
    const { rows } = await call("dashboard", who);
    assert.equal(rows.length, 12);
    for (const outcome of ["APPROVED", "REJECTED", "REVISION_REQUIRED"])
      assert.equal(
        rows.filter((r) => r.outcome === outcome && r.completed).length,
        4,
      );
  }
  for (const who of ["SECRETARY-B", "PIC2-A"])
    assert.equal((await call("dashboard", who)).rows.length, 0);
  for (const who of roles) await call("logout", who, {});
  const after = await tx(auditWorkflow);
  assert.deepEqual(after.failures, {});
  assert.equal(after.counts.pending, 0);
  console.log(
    "PASS disposable training run",
    JSON.stringify({
      identities: roles.length,
      matched: 12,
      humanAcceptance: false,
      ...after,
    }),
  );
} finally {
  if (server?.pid && server.exitCode === null)
    process.kill(-server.pid, "SIGTERM");
  await pool().end();
}
