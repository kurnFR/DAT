# Mengatur tema DAT

Tema berlaku setelah masuk. Halaman masuk, isi PDF, stempel, alur persetujuan dan hak akses tetap sama. Instalasi yang belum diatur memakai Corporate. Akun yang telah memilih tampilan sendiri tetap memakai pilihannya.

## Mencoba di demo

1. Buka [demo lokal](http://127.0.0.1:3200) dan pilih akun latihan.
2. Klik **Tampilan** dengan ikon palet. Pada layar kecil, cari ikon di dekat nama akun.
3. Pilih kartu tema untuk melihat pratinjau langsung. Pilih **Aksen → Sesuai tema** untuk memakai warna aslinya. Coba **Kecerahan → Terang** atau **Gelap**.
4. Klik **Simpan tampilan**. Pesan [Tampilan tersimpan](screenshots/themes/marina-ponsel.png) menyebutkan nama tema. Periksa **Tema aktif** di bagian atas panel setelah membukanya kembali. Tutup panel tanpa menyimpan untuk membatalkan. Pilih **Ikuti bawaan** dan simpan untuk menghapus pilihan tema pribadi.

Semua penguji yang memakai akun latihan yang sama berbagi preferensi. Perubahan di demo tidak mengubah standalone.

## Cakrawala

Pilih **Tampilan → Cakrawala → Simpan tampilan**. Gunakan **Terang** dan **Sesuai tema** untuk melihat warna contoh. Administrator bisa memilih **Cakrawala** di galeri **Tema aplikasi** dengan aturan bawaan dan kunci yang sama seperti tema lain.

![Kotak masuk Cakrawala](screenshots/themes/cakrawala.png)

- **Navigasi desktop** — Klik panah di samping logo DAT untuk beralih antara ikon dan menu lengkap. Seret tepi kanan bilah biru untuk mengubah lebar. Klik dua kali untuk kembali ke lebar awal. Dengan keyboard, fokuskan pembatas **Lebar navigasi**, gunakan panah kiri atau kanan lalu Enter untuk memulihkan ukuran awal. Browser mengingat lebar dan posisi lipatan per akun.
- **Pencarian cepat** — Klik **Cari menu** atau gunakan Ctrl + K (⌘ + K di Mac). Ketik nama menu, judul, nomor, atau PIC. Pilih hasil atau tekan Enter untuk membuka hasil teratas. Esc menutup pencarian. Pencarian memakai menu dan data kotak masuk yang sudah tersedia untuk akun tersebut.
- **Layar kecil** — Pada [ponsel](screenshots/themes/cakrawala-ponsel.png), gunakan menu bawah dan kolom pencarian di daftar proposal. Tampilan [gelap](screenshots/themes/cakrawala-gelap.png) mengikuti pilihan kecerahan.
- **Tinjauan dokumen** — Buku PDF mempertahankan tampilan, anotasi dan panel AI Review. Tampilan Administrator tetap memakai tab pengelolaan. Mengubah tema tidak mengubah izin atau isi proposal.

## Mencoba Administrator demo tanpa kata sandi

1. Klik **Ganti peran** bila sudah masuk. Di [halaman pemilihan peran](http://127.0.0.1:3200), klik **Administrator demo** di dekat **Panduan interaktif**. [Lihat posisi tombol di ponsel](screenshots/themes/pilih-peran.png).
2. Pilih **Terapkan untuk → Komersial** atau **Seluruh aplikasi**, lalu klik tema. Coba **Orchid** untuk navigasi atas pada desktop atau **Marina** untuk navigasi biru laut.
3. Pilih **Kunci tema dan aksen** untuk melihat hasil pada semua akun dalam cakupan tersebut. **Bawaan** tetap menghormati tema pribadi, termasuk tema yang pernah disimpan saat latihan.
4. Isi **Alasan perubahan** minimal tiga karakter, klik **Simpan tema** dan tunggu pesan sukses. Klik **Ganti peran**, pilih departemen yang sesuai dan masuk sebagai Sekretaris atau Direktur. Pada tab yang sudah terbuka, muat ulang setelah menyimpan pekerjaan.
5. Sesudah latihan, kembalikan kebijakan sebelumnya. Jika semula tidak ada pengaturan khusus, pilih **Ikuti tema aplikasi** untuk departemen atau **Kembali ke bawaan DAT** untuk seluruh aplikasi, isi alasan dan simpan.

Semua pengguna demo berbagi kebijakan tersebut. Administrator demo hanya dapat mencoba pengaturan tema, termasuk riwayat, kunci dan pengecualian per departemen. Pengelolaan pegawai, SOP dan hak akses tetap memerlukan Administrator standalone.

| Tema baru | Ciri di layar kerja desktop |
|---|---|
| [Cakrawala](screenshots/themes/cakrawala.png) | Bilah biru yang bisa dilipat, pencarian cepat, gradasi toska dan tabel dengan warna baris berselang-seling |
| [Indigo](screenshots/themes/indigo.png) | Navigasi terang di kiri, kartu angka terpisah, garis tabel halus dan aksen biru khas TailAdmin |
| [Marina](screenshots/themes/marina.png) | Navigasi biru laut, hijau toska pada kartu aktif dan tabel bernuansa sejuk |
| [Orchid](screenshots/themes/orchid.png) | Navigasi horizontal di atas, kartu membulat dan gradasi ungu |

Pada ponsel, navigasi bawah tetap mudah dijangkau. Pilihan **Apple** menjadi default untuk peran **Direktur** (pengguna tetap dapat mengganti kecuali dikunci Administrator). Pilihan lama Corporate, Midnight, Ocean, Emerald, Violet dan Minimal tetap tersedia. Pola menu, kartu dan warna diadaptasi dari referensi TailAdmin lokal. DAT tetap menggunakan komponen sendiri tanpa jaringan eksternal untuk font atau skrip tema.

## Menetapkan tema sebagai Administrator

1. Masuk sebagai Administrator di [standalone lokal](http://127.0.0.1:3210) lalu buka **Tema aplikasi** di halaman Manajemen akses. Menu yang sama tersedia di **Settings Center → Atur tema aplikasi**.
2. Pilih **Terapkan untuk** lalu **Seluruh aplikasi** atau satu departemen. Departemen bertanda **khusus** selalu mendahului pengaturan seluruh aplikasi, termasuk kunci global.
3. Pilih tema. Pratinjau hanya terlihat pada layar Anda sampai disimpan.
4. Pilih kebijakan **Bawaan** agar pengguna tetap boleh memilih, atau **Kunci tema dan aksen** untuk menyeragamkan tampilan. Kunci tetap mengizinkan perubahan kecerahan, huruf, kerapatan, navigasi dashboard dan gerakan.
5. Isi alasan perubahan lalu klik **Simpan tema**. Pengguna lain dapat memuat ulang halaman setelah menyimpan pekerjaan. Klik **Riwayat perubahan tema** untuk melihat 30 perubahan terakhir beserta alasan, akun dan waktu.

[Lihat galeri Administrator](screenshots/themes/admin.png) dengan contoh pengaturan departemen Komersial.

Untuk mencabut pengecualian departemen, pilih departemen lalu **Ikuti tema aplikasi**. Untuk mengembalikan pengaturan global, pilih **Seluruh aplikasi → Kembali ke bawaan DAT**. Isi alasan lalu simpan. Pilihan pribadi yang sebelumnya terkunci akan berlaku kembali bila diizinkan kebijakan aktif. Jika versi berubah sebelum penyimpanan, muat ulang dan tinjau pengaturan terbaru dahulu.

## Catatan implementasi

`/api/theme-settings` memeriksa sesi dan lingkungan. Di demo, sesi `DEMO-ADMIN` dan riwayat tema disimpan di `demo_theme_sessions` serta `demo_theme_changes`. Sesi ini tidak memiliki identitas bisnis. Di standalone, hanya Administrator yang dapat membaca atau mengubah kebijakan. Perubahan dicatat sebagai peristiwa `THEME:*` atau `THEME:<departemen>` di `account_changes` dengan pemeriksaan versi per cakupan. Akun biasa menyimpan preferensi melalui `/api/preferences`. Nilai `theme: null` menghapus pilihan tema pribadi saja. Mengubah kebijakan tidak menulis ulang preferensi pegawai atau pengaturan V2.
