export type Route = "manual" | "core";
type Stage =
  | "inbox"
  | "verified"
  | "editor"
  | "source"
  | "review"
  | "desk"
  | "release"
  | "result";
type Step = {
  role: string;
  stage: Stage;
  target: string;
  title: string;
  text: string;
};
const secretary = "Sekretaris";
const director = "Direktur pribadi";

export function guideSteps(route: Route, local: boolean): Step[] {
  const manual = route === "manual";
  const steps: Step[] = [];
  function add(
    role: string,
    stage: Stage,
    target: string,
    title: string,
    text: string,
  ) {
    steps.push({ role, stage, target, title, text });
  }
  if (manual) {
    add(
      "PIC",
      "inbox",
      "new",
      "Mulai pengajuan manual",
      "Di Kotak masuk, klik Proposal baru. PIC dapat mengajukan untuk dirinya. Sekretaris juga bisa mengunggah untuk PIC di departemennya. Menu Jalur masuk hanya menyaring daftar.",
    );
    add(
      "PIC",
      "editor",
      "title",
      "Isi identitas proposal",
      "Masukkan judul, nomor proposal dan kategori. Contoh ini memakai nomor ETL-012. DAT akan membuat nomor pelacakan terpisah saat proposal dikirim.",
    );
    add(
      "PIC",
      "editor",
      "person",
      "Periksa PIC dan Manajer",
      "Pilih PIC yang bertanggung jawab. DAT mengisi Manajer sesuai penugasan. Jika pasangan ini belum tersedia, minta Administrator memeriksa penugasan di departemen yang sama.",
    );
    add(
      "PIC",
      "editor",
      "evidence",
      "Cantumkan persetujuan awal",
      "Isi Referensi persetujuan awal dengan nomor bukti persetujuan PIC dan Manajer. Gunakan referensi fiktif untuk latihan lokal.",
    );
    add(
      "PIC",
      "editor",
      "upload",
      "Unggah dokumen utama",
      !local
        ? "Unduh kontrak-1.pdf dari bagian Berkas proposal. Klik Pilih berkas lalu pilih PDF tersebut. Demo hanya menerima berkas contoh yang tersedia di formulir."
        : "Klik Pilih berkas. Pilih PDF, JPG atau PNG, maksimal 5 berkas, masing-masing 2 MB dan total 100 halaman. Letakkan dokumen utama di urutan pertama, lalu lampiran.",
    );
    add(
      "PIC",
      "editor",
      "send",
      "Kirim ke Sekretaris",
      "Klik Kirim proposal. Setelah berkas lolos pemeriksaan, proposal muncul di Kotak masuk Sekretaris satu departemen. Simpan draf hanya menyimpan pekerjaan di Draf saya.",
    );
  } else {
    add(
      "Aplikasi pusat",
      "source",
      "source",
      "Pengajuan dari CORE",
      "Ini contoh data yang perlu dikirim CORE setelah persetujuan awal. Integrasi belum aktif. Di lingkungan lokal, gunakan jalur manual untuk mencoba pengajuan dengan berkas.",
    );
    add(
      "DAT",
      "source",
      "import",
      "Periksa data dari sumber",
      "Dalam simulasi, DAT menerima nomor referensi, PIC, Manajer, bukti persetujuan dan berkas. Setelah pemeriksaan, DAT menampilkan proposal di departemen tujuan tanpa unggah ulang.",
    );
  }
  add(
    secretary,
    "inbox",
    "record",
    "Buka proposal yang masuk",
    "Buka Kotak masuk, klik Muat ulang bila perlu, lalu pilih baris berstatus Perlu verifikasi. " +
      (manual
        ? "Pilih Manual di Jalur masuk untuk menyaring daftar." +
          (local ? " Pemberitahuan lokal masuk ke email uji." : "")
        : "Label Aplikasi pusat menandai kiriman dari CORE. Jangan membuat salinan manual."),
  );
  add(
    secretary,
    "review",
    "receive",
    "Periksa identitas pengajuan",
    "Cocokkan nomor, PIC, Manajer dan bukti awal. Membuka buku belum mencatat penerimaan.",
  );
  add(
    secretary,
    "review",
    "book",
    "Periksa buku dan lampiran",
    "Klik Buka buku PDF. Periksa urutan lampiran. Klik palet untuk memilih warna atau mengisi kode HEX. Pilih Kotak atau Lingkaran lalu tarik di halaman. Jika pratinjau tidak tersedia, klik Unduh buku PDF dan baca berkasnya.",
  );
  add(
    secretary,
    "review",
    "check",
    "Pastikan dokumen lengkap",
    (manual
      ? "Jika ada berkas yang salah, pilih Minta koreksi berkas, isi alasan dan kirim permintaan. "
      : "Bila data CORE tidak cocok, hentikan proses dan minta pengelola sumber memeriksanya. ") +
      "Centang pernyataan hanya jika pemeriksaan selesai.",
  );
  add(
    secretary,
    "review",
    "verify",
    "Simpan verifikasi",
    "Klik Verifikasi proposal. DAT mencatat pemeriksaan dan penerimaan. Buku tetap terbuka untuk dilanjutkan.",
  );
  add(
    secretary,
    "desk",
    "notes",
    "Tambahkan catatan tinjauan",
    "Klik Telusuri untuk berpindah antar sorotan otomatis. Untuk menulis di halaman, pilih Teks, ketuk posisi catatan, atur format lalu klik Terapkan teks. Jika AI tidak tersedia, periksa secara manual.",
  );
  add(
    secretary,
    "desk",
    "print",
    "Cetak buku jika perlu",
    "Untuk jalur kertas, klik ikon printer dan pilih Cetak di dialog peramban. DAT mencatat permintaan pertama meskipun dialog dibatalkan. Klik ikon lagi untuk mencetak ulang. Lewati langkah ini untuk jalur elektronik.",
  );
  add(
    secretary,
    "desk",
    "forward",
    "Teruskan ke Direktur",
    "Di bagian Pemeriksaan Sekretaris, klik Teruskan ke Direktur. Contoh ini memakai keputusan elektronik.",
  );
  add(
    secretary,
    "desk",
    "confirmForward",
    "Konfirmasi penerusan",
    "Periksa nomor dan revisi di dialog. Pilih Ya untuk mengunci catatan Sekretaris dan meneruskan proposal ke Kotak masuk Direktur. Pilih Tidak untuk kembali memeriksa buku.",
  );
  add(
    director,
    "inbox",
    "record",
    "Tinjau sebagai Direktur",
    "Klik judul proposal berstatus Ditinjau Direktur. Buku langsung terbuka. Gulir untuk membaca semua halaman. Ikon mata menyembunyikan anotasi sementara. Di AI Review, pilih sorotan untuk melihat sumbernya, buka AI Chat untuk bertanya, atau Detail untuk membaca catatan Sekretaris.",
  );
  add(
    director,
    "desk",
    "approve",
    "Pilih keputusan",
    "Klik Setujui di bilah bawah untuk mengikuti contoh ini. Direktur juga dapat memilih Tolak atau Minta revisi. Hasil masih perlu dikonfirmasi.",
  );
  add(
    director,
    "desk",
    "decide",
    "Catat keputusan",
    "Periksa nomor dan revisi di dialog. Isi alasan bila perlu. Pilih Ya untuk mencatat keputusan atau Tidak untuk kembali ke buku. Sekretaris menerima pemberitahuan. PIC dan Manajer belum dapat melihat keputusan.",
  );
  add(
    secretary,
    "release",
    "release",
    "Periksa hasil sebelum rilis",
    "Buka kembali proposal di Kotak masuk. Periksa penugasan penerima dan pastikan stempel persetujuan sudah siap. Di Distribusi hasil, klik Rilis hasil.",
  );
  add(
    secretary,
    "release",
    "publish",
    "Konfirmasi rilis",
    "Tambahkan alasan untuk penerima. Alasan wajib untuk penolakan atau permintaan revisi. Klik Konfirmasi rilis. " +
      (manual
        ? "Hasil tersedia di DAT."
        : "DAT mengirim hasil ke aplikasi asal dalam simulasi ini."),
  );
  if (!manual)
    add(
      secretary,
      "release",
      "ack",
      "Tunggu konfirmasi CORE",
      "Menunggu ACK berarti aplikasi asal belum mengonfirmasi penerimaan hasil. Dalam contoh ini CORE kemudian mengirim konfirmasi yang valid dan DAT menyelesaikan publikasi.",
    );
  add(
    "PIC dan Manajer",
    "result",
    "result",
    "Hasil sudah tersedia",
    "PIC dan Manajer yang ditugaskan membuka proposal berstatus Disetujui · Dirilis dan memilih Unduh hasil persetujuan. " +
      (manual
        ? "Jika diminta revisi, PIC atau Sekretaris dapat memilih Ajukan revisi."
        : "Seluruh pertukaran dengan CORE di panduan ini merupakan simulasi."),
  );
  return steps;
}
