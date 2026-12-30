import { demoPickerEnabled } from "./demo-mode.ts";
import { matchesDemoAccount } from "./demo-accounts.ts";
import { z } from "zod";
import { type DB, digest, tx } from "./db.ts";
import { type Actor, check, Problem } from "./intake.ts";
import { monthWib, summarize, type Report, type Cycle } from "./metrics.ts";
export async function principal(db: DB, sid: string): Promise<Actor> {
  const demo = sid.startsWith("demo:");
  check(!demo || demoPickerEnabled(), 401, "Sesi demo berakhir");
  const user = (
    await db.query<Actor>(
      `SELECT u.id,u.name,u.dept,u.role,d.name AS department FROM users u
 JOIN departments d ON u.dept=d.id JOIN sessions s ON s.actor=u.id
 LEFT JOIN identity_providers ip ON ip.id=s.provider
 WHERE s.digest=$1 AND s.expires_at>clock_timestamp() AND u.active AND u.role<>'SOURCE'
 AND (s.provider IS NULL OR ip.enabled) AND CASE WHEN $2::boolean THEN u.local_enabled AND s.provider IS NULL AND NOT s.mfa_verified
       ELSE NOT u.require_mfa OR s.mfa_verified END FOR SHARE OF u,s`,
      [sid, demo],
    )
  ).rows[0];
  check(user && (!demo || matchesDemoAccount(user)), 401, "Sesi berakhir");
  return user;
}
export async function allowed(db: DB, user: Actor) {
  return (
    ["SECRETARY", "DIRECTOR", "PIC", "MANAGER", "LEAD", "AUDITOR"].includes(
      user.role,
    ) &&
    ((
      await db.query(
        "SELECT allowed FROM reporting_access WHERE actor=$1 ORDER BY id DESC LIMIT 1",
        [user.id],
      )
    ).rows[0]?.allowed ??
      true)
  );
}

// Only this projection is used for dashboard reads, export and stream versioning.
// An unseen decision cannot change a recipient's counters, filters or event cursor.
export async function projection(db: DB, user: Actor): Promise<Cycle[]> {
  check(await allowed(db, user));
  const result = await db.query(
    `WITH scoped AS (
 SELECT p.id,p.seq,p.title,p.number,p.pic,p.channel,u.name AS owner,r.id revision,r.revision_no rev,r.snapshot_no snapshot,
 a.happened_at submitted,rec.occurred_at received,c.forwarded_at forwarded,
 ($2 IN ('SECRETARY','DIRECTOR') OR
 (rs.completed_at IS NOT NULL AND ($2 IN ('LEAD','AUDITOR') OR
 (rs.recipient_pic=p.pic AND rs.recipient_manager=p.manager AND u.active AND m.active
 AND u.manager=m.id AND u.role='PIC' AND m.role='MANAGER' AND u.dept=p.dept AND m.dept=p.dept)))) disclosed,
 ($2 IN ('SECRETARY','DIRECTOR')) internal,pr.version,(pr.settings->>'slaHours')::int target,
 d.outcome,d.method,d.decided_at decided,rs.released_at released,rs.completed_at completed,
 v.revision IS NOT NULL revoked,coalesce(rs.held,false) held,
 NOT EXISTS(SELECT FROM revisions n WHERE n.predecessor=r.id) current
 FROM proposals p JOIN revisions r ON r.proposal=p.id JOIN users u ON u.id=p.pic JOIN users m ON m.id=p.manager
 JOIN audit a ON a.revision=r.id AND a.event='SUBMITTED'
 JOIN revision_policies rp ON rp.revision=r.id JOIN release_policies pr ON pr.version=rp.version
 LEFT JOIN review_events rec ON rec.revision=r.id AND rec.event='RECEIVED'
 LEFT JOIN review_cases c ON c.revision=r.id
 LEFT JOIN director_decisions d ON d.revision=r.id LEFT JOIN release_status rs ON rs.revision=r.id
 LEFT JOIN approval_revocations v ON v.revision=r.id
 WHERE p.dept=$1 AND ($2 IN ('SECRETARY','LEAD','AUDITOR') OR ($2='DIRECTOR' AND c.revision IS NOT NULL)
 OR ($2='PIC' AND p.pic=$3) OR ($2='MANAGER' AND p.manager=$3 AND u.manager=$3 AND u.active AND u.dept=$1)))
 SELECT id,seq,title,number,pic,owner,channel,revision,rev,snapshot,submitted,received,forwarded,current,version,target,
 CASE WHEN disclosed THEN outcome END outcome,CASE WHEN disclosed THEN method END method,
 CASE WHEN disclosed THEN decided END decided,CASE WHEN disclosed THEN released END released,
 CASE WHEN disclosed THEN completed END completed,disclosed AND revoked AS revoked,internal AND held AS held,
 CASE WHEN internal THEN (SELECT count(*)::int FROM delivery_status j WHERE j.revision=s.revision AND j.kind='WHATSAPP' AND state IN ('RETRY','RECONCILE')) ELSE 0 END failed,
 CASE WHEN internal AND released IS NOT NULL THEN coalesce((SELECT sum(extract(epoch FROM (until-happened_at))*1000)::float8 FROM
 (SELECT action,happened_at,lead(happened_at,1,s.released) OVER(ORDER BY e.id) until FROM release_events e
 WHERE e.revision=s.revision AND action IN ('HOLD','RESUME')) intervals WHERE action='HOLD'),0) ELSE 0 END "holdMs"
 FROM scoped s ORDER BY s.seq DESC,rev DESC,snapshot DESC`,
    [user.dept, user.role, user.id],
  );
  return JSON.parse(JSON.stringify(result.rows));
}
const filters = z.strictObject({
  month: z
    .string()
    .regex(/^20\d\d-(0[1-9]|1[0-2])$/)
    .optional(),
  channel: z.enum(["SOURCE", "MANUAL"]).optional(),
  method: z.enum(["PAPER", "ELECTRONIC"]).optional(),
  pic: z
    .string()
    .regex(/^[A-Z0-9_-]{2,30}$/)
    .optional(),
});
export function version(user: Actor, rows: Cycle[]) {
  return digest(JSON.stringify([user.id, user.dept, user.role, rows]));
}
export async function report(
  db: DB,
  user: Actor,
  url: URL,
  download: boolean,
): Promise<Report> {
  const filter = filters.parse(Object.fromEntries(url.searchParams));
  const all = await projection(db, user);
  const month = filter.month ?? monthWib(new Date());
  const rows = all.filter(
    (c) =>
      (!filter.pic || c.pic === filter.pic) &&
      (!filter.channel || filter.channel === c.channel) &&
      (!filter.method || filter.method === c.method),
  );
  const result = {
    month,
    generated: new Date().toISOString(),
    internal: ["SECRETARY", "DIRECTOR"].includes(user.role),
    owners: [
      ...new Map(
        all.map((c) => [c.pic, { pic: c.pic, name: c.owner }]),
      ).values(),
    ],
    rows,
    metrics: summarize(rows, month, all),
    version: version(user, all),
  };
  if (download)
    await db.query(
      "INSERT INTO report_exports(actor,role,dept,filters,revision_count,digest) VALUES($1,$2,$3,$4,$5,$6)",
      [
        user.id,
        user.role,
        user.dept,
        { ...filter, month },
        rows.length,
        digest(JSON.stringify(result)),
      ],
    );
  return result;
}
const encoder = new TextEncoder();
export async function live(req: Request, sid: string) {
  const read = () =>
    tx(async (db) => {
      const user = await principal(db, sid);
      return version(user, await projection(db, user));
    });
  let cursor =
    req.headers.get("last-event-id") ??
    new URL(req.url).searchParams.get("since");
  const first = await read();
  let stopped = false,
    timer: ReturnType<typeof setTimeout> | undefined;
  function stop() {
    stopped = true;
    clearTimeout(timer);
    req.signal.removeEventListener("abort", stop);
  }
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      function send(state: string) {
        if (state !== cursor) {
          cursor = state;
          controller.enqueue(
            encoder.encode("id: " + cursor + "\nevent: refresh\ndata: {}\n\n"),
          );
        } else controller.enqueue(encoder.encode(": heartbeat\n\n"));
      }
      async function poll() {
        if (stopped) return;
        try {
          const next = await read();
          if (stopped) return;
          send(next);
          timer = setTimeout(poll, 1500);
        } catch (e) {
          if (!stopped) {
            stop();
            if (e instanceof Problem)
              controller.enqueue(encoder.encode("event: denied\ndata: {}\n\n"));
            controller.close();
          }
        }
      }
      req.signal.addEventListener("abort", stop, { once: true });
      send(first);
      timer = setTimeout(poll, 1500);
    },
    cancel: stop,
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "private, no-store, no-transform",
      "X-Accel-Buffering": "no",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
