# Latihan pilot DAT di satu komputer

Tujuannya melatih alur G1–G5 dan mengumpulkan bukti untuk [PRD §6.5](../DAT_MASTER_PRD.md#65-user-acceptance-cutover-and-support). Gunakan hanya data sintetis di komputer latihan. Aplikasi asal, MFA, penerima ACK dan pesan disimulasikan. OCR berjalan lokal. Jangan memasang kunci perusahaan, membuka akses LAN, menggunakan dokumen asli atau meneruskan port. Uji iPad fisik dan integrasi nyata masih memerlukan lingkungan tersendiri.

## 1. Siapkan lingkungan

Gunakan checkout Git bersih untuk satu kelompok latihan di Linux, Node.js 24.10 atau lebih baru dalam seri 24, npm dan Docker Compose v2 dengan dukungan `--wait` pada daemon lokal melalui soket Unix. Periksa versi dan pasang alat dokumen di Ubuntu. Instalasi awal membutuhkan akses paket dan image.

```bash
git rev-parse HEAD
git status --short
node --version
docker compose version
sudo apt-get update
sudo apt-get install -y poppler-utils tesseract-ocr tesseract-ocr-eng
npm ci
npm run pilot:prepare
npm run pilot:check
```

Hentikan dahulu web, pekerja dan database demo biasa. Keduanya memakai 127.0.0.1 dengan port 3000 dan 55432. Untuk menghentikan database demo dari checkout demo, jalankan `docker compose --env-file .env.local stop db`. Pilot menggunakan [Compose terpisah](../deploy/compose.pilot.yaml), proyek `dat-pilot` dan volume `dat-pilot_pilot_pg`. Checkout baru di mesin yang sama tetap mengarah ke volume pilot yang sama.

- `pilot:prepare` membuat konfigurasi privat bila belum ada, memeriksa alat, memulai PostgreSQL 16, memeriksa identitas klaster sebelum migrasi, mengisi contoh dan membangun aplikasi. Jalankan ulang setelah perubahan kode. Simpan pasangan volume dan konfigurasi privat di bawah kendali operator.
- `pilot:seed` mengisi kasus yang belum ada. Nomor yang bentrok menghentikan transaksi. Menjalankannya lagi tidak menghapus pekerjaan atau mengulang keputusan. Jangan gunakan nomor UAT-01 sampai UAT-12 untuk pengajuan lain.
- `pilot:check` membaca skema, akun, hasil audit dan status kasus. Pada instalasi baru harapkan 7 migrasi, 18 akun manusia sintetis, sumber DEMO, 12 status SUBMITTED, nol keputusan dan nol rilis. Periksa `consistent`, `pending`, `unacknowledged` dan `incidents` secara terpisah. `localRuntimeReady` memeriksa prasyarat lokal dan keberadaan build. Ketersediaan HTTP diperiksa setelah web berjalan.
- Jangan menjalankan regresi pada volume latihan. `npm test` dan `npm run test:e2e` memeriksa nama klaster dahulu. Gunakan [lingkungan regresi](INTEGRATED_AUDIT.md) yang terpisah untuk uji gangguan dan perubahan penugasan. Jangan memanggil berkas tes secara langsung.

## 2. Buka aplikasi dan bagikan peran simulasi

```bash
npm run pilot:start
```

Buka [status lokal](http://127.0.0.1:3000/api/health) dan pastikan `ok` bernilai true dan `mode` bernilai synthetic. Buka [DAT](http://127.0.0.1:3000). Gunakan profil browser berbeda atau keluar sebelum pindah akun. Operator mengambil hanya sandi peran yang diperlukan dari `.env.local`, misalnya `DAT_PASSWORD_SECRETARY_A` untuk SECRETARY-A. Jangan membagikan file tersebut. Untuk DIRECTOR, RECORDER, CONTROL, LEAD dan AUDITOR, buat kode satu kali di terminal privat kedua dengan ID yang sesuai.

```bash
npm run --silent demo:operator -- '{"action":"MFA","id":"DIRECTOR-A"}'
```

## 3. Jalankan kasus inti

Setiap nomor sudah diajukan atas nama PIC-A dengan MANAGER-A sebagai Manajer. Pengisian memanggil logika intake internal. Pengujian kontrak HTTP bertanda tangan ada di [G2](G2.md). Gunakan nomor lain dan berkas contoh di formulir untuk latihan unggah oleh PIC serta Sekretaris, termasuk bukti tidak lengkap.

| Jalur | Pencatat keputusan | Setujui | Tolak | Minta revisi |
|---|---|---|---|---|
| DEMO terintegrasi | DIRECTOR-A | UAT-01 | UAT-02 | UAT-03 |
| DEMO terintegrasi | RECORDER-A | UAT-04 | UAT-05 | UAT-06 |
| Manual | DIRECTOR-A | UAT-07 | UAT-08 | UAT-09 |
| Manual | RECORDER-A | UAT-10 | UAT-11 | UAT-12 |

1. **SECRETARY-A** menerima proposal, membuka buku PDF, memeriksa urutan halaman, persetujuan dan penerima, lalu mengonfirmasi verifikasi. PIC-A mengunggah 07, 09 dan 11. Sekretaris yang mengunggah 08, 10 dan 12 boleh memverifikasi dengan konfirmasi dan jejak audit terpisah.
2. Buka buku terverifikasi. Periksa hasil OCR terhadap halaman asli. Untuk kertas, cetak contoh dan konfirmasikan pencetakan sebelum meneruskan. Ikuti [panduan G3](G3.md#uji-sekretaris-dan-direktur).
3. **DIRECTOR-A** mengambil keputusan elektronik. **RECORDER-A** hanya mencatat keputusan kertas setelah berkas kembali. Buka buku dan konfirmasikan satu hasil sesuai tabel. Pastikan PIC dan Manajer belum bisa membaca hasil.
4. **SECRETARY-A** merilis hasil. Penolakan dan permintaan revisi memerlukan alasan rilis. Pada persetujuan, Hold hanya menghentikan rilis otomatis. Rilis manual tetap boleh dan tenggat awal tidak berubah.
5. **PIC-A dan MANAGER-A** memeriksa hasil manual segera setelah rilis. Untuk DEMO, periksa bahwa hasil tetap privat selama WAIT_ACK. Operator meninjau antrean sebelum menjalankan satu siklus berikut. Siklus juga memproses pengingat dan rilis otomatis yang jatuh tempo di seluruh volume. Jangan jalankan saat ada pekerjaan tak dikenal.

```bash
npm run --silent demo:operator -- '{"action":"DISTRIBUTION"}'
npm run demo:distribute
npm run pilot:check
```

6. Muat ulang setelah ACK. Periksa PDF final dan QR untuk persetujuan. Gunakan **CONTROL-A** untuk latihan pencabutan terpisah. Uji pembatasan dengan **PIC2-A** dan **SECRETARY-B**. **LEAD-A** dan **AUDITOR-A** memeriksa [laporan WIB](G5.md). Pada volume bersih setelah seluruh kasus selesai, harapkan 12 keputusan, 12 rilis, 12 publikasi, 6 ACK dan 4 hasil per jenis.
7. Gunakan [G4](G4.md) untuk mengulang persetujuan pada mode MANUAL, HYBRID dan AUTOMATIC dengan pengajuan tambahan setelah pengaturan berlaku. Uji Hold sebelum dan sesudah tenggat, perubahan penerima, gangguan dan pengajuan ulang secara terpisah. Jangan mengubah riwayat 12 kasus inti untuk membentuk hasil yang diharapkan.

## 4. Catat dan nilai

```bash
npm run audit:workflow
npm run pilot:evidence
```

Setiap ekspor menghasilkan file CSV baru dalam `.pilot/` dengan izin 0600. Simpan lembar kerja dan bukti tersanitasi di penyimpanan privat. Jangan unggah ke repositori publik. SHA dengan akhiran `-dirty` menandakan perubahan lokal. Ambil ulang bukti dari checkout bersih sebelum penilaian formal.

- Terdapat 12 kasus inti, 8 kelompok pengecualian, 24 kriteria P0 dan 22 skenario AT-58 sampai AT-79. Pecah kelompok menjadi beberapa baris bila perlu. Lengkapi peran aktual, input, hasil, waktu, referensi cacat, uji ulang, pemeriksa, tanggal dan putusan.
- `observed_state` melacak snapshot terakhir dari revisi awal. `MATCH` berarti metode, hasil dan publikasi sesuai termasuk ACK untuk DEMO. `MISMATCH`, `CORRECTION` atau `REVOKED` perlu ditinjau. Telusuri revisi lanjutan melalui riwayat DAT. Semua putusan manusia dimulai dengan `NOT_RUN`. Ekspor baru tidak menggabungkan penilaian lama.
- Job CI `pilot` menggunakan volume sekali pakai untuk menguji instalasi, restart, API 10 akun, privasi hasil, pengulangan rilis, distribusi dan pemulihan. Jangan jalankan skrip latihan CI pada volume pengguna.

## 5. Hentikan, pulihkan dan eskalasi

Hentikan penerimaan dan pekerja bila akses tidak sah, keputusan ganda, hash berbeda atau data tidak cocok. Catat waktu WIB, SHA, nomor sintetis dan tahap yang gagal. Pertahankan audit. Hentikan web dengan Ctrl+C. Jika database masih dapat diakses, periksa insiden dan rekonsiliasi tanpa mengulang kiriman.

```bash
npm run --silent demo:operator -- '{"action":"INCIDENTS"}'
npm run audit:workflow
npm run pilot:stop
```

- **Konfigurasi atau identitas gagal** — Periksa izin 0600, kecocokan konfigurasi dengan volume, akun terkunci dan variabel shell. Gunakan checkout khusus tanpa file konfigurasi Next tambahan. Jangan mengganti kredensial secara acak pada volume lama.
- **Database atau migrasi gagal** — Periksa konflik port, konteks Docker, versi dan checksum. Jangan menimpa migrasi atau menghapus volume. Jika persiapan terputus setelah database menyala, gunakan `pilot:stop`.
- **Pemulihan** — Setelah ada buku, artefak persetujuan dan pekerjaan pengiriman, jalankan `npm run test:restore -- --compose` dengan database hidup dan penulisan dihentikan. Drill memulihkan ke database sementara lalu membersihkannya. Siapkan cadangan independen sebelum perubahan. Untuk rollback, gunakan versi kompatibel dan salinan terisolasi, periksa kembali identitas, hash, keputusan dan ACK sebelum melanjutkan. Jangan melakukan replay massal.
- **Mulai kembali** — Gunakan `pilot:prepare` dan `pilot:start` dengan konfigurasi dan volume yang sama. Web tidak menyalakan pekerja distribusi.

Operator membawa masalah akses ke IT/Security dan Audit, masalah ACK ke pemilik sumber, serta selisih proses ke ketua Sekretaris dan pemilik produk. PM mencatat nama, jalur kontak privat dan pengganti sebelum sesi resmi. Pengingat rilis tidak memicu eskalasi bisnis.

**Batas persetujuan** — Selesaikan D1–D9, seluruh P0 dan AT-58–79, uji perangkat, validasi AI, keamanan, pemulihan independen dan target RPO/RTO. Tutup temuan kritis dan tinggi. Dapatkan persetujuan Sekretaris, wakil Direktur, pemilik sumber, keamanan, Audit dan pemilik produk sebelum otorisasi sponsor. Latihan ini tidak memberi izin pilot dengan pengguna nyata atau deployment produksi.
