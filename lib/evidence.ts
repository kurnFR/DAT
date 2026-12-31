import { stampColors, type Evidence } from "./review-tools.ts";
import { randomBytes } from "node:crypto";
import { PDFDocument, rgb } from "pdf-lib";
import qr from "qrcode-generator";
import { type DB, digest, tx, config } from "./db.ts";
import { type Actor, check } from "./intake.ts";

async function render(
  d: {
    id: string;
    proposal: string;
    revision_no: number;
    method: string;
    decided_at: Date;
    pdf: Buffer;
    book_hash: string;
    stamp: string;
    evidence?: Evidence;
  },
  token: string,
) {
  const doc = await PDFDocument.load(d.pdf);
  const page = doc.addPage([595, 842]);
  const ink = rgb(0.07, 0.16, 0.28);
  page.drawText("DAT   /   APPROVED", { x: 48, y: 744, size: 24, color: ink });
  page.drawText(d.stamp + "  -  BUKTI INTERNAL", {
    x: 48,
    y: 710,
    size: 13,
    color: rgb(0.01, 0.45, 0.41),
  });
  const lines = [
    "Approval ID   " + d.id,
    "Proposal ID   " + d.proposal,
    "Revision   " + d.revision_no,
    "Method   " + d.method,
    "Decision time   " + d.decided_at.toISOString(),
    "Reviewed SHA-256",
    d.book_hash,
  ];
  lines.forEach((s, i) =>
    page.drawText(s, {
      x: 48,
      y: 642 - i * 30,
      size: i === 6 ? 10 : 13,
      color: ink,
    }),
  );
  // Reserve a separate block on the proof page. Never flatten private layers
  // or overlay the approved source, QR code or integrity metadata.
  if (d.evidence) {
    const { seal, ink: strokes, version } = d.evidence;
    if (seal.custom) {
      const hex = stampColors[seal.color];
      const component = (n: number) => parseInt(hex.slice(n, n + 2), 16) / 255;
      const color = rgb(component(1), component(3), component(5));
      const x = seal.position === "Kiri" ? 48 : 293;
      page.drawRectangle({
        x,
        y: 352,
        width: 254,
        height: 54,
        borderWidth: 2,
        borderColor: color,
      });
      page.drawText(seal.text, {
        x: x + 12,
        y: 371,
        size: Math.min(seal.size, 228 / seal.text.length),
        color,
      });
    }
    const xy = ([x, y]: [number, number]) => ({
      x: 300 + 240 * x,
      y: 285 - 96 * y,
    });
    for (const stroke of strokes) {
      for (let i = 1; i < stroke.length; i++)
        page.drawLine({
          start: xy(stroke[i - 1]),
          end: xy(stroke[i]),
          color: ink,
          thickness: 1.4,
        });
    }
    page.drawText(
      (strokes.length ? "Tanda tangan internal  /  " : "") +
        "Konfigurasi v" +
        version,
      { x: 300, y: 155, size: 10, color: ink },
    );
  }
  const code = qr(0, "M");
  code.addData(config().origin + "/?verify=" + token);
  code.make();
  const count = code.getModuleCount(),
    size = 4;
  for (let y = 0; y < count; y++)
    for (let x = 0; x < count; x++)
      if (code.isDark(y, x)) {
        page.drawRectangle({
          x: 52 + x * size,
          y: 140 + (count - y - 1) * size,
          width: size + 0.03,
          height: size + 0.03,
          color: rgb(0, 0, 0),
        });
      }
  page.drawText("Scan QR dan unggah PDF untuk pemeriksaan integritas.", {
    x: 48,
    y: 90,
    size: 11,
    color: ink,
  });
  return Buffer.from(await doc.save());
}

// The decision has already committed. A failed render leaves a retryable job.
export async function stamp(revision: string) {
  try {
    return await tx(async (db) => {
      const job = (
        await db.query(
          `SELECT d.id,d.method,d.decided_at,d.book_hash,r.proposal,r.revision_no,b.pdf,pol.settings->>'stamp' stamp,
    (SELECT e.payload->'evidence' FROM review_events e WHERE e.revision=d.revision AND e.event='DECIDED' AND e.actor=d.actor) evidence
    FROM stamp_jobs j JOIN director_decisions d USING(revision) JOIN books b USING(revision) JOIN revisions r ON r.id=j.revision
    JOIN revision_policies rp ON rp.revision=j.revision JOIN release_policies pol USING(version) WHERE j.revision=$1 AND d.outcome='APPROVED' FOR UPDATE OF j`,
          [revision],
        )
      ).rows[0];
      if (!job) return false;
      if (
        (
          await db.query("SELECT FROM approval_artifacts WHERE revision=$1", [
            revision,
          ])
        ).rowCount
      )
        return true;
      if (
        process.env.DAT_STAMP_MODE === "offline" ||
        digest(job.pdf) !== job.book_hash ||
        (
          await db.query("SELECT FROM approval_revocations WHERE revision=$1", [
            revision,
          ])
        ).rowCount
      )
        return false;
      const token = randomBytes(24).toString("hex");
      const pdf = await render(job, token);
      await db.query(
        "INSERT INTO approval_artifacts(revision,token,pdf,hash) VALUES($1,$2,$3,$4)",
        [revision, token, pdf, digest(pdf)],
      );
      return true;
    });
  } catch {
    return false;
  }
}

export async function validateArtifact(
  db: DB,
  user: Actor,
  token: string,
  bytes: Buffer,
) {
  check(
    ["SECRETARY", "DIRECTOR", "RECORDER", "CONTROL", "PIC", "MANAGER"].includes(
      user.role,
    ),
  );
  const item = (
    await db.query(
      `SELECT a.hash,d.id,d.method,d.decided_at,r.revision_no,r.proposal,v.revoked_at
   FROM approval_artifacts a JOIN director_decisions d USING(revision)
   JOIN revisions r ON r.id=a.revision JOIN proposals p ON p.id=r.proposal
   LEFT JOIN approval_revocations v ON v.revision=a.revision
   LEFT JOIN publications pub ON pub.revision=a.revision
   JOIN users pic ON p.pic=pic.id JOIN users mgr ON p.manager=mgr.id
   WHERE a.token=$1 AND p.dept=$2 AND
   ($3 IN ('SECRETARY','DIRECTOR','RECORDER','CONTROL') OR (
      (($3='PIC' AND pub.pic=$4) OR ($3='MANAGER' AND pub.manager=$4))
      AND pic.active AND mgr.active AND pic.manager=mgr.id AND pic.dept=p.dept AND mgr.dept=p.dept AND pic.role='PIC' AND mgr.role='MANAGER'))`,
      [token, user.dept, user.role, user.id],
    )
  ).rows[0];
  check(item, 404, "Bukti tidak ditemukan");
  const matches = digest(bytes) === item.hash;
  return {
    id: item.id,
    method: item.method,
    proposal: item.proposal,
    revisionNo: item.revision_no,
    decidedAt: item.decided_at,
    matches,
    revoked: !!item.revoked_at,
    valid: matches && !item.revoked_at,
  };
}
