"use client";
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { type Analysis, type Snippet } from "../lib/assistance";
import { changes, category, type Change } from "../lib/comparison";
import { lineAnchor } from "../lib/highlights";
import { type Flags } from "../lib/v2";

const evidence = (s: Snippet) =>
  "Hal. " + s.page + " · OCR " + Math.floor(s.confidence) + "%";
export function Summary({
  ai,
  hash,
  follow,
}: {
  ai: Analysis;
  hash: string;
  follow: (s: Snippet) => void;
}) {
  const groups = new Map<string, Snippet[]>();
  for (const line of ai.lines) {
    const type = category(line);
    if (type === "Teks") continue;
    if (!groups.has(type)) groups.set(type, []);
    groups.get(type)!.push(line);
  }
  const missing = ai.findings?.filter((r) => r.kind === "REQUIRED" && !r.count);
  return (
    <div className="v2-summary">
      <div>
        <h3>Ringkasan AI</h3>
        <small>OCR lokal · Buku aktif {hash.slice(0, 10)}</small>
      </div>
      {!!missing?.length && (
        <p className="v2-warn">
          Periksa manual · {missing.map((r) => r.name).join(", ")}. Kata kunci
          wajib belum terbaca.
        </p>
      )}
      {!groups.size && (
        <p>Tidak ada kutipan terstruktur. Periksa isi buku secara manual.</p>
      )}
      {Array.from(groups, ([kind, lines]) => (
        <details key={kind} open={lines.length <= 3 || kind === "Biaya"}>
          <summary>
            {kind} · {lines.length}
          </summary>
          {lines.map((l) => (
            <button
              key={lineAnchor(l)}
              className="suggestion reader-quote"
              onClick={() => follow(l)}
            >
              <small>{evidence(l)}</small>
              {l.quote}
              <ChevronRight />
            </button>
          ))}
        </details>
      ))}
      <small>
        Persentase menunjukkan keterbacaan teks oleh OCR. Cocokkan kutipan
        dengan PDF sebelum mengambil keputusan.
      </small>
    </div>
  );
}

function difference(c: Change) {
  if (!c.before || !c.after) return "Pasangan tidak pasti";
  if (c.delta === undefined)
    return c.kind === "Biaya" ? "Selisih tidak pasti" : "Periksa kutipan";
  const fmt = (n: number) =>
    n.toLocaleString("id-ID", {
      maximumFractionDigits: 2,
      signDisplay: "exceptZero",
    });
  return (
    (c.delta > 0 ? "+" : c.delta < 0 ? "−" : "") +
    "Rp" +
    Math.abs(c.delta).toLocaleString("id-ID") +
    (c.percent !== undefined ? " · " + fmt(c.percent) + "%" : "")
  );
}
export function Comparison({
  removed,
  added,
  flags,
  follow,
  checks,
}: {
  removed: Snippet[];
  added: Snippet[];
  flags: Flags;
  follow: (c: Change) => void;
  checks?: { seen: string[]; setSeen: (ids: string[]) => void };
}) {
  const rows = useMemo(() => changes(removed, added), [removed, added]);
  const [filter, setFilter] = useState(""),
    [material, setMaterial] = useState(false),
    [selected, select] = useState("");
  const seen = checks?.seen ?? [];
  const list = rows.filter(
    (c) => (!filter || filter === c.kind) && (!material || c.material),
  );
  const index = list.findIndex((c) => c.id === selected);
  function choose(c: Change) {
    select(c.id);
    follow(c);
  }
  function move(delta: number) {
    if (list.length)
      choose(
        list[
          ((index < 0 && delta < 0 ? 0 : index) + delta + list.length) %
            list.length
        ],
      );
  }
  const quote = (line?: Snippet) =>
    line ? (
      <span>
        <small>{evidence(line)}</small>
        {line.quote}
      </span>
    ) : (
      <span>Belum terpasangkan</span>
    );
  return (
    <div
      className="v2-compare"
      onKeyDown={(e) => {
        if (
          !flags.navigation ||
          !e.altKey ||
          !["ArrowUp", "ArrowDown"].includes(e.key)
        )
          return;
        e.preventDefault();
        move(e.key === "ArrowUp" ? -1 : 1);
      }}
    >
      <h3>Perbandingan revisi · {list.length}</h3>
      {flags.filters && !!rows.length && (
        <div className="v2-filter">
          <select
            aria-label="Jenis perubahan"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="">Semua jenis</option>
            {Array.from(new Set(rows.map((c) => c.kind)), (k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
          <label>
            <input
              type="checkbox"
              checked={material}
              onChange={(e) => setMaterial(e.target.checked)}
            />{" "}
            Hanya angka dan klausul
          </label>
        </div>
      )}
      {!rows.length ? (
        <p>
          Tidak ada perubahan teks yang terdeteksi. Periksa juga gambar dan tata
          letak PDF.
        </p>
      ) : !list.length ? (
        <p>Tidak ada perubahan yang sesuai filter.</p>
      ) : (
        <>
          {flags.navigation && (
            <div className="v2-navigate">
              <button
                aria-label="Perubahan sebelumnya"
                title="Alt + ↑"
                onClick={() => move(-1)}
              >
                <ChevronLeft />
              </button>
              <span aria-live="polite">
                {index < 0 ? "Mulai" : index + 1} / {list.length}
              </span>
              <button
                aria-label="Perubahan berikutnya"
                title="Alt + ↓"
                onClick={() => move(1)}
              >
                <ChevronRight />
              </button>
            </div>
          )}
          {flags.table && (
            <div className="v2-pair">
              <strong>Sebelum</strong>
              <strong>Sesudah</strong>
            </div>
          )}
          {(flags.table ? list : [list[Math.max(0, index)]]).map((c) => (
            <div key={c.id} className="v2-entry">
              <button
                aria-pressed={selected === c.id}
                onClick={() => choose(c)}
              >
                <strong>
                  {c.kind} · {difference(c)}
                </strong>
                {flags.table ? (
                  <span className="v2-pair">
                    {quote(c.before)}
                    {quote(c.after)}
                  </span>
                ) : (
                  <>
                    {c.before && <span>Sebelum · {c.before.quote}</span>}
                    {c.after && <span>Sesudah · {c.after.quote}</span>}
                  </>
                )}
              </button>
              {checks && (
                <label>
                  <input
                    type="checkbox"
                    checked={seen.includes(c.id)}
                    onChange={(e) =>
                      checks.setSeen(
                        e.target.checked
                          ? [...seen, c.id]
                          : seen.filter((id) => id !== c.id),
                      )
                    }
                  />{" "}
                  Diperiksa di sesi ini
                </label>
              )}
            </div>
          ))}
        </>
      )}
    </div>
  );
}

const sample = (quote: string, i: number): Snippet => ({
  quote,
  page: 1,
  x: 0.1,
  y: 0.15 + i * 0.08,
  h: 0.035,
  w: 0.72,
  confidence: 96,
});
const before = [
  "Total Rp 12.000.000",
  "Tanggal 12 Januari 2027",
  "Klausul pembayaran 14 hari",
].map(sample);
const after = [
  "Total Rp 14.000.000",
  "Tanggal 18 Januari 2027",
  "Klausul pembayaran 30 hari",
].map(sample);
export function Sample({ flags }: { flags: Flags }) {
  const [row, setRow] = useState<Change>();
  return (
    <section className="v2-example">
      <h3>Simulasi · Program etalase toko</h3>
      <p>
        Contoh sintetis tanpa keputusan. Pilih perubahan untuk menyorot kutipan.
      </p>
      <div className="v2-pair">
        {[before, after].map((lines, i) => (
          <div key={i}>
            <strong>{i ? "Revisi 1" : "Original"}</strong>
            {lines.map((line) => (
              <p key={line.quote}>
                {line === row?.before || line === row?.after ? (
                  <mark>{line.quote}</mark>
                ) : (
                  line.quote
                )}
              </p>
            ))}
          </div>
        ))}
      </div>
      <Comparison
        flags={flags}
        removed={before}
        added={after}
        follow={setRow}
      />
    </section>
  );
}
