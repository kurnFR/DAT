"use client";
import { useEffect, useState, useRef } from "react";
import {
  CheckCircle2,
  FileCheck2,
  FileText,
  Clock3,
  Download,
} from "lucide-react";
import { Detail, date, errorText, label, api } from "../lib/client";

import { Workspace, pendingLabels } from "./workspace";
import { Distribution } from "./distribution";
import { Sheet } from "./ui/dialog";
export function Status({
  done,
  correcting,
  item,
}: {
  done: boolean;
  correcting?: boolean;
  item?: Detail | import("../lib/client").Item;
}) {
  if (item?.completed_at && item.outcome && item.outcome !== "REVOKED")
    return (
      <span className="pill done">
        {item.outcome === "APPROVED"
          ? "Disetujui"
          : item.outcome === "REJECTED"
            ? "Ditolak"
            : "Perlu revisi"}{" "}
        · Dirilis
      </span>
    );
  if (item?.released_at && item.outcome !== "REVOKED")
    return <span className="pill pending">Menunggu ACK</span>;
  if (item?.outcome || item?.forwarded)
    return (
      <span className="pill pending">
        {item.held && item.outcome !== "REVOKED"
          ? "Hold · "
          : item.reminder
            ? "Pengingat · "
            : item.alerted
              ? "Hasil baru · "
              : ""}
        {item.outcome ? pendingLabels[item.outcome] : "Ditinjau Direktur"}
      </span>
    );
  return (
    <span className={"pill " + (done ? "done" : "pending")}>
      {done ? <CheckCircle2 /> : <Clock3 />}
      {correcting
        ? "Perlu koreksi"
        : done
          ? "Terverifikasi"
          : "Perlu verifikasi"}
    </span>
  );
}
export function Review({
  item,
  canVerify,
  user,
  correct,
  close,
  finish,
}: {
  item: Detail;
  canVerify: boolean;
  user: { role: string; id: string };
  correct?: () => void;
  close: () => void;
  finish: (s: string) => void;
}) {
  const flush = useRef<(() => Promise<boolean>) | null>(null);
  const [received, setReceived] = useState(item.received);
  const reviewer =
    canVerify || ["DIRECTOR", "RECORDER", "CONTROL"].includes(user.role);
  const [checked, setChecked] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [book, setBook] = useState<{
    url: string;
    hash: string;
    pages: number;
    ranges: [number, number][];
  }>();
  const [downloaded, setDownloaded] = useState(false);
  const ready = book && (navigator.pdfViewerEnabled || downloaded);
  useEffect(
    () => () => {
      if (book) URL.revokeObjectURL(book.url);
    },
    [book],
  );
  async function openBook() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/proposals/" + item.id + "/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ revision: item.revision }),
        cache: "no-store",
      });
      if (!response.ok) {
        if (response.status === 401) window.dispatchEvent(new Event("expired"));
        throw Error((await response.json()).error);
      }
      const bytes = await response.arrayBuffer();
      const hash = Array.from(
        new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
        (n) => n.toString(16).padStart(2, "0"),
      ).join("");
      if (hash !== response.headers.get("X-Book-Hash"))
        throw Error("Buku tidak utuh. Buka kembali.");
      const ranges = JSON.parse(response.headers.get("X-Book-Ranges")!);
      if (ranges.length !== item.files.length)
        throw Error("Urutan berkas berubah. Muat ulang.");
      setBook({
        url: URL.createObjectURL(
          new Blob([bytes], { type: "application/pdf" }),
        ),
        hash,
        ranges,
        pages: Number(response.headers.get("X-Book-Pages")),
      });
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Sheet
      title={item.title}
      subtitle={label(item) + " / Revisi " + item.revision_no}
      close={async () => {
        if (!flush.current || (await flush.current())) close();
      }}
    >
      {book && item.verified ? (
        <Workspace
          item={item}
          user={user}
          book={book}
          finish={finish}
          flush={flush}
        />
      ) : (
        <div className="stack">
          <Status done={item.verified} correcting={!!item.reason} item={item} />
          <Distribution
            item={item}
            secretary={canVerify}
            resubmit={correct}
            finish={finish}
          />
          {canVerify && !item.forwarded && !received && !item.reason && (
            <button
              className="secondary"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await api("proposals/" + item.id + "/receive", {
                    revision: item.revision,
                    confirmed: true,
                  });
                  setReceived(true);
                } catch (e) {
                  setError(errorText(e));
                } finally {
                  setBusy(false);
                }
              }}
            >
              Konfirmasi penerimaan
            </button>
          )}
          {item.reason && (
            <div className="book">
              <h3>Permintaan koreksi</h3>
              <p>{item.reason}</p>
              {correct && (
                <button className="file" onClick={correct}>
                  Unggah koreksi
                </button>
              )}
            </div>
          )}
          {item.versions.length > 1 && (
            <div>
              <h3>Versi pengajuan</h3>
              {item.versions.map((v) => (
                <div key={v.id} className="timeline">
                  <strong>
                    {item.seq}
                    {v.revision_no ? "." + v.revision_no : ""} · Revisi{" "}
                    {v.revision_no} · Versi {v.snapshot_no + 1} · {v.uploader}
                  </strong>
                  {v.source_record && <p>Record {v.source_record}</p>}
                  {v.note && <p>{v.note}</p>}
                  {v.reason && <p>Koreksi · {v.reason}</p>}
                </div>
              ))}
            </div>
          )}
          <dl>
            {[
              ["Nomor proposal", item.number],
              ["Kategori", item.category],
              ["PIC", item.owner],
              ["Manajer", item.manager_name],
              ["Dikirim oleh", item.sender],
              ["Waktu kirim", date(item.created_at)],
            ].map(([key, value]) => (
              <div key={key}>
                <dt>{key}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <div>
            <h3>Persetujuan awal</h3>
            <p>
              {item.evidence.reference ||
                item.evidence.approvalChain
                  ?.filter((a) => a.status === "APPROVED")
                  .map((a) => a.actorId + " · " + a.evidenceRef)
                  .join(" / ")}
            </p>
          </div>
          <div>
            <h3>Dokumen dan lampiran</h3>
            {item.files.map((f) => (
              <a
                key={f.id}
                className="file"
                href={"/api/files/" + f.id}
                download
              >
                <FileText />
                {f.ordinal}. {f.filename}
                <Download className="ml-auto" />
              </a>
            ))}
          </div>
          {reviewer && !item.reason && (
            <section className="book">
              <h3>Buku proposal</h3>
              {!book ? (
                <>
                  <p>
                    {item.verified
                      ? "Buka buku dan riwayat tinjauan."
                      : "Periksa seluruh halaman dan lampiran sebelum mengonfirmasi."}
                  </p>
                  <button className="file" disabled={busy} onClick={openBook}>
                    <FileText />
                    {busy ? "Menyiapkan buku…" : "Buka buku PDF"}
                  </button>
                </>
              ) : (
                <>
                  <p>
                    {book.pages} halaman · Revisi {item.revision_no}
                  </p>
                  <ol>
                    {book.ranges.map(([first, last], i) => (
                      <li key={item.files[i].id}>
                        Hal. {first === last ? first : first + "–" + last} ·{" "}
                        {item.files[i].filename}
                      </li>
                    ))}
                  </ol>
                  {navigator.pdfViewerEnabled ? (
                    <iframe src={book.url} title="Pratinjau buku proposal" />
                  ) : (
                    <p className="book-notice">
                      Pratinjau tidak tersedia di browser ini. Unduh dan periksa
                      buku PDF sebelum mengonfirmasi.
                    </p>
                  )}
                  <a
                    href={book.url}
                    onClick={() => setDownloaded(true)}
                    download={label(item) + "-r" + item.revision_no + ".pdf"}
                  >
                    <Download />
                    Unduh buku PDF
                  </a>
                  <details>
                    <summary>SHA-256 buku</summary>
                    <code>{book.hash}</code>
                  </details>
                </>
              )}
              {error && <p role="alert">{error}</p>}
            </section>
          )}
          <div>
            <h3>Riwayat</h3>
            {item.history.map((h) => (
              <div key={h.event} className="timeline">
                <strong>
                  {h.event === "SUBMITTED" ? "Dikirim" : "Diverifikasi"} oleh{" "}
                  {h.name}
                </strong>
                <p>
                  {h.actor} · {date(h.happened_at)}
                  {h.event === "VERIFIED" &&
                    (h.book_hash
                      ? " · PDF " + h.book_hash.slice(0, 12)
                      : " · G1 tanpa buku")}
                </p>
              </div>
            ))}
          </div>
          {canVerify &&
            !item.forwarded &&
            !item.reason &&
            item.channel === "MANUAL" && (
              <details>
                <summary>Minta koreksi berkas</summary>
                <form
                  className="stack"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setBusy(true);
                    setError("");
                    try {
                      await api("proposals/" + item.id + "/correction", {
                        revision: item.revision,
                        reason: new FormData(e.currentTarget).get("reason"),
                      });
                      finish("Koreksi diminta. Verifikasi baru diperlukan.");
                    } catch (err) {
                      setError(errorText(err));
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  <label>
                    Alasan koreksi
                    <input required maxLength={500} name="reason" />
                  </label>
                  <button disabled={busy} className="secondary">
                    Kirim permintaan koreksi
                  </button>
                </form>
              </details>
            )}
          {canVerify && !item.reason && !item.verified && (
            <>
              <label className="row">
                <input
                  type="checkbox"
                  disabled={!ready || busy}
                  checked={checked}
                  onChange={(e) => setChecked(e.target.checked)}
                />
                Saya sudah memeriksa PIC, Manajer, bukti persetujuan,
                kelengkapan dan urutan halaman buku PDF.
              </label>
              <button
                className="primary"
                disabled={!ready || !checked || busy}
                onClick={async () => {
                  if (!ready || !book) return;
                  setBusy(true);
                  try {
                    await api("proposals/" + item.id + "/verify", {
                      revision: item.revision,
                      confirmed: true,
                      bookHash: book.hash,
                    });
                    finish("Verifikasi Sekretaris tercatat.");
                  } catch (e) {
                    setError(errorText(e));
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <FileCheck2 />
                Verifikasi proposal
              </button>
            </>
          )}
        </div>
      )}
    </Sheet>
  );
}
