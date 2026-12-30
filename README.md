# DAT — Director Approval Tracker

DAT mengelola persetujuan akhir Presiden Direktur setelah persetujuan berjenjang di unit asal selesai. Sekretaris memeriksa berkas, Direktur memutuskan, lalu DAT merilis hasil sesuai kebijakan. Keputusan dan rilis dicatat terpisah.

**Status 30 Desember 2026** — [G1](docs/G1.md), [G2](docs/G2.md), [G3](docs/G3.md), [G4](docs/G4.md) dan [G5](docs/G5.md) tersedia untuk simulasi lokal. Sekretaris dapat menandai buku sebelum verifikasi dan meneruskan hasil tinjauan dalam jendela yang sama. Penerimaan tercatat saat verifikasi atau pengiriman permintaan koreksi. Direktur pribadi atau operator kertas yang berwenang mencatat satu keputusan. Sekretaris merilis hasil atau menunggu jadwal otomatis untuk persetujuan yang memenuhi syarat. Integrasi nyata, penerimaan pengguna dan deployment produksi masih terbuka.

## Rilis bersama demo dan standalone

Baca [siklus pengembangan, UAT dan rilis DAT](docs/RELEASE-LIFECYCLE.md) dan [petunjuk untuk agen AI](AGENTS.md). Kedua instalasi lokal saat ini diperbarui bersama. Setelah Direktur mulai menggunakan DAT secara resmi, akun demo tetap tersedia untuk pengembangan, pengujian fitur, UAT dan pelatihan. Setiap pembaruan produksi memerlukan persetujuan tersendiri.

Gunakan [panduan rilis bersama](docs/RELEASE.md) untuk memperbarui aplikasi lokal. Saat kedua web aktif, satu perintah `deploy/release` membangun aplikasi sekali dan memperbarui demo lalu standalone setelah pemeriksaan berhasil. Periksa kesamaan versi dengan `deploy/release check`. Data, akun, hak akses dan SOP tetap terpisah.

## Uji mandiri di server

Gunakan demo di port 3200 untuk latihan. Instalasi baru [DAT lokal di 3210](http://127.0.0.1:3210) dimulai tanpa akun, departemen, SOP contoh atau proposal. Jalankan `deploy/standalone/dat bootstrap` di terminal privat untuk aktivasi pertama ADMIN. Ikuti [panduan aktivasi dan pengajuan manual](docs/STANDALONE.md) untuk membuat departemen dan pegawai, menyiapkan autentikator, menguji unggahan, memeriksa email uji dan memulihkan salinan cadangan. Kredensial PostgreSQL dibuat otomatis. Gunakan data uji saja.

ADMIN dapat [mengelola peran dan aturan SOP](docs/STANDALONE.md#administrator-peran-dan-tinjauan-sop) serta membaca pengajuan lintas departemen. Sekretaris melihat sorotan OCR sementara dan instruksi yang berlaku sejak buku dibuka. Direktur memperoleh akses setelah penerusan.

## Pilot privat di server

Buka [DAT pada server](http://127.0.0.1:3200) dari peramban di server. Di **Pilih peran demo**, klik **Komersial A → Sekretaris** untuk melihat 12 proposal latihan. Klik **Ganti peran** untuk mencoba akun lain. Semua 18 akun latihan dapat dipilih tanpa kata sandi atau MFA. Perubahan proposal tersimpan di demo bersama. Jalankan `deploy/server/dat check` untuk memeriksa layanan dan `deploy/server/dat evidence` untuk membuat lembar UAT. Gunakan data sintetis saja.

[Panduan server](docs/SERVER.md) mencakup instalasi, pekerja distribusi, PostgreSQL 16, hasil pengujian dan pemulihan. [Usulan konfigurasi dan kontrak produksi](docs/PRODUCTION.md) merinci keputusan D1–D9 yang masih menunggu persetujuan. Lingkungan ini terpisah dari demo lokal di port 3000.

## Integrasi CORE

[Permintaan untuk tim IT dan contoh transaksi CORE](docs/core/README.md) memuat pembagian tugas, contoh pengajuan dan revisi, serta konfirmasi keputusan. API CORE belum tersedia. Gunakan contoh ini untuk pembahasan teknis secara luring. Aplikasi tetap berjalan di localhost dengan data sintetis.

## Latihan pilot lokal

Untuk mencoba 12 proposal sintetis dari kotak masuk Sekretaris, gunakan [panduan pilot lokal dan lembar UAT](docs/PILOT_LOCAL.md). Siapkan checkout khusus di Linux dengan Git, Node.js 24.10+ seri 24, Docker Compose v2, Poppler dan Tesseract bahasa Inggris. Hentikan demo biasa terlebih dahulu karena kedua lingkungan memakai port yang sama.

```bash
npm ci
npm run pilot:prepare
npm run pilot:start
```

Buka [DAT lokal](http://127.0.0.1:3000). Di terminal kedua, gunakan `npm run pilot:evidence` untuk membuat lembar penilaian privat. Hentikan web dengan Ctrl+C lalu jalankan `npm run pilot:stop`. Data latihan tetap tersimpan. Persetujuan pengguna dan izin produksi tetap terpisah.

## Menjalankan demo G1–G5

Pasang Poppler dan Tesseract sesuai [panduan G3](docs/G3.md) untuk tampilan halaman dan OCR. Gunakan Node.js 24.10+ seri 24 dan Docker Compose v2. Ikuti [panduan G1](docs/G1.md) untuk akun, contoh unggahan, pengujian dan pemulihan.

```bash
npm ci
npm run setup:demo
docker compose --env-file .env.local up -d --wait
npm run migrate
npm run dev
```

Untuk pindah dari versi sebelumnya, hentikan aplikasi, simpan salinan volume dan konfigurasi, lalu gunakan `npm run setup:demo -- --upgrade` dan `npm run migrate`. Lihat [langkah pengujian 02C–02E](docs/G2.md#02c--revisi-dan-koreksi).

Buka [DAT lokal](http://127.0.0.1:3000) sebagai SECRETARY-A dengan kata sandi akun dari file privat `.env.local`. Jalankan `npm run demo:source` di terminal kedua lalu pilih **Muat ulang**. Untuk unggah manual gunakan berkas contoh dalam formulir. File lain akan ditolak atau dikarantina. Konfirmasi penerimaan, pilih **Buka buku PDF**, periksa lampiran dan verifikasi. Buka ulang buku terverifikasi untuk anotasi, pertanyaan dan penerusan. Akun DIRECTOR-A, RECORDER-A dan CONTROL-A wajib memakai [MFA simulasi](docs/G3.md#identitas-dan-batas-akses).

Jalankan `npm run demo:distribute -- --watch` di terminal terpisah untuk pengingat, rilis otomatis dan pengiriman simulasi. Untuk satu siklus gunakan `npm run demo:distribute`. Tanpa pekerja ini, callback menunggu dan hasil terintegrasi tetap tersembunyi bagi penerima.

Buka **Dashboard** untuk KPI bulanan WIB, tren, SLA dan riwayat revisi. Untuk tampilan pengamat gunakan LEAD-A atau AUDITOR-A dengan MFA simulasi. [Panduan G5](docs/G5.md) menjelaskan cakupan tiap akun, ekspor, pemulihan, uji beban dan syarat penerimaan yang masih terbuka.

## Audit terpadu G1–G5

Jalankan `npm run audit:workflow` pada data sintetis setelah pengujian untuk memeriksa pengajuan, revisi, keputusan, publikasi dan pengiriman. Hasil berisi jumlah agregat tanpa isi dokumen. [Laporan audit dan panduan pengujian](docs/INTEGRATED_AUDIT.md) menjelaskan temuan, uji regresi dan batas penerimaan.

## Dokumen acuan

- [PRD utama](DAT_MASTER_PRD.md) menetapkan ruang lingkup dan kriteria penerimaan. Versi 7.3 menyatukan alur kerja, tiga diagram, tata kelola proyek dan matriks penerimaan. [Arsip v6.2](docs/archive/PRD-v6.2.md) hanya untuk riwayat.
- [Versi Word](DAT_MASTER_PRD.docx) memuat bagian aktif yang sama untuk rapat dan persetujuan pemangku kepentingan.
- [Rencana pengembangan](DAT_MASTER_DEVELOPMENT.md) merinci tahapan dan batas implementasi.
- [Panduan G5](docs/G5.md) dan [OpenAPI G5](docs/g5.openapi.yaml) mencakup analitik, monitoring langsung, akses laporan dan preferensi.
- [Panduan G4](docs/G4.md) dan [OpenAPI G4](docs/g4.openapi.yaml) menjelaskan kebijakan rilis, Hold, distribusi, ACK, notifikasi dan pengajuan ulang.
- [Panduan G3](docs/G3.md) dan [OpenAPI G3](docs/g3.openapi.yaml) mencakup OCR lokal, keputusan, bukti PDF, QR dan pencabutan.
- [Kontrak OpenAPI G2](docs/g2.openapi.yaml) dan [panduan operator simulasi](docs/G2.md) menjelaskan cara menguji revisi, akses akun dan pemindaian.

## Dua jalur pilot yang dituju

| Tahap | Aplikasi kantor pusat | Unggah manual |
|---|---|---|
| Masuk | Aplikasi mengirim proposal dan riwayat persetujuan | PIC atau Sekretaris berwenang mengunggah PDF, JPG atau PNG |
| Verifikasi | Sekretaris memeriksa rangkaian persetujuan dan urutan berkas | Sekretaris memeriksa bukti persetujuan, PIC, Manajer dan kelengkapan |
| Keputusan | Elektronik atau pencatatan keputusan kertas | Elektronik atau pencatatan keputusan kertas |
| Rilis | DAT mengirim hasil ke aplikasi asal dan menunggu konfirmasi penerimaan sebelum notifikasi eksternal | PIC dan Manajer melihat hasil di DAT tanpa menunggu aplikasi lain |

**Contoh alur revisi untuk G4.** Direktur memilih Minta Revisi tanpa mengetik alasan. Sekretaris menerima pemberitahuan internal dan melengkapi alasan sebelum merilis secara manual. PIC dapat mengirim revisi dengan ID DAT yang sama setelah hasil tersedia. Dokumen dan keputusan sebelumnya tetap dapat diaudit.

Pekerjaan awal menggunakan data sintetis untuk membuktikan kedua jalur masuk, pencegahan duplikasi dan pembatasan akses antardepartemen. Jangan memasukkan proposal asli, kredensial, alamat sistem internal atau data pribadi ke repositori publik ini.
