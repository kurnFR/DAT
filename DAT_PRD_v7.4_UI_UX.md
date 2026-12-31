# DAT PRD v7.4: Tambahan UI/UX

Status: **DRAFT, menunggu persetujuan pemilik produk** · Tanggal: 31 Desember 2026
Dasar: `DAT_MASTER_PRD.md` v7.3 (commit a8ca5fc) dan prototipe `dat-prototipe.html`

## 1. Kedudukan
Dokumen ini hanya menambah atau memperjelas UI/UX. Semua aturan PRD v7.3 (otorisasi, keputusan, rilis, audit, AI, bukti) tetap berlaku. Jika bertentangan, **v7.3 menang** sampai pemilik produk memutuskan lain.

Prototipe adalah acuan tata letak dan alur saja. Login, hak akses, penyimpanan, waktu, diff dan penguncian keputusan di dalamnya adalah simulasi dan **tidak boleh disalin** ke aplikasi.

## 2. Tujuan
- Direktur memahami apa yang berubah dan memutuskan tanpa mencari-cari.
- Sekretaris melihat posisi semua proposal dalam satu daftar.
- Tampilan terasa akrab bagi pengguna iPhone, iPad dan Mac.

## 3. Persyaratan

### 3.1 Direktur
| ID | Persyaratan |
|---|---|
| UX-D01 | Antrean: satu baris per proposal (judul, nilai, tenggat, nomor revisi), diurutkan dari tenggat terdekat. |
| UX-D02 | Daftar **Disetujui, belum dirilis** tampil di dashboard (PRD 2.4). |
| UX-D03 | Untuk revisi di layar ≥ 1100 px: versi sebelumnya, versi terbaru, panel perubahan. Panel dapat disembunyikan. |
| UX-D04 | Di bawah 1100 px: satu dokumen dengan pilihan "Sebelumnya / Terbaru"; perubahan dalam lembar bawah. |
| UX-D05 | Panel hanya memuat perubahan **halaman proposal**, ringkas (lama → baru). Klik poin menggulir ke bagiannya di kedua versi. |
| UX-D06 | Lampiran dapat digulir di tiap versi. Perubahan isinya tidak ditampilkan di layar Direktur; panel menyatakan hal itu dan menandai file yang diganti (berdasarkan hash, bukan nama). |
| UX-D07 | Jika perbandingan gagal atau halaman tidak terbaca, tampilkan "Perbandingan tidak tersedia". Jangan pernah menampilkan "tidak ada perubahan". |
| UX-D08 | Stabilo, pena, coret, tulis dan tanda tangan dengan sentuh, stylus dan mouse (PRD 2.3). Anotasi adalah lapisan terpisah dan tidak mengubah keputusan. |
| UX-D09 | Bar bawah tetap: Setujui (utama), Minta revisi, Tolak, Tanya Sekretaris. Keputusan butuh konfirmasi yang menyebut revisi; alasan opsional. |
| UX-D10 | Setelah keputusan tersimpan di server, buka proposal berikutnya. Jika gagal atau HTTP 409, tetap di halaman dan jelaskan. |

### 3.2 Sekretaris
| ID | Persyaratan |
|---|---|
| UX-S01 | Layar awal berupa daftar; proposal terbuka hanya saat diklik. |
| UX-S02 | Kolom: proposal, masuk, diterima, pertama dibuka, diteruskan, keputusan, dirilis, status. Waktu dicetak ada di detail. Waktu dari server, tampil Asia/Jakarta. |
| UX-S03 | Satu aksi utama per baris sesuai status (Terima, Verifikasi, Rilis); aksi lain di menu "•••". |
| UX-S04 | Tab: Perlu tindakan, Di Direktur, Sudah dirilis, Semua. **Menunggu koreksi harus terlihat** di Perlu tindakan. |
| UX-S05 | Kolom dapat diurutkan; baris revisi dapat dibuka dan tetap berkelompok, dinomori 1, 1.1, 1.2 (PRD 2.1). |
| UX-S06 | Sebelum meneruskan: periksa perubahan (termasuk lampiran), bukti nilai/tanggal/klausul, dan koreksi yang diminta (PRD 2.2). |
| UX-S07 | Highlight berwarna, catatan, serta edit/hapus saran AI dengan riwayat (PRD 2.2). |
| UX-S08 | Sebelum rilis, tampilkan teks alasan persis seperti yang akan dilihat PIC dan Manajer. |

### 3.3 Administrator, PIC dan Manajer
| ID | Persyaratan |
|---|---|
| UX-A01 | Admin mengatur mode dan jeda rilis, akun, dan melihat audit. Tanpa wewenang keputusan. |
| UX-P01 | PIC dapat mengunggah proposal manual sesuai PRD 2.8, dengan draf, nomor, lampiran berurutan dan bukti persetujuan. |
| UX-P02 | PIC dan Manajer hanya melihat hasil yang sudah dirilis dalam lingkupnya. |

### 3.4 Gaya visual bergaya Apple
| ID | Persyaratan |
|---|---|
| UX-V01 | Tema tambahan "Apple" di samping enam tema PRD 2.7. |
| UX-V02 | Font sistem (`-apple-system, system-ui`), latar netral, satu warna aksen, mode Light/Dark/System. |
| UX-V03 | Efek tembus pandang hanya pada bar dan sidebar, tidak pada dokumen. Sediakan versi solid untuk preferensi reduced transparency atau browser tanpa dukungan. |
| UX-V04 | Target sentuh minimal 44×44 px; fokus keyboard terlihat; kontras teks minimal 4,5:1; hormati reduced motion. |

## 4. Kriteria terima
| ID | Uji |
|---|---|
| AT-80 | Revisi 1.1 menampilkan semua perubahan nilai, tanggal dan klausul dari fixture, tanpa poin palsu. |
| AT-81 | Perbandingan gagal menampilkan peringatan UX-D07. |
| AT-82 | Lampiran berubah dengan nama sama tetap ditandai "file diganti". |
| AT-83 | Anotasi, Back, tutup dan batal konfirmasi tidak membuat keputusan. |
| AT-84 | Dua keputusan bersamaan menghasilkan satu keputusan; yang lain menerima 409. |
| AT-85 | Proposal berstatus koreksi muncul di Perlu tindakan. |
| AT-86 | Urutan kolom tidak memisahkan baris 1, 1.1, 1.2. |
| AT-87 | PIC dan Manajer tidak dapat melihat hasil sebelum rilis, lewat UI maupun API. |
| AT-88 | Layar 390, 820 dan 1366 px tanpa gulir samping pada halaman; tabel boleh bergulir di wadahnya. |
| AT-89 | Uji pada iPad dan Safari asli: sentuh, stylus, gulir dua dokumen. |

## 5. Keputusan yang perlu dikonfirmasi
| ID | Pertanyaan | Default draft |
|---|---|---|
| K1 | Apakah cukup Sekretaris yang memeriksa perubahan lampiran? | Ya (UX-D06, UX-S06) |
| K2 | Tema Apple menjadi default? | Default untuk Direktur, pengguna boleh ganti |
| K3 | Alasan Direktur otomatis mengisi alasan rilis? | Tidak; Sekretaris memilih menyalinnya |
| K4 | Berapa revisi yang dibandingkan? | Dengan versi tepat sebelumnya; versi lain opsional |

## Sumber
- `DAT_MASTER_PRD.md` v7.3: https://github.com/kurnFR/DAT
- Apple Human Interface Guidelines, Materials: https://developer.apple.com/design/human-interface-guidelines/materials
- Angka pada UX-V04 dan breakpoint 1100 px adalah target desain dokumen ini, perlu divalidasi lewat uji pengguna.
