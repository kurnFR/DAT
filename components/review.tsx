"use client";
import { useEffect, useState, useRef } from "react";
import { CheckCircle2, FileText, Clock3, Download } from "lucide-react";
import { Detail, date, errorText, label, api } from "../lib/client";

import { QuestionButton } from "./questions";
import { Correction } from "./correction";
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

  const reviewer =
    canVerify || ["DIRECTOR", "RECORDER", "CONTROL"].includes(user.role);
  const [wide, setWide] = useState(false);
  const direct = user.role === "DIRECTOR" && !item.reason;
  const [busy, setBusy] = useState(direct),
    [error, setError] = useState("");
  const [book, setBook] = useState<{
    url: string;
    hash: string;
    pages: number;
    ranges: [number, number][];
  }>();

  useEffect(
    () => () => {
      if (book) URL.revokeObjectURL(book.url);
    },
    [book],
  );
  useEffect(() => {
    if (!direct) return;
    const controller = new AbortController();
    void openBook(controller.signal);
    return () => controller.abort();
  }, [direct, item.revision]);
  async function openBook(signal?: AbortSignal) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/proposals/" + item.id + "/book", {
        method: "POST",
        signal,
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
      if (signal?.aborted) return;
      setBook({
        url: URL.createObjectURL(
          new Blob([bytes], { type: "application/pdf" }),
        ),
        hash,
        ranges,
        pages: Number(response.headers.get("X-Book-Pages")),
      });
    } catch (e) {
      if (!signal?.aborted) setError(errorText(e));
    } finally {
      if (!signal?.aborted) setBusy(false);
    }
  }
  const details = (
    <>
      {item.overview && (
        <section className="book">
          <h3>Administrator · Hanya baca</h3>
          {item.overview.book && (
            <a download href={"/api/admin/book/" + item.revision}>
              <Download />
              Unduh buku PDF
            </a>
          )}
          {item.distribution?.stamped && item.outcome === "APPROVED" && (
            <a download href={"/api/admin/final/" + item.revision}>
              <Download />
              Unduh hasil persetujuan
            </a>
          )}
          {item.overview.reason && (
            <p>Alasan Direktur · {item.overview.reason}</p>
          )}
          {item.overview.events?.map((ev, i) => (
            <div className="timeline" key={i}>
              <strong>
                {
                  (
                    {
                      RECEIVED: "Diterima",
                      PRINTED: "Cetak diminta",
                      FORWARDED: "Diteruskan",
                      DECIDED: "Diputuskan",
                      REVOKED: "Dicabut",
                    } as Record<string, string>
                  )[ev.event]
                }{" "}
                · {ev.actor}
              </strong>
              <p>{date(ev.at)}</p>
            </div>
          ))}
        </section>
      )}
      <Distribution
        item={item}
        secretary={canVerify}
        resubmit={correct}
        finish={finish}
      />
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
      <ProposalFacts item={item} />
      {canVerify && (
        <Correction
          item={item}
          busy={busy}
          submit={async (reason, template) => {
            setBusy(true);
            setError("");
            try {
              await api("proposals/" + item.id + "/correction", {
                template,
                revision: item.revision,
                reason,
              });
              finish("Koreksi diminta. Verifikasi baru diperlukan.");
            } catch (e) {
              setError(errorText(e));
            } finally {
              setBusy(false);
            }
          }}
        />
      )}
      <div>
        <h3>Dokumen dan lampiran</h3>
        {item.files.map((f) => (
          <a key={f.id} className="file" href={"/api/files/" + f.id} download>
            <FileText />
            {f.ordinal}. {f.filename}
            <Download className="ml-auto" />
          </a>
        ))}
      </div>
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
    </>
  );
  return (
    <Sheet
      className={
        direct || wide ? "review-sheet director-sheet" : "review-sheet"
      }
      title={item.title}
      subtitle={label(item) + " / Revisi " + item.revision_no}
      close={async () => {
        if (!flush.current || (await flush.current())) close();
      }}
    >
      {book ? (
        <Workspace
          onWide={setWide}
          item={item}
          user={user}
          book={book}
          facts={
            direct ? (
              <div className="stack">{details}</div>
            ) : (
              <ProposalFacts item={item} />
            )
          }
          finish={finish}
          flush={flush}
        />
      ) : direct && busy ? (
        <p className="reader-loading" role="status">
          Menyiapkan buku PDF…
        </p>
      ) : (
        <div className="stack">
          <div className="row justify-between">
            <Status
              done={item.verified}
              correcting={!!item.reason}
              item={item}
            />
            {reviewer && !item.reason && (
              <button
                className="primary"
                disabled={busy}
                onClick={() => void openBook()}
              >
                <FileText />
                {busy ? "Menyiapkan buku…" : "Buka buku PDF"}
              </button>
            )}
          </div>
          {!!item.clarification_count &&
            ["SECRETARY", "PIC", "MANAGER"].includes(user.role) && (
              <QuestionButton item={item} role={user.role} />
            )}
          {error && <p role="alert">{error}</p>}
          {details}
        </div>
      )}
    </Sheet>
  );
}

export function ProposalFacts({
  item,
}: {
  item: Pick<
    Detail,
    | "number"
    | "category"
    | "owner"
    | "manager_name"
    | "sender"
    | "created_at"
    | "evidence"
  >;
}) {
  return (
    <>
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
    </>
  );
}
