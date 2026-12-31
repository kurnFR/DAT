import type { Snippet } from "./assistance.ts";
import { amount } from "./comparison.ts";

export type Rule = {
  dept: string;
  category: string;
  from: string;
  until: string;
  limit: number;
  discount: number | null;
  required: string;
  forbidden: string;
  attachment: string;
};
export const emptyRule: Rule = {
  dept: "",
  category: "",
  from: "",
  until: "",
  limit: 0,
  discount: null,
  required: "",
  forbidden: "",
  attachment: "",
};
export const stampColors = {
  Hijau: "#047857",
  Biru: "#1655ba",
  Hitam: "#182539",
};
export type Seal = {
  pad: boolean;
  required: boolean;
  custom: boolean;
  text: string;
  color: keyof typeof stampColors;
  position: "Kiri" | "Kanan";
  size: 14 | 18 | 22;
};
export type Settings = {
  playbook: boolean;
  rules: Rule[];
  questions: boolean;
  maxOpen: number;
  hours: number;
  files: boolean;
  template: string;
  seal: Seal;
};
export const toolDefaults: Settings = {
  playbook: false,
  rules: [],
  questions: false,
  maxOpen: 5,
  hours: 24,
  files: false,
  template: "",
  seal: {
    pad: false,
    required: false,
    custom: false,
    text: "APPROVED",
    color: "Hijau",
    position: "Kanan",
    size: 18,
  },
};
export type Publication = {
  version: string;
  actor: string;
  at: string;
  reason: string;
  settings: Settings;
};
export type Stroke = [number, number][];
export type Signing = { version: string; seal: Seal };
export type Evidence = Signing & { ink: Stroke[] };
export type Finding = {
  rule: number;
  text: string;
  line?: Snippet;
  warning: boolean;
};
export type Playbook = { version: string; findings: Finding[] };
export type ToolData = {
  current: Publication;
  history: Publication[];
  preview?: { key: string; findings: Finding[] };
};
export const validInk = (ink: Stroke[]) =>
  ink.some(
    (s) =>
      s.length >= 3 &&
      s.some(([x, y]) => Math.hypot(x - s[0][0], y - s[0][1]) > 0.025),
  );
export const idr = (value: number) => "Rp" + value.toLocaleString("id-ID");
const lower = (s: string) => s.toLowerCase().trim();
export function applies(
  rule: Rule,
  dept: string,
  category: string,
  day: string,
) {
  return (
    (!rule.dept || rule.dept === dept) &&
    (!rule.category || lower(rule.category) === lower(category)) &&
    (!rule.from || rule.from <= day) &&
    (!rule.until || rule.until >= day)
  );
}
// Only use allowed OCR evidence. Unknown values require a human check.
// Matching rules are cumulative so a local rule cannot relax a global one.
export function evaluate(rules: Rule[], lines: Snippet[], files: string[]) {
  const findings: Finding[] = [];
  rules.forEach((rule, i) => {
    const add = (text: string, warning: boolean, line?: Snippet) =>
      findings.push({ rule: i + 1, text, warning, line });
    if (rule.limit) {
      const totals = lines.filter((l) =>
        /^(?:grand\s+)?total\b/i.test(l.quote.trim()),
      );
      const single = totals.length === 1 ? totals[0] : undefined;
      const total = single && amount(single);
      if (total === undefined)
        add(
          "Total tidak pasti. Periksa manual terhadap plafon " +
            idr(rule.limit) +
            ".",
          true,
          single,
        );
      else
        add(
          "Total " +
            idr(total) +
            " · Plafon " +
            idr(rule.limit) +
            (total > rule.limit
              ? " · Melebihi " + idr(total - rule.limit)
              : " · Dalam batas"),
          total > rule.limit,
          single,
        );
    }
    if (rule.discount !== null) {
      const candidates = lines.filter((l) => /\bdiskon\b/i.test(l.quote));
      const single = candidates.length === 1 ? candidates[0] : undefined;
      const match =
        single &&
        single.confidence >= 80 &&
        /^diskon\s*:?\s*(\d{1,3}(?:[.,]\d{1,2})?)\s*%$/i.exec(
          single.quote.trim(),
        );
      if (!match)
        add(
          "Diskon tidak pasti. Periksa batas " + rule.discount + "%.",
          true,
          single,
        );
      else {
        const value = Number(match[1].replace(",", "."));
        add(
          "Diskon " +
            value +
            "% · Batas " +
            rule.discount +
            "%" +
            (value > rule.discount
              ? " · Melebihi " +
                (value - rule.discount).toLocaleString("id-ID") +
                " poin persentase"
              : ""),
          value > rule.discount,
          single,
        );
      }
    }
    for (const field of ["required", "forbidden"] as const) {
      const term = rule[field];
      if (!term) continue;
      const hit = lines.find((l) => lower(l.quote).includes(lower(term)));
      if (field === "required")
        add(
          "Frasa wajib “" +
            term +
            "” " +
            (hit ? "terbaca." : "belum terbaca. Periksa manual."),
          !hit,
          hit,
        );
      else
        add(
          "Frasa terlarang “" +
            term +
            "” " +
            (hit ? "terdeteksi." : "tidak ditemukan pada teks terbaca."),
          !!hit,
          hit,
        );
    }
    if (rule.attachment) {
      const found = files.find((f) =>
        lower(f).includes(lower(rule.attachment)),
      );
      add(
        found
          ? "Lampiran ditemukan · " + found
          : "Periksa lampiran “" + rule.attachment + "”. Nama belum ditemukan.",
        !found,
      );
    }
  });
  return findings;
}
