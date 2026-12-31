# DAT V2 · Antrean, tenggat dan templat alasan

**Uji lokal tahap keempat · 30 Desember 2026.** Empat sakelar baru tersedia di tab **Tampilan**. Konfigurasi lama tetap berlaku dengan keempat opsi baru nonaktif. Tidak ada tahapan persetujuan baru.

## Mulai di demo

1. Buka [demo](http://127.0.0.1:3200) dan pilih **Komersial A → Sekretaris → Coba V2 → Tampilan**.
2. Aktifkan **Filter favorit dan pintasan**, **Akses buku Direktur**, **Pengingat SLA** serta **Templat alasan**. Pilih **Simpan pengaturan** lalu tutup panel. Pilihan **Aktifkan semua** juga mengaktifkan enam pengaturan tampilan sebelumnya.
3. Pilih **Kotak masuk → Filter & favorit**. Pilih tahap **Siap diteruskan**, lalu **Urutan → Tenggat terdekat**. Masukkan nama seperti “Siap diperiksa Direktur” dan klik **Simpan favorit**. Klik **Atur ulang** lalu nama favorit untuk mencobanya kembali.
4. Klik **Ganti peran → Direktur** untuk mencoba opsi yang sama pada akun Direktur. Aktifkan secara terpisah di akun itu. Kembali ke Sekretaris lalu klik **Muat ulang** untuk melihat perubahan status.
5. Di [standalone](http://127.0.0.1:3210), Administrator mengatur sakelar melalui **Settings Center → Tampilan** sesuai departemen dan peran. Isi alasan perubahan sebelum menyimpan. Akun yang terdampak perlu memuat ulang kotak masuk dan membuka kembali proposal.

Pengaturan dan favorit demo dibagikan oleh pengguna akun latihan yang sama. Gunakan data fiktif. Persetujuan atau rilis yang dikonfirmasi akan tersimpan di instalasi tersebut. Untuk sekadar mencoba tampilan, pilih **Tidak** atau **Batal**.

## Mengatur favorit dan pintasan

- Satu akun dapat menyimpan hingga 12 kombinasi kata pencarian, status, jalur, tahap, kategori, PIC, akses buku, batas waktu dan urutan. Simpan pencarian hingga 160 karakter. Favorit hanya menyaring proposal yang saat ini diizinkan server.
- Klik nama favorit untuk menerapkannya. Buka panel filter, ubah pilihan dan klik **Perbarui favorit**. Untuk menghapus, pilih favorit lalu klik **Hapus favorit**. Menonaktifkan sakelar menyembunyikan favorit yang tersimpan.
- Centang **Pintasan keyboard** di panel filter. Tombol **/** memindahkan fokus ke pencarian. **J** dan **K** memilih baris berikutnya atau sebelumnya. **Enter** membuka baris yang sedang dipilih. Pintasan navigasi tidak aktif saat mengetik atau membuka dialog. Tidak ada pintasan untuk memutuskan atau merilis.
- Pilih **Panduan → Kenali halaman ini** untuk melihat posisi kontrol antrean ketika aktif.

![Panel filter dan favorit pada akun Sekretaris latihan](screenshots/v2-antrean.png)

## Membaca pengingat

| Penanda | Arti |
|---|---|
| Dibuka Direktur | Waktu permintaan pertama buku PDF oleh Direktur pada revisi dan hash buku yang diteruskan. Membuka buku tidak membuktikan semua halaman telah dibaca atau disetujui. |
| Akses Direktur belum tercatat | Belum ada catatan yang menghubungkan permintaan buku dengan peran Direktur. Pencatatan lama memakai bukti analisis atau keputusan Direktur untuk revisi itu. |
| SLA · sisa | Target jam pada versi kebijakan revisi dihitung sejak penerimaan oleh Sekretaris. Proposal yang belum tercatat diterima belum memiliki hitung mundur. |
| Mendekati SLA | Sisa waktu paling banyak 20% dari target. Ambang ini dipilih untuk uji lokal. |
| Terlambat | Tenggat sudah dilewati dan hasil belum dipublikasikan. Pada jalur CORE, publikasi menunggu ACK. |

Indikator mengikuti jam berjalan pada dashboard, termasuk saat Hold. Status selesai atau pencabutan menghentikan tampilan hitung mundur. Waktu diperbarui tiap 30 detik dari waktu server saat kotak masuk dimuat. Gunakan **Muat ulang** untuk memperbarui data peristiwa. Di ponsel, indikator bernilai nol disembunyikan saat panel filter tertutup. Angka tombol SLA menghitung seluruh kotak masuk yang berwenang. Filter lain tetap berlaku saat tombol dipilih. Pengingat ini tidak mengubah jadwal HYBRID, memicu rilis, atau mengirim pesan eksternal.

![Akses buku dan sisa SLA untuk revisi aktif pada ponsel](screenshots/v2-akses-buku.png)

## Mencoba templat

| Peran | Lokasi |
|---|---|
| Sekretaris | Proposal manual → **Minta koreksi berkas → Pilih templat**. Pilih koreksi, lampiran atau bukti persetujuan. |
| Direktur | Buku PDF → **Tolak** atau **Minta revisi → Pilih templat**. Alasan Direktur tetap opsional. |
| Direktur | **Klarifikasi → Pilih templat** bila fitur pertanyaan pada revisi aktif. |
| Sekretaris | Setelah keputusan negatif, buka **Rilis hasil → Pilih templat**. Alasan untuk penerima tetap wajib. |

Cari atau pilih templat. Periksa pratinjau dan isi rincian jika diminta. Klik **Gunakan templat**, atau **Ganti isi draf** bila kolom telah berisi teks. Sunting draf sebelum mengonfirmasi. Nomor dan revisi diambil dari proposal. Kosongkan kolom untuk kembali ke teks bebas. Rilis kepada PIC dan Manajer memakai alasan akhir Sekretaris. Alasan internal Direktur tetap terpisah.

![Templat draf dalam konfirmasi permintaan revisi](screenshots/v2-templat.png)

## Batas implementasi

- DAT-V2-10 memakai 11 templat contoh berversi dalam kode. Peristiwa internal menyimpan templat, versi pengaturan dan teks final dalam transaksi yang sama. Editor bahasa khusus kategori dan persetujuan Legal belum tersedia.
- DAT-V2-11 menyimpan filter per akun dengan pemeriksaan peran, departemen dan versi. Favorit bersama dan tindakan massal belum tersedia.
- DAT-V2-12 mencakup pengingat SLA di kotak masuk. Ambang per tahap, kalender baru, eskalasi dan delegasi belum diaktifkan.
- DAT-V2-13 mencakup pembukaan pertama buku. Audit terpisah untuk panel AI dan pengalihan penugasan belum tersedia.

Panduan terkait mencakup [pengaturan V2](V2-LOCAL.md), [klarifikasi](V2-REVIEW-TOOLS.md), [notifikasi](V2-INTEGRATIONS.md) dan [siklus rilis](RELEASE-LIFECYCLE.md).
