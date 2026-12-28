import { randomUUID } from "node:crypto";
import type { DB } from "../lib/db.ts";
import { allSamples } from "../lib/fixtures.ts";
import {
  saveDraft,
  submitDraft,
  submitSource,
  type Actor,
} from "../lib/intake.ts";
import { source } from "../scripts/source.mjs";

// These outcomes are instructions for testers only. No decision or verification is seeded.
export const cases = ["SOURCE", "MANUAL"].flatMap((channel, i) =>
  ["ELECTRONIC", "PAPER"].flatMap((method, j) =>
    ["APPROVED", "REJECTED", "REVISION_REQUIRED"].map((expected, k) => {
      const code = "UAT-" + String(1 + i * 6 + j * 3 + k).padStart(2, "0");
      return {
        code,
        channel,
        method,
        expected,
        key: "pilot-v1-" + code,
        uploader:
          i === 0 ? "DEMO" : (j + k) % 2 === 0 ? "PIC-A" : "SECRETARY-A",
      };
    }),
  ),
);
type Plan = (typeof cases)[number];
type Observed = {
  channel: string;
  uploader: string;
  key: string;
  method: string | null;
  outcome: string | null;
  received: boolean;
  verified: boolean;
  forwarded: boolean;
  revoked: boolean;
  released: boolean;
  published: boolean;
  acknowledged: boolean;
  correction: boolean;
  held: boolean;
};
export function classify(plan: Plan, row?: Observed) {
  if (!row) return "MISSING";
  if (
    row.key !== plan.key ||
    row.channel !== plan.channel ||
    row.uploader !== plan.uploader
  )
    return "CONFLICT";
  if (row.revoked) return "REVOKED";
  if (row.correction) return "CORRECTION";
  if (!row.outcome)
    return row.forwarded
      ? "FORWARDED"
      : row.verified
        ? "VERIFIED"
        : row.received
          ? "RECEIVED"
          : "SUBMITTED";
  if (row.method !== plan.method || row.outcome !== plan.expected)
    return "MISMATCH";
  if (!row.released) return row.held ? "HOLD" : "WAIT_RELEASE";
  if (plan.channel === "SOURCE" && !row.acknowledged)
    return row.published ? "CONFLICT" : "WAIT_ACK";
  return row.published ? "MATCH" : "CONFLICT";
}
export async function progress(db: DB) {
  const rows = (
    await db.query<Observed & { number: string }>(
      `
 SELECT p.number,p.channel,t.actor uploader,t.key,d.method,d.outcome,
 EXISTS(SELECT FROM review_events WHERE revision=r.id AND event='RECEIVED') received,
 EXISTS(SELECT FROM audit WHERE revision=r.id AND event='VERIFIED' AND book_hash IS NOT NULL) verified,
 EXISTS(SELECT FROM review_cases WHERE revision=r.id) forwarded,
 EXISTS(SELECT FROM correction_requests WHERE revision=r.id) correction,
 EXISTS(SELECT FROM approval_revocations WHERE revision=r.id) revoked,
 EXISTS(SELECT FROM callback_acks WHERE revision=r.id) acknowledged,
 s.released_at IS NOT NULL released,s.completed_at IS NOT NULL published,coalesce(s.held,false) held
 FROM proposals p JOIN LATERAL (SELECT id FROM revisions WHERE proposal=p.id AND revision_no=0 ORDER BY snapshot_no DESC LIMIT 1) r ON true
 JOIN revisions initial ON initial.proposal=p.id AND initial.revision_no=0 AND initial.snapshot_no=0
 LEFT JOIN receipts t ON t.revision=initial.id LEFT JOIN director_decisions d ON d.revision=r.id
 LEFT JOIN release_status s ON s.revision=r.id
 WHERE p.dept='A' AND p.number=ANY($1::text[])`,
      [cases.map((c) => c.code)],
    )
  ).rows;
  return cases.map((plan) => {
    const matches = rows.filter((r) => r.number === plan.code);
    return {
      ...plan,
      state: matches.length > 1 ? "CONFLICT" : classify(plan, matches[0]),
    };
  });
}

export async function seedCases(db: DB) {
  await db.query("SELECT pg_advisory_xact_lock(20261230)");
  const before = await progress(db);
  if (before.some((c) => c.state === "CONFLICT"))
    throw Error("UAT number conflict");
  const files = await allSamples();
  let created = 0;
  for (const plan of before) {
    if (plan.state !== "MISSING") continue;
    const user = (
      await db.query<Actor>(
        "SELECT u.id,u.name,u.role,u.dept,d.name AS department FROM users u JOIN departments d ON d.id=u.dept WHERE u.id=$1 AND u.active AND u.dept='A' FOR SHARE OF u",
        [plan.uploader],
      )
    ).rows[0];
    if (!user) throw Error("Missing pilot actor");
    const title = plan.code + " · Program etalase toko";
    if (plan.channel === "SOURCE") {
      await submitSource(db, user, plan.key, {
        ...source,
        sourceRecordId: plan.code,
        rootSourceRecordId: plan.code,
        proposalNumber: plan.code,
        title,
        sentAt: new Date().toISOString(),
      });
    } else {
      const id = randomUUID();
      const draft = await saveDraft(
        db,
        user,
        {
          id,
          version: 0,
          number: plan.code,
          title,
          category: "Pemasaran",
          pic: "PIC-A",
          manager: "MANAGER-A",
          evidence: plan.code + "-E1 / " + plan.code + "-E2",
        },
        [files[3], files[1], files[2]],
      );
      await submitDraft(db, user, plan.key, { id, version: draft.version });
    }
    created++;
  }
  const after = await progress(db);
  if (after.some((c) => ["MISSING", "CONFLICT"].includes(c.state)))
    throw Error("Pilot fixture mismatch");
  return { created, retained: cases.length - created };
}
