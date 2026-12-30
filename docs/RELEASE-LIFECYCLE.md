# Siklus pengembangan, UAT dan rilis DAT

**Status 30 Desember 2026 — fase 1, pengembangan lokal.** Pemilik proyek menyetujui penggunaan `deploy/release` untuk memperbarui kedua instalasi lokal. Jalur deployment produksi dan mekanisme pencatatan izin rilis di sistem masih perlu dibangun. Fase 2 dan 3 di bawah mendokumentasikan rencana yang harus diterapkan sebelum dan sesudah go-live.

Dokumen ini mengatur rilis **versi aplikasi**. Persetujuan proposal oleh Direktur dan pelepasan hasil oleh Sekretaris merupakan proses bisnis tersendiri.

## Lingkungan dan batas akses

| Lingkungan | Fungsi | Cara memperbarui |
|---|---|---|
| [Demo lokal · 3200](http://127.0.0.1:3200) | Data latihan, pemilih peran, simulasi CORE, pelatihan dan UAT | Rilis bersama selama pengembangan lokal. Tetap tersedia setelah go-live untuk menguji kandidat berikutnya. |
| [Standalone lokal · 3210](http://127.0.0.1:3210) | Uji akun pegawai, autentikator, hak akses, SOP, berkas uji dan email lokal | Rilis bersama dengan demo selama keduanya tetap menjadi instalasi uji lokal. |
| Produksi di infrastruktur yang disetujui | Pekerjaan resmi Direktur dan pengguna berwenang | Jalur terpisah. Hanya versi yang sudah diuji dan diizinkan untuk produksi. |

Gunakan satu repositori dan satu implementasi untuk fitur bersama. Bedakan perilaku melalui konfigurasi lingkungan dan otorisasi. Jangan menyalin database, volume, akun latihan, kredensial, SOP aktif, dokumen, antrean, hasil persetujuan atau konfigurasi rahasia antarlingkungan. Gunakan data sintetis atau contoh yang telah disamarkan dan diizinkan untuk UAT.

## Fase 1 · Pengembangan lokal saat ini

1. Catat permintaan, peran terdampak, kriteria penerimaan dan risiko perubahan. Tinjau [PRD](../DAT_MASTER_PRD.md) dan [rencana pengembangan](../DAT_MASTER_DEVELOPMENT.md).
2. Implementasikan perubahan bersama. Uji fungsi yang berubah, hak akses dan regresi. Gunakan database sementara untuk pengujian yang mengubah transaksi.
3. Bila aplikasi siap dipasang, ikuti [prosedur rilis lokal](RELEASE.md). Perintah pertama membangun satu image, memeriksa kandidat, mencadangkan instalasi yang akan diganti, lalu memperbarui demo dan standalone secara berurutan. Perintah kedua memeriksa kesamaan image web dan worker serta mode masing-masing.

   ```bash
   deploy/release
   deploy/release check
   ```

4. Periksa hasil dari kedua alamat. Coba fitur melalui peran yang relevan dan pastikan akses tanpa kata sandi tetap khusus demo. Laporkan versi, hasil tes, hal yang belum diuji dan kendala.

Pada fase ini kedua aplikasi boleh diperbarui dalam satu rilis tanpa menunggu persetujuan produksi. Menyimpan file tidak memulai deployment. Ketika kedua web aktif, `deploy/server/dat up` dan `deploy/standalone/dat up` juga dapat menjalankan rilis bersama. Perubahan skema perlu ditangani terpisah sesuai [panduan lokal](RELEASE.md).

**Batas pemeriksaan lokal.** Jika FreshClam dijeda dan definisi kedaluwarsa, rilis lokal hanya dapat dilanjutkan dengan pemeriksaan karantina yang dijelaskan di [panduan rilis](RELEASE.md#saat-pembaruan-antivirus-dijeda-sementara). Catat pengujian yang tertunda. Kesamaan versi tidak membuktikan kesiapan unggah atau kesiapan produksi.

## Fase 2 · Sebelum penggunaan resmi pertama

- Tetapkan target produksi bersama IT dan dokumentasikan cara membedakannya dari instalasi uji. Pisahkan hak deployment, konfigurasi, penyimpanan dan layanan eksternal. Jangan mengubah instalasi uji menjadi produksi hanya dengan mengganti nama atau variabel lingkungan.
- Implementasikan dan uji jalur rilis produksi tersendiri. Pastikan seluruh perintah rilis lokal tidak dapat menjangkau produksi. Bila standalone dipindahkan untuk menjadi produksi, keluarkan target itu dari rilis bersama **sebelum** menerima transaksi nyata.
- Penuhi [PRD bagian 3, 6 dan 7](../DAT_MASTER_PRD.md) serta [keputusan D1–D9 dan bukti persetujuan](PRODUCTION.md). Sertakan pengujian sandbox CORE, autentikasi, pemindai terkini, AI lokal, keamanan, perangkat fisik, pemulihan terukur, UAT dan penyelesaian temuan kritis serta tinggi. Simulasi CORE dan ukuran layar di browser tidak menggantikan pengujian integrasi atau perangkat fisik.
- Catat calon versi, penanggung jawab, jadwal, bukti persetujuan dan prosedur pemulihan. Ikuti langkah pemasangan serta verifikasi di fase 3 untuk rilis pertama. Mulai dengan worker dijeda dan aktifkan penerimaan serta pengiriman hanya pada waktu yang disetujui.
- Setelah go-live resmi terverifikasi, perbarui status di [AGENTS.md](../AGENTS.md), dokumen ini, [README](../README.md) dan panduan operasional. Catat lingkungan yang tetap lokal dan referensi keputusan. Pertahankan demo.

## Fase 3 · Revisi setelah go-live

Ketika DAT sudah disetujui untuk produksi dan Direktur mulai menggunakannya untuk pekerjaan resmi, pertahankan akun demo sebagai sarana pengembangan lanjutan. Direktur menggunakan akun produksi pribadi untuk keputusan resmi. Mencoba peran Direktur di demo selama UAT tidak mengubah fase proyek.

Misalnya, jika Direktur melaporkan masalah saat menandai PDF, gunakan akun Sekretaris demo untuk meneruskan proposal latihan dan akun Direktur demo untuk mengulangi masalah. Uji perbaikannya dengan kedua peran sebelum UAT. Seluruh catatan dan keputusan simulasi tetap di demo.

| Tahap | Tindakan | Syarat melanjutkan |
|---|---|---|
| 1. Permintaan | Catat masalah, kebutuhan pengguna, dampak data dan kriteria penerimaan. | Ruang lingkup dan pengujian dapat ditelusuri. |
| 2. Pengembangan | Implementasikan perubahan di repositori bersama, uji, lalu pasang kandidat di demo. | Catat versi, commit dan digest image yang diuji. Produksi tetap berjalan pada versi sebelumnya. |
| 3. UAT | Pengguna terkait mencoba skenario di demo. Uji fungsi khusus standalone dan integrasi di lingkungan uji yang sesuai. | Jika hasil belum diterima, kembali ke pengembangan. Simpan hasil dan persetujuan UAT untuk kandidat tersebut. |
| 4. Izin produksi | Siapkan catatan perubahan, bukti pengujian, risiko, jadwal, migrasi dan rencana rollback. | Pihak berwenang menyetujui kandidat dan target produksi secara eksplisit. Jika izin belum ada, berhenti sebelum deployment produksi. |
| 5. Pemasangan | Verifikasi cadangan dan pemulihan, kesiapan layanan, kompatibilitas skema serta versi sebelumnya. Gunakan jalur produksi untuk memasang artefak yang telah disetujui. | Cocokkan digest dengan catatan persetujuan. Bila kode atau artefak berubah, ulangi pengujian dan persetujuan untuk kandidat baru. |
| 6. Verifikasi | Periksa web, worker, autentikasi, hak akses, antrean, audit dan integritas data tanpa membuat keputusan bisnis fiktif. | Catat hasil dan versi aktif. Bila gagal, jalankan prosedur pemulihan di bawah. |

Sebagai ilustrasi, saat produksi memakai `v1.0.0`, demo dapat menguji calon `v1.1.0`. Jika pengguna meminta revisi, produksi tetap pada `v1.0.0` hingga kandidat revisi memperoleh persetujuan dan lolos verifikasi pemasangan.

### Bila rilis gagal

Hentikan perluasan rilis. Jika ada risiko pada integritas transaksi, hentikan penerimaan dan worker, simpan log dan rekonsiliasi dengan sistem sumber. Kembalikan aplikasi ke versi sebelumnya bila skema kompatibel. Untuk perubahan data atau skema, ikuti rencana pemulihan yang telah diuji bersama operator. Hindari menimpa transaksi baru atau mengirim ulang hasil persetujuan secara otomatis. Verifikasi kembali versi, audit, antrean dan layanan sebelum membuka akses.

## Format serah terima antaragen

Gunakan format berikut untuk laporan perubahan. Simpan bukti resmi di lokasi terkendali. Di repositori, cantumkan hanya referensi yang aman. Tulis **belum diuji**, **menunggu** atau **tidak berlaku** bila sesuai. Jangan mengisi persetujuan berdasarkan perkiraan.

| Informasi | Isi laporan |
|---|---|
| Permintaan dan cakupan | Referensi pekerjaan, perubahan, kriteria penerimaan, peran terdampak |
| Fase dan target | Fase aktif, lingkungan yang diperbarui, lingkungan yang tetap |
| Identitas versi | Versi sebelumnya dan kandidat, commit, digest image, versi konfigurasi dan migrasi |
| Hasil pengujian | Skenario, hasil, bukti, kendala, risiko dan tes tertunda |
| UAT | Hasil, peninjau, waktu UTC dan referensi keputusan |
| Izin produksi | Status terpisah dari UAT, pemberi izin, kandidat, target, jadwal dan referensi |
| Pemulihan | Referensi cadangan terverifikasi, kompatibilitas skema dan langkah rollback |
| Hasil akhir | Versi aktif per lingkungan, pemeriksaan setelah pemasangan, tindak lanjut dan penanggung jawab |
