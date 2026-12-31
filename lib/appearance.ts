import { demoPickerEnabled } from "./demo-mode.ts";
import { themeSimulator } from "./demo-accounts.ts";
import { z } from "zod";
import {
  themes,
  resolveTheme,
  type ThemeConfig,
  type ThemeRule,
} from "./themes.ts";
import { standalone, type DB } from "./db.ts";
import { type Actor, check } from "./intake.ts";
const options = z.strictObject({
  theme: z.enum(themes),
  mode: z.enum(["light", "dark", "system"]),
  accent: z.enum(["auto", "teal", "indigo", "amber"]),
  font: z.enum(["system", "humanist", "serif"]),
  density: z.enum(["roomy", "compact"]),
  sidebar: z.enum(["open", "compact"]),
  motion: z.enum(["system", "reduced"]),
});
export type Appearance = z.infer<typeof options>;
export type Preferences = {
  settings: Appearance;
  locks: Partial<Appearance>;
  defaultTheme?: Appearance["theme"];
  personalTheme?: boolean;
};
const defaults: Appearance = {
  theme: "Corporate",
  mode: "system",
  accent: "auto",
  font: "system",
  density: "roomy",
  sidebar: "open",
  motion: "system",
};
const themeTable = standalone ? "account_changes" : "demo_theme_changes";
const policyQuery = `SELECT id::text AS version, substring(action from 7) AS scope,
 administrator AS actor,occurred_at AS at,(target::jsonb)->>'behavior' AS behavior,
 (target::jsonb)->>'theme' AS theme,(target::jsonb)->>'reason' AS reason
 FROM ${themeTable} WHERE action LIKE 'THEME:%'`;
async function currentThemes(db: DB, scopes?: string[]) {
  return (
    await db.query<ThemeRule>(
      policyQuery +
        ` AND id IN (
    SELECT max(id) FROM ${themeTable} WHERE action LIKE 'THEME:%'
    AND ($1::text[] IS NULL OR action=ANY($1)) GROUP BY action)`,
      [scopes?.map((s) => "THEME:" + s) ?? null],
    )
  ).rows;
}
const change = z.strictObject({
  scope: z.string().min(1).max(64),
  version: z.string().regex(/^\d{1,18}$/),
  theme: options.shape.theme,
  behavior: z.enum(["LOCK", "DEFAULT", "INHERIT"]),
  reason: z.string().trim().min(3).max(240),
});
export async function themeSettings(
  db: DB,
  user: Actor | typeof themeSimulator,
  input?: unknown,
): Promise<ThemeConfig & { preferences: Preferences }> {
  check(
    standalone
      ? user.role === "ADMIN"
      : demoPickerEnabled() && user === themeSimulator,
  );
  if (input !== undefined) {
    const { scope, version, ...policy } = change.parse(input);
    check(
      scope === "*" ||
        ((standalone ? scope !== "DAT" : ["A", "B"].includes(scope)) &&
          (await db.query("SELECT id FROM departments WHERE id=$1", [scope]))
            .rowCount),
      400,
      "Departemen tidak tersedia.",
    );
    await db.query("SELECT pg_advisory_xact_lock(321018)");
    const row = (await currentThemes(db, [scope]))[0];
    check(
      (row?.version ?? "0") === version,
      409,
      "Tema telah berubah. Muat ulang sebelum menyimpan.",
    );
    await db.query(
      `INSERT INTO ${themeTable}(administrator,action,target) VALUES($1,$2,$3)`,
      [user.id, "THEME:" + scope, JSON.stringify(policy)],
    );
  }
  const current = await currentThemes(db);
  return {
    current,
    history: (
      await db.query<ThemeRule>(policyQuery + " ORDER BY id DESC LIMIT 30")
    ).rows,
    preferences:
      user.role === "DEMO_ADMIN"
        ? simulatorPreferences(current)
        : await preferences(db, user),
  };
}
function simulatorPreferences(current: ThemeRule[]): Preferences {
  return {
    settings: {
      ...defaults,
      theme: resolveTheme(current, "*")?.theme ?? defaults.theme,
    },
    locks: {},
  };
}
export async function simulatorInbox(db: DB) {
  check(demoPickerEnabled());
  return {
    user: themeSimulator,
    preferences: simulatorPreferences(await currentThemes(db, ["*"])),
    departments: (
      await db.query(
        "SELECT id,name FROM departments WHERE id IN ('A','B') ORDER BY id",
      )
    ).rows,
  };
}
export async function preferences(
  db: DB,
  user: Actor,
  input?: unknown,
): Promise<Preferences> {
  const policies = standalone || demoPickerEnabled();
  if (policies && input !== undefined)
    await db.query("SELECT pg_advisory_xact_lock_shared(321018)");
  const policy = policies
    ? resolveTheme(await currentThemes(db, ["*", user.dept]), user.dept)
    : undefined;
  if (input !== undefined)
    await db.query("SELECT id FROM departments WHERE id=$1 FOR SHARE", [
      user.dept,
    ]);
  const { custom, locks } = (
    await db.query(
      `SELECT
 (SELECT settings - 'reviewV2' - 'reviewTools' - 'inboxViews' FROM presentation WHERE actor=$1) custom,
 coalesce((SELECT locks FROM presentation_policies WHERE dept=$2 ORDER BY id DESC LIMIT 1),'{}') locks`,
      [user.id, user.dept],
    )
  ).rows[0];
  const defaultTheme =
    policy?.theme ?? (user.role === "DIRECTOR" ? "Apple" : defaults.theme);
  if (policy?.behavior === "LOCK") {
    locks.theme = policy.theme;
    locks.accent = "auto";
  }
  const effective = (values: Partial<Appearance> | null): Preferences => ({
    settings: options.parse({
      ...defaults,
      theme: defaultTheme,
      ...values,
      ...locks,
    }),
    locks,
    defaultTheme,
    personalTheme: !!values?.theme,
  });
  if (input === undefined) return effective(custom);
  const patch = options
    .partial()
    .extend({ theme: options.shape.theme.nullable().optional() })
    .parse(input);
  check(
    !Object.keys(patch).some((k) => Object.hasOwn(locks, k)),
    403,
    "Pengaturan dikunci oleh admin",
  );
  const saved = (
    await db.query(
      `INSERT INTO presentation(actor,settings) VALUES($1,$2::jsonb - $3::text[])
 ON CONFLICT(actor) DO UPDATE SET settings=(presentation.settings || excluded.settings) - $3::text[],changed_at=clock_timestamp() RETURNING settings - 'reviewV2' - 'reviewTools' - 'inboxViews' AS settings`,
      [user.id, patch, patch.theme === null ? ["theme"] : []],
    )
  ).rows[0].settings;
  return effective(saved);
}
export async function adminReport(db: DB, input: unknown) {
  const cmd = z
    .discriminatedUnion("action", [
      z.strictObject({
        action: z.literal("APPEARANCE_LOCKS"),
        dept: z.enum(["A", "B"]),
        locks: options.partial(),
      }),
      z.strictObject({
        action: z.literal("REPORT_ACCESS"),
        id: z.string().min(1).max(30),
        allowed: z.boolean(),
        reason: z.string().trim().min(1).max(300),
      }),
    ])
    .parse(input);
  if (cmd.action === "APPEARANCE_LOCKS") {
    await db.query("SELECT id FROM departments WHERE id=$1 FOR UPDATE", [
      cmd.dept,
    ]);
    await db.query(
      "INSERT INTO presentation_policies(dept,locks,actor) VALUES($1,$2,'demo-admin')",
      [cmd.dept, cmd.locks],
    );
  } else {
    check(
      (
        await db.query(
          "SELECT id FROM users WHERE id=$1 AND role<>'SOURCE' FOR UPDATE",
          [cmd.id],
        )
      ).rowCount,
    );
    await db.query(
      "INSERT INTO reporting_access(actor,allowed,reason) VALUES($1,$2,$3)",
      [cmd.id, cmd.allowed, cmd.reason],
    );
    if (!cmd.allowed)
      await db.query("DELETE FROM sessions WHERE actor=$1", [cmd.id]);
  }
}
