import nodemailer from "nodemailer";
import { config, digest, standalone, tx, pool } from "./db.ts";
import { assigned } from "./release.ts";

// Only the standalone worker joins the private SMTP network. Never pass an employee
// email, proposal text, result or real service credentials to the capture server.
function notice(recipient: string) {
  return {
    from: "dat@example.invalid",
    to: "test-" + digest(recipient).slice(0, 16) + "@example.invalid",
    subject: "Pembaruan DAT (uji lokal)",
    text:
      "Ada pembaruan di ruang kerja Anda. Masuk ke DAT untuk memeriksanya.\n\n" +
      config().origin +
      "/",
  };
}
const transport = () =>
  nodemailer.createTransport({
    host: "mailbox",
    port: 1025,
    secure: false,
    ignoreTLS: true,
    connectionTimeout: 2000,
    greetingTimeout: 2000,
    socketTimeout: 4000,
    dnsTimeout: 2000,
    disableFileAccess: true,
    disableUrlAccess: true,
  });

async function reserve() {
  return tx(async (db) => {
    const {
      rows: [job],
    } =
      await db.query(`SELECT q.message_key,q.recipient,q.event,q.attempts,q.state,
    p.dept,p.pic,p.manager,u.active AND u.local_enabled AND u.dept=p.dept AS eligible,u.role,
    EXISTS(SELECT FROM approval_revocations v WHERE v.revision=q.revision) AS revoked
    FROM mail_queue q JOIN users u ON u.id=q.recipient JOIN revisions r ON r.id=q.revision
    JOIN proposals p ON p.id=r.proposal
    WHERE q.next_at <= clock_timestamp() ORDER BY q.next_at,q.id LIMIT 1 FOR UPDATE OF q SKIP LOCKED`);
    if (!job) return null;
    const permitted =
      job.eligible &&
      !job.revoked &&
      (job.event === "PUBLISHED"
        ? [job.pic, job.manager].includes(job.recipient) &&
          (await assigned(db, job))
        : job.event === "FORWARDED"
          ? job.role === "DIRECTOR"
          : ["SUBMITTED", "DECIDED"].includes(job.event) &&
            job.role === "SECRETARY");
    if (!permitted) {
      await db.query(
        "UPDATE mail_queue SET state='SUPPRESSED',next_at=NULL WHERE message_key=$1",
        [job.message_key],
      );
      return { suppressed: true as const };
    }
    // The lease recovers interrupted attempts. Never hold a database transaction across SMTP.
    await db.query(
      "UPDATE mail_queue SET state='SENDING',attempts=attempts+1,next_at=now()+interval '90 seconds' WHERE message_key=$1",
      [job.message_key],
    );
    return {
      suppressed: false as const,
      key: job.message_key as string,
      attempt: Number(job.attempts) + 1,
      mail: notice(job.recipient),
    };
  });
}
export async function deliverLocalMail() {
  if (!standalone) throw Error("Local mailbox requires standalone mode");
  const summary: Record<string, number> = {};
  const smtp = transport();
  try {
    for (let i = 0; i < 50; i++) {
      const job = await reserve();
      if (!job) break;
      let state = "SUPPRESSED";
      if (!job.suppressed) {
        try {
          const result = await smtp.sendMail({
            ...job.mail,
            messageId: "<" + job.key + "@dat.invalid>",
          });
          if (
            result.accepted.length !== 1 ||
            result.accepted[0] !== job.mail.to
          )
            throw Error("Missing SMTP acceptance");
          state = "CAPTURED";
        } catch {
          state = job.attempt % 3 === 0 ? "FAILED" : "RETRY";
        }
        await pool().query(
          `UPDATE mail_queue SET state=$3,
      next_at=CASE WHEN $3='RETRY' THEN now()+CASE WHEN attempts%3=1 THEN interval '15 seconds' ELSE interval '60 seconds' END END,
      captured_at=CASE WHEN $3='CAPTURED' THEN clock_timestamp() END, envelope=$4
      WHERE message_key=$1 AND attempts=$2 AND state='SENDING'`,
          [job.key, job.attempt, state, state === "CAPTURED" ? job.mail : null],
        );
      }
      const label = "MAIL_" + state;
      summary[label] = (summary[label] ?? 0) + 1;
      if (state === "RETRY" || state === "FAILED") break;
    }
  } finally {
    smtp.close();
  }
  return summary;
}
