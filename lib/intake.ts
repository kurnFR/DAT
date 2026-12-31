import { recordTemplate, templateId } from "./template-use.ts";
import { z } from "zod";
import { standalone, type DB, digest } from "./db.ts";
import { type Upload, inspect, documentPages } from "./fixtures.ts";
import { registeredFiles } from "./source-fixture.ts";
import { scan } from "./scanner.ts";
export type Actor = {
  id: string;
  name: string;
  role:
    | "PIC"
    | "ADMIN"
    | "SECRETARY"
    | "MANAGER"
    | "SOURCE"
    | "DIRECTOR"
    | "RECORDER"
    | "LEAD"
    | "AUDITOR"
    | "CONTROL";
  dept: string;
  department: string;
};
export class Problem extends Error {
  status: number;
  constructor(code: number, msg: string) {
    super(msg);
    this.status = code;
  }
}
export function check(
  condition: unknown,
  code = 403,
  msg = "Akses ditolak",
): asserts condition {
  if (!condition) throw new Problem(code, msg);
}
export const uuid = z.uuid();
const required = z.string().trim().min(1).max(140);
const basic = {
  title: required,
  number: required.max(55),
  category: required.max(60),
  pic: required,
  manager: required,
};
const draftSchema = z.strictObject({
  id: uuid,
  version: z.int().min(0),
  ...basic,
  evidence: z.string().trim().max(500),
  resubmission: z
    .strictObject({
      proposal: uuid,
      revision: uuid,
      next: z.int().positive(),
      note: z.string().trim().max(500),
    })
    .optional(),
  correction: z.strictObject({ proposal: uuid, revision: uuid }).optional(),
});
const sourceSchema = z.strictObject({
  sourceSystemId: z.literal("DEMO"),
  departmentCode: z.literal("A"),
  sourceRecordId: required.max(48),
  rootSourceRecordId: required,
  sourceRevision: z.int().min(0).max(2),
  datProposalId: uuid.optional(),
  previousSourceRecordId: required.max(48).optional(),
  revisionNote: required.optional(),
  proposalNumber: basic.number,
  title: required,
  proposalType: basic.category,
  submitterId: z.literal("PIC-A"),
  managerId: z.literal("MANAGER-A"),
  sentAt: z.iso.datetime(),
  approvalChain: z.tuple([
    z.strictObject({
      sequence: z.literal(1),
      actorId: z.literal("PIC-A"),
      status: z.literal("APPROVED"),
      evidenceRef: required,
    }),
    z.strictObject({
      sequence: z.literal(2),
      actorId: z.literal("MANAGER-A"),
      status: z.literal("APPROVED"),
      evidenceRef: required,
    }),
    z.strictObject({
      sequence: z.literal(3),
      role: z.literal("PRESIDENT_DIRECTOR"),
      status: z.literal("PENDING"),
    }),
  ]),
  documents: z.tuple([
    z.strictObject({
      order: z.literal(1),
      kind: z.literal("MAIN"),
      type: z.literal("text/html"),
      versionRef: required,
      sha256: z.string().regex(/^[0-9a-f]{64}$/),
    }),
    z.strictObject({
      order: z.literal(2),
      kind: z.literal("ATTACHMENT"),
      type: z.literal("image/jpeg"),
      versionRef: required,
      sha256: z.string().regex(/^[0-9a-f]{64}$/),
    }),
  ]),
});
export async function directory(db: DB, user: Actor) {
  return (
    await db.query(
      `SELECT p.id,p.name,m.id AS manager,m.name AS "managerName" FROM users p JOIN users m ON p.manager=m.id AND m.dept=p.dept
 WHERE p.dept=$1 AND p.role='PIC' AND m.role='MANAGER' AND p.active AND m.active AND ($2='SECRETARY' OR p.id=$3) ORDER BY p.id`,
      [user.dept, user.role, user.id],
    )
  ).rows;
}
export async function assignment(
  db: DB,
  user: Actor,
  pic: string,
  manager: string,
) {
  check(
    user.role === "SECRETARY" ||
      user.role === "SOURCE" ||
      (user.role === "PIC" && user.id === pic),
  );
  check(
    (
      await db.query(
        `SELECT 1 FROM users p JOIN users m ON p.manager=m.id WHERE p.id=$1 AND m.id=$2 AND p.active AND m.active AND p.dept=$3 AND m.dept=$3 AND p.role='PIC' AND m.role='MANAGER' FOR SHARE`,
        [pic, manager, user.dept],
      )
    ).rowCount,
  );
}
const manifest = `SELECT id,filename,ordinal,mime,hash,scan,octet_length(bytes) AS size,version_ref FROM files`;
export async function drafts(db: DB, user: Actor) {
  return (
    await db.query(
      `SELECT d.id,d.version,d.fields,d.updated_at,coalesce((SELECT json_agg(f ORDER BY f.ordinal) FROM (${manifest} WHERE draft_id=d.id) f),'[]') files
 FROM drafts d WHERE actor=$1 AND dept=$2 AND NOT submitted ORDER BY updated_at DESC`,
      [user.id, user.dept],
    )
  ).rows;
}
async function addFile(
  db: DB,
  owner: "draft_id" | "revision",
  id: string,
  i: number,
  file: Upload,
  scan: string,
) {
  await db.query(
    `INSERT INTO files(${owner},ordinal,filename,mime,bytes,hash,scan,version_ref) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [
      id,
      i + 1,
      file.name,
      file.mime,
      file.data,
      digest(file.data),
      scan,
      file.ref,
    ],
  );
}
export async function saveDraft(
  db: DB,
  user: Actor,
  raw: unknown,
  uploads: Upload[],
) {
  const { id, version, ...fields } = draftSchema.parse(raw);
  await assignment(db, user, fields.pic, fields.manager);
  check(uploads.length <= 5, 400, "Maksimal lima berkas");
  const scans = [];
  let pages = 0;
  for (const file of uploads) {
    check(
      file.data.length > 0 && file.data.length <= 2097152,
      413,
      "Ukuran berkas harus 1 byte sampai 2 MB",
    );
    const scan = await inspect(file);
    check(
      scan !== "INVALID",
      400,
      "Format, nama, atau isi berkas tidak sesuai",
    );
    if (standalone && scan === "CLEAN") {
      pages += await documentPages(file.data, file.mime);
      check(pages <= 100, 413, "Maksimal 100 halaman per buku.");
    }
    scans.push(scan);
  }
  const result =
    version === 0
      ? await db.query(
          `INSERT INTO drafts(id,actor,dept,fields) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING version`,
          [id, user.id, user.dept, fields],
        )
      : await db.query(
          `UPDATE drafts SET fields=$4, version=version+1,updated_at=now() WHERE id=$1 AND actor=$2 AND dept=$3 AND version=$5 AND NOT submitted RETURNING version`,
          [id, user.id, user.dept, fields, version],
        );
  check(result.rowCount, 409, "Draf berubah. Muat ulang draf terbaru.");
  if (uploads.length) {
    await db.query("DELETE FROM files WHERE draft_id=$1", [id]);
    for (const [i, file] of uploads.entries())
      await addFile(db, "draft_id", id, i, file, scans[i]);
  }
  if (uploads.length || version === 0)
    await db.query(
      "UPDATE drafts SET fingerprint=draft_fingerprint(id) WHERE id=$1",
      [id],
    );
  return {
    id,
    version: result.rows[0].version,
    files: (
      await db.query(manifest + " WHERE draft_id=$1 ORDER BY ordinal", [id])
    ).rows,
  };
}
type Snapshot = {
  pic: string;
  manager: string;
  title: string;
  number: string;
  category: string;
  evidence: object;
  record?: string;
  draft?: string;
  files?: Upload[];
  parent?: string;
  predecessor?: string;
  root?: string;
  revisionNo?: number;
  snapshotNo?: number;
};
const ids = `SELECT r.id AS "revisionId", r.proposal AS "datProposalId",r.revision_no AS "revisionNo" FROM revisions r`;
async function submit(
  db: DB,
  user: Actor,
  operation: string,
  key: string,
  body: object,
  prepare: () => Promise<Snapshot>,
) {
  check(
    /^[a-zA-Z0-9:._-]{1,128}$/.test(key),
    400,
    "Idempotency-Key wajib diisi",
  );
  const fingerprint = digest(JSON.stringify(body));
  const scope = [user.id, operation, key];
  await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
    JSON.stringify(scope),
  ]);
  const old = (
    await db.query(
      `SELECT c.fingerprint,c.revision,p.dept FROM receipts c JOIN revisions r ON r.id=c.revision JOIN proposals p ON r.proposal=p.id WHERE c.actor=$1 AND c.operation=$2 AND c.key=$3`,
      scope,
    )
  ).rows[0];
  if (old) {
    check(old.dept === user.dept);
    // G1 signed no manifest hashes. Compare all old fields and both frozen file hashes before acknowledging a migrated retry.
    let legacyMatch = false;
    if (operation === "SOURCE" && old.fingerprint !== fingerprint) {
      const input = sourceSchema.parse(body);
      const legacy = {
        ...input,
        documents: input.documents.map(({ sha256, ...document }) => document),
      };
      if (
        input.sourceRevision === 0 &&
        digest(JSON.stringify(legacy)) === old.fingerprint
      ) {
        const files = (
          await db.query(
            "SELECT hash FROM files WHERE revision=$1 ORDER BY ordinal",
            [old.revision],
          )
        ).rows;
        legacyMatch =
          files.length === input.documents.length &&
          files.every((file, i) => file.hash === input.documents[i].sha256);
      }
    }
    check(
      old.fingerprint === fingerprint || legacyMatch,
      409,
      "Kunci sudah digunakan untuk data berbeda",
    );
    return {
      ...(await db.query(ids + " WHERE r.id=$1", [old.revision])).rows[0],
      replay: true,
      status: "SUBMITTED",
    };
  }
  const s = await prepare();
  await assignment(db, user, s.pic, s.manager);
  const proposal =
    s.parent ??
    (
      await db.query(
        "INSERT INTO proposals(dept,channel,pic,manager,uploader,title,number,category) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id",
        [
          user.dept,
          operation,
          s.pic,
          s.manager,
          user.id,
          s.title,
          s.number,
          s.category,
        ],
      )
    ).rows[0].id;
  const rev = (
    await db.query(
      `INSERT INTO revisions(proposal,evidence,source_system,source_record,root_record,draft_id,revision_no,snapshot_no,predecessor) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
      [
        proposal,
        s.evidence,
        s.record ? user.id : null,
        s.record,
        s.root,
        s.draft,
        s.revisionNo ?? 0,
        s.snapshotNo ?? 0,
        s.predecessor,
      ],
    )
  ).rows[0].id;
  await db.query(
    `INSERT INTO revision_policies(revision,version)
 SELECT $1,CASE WHEN $2::int>0 THEN (SELECT version FROM revision_policies WHERE revision=$3)
 ELSE (SELECT max(version) FROM release_policies) END`,
    [rev, s.snapshotNo ?? 0, s.predecessor],
  );
  if (s.draft) {
    await db.query(
      "UPDATE files SET revision=$1,draft_id=NULL WHERE draft_id=$2",
      [rev, s.draft],
    );
    await db.query("UPDATE drafts SET submitted=true WHERE id=$1", [s.draft]);
  } else
    for (const [i, f] of s.files!.entries())
      await addFile(db, "revision", rev, i, f, "CLEAN");
  await db.query("INSERT INTO receipts VALUES ($1,$2,$3,$4,$5)", [
    ...scope,
    fingerprint,
    rev,
  ]);
  await db.query(
    "INSERT INTO audit(revision,actor,role,event) VALUES ($1,$2,$3,'SUBMITTED')",
    [rev, user.id, user.role],
  );
  return {
    datProposalId: proposal,
    revisionId: rev,
    revisionNo: s.revisionNo ?? 0,
    replay: false,
    status: "SUBMITTED",
  };
}
export function submitDraft(db: DB, user: Actor, key: string, input: unknown) {
  check(["PIC", "SECRETARY"].includes(user.role));
  const body = z
    .strictObject({ id: uuid, version: z.int().positive() })
    .parse(input);
  return submit(db, user, "MANUAL", key, body, async () => {
    const d = (
      await db.query(
        "SELECT * FROM drafts WHERE id=$1 AND actor=$2 AND dept=$3 FOR UPDATE",
        [body.id, user.id, user.dept],
      )
    ).rows[0];
    check(d, 404, "Draf tidak ditemukan");
    check(
      !d.submitted && d.version === body.version,
      409,
      "Draf sudah dikirim atau berubah",
    );
    if (standalone) {
      const { rows: staged } = await db.query(
        "SELECT filename AS name,mime,bytes AS data FROM files WHERE draft_id=$1 FOR UPDATE",
        [body.id],
      );
      for (const file of staged)
        check(
          (await inspect(file)) === "CLEAN",
          422,
          "Pemeriksaan berkas gagal. Periksa pemindai dan dokumen.",
        );
    }
    const files = (
      await db.query(
        "SELECT scan,ordinal,hash=encode(sha256(bytes),'hex') intact FROM files WHERE draft_id=$1 ORDER BY ordinal FOR UPDATE",
        [body.id],
      )
    ).rows;
    check(
      d.fields.evidence &&
        files.length &&
        files.every(
          (f, i) => f.scan === "CLEAN" && f.intact && f.ordinal === i + 1,
        ) &&
        (
          await db.query(
            "SELECT FROM drafts WHERE id=$1 AND fingerprint=draft_fingerprint(id)",
            [body.id],
          )
        ).rowCount,
      422,
      "Lengkapi bukti dan gunakan berkas yang lolos pemeriksaan",
    );
    const next = d.fields.resubmission;
    check(!next || !d.fields.correction, 400, "Pilih koreksi atau revisi");
    const target = next ?? d.fields.correction;
    let revisionNote = next?.note;
    let revisionNo = 0;
    let snapshotNo = 0;
    if (target) {
      const head = await current(db, user, target.proposal, target.revision);
      check(
        head.channel === "MANUAL" &&
          (next ? head.unlocked : head.reason) &&
          head.pic === d.fields.pic &&
          head.manager === d.fields.manager &&
          head.number === d.fields.number &&
          head.title === d.fields.title &&
          head.category === d.fields.category,
        409,
        "Koreksi tidak cocok dengan pengajuan",
      );
      revisionNo = head.revision_no;
      if (next) {
        check(
          next.next === revisionNo + 1,
          409,
          "Nomor revisi tidak berurutan",
        );
        revisionNo++;
      } else {
        snapshotNo = head.snapshot_no + 1;
        // A correction keeps its cycle's original note, including after multiple snapshots.
        if (revisionNo > 0)
          revisionNote = (
            await db.query(
              "SELECT evidence->>'revisionNote' AS note FROM revisions WHERE proposal=$1 AND revision_no=$2 AND snapshot_no=0",
              [target.proposal, revisionNo],
            )
          ).rows[0]?.note;
      }
      // A correction may keep its own approvals but cannot fall back to an older cycle.
      if (revisionNo > 0)
        check(
          revisionNote?.trim() &&
            !(
              await db.query(
                "SELECT FROM revisions WHERE proposal=$1 AND revision_no<$2 AND lower(trim(evidence->>'reference'))=lower(trim($3))",
                [target.proposal, revisionNo, d.fields.evidence],
              )
            ).rowCount,
          422,
          "Lengkapi catatan perubahan dan bukti persetujuan baru",
        );
    }
    return {
      ...d.fields,
      parent: target?.proposal,
      predecessor: target?.revision,
      snapshotNo,
      revisionNo,
      evidence: { reference: d.fields.evidence, revisionNote },
      draft: body.id,
    };
  });
}
export function submitSource(db: DB, user: Actor, key: string, input: unknown) {
  check(user.id === "DEMO" && user.dept === "A" && user.role === "SOURCE");
  const body = sourceSchema.parse(input);
  const n = body.sourceRevision;
  const previous = body.previousSourceRecordId;
  check(
    n === 0
      ? !body.datProposalId && !previous && !body.revisionNote
      : body.datProposalId && previous && body.revisionNote,
    400,
    "Data revisi tidak lengkap",
  );
  check(
    (n === 0) === (body.rootSourceRecordId === body.sourceRecordId),
    409,
    "Identitas awal berbeda",
  );
  const prefix = n ? body.sourceRecordId + "-" : "";
  check(
    body.approvalChain[0].evidenceRef === prefix + "e1" &&
      body.approvalChain[1].evidenceRef === prefix + "e2",
    422,
    "Bukti persetujuan tidak sesuai",
  );
  return submit(db, user, "SOURCE", key, body, async () => {
    let predecessor: string | undefined;
    if (body.datProposalId) {
      const head = await lockHead(db, body.datProposalId, user.dept);
      check(
        head &&
          head.source_system === user.id &&
          head.root_record === body.rootSourceRecordId &&
          head.source_record === previous &&
          head.revision_no + 1 === n &&
          head.unlocked &&
          head.pic === body.submitterId &&
          head.manager === body.managerId &&
          head.number === body.proposalNumber &&
          head.title === body.title &&
          head.category === body.proposalType,
        409,
        "Rantai tidak sesuai atau sumber masih terkunci",
      );
      predecessor = head.id;
    }
    const files = await registeredFiles(n);
    for (const [i, f] of files.entries()) {
      const d = body.documents[i];
      check(
        f.ref === d.versionRef && digest(f.data) === d.sha256,
        422,
        "Referensi hilang atau isi sumber berubah",
      );
      check(await scan(f.data), 422, "Pemindaian sumber gagal");
    }
    return {
      pic: body.submitterId,
      manager: body.managerId,
      title: body.title,
      number: body.proposalNumber,
      category: body.proposalType,
      evidence: body,
      record: body.sourceRecordId,
      root: body.rootSourceRecordId,
      parent: body.datProposalId,
      revisionNo: n,
      predecessor,
      files,
    };
  });
}

// Take the parent lock before reading the latest child in a fresh statement.
async function lockHead(db: DB, id: string, dept: string) {
  if (
    !(
      await db.query(
        "SELECT id FROM proposals WHERE id=$1 AND dept=$2 FOR UPDATE",
        [id, dept],
      )
    ).rowCount
  )
    return;
  return (
    await db.query(
      `SELECT r.*,p.pic,p.manager,p.number,p.title,p.category,p.channel,c.reason,
 EXISTS(SELECT FROM review_cases WHERE revision=r.id) forwarded, EXISTS(SELECT FROM resubmittable WHERE revision=r.id) unlocked
 FROM revisions r JOIN proposals p ON p.id=r.proposal LEFT JOIN correction_requests c ON c.revision=r.id
 WHERE r.proposal=$1 ORDER BY revision_no DESC,snapshot_no DESC LIMIT 1`,
      [id],
    )
  ).rows[0];
}
export async function current(
  db: DB,
  user: Actor,
  id: string,
  revision: string,
) {
  const h = await lockHead(db, uuid.parse(id), user.dept);
  check(
    h &&
      (user.role === "SECRETARY" ||
        (h.forwarded &&
          ["DIRECTOR", "RECORDER", "CONTROL"].includes(user.role)) ||
        (user.role === "PIC" && user.id === h.pic)),
    404,
    "Proposal tidak ditemukan",
  );
  check(h.id === revision, 409, "Revisi sudah berubah");
  return h;
}
export async function recordReceipt(db: DB, user: Actor, revision: string) {
  check(user.role === "SECRETARY");
  await db.query(
    "INSERT INTO review_events(revision,actor,role,event) VALUES($1,$2,'SECRETARY','RECEIVED') ON CONFLICT DO NOTHING",
    [revision, user.id],
  );
}
export async function requestCorrection(
  db: DB,
  user: Actor,
  id: string,
  input: unknown,
) {
  check(user.role === "SECRETARY");
  const { revision, reason, template } = z
    .strictObject({
      revision: uuid,
      template: templateId,
      reason: z.string().trim().min(1).max(500),
    })
    .parse(input);
  const h = await current(db, user, id, revision);
  check(!h.forwarded, 409, "Buku sudah diteruskan");
  check(h.channel === "MANUAL", 409, "Koreksi sumber memerlukan rekonsiliasi");
  await recordReceipt(db, user, revision);
  const inserted = await db.query(
    "INSERT INTO correction_requests(revision,actor,reason) VALUES($1,$2,$3) ON CONFLICT DO NOTHING",
    [revision, user.id, reason],
  );
  if (inserted.rowCount)
    await recordTemplate(db, user, revision, "CORRECTION", template, reason);
  const result = await detail(db, user, id);
  check(
    result.reason === reason && result.requester === user.id,
    409,
    "Koreksi sudah diminta",
  );
  return result;
}

const departmentScope = `p.dept=$1 AND ($2='SECRETARY' OR ($2 IN ('DIRECTOR','RECORDER','CONTROL') AND EXISTS(SELECT FROM review_cases c2 WHERE c2.revision=r.id AND ($2<>'CONTROL' OR EXISTS(SELECT FROM director_decisions o WHERE o.revision=c2.revision AND o.outcome='APPROVED')))) OR ($2='PIC' AND p.pic=$3) OR ($2='MANAGER' AND p.manager=$3 AND EXISTS(SELECT FROM users assigned WHERE assigned.id=p.pic AND assigned.active AND assigned.dept=p.dept AND assigned.manager=$3)))`;
// Only used by read queries. Workflow commands still require their own role and department.
const scoped = standalone
  ? `($2='ADMIN' OR (${departmentScope}))`
  : departmentScope;
const params = (user: Actor) => [user.dept, user.role, user.id];
const reviewer =
  "($2 IN ('SECRETARY','DIRECTOR','RECORDER','CONTROL','ADMIN'))";
const visibleResult = `(rs.completed_at IS NOT NULL
 AND (p.channel='MANUAL' OR EXISTS(SELECT FROM callback_acks ack WHERE ack.revision=rs.revision AND ack.event_id=rs.event_id))
 AND (($2='PIC' AND rs.recipient_pic=$3) OR ($2='MANAGER' AND rs.recipient_manager=$3))
 AND pic.manager=mgr.id AND pic.dept=p.dept AND mgr.dept=p.dept AND pic.active AND mgr.active AND pic.role='PIC' AND mgr.role='MANAGER')`;
export async function inbox(db: DB, user: Actor, id?: string) {
  const result = await db.query(
    `SELECT p.*,receipt.actor uploader,r.id revision,r.revision_no,r.snapshot_no,c.reason,c.actor requester,
 CASE WHEN ${reviewer} THEN rc.revision IS NOT NULL END forwarded,
 CASE WHEN $2='SECRETARY' THEN EXISTS(SELECT FROM review_events ev WHERE ev.revision=r.id AND ev.event='RECEIVED') END received,
 CASE WHEN ${reviewer} OR ${visibleResult} THEN rs.completed_at END completed_at,
 CASE WHEN ${reviewer} THEN rs.released_at END released_at,
 CASE WHEN ${reviewer} THEN rs.held END held,
 CASE WHEN $2='SECRETARY' THEN rs.reminded_at IS NOT NULL AND rs.released_at IS NULL AND rv.revision IS NULL END reminder,
 CASE WHEN $2='SECRETARY' THEN EXISTS(SELECT FROM delivery_status jobs JOIN revisions old ON old.id=jobs.revision WHERE old.proposal=p.id AND jobs.state IN ('RETRY','RECONCILE')) END failed,
 CASE WHEN ${reviewer} OR ${visibleResult} THEN CASE WHEN rv.revision IS NOT NULL THEN 'REVOKED' ELSE dd.outcome END END outcome,
 CASE WHEN $2='SECRETARY' THEN al.secretary=$3 AND rs.released_at IS NULL AND rv.revision IS NULL END alerted,pic.name owner, mgr.name manager_name,u.name sender,
 (c.revision IS NULL AND EXISTS(SELECT FROM audit WHERE revision=r.id AND event='VERIFIED')) verified,
 (SELECT count(*)::int FROM (
   SELECT DISTINCT ON(e.payload->>'id') e.payload q FROM review_events e WHERE e.revision=r.id AND e.event='CLARIFICATION'
   ORDER BY e.payload->>'id',e.id DESC) latest
   WHERE $2 IN ('DIRECTOR','SECRETARY') OR ($2 IN ('PIC','MANAGER') AND q#>>'{route,recipient}'=$3)) clarification_count,
 (SELECT count(*)::int FROM files WHERE revision=r.id) file_count
 FROM proposals p JOIN LATERAL (SELECT * FROM revisions WHERE proposal=p.id ORDER BY revision_no DESC,snapshot_no DESC LIMIT 1) r ON true
 LEFT JOIN review_cases rc ON rc.revision=r.id LEFT JOIN director_decisions dd ON dd.revision=r.id
 LEFT JOIN release_status rs ON rs.revision=r.id LEFT JOIN approval_revocations rv ON rv.revision=r.id LEFT JOIN secretary_alerts al ON al.revision=r.id
 LEFT JOIN correction_requests c ON c.revision=r.id JOIN users pic ON pic.id=p.pic JOIN users mgr ON mgr.id=p.manager JOIN receipts receipt ON receipt.revision=r.id JOIN users u ON u.id=receipt.actor
 WHERE ${scoped} AND ($4::uuid IS NULL OR p.id=$4) ORDER BY p.seq DESC`,
    [...params(user), id],
  );
  return result.rows;
}
export async function detail(db: DB, user: Actor, id: string) {
  const p = (await inbox(db, user, uuid.parse(id)))[0];
  check(p, 404, "Proposal tidak ditemukan");
  const ref = [p.revision];
  const history = (
    await db.query(
      "SELECT a.event,a.book_hash,a.role,a.actor,u.name,a.happened_at FROM audit a JOIN users u ON u.id=a.actor WHERE a.revision=$1 ORDER BY a.id",
      ref,
    )
  ).rows;
  const files = (
    await db.query(manifest + " WHERE revision=$1 ORDER BY ordinal", ref)
  ).rows;
  const evidence = (
    await db.query("SELECT evidence FROM revisions WHERE id=$1", ref)
  ).rows[0].evidence;
  const versions = (
    await db.query(
      `SELECT r.id,r.revision_no,r.snapshot_no,r.source_record,r.evidence->>'revisionNote' note,
 c.reason,c.actor requester,c.requested_at,receipt.actor uploader FROM revisions r JOIN receipts receipt ON receipt.revision=r.id LEFT JOIN correction_requests c ON c.revision=r.id WHERE r.proposal=$1 ORDER BY revision_no,snapshot_no`,
      [id],
    )
  ).rows;
  const results = (
    await db.query(
      `SELECT r.id revision,r.revision_no,d.method,d.decided_at,rs.release_reason,rs.completed_at,
 CASE WHEN rv.revision IS NOT NULL THEN 'REVOKED' ELSE d.outcome END outcome,a.hash
 FROM proposals p JOIN revisions r ON r.proposal=p.id JOIN release_status rs ON rs.revision=r.id
 JOIN director_decisions d ON d.revision=r.id LEFT JOIN approval_artifacts a ON a.revision=r.id
 LEFT JOIN approval_revocations rv ON rv.revision=r.id JOIN users pic ON pic.id=p.pic JOIN users mgr ON mgr.id=p.manager
 WHERE (p.dept=$1 OR $2='ADMIN') AND p.id=$4 AND rs.completed_at IS NOT NULL AND (${reviewer} OR ${visibleResult}) ORDER BY r.revision_no DESC`,
      [...params(user), id],
    )
  ).rows;
  if (
    !["SECRETARY", "DIRECTOR", "RECORDER", "CONTROL", "ADMIN"].includes(
      user.role,
    )
  )
    return { ...p, history, files, evidence, versions, results };
  const distribution = p.outcome
    ? (
        await db.query(
          `SELECT rs.*,d.id decision_id,d.decided_at,
 (a.revision IS NOT NULL AND v.revision IS NULL) stamped,
 (pic.active AND mgr.active AND pic.manager=mgr.id AND pic.dept=p.dept AND mgr.dept=p.dept AND pic.role='PIC' AND mgr.role='MANAGER') assigned,
 (SELECT json_agg(e ORDER BY e.id) FROM (SELECT action,actor,reason,happened_at,id FROM release_events WHERE revision=$1) e) events
 FROM release_status rs JOIN director_decisions d USING(revision)
 JOIN proposals p ON p.id=$2 JOIN users pic ON pic.id=p.pic JOIN users mgr ON mgr.id=p.manager
 LEFT JOIN approval_artifacts a ON a.revision=rs.revision LEFT JOIN approval_revocations v ON v.revision=rs.revision
 WHERE rs.revision=$1`,
          [p.revision, id],
        )
      ).rows[0]
    : null;
  const jobs =
    user.role === "SECRETARY"
      ? (
          await db.query(
            `SELECT j.*,r.revision_no FROM delivery_status j JOIN revisions r ON r.id=j.revision WHERE r.proposal=$1 ORDER BY r.revision_no DESC,j.kind`,
            [id],
          )
        ).rows
      : [];
  return {
    ...p,
    history,
    files,
    evidence,
    versions,
    results,
    distribution,
    jobs,
  };
}
export async function download(db: DB, user: Actor, id: string) {
  const file = (
    await db.query(
      `SELECT f.bytes,f.filename,f.mime,f.hash, seal.file_ids[f.ordinal]=f.id AS sealed
       FROM proposals p JOIN revisions r ON r.proposal=p.id JOIN files f ON f.revision=r.id
       LEFT JOIN book_inputs seal ON seal.revision=f.revision WHERE ${scoped} AND f.id=$4 AND f.scan='CLEAN'`,
      [...params(user), uuid.parse(id)],
    )
  ).rows[0];
  check(file, 404, "Berkas tidak ditemukan");
  check(
    file.sealed && digest(file.bytes) === file.hash,
    422,
    "Berkas tidak utuh. Hubungi Sekretaris.",
  );
  return { bytes: file.bytes, filename: file.filename, mime: file.mime };
}
