# Rilis bersama DAT lokal

**Khusus dua instalasi uji lokal.** Pemilik proyek menyetujui rilis bersama pada fase ini. Ikuti [siklus pengembangan dan UAT](RELEASE-LIFECYCLE.md) untuk transisi ke produksi. Jangan memasukkan target produksi ke perintah lokal di bawah.

Buka [demo di 3200](http://127.0.0.1:3200) pada server dan pilih **Komersial A → Sekretaris** untuk membuka 12 proposal latihan. Klik **Ganti peran** untuk mengakhiri sesi dan mencoba akun lain, misalnya **Direktur** setelah proposal diteruskan. **Operasional B** memiliki kotak masuk terpisah. Transaksi tersimpan di demo bersama. Tombol **Panduan interaktif** di halaman pemilihan peran menjalankan simulasi di peramban tanpa mengubah proposal.

Gunakan demo untuk latihan. [DAT mandiri di 3210](STANDALONE.md) mulai tanpa akun, departemen, SOP contoh atau proposal. Jalankan aktivasi ADMIN hanya saat siap mengatur akses. Akses LAN dan produksi tetap terpisah.

## Apa yang mengikuti demo

Perubahan kode bersama di `app/`, `components/` dan `lib/` masuk ke satu paket aplikasi. Contohnya perbaikan tampilan formulir, alur pemeriksaan, logika validasi umum dan panduan interaktif. Rilis demo yang lolos pemeriksaan diterapkan otomatis ke standalone. Menyimpan file atau melakukan transaksi di demo tidak memulai rilis.

| Bagian | Demo | Standalone |
|---|---|---|
| Login | Pilih satu dari 18 akun latihan tanpa kata sandi atau MFA | Aktivasi pegawai dan autentikator |
| Berkas | Daftar berkas contoh | Dokumen uji yang lolos pemindaian |
| Proposal | Kasus UAT dan simulasi aplikasi pusat | Pengajuan manual lokal |
| Konfigurasi | Pengaturan latihan | Administrator, peran khusus, SOP dan email uji |
| Penyimpanan | `dat_pilot` | `dat_local` |

Mode dibaca dari konfigurasi server pada saat aplikasi dijalankan. Database, volume, akun, sesi, aturan dan hasil persetujuan tidak disalin antarlingkungan. Fitur yang khusus untuk simulasi tetap berada di demo. Fitur yang memerlukan layanan atau skema khusus harus diaktifkan dan diuji di lingkungan terkait.

## Langkah operator

Dari direktori proyek pada server, jalankan perintah berikut saat perubahan siap dirilis.

```bash
deploy/release
deploy/release check
```

Ketika kedua web sedang berjalan, `deploy/server/dat up` dan `deploy/standalone/dat up` juga menjalankan rilis bersama. Instalasi awal atau menyalakan kembali layanan yang berhenti dapat dilakukan secara mandiri. Setelah keduanya aktif jalankan `deploy/release` agar versi kembali sama. Operator harus menjadwalkan rilis saat pengguna selesai menyimpan pekerjaan. Web dan pekerja akan dimulai ulang sebentar. Muat ulang tab peramban setelah rilis.

1. Pemeriksaan awal memastikan web dan pekerja sehat serta memakai versi yang sama dalam masing-masing instalasi. Kunci lokal mencegah rilis bersama berjalan bersamaan.
2. Satu image Docker dibuat dari kode pada server. Jika kedua instalasi sudah menjalankan image itu, sistem memeriksa kembali mode dan status lalu selesai.
3. Sebelum penggantian, aplikasi baru memeriksa setiap skema dalam transaksi hanya baca. Pengujian alur standalone memakai database dan akun sementara. Setiap instalasi dicadangkan secara terpisah dan hasil pemulihannya diperiksa.
4. Demo diperbarui dahulu. Setelah pemeriksaan berhasil, standalone diperbarui dengan image yang identik. Pemeriksaan memvalidasi identitas image web dan pekerja, mode API serta mode halaman.
5. Jika pembaruan gagal sesudah penggantian dimulai, skrip mencoba mengembalikan image aplikasi sebelumnya dari masing-masing instalasi. Periksa hasil dan status layanan. Pemulihan aplikasi tidak menghapus transaksi pengguna.

### Saat pembaruan antivirus dijeda sementara

Untuk uji lokal, `deploy/standalone/dat pause-updates` menjeda proses FreshClam di kontainer DAT yang sedang berjalan. Mesin ClamAV tetap aktif. Jeda berakhir saat proses dilanjutkan atau kontainer pemindai dimulai ulang. Lakukan rilis melalui `deploy/release` supaya kedua instalasi memakai image yang sama. Perintah ini hanya mengganti layanan web dan pekerja.

Jika FreshClam sedang dijeda dan definisi telah berumur lebih dari 24 jam, rilis bersama memeriksa bahwa ClamAV masih menjawab dengan versi bertanggal valid dan pemindaian menolak berkas. Pengujian pada database sementara memeriksa akun, peran, SOP, karantina PDF, JPEG dan PNG, penolakan pengajuan serta tidak adanya proposal baru. Rilis berhenti bila pemindai tidak merespons atau berkas tersebut lolos. Pengujian lengkap persetujuan serta email ditunda sampai pemindaian pulih.

Dalam kondisi itu `deploy/release check` menampilkan peringatan dan memeriksa kesamaan versi. Pemeriksaan penuh `deploy/standalone/dat check` tetap gagal sampai definisi kembali mutakhir. Pengguna dapat mencoba alur dengan data latihan di demo. Unggah ulang dokumen uji di standalone setelah layanan pulih.

Sesudah IT memulihkan akses pembaruan, jalankan `deploy/standalone/dat resume-updates`. Setelah definisi diperbarui, jalankan `deploy/standalone/dat check`, `deploy/standalone/dat test` dan `deploy/release check`. Jalankan pengujian lengkap secara eksplisit walaupun image belum berubah.

### Perubahan skema atau kegagalan

Rilis bersama tidak menjalankan migrasi maupun mengisi ulang data demo. Bila skema memerlukan migrasi, hentikan promosi, tinjau kompatibilitas dan uji migrasi pada salinan terpisah. Gunakan prosedur pemeliharaan dan cadangan masing-masing instalasi. Jangan menyamakan database dengan menyalin volume. Jika proses terputus paksa, periksa status layanan dan image lokal `dat-server:previous` serta `dat-standalone:previous` sebelum meneruskan.

### Pemeriksaan antarmuka

Dengan Playwright dan Chromium terpasang, jalankan pengujian berikut. Atur `CHROMIUM_PATH` jika perlu. Pengujian memakai halaman masuk yang aktif dan respons API tiruan untuk pemeriksaan setiap peran. Tidak dibutuhkan kata sandi.

```bash
GUIDE_PORT=3200 node tests/guide.mjs
GUIDE_PORT=3210 node tests/guide.mjs
```

Untuk memeriksa tampilan ponsel, tablet dan desktop, jalankan pengujian antarmuka pada kedua aplikasi. Pengujian memakai respons API tiruan, memeriksa perpindahan fokus dengan tombol Enter dan Escape, serta meniru preferensi kontras tinggi, pengurangan transparansi dan pengurangan gerak. Pada demo, pengujian juga membalik pilihan departemen saat animasi masih berjalan.

```bash
GUIDE_PORT=3200 node tests/interface.mjs
GUIDE_PORT=3210 node tests/interface.mjs
```

Untuk meninjau perubahan secara manual, buka **Tampilan** dari ikon palet pada akun pegawai. Pilih **Animasi → Kurangi gerakan** lalu **Simpan tampilan**. Perpindahan tab langsung menunjukkan pilihan baru. Pilih **Ikuti sistem** untuk mengikuti pengaturan perangkat.
