import assert from "node:assert/strict";
import test from "node:test";
import {
  toolDefaults,
  emptyRule,
  type Settings,
  applies,
  evaluate,
} from "../lib/review-tools.ts";
import { allSamples } from "../lib/fixtures.ts";
import { digest, pool } from "../lib/db.ts";
import {
  req,
  sec,
  director,
  pic,
  manager,
  other,
  command,
  create,
  forward,
  approve,
  count,
} from "./review-fixture.ts";

const config: Settings = {
  ...toolDefaults,
  questions: true,
  maxOpen: 2,
  files: true,
  playbook: true,
  rules: [
    {
      ...emptyRule,
      limit: 10000000,
      required: "pembayaran",
      forbidden: "denda",
    },
  ],
  seal: { ...toolDefaults.seal, custom: true, pad: true, required: true },
};
async function publish(settings: Settings, version: string) {
  const input = { version, settings, reason: "Uji aturan", action: "PREVIEW" };
  const preview = await req("review-tools", director, input);
  assert.equal(preview.status, 200);
  const result = await req("review-tools", director, {
    ...input,
    key: preview.value.preview.key,
    action: "PUBLISH",
  });
  assert.equal(result.status, 200);
  return result.value.current.version;
}
test("Rule scopes and ambiguous evidence", () => {
  const rule = {
    ...emptyRule,
    limit: 1000,
    dept: "A",
    category: "Promo",
    from: "2026-10-01",
    until: "2027-01-31",
    attachment: "bukti",
    discount: 10,
  };
  assert.ok(applies(rule, "A", "promo", "2026-12-31"));
  assert.ok(!applies(rule, "B", "promo", "2026-12-31"));
  assert.ok(!applies(rule, "A", "promo", "2027-02-01"));
  const findings = evaluate(
    [rule],
    ["Total Rp 800", "Total Rp 500", "Diskon 12%"].map((quote) => ({
      quote,
      x: 0,
      y: 0,
      w: 0.2,
      h: 0.2,
      page: 1,
      confidence: 95,
    })),
    ["bukti.pdf"],
  );
  assert.match(findings[0].text, /tidak pasti/);
  assert.match(findings[1].text, /2 poin/);
  assert.equal(findings[2].warning, false);
});
test("Scoped playbook, decision snapshots, private questions, expiring threads and signed artifact", async () => {
  const c = await create(3);
  await forward(c);
  const path = c.path + "/clarifications";
  assert.equal((await req("review-tools", pic)).status, 403);
  const current = (await req("review-tools", director)).value.current;
  const input = {
    settings: config,
    version: current.version,
    reason: "Uji pengaturan",
    action: "PREVIEW",
  };
  assert.equal(
    (
      await req("review-tools", director, {
        ...input,
        settings: {
          ...config,
          rules: [{ ...emptyRule, required: "abc", forbidden: "ABC" }],
        },
      })
    ).status,
    400,
  );
  assert.equal(
    (await req("review-tools", director, { ...input, action: "PUBLISH" }))
      .status,
    409,
  );
  const version = await publish(config, current.version);
  try {
    const get = async () => (await command(c, director, "OPEN")).value;
    const opened = await get();
    assert.equal(opened.signing.version, version);
    assert.match(opened.checks.findings[0].text, /2\.000\.000/);
    assert.equal(opened.checks.findings[0].line.page, 1);
    assert.equal((await command(c, sec, "OPEN")).value.checks, null);
    const ask = {
      action: "ASK",
      revision: c.revision,
      bookHash: c.bookHash,
      text: "Pertanyaan internal direktur",
      page: 1,
    };
    assert.equal((await req(path, sec, ask)).status, 403);
    assert.equal((await req(path, other, ask)).status, 404);
    assert.equal((await req(path, director, { ...ask, page: 50 })).status, 409);
    const thread = (await req(path, director, ask)).value.threads[0];
    assert.equal((await req(path, pic)).value.threads.length, 0);
    const initialPIC = (await req("notices", pic)).value;
    const initialManager = (await req("notices", manager)).value;
    const ref = { revision: c.revision, id: thread.id };
    const route = {
      ...ref,
      action: "ROUTE",
      role: "PIC",
      text: "Jelaskan harga untuk produk.",
    };
    assert.equal((await req(path, sec, route)).status, 200);
    const routed = (await req("notices", pic)).value;
    assert.equal(routed.length, initialPIC.length + 1);
    assert.equal(routed[0].event, "CLARIFICATION");
    assert.doesNotMatch(
      JSON.stringify(routed),
      /internal direktur|Jelaskan harga/,
    );
    assert.deepEqual((await req("notices", manager)).value, initialManager);
    const visible = (await req(path, pic)).value.threads;
    assert.equal(visible[0].ask.text, route.text);
    assert.doesNotMatch(JSON.stringify(visible), /internal direktur/);
    assert.equal((await req(path, manager)).value.threads.length, 0);
    const pdf = (await allSamples())[0];
    const reply = {
      ...ref,
      action: "REPLY",
      text: "Periksa harga sesuai penawaran",
      file: { name: "bukti.pdf", data: pdf.data.toString("base64") },
    };
    assert.equal((await req(path, manager, reply)).status, 404);
    assert.equal(
      (
        await req(path, pic, {
          ...reply,
          file: { name: "bukti.pdf", data: "QUJD" },
        })
      ).status,
      422,
    );
    assert.equal((await req(path, pic, reply)).status, 200);
    assert.equal((await req(path, pic, reply)).status, 409);
    assert.equal(
      digest((await req(path, director, { ...ref, action: "FILE" })).value),
      digest(pdf.data),
    );
    assert.equal(
      (await req(path, manager, { ...ref, action: "FILE" })).status,
      404,
    );
    await req(path, director, ask);
    await req(path, director, ask);
    assert.equal((await req(path, director, ask)).status, 409);
    assert.equal(await count("director_decisions", c), 0);
    assert.equal(await count("secretary_alerts", c), 0);
    const next = await publish(toolDefaults, version);
    assert.equal((await get()).checks.version, version);
    assert.equal((await get()).signing.version, version);
    assert.equal((await req(path, director, ask)).status, 403);
    const decision = { ...approve, signingVersion: version };
    assert.equal((await command(c, director, "DECIDE", approve)).status, 409);
    assert.equal((await command(c, director, "DECIDE", decision)).status, 422);
    assert.equal(
      (
        await command(c, director, "DECIDE", {
          ...decision,
          ink: [
            [
              [0, 0],
              [0, 0],
              [0, 0],
            ],
          ],
        })
      ).status,
      422,
    );
    const ink = [
      [
        [0.1, 0.3],
        [0.25, 0.4],
        [0.5, 0.8],
      ],
    ];
    assert.equal(
      (
        await command(c, director, "DECIDE", {
          ...decision,
          outcome: "REJECTED",
          ink,
        })
      ).status,
      400,
    );
    assert.equal(
      (await command(c, director, "DECIDE", { ...decision, ink })).value
        .stamped,
      true,
    );
    assert.deepEqual((await req("notices", pic)).value, routed);
    const after = await get();
    assert.ok(after.data.signed);
    assert.equal(after.signing, null);
    assert.equal(
      (await req(path, sec)).value.threads.filter(
        (q: { expired: boolean }) => q.expired,
      ).length,
      2,
    );
    assert.equal(
      (await req(path, sec, { ...ref, action: "CLOSE", text: "Sudah selesai" }))
        .status,
      409,
    );
    const artifact = (await command(c, director, "FINAL")).value;
    assert.equal(digest(artifact), after.data.final_hash);
    assert.equal(
      (
        await pool().query("SELECT hash FROM books WHERE revision=$1", [
          c.revision,
        ])
      ).rows[0].hash,
      c.bookHash,
    );
    assert.equal(
      (await req("review-tools", director)).value.current.version,
      next,
    );
  } finally {
    const latest = (await req("review-tools", director)).value.current;
    if (latest.settings.playbook) await publish(toolDefaults, latest.version);
  }
});
