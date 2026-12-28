import { z } from "zod";
import { type DB } from "./db.ts";
import { check } from "./intake.ts";

const hours = z.int().min(1).max(720);
const settings = z.strictObject({
  mode: z.enum(["MANUAL", "AUTOMATIC", "HYBRID"]),
  automatic: z.boolean(),
  delayHours: hours,
  reminderHours: hours,
  startHour: z.int().min(0).max(23),
  endHour: z.int().min(1).max(24),
  holidays: z.array(z.iso.date()).max(366),
  slaHours: hours,
  stamp: z.enum(["SIMULASI", "DEMO INTERNAL"]),
  source: z.enum(["DAT_ONLY", "SOURCE_ONLY", "BOTH", "DISABLED"]),
  manual: z.enum(["DAT_ONLY", "DISABLED"]),
  notify: z
    .array(z.enum(["PIC", "MANAGER"]))
    .min(1)
    .max(2),
});
export type Policy = z.infer<typeof settings>;

// Privileged local operator only. A stale console must not overwrite a newer version.
export async function policy(db: DB, input: unknown) {
  const command = z
    .discriminatedUnion("action", [
      z.strictObject({ action: z.literal("RELEASE_POLICIES") }),
      z.strictObject({
        action: z.literal("RELEASE_POLICY"),
        version: z.int().positive(),
        changes: settings.partial(),
      }),
    ])
    .parse(input);
  if (command.action === "RELEASE_POLICIES")
    return (
      await db.query("SELECT * FROM release_policies ORDER BY version DESC")
    ).rows;
  await db.query("SELECT pg_advisory_xact_lock(20261229)");
  const last = (
    await db.query(
      "SELECT * FROM release_policies ORDER BY version DESC LIMIT 1",
    )
  ).rows[0];
  check(last.version === command.version, 409, "Versi kebijakan berubah");
  const p = settings.parse({ ...last.settings, ...command.changes });
  check(
    p.endHour > p.startHour && new Set(p.notify).size === p.notify.length,
    400,
    "Periksa kalender dan penerima",
  );
  return (
    await db.query(
      "INSERT INTO release_policies(actor,previous,settings) VALUES('demo-admin',$1,$2) RETURNING *",
      [last.version, p],
    )
  ).rows[0];
}
const HOUR = 3600000;
// Jakarta has a fixed UTC+7 offset. Iterate working windows, preserving partial hours.
export function workingDeadline(start: Date, p: Policy) {
  let cursor = start.getTime() + 7 * HOUR,
    remaining = p.reminderHours * HOUR;
  const day = new Date(cursor);
  day.setUTCHours(0, 0, 0, 0);
  while (remaining > 0) {
    const weekday = day.getUTCDay();
    if (
      weekday !== 0 &&
      weekday !== 6 &&
      !p.holidays.includes(day.toISOString().slice(0, 10))
    ) {
      const from = Math.max(cursor, day.getTime() + p.startHour * HOUR);
      const until = day.getTime() + p.endHour * HOUR;
      const used = Math.min(remaining, Math.max(0, until - from));
      cursor = from + used;
      remaining -= used;
    }
    day.setUTCDate(day.getUTCDate() + 1);
  }
  return new Date(cursor - 7 * HOUR);
}
export function deadlines(start: Date, outcome: string, p: Policy) {
  const enabled = outcome === "APPROVED" && p.automatic && p.mode !== "MANUAL";
  return {
    reminder: enabled && p.mode === "HYBRID" ? workingDeadline(start, p) : null,
    due: enabled ? new Date(start.getTime() + p.delayHours * HOUR) : null,
  };
}
export async function plan(db: DB, revision: string) {
  const { decided_at, outcome, settings } = (
    await db.query(
      `SELECT d.decided_at,d.outcome,p.settings FROM director_decisions d
 JOIN revision_policies v USING(revision) JOIN release_policies p USING(version) WHERE revision=$1`,
      [revision],
    )
  ).rows[0];
  const { reminder, due } = deadlines(decided_at, outcome, settings);
  await db.query("INSERT INTO release_plans VALUES($1,$2,$3)", [
    revision,
    reminder,
    due,
  ]);
}
