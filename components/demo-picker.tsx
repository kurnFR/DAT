"use client";
import { useState } from "react";
import {
  BookOpenCheck,
  BriefcaseBusiness,
  ChartColumn,
  ChevronRight,
  FilePenLine,
  Files,
  Inbox,
  Layers,
  LoaderCircle,
  Printer,
  ScanSearch,
  ShieldCheck,
  Lightbulb,
} from "lucide-react";
import { demoRoles } from "../lib/demo-accounts";
import { api, errorText } from "../lib/client";
import { Selection } from "./ui/selection";
import { GuideButton } from "./guide";

const options = {
  SECRETARY: [
    Inbox,
    "Sekretaris",
    "Verifikasi berkas dan teruskan ke Direktur.",
  ],
  PIC: [FilePenLine, "PIC", "Unggah proposal dan pantau hasilnya."],
  MANAGER: [
    BriefcaseBusiness,
    "Manajer",
    "Pantau proposal dari PIC dalam tim.",
  ],
  DIRECTOR: [BookOpenCheck, "Direktur", "Tinjau buku dan berikan keputusan."],
  RECORDER: [Printer, "Pencatat kertas", "Catat keputusan dari dokumen cetak."],
  CONTROL: [
    ShieldCheck,
    "Pengendali bukti",
    "Periksa bukti persetujuan dan statusnya.",
  ],
  LEAD: [
    ChartColumn,
    "Kepala departemen",
    "Lihat ringkasan kinerja departemen.",
  ],
  AUDITOR: [ScanSearch, "Auditor", "Tinjau laporan sesuai akses audit."],
  PIC2: [Files, "PIC kedua", "Coba pengajuan dengan pemilik berbeda."],
} as const;

export function DemoPicker({
  reload,
  initialTeam,
  error,
}: {
  reload: () => Promise<void>;
  initialTeam: string;
  error: string;
}) {
  const [team, setTeam] = useState(initialTeam === "B" ? "B" : "A");
  const [pending, setPending] = useState("");
  const [notice, fail] = useState("");
  async function choose(id: string) {
    if (pending) return;
    setPending(id);
    fail("");
    try {
      await api("demo/start", { id });
      await reload();
    } catch (e) {
      fail(errorText(e));
    } finally {
      setPending("");
    }
  }
  return (
    <div className="demo-picker">
      <nav>
        <div className="wrap row justify-between">
          <div className="brand row">
            <span>
              <Layers />
            </span>
            DAT
          </div>
          <span className="demo-badge row">
            <span className="dot" />
            Demo lokal
          </span>
          <GuideButton role="PREVIEW" />
        </div>
      </nav>
      <main className="wrap">
        <div className="demo-heading row justify-between">
          <div>
            <h1>Pilih peran demo</h1>
            <p>Buka ruang kerja tanpa kata sandi.</p>
          </div>
          <div
            className="demo-teams row"
            role="group"
            aria-label="Departemen demo"
          >
            <Selection value={team} />
            {(["A", "B"] as const).map((id) => (
              <button
                key={id}
                disabled={!!pending}
                aria-pressed={id === team}
                onClick={() => {
                  setTeam(id);
                  fail("");
                }}
              >
                {id === "A" ? "Komersial" : "Operasional"}
                <span>{id}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="demo-tip row" aria-live="polite">
          <Lightbulb />
          <span>
            {team === "A" ? (
              <>
                Pilih <strong>Sekretaris</strong> untuk 12 proposal latihan.
              </>
            ) : (
              "Coba alur di departemen terpisah."
            )}
          </span>
        </div>
        {(notice || error) && <p role="alert">{notice || error}</p>}
        <div className="demo-roles">
          {demoRoles.map((name) => {
            const [Icon, title, description] = options[name];
            const id = name + "-" + team;
            return (
              <button
                className="demo-role"
                key={name}
                disabled={!!pending}
                aria-busy={pending === id}
                data-account={id}
                aria-label={title + " · " + id}
                onClick={() => void choose(id)}
              >
                <span className="demo-symbol">
                  <Icon />
                </span>
                <span>
                  <strong>{title}</strong>
                  <small key={id}>{id}</small>
                  <span className="demo-desc">{description}</span>
                </span>
                {pending === id ? (
                  <LoaderCircle className="animate-spin" />
                ) : (
                  <ChevronRight />
                )}
              </button>
            );
          })}
        </div>
        <p className="demo-note">
          Gunakan <strong>Ganti peran</strong> untuk mencoba akun lain.
          Perubahan proposal tersimpan di demo dan dapat dilihat pengguna demo
          lain.
        </p>
      </main>
    </div>
  );
}
