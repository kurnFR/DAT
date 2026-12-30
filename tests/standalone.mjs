// Run only against the isolated web container created by deploy/standalone/test.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { request } from "node:http";
import { createHash, randomUUID, randomBytes } from "node:crypto";
import { TOTP } from "otpauth";
import { PDFDocument } from "pdf-lib";
import sharp from "sharp";
assert.equal(process.env.DAT_DISPOSABLE, "standalone-test");
const origin = "http://127.0.0.1:3210",
  localhost = "http://localhost:3210",
  sessions = new Map();
async function call(path, actor, fields, status = 200, key) {
  const post = fields !== undefined,
    form = fields instanceof FormData;
  const base = actor === "ADMIN" ? localhost : origin;
  const headers = { origin: base, cookie: sessions.get(actor) ?? "" };
  if (post && !form) headers["content-type"] = "application/json";
  if (key) headers["idempotency-key"] = key;
  const res = await fetch(base + "/api/" + path, {
    method: post ? "POST" : "GET",
    headers,
    body: form ? fields : JSON.stringify(fields),
  });
  const cookie = res.headers.get("set-cookie");
  if (cookie && actor) sessions.set(actor, cookie.split(";")[0]);
  if (res.status !== status)
    throw Error(
      path +
        " " +
        actor +
        " expected " +
        status +
        " got " +
        res.status +
        " " +
        (res.ok ? "" : (await res.text()).slice(0, 120)),
    );
  return /application\/(pdf|octet-stream)|image\/png/.test(
    res.headers.get("content-type"),
  )
    ? Buffer.from(await res.arrayBuffer())
    : res.json();
}
assert.equal((await call("health")).mode, "standalone");
// Pass an empty body so a matching host and origin reach input validation (400).
for (const [host, site, expected] of [
  ["localhost:3210", localhost, 400],
  ["127.0.0.1:3210", origin, 400],
  ["localhost:3210", origin, 403],
  ["127.0.0.1:3210", localhost, 403],
  ["localhost:3210", "http://localhost:3200", 403],
  ["localhost:3210", null, 403],
  ["untrusted.invalid:3210", "http://untrusted.invalid:3210", 403],
  ["localhost:3211", "http://localhost:3211", 403],
]) {
  const status = await new Promise((resolve, reject) => {
    const req = request(
      origin + "/api/enroll",
      {
        method: "POST",
        headers: {
          host,
          ...(site ? { origin: site } : {}),
          "content-type": "application/json",
        },
      },
      (res) => {
        res.resume();
        resolve(res.statusCode);
      },
    );
    req.on("error", reject);
    req.end("{}");
  });
  assert.equal(status, expected, host + " / " + site);
}
console.log(
  "Both loopback addresses accepted, mismatched origins and unknown hosts rejected",
);
for (const path of [
  "demo/start",
  "federation/challenge",
  "credential",
  "v1/integrations/proposals",
])
  await call(path, null, {}, 404);
const tag = randomBytes(3).toString("hex").toUpperCase();
const admin = (fields, status) => call("admin", "ADMIN", fields, status);
async function activate({ id, code }) {
  const ticket = { id, code };
  const { secret } = await call("enroll", id, ticket);
  const otp = new TOTP({ secret }),
    password = randomBytes(16).toString("hex"),
    mfa = otp.generate();
  await call("activate", id, { ...ticket, password, mfa });
  await call("enroll", null, ticket, 403);
  await call("login", id, { id, password, mfa }, 401);
  if (id === "ADMIN")
    await call("login", id, {
      id,
      password,
      mfa: otp.generate({ timestamp: Date.now() + 30000 }),
    });
  return id;
}
await activate({ id: "ADMIN", code: readFileSync(0, "utf8").trim() });
for (const id of [tag, tag + "B"])
  await admin({ action: "DEPARTMENT", id, name: "QA " + id });
const add = (role, dept = tag, manager) =>
  activateTicket({
    action: "CREATE",
    id: role + "-" + dept,
    role,
    dept,
    manager,
    name: "Employee " + role,
    position: role,
    email: role + "-" + dept + "@example.invalid",
  });
async function activateTicket(data) {
  return activate(await admin(data));
}
const manager = await add("MANAGER"),
  pic = await add("PIC", tag, manager),
  sec = await add("SECRETARY"),
  other = await add("SECRETARY", tag + "B"),
  director = await add("DIRECTOR"),
  recorder = await add("RECORDER");
await admin({ action: "DISABLE", id: manager }, 409);
await call("admin", pic, undefined, 403);
console.log(
  "Account activation, TOTP, replay protection and role checks passed",
);
const profile = {
  id: "CUSTOM",
  name: "Custom",
  base: "AUDITOR",
  description: "Test",
};
await admin({ action: "CREATE_ROLE", ...profile });
await admin({ action: "EDIT_ROLE", ...profile, name: "Audit QA" });
await admin({ action: "EDIT_ROLE", ...profile, base: "ADMIN" }, 400);
await admin({ action: "ARCHIVE", id: "ADMIN" }, 409);
const trial = {
  id: "TRIAL",
  role: "AUDITOR",
  dept: tag,
  profileId: "CUSTOM",
  name: "Trial",
  email: "trial@example.invalid",
  position: "QA",
};
await activate(await admin({ action: "CREATE", ...trial }));
await admin({ action: "DELETE_ROLE", id: profile.id }, 409);
await admin({ action: "EDIT", ...trial, role: "DIRECTOR" }, 409);
await admin({
  action: "EDIT",
  ...trial,
  dept: tag + "B",
  role: "LEAD",
  profileId: null,
});
await call("inbox", trial.id, undefined, 401);
assert.equal((await admin()).users.find((u) => u.id === trial.id).role, "LEAD");
await admin({ action: "DELETE_ROLE", id: profile.id });
await admin({ action: "ARCHIVE", id: trial.id });
assert.ok(!(await admin()).users.some((u) => u.id === trial.id));
await admin({ action: "ENABLE", id: trial.id }, 409);
const rule = {
  action: "SAVE_SOP",
  version: 0,
  name: "Test required",
  instruction: "Review each invoice.",
  kind: "REQUIRED",
  category: "qa",
  dept: tag,
  keywords: ["invoice"],
  enabled: true,
};
assert.equal((await admin()).rules.length, 0);
await admin({
  ...rule,
  kind: "HIGHLIGHT",
  name: "Test highlight",
  keywords: ["total"],
});
await admin(rule);
await admin({ ...rule, name: "Other department", dept: tag + "B" });
await admin({ ...rule, name: "Other category", category: "Insurance" });
await admin({
  ...rule,
  name: "Manual checks",
  keywords: [],
  kind: "CHECKLIST",
});
await call("admin", sec, rule, 403);
console.log(
  "Custom roles, staff changes, session revocation, archive and SOP permissions passed",
);
const doc = await PDFDocument.create();
doc
  .addPage([595, 842])
  .drawText("Total Rp 12000000 DAT " + tag, { x: 45, y: 650, size: 20 });
const image = sharp({
  create: { width: 360, height: 220, channels: 3, background: "#d0e1ff" },
});
const pdf = await doc.save(),
  jpg = await image.jpeg().toBuffer(),
  png = await image.png().toBuffer();
const quarantine = process.argv[2] === "--expect-quarantine";
async function draft(bad, number) {
  const id = randomUUID(),
    form = new FormData();
  form.set(
    "fields",
    JSON.stringify({
      id,
      version: 0,
      pic,
      manager,
      number,
      title: "Test " + tag,
      category: "QA",
      evidence: "Test 1",
    }),
  );
  form.append(
    "files",
    new Blob([bad ? "%PDF-broken" : pdf], { type: "application/pdf" }),
    "report.pdf",
  );
  if (!bad) {
    form.append("files", new Blob([jpg], { type: "image/jpeg" }), "a.jpg");
    form.append("files", new Blob([png], { type: "image/png" }), "b.png");
  }
  const staged = await call("drafts", pic, form);
  assert.deepEqual(
    staged.files.map((f) => f.scan),
    bad
      ? ["QUARANTINED"]
      : quarantine
        ? Array(3).fill("QUARANTINED")
        : ["CLEAN", "CLEAN", "CLEAN"],
  );
  return call(
    "submit",
    pic,
    { id, version: 1 },
    bad || quarantine ? 422 : 201,
    id,
  );
}
await draft(true, "BROKEN");
if (quarantine) {
  await draft(false, "QUARANTINE");
  assert.deepEqual(await call("admin/proposals", "ADMIN"), []);
  await admin({ action: "REVOKE", id: sec });
  await call("inbox", sec, undefined, 401);
  console.log(
    "Expired definitions: PDF, JPEG and PNG quarantined, submission blocked, no proposal created. Approval and mail tests deferred.",
  );
  process.exit(0);
}
const digest = (b) => createHash("sha256").update(b).digest("hex");
for (const method of ["ELECTRONIC", "PAPER"])
  for (const outcome of ["APPROVED", "REJECTED", "REVISION_REQUIRED"]) {
    const { datProposalId, revisionId: revision } = await draft(
      false,
      randomUUID().slice(0, 10),
    );
    const path = "proposals/" + datProposalId,
      paper = method === "PAPER",
      reviewer = paper ? recorder : director;
    await call(path, other, undefined, 404);
    const adminView = await call(path, "ADMIN");
    assert.equal(adminView.revision, revision);
    assert.ok(
      (await call("admin/proposals", "ADMIN")).some(
        (p) => p.id === datProposalId,
      ),
    );
    assert.ok(
      (await call("files/" + adminView.files[0].id, "ADMIN")).equals(pdf),
    );
    await call(path + "/review", "ADMIN", { action: "OPEN" }, 403);
    await call(path + "/release", "ADMIN", {}, 403);
    await call(path + "/verify", "ADMIN", {}, 403);
    const book = await call(path + "/book", sec, { revision });
    assert.equal((await PDFDocument.load(book)).getPageCount(), 3);
    const bookHash = digest(book),
      ref = { revision, bookHash };
    const review = (actor, action, fields = {}) =>
      call(path + "/review", actor, { ...ref, action, ...fields });
    const initial = await review(sec, "OPEN");
    assert.equal(initial.verified, false);
    assert.ok(!initial.actions.some((e) => e.event === "RECEIVED"));
    assert.ok((await review(sec, "PAGE", { page: 1 })).length);
    await review(sec, "SAVE", {
      version: 0,
      note: "Draft",
      marks: [
        {
          kind: "HIGHLIGHT",
          page: 1,
          color: "gold",
          points: [
            [0.1, 0.2],
            [0.5, 0.24],
          ],
        },
      ],
    });
    await call(
      path + "/review",
      sec,
      {
        ...ref,
        action: "FORWARD",
        confirmed: true,
        version: 1,
        aiStatus: initial.ai.status,
        policyVersion: initial.ai.policyVersion,
      },
      409,
    );
    await call(
      path + "/review",
      sec,
      { ...ref, action: "PRINTED", confirmed: true },
      409,
    );
    await call(path + "/verify", sec, { ...ref, confirmed: true });
    await call(path + "/verify", sec, { ...ref, confirmed: true });
    let opened = await review(sec, "OPEN");
    assert.equal(opened.verified, true);
    assert.equal(
      opened.actions.filter((e) => e.event === "RECEIVED").length,
      1,
    );
    assert.equal(opened.version, 1);
    assert.equal(opened.layers[0].marks[0].kind, "HIGHLIGHT");
    assert.ok((await call("admin/book/" + revision, "ADMIN")).equals(book));
    assert.ok(opened.ai.findings.find((r) => r.name === "Manual checks"));
    assert.ok(!opened.ai.findings.some((r) => r.name.startsWith("Other")));
    assert.ok(
      opened.ai.findings.some((r) =>
        r.matches.some((m) => m.quote.includes("Total")),
      ),
    );
    if (!paper && outcome === "APPROVED") {
      const found = opened.ai.findings.find((r) => r.name === rule.name);
      assert.equal(found.count, 0);
      const tasks = await review(sec, "ASK", {
        question: "Apa SOP yang berlaku?",
      });
      assert.match(tasks.text, /Manual checks/);
      assert.doesNotMatch(tasks.text, /Other category|Other department/);
      assert.ok(tasks.citations.length > 0);
      await admin({ action: "ARCHIVE", id: sec }, 409);
      const changed = {
        ...rule,
        id: found.id,
        version: found.version,
        keywords: ["total"],
        kind: "EXCLUDE",
      };
      await admin(changed);
      await admin(changed, 409);
      await call(
        path + "/review",
        sec,
        {
          ...ref,
          action: "FORWARD",
          version: opened.version,
          confirmed: true,
          aiStatus: opened.ai.status,
          policyVersion: opened.ai.policyVersion,
        },
        409,
      );
      const filtered = await review(sec, "OPEN");
      assert.ok(!JSON.stringify(filtered.ai).includes("12000000"));
      assert.equal(
        (await review(sec, "ASK", { question: "total" })).citations.length,
        0,
      );
      await admin({ action: "DELETE_SOP", id: found.id, version: 2 });
      opened = await review(sec, "OPEN");
      assert.ok(opened.ai.lines.some((l) => l.quote.includes("Total")));
      console.log(
        "Scoped OCR highlights, exclusions, cached evidence and stale SOP rejection passed",
      );
    }
    assert.equal(opened.ai.status, "READY");
    if (paper) await review(sec, "PRINTED", { confirmed: true });
    await review(sec, "FORWARD", {
      version: opened.version,
      confirmed: true,
      aiStatus: opened.ai.status,
      policyVersion: opened.ai.policyVersion,
    });
    assert.equal(
      digest(await call(path + "/book", reviewer, { revision })),
      bookHash,
    );
    assert.equal(
      (
        await review(reviewer, "DECIDE", {
          policyVersion: paper
            ? undefined
            : (await review(reviewer, "OPEN")).ai.policyVersion,
          version: 0,
          confirmed: true,
          method,
          outcome,
          ...(paper ? { returned: true } : {}),
        })
      ).outcome,
      outcome,
    );
    assert.equal((await call(path, "ADMIN")).outcome, outcome);
    if (outcome === "APPROVED")
      assert.ok((await call("admin/final/" + revision, "ADMIN")).length);
    for (const who of [pic, manager])
      assert.equal((await call(path, who)).outcome, null);
    const release = {
      revision,
      confirmed: true,
      action: "RELEASE",
      reason: outcome === "APPROVED" ? "" : "Periksa dokumen",
      decisionId: (await call(path, sec)).distribution.decision_id,
      commandId: randomUUID(),
    };
    await call(path + "/release", sec, release);
    assert.equal((await call(path + "/release", sec, release)).replay, true);
    for (const who of [pic, manager])
      assert.equal((await call(path, who)).outcome, outcome);
    console.log(method, outcome, "passed");
  }
const { messages } = await admin();
assert.equal(messages.length, 30);
for (const [event, recipient] of [
  ["SUBMITTED", sec],
  ["FORWARDED", director],
  ["DECIDED", sec],
  ["PUBLISHED", pic],
  ["PUBLISHED", manager],
])
  assert.equal(
    messages.filter((m) => m.recipient === recipient && m.event === event)
      .length,
    6,
  );
await admin({ action: "REVOKE", id: sec });
await call("inbox", sec, undefined, 401);
await admin({ action: "DISABLE", id: pic });
await call("inbox", pic, undefined, 401);
console.log("Email event previews, revocation and deactivation passed");
