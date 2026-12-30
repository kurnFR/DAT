import { automaticHighlights } from "./highlights.ts";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { type DB } from "./db.ts";
import { check } from "./intake.ts";
import type { Analysis, Snippet } from "./assistance.ts";

const keyword = z.string().trim().min(2).max(80);
const rule = z.strictObject({
  action: z.literal("SAVE_SOP"),
  id: z.uuid().optional(),
  version: z.int().nonnegative(),
  name: z.string().trim().min(2).max(100),
  instruction: z.string().trim().min(3).max(1000),
  kind: z.enum(["HIGHLIGHT", "REQUIRED", "EXCLUDE", "CHECKLIST"]),
  keywords: z.array(keyword).max(20),
  category: z.string().trim().max(60),
  dept: z.string().trim().max(30).nullable(),
  enabled: z.boolean(),
});
export const sopCommands = [
  rule,
  z.strictObject({
    action: z.literal("DELETE_SOP"),
    id: z.uuid(),
    version: z.int().positive(),
  }),
] as const;
export type Rule = Omit<z.infer<typeof rule>, "action" | "id"> & { id: string };
export type Finding = Rule & { matches: Snippet[]; count: number };
export async function changeRule(
  db: DB,
  actor: string,
  cmd: z.infer<(typeof sopCommands)[number]>,
) {
  const id = cmd.id ?? randomUUID();
  const old = (
    await db.query<Rule>("SELECT * FROM current_sop WHERE id=$1", [id])
  ).rows[0];
  check(
    cmd.id ? old && old.version === cmd.version : cmd.version === 0,
    409,
    "Versi SOP berubah. Muat ulang.",
  );
  const deleted = cmd.action === "DELETE_SOP";
  const r = deleted ? old : cmd;
  if (!old)
    check(
      (await db.query("SELECT count(*)::int n FROM current_sop")).rows[0].n <
        100,
      409,
      "Maksimal 100 aturan.",
    );
  check(
    r.kind === "CHECKLIST" ? r.keywords.length === 0 : r.keywords.length > 0,
    400,
    "Isi kata kunci untuk aturan pencarian.",
  );
  if (r.dept !== null)
    check(
      r.dept !== "DAT" &&
        (await db.query("SELECT FROM departments WHERE id=$1", [r.dept]))
          .rowCount,
      400,
      "Departemen tidak tersedia.",
    );
  await db.query(
    `INSERT INTO sop_versions(id,version,author,name,instruction,kind,keywords,category,dept,enabled,deleted)
 VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
    [
      id,
      cmd.version + 1,
      actor,
      r.name,
      r.instruction,
      r.kind,
      r.keywords,
      r.category,
      r.dept,
      !deleted && r.enabled,
      deleted,
    ],
  );
  return r.name + " · v" + (cmd.version + 1);
}

export async function activeRules(db: DB, dept: string, category: string) {
  return (
    await db.query<Rule>(
      `SELECT id,version,name,instruction,kind,keywords,category,dept,enabled FROM current_sop
 WHERE enabled AND (dept IS NULL OR dept=$1) AND (category='' OR lower(category)=lower($2)) ORDER BY id`,
      [dept, category],
    )
  ).rows;
}
export function applyRules(ai: Analysis, rules: Rule[]): Analysis {
  const matches = (line: Snippet, r: Rule) =>
    r.keywords.some((k) => line.quote.toLowerCase().includes(k.toLowerCase()));
  const excludes = rules.filter((r) => r.kind === "EXCLUDE");
  const allowed = (line: Snippet) => !excludes.some((r) => matches(line, r));
  const lines = ai.lines.filter(allowed);
  const findings = rules.map((r) => {
    const found =
      r.kind === "EXCLUDE"
        ? ai.lines.filter((l) => matches(l, r))
        : lines.filter((l) => matches(l, r));
    return {
      ...r,
      count: found.length,
      matches: r.kind === "EXCLUDE" ? [] : found.slice(0, 6),
    };
  });
  const added = ai.added.filter(allowed);
  // The OCR cache stays unchanged. Only permitted evidence reaches the assistant and the UI.
  return {
    ...ai,
    lines,
    findings,
    added,
    removed: ai.removed.filter(allowed),
    previous: ai.previous
      ? { ...ai.previous, lines: ai.previous.lines.filter(allowed) }
      : null,
    suggestions: automaticHighlights(
      lines,
      added,
      findings.flatMap((rule) => rule.matches),
    ),
  };
}
