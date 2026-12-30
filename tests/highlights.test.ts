import { test } from "node:test";
import assert from "node:assert/strict";
import { automaticHighlights } from "../lib/highlights.ts";
import { applyRules, type Rule } from "../lib/sop.ts";
import type { Snippet, Analysis } from "../lib/assistance.ts";

function line(quote: string, page = 1, y = 0.1): Snippet {
  return { page, quote, x: 0.1, y, w: 0.6, h: 0.03, confidence: 92 };
}

test("Auto highlights keep total, date and payment terms in document order, including revisions", () => {
  const ordinary = line("Lampiran pendukung");
  const terms = [
    line("Total Rp 12000000", 1, 0.2),
    line("Tanggal 12 Januari 2027", 1, 0.3),
    line("Klausul pembayaran 14 hari", 1, 0.4),
  ];
  const lines = [ordinary, ...terms];
  assert.deepEqual(automaticHighlights(lines, []), terms);
  assert.deepEqual(automaticHighlights(lines, [ordinary]), lines);
  assert.deepEqual(automaticHighlights([], []), []);
  const prices = Array.from({ length: 10 }, (_, i) =>
    line("Rp1.200.000", 1, i / 12),
  );
  const total = line("Grand Total IDR 12,000,000", 2);
  const hits = automaticHighlights([...prices, total], []);
  assert.equal(hits.length, 6);
  assert.equal(hits.at(-1), total);
  assert.deepEqual(hits.slice(0, 2), prices.slice(0, 2));
});

test("Standalone excludes restricted lines before ranking and deduplicates SOP matches by position", () => {
  const secret = line("Total biaya internal Rp5000");
  const total = line("Total Rp5000", 2);
  const contract = line("Vendor Alfa", 3);
  const ai: Analysis = {
    model: "test",
    status: "READY",
    lines: [secret, total, contract],
    suggestions: [secret],
    previous: null,
    added: [secret],
    removed: [secret],
  };
  const rule: Rule = {
    id: "a",
    name: "Periksa vendor",
    instruction: "Cek",
    keywords: ["vendor", "total"],
    version: 1,
    category: "",
    dept: null,
    enabled: true,
    kind: "HIGHLIGHT",
  };
  const exclude: Rule = {
    ...rule,
    id: "b",
    kind: "EXCLUDE",
    keywords: ["internal"],
  };
  assert.deepEqual(applyRules(ai, []).suggestions, [secret, total]);
  const out = applyRules(ai, [
    rule,
    exclude,
    { ...rule, id: "c", kind: "REQUIRED" },
  ]);
  assert.deepEqual(out.suggestions, [total, contract]);
  assert.deepEqual(out.lines, [total, contract]);
  assert.deepEqual(out.added, []);
  assert.deepEqual(out.removed, []);
  assert.equal(ai.lines.length, 3);
});
