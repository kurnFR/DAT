import { whatsappPaused } from "./delivery-mode.ts";
import pg from "pg";
import { config, pool, tx, type DB } from "./db.ts";
import { check } from "./intake.ts";
import { matches, sign } from "./signatures.ts";
import { assigned, locked, optedIn, publish, tick } from "./release.ts";

type Envelope = { payload: string; time: number; signature: string };
export function seal(
  kind: "CALLBACK" | "ACK",
  payload: string,
  time = Date.now(),
): Envelope {
  return {
    time,
    payload,
    signature: sign(kind, JSON.stringify([time, payload])),
  };
}
function verify(kind: "CALLBACK" | "ACK", msg: Envelope) {
  check(
    Number.isSafeInteger(msg.time) &&
      Math.abs(Date.now() - msg.time) <= 300000 &&
      matches(kind, JSON.stringify([msg.time, msg.payload]), msg.signature),
    401,
    "Tanda tangan atau waktu tidak valid",
  );
  return JSON.parse(msg.payload);
}

// A simulated remote system with its own commit. Its durable inbox deduplicates retries.
export async function receive(msg: Envelope) {
  const data = verify("CALLBACK", msg);
  await tx(async (db) => {
    const r = await locked(db, data.revisionId);
    check(
      r?.event_id === data.eventId &&
        (r.outcome !== "APPROVED" || r.intact) &&
        !r.revoked_at &&
        r.source_system === "DEMO" &&
        (
          await db.query(
            "SELECT FROM users WHERE id='DEMO' AND active FOR SHARE",
          )
        ).rowCount &&
        (
          await db.query(
            "SELECT FROM callbacks WHERE event_id=$1 AND payload=$2",
            [data.eventId, msg.payload],
          )
        ).rowCount,
      409,
      "Callback tidak cocok",
    );
    await db.query(
      "INSERT INTO demo_source_results(event_id,revision,payload) VALUES($1,$2,$3) ON CONFLICT(event_id) DO NOTHING",
      [data.eventId, data.revisionId, msg.payload],
    );
  });
  return seal(
    "ACK",
    JSON.stringify({
      eventId: data.eventId,
      revisionId: data.revisionId,
      sourceSystemId: "DEMO",
      status: "APPLIED",
    }),
  );
}
async function record(
  db: DB,
  job: string,
  state: string,
  attempt: number,
  detail: string,
) {
  await db.query(
    `INSERT INTO delivery_attempts(job,state,attempt,detail,next_at)
 VALUES($1,$2,$3,$4,CASE WHEN $2='RETRY' THEN clock_timestamp()+make_interval(secs=>30*power(2,$3::int-1)) END)`,
    [job, state, attempt, detail],
  );
  return state;
}
export async function acknowledge(revision: string, ack: Envelope) {
  const body = verify("ACK", ack);
  return tx(async (db) => {
    const r = await locked(db, revision);
    check(
      r?.event_id &&
        r.channel === "SOURCE" &&
        r.source_system === body.sourceSystemId &&
        body.status === "APPLIED" &&
        body.eventId === r.event_id &&
        (r.outcome !== "APPROVED" || r.intact) &&
        body.revisionId === revision &&
        !r.revoked_at,
      409,
      "ACK tidak cocok",
    );
    if (r.completed_at) return "DELIVERED";
    check(
      (
        await db.query(
          "SELECT FROM demo_source_results WHERE event_id=$1 AND revision=$2",
          [r.event_id, revision],
        )
      ).rowCount,
      409,
      "Belum diterima",
    );
    await db.query(
      "INSERT INTO callback_acks(event_id,revision,payload,signature) VALUES($1,$2,$3,$4)",
      [
        r.event_id,
        revision,
        JSON.stringify([ack.time, ack.payload]),
        ack.signature,
      ],
    );
    await publish(db, r);
    const job = (
      await db.query(
        "SELECT * FROM delivery_status WHERE revision=$1 AND kind='CALLBACK'",
        [revision],
      )
    ).rows[0];
    return record(db, job.id, "DELIVERED", job.attempt + 1, "ACK");
  });
}
type Fault = "OFFLINE" | "LOST_ACK" | "BAD_ACK" | "PROVIDER_DOWN";
function fail(db: DB, id: string, attempt: number, detail: string) {
  return record(db, id, attempt >= 3 ? "RECONCILE" : "RETRY", attempt, detail);
}
async function dispatch(id: string, fault?: Fault, clock?: Date) {
  const job = await tx(async (db) => {
    const found = (
      await db.query("SELECT revision FROM delivery_jobs WHERE id=$1", [id])
    ).rows[0];
    if (!found) return "SKIP";
    const r = await locked(db, found.revision);
    const j = (
      await db.query("SELECT * FROM delivery_status WHERE id=$1", [id])
    ).rows[0];
    if (
      !["RETRY", "PENDING", "REPLAY"].includes(j.state) ||
      (j.next_at && j.next_at > (clock ?? new Date()))
    )
      return "SKIP";
    if (j.kind === "WHATSAPP" && whatsappPaused()) return "PAUSED";
    if (r.revoked_at || (r.outcome === "APPROVED" && !r.intact))
      return record(db, id, "SUPPRESSED", j.attempt + 1, "Bukti tidak aktif");
    if (j.kind === "WHATSAPP") {
      check(r.completed_at);
      if (
        !(await assigned(db, r)) ||
        ![r.pic, r.manager].includes(j.recipient) ||
        !(await optedIn(db, j.recipient))
      )
        return record(
          db,
          id,
          "SUPPRESSED",
          j.attempt + 1,
          "Izin atau penugasan berubah",
        );
      if (fault === "PROVIDER_DOWN")
        return fail(db, id, j.attempt + 1, "Penyedia simulasi tidak tersedia");
      const routes =
        j.owner === "BOTH"
          ? ["DAT", "SOURCE"]
          : j.owner === "SOURCE_ONLY"
            ? ["SOURCE"]
            : ["DAT"];
      if (routes.includes("SOURCE")) {
        check(
          r.channel === "SOURCE" &&
            (
              await db.query("SELECT FROM callback_acks WHERE revision=$1", [
                j.revision,
              ])
            ).rowCount,
        );
        if (fault === "OFFLINE")
          return fail(db, id, j.attempt + 1, "Aplikasi asal offline");
      }
      for (const sender of routes) {
        await db.query(
          "INSERT INTO demo_messages(job,body) VALUES($1,$2) ON CONFLICT DO NOTHING",
          [id, "Pembaruan DAT tersedia. Masuk ke " + config().origin + "/"],
        );
        await db.query(
          "INSERT INTO demo_message_routes(job,sender) VALUES($1,$2) ON CONFLICT DO NOTHING",
          [id, sender],
        );
      }
      return record(db, id, "DELIVERED", j.attempt + 1, j.owner);
    }
    const event = (
      await db.query(
        "SELECT payload,signature FROM callbacks WHERE revision=$1",
        [j.revision],
      )
    ).rows[0];
    if (!matches("CALLBACK", event.payload, event.signature))
      return record(
        db,
        id,
        "RECONCILE",
        j.attempt + 1,
        "Integritas callback gagal",
      );
    return { ...j, payload: event.payload };
  });
  if (typeof job === "string") return job;
  try {
    if (fault === "OFFLINE") throw Error();
    const ack = await receive(seal("CALLBACK", job.payload));
    if (fault === "LOST_ACK") throw Error();
    if (fault === "BAD_ACK") ack.signature = "";
    return await acknowledge(job.revision, ack);
  } catch {
    return tx(async (db) => {
      const r = await locked(db, job.revision);
      if (r.completed_at) return "DELIVERED";
      return fail(
        db,
        id,
        job.attempt + 1,
        "ACK belum sah atau publikasi tertunda",
      );
    });
  }
}

// A session lock covers both transactions without keeping a DAT transaction open over delivery.
// Dedicated single-worker connection avoids starving the application pool.

const workers = new pg.Pool({
  connectionString: config().url,
  max: 2,
  allowExitOnIdle: true,
});
export async function deliver(id: string, fault?: Fault, clock?: Date) {
  const worker = await workers.connect();
  try {
    if (
      !(
        await worker.query(
          "SELECT pg_try_advisory_lock(hashtextextended($1,7)) ok",
          [id],
        )
      ).rows[0].ok
    )
      return "SKIP";
    try {
      return await dispatch(id, fault, clock);
    } finally {
      await worker.query("SELECT pg_advisory_unlock(hashtextextended($1,7))", [
        id,
      ]);
    }
  } finally {
    worker.release();
  }
}
export async function runOnce(fault?: Fault) {
  const summary: Record<string, number> = {};
  const run = async (task: () => Promise<string>) => {
    try {
      const status = await task();
      summary[status] = (summary[status] ?? 0) + 1;
    } catch {
      summary.ERROR = (summary.ERROR ?? 0) + 1;
    }
  };
  const due = await pool()
    .query(`SELECT s.revision FROM release_status s LEFT JOIN approval_revocations v USING(revision)
 WHERE s.released_at IS NULL AND v.revision IS NULL AND ((s.reminded_at IS NULL AND s.reminder_at<=now()) OR (NOT s.held AND s.due_at<=now())) ORDER BY s.due_at`);
  for (const row of due.rows) await run(() => tick(row.revision));
  for (const kind of ["CALLBACK", "WHATSAPP"]) {
    if (kind === "WHATSAPP" && whatsappPaused()) continue;
    const jobs = await pool().query(
      "SELECT id FROM delivery_status WHERE kind=$1 AND state IN ('PENDING','RETRY','REPLAY') AND (next_at IS NULL OR next_at<=now())",
      [kind],
    );
    for (const j of jobs.rows) await run(() => deliver(j.id, fault));
  }
  return summary;
}
