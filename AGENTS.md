# DAT · Petunjuk untuk agen AI

**Fase aktif per 30 Desember 2026 — pengembangan dan pengujian lokal.** Demo di port 3200 dan standalone di port 3210 adalah dua instalasi uji. Pengguna menyetujui pembaruan keduanya melalui `deploy/release` selama fase ini. Produksi belum aktif.

Sebelum mengubah aplikasi atau merilis versi, baca [siklus rilis DAT](docs/RELEASE-LIFECYCLE.md), [PRD](DAT_MASTER_PRD.md) dan [rencana pengembangan](DAT_MASTER_DEVELOPMENT.md) pada bagian yang relevan. Untuk pekerjaan rilis, periksa juga status lingkungan dan bukti persetujuan terbaru. Bila dokumen dan keadaan server berbeda, pastikan target sebelum menjalankan perintah yang mengubah layanan.

## Selama kedua instalasi masih lokal

- Pertahankan satu basis kode. Rencanakan perubahan, uji fitur dan alur terdampak, lalu ikuti [panduan rilis lokal](docs/RELEASE.md) saat perubahan aplikasi siap dipasang.
- Gunakan `deploy/release` untuk memperbarui **keduanya** dan `deploy/release check` untuk memeriksa versi web dan worker. Tidak perlu meminta izin ulang untuk rilis lokal rutin yang sudah disetujui. Perubahan dokumentasi saja tidak memerlukan deployment.
- Pertahankan pemisahan akun, data, sesi, SOP, integrasi, volume dan konfigurasi. Pemilih akun tanpa kata sandi hanya untuk demo. Laporkan pengujian yang tertunda, termasuk bila unggahan standalone dikarantina.

## Saat menyiapkan produksi dan setelah go-live

- Saat Direktur mulai menggunakan DAT secara resmi, pertahankan lingkungan dan akun demo untuk pengembangan lanjutan. Gunakan akun demo sesuai peran untuk mereproduksi masalah, menguji perbaikan dan fitur baru, menjalankan uji penerimaan pengguna (UAT) serta pelatihan. Akun Direktur demo hanya untuk simulasi dan tidak memiliki akses produksi.
- Uji revisi di demo terlebih dahulu. Produksi tetap pada versi terakhir yang disetujui sampai kandidat baru mendapat persetujuan rilis tersendiri.
- Jangan hubungkan produksi ke `deploy/release`, `deploy/server/dat up` atau `deploy/standalone/dat up`. Dua perintah terakhir dapat memicu rilis bersama. Sebelum digunakan Direktur untuk pekerjaan nyata, produksi memerlukan jalur deployment terpisah dan persetujuan sesuai [D1–D9](docs/PRODUCTION.md).
- Agen dapat menyiapkan dan menguji kandidat. Agen tidak boleh memberikan persetujuan atas nama pengguna atau menyimpulkan izin produksi dari keberhasilan tes, persetujuan UAT, atau instruksi menyamakan instalasi lokal.
- Saat fase berubah, perbarui status di file ini dan [siklus rilis](docs/RELEASE-LIFECYCLE.md) dengan tanggal serta referensi keputusan resmi. Jangan masukkan rahasia atau data proposal ke Git.
