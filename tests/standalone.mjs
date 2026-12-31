// Run only against the isolated web container created by deploy/standalone/test.
import { toolDefaults, emptyRule } from "../lib/review-tools.ts";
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
await call("demo/start", null, { id: "DEMO-ADMIN" }, 404);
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
{
  const global = {
    scope: "*",
    theme: "Indigo",
    behavior: "DEFAULT",
    version: "0",
    reason: "Uji tema",
  };
  const publish = (rule, status = 200) =>
    call("theme-settings", "ADMIN", rule, status);
  await call("theme-settings", sec, undefined, 403);
  await call("theme-settings", pic, global, 403);
  await publish({ ...global, theme: "Custom" }, 400);
  await publish({ ...global, scope: "DAT" }, 400);
  await publish({ ...global, reason: " " }, 400);
  await call("preferences", sec, { theme: "Ocean", accent: "teal" });
  const saved = await publish(global);
  assert.equal(saved.preferences.settings.theme, "Indigo");
  assert.equal(
    (await call("inbox", other)).preferences.settings.theme,
    "Indigo",
  );
  assert.equal((await call("preferences", sec)).settings.theme, "Ocean");
  await publish(global, 409);
  const local = { ...global, scope: tag, theme: "Marina", behavior: "LOCK" };
  const locked = await publish(local);
  assert.equal(locked.history[0].actor, "ADMIN");
  assert.equal((await call("preferences", sec)).settings.theme, "Marina");
  assert.equal((await call("preferences", other)).settings.theme, "Indigo");
  await call("preferences", sec, { theme: null }, 403);
  await call("preferences", sec, { accent: "amber" }, 403);
  assert.equal(
    (await call("preferences", sec, { motion: "reduced" })).settings.accent,
    "auto",
  );
  await publish({
    ...local,
    version: locked.history[0].version,
    behavior: "INHERIT",
  });
  assert.equal((await call("preferences", sec)).settings.theme, "Ocean");
  assert.equal(
    (await call("preferences", sec, { theme: null })).settings.theme,
    "Indigo",
  );
  const reset = await publish({
    ...global,
    version: saved.history[0].version,
    behavior: "INHERIT",
  });
  assert.equal(reset.preferences.settings.theme, "Corporate");
  assert.equal((await call("preferences", sec)).settings.accent, "teal");
  console.log(
    "Theme defaults, department locks, conflict handling and restoration passed",
  );
}
const v2 = {
  scope: tag + ":SECRETARY",
  version: "0",
  reason: "Uji ruang kerja",
  flags: {
    workspace: true,
    assistant: true,
    table: true,
    filters: true,
    navigation: true,
    prompts: true,
  },
};
await call("review-settings", sec, v2, 403);
await call("review-settings", director, undefined, 403);
await call("review-settings", "ADMIN", { ...v2, scope: "*:ADMIN" }, 400);
await call(
  "review-settings",
  "ADMIN",
  { ...v2, flags: { ...v2.flags, table: false, navigation: false } },
  400,
);
const savedSettings = await call("review-settings", "ADMIN", v2);
assert.equal(savedSettings.current[0].scope, v2.scope);
assert.equal(savedSettings.current[0].flags.queue, false);
assert.equal((await call("inbox", sec)).worklist, undefined);
await call("review-settings", "ADMIN", v2, 409);
const inherited = await call("review-settings", "ADMIN", {
  ...v2,
  version: savedSettings.current[0].version,
  inherit: true,
});
assert.ok(inherited.current[0].inherit);
assert.equal(inherited.history.length, 2);
const queueSettings = await call("review-settings", "ADMIN", {
  ...v2,
  version: inherited.current[0].version,
  flags: {
    ...v2.flags,
    queue: true,
    sla: true,
    tracking: true,
    templates: true,
  },
});
const queueView = (await call("inbox", sec)).worklist;
assert.equal(queueView.sla, true);
assert.equal(queueView.templates, true);
assert.equal(queueView.tracking, true);
assert.deepEqual(queueView.personal.views, []);
assert.equal((await call("inbox", other)).worklist, undefined);
assert.equal((await call("inbox", director)).worklist, undefined);
const keys = {
  actor: sec,
  dept: tag,
  role: "SECRETARY",
  action: "SHORTCUTS",
  version: 0,
  enabled: true,
};
await call("inbox/views", pic, keys, 403);
assert.equal((await call("inbox/views", sec, keys)).shortcuts, true);
assert.equal((await call("inbox", sec)).worklist.personal.shortcuts, true);
await call("review-settings", "ADMIN", {
  ...v2,
  version: queueSettings.current[0].version,
  inherit: true,
});
assert.equal((await call("inbox", sec)).worklist, undefined);
console.log(
  "V2 inbox flags, account isolation and keyboard preferences passed",
);
console.log(
  "V2 settings, admin permissions, version conflict and inheritance passed",
);
const candidateTools = {
  action: "PREVIEW",
  version: "0",
  settings: {
    ...toolDefaults,
    playbook: true,
    rules: [{ ...emptyRule, dept: tag, limit: 10000000 }],
  },
  reason: "Uji Playbook",
};
await call("review-tools", director, candidateTools, 403);
const simulated = await call("review-tools", "ADMIN", candidateTools);
assert.equal(simulated.preview.findings[0].warning, true);
const applied = await call("review-tools", "ADMIN", {
  ...candidateTools,
  key: simulated.preview.key,
  action: "PUBLISH",
});
assert.equal(applied.history.length, 1);
await call("review-tools", "ADMIN", candidateTools, 409);
console.log(
  "Playbook preview, publication, version conflict and admin permissions passed",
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
const services = await call("integration-status", "ADMIN");
assert.equal(services.mode, "standalone");
assert.equal(services.externalDelivery, false);
assert.equal(services.ocr, true);
assert.equal(services.scanner, quarantine ? "outdated" : "ready");
assert.deepEqual(services.mail, { waiting: 0, failed: 0 });
await call("integration-status", sec, undefined, 403);
await call("notices", "ADMIN", undefined, 403);
assert.deepEqual(await call("notices", sec), []);
console.log(
  "Local service status, OCR probe, scanner readiness and notice permissions passed",
);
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
