import { readFile } from "node:fs/promises";
import { recognize } from "./assistance.ts";
import { scannerStatus } from "./clamd.ts";
import { standalone, type DB } from "./db.ts";
import { check, type Actor } from "./intake.ts";
import { whatsappPaused } from "./delivery-mode.ts";

let probe: Promise<boolean> | undefined;
let validUntil = 0;
function checkOCR() {
  if (process.env.DAT_AI_MODE === "offline") return false;
  if (!probe || Date.now() >= validUntil) {
    validUntil = Date.now() + 30000;
    // Exercise the actual renderer and OCR on the bundled synthetic PDF only.
    probe = readFile("public/contoh-proposal.pdf")
      .then((pdf) => recognize(pdf, 1))
      .then((lines) => lines.some((line) => /ETALASE/i.test(line.quote)))
      .catch(() => false);
  }
  return probe;
}

export async function integrationStatus(db: DB, user: Actor) {
  check(
    standalone
      ? user.role === "ADMIN"
      : ["SECRETARY", "DIRECTOR"].includes(user.role),
  );
  const [ocr, scan] = await Promise.all([
    checkOCR(),
    standalone ? scannerStatus() : null,
  ]);
  // The dashboard reports local queue observations, never remote availability.
  const queues = standalone
    ? (
        await db.query(`SELECT 'EMAIL' kind, count(*) FILTER (WHERE state IN ('PENDING','SENDING'))::int waiting,
      count(*) FILTER (WHERE state IN ('RETRY','FAILED'))::int failed FROM mail_queue`)
      ).rows
    : (
        await db.query(
          `SELECT j.kind, count(*) FILTER (WHERE state IN ('PENDING','REPLAY'))::int waiting,
      count(*) FILTER (WHERE state IN ('RETRY','RECONCILE'))::int failed
      FROM delivery_status j JOIN revisions r ON r.id=j.revision JOIN proposals p ON p.id=r.proposal
      WHERE p.dept=$1 GROUP BY j.kind`,
          [user.dept],
        )
      ).rows;
  function queue(kind: string) {
    const row = queues.find((q) => q.kind === kind);
    return {
      waiting: Number(row?.waiting ?? 0),
      failed: Number(row?.failed ?? 0),
    };
  }
  return {
    checkedAt: new Date().toISOString(),
    mode: standalone ? ("standalone" as const) : ("demo" as const),
    externalDelivery: false,
    ocr,
    scanner: !scan
      ? ("simulation" as const)
      : scan.ready
        ? ("ready" as const)
        : scan.version.startsWith("ClamAV ")
          ? ("outdated" as const)
          : ("unavailable" as const),
    whatsappPaused: whatsappPaused(),
    whatsapp: queue("WHATSAPP"),
    source: queue("CALLBACK"),
    mail: queue("EMAIL"),
  };
}
export type IntegrationStatus = Awaited<ReturnType<typeof integrationStatus>>;
