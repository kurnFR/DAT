import { useLayoutEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Check, ChevronLeft, ChevronRight, X } from "lucide-react";

function screenSteps(hint: string) {
  const options = [
    ["nav .profile", "Peran dan departemen", hint],
    [
      "nav [data-guide=dashboard]",
      "Dashboard",
      "Buka Dashboard untuk melihat laporan sesuai hak akses Anda.",
    ],
    [
      "nav [data-guide=inbox]",
      "Kotak masuk",
      "Buka Kotak masuk untuk melihat proposal sesuai peran. Pilih baris proposal untuk membaca rinciannya.",
    ],
    [
      "main [data-guide=notices]",
      "Pratinjau notifikasi",
      "Pilih WhatsApp atau Email untuk melihat contoh pesan bagi akun Anda. Klik Buka di DAT untuk membaca proposal. Pratinjau tidak mengirim pesan atau mencatat keputusan.",
    ],
    [
      "main [data-guide=v2], main [data-section='Settings Center']",
      "Periksa layanan DAT",
      "Buka pengaturan ini lalu pilih Integrasi. Klik Periksa lagi untuk memeriksa OCR, pemindai dan antrean. Buka Contoh kartu notifikasi untuk mencoba pesan fiktif.",
    ],
    [
      "main [data-section='Tema aplikasi']",
      "Tema aplikasi",
      "Pilih seluruh aplikasi atau satu departemen. Coba tema, tentukan apakah pengguna boleh menggantinya, isi alasan lalu klik Simpan tema.",
    ],
    [
      "nav [aria-label=Tampilan]",
      "Tampilan pribadi",
      "Buka Tampilan untuk mencoba tema dan kecerahan. Klik Simpan tampilan untuk menyimpan pilihan atau tutup untuk membatalkan.",
    ],
    [
      "main [data-guide=new]",
      "Mulai unggah manual",
      "Klik Proposal baru, isi data pengajuan dan referensi persetujuan awal, lalu klik Pilih berkas. Panduan Unggah manual menyediakan contoh lengkap.",
    ],
    [
      "nav [data-guide=drafts]",
      "Lanjutkan draf",
      "Klik Draf saya untuk melanjutkan proposal yang belum dikirim. Sekretaris baru menerima proposal setelah Anda memilih Kirim proposal.",
    ],
    [
      "main .stats",
      "Saring menurut status",
      "Pilih kartu status untuk menyaring daftar. Klik Semua proposal untuk menampilkan kembali semua status.",
    ],
    [
      "main input[aria-label='Cari proposal']",
      "Temukan proposal",
      "Ketik judul, nomor atau nama PIC. Kosongkan kolom ini untuk menghapus pencarian.",
    ],
    [
      "main select[aria-label='Jalur masuk']",
      "Filter jalur masuk",
      "Pilihan Manual menampilkan pengajuan yang sudah diunggah melalui DAT. Untuk mencoba kiriman aplikasi pusat, buka Panduan dan pilih CORE · Simulasi.",
    ],
    [
      "main [data-guide=queue]",
      "Pantau antrean",
      "Pilih tahap atau tenggat yang ingin diperiksa. Jika favorit aktif, beri nama pada kombinasi filter dan klik Simpan favorit. Pintasan keyboard bisa diaktifkan di sini.",
    ],
    [
      "main .tools button[aria-label='Muat ulang']",
      "Perbarui kotak masuk",
      "Klik Muat ulang untuk memeriksa pengajuan dan perubahan status terbaru. Periksa juga filter yang masih aktif.",
    ],
    [
      "main [data-guide=department]",
      "Siapkan departemen",
      "Tambahkan departemen bila belum ada. Tempatkan Manajer, PIC, Sekretaris dan Direktur pribadi dalam departemen yang sama.",
    ],
    [
      "main [data-guide=employee]",
      "Tambahkan pegawai",
      "Buat Manajer dahulu. Saat menambah PIC, pilih Manajernya. Tambahkan Sekretaris dan Direktur pribadi secara terpisah. Setiap pegawai perlu mengaktifkan akunnya.",
    ],
    [
      "main [data-section='Peran']",
      "Kelola peran",
      "Buka Peran lalu Tambah peran. Pilih akses dasar, simpan dan tetapkan peran khusus di tab Pegawai.",
    ],
    [
      "main [data-section='Proposal']",
      "Pantau seluruh proposal",
      "Pilih departemen atau cari nomor proposal. Buka baris untuk membaca rincian, keputusan dan dokumen. Akses ini dicatat.",
    ],
    [
      "main [data-section='AI & SOP']",
      "Atur tinjauan AI",
      "Pilih Tambah aturan, tentukan cakupan, jenis dan instruksi SOP. Aktifkan dan simpan. Buka ulang buku untuk melihat perubahan.",
    ],
    [
      "main [data-section='Email uji']",
      "Periksa email dan riwayat",
      "Pilih Email uji untuk memeriksa pemberitahuan lokal. Pilih Riwayat untuk melihat perubahan akses.",
    ],
    [
      "nav button[aria-label='Keluar']",
      "Keluar dari akun",
      "Gunakan Keluar sebelum berganti akun di peramban yang sama. Untuk melihat semua peran tanpa berganti akun, buka simulasi di Panduan.",
    ],
  ];
  return options.flatMap(([selector, title, text]) => {
    const element = document.querySelector<HTMLElement>(selector);
    return element?.offsetWidth ? [{ element, title, text }] : [];
  });
}

// The modal traps focus and intercepts clicks even inside the transparent highlight.
export function ScreenGuide({
  hint,
  menu,
}: {
  hint: string;
  menu: () => void;
}) {
  const [steps] = useState(() => screenSteps(hint));
  const [index, set] = useState(0);
  const step = steps[index];
  const light = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const top = window.scrollY;
    return () => window.scrollTo(0, top);
  }, []);
  useLayoutEffect(() => {
    const target = step.element;
    const card = panel.current!,
      ring = light.current!;
    function place() {
      const box = target.getBoundingClientRect();
      const room = window.innerHeight - card.offsetHeight - 32;
      window.scrollTo(0, window.scrollY + box.top - (room - box.height) / 2);
      const rect = target.getBoundingClientRect();
      Object.assign(ring.style, {
        left: rect.left - 4 + "px",
        top: Math.max(0, rect.top - 4) + "px",
        width: rect.width + 8 + "px",
        height: rect.height + 4 + Math.min(4, rect.top) + "px",
      });
      const below = rect.bottom + 18;
      const y =
        below + card.offsetHeight <= window.innerHeight - 8
          ? below
          : rect.top - card.offsetHeight - 18;
      card.style.top = Math.max(8, y) + "px";
      card.style.left =
        Math.max(
          8,
          Math.min(
            window.innerWidth - card.offsetWidth - 8,
            rect.left + (rect.width - card.offsetWidth) / 2,
          ),
        ) + "px";
    }
    place();
    const observer = new ResizeObserver(place);
    observer.observe(card);
    observer.observe(target);
    window.addEventListener("resize", place);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", place);
    };
  }, [step]);
  function back() {
    if (index) set(index - 1);
    else menu();
  }
  const last = index === steps.length - 1;
  return (
    <Dialog.Content
      className="screen-guide"
      onKeyDown={(e) => {
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        if (e.key === "ArrowLeft") back();
        if (e.key === "ArrowRight" && !last) set(index + 1);
      }}
    >
      <div className="guide-ring" ref={light} />
      <div className="screen-panel" ref={panel}>
        <div className="row justify-between">
          <strong>
            Halaman ini · {index + 1} / {steps.length}
          </strong>
          <Dialog.Close className="icon" aria-label="Tutup panduan">
            <X />
          </Dialog.Close>
        </div>
        <div aria-live="polite" aria-atomic="true">
          <Dialog.Title>{step.title}</Dialog.Title>
          <Dialog.Description>{step.text}</Dialog.Description>
        </div>
        <div className="guide-controls row justify-between">
          <button onClick={back}>
            <ChevronLeft />
            {index ? "Kembali" : "Panduan"}
          </button>
          {last ? (
            <Dialog.Close className="primary">
              <Check />
              Selesai
            </Dialog.Close>
          ) : (
            <button className="primary" onClick={() => set(index + 1)}>
              Selanjutnya
              <ChevronRight />
            </button>
          )}
        </div>
      </div>
    </Dialog.Content>
  );
}
