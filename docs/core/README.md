# Permintaan integrasi DAT dan CORE untuk tim IT

**Draf untuk dibahas bersama pemilik CORE, tim identitas dan pengelola email.** Seluruh ID dan dokumen contoh bersifat sintetis. Belum ada koneksi ke CORE. DAT saat ini hanya dapat diakses dari server uji melalui localhost.

Mohon tunjuk penanggung jawab teknis CORE dan konfirmasi apakah tim dapat menyediakan lingkungan uji beserta tiga pertukaran data berikut. Implementasi internal CORE tetap menjadi kewenangan tim CORE. Kami tidak memerlukan kode sumber, akses basis data, kata sandi pengguna atau sesi peramban.

## Pembagian tugas

| Pemilik layanan | Permintaan yang diusulkan | Hasil yang diharapkan |
|---|---|---|
| DAT | CORE mengirim `POST /api/v1/integrations/proposals` setelah persetujuan internal lengkap | DAT mengembalikan ID proposal tetap, ID revisi dan nomor revisi. CORE menyimpan ID tersebut dan mengunci tindakan akhir yang dapat bertentangan |
| CORE | DAT meminta `GET /api/v1/dat/documents/{versionRef}` | CORE memberikan versi dokumen yang sama setiap kali diminta. DAT memeriksa ukuran, jenis dan SHA-256 |
| CORE | DAT mengirim `POST /api/v1/dat/decisions` setelah hasil dirilis | CORE menyimpan hasil satu kali dan mengembalikan konfirmasi bertanda tangan dengan status APPLIED setelah transaksi berhasil |

Konfirmasi APPLIED merupakan respons atas pengiriman keputusan. Tidak perlu endpoint keempat untuk konfirmasi dalam rancangan ini. Bila respons hilang, DAT mengirim ulang event yang sama. CORE mengembalikan konfirmasi tanpa mencatat keputusan kedua. DAT menahan hasil bagi PIC dan Manajer sampai konfirmasi diterima. Proposal manual diproses sepenuhnya di DAT.

## Pertanyaan untuk pemilik CORE

1. Pada tahap apa tombol **Kirim ke Sekretaris** dapat digunakan? Apakah urutan persetujuan berubah menurut jenis proposal, nominal atau departemen? Contoh sementara memakai PIC, Manajer dan Presiden Direktur. Berikan contoh rantai yang disamarkan jika berbeda.
2. Apa ID permanen proposal, ID setiap versi, nomor revisi, ID pegawai, departemen dan atasan? Apakah CORE atau sistem kepegawaian lain yang berwenang atas status aktif dan hubungan atasan?
3. Bagaimana CORE menyimpan dokumen utama, lampiran, urutan berkas serta bukti persetujuan? Apakah versi yang sudah diajukan dapat dikunci? Bagaimana koreksi sebelum keputusan dan revisi setelah keputusan dibedakan?
4. Bisakah CORE menerima hasil APPROVED, REJECTED dan REVISION_REQUIRED, menyimpan event secara unik, serta mengulang respons jika koneksi terputus? Bagaimana kedua tim memeriksa selisih status?
5. Siapa yang menyediakan sandbox, akun layanan, sertifikat dan jalur jaringan uji? Apakah usulan autentikasi antarlayanan dalam kontrak dapat diterapkan? Mohon kirim nama penanggung jawab dan prosedur pengadaan akses saja.

## Pertanyaan untuk tim identitas dan email

- **Identitas.** Apakah CORE memakai Microsoft Entra ID yang sama dengan Microsoft 365, penyedia SSO lain, atau login internal? Jika terpisah, adakah mekanisme resmi untuk memverifikasi identitas CORE di DAT? Satu pegawai harus memiliki satu akun DAT dengan hak yang konsisten untuk ketiga cara masuk. Mohon jelaskan pemetaan ID, MFA, penonaktifan pegawai dan prosedur pendaftaran aplikasi uji.
- **Email.** Mohon usulkan alamat pengirim khusus DAT, metode pengiriman yang diizinkan, pengelola izin, batas pengiriman dan kotak masuk uji. Konfirmasikan siapa yang memberi tahu PIC dan Manajer agar tidak ada pesan ganda. Usulan isi email hanya pemberitahuan umum dan tautan masuk. Jangan kirim rahasia atau data proposal melalui balasan.
- **Akses.** Domain, LAN dan akses melalui VPN masih menunggu keputusan. Uji perangkat fisik mencakup iPad, laptop dan ponsel setelah jalur uji disetujui.

## Contoh untuk peninjauan luring

Baca [kontrak OpenAPI](../production.openapi.yaml) bersama [contoh JSON](exchange.json). Setiap objek `body` adalah isi pesan. Properti `step` dan `idempotencyKey` di luar objek tersebut adalah petunjuk pengujian. Nilai kunci dikirim sebagai header Idempotency-Key pada permintaan POST. Header tanda tangan, waktu pengiriman dan sertifikat harus disiapkan ketika sandbox tersedia. Alamat .invalid dalam kontrak hanya penanda.

| Tahap | Contoh |
|---|---|
| 1–2 | CORE mengirim catatan 9 dengan [dokumen awal](kontrak-1.pdf). DAT memberikan tanda terima revisi 0 |
| 3–4 | DAT merilis permintaan revisi. CORE menyimpan hasil dan mengirim APPLIED |
| 5–6 | CORE mengirim catatan 35 dengan [dokumen baru](kontrak-2.pdf) dan bukti persetujuan baru. ID proposal DAT tetap sama dan ID revisi berubah |

Coba kirim ulang permintaan pertama dengan kunci dan isi yang sama. Harapkan ID tanda terima yang sama. Perubahan isi dengan kunci lama harus ditolak. Uji juga berkas yang berubah, atasan tidak sesuai, respons APPLIED hilang dan revisi yang melewati nomor urut. Contoh ini tidak dapat dikirim langsung ke simulator DAT.
