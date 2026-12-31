# DAT V2 · Status layanan dan pratinjau notifikasi

**Tahap ketiga, uji lokal 30 Desember 2026.** Bagian ini menerapkan tampilan lokal DAT-V2-19 dan pratinjau DAT-V2-08. Pengaturan tampilan, aturan Playbook, otorisasi keputusan, rilis, opt-in dan antrean pengiriman yang sudah ada tetap berlaku. Membuka pratinjau tidak mengirim pesan.

## Mencoba dengan data latihan

1. Di [demo](http://127.0.0.1:3200) pilih **Komersial A → Sekretaris → Coba V2 → Integrasi**. Direktur demo dapat memakai jalur yang sama. Di [standalone](http://127.0.0.1:3210) masuk sebagai Administrator, lalu pilih **Settings Center → Integrasi**.
2. Pilih **Periksa lagi** untuk melihat waktu pemeriksaan, layanan dan antrean. Jika pemindai standalone menunjukkan **Gangguan**, unggahan masuk karantina. Gunakan berkas contoh di demo untuk latihan.
3. Di bawah status layanan, buka **Contoh kartu notifikasi**. Pilih **WhatsApp** atau **Email** lalu ubah **Contoh peristiwa**. Contoh fiktif dapat dicoba meskipun kotak masuk kosong. Tautan contoh dinonaktifkan.
4. Untuk mencoba tautan, tutup pengaturan dan pilih **Kotak masuk → Pratinjau notifikasi** dengan akun Sekretaris, Direktur, PIC, atau Manajer. Pilih kanal, lalu **Buka di DAT** pada kartu. Sekretaris dapat mencoba proposal yang baru masuk. Direktur dapat mencoba buku yang sudah diteruskan dan belum diputuskan.
5. Untuk menguji izin, salin alamat **Buka di DAT** dari menu peramban ke jendela privat. Masuk memakai akun penerima yang sama untuk membuka proposal. Coba kembali dengan akun lain untuk melihat penolakan tanpa informasi proposal. Sesi demo dan standalone terpisah.
6. Untuk petunjuk di layar, pilih **Panduan → Kenali halaman ini → Selanjutnya**. Panduan menyorot tombol yang tersedia untuk peran dan halaman saat ini.

![Pratinjau WhatsApp pada ponsel dengan data latihan](screenshots/v2-notifikasi.png)

## Cara membaca status

| Layanan | Yang diperiksa |
|---|---|
| OCR lokal | Tesseract dan perender PDF harus berhasil membaca kata ETALASE di PDF contoh bawaan. Hasil pemeriksaan dipakai ulang hingga 30 detik. Setiap buku tetap memiliki hasil OCR sendiri. Jika AI tidak tersedia, periksa buku lengkap secara manual. |
| AI generatif dan PSrE | Model generatif dan penyedia tanda tangan tersertifikasi belum terhubung. Pencarian kutipan, paraf dan stempel internal tersedia sesuai pengaturan. |
| Pemindai berkas | Demo memakai simulasi. Standalone membaca kesiapan ClamAV dan umur definisi, tanpa memicu pembaruan. |
| API CORE dan WhatsApp | Demo menampilkan simulasi dan jumlah pekerjaan menunggu atau bermasalah di departemen pengguna. Kedua integrasi eksternal belum tersedia di standalone. |
| Email | Standalone menampilkan jumlah antrean kotak surat uji lokal, termasuk pengiriman ulang dan kegagalan. Demo hanya menyediakan pratinjau. Kesehatan SMTP perusahaan belum diuji. |
| Database | Aplikasi berhasil membaca antrean. Uji cadangan dan pemulihan dilakukan melalui prosedur rilis. |

![Status layanan dalam Settings Center demo](screenshots/v2-integrasi.png)

## Peristiwa dan akses

- Sekretaris melihat pengajuan yang perlu diperiksa, klarifikasi, tindak lanjut keputusan, pengingat rilis atau gangguan pengiriman. Direktur melihat buku yang menunggu keputusan.
- PIC dapat melihat permintaan koreksi. Kartu klarifikasi hanya muncul bagi penerima yang dituju Sekretaris dan tetap menautkan riwayat percakapan setelah ditutup. Penutupan otomatis saat Direktur memutuskan tidak mengubah kartu penerima.
- Kartu hasil PIC dan Manajer mensyaratkan publikasi untuk penerima aktif yang masih ditugaskan. Proposal terintegrasi juga mensyaratkan ACK untuk peristiwa dan revisi yang sama. Pencabutan membatalkan kartu hasil.
- Satu kartu mewakili keadaan yang relevan bagi akun pada revisi terkini. Kartu berisi nomor pelacakan DAT, nomor revisi dan pesan umum. Judul bebas, isi buku, jawaban klarifikasi, alasan serta hasil keputusan tidak dimasukkan dalam kartu.
- Tautan memerlukan sesi aktif. Server mencocokkan kembali akun, peran, akses kotak masuk, revisi dan jenis peristiwa saat dibuka. Tautan tidak memiliki batas jam tersendiri. Akses berakhir ketika syarat tersebut berubah. Membuka buku dapat mencatat akses seperti biasa. Keputusan tetap membutuhkan konfirmasi Direktur.
- Pratinjau dalam aplikasi tersedia atas permintaan, termasuk bagi pengguna yang menonaktifkan WhatsApp. Opt-out tetap menghentikan pengiriman opsional. Tidak ada pekerjaan pengiriman baru yang dibuat melalui pratinjau.

## Catatan teknis dan batas uji

Endpoint baca baru adalah `GET /api/integration-status`, `GET /api/notices` dan `GET /api/notices/{key}`. Kunci tautan berfungsi untuk menemukan kartu setelah otorisasi. Tidak ada token sesi, alamat server penyedia atau kredensial dalam respons status. Tidak ada migrasi skema.

Operator dapat menjeda pengiriman WhatsApp simulasi melalui `DAT_WA_PAUSED=1` pada konfigurasi bersama demo. Terapkan konfigurasi yang sama pada web dan worker saat keduanya dibuat ulang. Nilai bawaan atau `0` melanjutkan pengiriman sesuai kebijakan dan izin terkini. Jeda mempertahankan pekerjaan tertunda, tidak menghentikan callback CORE dan tidak membatalkan pekerjaan yang sudah diproses. Perubahan konfigurasi ini tidak otomatis diterapkan oleh **Periksa lagi**. Sakelar darurat langsung dengan persetujuan dan audit admin masih perlu dibangun.

Template yang dapat diedit, jam tenang, tenggat tautan berbasis waktu, pemantauan berkala, konfigurasi penyedia, pengiriman nyata dan validasi sandbox tetap menunggu tahap berikutnya serta keputusan terkait di [panduan produksi](PRODUCTION.md). Ikuti [siklus rilis lokal](RELEASE-LIFECYCLE.md).
