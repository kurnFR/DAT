# DAT V2 · Panduan uji lokal

> **Tahap keempat V2** · [Antrean, favorit, pintasan, akses buku, SLA dan templat alasan](V2-QUEUE.md). Empat sakelar baru tersedia di tab **Tampilan**.

> **Tahap kedua V2** · [Panduan AI Playbook, klarifikasi Direktur, tanda tangan dan stempel](V2-REVIEW-TOOLS.md). Buka tab **Aturan & keputusan** di Settings Center.

**30 Desember 2026.** Empat prioritas pertama dari [PRD V2](PRD-DAT-Improvement-Prototype-V2.md) tersedia untuk uji lokal bertahap. Semua pengaturan tambahan awalnya **nonaktif**, termasuk yang direkomendasikan aktif pada draf. Alur pengajuan, verifikasi, penerusan, keputusan, Hold dan rilis tetap berlaku. Ketentuan [rilis lokal](RELEASE.md) dan [persetujuan produksi](PRODUCTION.md) tetap terpisah.

## Mencoba di demo

1. Buka [demo](http://127.0.0.1:3200). Pilih **Komersial A → Sekretaris** atau **Direktur**, lalu **Coba V2** di dekat **Panduan**.
2. Untuk latihan tanpa mengubah proposal, buka **Coba perbandingan**. Contoh memakai data sintetis. Klik **Perubahan berikutnya**. Total berubah dari Rp12.000.000 menjadi Rp14.000.000, selisih +Rp2.000.000 atau +16,67%. Pilih **Legal** untuk melihat perubahan klausul. Tutup panel tanpa menyimpan bila hanya ingin melihat contoh.
3. Untuk mencoba di buku, pilih **Aktifkan semua → Simpan pengaturan**, lalu tutup panel. Pengaturan tersimpan untuk akun demo itu dan berlaku bagi penguji lain yang memakai akun yang sama. Lakukan terpisah pada Sekretaris dan Direktur. Data dan pengaturan demo tidak disalin ke standalone.
4. Sebagai Sekretaris, buka proposal lalu **Buka buku PDF**. Pilih **Sorotan** atau **AI Review**. Gunakan **Periksa proposal** untuk kembali ke verifikasi. Sebagai Direktur, buka proposal yang telah diteruskan. Buku tampil langsung dengan gulir berkelanjutan. Tombol keputusan membuka dialog **Ya / Tidak**. Untuk latihan tanpa keputusan, pilih **Tidak**.
5. Untuk kembali ke tampilan semula, pilih **Coba V2 → Matikan semua → Simpan pengaturan**, lalu buka kembali buku. Catatan dan hasil pemeriksaan yang sudah tersimpan tetap ada.

## Mengatur standalone

Buka [standalone](http://127.0.0.1:3210) sebagai Administrator. Pilih **Settings Center** pada menu manajemen akses. Pilih departemen dan peran terlebih dahulu karena mengganti cakupan membatalkan draf pengaturan. Cari fitur, ubah sakelar, tinjau daftar perubahan, isi alasan lalu klik **Simpan pengaturan**. Buka kembali buku dengan akun penguji yang sesuai. Administrator tetap tidak memiliki kewenangan memutuskan.

Setiap cakupan menyimpan sepuluh nilai tampilan. Sistem memakai konfigurasi pertama yang berlaku dalam urutan berikut.

1. Kombinasi departemen dan peran.
2. Departemen untuk kedua peran.
3. Peran untuk seluruh departemen.
4. Semua departemen dan kedua peran.
5. Bawaan nonaktif.

**Matikan semua** hanya berlaku untuk cakupan terpilih. Periksa pengaturan yang lebih spesifik sebelum menyimpulkan seluruh pengguna telah kembali ke tampilan awal. **Ikuti pengaturan induk** melepaskan konfigurasi khusus setelah disimpan. Untuk mengembalikan versi lama, pilih **Riwayat versi → Pratinjau**, tinjau cakupan dan isi alasan, lalu simpan sebagai versi baru. Jika ada konflik versi, muat ulang dan tinjau versi terbaru. Riwayat menampilkan maksimal 100 entri di standalone dan 20 entri per akun demo.

## Enam pengaturan

| Pengaturan | Cara memeriksa hasil |
|---|---|
| Lebar AI Review | Seret pegangan vertikal di tepi kiri panel ke kiri untuk memperlebar atau ke kanan untuk mempersempit. Klik dua kali untuk memulihkan lebar awal. Lebar diingat per akun di browser ini, terpisah untuk layar lebar dan sempit. Pada layar yang terlalu kecil, panel memakai lebar yang tersedia. |
| Dokumen pembanding | Tombol versi hanya muncul bila ada versi pembanding. **Original** membuka versi lama untuk dibaca. Pilih **Kembali ke revisi** untuk melanjutkan pemeriksaan. Di layar lebar, **Seimbang** membuka kedua versi. Sesuaikan **Lebar original** atau pilih **Tutup perbandingan** untuk kembali ke satu buku. |
| Ringkasan AI | Buka **Sorotan**. Klik kutipan biaya, jadwal, legal, promo, KPI atau lampiran untuk menuju halaman sumber. OCR menunjukkan keterbacaan teks. Cocokkan dengan PDF. Temuan SOP mengikuti aturan yang berlaku di standalone. |
| Navigasi perubahan | Pilih **Lihat perbandingan revisi**, lalu panah kiri atau kanan. Saat fokus di area perbandingan, gunakan Alt + ↑ atau Alt + ↓. Pasangan kutipan yang diketahui akan disorot di kedua versi bila kedua panel tersedia. |
| Filter perubahan | Pilih jenis atau centang **Hanya angka dan klausul**. Filter memerlukan navigasi atau tabel. |
| Tabel sebelum dan sesudah | Pilih baris untuk membuka bukti. Nominal rupiah tunggal yang jelas dihitung secara deterministik. Nilai ambigu ditandai tidak pasti. Jika nilai awal nol, persentase tidak ditampilkan. Centang **Diperiksa di sesi ini** hanya untuk membantu Sekretaris selama buku terbuka. |
| Pertanyaan cepat | Pilih **AI Chat**, pilih contoh seperti **Apa perubahan revisi?**, lalu **Tanya asisten**. Riwayat tampilan dibatasi 10 tanya jawab saat buku terbuka dan direset ketika data pemeriksaan dimuat ulang. |

![Dua versi buku latihan dan tabel perubahan dengan sorotan total biaya](screenshots/v2-perbandingan-panel.png)

![Pegangan vertikal saat Direktur memperlebar AI Review](screenshots/v2-lebar-ai.png)

**Pengaturan melalui keyboard** · Tekan Tab sampai pegangan **Lebar AI Review** mendapat fokus. Panah kiri memperlebar panel dan panah kanan mempersempitnya. Tahan Shift untuk langkah lebih besar. Home memilih lebar minimum, End memilih lebar maksimum, dan Enter memulihkan ukuran awal.

## Batas uji dan rincian teknis

- Original adalah buku tepat sebelum versi aktif dalam proposal yang sama. Direktur hanya dapat membaca buku lama dan teks OCR-nya bila buku lama pernah diteruskan. Revisi pertama atau versi yang tidak diizinkan tidak memiliki pembanding. Gunakan simulasi untuk melihat dua versi tanpa mengirim koreksi sungguhan.
- Asisten menggunakan OCR lokal dan pencarian kutipan. AI tidak mengambil keputusan. Saat OCR tidak tersedia, periksa PDF secara manual. Skor risiko otomatis, LLM, koneksi CORE, notifikasi eksternal dan tanda tangan tersertifikasi tidak termasuk tahap ini.
- `GET/POST /api/review-settings` mengelola konfigurasi tampilan. Standalone mencatat versi dan alasan di `account_changes`. Demo memakai preferensi `presentation` per akun. Tidak ada migrasi skema. Perintah `OPEN` menyertakan konfigurasi efektif dan metadata pembanding yang diizinkan. `ORIGINAL_PAGE` memeriksa lagi hak akses, status fitur, hubungan revisi, hash, manifest dan nomor halaman. Akses halaman tercatat di `review_events`.
- Saat pembaruan antivirus dijeda dan definisi kedaluwarsa, unggahan standalone tetap dikarantina. Pengujian lengkap dengan berkas baru dan email standalone menunggu pemulihan pemindai. Gunakan data uji di demo.

## Hasil pemeriksaan 30 Desember 2026

- `npm run check`, build, 69 tes aplikasi pada database sementara dan uji alur browser sampai rilis hasil serta audit sintetis lulus. Uji browser tambahan memakai dua PDF sintetis, memeriksa sorotan kedua versi, filter, perhitungan nominal, riwayat pertanyaan, serta perpindahan versi di layar kecil.
- Uji standalone terisolasi memeriksa izin Administrator, konflik versi, pewarisan dan karantina. Uji persetujuan dari unggahan baru serta pengiriman email standalone masih tertunda.
- `deploy/release check` memverifikasi web dan worker kedua instalasi pada image `679657409ff7`. Uji panduan dan antarmuka di kedua port lulus dengan API peran tiruan. Tidak ada aktivasi fitur pada akun pengguna oleh proses rilis.
- Kondisi 12 proposal demo tetap sama sebelum dan setelah rilis. UAT-04 dan UAT-10 sudah berstatus `MISMATCH` karena hasil atau metode berbeda dari skenario latihan. Riwayat pengguna tidak diubah. Saat pemeriksaan, UAT-12 berstatus `FORWARDED` dan bisa dipakai untuk membuka buku sebagai Direktur.
