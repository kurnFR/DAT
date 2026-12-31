import { parseHex, textDefaults } from "../lib/annotations.ts";
import { disabled, enabled } from "../lib/v2.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { PDFDocument } from "pdf-lib";
import { digest, pool, tx } from "../lib/db.ts";
import { operate } from "../lib/identity.ts";
import { allSamples } from "../lib/fixtures.ts";
import {
  req,
  sec,
  director,
  paper,
  control,
  other,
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

test("03A access, scoped OCR questions, anchored edits and immutable correction comparison", async () => {
  const c = await create(3);
  assert.equal((await open(c, director)).status, 404);
  const state = (await command(c, sec, "OPEN")).value;
  assert.equal(state.ai.status, "READY");
  assert.equal(state.ai.previous, null);
  // Tesseract can insert a space after the J with the fallback PDF font.
  for (const match of [/12000000/, /12 J\s*anuari 2027/, /14 hari/]) {
    assert.ok(
      state.ai.suggestions.some((line: { quote: string }) =>
        match.test(line.quote),
      ),
    );
  }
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
  const reopened = (await command(c, sec, "OPEN")).value;
  assert.ok(
    !reopened.ai.suggestions.some(
      (line: { quote: string }) => line.quote === quote,
    ),
  );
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
  const first = (await command(replacement, sec, "OPEN")).value;
  assert.equal(first.original, null);
  const old = { page: 1, previousHash: c.bookHash };
  assert.equal(
    (await command(replacement, sec, "ORIGINAL_PAGE", old)).status,
    403,
  );
  const config = {
    flags: enabled,
    scope: "*:*",
    reason: "V2 QA",
    version: "0",
  };
  assert.equal((await req("review-settings", pic, config)).status, 403);
  assert.equal(
    (await req("review-settings", sec, { ...config, scope: "A:*" })).status,
    403,
  );
  assert.equal((await req("review-settings", sec, config)).status, 200);
  assert.equal((await req("review-settings", sec, config)).status, 409);
  assert.equal(
    (await req("review-settings", director)).value.current.length,
    0,
  );
  const second = (await command(replacement, sec, "OPEN")).value;
  assert.equal(second.original.hash, c.bookHash);
  assert.deepEqual(second.v2.flags, enabled);
  assert.equal(
    (
      await command(replacement, sec, "ORIGINAL_PAGE", {
        ...old,
        previousHash: replacement.bookHash,
      })
    ).status,
    403,
  );
  assert.equal(
    (await command(replacement, sec, "ORIGINAL_PAGE", { ...old, page: 9999 }))
      .status,
    400,
  );
  assert.equal(
    (await command(replacement, sec, "ORIGINAL_PAGE", old)).status,
    200,
  );
  assert.match(
    (
      await command(replacement, sec, "ASK", {
        question: "Apa perubahan revisi?",
      })
    ).value.text,
    /Hasil OCR/,
  );
  assert.equal(
    (
      await req("review-settings", sec, {
        ...config,
        version: "1",
        flags: disabled,
      })
    ).status,
    200,
  );
  assert.equal(
    (await command(replacement, sec, "ORIGINAL_PAGE", old)).status,
    403,
  );
  await forward(replacement);
  assert.equal((await req("review-settings", director, config)).status, 200);
  const restricted = (await command(replacement, director, "OPEN")).value;
  assert.equal(restricted.original, null);
  assert.equal(restricted.ai.previous, null);
  assert.equal(
    (await command(replacement, director, "ORIGINAL_PAGE", old)).status,
    403,
  );
  assert.equal(
    (
      await req("review-settings", director, {
        ...config,
        flags: disabled,
        version: "1",
      })
    ).status,
    200,
  );
  const comparison = second.ai;
  assert.equal(comparison.previous.revision, c.revision);
  for (const expected of [/14000000/, /18 J\s*anuari 2027/, /30 hari/])
    assert.ok(
      comparison.added.some((s: { quote: string }) => expected.test(s.quote)),
      JSON.stringify(comparison.added),
    );
  assert.equal((await command(c, sec, "OPEN")).status, 409);
});

test("RGB ink, two-corner shapes and plain formatted text survive forwarding without altering the book or deciding", async () => {
  assert.equal(parseHex(" 2fa "), "#22FFAA");
  assert.equal(parseHex("#dEeD55"), "#DEED55");
  assert.equal(parseHex("#AAFF00FF"), null);
  const c = await create(3);
  const shape = {
    page: 1,
    kind: "RECT",
    color: "#12aBe9",
    points: [
      [0.5, 0.35],
      [0.1, 0.2],
    ],
  };
  const note = {
    ...textDefaults,
    page: 1,
    kind: "TEXT",
    color: "#001122",
    points: [[0.8, 0.95]],
    text: "Biaya\nPeriksa lagi",
    list: "bullet",
    background: "#F2AC37",
    bold: true,
  };
  const marks = [
    shape,
    { ...shape, kind: "ELLIPSE" },
    note,
    { ...shape, kind: "PEN", color: "red" },
  ];
  const save = (marks: object[], version = 0) =>
    command(c, sec, "SAVE", { version, marks, note: "" });
  for (const bad of [
    { ...shape, color: "url(test)" },
    { ...shape, color: "#FFgg33" },
    {
      ...shape,
      points: [
        [0.2, 0.1],
        [0.2, 0.4],
      ],
    },
    { ...shape, points: [] },
    {
      ...shape,
      points: [
        [0.1, 0.1],
        [2, 0.1],
      ],
    },
    { ...note, background: "none" },
    { ...note, text: " " },
    { ...note, align: "top" },
    { ...note, text: "x".repeat(241) },
    { ...note, text: "x\n".repeat(9) },
    { ...note, html: "<b>Biaya</b>" },
  ]) {
    assert.equal((await save([bad])).status, 400);
  }
  assert.equal((await save(marks)).status, 200);
  assert.deepEqual(
    (await command(c, sec, "OPEN")).value.layers[0].marks,
    marks,
  );
  await forward(c, false, 1);
  assert.equal((await save([], 1)).status, 409);
  const view = (await command(c, director, "OPEN")).value;
  assert.deepEqual(view.layers[0].marks, marks);
  assert.equal(digest((await open(c, director)).value), c.bookHash);
  assert.equal(await count("director_decisions", c), 0);
});

test("03A Secretary and Director see automatic highlights without a draft or decision", async () => {
  const c = await create(3);
  const initial = (await command(c, sec, "OPEN")).value;
  assert.ok(initial.ai.suggestions.length >= 3);
  await forward(c);
  const received = (await command(c, director, "OPEN")).value;
  assert.deepEqual(received.ai.suggestions, initial.ai.suggestions);
  assert.equal(await count("review_layers", c), 0);
  assert.equal(await count("director_decisions", c), 0);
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
  assert.equal((await req(path, pic, final.value)).status, 404);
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
  assert.equal((await req(third.path + "/release", sec, {})).status, 400);
  await tx((db) => operate(db, { action: "REVOKE", id: "DIRECTOR-A" }));
  assert.equal(
    (await command(third, director, "ASK", { question: "unit" })).status,
    401,
  );
});
