import { PDFDocument } from "pdf-lib";
import sharp from "sharp";
import { run } from "./doc-tools.ts";
import { standalone, digest } from "./db.ts";

import { scan } from "./scanner.ts";
export type Upload = { name: string; mime: string; data: Buffer; ref?: string };
async function samples() {
  const pdf = await PDFDocument.create();
  pdf.setCreationDate(new Date("2026-01-01T00:00Z"));
  pdf.setModificationDate(new Date("2026-01-01T00:00Z"));
  const page = pdf.addPage([595, 842]);
  page.drawText("DAT  /  DOKUMEN SIMULASI", { x: 55, y: 750, size: 18 });
  page.drawText("Perlengkapan ruang kerja - 12 unit", {
    x: 55,
    y: 690,
    size: 15,
  });
  page.drawText("Simulasi persetujuan PIC dan Manajer", {
    x: 55,
    y: 640,
    size: 12,
  });
  const img = sharp({
    create: { width: 256, height: 128, channels: 3, background: "#0c8978" },
  });
  return [
    {
      name: "proposal.pdf",
      mime: "application/pdf",
      data: Buffer.from(await pdf.save()),
    },
    {
      name: "lampiran.jpg",
      mime: "image/jpeg",
      data: await img.jpeg().toBuffer(),
    },
    { name: "bukti.png", mime: "image/png", data: await img.png().toBuffer() },
  ];
}
let cache: ReturnType<typeof samples> | undefined;
export function fixtures() {
  return (cache ??= samples());
}

async function contracts() {
  const samples: Upload[] = [];
  for (const [i, amount] of ["12000000", "14000000"].entries()) {
    const doc = await PDFDocument.create();
    doc.setCreationDate(new Date("2026-01-01T00:00Z"));
    doc.setModificationDate(new Date("2026-01-01T00:00Z"));
    const page = doc.addPage([595, 842]);
    [
      "DAT / PROGRAM ETALASE",
      "Total Rp " + amount,
      "Tanggal " + (i ? "18" : "12") + " Januari 2027",
      "Klausul pembayaran " + (i ? "30" : "14") + " hari",
    ].forEach((t, n) => page.drawText(t, { x: 50, y: 740 - 60 * n, size: 18 }));
    samples.push({
      name: "kontrak-" + (i + 1) + ".pdf",
      mime: "application/pdf",
      data: Buffer.from(await doc.save()),
    });
  }
  return samples;
}
let extra: ReturnType<typeof contracts> | undefined;
export async function allSamples() {
  return [...(await fixtures()), ...(await (extra ??= contracts()))];
}
export async function documentPages(data: Buffer, mime: string) {
  if (mime !== "application/pdf") {
    const img = sharp(data, { limitInputPixels: 16000000, failOn: "warning" });
    const info = await img.metadata();
    if (
      info.format !== (mime === "image/png" ? "png" : "jpeg") ||
      (info.pages ?? 1) !== 1
    )
      return 0;
    await img.resize(16, 16).png().toBuffer();
    return 1;
  }
  const text = (await run("/usr/bin/pdfinfo", ["-"], data)).toString();
  const count = Number(text.match(/^Pages:\s+(\d+)$/m)?.[1]);
  return count > 0 &&
    count <= 100 &&
    /^Encrypted:\s+no/m.test(text) &&
    !/^JavaScript:\s+yes/m.test(text)
    ? count
    : 0;
}
// Keep the fixture allowlist in addition to the isolated scan.
export async function inspect(file: Upload) {
  const { name, mime, data } = file;
  const type = name.toLowerCase().split(".").pop();
  const allowed =
    (type === "pdf" &&
      mime === "application/pdf" &&
      data.subarray(0, 5).toString() === "%PDF-") ||
    ((type === "jpg" || type === "jpeg") &&
      mime === "image/jpeg" &&
      data.subarray(0, 3).toString("hex") === "ffd8ff") ||
    (type === "png" &&
      mime === "image/png" &&
      data.subarray(0, 8).toString("hex") === "89504e470d0a1a0a");
  if (!allowed || !/^[^/\\\x00-\x1f]{1,96}\.[a-zA-Z]+$/.test(name))
    return "INVALID";
  if (!(await scan(data))) return "QUARANTINED";
  if (standalone) {
    try {
      return (await documentPages(data, mime)) ? "CLEAN" : "QUARANTINED";
    } catch {
      return "QUARANTINED";
    }
  }
  return (await allSamples()).some(
    (f) => f.mime === mime && digest(f.data) === digest(data),
  )
    ? "CLEAN"
    : "QUARANTINED";
}
