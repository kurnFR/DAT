# DAT · Audit terpadu G1–G5

**28 Desember 2026 · Data sintetis · Penerimaan produksi masih terbuka**

Dasar pemeriksaan adalah [merge G5](https://github.com/kurnFR/DAT/commit/83edde2835c7fb7fa7195b26dd6505d4491e1322) dan [matriks PRD v7.3](../DAT_MASTER_PRD.md#7-acceptance-matrix). Pemeriksaan mencakup kode, migrasi yang sudah ada, transaksi PostgreSQL, otorisasi, tampilan dan pengujian dua jalur pengajuan. Tidak ada perubahan persyaratan, skema database, akun nyata atau pengiriman eksternal.

## Temuan yang dapat direproduksi

Lima kegagalan berikut direproduksi terhadap kode sebelum perbaikan dan diuji ulang dengan kasus yang sama setelah perbaikan.

| Kasus | Dampak sebelum perbaikan | Hasil yang diperiksa setelah perbaikan |
|---|---|---|
| IA01 · A04, A05, A17 | Sesudah pergantian akun, sesi terdahulu masih dapat membaca dashboard | Login yang berhasil mengganti sesi yang dikirim browser. Sesi independen tetap berlaku. Login gagal tidak menghapus sesi lama. SSE lama menerima peristiwa penolakan dan ditutup |
| IA02 · A05, A16 | Catatan draf dari Sekretaris kedua ikut tampil kepada pemeriksa saat Sekretaris pertama meneruskan buku | Hanya lapisan milik Sekretaris yang melakukan penerusan yang dibagikan. Draf lain tetap tersimpan untuk pembuatnya |
| IA03 · A03, A09 | Koreksi atas pengajuan ulang dapat memakai kembali referensi persetujuan dari siklus sebelumnya | Referensi lama ditolak dengan HTTP 422 setelah normalisasi kapital dan spasi tepi. Revisi aktif tidak berubah |
| IA04 · A06, A09 | Versi koreksi kehilangan catatan perubahan revisi | Catatan diambil dari versi awal siklus. Nomor revisi dan kebijakan tetap, nomor versi meningkat, verifikasi diulang. Alasan koreksi dan catatan ditampilkan terpisah |
| Lampiran lama · A05, A06 | Buku rusak gagal dibuka tetapi unduhan berkas aslinya masih dapat mengirim isi yang tidak cocok | Server memeriksa ID dan urutan pada daftar yang disegel serta SHA-256 berkas sebelum mengirim byte. Ketidakcocokan menghasilkan HTTP 422 |

Bukti otomatis ada di [tes integrasi](../tests/integrated.test.ts) dan [tes pengajuan](../tests/intake.test.ts). Untuk simulasi dua Sekretaris, tes mengubah penugasan akun contoh B sementara lalu mengembalikannya. Data rusak hanya dibuat dalam transaksi yang dibatalkan. Audit tidak mengubah isi riwayat lama.

Keputusan implementasi yang perlu dikonfirmasi dalam D4 adalah lingkup pembagian anotasi Sekretaris. Draf penulis lain tetap privat. Referensi persetujuan boleh dipertahankan pada koreksi dalam satu siklus. Keabsahan isi bukti tetap memerlukan pemeriksaan manusia dan kontrak D1–D2.

## Pemeriksaan lintas tahap

- **IA05** menghilangkan balasan ACK setelah aplikasi simulasi menyimpan hasil, kemudian memindahkan PIC ke departemen lain. Detail, ekspor, PDF dan QR diperiksa ulang untuk PIC dan Manajer. Publikasi menunggu penugasan valid. Pengulangan serentak dengan ID yang sama menghasilkan satu keputusan, rilis, callback, penerimaan sumber, ACK dan publikasi. Setelah pencabutan, bukti tidak lagi valid dan dashboard menunjukkan status dicabut.
- **IA06** menguji callback tertunda, publikasi prematur yang sengaja dibatalkan, penerimaan sah, pengulangan dan ketidakcocokan kunci uji ACK. Audit harus menerima pekerjaan yang sah tetapi masih menunggu dan menolak publikasi tanpa ACK.
- **IA07** membandingkan jumlah versi, proposal unik, penerimaan, penerusan, keputusan, persetujuan dan penyelesaian dengan SQL terpisah untuk bulan WIB yang sama. Ekspor dan dashboard Sekretaris harus cocok.
- [Chromium](../tests/browser.mjs) menguji alur browser, termasuk keluarnya tab lain ketika sesi berakhir. Pemberitahuan antar-tab memakai BroadcastChannel tanpa membawa kredensial. Browser tanpa dukungan ini tetap bergantung pada pemeriksaan server saat permintaan berikutnya. Ekspor yang masih diproses dibatalkan ketika dashboard ditutup.

## Hasil uji lokal

Node 24.24.0, PostgreSQL 16 sementara dan Chromium pada build Next.js. Log GitHub Actions pada PR menjadi bukti terpisah untuk commit yang diuji di CI.

| Pemeriksaan | Hasil lokal |
|---|---|
| Regresi | 55/55 lulus, termasuk IA01–IA07. Tidak ada tes yang dilewati. TypeScript, build dan Chromium lulus |
| Sebelum latihan pemulihan | 59 proposal, 67 versi, 36 keputusan, 30 rilis dan 29 publikasi. Satu callback sengaja kehilangan ACK. Tidak ada pelanggaran yang terdeteksi |
| Pemulihan dan validasi | 46 tabel, 59 buku dan 15 PDF hasil. Nol selisih baris atau hash. Dua pekerjaan tertunda dan satu ACK yang belum diterima tetap tercatat. Waktu 1.004 ms pada klaster lokal |
| Sesudah Chromium | 63 proposal, 72 versi, 37 keputusan, 31 rilis, 30 publikasi, 16 ACK, 3 pencabutan dan 1 pekerjaan tertunda. Pemeriksaan tetap konsisten |
| Beban laporan | 100 identitas, 1.000 proposal sintetis. P95 server 577 ms untuk satu gelombang termasuk otorisasi dan serialisasi. Satu pengajuan terlihat di Chromium setelah 1.283 ms |
| OCR lokal | 300 dari 300 kolom berlabel cocok pada 50 PDF digital, 30 pindai dan 20 JPG, termasuk 20 contoh dwibahasa. Sampel terkontrol belum mewakili dokumen kantor |

Kedua pembacaan mencatat 15 insiden integrasi yang belum diberi tanda selesai dari pengujian negatif, termasuk konflik identitas dan referensi sumber. Data ini dipertahankan untuk menguji rekonsiliasi. Status konsisten tidak menyatakan antrean kosong.

## Cakupan terhadap PRD

| Area | Bukti sintetis | Penerimaan yang masih diperlukan |
|---|---|---|
| G1–G2 · A01–A06, A09, A20 | Identitas, urutan berkas, hak akses, pengulangan, koreksi, revisi sumber, pemeriksaan ClamAV dengan tanda tangan uji | Persetujuan sumber dan penguncian sistem asal nyata, identitas perusahaan, bukti manual dan pemindaian operasional |
| G3 · A07–A08, A10, A16, A25 | [Tes tinjauan](../tests/review.test.ts), keputusan bersaing, bukti PDF, kutipan, perubahan anotasi, pembatasan tindakan dan simulasi saat OCR gagal | Konfirmasi pengguna untuk AT-58–75, iPad/Pencil, pengujian model dan konektor yang diizinkan. AT-70 tetap terbuka. Harga pasar tanpa sumber ditahan |
| G4 · A11–A12, A14, A22–A24 | [Tes distribusi](../tests/release.test.ts), pengingat, Hold, 12 kombinasi jalur/metode/hasil, permintaan ganda, kegagalan ACK dan notifikasi, AT-76–79 sintetis | Kalender, batas SLA, penanganan pencabutan yang sudah terkirim, kontrak penerima dan penyedia pesan |
| G5 · A13, A17–A18, A21, A26 | [Tes dashboard](../tests/dashboard.test.ts), SSE, tema, keyboard, perhitungan dan [pemulihan](../scripts/restore-drill.ts) | Beban berkelanjutan pada browser, audit aksesibilitas, pemulihan independen dan persetujuan UAT |

A15 dan A19 berada di luar P0. Tidak ada klaim sertifikasi tanda tangan atau penerimaan pembuat dashboard. Jalur sintetis tidak menggantikan keputusan D1–D9, pemeriksaan keamanan independen dan persetujuan sponsor.

## Menjalankan dan membaca audit

Gunakan volume simulasi terpisah. Ikuti [instalasi](../README.md) dan [prasyarat G5](G5.md). Hentikan server dan pekerja selama pengujian. CI menjalankan [workflow ini](../.github/workflows/g1.yml) pada setiap PR. Gunakan log yang sesuai dengan SHA yang ditinjau.

```bash
python3 scripts/check_prd.py
npm run migrate
npm run migrate
npm run check
npm test
npm run audit:workflow
npm run test:restore -- --compose
npm run test:load
npm run demo:distribute
npm run build
npx playwright install chromium
npm run test:e2e
npm run audit:workflow
```

Gunakan `npm run test:restore` tanpa argumen Compose bila klien PostgreSQL 16 berjalan langsung di host. Benchmark tambahan `npm run test:ocr` memakai 100 halaman sintetis terkontrol.

[Audit](../lib/workflow-audit.ts) membaca satu snapshot konsisten dalam transaksi read-only. Laporan CLI hanya menampilkan jumlah agregat. Kode keluar gagal bila data versi kosong, terjadi kesalahan atau ada pelanggaran. Pemeriksaan meliputi integritas berkas, catatan dan referensi revisi, penerimaan, verifikasi, keputusan, aktor, pengingat, rilis, penerima, status notifikasi dan kecocokan pesan bertanda tangan. Pemeriksaan pesan lama menggunakan kunci simulasi yang sesuai dengan salinan data. Batas waktu pengiriman aktif tetap berlaku pada penerimaan pesan baru.

- `consistent` menilai pemeriksaan yang dijalankan. `productionAuthorized` selalu bernilai false.
- `pending`, `unacknowledged` dan `incidents` adalah antrean terpisah yang dapat beririsan. Kasus negatif sengaja menyisakan insiden sumber dan pekerjaan untuk latihan rekonsiliasi. Selisih jumlah rilis dan publikasi harus ditelusuri sampai ke ID peristiwa.
- Bila muncul kegagalan, hentikan pekerja dan pertahankan bukti. Periksa `INCIDENTS` dan `DISTRIBUTION` melalui operator privat. Pulihkan volume dan konfigurasi yang cocok ke lingkungan terisolasi. Jangan menimpa hash, menghapus riwayat atau mengulang semua pesan untuk mengosongkan antrean.
- Latihan restore membandingkan kedua snapshot tanpa menjalankan pekerja pada target. Pemeriksaan ini mendeteksi salinan yang persis sama tetapi memiliki ketidaksesuaian alur sejak awal. Belum ada pembuktian RPO/RTO seluruh sistem melalui PBS dan WAL.

## Pembatalan

Tidak ada migrasi baru. Hentikan pekerja, simpan salinan volume dan konfigurasi privat, lalu uji kode dasar G5 di lingkungan terisolasi. Pastikan hak sesi, lapisan anotasi, daftar berkas, ACK dan penerima direkonsiliasi sebelum melayani pengguna. Kembali ke versi lama membuka kembali lima masalah di atas. Untuk insiden akses atau integritas, pertahankan pembatasan akses hingga perbaikan tervalidasi.
