import { isDeepStrictEqual } from "node:util";
import type pg from "pg";
import { matches } from "./signatures.ts";

// All queries run in the caller's snapshot. Report counts only, never payloads or identifiers.
export async function auditWorkflow(db: pg.ClientBase) {
  const counts = (
    await db.query(`
 SELECT
 (SELECT count(*)::int FROM proposals) proposals,
 (SELECT count(*)::int FROM revisions) snapshots,
 (SELECT count(*)::int FROM director_decisions) decisions,
 (SELECT count(*)::int FROM releases) releases,
 (SELECT count(*)::int FROM publications) publications,
 (SELECT count(*)::int FROM callback_acks) acknowledgments,
 (SELECT count(*)::int FROM callbacks c WHERE NOT EXISTS
     (SELECT FROM callback_acks a WHERE a.event_id=c.event_id)) unacknowledged,
 (SELECT count(*)::int FROM delivery_status WHERE state NOT IN ('DELIVERED','SUPPRESSED')) pending,
 (SELECT count(*)::int FROM approval_revocations) revocations,
 (SELECT count(*)::int FROM integration_incidents i WHERE NOT EXISTS
     (SELECT FROM reconciliation r WHERE r.incident=i.id)) incidents
 `)
  ).rows[0];
  const failures: Record<string, number> = {};
  const checks: Record<string, string> = {
    evidence: `SELECT FROM files WHERE hash<>encode(sha256(bytes),'hex')
   UNION ALL SELECT FROM book_inputs i WHERE file_ids IS DISTINCT FROM ARRAY(SELECT id FROM files WHERE revision=i.revision ORDER BY ordinal)
   UNION ALL SELECT FROM drafts d WHERE NOT submitted AND fingerprint IS DISTINCT FROM draft_fingerprint(d.id)
   UNION ALL SELECT FROM books WHERE hash<>encode(sha256(pdf),'hex')
   UNION ALL SELECT FROM approval_artifacts WHERE hash<>encode(sha256(pdf),'hex')
   UNION ALL SELECT FROM director_decisions WHERE scan IS NOT NULL AND scan_hash IS DISTINCT FROM encode(sha256(scan),'hex')`,
    intake: `SELECT FROM revisions r JOIN proposals p ON p.id=r.proposal
   LEFT JOIN receipts t ON t.revision=r.id LEFT JOIN book_inputs i ON i.revision=r.id
   LEFT JOIN audit a ON a.revision=r.id AND a.event='SUBMITTED'
   LEFT JOIN revision_policies rp ON rp.revision=r.id
   WHERE i.revision IS NULL OR rp.revision IS NULL OR a.actor IS DISTINCT FROM t.actor
    OR t.operation IS DISTINCT FROM p.channel OR (p.channel='MANUAL')<>(r.draft_id IS NOT NULL)`,
    revision: `SELECT FROM revisions r JOIN revisions root ON r.proposal=root.proposal
    AND r.revision_no=root.revision_no AND root.snapshot_no=0
   WHERE r.draft_id IS NOT NULL AND r.revision_no>0 AND
   (coalesce(trim(r.evidence->>'revisionNote'),'')='' OR
    (r.evidence->>'revisionNote') IS DISTINCT FROM (root.evidence->>'revisionNote') OR
    EXISTS (SELECT FROM revisions older WHERE older.proposal=r.proposal AND older.revision_no<r.revision_no
     AND lower(trim(older.evidence->>'reference'))=lower(trim(r.evidence->>'reference'))))`,
    forwarding: `SELECT FROM review_cases c WHERE
   NOT EXISTS (SELECT FROM audit a WHERE a.revision=c.revision AND a.event='VERIFIED' AND a.book_hash=c.book_hash)
   OR NOT EXISTS (SELECT FROM review_events e WHERE e.revision=c.revision AND e.event='RECEIVED')
   OR EXISTS (SELECT FROM correction_requests q WHERE q.revision=c.revision)`,
    decision: `SELECT FROM director_decisions d JOIN review_cases c USING(revision)
   LEFT JOIN secretary_alerts a USING(revision) LEFT JOIN release_plans p USING(revision)
   LEFT JOIN stamp_jobs j USING(revision)
   WHERE a.secretary IS DISTINCT FROM c.secretary OR p.revision IS NULL
   OR (d.outcome='APPROVED')<>(j.revision IS NOT NULL)
   OR (d.outcome<>'APPROVED' AND (p.due_at IS NOT NULL OR p.reminder_at IS NOT NULL))
   OR NOT EXISTS (SELECT FROM review_events e WHERE e.revision=d.revision AND e.event='DECIDED'
      AND e.actor=d.actor AND e.role=CASE WHEN d.method='PAPER' THEN 'RECORDER' ELSE 'DIRECTOR' END
      AND e.payload->>'outcome'=d.outcome AND e.payload->>'bookHash'=d.book_hash)
   OR (d.method='PAPER' AND NOT EXISTS (SELECT FROM review_events e WHERE e.revision=d.revision AND e.event='PRINTED'))`,
    release: `SELECT FROM releases l JOIN director_decisions d USING(revision)
   JOIN release_status s USING(revision) LEFT JOIN approval_artifacts a USING(revision)
   LEFT JOIN approval_revocations v USING(revision)
   WHERE l.released_at<d.decided_at OR v.revoked_at<=l.released_at
   OR (d.outcome='APPROVED' AND (a.revision IS NULL OR a.created_at>l.released_at))
   OR (d.outcome<>'APPROVED' AND (l.automated OR trim(l.reason)=''))
   OR (l.automated AND (s.due_at IS NULL OR (SELECT action FROM release_events e
      WHERE e.revision=l.revision AND e.action IN ('HOLD','RESUME') ORDER BY e.id DESC LIMIT 1)='HOLD'))
   OR (SELECT count(*) FROM release_events e WHERE e.revision=l.revision AND e.actor=l.actor AND
      e.action=CASE WHEN l.automated THEN 'AUTO_RELEASE' ELSE 'RELEASE' END)<>1`,
    publication: `SELECT FROM releases l JOIN revisions r ON l.revision=r.id JOIN proposals p ON r.proposal=p.id
   LEFT JOIN callbacks c ON c.revision=l.revision LEFT JOIN callback_acks a ON a.revision=l.revision
   LEFT JOIN publications u ON u.revision=l.revision LEFT JOIN delivery_status j ON j.revision=l.revision AND j.kind='CALLBACK'
   WHERE (p.channel='SOURCE')<>(c.revision IS NOT NULL)
   OR (p.channel='SOURCE')<>(j.revision IS NOT NULL)
   OR (p.channel='SOURCE' AND (a.revision IS NOT NULL)<>(j.state='DELIVERED'))
   OR (p.channel='MANUAL' OR a.revision IS NOT NULL)<>(u.revision IS NOT NULL)
   OR u.pic<>p.pic OR u.manager<>p.manager OR u.completed_at<l.released_at OR u.completed_at<a.received_at`,
    notification: `SELECT FROM delivery_status j LEFT JOIN publications p USING(revision)
   LEFT JOIN demo_messages m ON m.job=j.id
   WHERE j.kind='WHATSAPP' AND (p.revision IS NULL OR j.recipient NOT IN (p.pic,p.manager)
    OR (j.state='DELIVERED')<>(m.job IS NOT NULL) OR m.sent_at<p.completed_at)`,
  };
  for (const [name, sql] of Object.entries(checks)) {
    const { rows } = await db.query(
      "SELECT count(*)::int n FROM (" + sql + ") anomalies",
    );
    if (rows[0].n) failures[name] = rows[0].n;
  }
  // Check the archived signed envelopes without applying the transport freshness window.
  const { rows } =
    await db.query(`SELECT c.*,d.outcome,d.method,d.id decision_id,r.proposal,r.source_system,r.source_record,r.root_record,r.revision_no,
    a.payload ack,a.signature ack_signature, s.payload applied, s.revision applied_revision, f.hash
   FROM callbacks c JOIN director_decisions d USING(revision) JOIN revisions r ON r.id=c.revision
   LEFT JOIN callback_acks a ON a.event_id=c.event_id
   LEFT JOIN demo_source_results s ON s.event_id=c.event_id LEFT JOIN approval_artifacts f ON f.revision=c.revision`);
  for (const row of rows) {
    let ok = false;
    try {
      const sameEvent = (msg: Record<string, unknown>) =>
        msg.eventId === row.event_id &&
        msg.revisionId === row.revision &&
        msg.sourceSystemId === row.source_system;
      const msg = JSON.parse(row.payload);
      ok =
        matches("CALLBACK", row.payload, row.signature) &&
        sameEvent(msg) &&
        msg.decision === row.outcome &&
        msg.method === row.method &&
        msg.datProposalId === row.proposal &&
        msg.sourceRecordId === row.source_record &&
        msg.rootSourceRecordId === row.root_record &&
        msg.revisionNo === row.revision_no &&
        (row.outcome !== "APPROVED" ||
          (msg.approvalId === row.decision_id && msg.sha256 === row.hash)) &&
        (row.applied_revision === null ||
          (row.applied_revision === row.revision &&
            isDeepStrictEqual(msg, row.applied)));
      if (row.ack !== null) {
        const [time, payload] = JSON.parse(row.ack);
        const ack = JSON.parse(payload);
        ok =
          ok &&
          Number.isSafeInteger(time) &&
          matches("ACK", row.ack, row.ack_signature) &&
          sameEvent(ack) &&
          ack.status === "APPLIED";
      }
    } catch {
      ok = false;
    }
    if (!ok) failures.envelope = (failures.envelope ?? 0) + 1;
  }
  return {
    mode: process.env.DAT_TARGET === "standalone" ? "standalone" : "synthetic",
    counts,
    failures,
    consistent: Object.keys(failures).length === 0,
    productionAuthorized: false,
  };
}
