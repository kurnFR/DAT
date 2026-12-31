# DAT lokal untuk uji pengajuan manual

> **Tema aplikasi** · [Panduan sepuluh tema, pratinjau, dan kunci per departemen](THEMES.md). Administrator mengelola tema di tab **Tema aplikasi**. Pengguna mencoba tema melalui ikon palet **Tampilan**. Di port 3200, pilih **Administrator demo** untuk menguji kebijakan tema tanpa mengubah standalone.

> **Tahap keempat V2** · [Antrean, favorit, pintasan, akses buku, SLA dan templat alasan](V2-QUEUE.md). Empat sakelar baru tersedia di tab **Tampilan**.

> **Tahap kedua V2** · [Panduan AI Playbook, klarifikasi Direktur, tanda tangan dan stempel](V2-REVIEW-TOOLS.md). Buka tab **Aturan & keputusan** di Settings Center.

> **Uji lokal 30 Desember 2026** · Lihat [panduan adopsi V2](V2-LOCAL.md) untuk empat prioritas awal. Semua fitur tambahan mulai nonaktif.

**30 Desember 2026 · Khusus data uji.** Buka [DAT lokal](http://127.0.0.1:3210) dari peramban di server. Gunakan profil peramban tersendiri. Akses dari LAN dan VPN belum dibuka. Jangan unggah dokumen rahasia atau masukkan kredensial CORE dan Microsoft 365.

| Lingkungan | Cara masuk | Isi awal |
|---|---|---|
| [Uji mandiri di 3210](http://127.0.0.1:3210) | Aktivasi ADMIN, lalu buat akun uji dengan autentikator | Kosong, termasuk akun, departemen, SOP dan proposal |
| [Pilot di 3200](SERVER.md) | Akun latihan seperti SECRETARY-A | 12 proposal sintetis, termasuk simulasi integrasi |

### Jika muncul “Host tidak valid”

Gunakan [127.0.0.1:3210](http://127.0.0.1:3210) atau [localhost:3210](http://localhost:3210) di peramban server. Pilih satu alamat untuk seluruh proses aktivasi dan masuk. Masing-masing alamat memiliki sesi tersendiri. Tautan bukti dan email uji menggunakan alamat 127.0.0.1.

Jika menggunakan penerusan port SSH, buka port lokal 3210 yang diteruskan ke 127.0.0.1 port 3210 di server. Alamat IP LAN, nama mesin dan nomor port lain tidak diterima. Penolakan alamat terjadi sebelum pemeriksaan kode aktivasi. Gunakan kembali kode yang masih berlaku.

## Masuk pertama kali

Gunakan demo di port 3200 untuk latihan. Instalasi mandiri baru di port 3210 tetap kosong sampai operator menjalankan perintah berikut di terminal privat server. Perintah ini membuat departemen sistem DAT dan akun ADMIN untuk aktivasi pertama. Memulai ulang layanan atau menjalankan migrasi kembali tidak menghapus atau mengisi data pengguna.

```bash
cd ~/Desktop/python/DAT
deploy/standalone/dat bootstrap
```

1. Baris pertama berisi ID `ADMIN`. Salin kode 64 karakter pada baris kedua. Kode berlaku 30 menit. Waktu kedaluwarsa yang diakhiri Z menggunakan UTC.
2. Buka [halaman masuk](http://127.0.0.1:3210), pilih **Aktivasi akun**, masukkan ID dan kode, lalu pilih **Lanjutkan**.
3. Pindai QR dengan aplikasi autentikator yang mendukung [TOTP](https://www.rfc-editor.org/rfc/rfc6238.html). Pilihan **Masukkan kunci secara manual** tersedia jika kamera tidak dapat digunakan. Jaga kerahasiaan QR, kunci dan kode.
4. Buat kata sandi unik minimal 15 karakter. Masukkan enam digit terbaru dan pilih **Aktifkan dan masuk**. Untuk masuk lagi, gunakan ID, kata sandi dan kode baru. Tunggu pergantian kode setelah aktivasi karena satu kode hanya diterima satu kali.

Sebelum aktivasi selesai, menjalankan ulang `bootstrap` mengganti kode sebelumnya. Setelah berhasil, perintah tersebut menolak membuat ulang akun. Lima kegagalan masuk mengunci akun selama lima menit. Sesi berlaku delapan jam. Jika autentikator ADMIN hilang, operator server yang berwenang dapat menjalankan `deploy/standalone/dat reset-admin --invalidate-credentials`. Perintah ini segera membatalkan sesi, kata sandi dan autentikator lama serta menerbitkan kode aktivasi pengganti.

## Panduan interaktif dan proposal contoh

Sesudah masuk di port 3210, klik **Panduan** di samping judul halaman atau **Coba simulasi proposal** di kotak masuk kosong. Manajer dan Administrator dapat mengikuti seluruh simulasi dengan akun masing-masing.

- **Kenali halaman ini** menyorot kontrol sesuai peran dan halaman yang sedang terbuka. Pilihan **Manual** pada menu **Jalur masuk** menyaring daftar. Tombol **Proposal baru** untuk mengunggah berkas hanya muncul bagi PIC dan Sekretaris yang memiliki pasangan PIC–Manajer aktif di departemennya.
- **Unggah manual** menggunakan contoh pengadaan etalase Rp12.000.000. Ikuti contoh sejak PIC membuat proposal hingga PIC dan Manajer dapat mengunduh hasil persetujuan.
- **CORE · Simulasi** memperlihatkan contoh kiriman dari aplikasi pusat dan konfirmasi penerimaan hasil (ACK). CORE belum terhubung. Kiriman asli dari aplikasi lain belum tersedia di port 3210.

Klik **Selanjutnya** untuk mengikuti sorotan dan **Kembali** untuk mengulang langkah. Gunakan **Selesai**, tombol **×** atau **Esc** untuk keluar. Area yang disorot hanya untuk dilihat selama panduan terbuka. Simulasi memakai data contoh di peramban tanpa mengganti peran, membuat proposal, mengirim pemberitahuan atau mencatat keputusan.

### Alur kerja dengan akun terpisah

Langkah berikut menyimpan data di lingkungan yang sedang dibuka. Untuk latihan, buka [demo](http://127.0.0.1:3200) dan gunakan **Ganti peran**. Biarkan DAT mandiri kosong sampai siap diaktifkan.

1. **PIC atau Sekretaris** membuka **Kotak masuk → Proposal baru**. Isi judul, nomor, kategori, PIC dan referensi persetujuan awal. Periksa Manajer. Pilih dokumen dan lampiran, lalu klik **Kirim proposal**. **Simpan draf** belum mengirim proposal.
2. **Sekretaris** memilih **Kotak masuk → Perlu verifikasi**, membuka proposal lalu memilih **Buka buku PDF**. Periksa PIC, Manajer, bukti awal dan urutan lampiran. Pilih nama lampiran untuk melompat ke halaman awalnya. Gunakan **Perbesar**, **Perkecil**, **Pas lebar** atau **Layar penuh**. Pilih **Baca** untuk menggulir pada layar sentuh. Sorotan kuning muncul otomatis bila OCR menemukan poin penting. Klik **Telusuri** untuk berpindah dari satu sorotan ke sorotan berikutnya. Sejak pemeriksaan awal, Sekretaris dapat memakai [alat anotasi PDF](ANNOTATIONS.md) untuk menambahkan kotak, lingkaran, teks berformat, stabilo, goresan pena, coretan dan paraf. Pilih warna lewat palet atau kode HEX. Gunakan **Catatan tinjauan** untuk catatan umum.
3. **Sekretaris** mencentang pernyataan pemeriksaan dan memilih **Verifikasi proposal**. Buku tetap terbuka. Jika lengkap, klik **Teruskan ke Direktur**. Periksa nomor dan revisi di dialog lalu pilih **Ya** untuk mengirim dan mengunci catatan. Pilih **Tidak** atau tekan Escape untuk kembali ke buku tanpa mengirim. Untuk berkas manual yang salah, gunakan **Minta koreksi berkas**, isi alasan, lalu pilih **Kirim permintaan koreksi** sebelum atau sesudah verifikasi, selama buku belum diteruskan. Verifikasi atau pengiriman permintaan koreksi mencatat penerimaan satu kali per versi. Membuka buku hanya mencatat akses. Untuk buku lama yang sudah diverifikasi tetapi belum memiliki catatan penerimaan, penerimaan dicatat saat penerusan.
4. **Direktur pribadi** memilih proposal di **Kotak masuk** atau judul proposal aktif di **Dashboard**. Buku langsung memenuhi layar aplikasi. Gulir ke bawah dan ke atas dalam mode **Baca**. Panel **AI Review** menampilkan **Sorotan** beserta perubahan teks jika tersedia, **AI Chat** untuk bertanya, dan **Detail** untuk memeriksa lampiran, riwayat dan catatan Sekretaris. Seret pegangan kiri **AI Review** ke kiri untuk memperlebar atau ke kanan untuk mempersempit. Klik dua kali pada pegangan untuk kembali ke ukuran awal. Lepas sematan panel agar panel menutup otomatis saat membaca. Di layar sempit, ketuk **AI Review** untuk membuka panel dan ketuk kutipan untuk kembali ke halaman sumber. Pilih **Setujui**, **Tolak** atau **Minta revisi** di bawah buku. Periksa tindakan, nomor dan revisi di dialog. Isi alasan bila perlu, lalu pilih **Ya** untuk mencatat keputusan. Pilih **Tidak** atau tekan Escape untuk kembali ke buku tanpa mencatat keputusan.
5. **Sekretaris** memeriksa hasil dan penerima di **Distribusi hasil**. Setelah stempel persetujuan siap, pilih **Rilis hasil → Konfirmasi rilis**. Untuk penolakan atau revisi, isi alasan sebelum rilis. **PIC dan Manajer** membuka proposal setelah rilis untuk melihat hasil.

## Menyiapkan akses setelah aktivasi

Akun ADMIN mengelola akses, peran khusus, SOP, riwayat dan email uji serta membaca seluruh proposal yang dikirim. Buat akun terpisah untuk setiap pemeran. Gunakan profil peramban terpisah untuk membuka beberapa akun secara bersamaan.

1. Pilih **+ Departemen**. Gunakan kode seperti `HQ`. Kode dan ID pegawai menerima 2–30 huruf Latin, angka, tanda hubung atau garis bawah.
2. Pilih **Tambah pegawai**. Isi nama, jabatan, email uji unik, departemen dan peran. Gunakan alamat fiktif seperti `manager@example.invalid`. Buat **Manajer** dahulu, lalu **PIC** dengan manajer dari departemen yang sama.
3. Tambahkan **Sekretaris** dan **Direktur pribadi** di departemen itu. Tambahkan **Akun kelolaan · pencatat kertas** untuk jalur kertas. Peran lain yang tersedia adalah Pengendali bukti, Kepala departemen dan Auditor.
4. Setiap pembuatan akun menampilkan kode aktivasi sekali. Berikan secara privat dan ikuti langkah aktivasi masing-masing. Pilih pegawai untuk menerbitkan kode pengganti, mengubah profil, mencabut sesi atau menonaktifkan akun. Menerbitkan ulang kode juga membatalkan kata sandi dan autentikator sebelumnya. Pindahkan PIC aktif sebelum menonaktifkan manajer. Untuk mengganti peran atau departemen, buka pegawai, pilih penugasan baru lalu klik **Simpan dan cabut sesi**. Terbitkan ulang kode jika akun belum diaktifkan.
5. Gunakan **Riwayat** untuk melihat 30 tindakan terakhir. **Email uji** menampilkan status 30 peristiwa terbaru. Pilih **Muat ulang** untuk melihat pembaruan.

### Penyimpanan saat tinjauan

Catatan dan anotasi tersimpan otomatis di server setelah jeda singkat, ketika menutup jendela tinjauan dan sebelum tindakan berikutnya. Jika penyimpanan ditolak, jendela tetap terbuka. Salin catatan yang belum tersimpan sebelum memuat ulang. Nomor halaman dan zoom diingat dalam tab yang sama untuk pengguna dan buku yang sama. Menutup tab secara paksa dapat membatalkan perubahan terakhir. Alasan koreksi dan keputusan belum dikirim sampai tombol terkait diklik. Setelah penerusan, catatan Sekretaris terkunci.

## Administrator, peran dan tinjauan SOP

Fitur ini berlaku di DAT mandiri pada port 3210. Data pilot port 3200 tetap terpisah.

- **Proposal** memuat seluruh pengajuan lintas departemen. Saring berdasarkan departemen atau cari judul, nomor, PIC dan Manajer. Buka baris untuk memeriksa versi, status, lampiran, persetujuan awal, buku yang sudah tersedia, keputusan termasuk yang belum dirilis dan bukti final yang masih berlaku. Pembukaan detail dan unduhan dicatat di **Riwayat**. Draf pribadi dan anotasi kerja tetap dibatasi. ADMIN tidak memverifikasi, meneruskan, memutuskan atau merilis proposal.
- **Peran → Tambah peran** membuat peran khusus dengan satu akses dasar. Contohnya, buat kode `SEK-COMM` bernama Sekretaris Komersial dengan akses Sekretaris. Pilih peran itu pada formulir pegawai. Departemen pegawai menentukan cakupan akses. Klik nama peran untuk mengubah atau menghapusnya. Pindahkan penggunanya sebelum mengganti akses dasar atau menghapus peran. Delapan akses dasar dan akun ADMIN dilindungi.
- **Pegawai → pilih pegawai → Hapus pegawai** mengarsipkan akun dan mencabut kredensial. Nama dan ID dipertahankan agar bukti dan audit tetap dapat ditelusuri. Selesaikan pekerjaan terbuka dan pindahkan PIC sebelum mengubah penugasan atau menghapus pegawai. Untuk penghentian akses sementara gunakan **Nonaktifkan akun**.
- **AI & SOP → Tambah aturan** menyimpan versi aturan di PostgreSQL. Tetapkan departemen dan kategori, atau biarkan keduanya mencakup semua. Kategori harus cocok persis tanpa membedakan huruf besar dan kecil. Pilih aturan untuk mengubah, menonaktifkan atau menghapusnya. Perubahan menyimpan versi terdahulu. Instalasi baru tidak memiliki aturan contoh. ADMIN memasukkan aturan yang disetujui.

| Jenis aturan | Hasil di ruang tinjauan |
|---|---|
| Sorot teks | Tampilkan hingga enam baris pertama per aturan dengan nomor halaman dan pratinjau kuning |
| Periksa kelengkapan | Beri peringatan bila tidak ada kata kunci yang terbaca. Periksa dokumen asli sebelum menyimpulkan ada berkas yang kurang |
| Batasi kutipan AI | Keluarkan baris OCR yang cocok dari pencarian, perbandingan dan sorotan otomatis. Dokumen asli, data OCR tersimpan dan anotasi manusia tetap ada |
| Instruksi manual | Tampilkan tugas pemeriksaan meskipun OCR tidak tersedia |

**Sorotan otomatis.** Sekretaris dan Direktur melihat [pratinjau poin penting](G3.md#batas-bantuan-ai-dan-bukti) meskipun belum ada SOP khusus. Pilih **AI & SOP → Tambah aturan → Sorot teks** untuk menambah kata kunci seperti `biaya instalasi, ongkos kirim`. Aturan **Batasi kutipan AI** selalu didahulukan. Periksa setiap angka pada dokumen asli. Sorotan otomatis terpisah dari catatan yang disimpan dan tidak mengubah keputusan.

**Contoh latihan.** Pilih jenis **Periksa kelengkapan**, kategori `Pengadaan`, kata kunci `pajak, PPN` dan instruksi “Cocokkan komponen pajak dengan rincian harga”. Klik **Simpan aturan**. Sekretaris atau Direktur membuka buku terverifikasi dan melihat bagian **Bantuan AI lokal**. Ketik “Apa SOP yang berlaku?” pada **Tanya isi buku**. Klik kutipan untuk beralih ke halaman terkait, pilih **Terapkan sorotan**, lalu **Simpan draf**. Sorotan sementara tidak dimasukkan ke dokumen final secara otomatis.

Mesin memakai pencocokan teks OCR lokal. Kata kunci dipisahkan dengan koma dan satu kecocokan bagian teks sudah cukup. Gunakan aturan terpisah bila semua komponen wajib diperiksa. Instruksi bebas ditampilkan sebagai panduan kerja manusia. AI tidak menjalankan perintah, menilai kepatuhan secara mandiri atau membuat keputusan. Jika aturan yang berlaku berubah, buka ulang buku sebelum meneruskan atau mengonfirmasi keputusan elektronik. Sistem menggunakan hasil OCR yang tersimpan dan menerapkan versi aturan terbaru.

## Kotak email uji

Saat pengajuan masuk, Sekretaris mendapat pemberitahuan. Penerusan memicu pesan untuk Direktur. Pencatatan keputusan memicu pesan untuk Sekretaris. Publikasi hasil memicu pesan terpisah untuk PIC dan Manajer. Jumlah ini bergantung pada akun yang aktif dan memiliki akses.

Pekerja memeriksa antrean setiap 15 detik dan mengirim melalui SMTP ke [Mailpit](https://mailpit.axllent.org/docs/install/docker/) pada jaringan Docker privat. Hanya alamat uji di `example.invalid` yang diterima. Tidak ada port kotak surat di host, relai ke luar, email ke pegawai atau pengiriman WhatsApp. Pesan hanya berisi pemberitahuan umum dan tautan masuk lokal.

- **Diterima di kotak uji** berarti server SMTP lokal menerima pesan. Pilih **Lihat email** untuk membaca salinan pesan dan waktu penerimaan. Salinan ini tersimpan di PostgreSQL. Kotak Mailpit sendiri bersifat sementara.
- **Dibatalkan** berarti pemeriksaan akses, penugasan atau bukti gagal sebelum pengiriman.
- Kegagalan SMTP menjadwalkan percobaan ulang setelah 15 lalu 60 detik. Setelah tiga kegagalan, periksa layanan lalu pilih **Coba kirim ulang** pada pesan **Gagal**. Percobaan baru mempertahankan Message-ID. Tindakan admin dicatat di Riwayat.
- Penerimaan SMTP lokal belum membuktikan bahwa layanan email perusahaan akan mengantarkan pesan. Tim IT masih perlu menyetujui metode pengiriman, alamat pengirim dan kotak masuk uji.

## Pengujian dari awal hingga rilis

| Pemeran | Tindakan dan hasil yang diperiksa |
|---|---|
| PIC atau Sekretaris | Pilih **Proposal baru**. Isi referensi persetujuan awal fiktif dan unggah [PDF contoh](core/kontrak-1.pdf). Simpan draf atau kirim. Nomor proposal berbeda dari ID DAT |
| Sekretaris | Buka buku, periksa isi dan urutan lampiran, verifikasi dan teruskan ke Direktur. Untuk jalur kertas klik ikon printer setelah verifikasi. Permintaan pertama tercatat otomatis, termasuk jika dialog dibatalkan |
| Direktur atau pencatat kertas | Buka buku yang sama. Catat keputusan elektronik atau konfirmasi kembalinya berkas kertas. Coba setuju, tolak dan perlu revisi pada proposal terpisah |
| PIC dan Manajer | Sebelum rilis, pastikan hasil masih tersembunyi |
| Sekretaris | Rilis secara manual. Sertakan alasan untuk hasil negatif. Pastikan dokumen final persetujuan tersedia sebelum rilis |
| PIC dan Manajer | Setelah rilis, periksa hasil yang sama. Untuk revisi gunakan [versi kedua](core/kontrak-2.pdf), catatan perubahan dan bukti persetujuan baru |

Kirim maksimal lima berkas PDF, JPEG atau PNG, masing-masing hingga 2 MiB, total 100 halaman. Batas gambar masukan 16 megapiksel dan batas gabungan gambar buku 24 juta byte. Sistem menyimpan berkas asli dan membangun buku PDF dari gambar halaman. Periksa keterbacaan huruf kecil dan tanda tangan. Gunakan PDF tanpa enkripsi atau skrip. [ClamAV](https://docs.clamav.net/manual/Usage/ClamdProtocol.html) memindai berkas di jaringan Docker privat. Dalam operasi normal FreshClam memeriksa pembaruan setiap jam. Lihat [jeda sementara dan pemeriksaan rilis](RELEASE.md#saat-pembaruan-antivirus-dijeda-sementara) untuk prosedur uji lokal. Pemindai yang tidak dapat dihubungi atau definisi berumur lebih dari 24 jam akan menghalangi pengajuan. Jalankan pemeriksaan layanan, periksa pembaruan FreshClam, lalu unggah ulang berkas setelah pulih. Jangan melewati pemindaian.

OCR Tesseract berjalan pada CPU dengan bahasa Indonesia dan Inggris. Bantuan menggunakan kutipan teks dan perbandingan revisi. Instalasi ini tidak menghubungi Ollama, model eksternal atau CORE. Semua rilis memerlukan tindakan Sekretaris. Cap **UJI LOKAL** hanya untuk latihan.

## Menguji panduan di peramban

Jalankan `node tests/guide.mjs` dengan Playwright dan Chromium terpasang. Jika diperlukan, arahkan `CHROMIUM_PATH` ke program Chromium. Pengujian membuka antarmuka lokal di port 3210 dan menyimulasikan respons API untuk setiap peran. Pengujian memeriksa lokasi sorotan, navigasi dan akses unggah tanpa menggunakan akun tersimpan. Gunakan `deploy/standalone/dat test` untuk menguji alur server secara terpisah.

## Operasi server

Gunakan [rilis bersama](RELEASE.md) untuk menerapkan perubahan kode demo dan standalone. Gunakan `deploy/release check` untuk memeriksa kesamaan versi dan pemisahan mode.

Docker Compose menjalankan proyek `dat-standalone`. PostgreSQL 16 ada di kontainer `dat-standalone-db-1`. Basis data `dat_local` memakai volume persisten `dat-standalone_data` di `/var/lib/postgresql/data` dalam kontainer. PostgreSQL dan ClamAV tidak menerbitkan port host. Web hanya mendengarkan pada 127.0.0.1 port 3210. Volume terpisah menyimpan definisi antivirus.

Tidak perlu menyiapkan `.env`, `POSTGRES_PASSWORD` atau `DATABASE_URL`. Konfigurasi awal dibuat otomatis di `~/.config/dat-standalone/`. Pisahkan akses ke `db.env`, `owner.env`, `runtime.env` dan `backup.key` dari kode aplikasi. Jangan menyalin nilainya ke percakapan, Git atau catatan pengujian.

| Perintah dari direktori DAT | Fungsi |
|---|---|
| `deploy/standalone/dat check` | Memeriksa lima layanan, HTTP, PostgreSQL, migrasi, hak akses, kunci MFA, kebijakan, OCR, pemindai, antrean email dan konsistensi alur |
| `deploy/standalone/dat test` | Menjalankan enam skenario dengan basis data, akun dan kotak email sementara, memakai pemindai lokal, menguji gangguan SMTP, lalu membersihkan proyek pengujian |
| `deploy/standalone/dat backup` | Membuat cadangan terenkripsi, membuka dan memulihkannya ke basis data sementara untuk verifikasi |
| `deploy/standalone/dat schedule` | Memasang timer pengguna dan langsung menguji cadangan |
| `systemctl --user list-timers dat-standalone-backup.timer` | Memeriksa jadwal berikutnya |
| `journalctl --user -u dat-standalone-backup.service -n 20` | Memeriksa hasil pemulihan terakhir |
| `deploy/standalone/dat stop` | Menghentikan layanan dan mempertahankan volume. Timer tetap aktif |
| `deploy/standalone/dat up` | Menyiapkan konfigurasi awal bila belum ada, membangun aplikasi, menjalankan migrasi lalu memeriksa layanan |

Gunakan Node.js 24.10+ seri 24, Docker Compose v2 yang mendukung `!override` dan `!reset`, GnuPG, curl dan systemd pengguna. Server ini memakai Compose 2.35.1 dan mengaktifkan linger. Jalankan pemeriksaan sebelum dan sesudah pembaruan. Jangan menghapus volume data atau membuat ulang konfigurasi selama volume lama masih digunakan.

## Pemulihan dan batas penggunaan

Cadangan berjalan pukul **02.45 WIB** setiap hari di `~/.local/share/dat-standalone/backups/`. Setelah verifikasi berhasil, cadangan berumur sedikitnya 14 hari dihapus. Sesi, kode aktivasi dan tantangan masuk dikecualikan. Setelah pemulihan, terbitkan kembali kode aktivasi yang diperlukan. Pengujian memeriksa skema, konsistensi alur dan kemampuan membuka kunci autentikator yang aktif.

Salinan ini masih satu server. Kehilangan server juga dapat menghilangkan cadangan. Simpan kunci cadangan dan kunci MFA secara terpisah di penyimpanan rahasia yang disetujui sebelum menguji pemulihan lintas server. Jangan membawa akun, data uji atau kunci uji ke produksi. Untuk instalasi produksi siapkan basis data bersih, enkripsi penyimpanan, penyimpanan cadangan independen, arsip WAL dan uji pemulihan ke titik waktu tertentu.

Pada 30 Desember 2026 rilis lokal menggunakan image `1451f2331e17` di kedua layanan. Sebanyak 64 tes lulus di lingkungan terisolasi. Uji browser mencakup anotasi sebelum verifikasi, layar penuh, pemulihan draf setelah gagal menyimpan, serta pemulihan halaman dan zoom. Enam alur keputusan elektronik dan kertas diuji dengan database sementara. Aktivasi pertama diuji hanya di sana.

Database aktif di port 3210 dimulai kosong. Pemeriksaan setelah rilis memastikan hanya metadata migrasi, kebijakan rilis dan konfigurasi penyedia identitas nonaktif yang terisi. Database uji sebelumnya terpisah dan koneksinya dinonaktifkan. Cadangan terenkripsi sebelum dan setelah peralihan lolos uji pemulihan. Gunakan port 3200 untuk latihan. Status ini belum mencakup persetujuan produksi.

Pada 29 Desember 2026 pengujian lokal mencakup enam kombinasi keputusan, isolasi departemen, pencegahan penggunaan ulang kode, karantina dokumen rusak, 30 peristiwa email, pencabutan sesi, restart basis data dan pemulihan cadangan berisi enam proposal. Chromium menguji aktivasi, penambahan pegawai, pengiriman PDF, kotak masuk Sekretaris dan tampilan Direktur pada lebar 390, 768 dan 1280 piksel. Tampilan email diuji dengan data hasil uji pada tiga lebar yang sama. Uji perangkat fisik dan persetujuan pengguna belum dilakukan.

Dalam uji gangguan SMTP, kotak email dimatikan hingga tiga pengiriman gagal. Hanya administrator yang dapat mengantrekan ulang pesan gagal. Setelah kotak email diaktifkan, dua pekerja memproses antrean bersamaan. Pengujian memeriksa isi dan penerima 18 email unik melalui API Mailpit. Sebanyak 12 pemberitahuan publikasi dibatalkan karena akun PIC dinonaktifkan sebelum pengiriman sehingga penugasan Manajer juga tidak lagi berlaku. Seluruh 30 peristiwa tetap tercatat setelah PostgreSQL dimulai ulang.

Lihat [permintaan untuk IT](core/README.md) dan [daftar persetujuan produksi](PRODUCTION.md). Sebelum migrasi, lengkapi contoh proposal yang sudah disamarkan, integrasi CORE dan identitas, layanan pesan, uji AI di server GPU, HTTPS dan keputusan LAN atau VPN, uji keamanan dan pemulihan, serta persetujuan pemilik proses.
