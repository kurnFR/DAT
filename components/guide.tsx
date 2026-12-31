"use client";
import * as Dialog from "@radix-ui/react-dialog";
import { useState } from "react";
import {
  BookOpen,
  MousePointer2,
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  CirclePlay,
  CloudUpload,
  Download,
  X,
} from "lucide-react";
import { roles } from "../lib/client";
import { useDemoPicker, useStandalone } from "./environment";
import { ScreenGuide } from "./screen-guide";
import { GuidePreview } from "./guide-preview";
import { guideSteps, type Route } from "./guide-steps";

export function inboxHint(role: string, canUpload: boolean) {
  if (role === "MANAGER")
    return "Sebagai Manajer, Anda memantau proposal PIC yang ditugaskan kepada Anda. Unggah manual dilakukan oleh PIC atau Sekretaris melalui Proposal baru.";
  if (role === "ADMIN")
    return "Di Manajemen akses, pilih Tambah pegawai. Buat Manajer, lalu PIC dan pilih Manajernya. Tambahkan Sekretaris dan Direktur pribadi di departemen yang sama.";
  if (role === "PIC" || role === "SECRETARY") {
    if (!canUpload)
      return "Proposal baru belum tersedia. Minta Administrator menghubungkan PIC dengan Manajer aktif di departemen ini.";
    return role === "PIC"
      ? "Klik Proposal baru untuk mengunggah berkas. Pilih Kirim proposal agar Sekretaris dapat memeriksanya."
      : "Pengajuan PIC di departemen Anda muncul di sini. Untuk mengunggah atas nama PIC, klik Proposal baru.";
  }
  if (role === "DIRECTOR")
    return "Proposal muncul setelah Sekretaris mengonfirmasi penerusan. Klik proposal untuk langsung membuka buku PDF. Pilih keputusan di bilah bawah, lalu pilih Ya atau Tidak di dialog.";
  if (role === "RECORDER")
    return "Pencatatan keputusan kertas memerlukan permintaan cetak dari Sekretaris dan dokumen keputusan yang sudah kembali.";
  if (role === "CONTROL")
    return "Proposal yang disetujui Direktur akan muncul di sini untuk pemeriksaan bukti.";
  return "Ikuti perjalanan proposal dari pengajuan hingga hasilnya tersedia.";
}

export function GuideButton({
  role,
  canUpload = false,
  inline = false,
}: {
  role: string;
  canUpload?: boolean;
  inline?: boolean;
}) {
  const local = useStandalone();
  const preview = role === "PREVIEW";
  const picker = useDemoPicker();
  const [screen, showScreen] = useState(false);
  const [route, choose] = useState<Route>();
  const [index, move] = useState(0);
  const steps = route ? guideSteps(route, local) : [];
  const step = steps[index];
  const last = index === steps.length - 1;
  function start(path?: Route) {
    showScreen(false);
    choose(path);
    move(0);
  }
  function back() {
    if (index) move(index - 1);
    else start();
  }
  return (
    <Dialog.Root
      onOpenChange={(open) => {
        if (open) start();
      }}
    >
      <Dialog.Trigger
        title={!preview && !inline ? "Panduan" : undefined}
        className={inline ? "guide-inline" : "secondary guide-button"}
      >
        {preview ? (
          <>
            <CirclePlay />
            {picker ? "Panduan interaktif" : "Coba simulasi tanpa masuk"}
          </>
        ) : inline ? (
          <>
            <CirclePlay />
            Coba simulasi proposal
          </>
        ) : (
          <>
            <BookOpen />
            Panduan
          </>
        )}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay
          className={screen ? "guide-overlay guide-clear" : "guide-overlay"}
        />
        {screen ? (
          <ScreenGuide hint={inboxHint(role, canUpload)} menu={() => start()} />
        ) : (
          <Dialog.Content
            className={"guide-dialog" + (route ? " guide-running" : "")}
            onPointerDownOutside={(e) => e.preventDefault()}
            onKeyDown={(e) => {
              if (!route || e.altKey || e.ctrlKey || e.metaKey) return;
              if (e.key === "ArrowLeft") back();
              if (e.key === "ArrowRight" && !last) move(index + 1);
            }}
          >
            <div className="guide-bar row justify-between">
              <Dialog.Title className="row">
                <BookOpen />
                {route
                  ? route === "manual"
                    ? "Simulasi manual"
                    : "Simulasi CORE"
                  : "Panduan proposal"}
              </Dialog.Title>
              <Dialog.Close className="icon" aria-label="Tutup panduan">
                <X />
              </Dialog.Close>
            </div>
            {route ? (
              <div className="guide-body">
                <GuidePreview step={step} route={route} />
                <div className="guide-card">
                  <div className="guide-progress">
                    <div
                      style={{
                        transform: `scaleX(${(index + 1) / steps.length})`,
                      }}
                    />
                  </div>
                  <div
                    className="guide-copy"
                    ref={(node) => {
                      if (node) node.scrollTop = 0;
                    }}
                    aria-live="polite"
                    aria-atomic="true"
                  >
                    <div className="row justify-between">
                      <strong>{step.role}</strong>
                      <span>
                        {index + 1} / {steps.length}
                      </span>
                    </div>
                    <h2 key={index}>{step.title}</h2>
                    <Dialog.Description>{step.text}</Dialog.Description>
                  </div>
                  <div className="guide-controls row justify-between">
                    <button onClick={back}>
                      <ChevronLeft />
                      {index ? "Kembali" : "Pilih jalur"}
                    </button>
                    {last ? (
                      <Dialog.Close className="primary">
                        <Check />
                        Selesai
                      </Dialog.Close>
                    ) : (
                      <button
                        className="primary"
                        onClick={() => move(index + 1)}
                      >
                        Selanjutnya
                        <ChevronRight />
                      </button>
                    )}
                  </div>
                  <button className="guide-switch" onClick={() => start()}>
                    {last ? "Coba jalur lain" : "Daftar panduan"}
                  </button>
                </div>
              </div>
            ) : (
              <div className="guide-menu stack">
                {!preview && (
                  <div>
                    <h3>{roles[role] || "Administrator"} · Akses Anda</h3>
                    <p>{inboxHint(role, canUpload)}</p>
                    <button
                      className="guide-this"
                      onClick={() => showScreen(true)}
                    >
                      <MousePointer2 />
                      Kenali halaman ini
                    </button>
                  </div>
                )}
                <div>
                  <h2>Pilih jalur pengajuan</h2>
                  <Dialog.Description>
                    Klik Selanjutnya untuk mengikuti sorotan dari satu peran ke
                    peran berikutnya. Data contoh tidak disimpan dan tidak ada
                    pesan yang dikirim.
                  </Dialog.Description>
                </div>
                <button
                  className="guide-option"
                  onClick={() => start("manual")}
                >
                  <CloudUpload />
                  <span>
                    Unggah manual
                    <small>
                      Dari berkas PIC atau Sekretaris sampai hasil dirilis
                    </small>
                  </span>
                  <ChevronRight />
                </button>
                <button className="guide-option" onClick={() => start("core")}>
                  <Building2 />
                  <span>
                    CORE · Simulasi
                    <small>
                      Contoh kiriman dari aplikasi pusat. Integrasi belum aktif.
                    </small>
                  </span>
                  <ChevronRight />
                </button>
                {!preview && (
                  <a
                    href={
                      local
                        ? "/contoh-proposal.pdf"
                        : "/api/samples/kontrak-1.pdf"
                    }
                    download
                  >
                    <Download />
                    Unduh PDF contoh untuk latihan manual
                  </a>
                )}
              </div>
            )}
          </Dialog.Content>
        )}
      </Dialog.Portal>
    </Dialog.Root>
  );
}
