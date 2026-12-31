import { useStandalone } from "./environment";
import { useLayoutEffect, useRef } from "react";
import {
  Building2,
  CloudUpload,
  Download,
  FileCheck2,
  FileText,
  Printer,
  RefreshCw,
  Send,
  Highlighter,
} from "lucide-react";
import { type Item, label } from "../lib/client";
import { ProposalFields } from "./editor";
import { ProposalFacts, Status } from "./review";
import { NewProposal, ProposalRow } from "./proposal-row";
import { ForwardPrompt } from "./forward-prompt";
import { outcomes } from "./workspace";
import { type Route, type guideSteps } from "./guide-steps";

type Step = ReturnType<typeof guideSteps>[number];
const pic = {
  id: "PIC-DEMO",
  name: "Nadia Putri",
  manager: "MGR-DEMO",
  managerName: "Arif Wijaya",
};
const example: Item = {
  id: "demo",
  seq: "42",
  title: "Pengadaan etalase toko",
  number: "ETL-012",
  category: "Pengadaan",
  revision: "demo",
  revision_no: 0,
  snapshot_no: 0,
  reason: null,
  pic: pic.id,
  manager: pic.manager,
  owner: pic.name,
  manager_name: pic.managerName,
  channel: "MANUAL",
  verified: false,
  received: false,
  forwarded: false,
  outcome: null,
  alerted: false,
  file_count: 1,
  created_at: "2027-01-12T03:00:00Z",
  sender: pic.name,
};

function PageSample() {
  return (
    <div className="guide-paper">
      <small>CONTOH · HALAMAN 1 / 1</small>
      <h3>DAT / PROGRAM ETALASE</h3>
      <p>
        <mark>Total Rp12.000.000</mark>
      </p>
      <p>
        <mark>Tanggal 12 Januari 2027</mark>
      </p>
      <p>
        <mark>Klausul pembayaran 14 hari</mark>
      </p>
    </div>
  );
}

// Only presentation components are shared. No session, API calls or live form handlers.
function Scene({ step, route }: { step: Step; route: Route }) {
  const local = useStandalone();
  const { stage, target, role } = step;
  const manual = route === "manual";
  const director = role === "Direktur pribadi";
  const item = manual
    ? example
    : {
        ...example,
        seq: "43",
        channel: "SOURCE",
        number: "CORE-008",
        sender: "Aplikasi pusat",
      };
  const reference = "BA-ETL-012";
  const facts = {
    ...item,
    evidence: manual
      ? { reference }
      : {
          approvalChain: [
            { actorId: pic.id, status: "APPROVED", evidenceRef: "AP-01" },
            { actorId: pic.manager, status: "APPROVED", evidenceRef: "AP-02" },
          ],
        },
  };
  const file = (
    <div className="file row">
      <FileText />
      1. {local ? "contoh-proposal.pdf" : "kontrak-1.pdf"}
    </div>
  );
  if (target === "confirmForward")
    return (
      <div className="forward-preview">
        <div className="forward-popup">
          <ForwardPrompt
            preview
            reference={label(item) + " / Revisi 0"}
            title={item.title}
            aiStatus="READY"
          />
          <div className="forward-actions">
            <button className="secondary">Tidak</button>
            <button className="primary" data-guide="confirmForward">
              Ya
            </button>
          </div>
        </div>
      </div>
    );
  if (stage === "inbox" || stage === "verified")
    return (
      <div className="guide-inbox">
        <div className="row justify-between flex-wrap">
          <h2>Kotak masuk</h2>
          {target === "new" && <NewProposal />}
        </div>
        <div className="panel">
          <div className="tools row">
            <input placeholder="Cari judul, nomor, atau PIC" readOnly />
            <select defaultValue={item.channel}>
              <option value={item.channel}>
                {manual ? "Manual" : "Aplikasi pusat"}
              </option>
            </select>
            <button className="secondary">
              <RefreshCw />
            </button>
          </div>
          {target === "new" ? (
            <div className="empty">
              <h3>Belum ada proposal</h3>
            </div>
          ) : (
            <ProposalRow
              item={{
                ...item,
                verified: stage === "verified" || director,
                forwarded: director,
              }}
            />
          )}
        </div>
      </div>
    );
  const note =
    "Nilai sesuai anggaran. Perhatikan jangka waktu pembayaran 14 hari.";
  return (
    <div className="sheet guide-sheet stack">
      <div>
        <div className="eyebrow">
          {stage === "editor" ? "Unggah manual" : label(item) + " / Revisi 0"}
        </div>
        <h2>{stage === "editor" ? "Proposal baru" : item.title}</h2>
      </div>
      {stage === "editor" && (
        <>
          <ProposalFields
            fields={{
              title: item.title,
              number: item.number,
              category: item.category,
              pic: pic.id,
              manager: pic.manager,
              evidence: reference,
            }}
            people={[pic]}
            change={() => {}}
          />
          <strong>Berkas proposal</strong>
          <button className="upload" data-guide="upload">
            <CloudUpload />
            Pilih berkas
          </button>
          {target === "send" && file}
          <div className="row flex-wrap">
            <button className="secondary">Simpan draf</button>
            <button className="primary" data-guide="send">
              Kirim proposal
            </button>
          </div>
        </>
      )}
      {stage === "source" && (
        <>
          <div data-guide="source" className="guide-box">
            <h3 className="row">
              <Building2 />
              CORE · {item.number}
            </h3>
            Persetujuan PIC dan Manajer lengkap
          </div>
          <ProposalFacts item={facts} />
          <div data-guide="import" className="guide-box">
            <strong>Dokumen dan lampiran</strong>
            {file}
            <p>1 berkas diterima · Pemeriksaan simulasi</p>
          </div>
        </>
      )}
      {stage === "review" && (
        <>
          <Status done={false} />
          {target === "receive" && (
            <p data-guide="receive">
              Penerimaan tercatat saat verifikasi atau pengiriman permintaan
              koreksi.
            </p>
          )}
          <ProposalFacts item={facts} />
          <div>
            <h3>Dokumen dan lampiran</h3>
            {file}
          </div>
          <section className="book">
            <h3>Buku proposal</h3>
            {target === "book" || target === "receive" ? (
              <button className="file" data-guide="book">
                <FileText />
                Buka buku PDF
              </button>
            ) : (
              <PageSample />
            )}
          </section>
          {manual && <strong>Minta koreksi berkas</strong>}
          <label className="row" data-guide="check">
            <input type="checkbox" readOnly checked={target === "verify"} />
            Saya sudah memeriksa PIC, Manajer, bukti persetujuan, kelengkapan
            dan urutan halaman buku PDF.
          </label>
          <button
            className="primary"
            disabled={target !== "verify"}
            data-guide="verify"
          >
            <FileCheck2 />
            Verifikasi proposal
          </button>
        </>
      )}
      {stage === "desk" && (
        <>
          <div className="row">
            <strong>Hal. 1 / 1</strong>
            <Highlighter />
            Stabilo
          </div>
          <PageSample />
          <div className="auto-highlights">
            <label>
              <input type="checkbox" checked readOnly />
              Sorotan otomatis (3)
            </label>
            <button>Telusuri</button>
          </div>
          <section data-guide="notes" className="guide-box">
            <h3>{director ? "Catatan Sekretaris" : "Catatan tinjauan"}</h3>
            {director ? (
              <p>{note}</p>
            ) : (
              <>
                <textarea readOnly value={note} />
                <div className="row justify-between">
                  <small>Draf tersimpan</small>
                  <button>Simpan draf</button>
                </div>
              </>
            )}
          </section>
          <div className="row justify-between review-heading">
            <h3>
              {director ? "Keputusan Direktur" : "Pemeriksaan Sekretaris"}
            </h3>
            {!director && (
              <button
                className="icon print-book"
                aria-label="Cetak buku PDF"
                data-guide="print"
              >
                <Printer />
              </button>
            )}
          </div>
          {director ? (
            target === "approve" ? (
              <div className="row flex-wrap">
                {Object.entries(outcomes).map(([key, name]) => (
                  <button
                    key={key}
                    data-guide={key === "APPROVED" ? "approve" : undefined}
                    className={key === "APPROVED" ? "primary" : "secondary"}
                  >
                    {name}
                  </button>
                ))}
              </div>
            ) : (
              <>
                <strong>Setujui proposal ini?</strong>
                <p>
                  {label(item)} / Revisi 0 · {item.title}
                </p>
                <label>
                  Alasan Direktur (opsional)
                  <textarea readOnly value="Sesuai anggaran." />
                </label>
                <div className="forward-actions">
                  <button className="secondary">Tidak</button>
                  <button className="primary" data-guide="decide">
                    Ya
                  </button>
                </div>
              </>
            )
          ) : (
            <button className="primary" data-guide="forward">
              Teruskan ke Direktur
            </button>
          )}
        </>
      )}
      {(stage === "release" || stage === "result") && (
        <>
          <div data-guide="ack">
            <Status
              done
              item={{
                ...item,
                outcome: "APPROVED",
                released_at: target === "ack" ? "demo" : undefined,
                completed_at: target === "result" ? "demo" : undefined,
              }}
            />
          </div>
          {stage === "release" ? (
            <>
              <h3>Distribusi hasil</h3>
              <p>
                {manual ? "Publikasi di DAT" : "Aplikasi pusat"} · Kebijakan v1
                · MANUAL
              </p>
              {target === "release" && (
                <button className="primary" data-guide="release">
                  <Send />
                  Rilis hasil
                </button>
              )}
              {target === "publish" && (
                <>
                  <h3>Rilis manual · {item.number}</h3>
                  <label>
                    Alasan untuk penerima (opsional)
                    <textarea readOnly value="Disetujui sesuai pengajuan." />
                  </label>
                  <button className="primary" data-guide="publish">
                    Konfirmasi rilis
                  </button>
                </>
              )}
            </>
          ) : (
            <div className="guide-box">
              <h3>Disetujui · Revisi 0</h3>
              <button data-guide="result">
                <Download />
                Unduh hasil persetujuan
              </button>
            </div>
          )}
          <ProposalFacts item={facts} />
        </>
      )}
    </div>
  );
}

export function GuidePreview({ step, route }: { step: Step; route: Route }) {
  const viewport = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const area = viewport.current!,
      light = ring.current!;
    const target = area.querySelector<HTMLElement>(
      '[data-guide="' + step.target + '"]',
    )!;
    function position() {
      const view = area.getBoundingClientRect();
      const rect = target.getBoundingClientRect();
      const y = rect.top - view.top + area.scrollTop;
      area.scrollTop = y + (rect.height - area.clientHeight) / 2;
      Object.assign(light.style, {
        top: y - 5 + "px",
        left: rect.left - view.left - 5 + "px",
        width: rect.width + 10 + "px",
        height: rect.height + 10 + "px",
      });
    }
    position();
    const observer = new ResizeObserver(position);
    observer.observe(area);
    observer.observe(target);
    observer.observe(area.firstElementChild!);
    return () => observer.disconnect();
  }, [step.target, step.stage, route]);
  return (
    <div className="guide-viewport" ref={viewport} inert>
      <Scene step={step} route={route} />
      <div ref={ring} className="guide-ring" />
    </div>
  );
}
