import { z } from "zod";
import { standalone, type DB } from "./db.ts";
import { check, type Actor } from "./intake.ts";
import { effective, disabled, type Version, type Config } from "./v2.ts";

// Older clients and saved snapshots contain only the six original switches.
const normalize = (row: Version) => ({
  ...row,
  flags: { ...disabled, ...row.flags },
});
const flags = z.strictObject({
  workspace: z.boolean(),
  assistant: z.boolean(),
  navigation: z.boolean(),
  filters: z.boolean(),
  table: z.boolean(),
  prompts: z.boolean(),
  queue: z.boolean().default(false),
  tracking: z.boolean().default(false),
  sla: z.boolean().default(false),
  templates: z.boolean().default(false),
});
const change = z.strictObject({
  scope: z.string().max(64),
  version: z.string().regex(/^\d{1,18}$/),
  flags,
  reason: z.string().trim().min(3).max(240),
  inherit: z.boolean().optional(),
});
const reviewer = (user: Actor) => ["SECRETARY", "DIRECTOR"].includes(user.role);
// Standalone UI policies are immutable admin events. Each record contains the
// complete snapshot for one scope. No changes to in-flight business policies.
const projection = `SELECT id::text AS version,substring(action from 4) AS scope,
 administrator AS actor,occurred_at AS at,(target::jsonb)->'flags' AS flags,
 (target::jsonb)->>'reason' AS reason,coalesce((target::jsonb)->>'inherit','false')::boolean AS inherit
 FROM account_changes WHERE action LIKE 'V2:%'`;
async function latest(db: DB, scopes?: string[]) {
  return (
    await db.query<Version>(
      projection +
        ` AND id IN (
    SELECT max(id) FROM account_changes WHERE action LIKE 'V2:%'
    AND ($1::text[] IS NULL OR action=ANY($1)) GROUP BY action)`,
      [scopes?.map((s) => "V2:" + s) ?? null],
    )
  ).rows.map(normalize);
}
async function demoHistory(db: DB, user: Actor): Promise<Version[]> {
  const row = (
    await db.query(
      "SELECT settings->'reviewV2' AS history FROM presentation WHERE actor=$1",
      [user.id],
    )
  ).rows[0];
  return (row?.history ?? []).map(normalize);
}
export async function reviewSettings(db: DB, user: Actor) {
  if (!reviewer(user)) return { flags: disabled, version: "0" };
  if (!standalone) {
    const last = (await demoHistory(db, user))[0];
    return { flags: last?.flags ?? disabled, version: last?.version ?? "0" };
  }
  const { role, dept } = user;
  const row = effective(
    await latest(db, [dept + ":" + role, dept + ":*", "*:" + role, "*:*"]),
    dept,
    role,
  );
  return { flags: row.flags, version: row.version };
}
export async function settingsCenter(
  db: DB,
  user: Actor,
  input?: unknown,
): Promise<Config> {
  check(standalone ? user.role === "ADMIN" : reviewer(user));
  if (input !== undefined) {
    const c = change.parse(input);
    check(
      !c.flags.filters || c.flags.navigation || c.flags.table,
      400,
      "Filter memerlukan navigasi atau tabel perubahan.",
    );
    if (standalone) {
      const [dept, role, ...rest] = c.scope.split(":");
      check(
        !rest.length &&
          ["*", "SECRETARY", "DIRECTOR"].includes(role) &&
          (dept === "*" ||
            (dept !== "DAT" &&
              (await db.query("SELECT id FROM departments WHERE id=$1", [dept]))
                .rowCount)),
        400,
        "Cakupan tidak tersedia.",
      );
      check(
        !c.inherit || c.scope !== "*:*",
        400,
        "Pengaturan global tidak memiliki induk.",
      );
      await db.query("SELECT pg_advisory_xact_lock(321013)");
      const row = (await latest(db, [c.scope]))[0];
      check(
        (row?.version ?? "0") === c.version,
        409,
        "Versi berubah. Muat ulang sebelum menyimpan.",
      );
      await db.query(
        "INSERT INTO account_changes(administrator,action,target) VALUES($1,$2,$3)",
        [
          user.id,
          "V2:" + c.scope,
          JSON.stringify({
            flags: c.flags,
            reason: c.reason,
            inherit: !!c.inherit,
          }),
        ],
      );
    } else {
      // A demo reviewer can only change their own presentation, never team policy.
      check(c.scope === "*:*" && !c.inherit);
      await db.query(
        "SELECT pg_advisory_xact_lock(hashtextextended($1,321013))",
        [user.id],
      );
      const history = await demoHistory(db, user);
      check(
        (history[0]?.version ?? "0") === c.version,
        409,
        "Versi berubah. Muat ulang sebelum menyimpan.",
      );
      const entry = {
        ...c,
        actor: user.id,
        at: new Date().toISOString(),
        version: String(Number(c.version) + 1),
      };
      await db.query(
        `INSERT INTO presentation(actor,settings) VALUES($1,$2)
        ON CONFLICT(actor) DO UPDATE SET settings=presentation.settings || excluded.settings,changed_at=clock_timestamp()`,
        [user.id, { reviewV2: [entry, ...history.slice(0, 19)] }],
      );
    }
  }
  if (!standalone) {
    const history = await demoHistory(db, user);
    return { current: history.slice(0, 1), history };
  }
  return {
    current: await latest(db),
    history: (
      await db.query<Version>(projection + " ORDER BY id DESC LIMIT 100")
    ).rows.map(normalize),
  };
}
