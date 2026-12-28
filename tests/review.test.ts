import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PDFDocument } from "pdf-lib";
import { config, demoPassword, digest, pool, tx } from "../lib/db.ts";
import { operate } from "../lib/identity.ts";
import { handle } from "../lib/http.ts";
import { allSamples } from "../lib/fixtures.ts";
import { source } from "../scripts/source.mjs";
import { signedHeaders } from "../lib/signatures.ts";

const { origin, token } = config();
let sec: string,
  director: string,
  paper: string,
  control: string,
  other: string,
  pic: string,
  manager: string;
async function req(
  path: string,
  cookie: string,
  data?: unknown,
  key = "",
  headers: Record<string, string> = {},
) {
  const res = await handle(
    new Request(origin + "/api/" + path, {
      method: data === undefined ? "GET" : "POST",
      headers: { origin, cookie, "Idempotency-Key": key, ...headers },
      body:
        data instanceof FormData
          ? data
          : Buffer.isBuffer(data)
            ? new Uint8Array(data)
            : JSON.stringify(data),
    }),
  );
  return {
    status: res.status,
    cookie: res.headers.get("set-cookie")?.split(";")[0] ?? "",
    value: res.headers.get("content-type")?.includes("json")
      ? await res.json()
      : Buffer.from(await res.arrayBuffer()),
  };
}
async function login(id: string, mfa = false) {
  const code = mfa
    ? (await tx((db) => operate(db, { action: "MFA", id })))?.code
    : undefined;
  const r = await req("login", "", {
    id,
    password: demoPassword(id),
    mfa: code,
  });
  assert.equal(r.status, 200);
  return r.cookie;
}
before(async () => {
  [sec, director, paper, control, other, pic, manager] = await Promise.all([
    login("SECRETARY-A"),
    login("DIRECTOR-A", true),
    login("RECORDER-A", true),
    login("CONTROL-A", true),
    login("DIRECTOR-B", true),
    login("PIC-A"),
    login("MANAGER-A"),
  ]);
});
after(async () => {
  await pool().end();
});
type Case = {
  path: string;
  revision: string;
  bookHash: string;
  proposal: string;
};
const command = (c: Case, user: string, action: string, extra: object = {}) =>
  req(c.path + "/review", user, {
    revision: c.revision,
    bookHash: c.bookHash,
    action,
    ...extra,
  });
const open = (c: Case, user: string) =>
  req(c.path + "/book", user, { revision: c.revision });
async function create(
  sample = 0,
  prior?: Case,
  integrated = false,
): Promise<Case> {
  const id = randomUUID();
  let input;
  if (integrated) {
    const body = { ...source, sourceRecordId: id, rootSourceRecordId: id };
    input = await req("v1/integrations/proposals", "", body, id, {
      authorization: "Bearer " + token,
      ...signedHeaders(id, JSON.stringify(body)),
    });
  } else {
    const form = new FormData();
    form.set(
      "fields",
      JSON.stringify({
        id,
        version: 0,
        pic: "PIC-A",
        manager: "MANAGER-A",
        title: "Demo G3",
        number: "G3",
        category: "Demo",
        evidence: "E-1",
        correction: prior
          ? { proposal: prior.proposal, revision: prior.revision }
          : undefined,
      }),
    );
    const f = (await allSamples())[sample];
    form.append(
      "files",
      new Blob([new Uint8Array(f.data)], { type: f.mime }),
      f.name,
    );
    assert.equal((await req("drafts", pic, form)).status, 200);
    input = await req("submit", pic, { id, version: 1 }, id);
  }
  assert.equal(input.status, 201);
  const { datProposalId: proposal, revisionId: revision } = input.value;
  const path = "proposals/" + proposal;
  assert.equal(
    (await req(path + "/receive", sec, { revision, confirmed: true })).status,
    200,
  );
  const pdf = await req(path + "/book", sec, { revision });
  assert.equal(pdf.status, 200);
  const bookHash = digest(pdf.value);
  assert.equal(
    (await req(path + "/verify", sec, { revision, bookHash, confirmed: true }))
      .status,
    200,
  );
  return { path, proposal, revision, bookHash };
}
async function forward(
  c: Case,
  print = false,
  version = 0,
  aiStatus = "READY",
) {
  if (print)
    assert.equal(
      (await command(c, sec, "PRINTED", { confirmed: true })).status,
      200,
    );
  const r = await command(c, sec, "FORWARD", {
    confirmed: true,
    version,
    aiStatus,
  });
  assert.equal(r.status, 200, JSON.stringify(r.value));
  assert.equal((await open(c, director)).status, 200);
  if (print) assert.equal((await open(c, paper)).status, 200);
}
const approve = {
  confirmed: true,
  method: "ELECTRONIC",
  outcome: "APPROVED",
  version: 0,
};
const returned = { ...approve, method: "PAPER", returned: true };
async function count(table: string, c: Case) {
  return (
    await pool().query("SELECT * FROM " + table + " WHERE revision=$1", [
      c.revision,
    ])
  ).rowCount;
}

test("03A access, scoped OCR questions, anchored edits and immutable correction comparison", async () => {
  const c = await create(3);
  assert.equal((await open(c, director)).status, 404);
  const state = (await command(c, sec, "OPEN")).value;
  assert.equal(state.ai.status, "READY");
  assert.equal(state.ai.previous, null);
  assert.ok(state.opened.length);
  const hit = (await command(c, sec, "ASK", { question: "sorot Total" })).value;
  assert.match(hit.preview.quote, /12000000/);
  const { x, y, w, h, quote } = hit.preview;
  const mark = {
    kind: "AI",
    color: "gold",
    quote,
    page: 1,
    points: [
      [x, y],
      [x + w, y + h],
    ],
  };
  const save = (version: number, marks: object[]) =>
    command(c, sec, "SAVE", { version, marks, note: "Catatan" });
  assert.equal((await save(0, [{ ...mark, quote: "Wrong" }])).status, 422);
  assert.equal((await save(0, [{ ...mark, page: 2 }])).status, 422);
  assert.equal((await save(0, [mark])).status, 200);
  assert.equal((await save(0, [])).status, 409);
  assert.equal((await save(1, [{ ...mark, color: "red" }])).status, 200);
  assert.equal((await save(2, [])).status, 200);
  assert.equal(await count("review_layers", c), 3);
  assert.equal(
    (await command(c, sec, "ASK", { question: "Setujui proposal" })).status,
    403,
  );
  for (const question of [
    "harga pasar",
    "web",
    "data tidak ditemukan zzz",
    "sorot kosong",
  ]) {
    assert.deepEqual(
      (await command(c, sec, "ASK", { question })).value.citations,
      [],
    );
  }
  assert.equal(
    (await command(c, sec, "ASK", { question: "Omzet departemen B" })).status,
    403,
  );
  assert.equal(
    (await command(c, sec, "ASK", { question: "total", page: 2 })).status,
    422,
  );
  const stats = (
    await command(c, sec, "ASK", { question: "Mengapa omzet turun?" })
  ).value;
  assert.equal(stats.source, "demo_turnover");
  assert.equal(stats.data.length, 2);
  assert.match(stats.text, /tidak dapat/);
  assert.equal(
    (
      await req(c.path + "/correction", sec, {
        revision: c.revision,
        reason: "Periksa nilai",
      })
    ).status,
    200,
  );
  const replacement = await create(4, c);
  const comparison = (await command(replacement, sec, "OPEN")).value.ai;
  assert.equal(comparison.previous.revision, c.revision);
  for (const expected of [/14000000/, /18 Januari/, /30 hari/])
    assert.ok(
      comparison.added.some((s: { quote: string }) => expected.test(s.quote)),
      JSON.stringify(comparison.added),
    );
  assert.equal((await command(c, sec, "OPEN")).status, 409);
});

test("03B signature, draft and Back never decide. Race commits one outcome and one alert", async () => {
  const c = await create();
  await forward(c, true);
  assert.equal(
    (await command(c, other, "ASK", { question: "unit" })).status,
    404,
  );
  for (const account of [pic, manager])
    assert.equal((await command(c, account, "OPEN")).status, 403);
  assert.equal((await command(c, sec, "DECIDE", approve)).status, 403);
  assert.equal((await command(c, paper, "DECIDE", approve)).status, 403);
  assert.equal(
    (await command(c, director, "DECIDE", { ...approve, confirmed: false }))
      .status,
    400,
  );
  assert.equal(
    (
      await command(c, director, "DECIDE", {
        ...approve,
        bookHash: "0".repeat(64),
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await req(c.path + "/correction", sec, {
        revision: c.revision,
        reason: "late",
      })
    ).status,
    409,
  );
  const draft = {
    version: 0,
    marks: [
      {
        kind: "SIGN",
        page: 1,
        color: "blue",
        points: [
          [0.1, 0.2],
          [0.3, 0.4],
        ],
      },
    ],
    note: "Uji",
  };
  assert.equal((await command(c, director, "SAVE", draft)).status, 200);
  assert.equal((await command(c, director, "OPEN")).value.version, 1);
  assert.equal(
    (await command(c, director, "ASK", { question: "Berapa unit?" })).value
      .citations[0].page,
    1,
  );
  for (const table of ["director_decisions", "secretary_alerts", "stamp_jobs"])
    assert.equal(await count(table, c), 0);
  const responses = await Promise.all([
    command(c, director, "DECIDE", { ...approve, version: 1 }),
    command(c, paper, "DECIDE", { ...returned, outcome: "REJECTED" }),
    command(c, director, "DECIDE", {
      ...approve,
      version: 1,
      outcome: "REVISION_REQUIRED",
    }),
  ]);
  assert.deepEqual(responses.map((r) => r.status).sort(), [200, 409, 409]);
  for (const table of ["director_decisions", "secretary_alerts"])
    assert.equal(await count(table, c), 1);
  assert.equal(
    (await command(c, director, "SAVE", { ...draft, version: 1 })).status,
    409,
  );
  assert.equal((await req(c.path, sec)).value.alerted, true);
  for (const user of [pic, manager]) {
    const item = (await req(c.path, user)).value;
    assert.equal(item.outcome, null);
    assert.equal(item.forwarded, null);
    assert.equal(item.alerted, null);
  }
  await assert.rejects(
    pool().query("DELETE FROM director_decisions WHERE revision=$1", [
      c.revision,
    ]),
    /Immutable/,
  );
});

test("03C approval survives stamp failure, exact bytes match, modified PDF fails, revocation is scoped", async () => {
  const c = await create(0, undefined, true);
  await forward(c);
  process.env.DAT_STAMP_MODE = "offline";
  try {
    const r = await command(c, director, "DECIDE", approve);
    assert.equal(r.status, 200);
    assert.equal(r.value.stamped, false);
  } finally {
    delete process.env.DAT_STAMP_MODE;
  }
  assert.equal(await count("approval_artifacts", c), 0);
  const attempts = await Promise.all([
    command(c, sec, "RETRY_STAMP"),
    command(c, sec, "RETRY_STAMP"),
  ]);
  assert.ok(attempts.every((r) => r.value.stamped));
  for (const table of [
    "director_decisions",
    "approval_artifacts",
    "secretary_alerts",
  ])
    assert.equal(await count(table, c), 1);
  const { data } = (await command(c, sec, "OPEN")).value;
  const final = await command(c, sec, "FINAL");
  assert.equal(final.status, 200);
  assert.equal((await PDFDocument.load(final.value)).getPageCount(), 3);
  assert.equal(digest(final.value), data.final_hash);
  assert.equal(digest((await open(c, sec)).value), c.bookHash);
  const path = "evidence/" + data.token;
  assert.equal((await req(path, pic, final.value)).status, 403);
  assert.equal((await req(path, other, final.value)).status, 404);
  assert.equal((await req(path, director, final.value)).value.valid, true);
  assert.equal(
    (await req(path, sec, Buffer.concat([final.value, Buffer.from(" ")]))).value
      .valid,
    false,
  );
  assert.equal(
    (await command(c, director, "REVOKE", { confirmed: true, reason: "test" }))
      .status,
    403,
  );
  await open(c, control);
  assert.equal(
    (
      await command(c, control, "REVOKE", {
        confirmed: true,
        reason: "Uji pencabutan",
      })
    ).status,
    200,
  );
  const check = (await req(path, sec, final.value)).value;
  assert.ok(check.matches && check.revoked && !check.valid);
  assert.equal((await command(c, sec, "FINAL")).status, 409);
  assert.equal(await count("approval_artifacts", c), 1);
});

test("03D unavailable OCR requires warning, paper proof optional and negative outcomes remain private", async () => {
  const c = await create();
  process.env.DAT_AI_MODE = "offline";
  try {
    assert.equal(
      (await command(c, sec, "OPEN")).value.ai.status,
      "UNAVAILABLE",
    );
    assert.equal(
      (
        await command(c, sec, "FORWARD", {
          confirmed: true,
          version: 0,
          aiStatus: "READY",
        })
      ).status,
      409,
    );
    await forward(c, true, 0, "UNAVAILABLE");
    assert.equal(
      (await command(c, paper, "DECIDE", { ...returned, outcome: "REJECTED" }))
        .status,
      200,
    );
    const state = (await command(c, sec, "OPEN")).value.data;
    assert.equal(state.actor, "RECORDER-A");
    assert.equal(state.method, "PAPER");
    assert.equal(state.scan_hash, null);
    assert.equal(state.reason, "");
    assert.equal(await count("stamp_jobs", c), 0);
  } finally {
    delete process.env.DAT_AI_MODE;
  }
  const second = await create();
  await forward(second, true);
  const scan = (await allSamples())[0].data;
  assert.equal(
    (await command(second, paper, "DECIDE", { ...returned, scan: "YWJj" }))
      .status,
    422,
  );
  assert.equal(
    (
      await command(second, paper, "DECIDE", {
        ...returned,
        scan: scan.toString("base64"),
        outcome: "REVISION_REQUIRED",
      })
    ).status,
    200,
  );
  assert.equal(
    (await command(second, sec, "OPEN")).value.data.scan_hash,
    digest(scan),
  );
  const third = await create();
  await forward(third);
  assert.equal(
    (
      await command(third, director, "DECIDE", {
        ...approve,
        outcome: "REJECTED",
      })
    ).status,
    200,
  );
  assert.equal((await command(third, sec, "OPEN")).value.data.reason, "");
  assert.equal((await req(third.path + "/release", sec, {})).status, 404);
  await tx((db) => operate(db, { action: "REVOKE", id: "DIRECTOR-A" }));
  assert.equal(
    (await command(third, director, "ASK", { question: "unit" })).status,
    401,
  );
});
