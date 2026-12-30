import type { Snippet } from "./assistance.ts";

// The source line and its OCR rectangle stay together. Equal text on two rows
// is two pieces of evidence, even on the same page.
export function anchor(page: number, x: number, y: number) {
  return [page, Math.round(x * 10000), Math.round(y * 10000)].join("/");
}

export function lineAnchor(s: Snippet) {
  return anchor(s.page, s.x, s.y);
}

// Prefer totals over line items, even if they appear at the end of a book.
// Selection never generates an amount or infers a due date.
const signals = [
  /\b(?:grand\s*total|total|jumlah biaya|nilai (?:kontrak|pengajuan|proyek)|anggaran|budget|amount due)\b/i,
  /\b(?:pembayaran|payment|termin|jatuh tempo|denda|penalti|penalty|klausul|garansi)\b/i,
  /\b(?:tanggal|berlaku|durasi|periode|deadline|valid until|due date|date)\b/i,
  /\b(?:rp\.?|idr|usd)\s*\d|\b(?:biaya|harga|ppn|pph|pajak|diskon|cost)\b/i,
  /\b(?:unit|kuantitas|quantity|qty)\b/i,
];

export function automaticHighlights(
  lines: Snippet[],
  added: Snippet[],
  sop: Snippet[] = [],
) {
  const changed = new Set(added.map(lineAnchor));
  const groups = Array.from(
    { length: signals.length + 1 },
    () => [] as Snippet[],
  );
  for (const line of lines) {
    const priority = signals.findIndex((pattern) => pattern.test(line.quote));
    if (priority >= 0) groups[priority].push(line);
    else if (changed.has(lineAnchor(line))) groups[signals.length].push(line);
  }
  const selected = new Map<string, Snippet>();
  for (const group of groups) {
    for (const line of group) {
      if (selected.size === 6) break;
      selected.set(lineAnchor(line), line);
    }
  }
  // The six generic suggestions never displace configured SOP matches.
  for (const line of sop) selected.set(lineAnchor(line), line);
  return [...selected.values()].sort(
    (a, b) => a.page - b.page || a.y - b.y || a.x - b.x,
  );
}
