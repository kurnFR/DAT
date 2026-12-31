"use client";
import { useState, useEffect } from "react";
import { ArrowRight, Bell, Mail, MessageCircle, RefreshCw } from "lucide-react";
import { api, date, errorText } from "../lib/client";
import type { IntegrationStatus } from "../lib/integrations";
import type { Notice } from "../lib/notices";
import { Sheet } from "./ui/dialog";

const events = {
  SUBMITTED: "Proposal masuk untuk diperiksa.",
  REMINDER: "Periksa pengingat jadwal rilis di DAT.",
  CLARIFICATION: "Ada percakapan klarifikasi. Lihat riwayatnya di DAT.",
  CORRECTION: "Sekretaris meminta koreksi berkas.",
  FORWARDED: "Buku proposal siap ditinjau.",
  DECIDED: "Periksa tindak lanjut rilis di DAT.",
  DELIVERY: "Periksa pengiriman yang tertunda di DAT.",
  PUBLISHED: "Hasil resmi tersedia di DAT.",
};
function Cards({ items }: { items?: Notice[] }) {
  const [email, setEmail] = useState(false);
  const [sample, setSample] = useState<Notice["event"]>("PUBLISHED");
  const list = items ?? [
    { key: "", number: "DAT-00001", revision: 0, event: sample },
  ];
  return (
    <>
      <div className="tool-tabs" role="group" aria-label="Kanal pratinjau">
        <button aria-pressed={!email} onClick={() => setEmail(false)}>
          <MessageCircle />
          WhatsApp
        </button>
        <button aria-pressed={email} onClick={() => setEmail(true)}>
          <Mail />
          Email
        </button>
      </div>
      {!items && (
        <label>
          Contoh peristiwa
          <select
            value={sample}
            onChange={(e) => setSample(e.target.value as Notice["event"])}
          >
            {Object.entries(events).map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
      )}
      <small>
        Simulasi · Tidak ada pesan yang dikirim. Hanya akun penerima yang dapat
        membuka tautan saat pemberitahuan masih berlaku.
      </small>
      {!list.length && <p>Belum ada pemberitahuan untuk akun ini.</p>}
      {list.map((n) => (
        <article
          key={n.key}
          className={"notice-card " + (email ? "mail" : "chat")}
        >
          <small>
            {email
              ? "Kotak masuk · DAT · Uji lokal"
              : "DAT · WhatsApp simulasi"}
          </small>
          <strong>
            {email && "Pembaruan proposal · "}
            {n.number} · Revisi {n.revision}
          </strong>
          <p>{events[n.event]}</p>
          {n.key ? (
            <a
              href={"/?notice=" + n.key}
              aria-label={"Buka di DAT " + n.number}
            >
              Buka di DAT <ArrowRight size={17} />
            </a>
          ) : (
            <small>Contoh fiktif · Tautan dinonaktifkan</small>
          )}
        </article>
      ))}
    </>
  );
}

function NoticeList() {
  const [items, setItems] = useState<Notice[]>();
  const [error, setError] = useState("");
  useEffect(() => {
    void api<Notice[]>("notices")
      .then(setItems)
      .catch((e) => setError(errorText(e)));
  }, []);
  return (
    <div className="v2-center">
      {error ? (
        <p role="alert">{error}</p>
      ) : items ? (
        <Cards items={items} />
      ) : (
        <p role="status">Menyiapkan pratinjau…</p>
      )}
    </div>
  );
}
export function NoticeButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        data-guide="notices"
        title="Pratinjau notifikasi"
        className="secondary"
        onClick={() => setOpen(true)}
      >
        <Bell />
        Pratinjau notifikasi
      </button>
      {open && (
        <Sheet
          title="Pratinjau notifikasi"
          subtitle="Simulasi · Kotak masuk saya"
          className="v2-sheet"
          close={() => setOpen(false)}
        >
          <NoticeList />
        </Sheet>
      )}
    </>
  );
}

function Services({ data }: { data: IntegrationStatus }) {
  const local = data.mode === "standalone";
  const scanner = data.scanner;
  function service(
    title: string,
    status: string,
    hint: string,
    queue?: IntegrationStatus["mail"],
  ) {
    const label = queue?.failed && status === "Simulasi" ? "Gangguan" : status;
    return (
      <article className="service">
        <div>
          <strong>{title}</strong>
          <span data-status={label}>{label}</span>
        </div>
        <p>{hint}</p>
        {queue && (
          <small>
            {queue.waiting} menunggu · {queue.failed} perlu diperiksa
          </small>
        )}
      </article>
    );
  }
  return (
    <>
      <div className="service-grid">
        {service(
          "OCR lokal",
          data.ocr ? "Terhubung" : "Gangguan",
          data.ocr
            ? "Tesseract membaca PDF contoh. Sorotan dan kutipan berasal dari teks dokumen."
            : "AI UNAVAILABLE · Periksa isi buku secara manual.",
        )}
        {service(
          "Pemindai berkas",
          scanner === "simulation"
            ? "Simulasi"
            : scanner === "ready"
              ? "Terhubung"
              : "Gangguan",
          {
            simulation: "Pemindai latihan khusus berkas contoh.",
            ready: "ClamAV merespons dengan definisi mutakhir.",
            outdated:
              "Definisi ClamAV tidak mutakhir. Unggahan masuk karantina.",
            unavailable:
              "ClamAV tidak merespons dengan benar. Unggahan masuk karantina.",
          }[scanner],
        )}
        {service(
          "API CORE",
          local ? "Belum terhubung" : "Simulasi",
          local
            ? "Pengajuan manual tersedia. Integrasi CORE menunggu API."
            : "Sumber dan konfirmasi penerimaan (ACK) disimulasikan di DAT.",
          local ? undefined : data.source,
        )}
        {service(
          "WhatsApp",
          local
            ? "Belum terhubung"
            : data.whatsappPaused
              ? "Dijeda"
              : "Simulasi",
          local
            ? "Gateway perusahaan belum tersedia."
            : data.whatsappPaused
              ? "Pengiriman simulasi dijeda oleh operator. Antrean tetap tersimpan."
              : "Pesan latihan disimpan di DAT. Pengiriman mengikuti izin penerima.",
          local ? undefined : data.whatsapp,
        )}
        {service(
          "Email",
          local ? "Simulasi" : "Belum terhubung",
          local
            ? "Kotak surat uji lokal. Status berdasarkan antrean email."
            : "Hanya pratinjau kartu yang tersedia.",
          local ? data.mail : undefined,
        )}
        {service(
          "AI generatif",
          "Belum terhubung",
          "Tanya AI memakai pencarian kutipan lokal. Model generatif belum diaktifkan.",
        )}
        {service(
          "Tanda tangan PSrE",
          "Belum terhubung",
          "Paraf dan stempel internal belum tersertifikasi.",
        )}
        {service(
          "Database",
          "Terhubung",
          "Data antrean lokal dapat dibaca. Status cadangan diperiksa secara terpisah.",
        )}
      </div>
      <small>
        Antrean {local ? "seluruh instalasi lokal" : "departemen ini"} ·
        Gangguan pengiriman mencakup percobaan ulang dan pekerjaan yang perlu
        ditinjau.
      </small>
    </>
  );
}

export function Integrations() {
  const [data, setData] = useState<IntegrationStatus>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function load() {
    setBusy(true);
    setError("");
    try {
      setData(await api<IntegrationStatus>("integration-status"));
    } catch (e) {
      setData(undefined);
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    void load();
  }, []);
  return (
    <section className="v2-center">
      <div className="row justify-between flex-wrap">
        <div>
          <h3>Layanan dan antrean</h3>
          <small aria-live="polite">
            {busy
              ? "Memeriksa layanan lokal…"
              : data
                ? "Diperiksa " + date(data.checkedAt)
                : "Status belum tersedia"}
          </small>
        </div>
        <button
          disabled={busy}
          onClick={() => void load()}
          className="secondary"
        >
          <RefreshCw />
          Periksa lagi
        </button>
      </div>
      <p className="service-note">
        Pengiriman eksternal dinonaktifkan. Uji OCR memakai PDF contoh dan
        hasilnya disimpan hingga 30 detik.
      </p>
      {error && <p role="alert">{error}</p>}
      {data && <Services data={data} />}
      <details>
        <summary>Contoh kartu notifikasi</summary>
        <div className="v2-center">
          <Cards />
        </div>
      </details>
    </section>
  );
}
