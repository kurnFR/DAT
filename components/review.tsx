"use client";
import { useState } from "react";
import {
  CheckCircle2,
  FileCheck2,
  FileText,
  Clock3,
  Download,
} from "lucide-react";
import { Detail, date, errorText, label, api } from "../lib/client";

import { Sheet } from "./ui/dialog";
export function Status({ done }: { done: boolean }) {
  return (
    <span className={"pill " + (done ? "done" : "pending")}>
      {done ? <CheckCircle2 /> : <Clock3 />}
      {done ? "Terverifikasi" : "Perlu verifikasi"}
    </span>
  );
}
export function Review({
  item,
  canVerify,
  close,
  finish,
}: {
  item: Detail;
  canVerify: boolean;
  close: () => void;
  finish: (s: string) => void;
}) {
  const [checked, setChecked] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <Sheet
      title={item.title}
      subtitle={label(item) + " / Revisi " + item.revision_no}
      close={close}
    >
      <div className="stack">
        <Status done={item.verified} />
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
              </p>
            </div>
          ))}
        </div>
        {canVerify && !item.verified && (
          <>
            <label className="row">
              <input
                type="checkbox"
                checked={checked}
                onChange={(e) => setChecked(e.target.checked)}
              />
              Saya sudah memeriksa PIC, Manajer, bukti persetujuan, kelengkapan
              dan urutan dokumen.
            </label>
            {error && <p role="alert">{error}</p>}
            <button
              className="primary"
              disabled={!checked || busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await api("proposals/" + item.id + "/verify", {
                    revision: item.revision,
                    confirmed: true,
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
    </Sheet>
  );
}
