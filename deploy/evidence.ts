import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, lstatSync } from "node:fs";
import { ensure } from "./readiness.ts";
import type { progress } from "./pilot-cases.ts";

type Matrix = Awaited<ReturnType<typeof progress>>;
export function evidenceCsv(
  matrix: Matrix,
  prd: string,
  sha: string,
  utc: string,
) {
  const rows = [
    [
      "case_id",
      "environment",
      "git_sha",
      "snapshot_utc",
      "role",
      "synthetic_input",
      "expected",
      "observed_state",
      "actual",
      "elapsed_ms",
      "defect",
      "retest",
      "reviewer",
      "review_date",
      "verdict",
    ],
  ];
  function add(
    id: string,
    role: string,
    input: string,
    expected: string,
    state = "",
  ) {
    rows.push([
      id,
      "local-synthetic",
      sha,
      utc,
      role,
      input,
      expected,
      state,
      "",
      "",
      "",
      "",
      "",
      "",
      "NOT_RUN",
    ]);
  }
  for (const item of matrix)
    add(
      item.code,
      [
        item.uploader,
        "SECRETARY-A",
        item.method === "PAPER" ? "RECORDER-A" : "DIRECTOR-A",
        "PIC-A",
        "MANAGER-A",
      ].join(" / "),
      item.channel + " · " + item.method,
      item.expected +
        (item.channel === "SOURCE"
          ? " · publikasi setelah ACK"
          : " · publikasi saat rilis"),
      item.state,
    );
  const scenarios = [
    [
      "HYBRID",
      "Hold sebelum dan sesudah jatuh tempo",
      "Tenggat asli tetap. Hanya rilis otomatis yang berhenti",
    ],
    [
      "AUTOMATIC",
      "Persetujuan dengan bukti lengkap",
      "Satu rilis saat jatuh tempo tanpa Hold",
    ],
    [
      "MANUAL",
      "Tunggu sampai melewati tenggat",
      "Hanya Sekretaris dapat merilis",
    ],
    [
      "REPLAY",
      "ACK hilang dan penugasan berubah",
      "Jaga hasil tetap privat dan ulangi ID yang sama",
    ],
    [
      "OUTAGE",
      "OCR terhenti dan stempel gagal",
      "Tinjau buku lengkap dengan peringatan. Tahan rilis hingga ada stempel",
    ],
    [
      "ACCESS",
      "Beda departemen, QR disalin dan koneksi terputus",
      "Tolak akses dan bukti palsu. Periksa sesi saat terhubung kembali",
    ],
    [
      "WIB",
      "Batas bulan dan revisi",
      "Jumlah unik dan kejadian sama dengan rekonsiliasi independen",
    ],
    [
      "UPLOAD",
      "Unggah manual oleh PIC dan Sekretaris dengan bukti tidak lengkap",
      "Tolak pengajuan sampai bukti lengkap. Verifikasi terpisah",
    ],
  ];
  for (const [id, input, expected] of scenarios)
    add("OPS-" + id, "QA", input, expected);
  for (const line of prd.split("\n")) {
    const [, id, scenario, expected] = line.split("|").map((s) => s.trim());
    if (/^AT-\d+$/.test(id ?? "")) add(id, "QA", scenario, expected);
    if (
      id?.startsWith("FR-") &&
      scenario?.startsWith("P0 ") &&
      expected?.match(/^A\d+\./)
    )
      add(expected.slice(0, 3), "QA", id, expected.slice(5));
  }
  ensure(
    new Set(rows.map((r) => r[0])).size === rows.length &&
      rows.length === 1 + 12 + scenarios.length + 22 + 24,
    "Review UAT matrix against PRD",
  );
  return (
    rows
      .map((row) =>
        row
          .map(
            (v) =>
              '"' +
              (/^[=+@-]/.test(v) ? "'" : "") +
              v.replaceAll('"', '""') +
              '"',
          )
          .join(","),
      )
      .join("\r\n") + "\r\n"
  );
}
export function writeEvidence(matrix: Matrix) {
  const sha = execFileSync("git", ["rev-parse", "HEAD"], {
    encoding: "utf8",
  }).trim();
  ensure(/^[a-f0-9]{40}$/.test(sha), "Checkout required");
  const modified = execFileSync("git", ["status", "--porcelain"], {
    encoding: "utf8",
  }).trim();
  const utc = new Date().toISOString();
  const csv = evidenceCsv(
    matrix,
    readFileSync("DAT_MASTER_PRD.md", "utf8"),
    modified ? sha + "-dirty" : sha,
    utc,
  );
  mkdirSync(".pilot", { recursive: true, mode: 0o700 });
  const dir = lstatSync(".pilot");
  ensure(
    dir.isDirectory() && (dir.mode & 0o077) === 0,
    "Use private evidence directory",
  );
  const path = ".pilot/UAT-" + utc.replaceAll(":", "-") + ".csv";
  writeFileSync(path, csv, { flag: "wx", mode: 0o600 });
  return path;
}
