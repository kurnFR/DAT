import type { Snippet } from "./assistance.ts";
import { lineAnchor } from "./highlights.ts";

const patterns = {
  Legal:
    /\b(pasal|denda|penalti|klausul|termin|pembayaran|sanksi|garansi|kewajiban|kontrak)\b/i,
  Biaya:
    /\b(?:rp\.?|idr)\s*\d|\b(biaya|anggaran|harga|ppn|pph|total|pajak|budget)\b/i,
  Jadwal: /\b(tanggal|periode|deadline|durasi|jatuh tempo|berlaku|jadwal)\b/i,
  Promo: /\b(mekanisme|promo|promosi|diskon|bundling|bonus|cashback)\b/i,
  KPI: /\b(kpi|target|sasaran|omzet|volume)\b/i,
  Lampiran: /\b(lampiran|bukti|attachment)\b/i,
};
export function category(line: Snippet) {
  return (
    Object.entries(patterns).find(([, test]) => test.test(line.quote))?.[0] ??
    "Teks"
  );
}
// Parse only a single whole rupiah value. Do not infer currencies, decimals,
// multipliers, percentage bases or amounts from ambiguous OCR.
export function amount(line: Snippet) {
  const match = line.quote
    .trim()
    .match(
      /^(?:(?:grand\s+)?total(?:\s+biaya)?|biaya|anggaran|harga|nilai kontrak)?\s*:?\s*(?:rp\.?|idr)\s*(\d+|\d{1,3}(?:\.\d{3})+)$/i,
    );
  if (!match || line.confidence < 80) return;
  const n = Number(match[1].replaceAll(".", ""));
  if (Number.isSafeInteger(n)) return n;
}
export type Change = {
  id: string;
  before?: Snippet;
  after?: Snippet;
  kind: string;
  material: boolean;
  delta?: number;
  percent?: number;
};
export function changes(removed: Snippet[], added: Snippet[]): Change[] {
  const result: Change[] = [];
  const pair = (before: Snippet | undefined, after: Snippet | undefined) => {
    const kind = category((after ?? before)!);
    const old = before && amount(before),
      now = after && amount(after);
    const delta =
      old !== undefined && now !== undefined ? now - old : undefined;
    result.push({
      id: [before && lineAnchor(before), after && lineAnchor(after)].join(">"),
      before,
      after,
      kind,
      material:
        kind === "Legal" ||
        [before, after].some((l) => l && /\d/.test(l.quote)),
      delta,
      percent: old && delta !== undefined ? (delta / old) * 100 : undefined,
    });
  };
  // Only pair unique labels. Ambiguous or unlabelled lines stay separate.
  const groups = new Map<string, [Snippet[], Snippet[]]>();
  for (const [side, lines] of [removed, added].entries()) {
    for (const l of lines) {
      const key = l.quote
        .toLowerCase()
        .replace(/\d[\d.,]*/g, "#")
        .replace(/\s+/g, " ")
        .trim();
      if (!groups.has(key)) groups.set(key, [[], []]);
      groups.get(key)![side].push(l);
    }
  }
  for (const [key, [old, now]] of groups) {
    if (/[a-z]/i.test(key) && old.length === 1 && now.length === 1)
      pair(old[0], now[0]);
    else {
      for (const line of old) pair(line, undefined);
      for (const line of now) pair(undefined, line);
    }
  }
  return result;
}
