import { z } from "zod";
import { type DB } from "./db.ts";
import { type Actor, check } from "./intake.ts";
const options = z.strictObject({
  theme: z.enum([
    "Corporate",
    "Midnight",
    "Ocean",
    "Emerald",
    "Violet",
    "Minimal",
  ]),
  mode: z.enum(["light", "dark", "system"]),
  accent: z.enum(["auto", "teal", "indigo", "amber"]),
  font: z.enum(["system", "humanist", "serif"]),
  density: z.enum(["roomy", "compact"]),
  sidebar: z.enum(["open", "compact"]),
  motion: z.enum(["system", "reduced"]),
});
export type Appearance = z.infer<typeof options>;
export type Preferences = { settings: Appearance; locks: Partial<Appearance> };
const defaults: Appearance = {
  theme: "Corporate",
  mode: "system",
  accent: "auto",
  font: "system",
  density: "roomy",
  sidebar: "open",
  motion: "system",
};
export async function preferences(
  db: DB,
  user: Actor,
  input?: unknown,
): Promise<Preferences> {
  if (input !== undefined)
    await db.query("SELECT id FROM departments WHERE id=$1 FOR SHARE", [
      user.dept,
    ]);
  const { custom, locks } = (
    await db.query(
      `SELECT
 (SELECT settings FROM presentation WHERE actor=$1) custom,
 coalesce((SELECT locks FROM presentation_policies WHERE dept=$2 ORDER BY id DESC LIMIT 1),'{}') locks`,
      [user.id, user.dept],
    )
  ).rows[0];
  if (input === undefined)
    return {
      settings: options.parse({ ...defaults, ...custom, ...locks }),
      locks,
    };
  const patch = options.partial().parse(input);
  check(
    !Object.keys(patch).some((k) => Object.hasOwn(locks, k)),
    403,
    "Pengaturan dikunci oleh admin",
  );
  const saved = (
    await db.query(
      `INSERT INTO presentation(actor,settings) VALUES($1,$2)
 ON CONFLICT(actor) DO UPDATE SET settings=presentation.settings || excluded.settings,changed_at=clock_timestamp() RETURNING settings`,
      [user.id, patch],
    )
  ).rows[0].settings;
  return {
    settings: options.parse({ ...defaults, ...saved, ...locks }),
    locks,
  };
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
