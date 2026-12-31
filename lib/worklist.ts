import { z } from "zod";
import { type DB, standalone } from "./db.ts";
import { check, type Actor } from "./intake.ts";
import { reviewSettings } from "./v2-settings.ts";
import { stages, type Personal, type Worklist } from "./queue.ts";

const filters = z.strictObject({
  filter: z.enum(["all", "wait", "done"]),
  channel: z.enum(["all", "MANUAL", "SOURCE"]),
  search: z.string().max(160),
  stage: z.enum(Object.keys(stages) as [keyof typeof stages]),
  category: z.string().max(140),
  pic: z.string().max(140),
  order: z.enum(["new", "old", "deadline"]),
  timing: z.enum(["all", "soon", "late"]),
  opened: z.enum(["all", "yes", "no"]),
});
const name = z.string().trim().min(1).max(48);
const base = {
  actor: z.string().max(140),
  version: z.int().nonnegative(),
  role: z.enum(["SECRETARY", "DIRECTOR"]),
  dept: z.string().max(64),
};
const action = z.discriminatedUnion("action", [
  z.strictObject({
    ...base,
    action: z.literal("SAVE"),
    name,
    filters,
    replace: z.boolean(),
  }),
  z.strictObject({ ...base, action: z.literal("REMOVE"), name }),
  z.strictObject({
    ...base,
    action: z.literal("SHORTCUTS"),
    enabled: z.boolean(),
  }),
]);
async function read(db: DB, user: Actor): Promise<Personal> {
  const row = (
    await db.query(
      "SELECT settings->'inboxViews' prefs FROM presentation WHERE actor=$1",
      [user.id],
    )
  ).rows[0]?.prefs;
  if (row?.role === user.role && row.dept === user.dept)
    return { version: row.version, views: row.views, shortcuts: row.shortcuts };
  return { version: row?.version ?? 0, views: [], shortcuts: false };
}
export async function changeView(db: DB, user: Actor, input: unknown) {
  const cmd = action.parse(input);
  check(
    user.id === cmd.actor && user.role === cmd.role && user.dept === cmd.dept,
  );
  check((await reviewSettings(db, user)).flags.queue);
  await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1,321017))", [
    user.id,
  ]);
  const current = await read(db, user);
  check(
    current.version === cmd.version,
    409,
    "Favorit berubah. Muat ulang kotak masuk.",
  );
  if (cmd.action === "SHORTCUTS") current.shortcuts = cmd.enabled;
  else {
    const index = current.views.findIndex(
      (v) => v.name.toLowerCase() === cmd.name.toLowerCase(),
    );
    if (cmd.action === "REMOVE") {
      check(index >= 0, 404, "Favorit tidak ditemukan.");
      current.views.splice(index, 1);
    } else {
      check(
        !standalone || cmd.filters.channel !== "SOURCE",
        400,
        "Jalur tidak tersedia.",
      );
      check(
        cmd.replace === index >= 0,
        409,
        "Nama sudah digunakan atau favorit tidak ditemukan.",
      );
      check(
        index >= 0 || current.views.length < 12,
        422,
        "Maksimal 12 favorit.",
      );
      current.views[index < 0 ? current.views.length : index] = {
        name: cmd.name,
        filters: cmd.filters,
      };
    }
  }
  current.version++;
  await db.query(
    `INSERT INTO presentation(actor,settings) VALUES($1,$2)
    ON CONFLICT(actor) DO UPDATE SET settings=presentation.settings||excluded.settings,changed_at=clock_timestamp()`,
    [user.id, { inboxViews: { ...current, role: user.role, dept: user.dept } }],
  );
  return current;
}

// Only the already authorized inbox head revisions can enter this projection.
export async function worklist(
  db: DB,
  user: Actor,
  items: { revision: string }[],
): Promise<Worklist | undefined> {
  if (!["DIRECTOR", "SECRETARY"].includes(user.role)) return;
  const {
    flags: { queue, tracking, sla, templates },
  } = await reviewSettings(db, user);
  if (!queue && !tracking && !sla && !templates) return;
  const clocks: Worklist["clocks"] = {};
  if ((tracking || sla) && items.length) {
    const rows = await db.query(
      `SELECT rp.revision, rec.occurred_at received,
      (pr.settings->>'slaHours')::int target, pub.completed_at,rv.revoked_at,
      (SELECT min(b.first_requested_at) FROM book_access b WHERE b.revision=rc.revision AND b.book_hash=rc.book_hash
       AND b.first_requested_at>=rc.forwarded_at AND EXISTS(SELECT FROM review_events e WHERE e.revision=b.revision AND e.actor=b.actor
       AND e.role='DIRECTOR' AND e.event IN ('BOOK_OPENED','ANALYSIS','DECIDED'))) opened
      FROM revision_policies rp JOIN release_policies pr USING(version)
      LEFT JOIN review_cases rc ON rc.revision=rp.revision
      LEFT JOIN review_events rec ON rec.revision=rp.revision AND rec.event='RECEIVED'
      LEFT JOIN publications pub ON pub.revision=rp.revision
      LEFT JOIN approval_revocations rv ON rv.revision=rp.revision
      WHERE rp.revision=ANY($1::uuid[])`,
      [items.map((i) => i.revision)],
    );
    for (const row of rows.rows) {
      const clock: Worklist["clocks"][string] = {};
      clocks[row.revision] = clock;
      if (tracking && row.opened) clock.opened = row.opened.toISOString();
      if (sla && row.received && !row.completed_at && !row.revoked_at) {
        clock.target = row.target;
        clock.deadline = new Date(
          row.received.getTime() + row.target * 3600000,
        ).toISOString();
      }
    }
  }
  return {
    now: Date.now(),
    templates,
    tracking,
    sla,
    clocks,
    personal: queue ? await read(db, user) : undefined,
  };
}
