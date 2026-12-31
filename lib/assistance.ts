import { automaticHighlights } from "./highlights.ts";
import { run, raster } from "./doc-tools.ts";
export { raster } from "./doc-tools.ts";
import { type DB, digest } from "./db.ts";
import { check } from "./intake.ts";

export type Snippet = {
  page: number;
  quote: string;
  x: number;
  y: number;
  w: number;
  h: number;
  confidence: number;
};
type Input = { revision: string; hash: string; pdf: Buffer; pages: number };
type Captured = { revision: string; hash: string; lines: Snippet[] };
export type Analysis = {
  findings?: import("./sop.ts").Finding[];
  policyVersion?: string;
  status: "READY" | "UNAVAILABLE";
  model: string;
  lines: Snippet[];
  previous: Captured | null;
  added: Snippet[];
  removed: Snippet[];
  suggestions: Snippet[];
};
const language = process.env.DAT_TARGET === "standalone" ? "ind+eng" : "eng";
const model = `tesseract-${language}/extractive-v1`;

export async function recognize(pdf: Buffer, page: number) {
  const image = await raster(pdf, page);
  const text = (
    await run(
      "/usr/bin/tesseract",
      ["stdin", "stdout", "-l", language, "--psm", "6", "tsv"],
      image,
    )
  ).toString();
  const lines: Snippet[] = [];
  const width = image.readUInt32BE(16),
    height = image.readUInt32BE(20);
  let line: Snippet | undefined;
  for (const row of text.split("\n")) {
    const fields = row.split("\t");
    if (fields[0] === "4") {
      const [x, y, w, h] = fields.slice(6, 10).map(Number);
      line = {
        page,
        quote: "",
        x: x / width,
        y: y / height,
        w: w / width,
        h: h / height,
        confidence: 100,
      };
      lines.push(line);
    } else if (fields[0] === "5" && line && fields[11]) {
      line.quote = (line.quote + " " + fields[11]).trim();
      line.confidence = Math.min(line.confidence, Number(fields[10]));
    }
  }
  return lines.filter(
    (l) =>
      l.quote &&
      l.confidence >= 60 &&
      l.x >= 0 &&
      l.y >= 0 &&
      l.x + l.w <= 1.001 &&
      l.y + l.h <= 1.001,
  );
}

async function extract(db: DB, b: Input): Promise<Captured> {
  const cached = (
    await db.query(
      "SELECT lines FROM review_analysis WHERE revision=$1 AND book_hash=$2",
      [b.revision, b.hash],
    )
  ).rows[0];
  let lines: Snippet[] = cached?.lines ?? [];
  if (!cached) {
    for (let page = 1; page <= b.pages; page++)
      lines.push(...(await recognize(b.pdf, page)));
    await db.query(
      "INSERT INTO review_analysis(revision,book_hash,model,lines) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING",
      [b.revision, b.hash, model, JSON.stringify(lines)],
    );
  }
  return { lines, revision: b.revision, hash: b.hash };
}

export async function analyze(
  db: DB,
  b: Input,
  predecessor: string | null,
): Promise<Analysis> {
  const unavailable: Analysis = {
    status: "UNAVAILABLE",
    model,
    lines: [],
    previous: null,
    added: [],
    removed: [],
    suggestions: [],
  };
  if (process.env.DAT_AI_MODE === "offline") return unavailable;
  let previous: Captured | null = null;
  // Failure of a local tool must not make a reviewed, intact book unavailable.
  let now: Captured;
  try {
    now = await extract(db, b);
    if (predecessor) {
      const old = (
        await db.query(
          `SELECT b.revision,b.hash,b.pdf,b.pages FROM books b JOIN revisions r ON r.id=b.revision
      JOIN revisions n ON n.proposal=r.proposal AND n.predecessor=r.id WHERE n.id=$1 AND b.revision=$2`,
          [b.revision, predecessor],
        )
      ).rows[0];
      if (!old || digest(old.pdf) !== old.hash) return unavailable;
      previous = await extract(db, old);
    }
  } catch (e) {
    if ((e as { severity?: string }).severity) throw e;
    return unavailable;
  }
  const diff = (a: Snippet[], b: Snippet[]) =>
    a.filter((l) => !b.some((k) => k.quote === l.quote && k.page === l.page));
  const added = previous ? diff(now.lines, previous.lines) : [];
  const removed = previous ? diff(previous.lines, now.lines) : [];
  const suggestions = automaticHighlights(now.lines, added);
  return {
    status: "READY",
    model,
    lines: now.lines,
    previous,
    added,
    removed,
    suggestions,
  };
}

export async function answer(
  db: DB,
  dept: string,
  analysis: Analysis,
  question: string,
  page?: number,
  prompts = false,
) {
  const q = question.trim().toLowerCase();
  const requested = [
    ...q.matchAll(/\b(?:departemen|dept|department)\s+([a-z])\b/g),
  ];
  check(
    requested.every((match) => match[1].toUpperCase() === dept),
    403,
    "Data di luar cakupan.",
  );
  check(
    !page || analysis.lines.some((line) => line.page === page),
    422,
    "Bukti halaman tidak tersedia.",
  );
  check(
    !/approve|setujui|menyetujui|tolak|reject|forward|release|rilis|ubah status|minta revisi|teruskan/.test(
      q,
    ),
    403,
    "Asisten tidak mempunyai kewenangan tindakan.",
  );
  if (
    analysis.findings &&
    /\bsop\b|apa (saja )?(yang (harus|perlu) (saya )?(cek|periksa|diperiksa)|tugas saya)/.test(
      q,
    )
  ) {
    const tasks = analysis.findings;
    return {
      text: tasks.length
        ? tasks
            .map((r, i) => {
              const caution =
                r.kind === "REQUIRED" && !r.count
                  ? " Periksa manual karena kata kunci tidak terbaca."
                  : "";
              return (
                i +
                1 +
                ". " +
                r.name +
                " (v" +
                r.version +
                "). " +
                r.instruction +
                caution
              );
            })
            .join("\n")
        : "Belum ada SOP aktif untuk proposal ini.",
      citations: tasks
        .flatMap((r) =>
          r.matches
            .filter((l) => page === undefined || l.page === page)
            .slice(0, 1),
        )
        .slice(0, 6),
    };
  }
  if (analysis.status !== "READY")
    return { text: "AI UNAVAILABLE", citations: [] };
  if (prompts && q === "apa perubahan revisi?" && !page) {
    if (!analysis.previous)
      return { text: "Belum ada versi pembanding.", citations: [] };
    const { added, removed } = analysis;
    return {
      text:
        "Hasil OCR dibanding versi sebelumnya · " +
        added.length +
        " baris baru dan " +
        removed.length +
        " baris hilang. Periksa juga perubahan tata letak di buku." +
        removed
          .slice(0, 3)
          .map((l) => "\nSebelumnya · hal. " + l.page + " · " + l.quote)
          .join("") +
        (added.length ? "\nContoh kutipan versi aktif" : ""),
      citations: added.slice(0, 3),
    };
  }
  if (/harga pasar|market price|internet|web|pesaing/.test(q))
    return { text: "Tidak ada sumber pasar terverifikasi.", citations: [] };
  if (/omzet|turnover/.test(q)) {
    if (process.env.DAT_TARGET === "standalone")
      return { text: "Sumber omzet belum terhubung.", citations: [] };
    const data = (
      await db.query(
        "SELECT period,idr,statement_timestamp() queried_at FROM demo_turnover WHERE dept=$1 ORDER BY period LIMIT 2",
        [dept],
      )
    ).rows;
    return {
      text: "Data simulasi. Penyebab perubahan tidak dapat disimpulkan dari angka ini.",
      source: "demo_turnover",
      data,
      citations: [],
    };
  }
  const lines = analysis.lines.filter(
    (l) => page === undefined || l.page === page,
  );
  const target = q
    .replace(/^(sorot|highlight|cari)\s+/, "")
    .replace(/^["“]|["”?.]$/g, "")
    .trim();
  const matches = lines.filter(
    (l) => target.length >= 2 && l.quote.toLowerCase().includes(target),
  );
  const highlight = /^(sorot|highlight)\s+/.test(q);
  if (highlight && matches.length !== 1)
    return {
      text: matches.length
        ? "Beberapa kecocokan. Tentukan halaman atau kutipan yang lebih spesifik."
        : "Teks tidak ditemukan.",
      citations: [],
    };
  if (highlight)
    return {
      text: "Periksa kutipan sebelum menerapkan sorotan.",
      citations: matches,
      preview: matches[0],
    };
  if (/mengapa|kenapa|why|penyebab/.test(q))
    return { text: "Penyebab tidak didukung bukti.", citations: [] };
  const words = target
    .split(/[^a-z0-9]+/)
    .filter(
      (w) =>
        w.length >= 3 &&
        !["apa", "yang", "berapa", "dari", "ada", "dan", "totalnya"].includes(
          w,
        ),
    );
  const citations = (
    matches.length
      ? matches
      : lines.filter((l) =>
          words.some((w) =>
            l.quote
              .toLowerCase()
              .split(/[^a-z0-9]+/)
              .includes(w),
          ),
        )
  ).slice(0, 4);
  return {
    text: citations.length
      ? "Kutipan terkait dari buku ini."
      : "Bukti tidak cukup untuk menjawab.",
    citations,
  };
}
