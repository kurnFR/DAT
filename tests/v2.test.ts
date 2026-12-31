import test from "node:test";
import assert from "node:assert/strict";
import { attachmentChanges, changes } from "../lib/comparison.ts";
import { disabled, enabled, effective } from "../lib/v2.ts";
const line = (quote: string, y = 0.4, confidence = 95) => ({
  page: 1,
  x: 0.1,
  y,
  w: 0.5,
  h: 0.02,
  confidence,
  quote,
});
test("V2 comparison pairs labelled fields uniquely and never guesses monetary values", () => {
  const a = line("Total Rp 12.000.000"),
    b = line("Total Rp 14000000");
  const [c] = changes([a], [b]);
  assert.equal(c.delta, 2000000);
  assert.equal(c.percent?.toFixed(2), "16.67");
  assert.equal(c.kind, "Biaya");
  assert.equal(
    changes([a, line(a.quote, 0.6)], [b]).filter((r) => r.delta !== undefined)
      .length,
    0,
  );
  for (const value of ["12,35", "12.00", "10 juta", "9007199254740992", "?"]) {
    assert.ok(
      changes([line("Total Rp " + value)], [b]).every(
        (r) => r.delta === undefined,
      ),
    );
  }
  assert.equal(changes([line("Total Rp 0")], [b])[0].percent, undefined);
  assert.equal(changes([line(a.quote, 0.1, 70)], [b])[0].delta, undefined);
  assert.equal(changes([line("Pasal 7")], [line("Pasal 8")])[0].kind, "Legal");
  assert.deepEqual(changes([], []), []);
});
test("V2 is opt-in and resolves the nearest configured snapshot", () => {
  const row = {
    version: "1",
    scope: "*:*",
    flags: enabled,
    actor: "admin",
    at: "",
    reason: "uat",
  };
  const role = { ...row, scope: "*:DIRECTOR", version: "2" };
  const dept = { ...row, scope: "A:*", version: "3", flags: disabled };
  const exact = { ...row, scope: "A:DIRECTOR", version: "4" };
  assert.deepEqual(effective([], "A", "DIRECTOR").flags, disabled);
  const all = [row, role, dept, exact];
  assert.equal(effective(all, "A", "DIRECTOR").version, "4");
  assert.equal(
    effective(
      [...all.slice(0, 3), { ...exact, inherit: true }],
      "A",
      "DIRECTOR",
    ).version,
    "3",
  );
  assert.equal(effective(all, "B", "DIRECTOR").version, "2");
  assert.equal(effective(all, "B", "SECRETARY").version, "1");
});
test("AT-82 detects replaced attachments by hash even when filename is identical", () => {
  const prev = [
    { ordinal: 1, filename: "proposal.pdf", hash: "main-v1" },
    { ordinal: 2, filename: "lampiran.pdf", hash: "att-v1" },
    { ordinal: 3, filename: "tetap.pdf", hash: "same" },
  ];
  const curr = [
    { ordinal: 1, filename: "proposal.pdf", hash: "main-v2" },
    { ordinal: 2, filename: "lampiran.pdf", hash: "att-v2" },
    { ordinal: 3, filename: "tetap.pdf", hash: "same" },
    { ordinal: 4, filename: "baru.pdf", hash: "new-1" },
  ];
  const diff = attachmentChanges(prev, curr);
  assert.deepEqual(diff, [
    {
      status: "REPLACED",
      filename: "lampiran.pdf",
      previousHash: "att-v1",
      currentHash: "att-v2",
    },
    { status: "ADDED", filename: "baru.pdf", currentHash: "new-1" },
  ]);
  assert.deepEqual(attachmentChanges(prev, prev), []);
});
