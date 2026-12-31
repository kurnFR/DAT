# Mengatur tema DAT

Tema berlaku setelah masuk. Halaman masuk, isi PDF, stempel, alur persetujuan dan hak akses tetap sama. Instalasi yang belum diatur memakai Corporate. Akun yang telah memilih tampilan sendiri tetap memakai pilihannya.

## Mencoba di demo

1. Buka [demo lokal](http://127.0.0.1:3200) dan pilih akun latihan.
2. Klik **Tampilan** dengan ikon palet. Pada layar kecil, cari ikon di dekat nama akun.
3. Pilih kartu tema untuk melihat pratinjau langsung. Pilih **Aksen → Sesuai tema** untuk memakai warna aslinya. Coba **Kecerahan → Terang** atau **Gelap**.
4. Klik **Simpan tampilan**, atau tutup panel untuk membatalkan. Pilih **Ikuti bawaan** dan simpan untuk menghapus pilihan tema pribadi.

Semua penguji yang memakai akun latihan yang sama berbagi preferensi. Demo tidak memiliki akun Administrator dan tidak mengubah pengaturan standalone.

| Tema baru | Ciri di layar kerja desktop |
|---|---|
| [Indigo](screenshots/themes/indigo.png) | Navigasi terang di kiri, kartu angka terpisah, garis tabel halus dan aksen biru khas TailAdmin |
| [Marina](screenshots/themes/marina.png) | Navigasi biru laut, hijau toska pada kartu aktif dan tabel bernuansa sejuk |
| [Orchid](screenshots/themes/orchid.png) | Navigasi horizontal di atas, kartu membulat dan gradasi ungu |

Pada ponsel, navigasi bawah tetap mudah dijangkau. Pilihan lama Corporate, Midnight, Ocean, Emerald, Violet dan Minimal tetap tersedia. Pola menu, kartu dan warna diadaptasi dari referensi TailAdmin lokal. DAT tetap menggunakan komponen sendiri tanpa jaringan eksternal untuk font atau skrip tema.

## Menetapkan tema sebagai Administrator

1. Masuk sebagai Administrator di [standalone lokal](http://127.0.0.1:3210) lalu buka **Tema aplikasi** di halaman Manajemen akses. Menu yang sama tersedia di **Settings Center → Atur tema aplikasi**.
2. Pilih **Terapkan untuk** lalu **Seluruh aplikasi** atau satu departemen. Departemen bertanda **khusus** selalu mendahului pengaturan seluruh aplikasi, termasuk kunci global.
3. Pilih tema. Pratinjau hanya terlihat pada layar Anda sampai disimpan.
4. Pilih kebijakan **Bawaan** agar pengguna tetap boleh memilih, atau **Kunci tema dan aksen** untuk menyeragamkan tampilan. Kunci tetap mengizinkan perubahan kecerahan, huruf, kerapatan, navigasi dashboard dan gerakan.
5. Isi alasan perubahan lalu klik **Simpan tema**. Pengguna lain dapat memuat ulang halaman setelah menyimpan pekerjaan. Klik **Riwayat perubahan tema** untuk melihat 30 perubahan terakhir beserta alasan, akun dan waktu.

[Lihat galeri Administrator](screenshots/themes/admin.png) dengan contoh pengaturan departemen Komersial.

Untuk mencabut pengecualian departemen, pilih departemen lalu **Ikuti tema aplikasi**. Untuk mengembalikan pengaturan global, pilih **Seluruh aplikasi → Kembali ke bawaan DAT**. Isi alasan lalu simpan. Pilihan pribadi yang sebelumnya terkunci akan berlaku kembali bila diizinkan kebijakan aktif. Jika versi berubah sebelum penyimpanan, muat ulang dan tinjau pengaturan terbaru dahulu.

## Catatan implementasi

Hanya Administrator standalone dapat membaca atau mengirim kebijakan lewat `/api/theme-settings`. Perubahan dicatat sebagai peristiwa `THEME:*` atau `THEME:<departemen>` di `account_changes` dengan pemeriksaan versi per cakupan. Akun biasa menyimpan preferensi melalui `/api/preferences`. Nilai `theme: null` menghapus pilihan tema pribadi saja. Mengubah kebijakan tidak menulis ulang preferensi pegawai atau pengaturan V2.
