import { z } from "zod";
import { type DB, digest } from "./db.ts";
import { type Upload, fixtures, inspect } from "./fixtures.ts";
export type Actor = {
  id: string;
  name: string;
  role: "PIC" | "SECRETARY" | "MANAGER" | "SOURCE";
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
});
const sourceSchema = z.strictObject({
  sourceSystemId: z.literal("DEMO"),
  departmentCode: z.literal("A"),
  sourceRecordId: required.max(48),
  rootSourceRecordId: required,
  sourceRevision: z.literal(0),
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
      evidenceRef: z.literal("e1"),
    }),
    z.strictObject({
      sequence: z.literal(2),
      actorId: z.literal("MANAGER-A"),
      status: z.literal("APPROVED"),
      evidenceRef: z.literal("e2"),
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
      versionRef: z.literal("demo-9-html"),
    }),
    z.strictObject({
      order: z.literal(2),
      kind: z.literal("ATTACHMENT"),
      type: z.literal("image/jpeg"),
      versionRef: z.literal("demo-9-jpg"),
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
async function assignment(db: DB, user: Actor, pic: string, manager: string) {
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
    check(
      old.fingerprint === fingerprint,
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
  const proposal = (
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
      `INSERT INTO revisions(proposal,evidence,source_system,source_record,root_record,draft_id) VALUES ($1,$2,$3,$4,$4,$5) RETURNING id`,
      [proposal, s.evidence, s.record ? user.id : null, s.record, s.draft],
    )
  ).rows[0].id;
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
    revisionNo: 0,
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
    const files = (
      await db.query("SELECT scan FROM files WHERE draft_id=$1", [body.id])
    ).rows;
    check(
      d.fields.evidence &&
        files.length &&
        files.every((f) => f.scan === "CLEAN"),
      422,
      "Lengkapi bukti dan gunakan berkas contoh yang lolos pemeriksaan",
    );
    return {
      ...d.fields,
      evidence: { reference: d.fields.evidence },
      draft: body.id,
    };
  });
}
export function submitSource(db: DB, user: Actor, key: string, input: unknown) {
  check(user.id === "DEMO" && user.dept === "A" && user.role === "SOURCE");
  const body = sourceSchema.parse(input);
  check(
    body.rootSourceRecordId === body.sourceRecordId,
    409,
    "Identitas awal berbeda",
  );
  return submit(db, user, "SOURCE", key, body, async () => ({
    pic: body.submitterId,
    manager: body.managerId,
    title: body.title,
    number: body.proposalNumber,
    category: body.proposalType,
    evidence: body,
    record: body.sourceRecordId,
    files: [
      {
        name: "utama.html",
        mime: "text/html",
        ref: body.documents[0].versionRef,
        data: Buffer.from(
          "<h1>Program etalase toko</h1><p>Demo DAT / 12 unit</p>",
        ),
      },
      { ...(await fixtures())[1], ref: body.documents[1].versionRef },
    ],
  }));
}
const scoped = `p.dept=$1 AND ($2='SECRETARY' OR ($2='PIC' AND p.pic=$3) OR ($2='MANAGER' AND p.manager=$3))`;
const params = (user: Actor) => [user.dept, user.role, user.id];
export async function inbox(db: DB, user: Actor, id?: string) {
  const result = await db.query(
    `SELECT p.*,r.id revision,r.revision_no,pic.name owner, mgr.name manager_name,u.name sender,
 EXISTS(SELECT FROM audit WHERE revision=r.id AND event='VERIFIED') verified,
 (SELECT count(*)::int FROM files WHERE revision=r.id) file_count
 FROM proposals p JOIN revisions r ON p.id=r.proposal JOIN users pic ON pic.id=p.pic JOIN users mgr ON mgr.id=p.manager JOIN users u ON u.id=p.uploader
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
      "SELECT a.event,a.role,a.actor,u.name,a.happened_at FROM audit a JOIN users u ON u.id=a.actor WHERE a.revision=$1 ORDER BY a.id",
      ref,
    )
  ).rows;
  const files = (
    await db.query(manifest + " WHERE revision=$1 ORDER BY ordinal", ref)
  ).rows;
  const evidence = (
    await db.query("SELECT evidence FROM revisions WHERE id=$1", ref)
  ).rows[0].evidence;
  return { ...p, history, files, evidence };
}
export async function download(db: DB, user: Actor, id: string) {
  const file = (
    await db.query(
      `SELECT f.bytes,f.filename,f.mime FROM proposals p JOIN revisions r ON r.proposal=p.id JOIN files f ON f.revision=r.id WHERE ${scoped} AND f.id=$4 AND f.scan='CLEAN'`,
      [...params(user), uuid.parse(id)],
    )
  ).rows[0];
  check(file, 404, "Berkas tidak ditemukan");
  return file;
}
export async function verify(db: DB, user: Actor, id: string, input: unknown) {
  check(user.role === "SECRETARY");
  const body = z
    .strictObject({ revision: uuid, confirmed: z.literal(true) })
    .parse(input);
  const p = await detail(db, user, id);
  check(
    p.revision === body.revision &&
      p.files.length &&
      p.files.every((f: { scan: string }) => f.scan === "CLEAN"),
    409,
    "Periksa ulang revisi",
  );
  await assignment(db, user, p.pic, p.manager);
  await db.query(
    "INSERT INTO audit(revision,actor,role,event) VALUES($1,$2,$3,'VERIFIED') ON CONFLICT DO NOTHING",
    [p.revision, user.id, user.role],
  );
  return detail(db, user, id);
}
