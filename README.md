# DAT — Director Approval Tracker

DAT mengelola persetujuan akhir Presiden Direktur setelah persetujuan berjenjang di unit asal selesai. Sekretaris memeriksa berkas, Direktur memutuskan, lalu DAT merilis hasil sesuai kebijakan. Keputusan dan rilis dicatat terpisah.

**Status 28 Desember 2026** — G1 (01A–01E) dan [G2 (02A–02E)](docs/G2.md) tersedia untuk uji lokal dengan data sintetis. Sekretaris membuka dan memeriksa buku PDF sebelum memverifikasi revisi. Simulasi mencakup revisi sumber, koreksi manual, akses akun dan pemindaian. Penerimaan G2 dengan pihak pemilik sistem masih terbuka. Persetujuan Direktur, pengiriman ke sistem luar dan deployment produksi belum diaktifkan.

## Menjalankan demo G1 dan G2

Gunakan Node.js 24.10+ seri 24 dan Docker Compose v2. Ikuti [panduan G1](docs/G1.md) untuk akun, contoh unggahan, pengujian dan pemulihan.

```bash
npm ci
npm run setup:demo
docker compose --env-file .env.local up -d --wait
npm run migrate
npm run dev
```

Untuk pindah dari versi sebelumnya, hentikan aplikasi, simpan salinan volume dan konfigurasi, lalu gunakan `npm run setup:demo -- --upgrade` dan `npm run migrate`. Lihat [langkah pengujian 02C–02E](docs/G2.md#02c--revisi-dan-koreksi).

Buka [DAT lokal](http://127.0.0.1:3000) sebagai SECRETARY-A dengan kata sandi akun dari file privat `.env.local`. Jalankan `npm run demo:source` di terminal kedua lalu pilih **Muat ulang**. Untuk unggah manual gunakan berkas contoh dalam formulir. File lain akan ditolak atau dikarantina. Pilih **Buka buku PDF**, periksa lampiran dan konfirmasikan verifikasi secara terpisah.

## Dokumen acuan

- [PRD utama](DAT_MASTER_PRD.md) menetapkan ruang lingkup dan kriteria penerimaan. Versi 7.3 menyatukan alur kerja, tiga diagram, tata kelola proyek dan matriks penerimaan. [Arsip v6.2](docs/archive/PRD-v6.2.md) hanya untuk riwayat.
- [Versi Word](DAT_MASTER_PRD.docx) memuat bagian aktif yang sama untuk rapat dan persetujuan pemangku kepentingan.
- [Rencana pengembangan](DAT_MASTER_DEVELOPMENT.md) merinci batas G1, urutan pekerjaan G2 dan usulan kontrak integrasi.

- [Kontrak OpenAPI G2](docs/g2.openapi.yaml) dan [panduan operator simulasi](docs/G2.md) menjelaskan cara menguji revisi, akses akun dan pemindaian.

## Dua jalur pilot yang dituju

| Tahap | Aplikasi kantor pusat | Unggah manual |
|---|---|---|
| Masuk | Aplikasi mengirim proposal dan riwayat persetujuan | PIC atau Sekretaris berwenang mengunggah PDF, JPG atau PNG |
| Verifikasi | Sekretaris memeriksa rangkaian persetujuan dan urutan berkas | Sekretaris memeriksa bukti persetujuan, PIC, Manajer dan kelengkapan |
| Keputusan | Elektronik atau pencatatan keputusan kertas | Elektronik atau pencatatan keputusan kertas |
| Rilis | DAT mengirim hasil ke aplikasi asal dan menunggu konfirmasi penerimaan sebelum notifikasi eksternal | PIC dan Manajer melihat hasil di DAT tanpa menunggu aplikasi lain |

**Contoh alur revisi untuk tahap setelah G1.** Direktur memilih Minta Revisi tanpa mengetik alasan. Sekretaris menerima pemberitahuan internal dan melengkapi alasan sebelum merilis secara manual. PIC dapat mengirim revisi dengan ID DAT yang sama setelah hasil tersedia. Dokumen dan keputusan sebelumnya tetap dapat diaudit.

Pekerjaan awal menggunakan data sintetis untuk membuktikan kedua jalur masuk, pencegahan duplikasi dan pembatasan akses antardepartemen. Jangan memasukkan proposal asli, kredensial, alamat sistem internal atau data pribadi ke repositori publik ini.
