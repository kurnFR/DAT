import { PDFDocument } from "pdf-lib";
import sharp from "sharp";
import { raster, recognize } from "../lib/assistance.ts";
import { config } from "../lib/db.ts";
config();
const stats = new Map<
  string,
  {
    documents: number;
    fields: number;
    exact: number;
    wrong: number;
    missing: number;
    times: number[];
  }
>();
const start = performance.now();
for (let i = 0; i < 100; i++) {
  const type = i < 50 ? "digital" : i < 80 ? "scan" : "jpeg";
  const bilingual = i % 5 === 0;
  const doc = await PDFDocument.create();
  const page = doc.addPage([595, 842]);
  const lines = [
    (bilingual ? "Total amount" : "Total") + " Rp " + (12500000 + i * 13100),
    (bilingual ? "Tanggal / Date" : "Tanggal") +
      " " +
      (10 + (i % 19)) +
      " Januari 2027",
    (bilingual ? "Jangka waktu / Term" : "Jangka waktu") +
      " " +
      (14 + (i % 23)) +
      " hari",
  ];
  page.drawText("DAT / DOKUMEN UJI " + (i + 1), { x: 46, y: 778, size: 17 });
  lines.forEach((line, j) =>
    page.drawText(line, { x: 46, y: 690 - j * 66, size: 14 + (i % 4) }),
  );
  let pdf = Buffer.from(await doc.save());
  if (type !== "digital") {
    let img = sharp(await raster(pdf, 1)).resize({
      width: type === "scan" ? 825 : 960,
    });
    if (type === "scan")
      img = img
        .greyscale()
        .rotate(((i % 3) - 1) * 0.6, { background: "white" })
        .blur(0.5);
    const wrap = await PDFDocument.create();
    const embedded = await wrap.embedJpg(
      await img.jpeg({ quality: type === "scan" ? 65 : 85 }).toBuffer(),
    );
    wrap
      .addPage([595, 842])
      .drawImage(embedded, { x: 0, y: 0, width: 595, height: 842 });
    pdf = Buffer.from(await wrap.save());
  }
  const t = performance.now();
  const out = await recognize(pdf, 1);
  const key = type;
  const s = stats.get(key) ?? {
    documents: 0,
    fields: 0,
    exact: 0,
    wrong: 0,
    missing: 0,
    times: [] as number[],
  };
  s.documents++;
  s.times.push(performance.now() - t);
  for (const [j, label] of lines.entries()) {
    const target = (842 - 690 + j * 66) / 842;
    const line = out.find((l) => Math.abs(l.y + l.h - target) < 0.032);
    s.fields++;
    if (!line) s.missing++;
    else if (line.quote === label) s.exact++;
    else s.wrong++;
  }
  stats.set(key, s);
}
let exact = 0;
for (const [type, { times, ...s }] of stats) {
  exact += s.exact;
  console.log(
    JSON.stringify({
      type,
      ...s,
      p95ms: Math.round(
        times.sort((a, b) => a - b)[Math.ceil(times.length * 0.95) - 1],
      ),
    }),
  );
}
console.log(
  JSON.stringify({
    mode: "synthetic",
    documents: 100,
    bilingual: 20,
    fields: 300,
    exact,
    accuracyPercent: +(exact / 3).toFixed(2),
    elapsedSeconds: Math.round((performance.now() - start) / 1000),
    nodePeakRssKiB: process.resourceUsage().maxRSS,
    productionAuthorized: false,
  }),
);
