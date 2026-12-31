import { recordTemplate, templateId } from "./template-use.ts";
import { z } from "zod";
import { type DB, config, digest, tx } from "./db.ts";
import { type Actor, check, current } from "./intake.ts";
import { sign } from "./signatures.ts";
import { type Policy } from "./policy.ts";

const base = {
  revision: z.uuid(),
  commandId: z.uuid(),
  confirmed: z.literal(true),
};
const reason = z.string().trim().min(1).max(500);
export const releaseSchema = z.discriminatedUnion("action", [
  z.strictObject({
    ...base,
    action: z.enum(["HOLD", "RESUME"]),
    reason,
    holdVersion: z.string().regex(/^\d+$/),
  }),
  z.strictObject({
    ...base,
    action: z.literal("RELEASE"),
    template: templateId,
    reason: z.string().trim().max(500),
    decisionId: z.uuid(),
  }),
  z.strictObject({
    ...base,
    action: z.literal("REPLAY"),
    job: z.uuid(),
    reason,
  }),
]);

// Publication, callback acceptance, revocation, Hold and the scheduler serialize on the parent.
export async function locked(db: DB, revision: string) {
  const proposal = (
    await db.query(
      "SELECT p.id FROM proposals p JOIN revisions r ON r.proposal=p.id WHERE r.id=$1 FOR UPDATE OF p",
      [revision],
    )
  ).rows[0];
  check(proposal, 404, "Proposal tidak ditemukan");
  return (
    await db.query(
      `SELECT s.*,d.outcome,d.id decision_id,d.decided_at,d.method,d.book_hash,
 p.id proposal,p.dept,p.channel,p.pic,p.manager,r.source_system,r.source_record,r.root_record,r.revision_no,
 v.revoked_at,a.token,a.hash final_hash,(a.hash=encode(sha256(a.pdf),'hex') AND d.book_hash=encode(sha256(b.pdf),'hex')) intact,
 NOT EXISTS(SELECT FROM revisions WHERE predecessor=r.id) active
 FROM release_status s JOIN director_decisions d USING(revision)
 JOIN revisions r ON r.id=s.revision JOIN proposals p ON p.id=r.proposal JOIN books b ON b.revision=s.revision
 LEFT JOIN approval_artifacts a ON a.revision=s.revision LEFT JOIN approval_revocations v ON v.revision=s.revision
 WHERE s.revision=$1`,
      [revision],
    )
  ).rows[0];
}
type Row = {
  revision: string;
  proposal: string;
  dept: string;
  channel: string;
  pic: string;
  manager: string;
  active: boolean;
  revoked_at: Date | null;
  intact: boolean | null;
  token: string | null;
  final_hash: string | null;
  source_system: string | null;
  source_record: string | null;
  root_record: string | null;
  revision_no: number;
  decision_id: string;
  decided_at: Date;
  method: string;
  outcome: string;
  held: boolean;
  hold_version: string;
  released_at: Date | null;
  completed_at: Date | null;
  settings: Policy;
  version: number;
  reminded_at: Date | null;
  reminder_at: Date | null;
  due_at: Date | null;
  event_id: string;
};

export async function assigned(
  db: DB,
  r: Pick<Row, "pic" | "manager" | "dept">,
) {
  return !!(
    await db.query(
      `SELECT FROM users p JOIN users m ON m.id=p.manager WHERE p.id=$1 AND m.id=$2 AND p.dept=$3 AND m.dept=$3
 AND p.active AND m.active AND p.role='PIC' AND m.role='MANAGER' FOR SHARE OF p,m`,
      [r.pic, r.manager, r.dept],
    )
  ).rowCount;
}
export async function optedIn(db: DB, recipient: string) {
  return (
    (
      await db.query(
        "SELECT enabled FROM messaging_consent WHERE recipient=$1 ORDER BY id DESC LIMIT 1",
        [recipient],
      )
    ).rows[0]?.enabled === true
  );
}
export async function publish(db: DB, r: Row) {
  check(
    await assigned(db, r),
    409,
    "Periksa kembali penugasan PIC dan Manajer.",
  );
  await db.query(
    "INSERT INTO publications(revision,pic,manager) VALUES($1,$2,$3)",
    [r.revision, r.pic, r.manager],
  );
  const mode = r.channel === "MANUAL" ? r.settings.manual : r.settings.source;
  if (mode === "DISABLED") return;
  for (const role of r.settings.notify) {
    const who = role === "PIC" ? r.pic : r.manager;
    // BOTH shares one logical provider id across the two synthetic senders.
    if (await optedIn(db, who))
      await db.query(
        "INSERT INTO delivery_jobs(revision,kind,recipient,owner) VALUES($1,'WHATSAPP',$2,$3)",
        [r.revision, who, mode],
      );
  }
}

async function release(
  db: DB,
  r: Row,
  actor: string,
  reason: string,
  automatic: boolean,
) {
  check(
    r.active && !r.released_at && !r.revoked_at,
    409,
    "Rilis sudah diproses atau tidak berlaku.",
  );
  if (r.outcome === "APPROVED")
    check(r.intact, 409, "Stempel atau hash belum valid.");
  else
    check(!automatic && reason.trim(), 422, "Alasan Sekretaris wajib diisi.");
  const { event_id, released_at } = (
    await db.query(
      "INSERT INTO releases(revision,actor,reason,automated) VALUES($1,$2,$3,$4) RETURNING *",
      [r.revision, actor, reason, automatic],
    )
  ).rows[0];
  if (r.channel === "MANUAL") await publish(db, r);
  else {
    const payload = JSON.stringify({
      eventId: event_id,
      datProposalId: r.proposal,
      revisionId: r.revision,
      revisionNo: r.revision_no,
      sourceSystemId: r.source_system,
      sourceRecordId: r.source_record,
      rootSourceRecordId: r.root_record,
      decision: r.outcome,
      method: r.method,
      decidedAt: r.decided_at,
      releasedAt: released_at,
      reason,
      ...(r.outcome === "APPROVED"
        ? {
            approvalId: r.decision_id,
            sha256: r.final_hash,
            verify: config().origin + "/?verify=" + r.token,
          }
        : {}),
    });
    await db.query("INSERT INTO callbacks VALUES($1,$2,$3,$4)", [
      r.revision,
      event_id,
      payload,
      sign("CALLBACK", payload),
    ]);
    await db.query(
      "INSERT INTO delivery_jobs(revision,kind,recipient,owner) VALUES($1,'CALLBACK',$2,'DAT')",
      [r.revision, r.source_system],
    );
  }
}

export async function releaseCommand(
  db: DB,
  user: Actor,
  id: string,
  raw: unknown,
) {
  check(user.role === "SECRETARY");
  const cmd = releaseSchema.parse(raw);
  const { revision, action, commandId, reason } = cmd;
  const fingerprint = digest(JSON.stringify([id, cmd]));
  check(
    (
      await db.query(
        "SELECT FROM proposals WHERE id=$1 AND dept=$2 FOR UPDATE",
        [z.uuid().parse(id), user.dept],
      )
    ).rowCount,
    404,
    "Proposal tidak ditemukan",
  );
  const prior = (
    await db.query("SELECT * FROM release_events WHERE command_id=$1", [
      commandId,
    ])
  ).rows[0];
  if (prior) {
    check(
      prior.actor === user.id && prior.fingerprint === fingerprint,
      409,
      "Perintah sudah digunakan.",
    );
    return { ok: true, replay: true };
  }
  // A failed notification can be replayed even after the recipient resubmits.
  if (action !== "REPLAY") await current(db, user, id, revision);
  check(
    (
      await db.query("SELECT FROM revisions WHERE proposal=$1 AND id=$2", [
        id,
        revision,
      ])
    ).rowCount,
    404,
    "Versi tidak ditemukan",
  );
  const r: Row = await locked(db, revision);
  check(
    r && !r.revoked_at,
    409,
    "Keputusan tidak tersedia atau telah dicabut.",
  );
  if (action === "REPLAY") {
    check(
      (
        await db.query(
          "SELECT FROM delivery_status WHERE id=$1 AND revision=$2 AND state IN ('RECONCILE','RETRY')",
          [cmd.job, revision],
        )
      ).rowCount,
      409,
      "Pengiriman tidak dapat diulang.",
    );
    await db.query(
      "INSERT INTO delivery_attempts(job,state,attempt,detail) VALUES($1,'REPLAY',0,$2)",
      [cmd.job, reason],
    );
  } else if (action === "RELEASE") {
    check(r.decision_id === cmd.decisionId, 409, "Keputusan berubah");
    await recordTemplate(
      db,
      user,
      revision,
      "RELEASE_" + r.outcome,
      cmd.template,
      reason,
    );
    await release(db, r, user.id, reason, false);
  } else {
    check(
      !r.released_at &&
        r.outcome === "APPROVED" &&
        r.held === (action === "RESUME") &&
        cmd.holdVersion === r.hold_version,
      409,
      "Status Hold berubah atau tidak berlaku",
    );
  }
  await db.query(
    "INSERT INTO release_events(revision,actor,role,action,reason,command_id,fingerprint) VALUES($1,$2,$3,$4,$5,$6,$7)",
    [revision, user.id, user.role, action, reason, commandId, fingerprint],
  );
  return { ok: true, replay: false };
}

// Only internal tests can inject a clock. HTTP clients cannot advance time.
export async function tick(revision: string, clock?: Date) {
  return tx(async (db) => {
    const r: Row = await locked(db, revision);
    if (
      !r ||
      !r.active ||
      r.released_at ||
      r.revoked_at ||
      r.outcome !== "APPROVED" ||
      !r.due_at ||
      !r.settings.automatic ||
      r.settings.mode === "MANUAL"
    )
      return "SKIP";
    const now =
      clock ?? (await db.query("SELECT clock_timestamp() t")).rows[0].t;
    const log = (action: string) =>
      db.query(
        "INSERT INTO release_events(revision,actor,role,action) VALUES($1,'scheduler','SYSTEM',$2)",
        [revision, action],
      );
    if (r.reminder_at && !r.reminded_at && r.reminder_at <= now) {
      await log("REMINDER");
    }
    if (r.held || r.due_at > now) return "WAIT";
    if (!r.intact || (r.channel === "MANUAL" && !(await assigned(db, r))))
      return "BLOCKED";
    await release(db, r, "scheduler", "", true);
    await log("AUTO_RELEASE");
    return "RELEASED";
  });
}

export async function resultFile(db: DB, user: Actor, revision: string) {
  check(["PIC", "MANAGER"].includes(user.role));
  const r: Row = await locked(db, z.uuid().parse(revision));
  check(
    r &&
      r.dept === user.dept &&
      r.completed_at &&
      r.intact &&
      !r.revoked_at &&
      (user.role === "PIC" ? user.id === r.pic : user.id === r.manager) &&
      (await assigned(db, r)),
    404,
    "Bukti tidak tersedia.",
  );
  return {
    filename: "DAT-" + revision + ".pdf",
    bytes: (
      await db.query("SELECT pdf FROM approval_artifacts WHERE revision=$1", [
        revision,
      ])
    ).rows[0].pdf,
  };
}
