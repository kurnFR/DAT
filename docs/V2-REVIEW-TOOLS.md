# DAT V2 · Playbook, klarifikasi dan bukti persetujuan

**Uji lokal tahap kedua · 30 Desember 2026.** Semua fitur tambahan dimulai nonaktif. Tombol **Aktifkan semua** pada tab **Tampilan** berlaku untuk enam pengaturan awal dan empat [pengaturan antrean dan templat](V2-QUEUE.md). Pengaturan di **Aturan & keputusan** memiliki versi dan proses penerbitan tersendiri.

## Mencoba tanpa mengubah keputusan

1. Buka [demo lokal](http://127.0.0.1:3200), pilih **Komersial A → Direktur → Coba V2 → Aturan & keputusan**.
2. Pilih **Isi contoh simulasi → Pratinjau konfigurasi**. Pratinjau menguji seluruh aturan dengan data fiktif. Plafon contoh Rp10 juta dan total Rp12 juta akan menghasilkan peringatan selisih Rp2 juta. Angka contoh tidak menetapkan kebijakan biaya perusahaan.
3. Untuk mencoba di buku, klik **Terbitkan konfigurasi**. Tutup Settings Center dan buka proposal yang sudah diteruskan. **AI Review → Sorotan** memuat Playbook beserta nomor versi. Klik kutipan untuk menuju halaman bukti.
4. Pilih **Setujui** untuk membuka dialog persetujuan. Gunakan coretan latihan. Coba **Urungkan garis**, **Ulangi garis**, lalu **Tidak**. Coretan yang dibatalkan dibuang. Buka kembali dialog untuk memastikan pad kosong. Memilih **Ya** mencatat keputusan nyata di database latihan bersama. Jangan klik Ya bila hanya ingin melihat pratinjau.
5. **Riwayat konfigurasi → Kembali ke bawaan → Pratinjau konfigurasi → Terbitkan konfigurasi** menonaktifkan alat untuk tahap berikutnya. Versi yang sudah terkunci pada revisi tetap berlaku.

Pengaturan demo dibagikan kepada seluruh penguji akun yang sama. Sekretaris demo dapat mengatur Playbook untuk akunnya sendiri. Pengaturan Direktur mengendalikan pembuatan klarifikasi dan tanda tangan pada akun Direktur tersebut. Menjawab pertanyaan tidak membutuhkan aktivasi pada akun penerima.

![Contoh temuan plafon dan kutipan pada proposal latihan](screenshots/v2-playbook.png)

## Alur klarifikasi

| Peran | Langkah |
|---|---|
| Direktur | Buka halaman terkait pada buku aktif. Klik **Klarifikasi** atau ikon percakapan di ponsel. Tulis pertanyaan, lalu **Kirim pertanyaan**. Nomor halaman aktif ikut tercatat. |
| Sekretaris | Segarkan kotak masuk. Buka proposal bertanda **Klarifikasi** lalu klik **Klarifikasi**. Pilih **Jawab**, **Teruskan ke PIC**, **Teruskan ke Manajer**, atau **Tutup utas** disertai alasan. |
| PIC atau Manajer yang dituju | Buka proposal lalu **Klarifikasi → Jawab → Kirim jawaban**. Penerima hanya melihat pesan yang ditulis ulang oleh Sekretaris, nomor halaman, serta jawabannya sendiri. Hanya satu penerima dapat dituju per pertanyaan. |
| Direktur | Buka **Klarifikasi → Segarkan percakapan** untuk membaca jawaban atau mengunduh bukti tambahan. Lanjutkan peninjauan revisi yang sama. |

Pertanyaan yang dikirim tersimpan pada latihan bersama. Klarifikasi tidak menghasilkan keputusan, rilis, atau callback. Keputusan menutup otomatis pertanyaan yang masih terbuka. Pertanyaan yang sudah dijawab tetap tercatat. Menonaktifkan fitur menghentikan pertanyaan baru. Riwayat tetap tersedia pada revisi aktif dan utas lama yang terbuka dapat diselesaikan. Pengingat tampil saat utas dibuka atau disegarkan setelah batas waktu. Belum ada pengiriman pengingat melalui email atau WhatsApp.

Jawaban dapat menyertakan satu PDF hingga 2 MB bila pilihan lampiran aktif saat pertanyaan dibuat. Demo menerima berkas contoh DAT. Standalone mensyaratkan hasil pemindaian bersih. PDF terpisah dari buku utama dan diperiksa hash-nya ketika diunduh. Perubahan substansi tetap membutuhkan jalur revisi yang berlaku.

## Pengaturan Administrator

Di [standalone lokal](http://127.0.0.1:3210), buka **Administrator → Settings Center → Aturan & keputusan**. Hanya Administrator yang dapat menerbitkan pengaturan bersama. Isi alasan, lihat pratinjau, dan terbitkan. Perubahan setelah pratinjau memerlukan pratinjau baru. Draf hanya bertahan selama panel terbuka. Untuk memulihkan konfigurasi, pilih **Gunakan v… sebagai draf** lalu pratinjau dan terbitkan kembali. Riwayat tampilan dibatasi 30 versi di standalone, 20 versi di demo.

- **AI Playbook** mendukung hingga 12 aturan berdasarkan departemen, kategori dan periode berlaku dalam WIB. Aturan diperiksa bersama. Aturan yang lebih longgar tidak meniadakan plafon lainnya. Masukkan plafon rupiah, batas diskon, frasa wajib, frasa terlarang atau bagian nama lampiran. Pencarian lampiran hanya memeriksa nama berkas. SOP dan pengecualian OCR tetap berlaku. Nilai ambigu dan OCR yang kurang jelas perlu pemeriksaan manual. Temuan tidak menghalangi keputusan.
- **Klarifikasi Direktur** mengatur templat pertanyaan, maksimal 1–10 utas terbuka per revisi, pengingat di layar 1–720 jam dan izin lampiran. Konfigurasi awal menetapkan 5 utas dan 24 jam bila fitur diaktifkan.
- **Pad tanda tangan keputusan** berlaku untuk persetujuan elektronik. Gambar memakai mouse, sentuhan atau stylus. Opsi wajib diperiksa ulang oleh server. Paraf anotasi, penolakan, permintaan revisi dan pencatatan kertas tetap terpisah.
- **Stempel khusus** menambahkan teks, warna, posisi kiri atau kanan dan ukuran maksimum pada halaman bukti. Identitas persetujuan, metode, waktu server, hash, penanda internal dan QR tetap tersedia. Bila pembuatan bukti gagal, rilis tetap tertahan. Percobaan ulang menggunakan data keputusan yang tersimpan.

![Dialog persetujuan dengan contoh coretan latihan dan pratinjau stempel](screenshots/v2-tanda-tangan.png)

## Batas implementasi lokal

Versi Playbook aktif dikunci saat pemeriksaan pertama yang memakai Playbook. Konfigurasi tanda tangan dan stempel aktif dikunci saat Direktur mulai memeriksa revisi dengan alat tersebut. Standalone memakai satu versi per tahap dan revisi, demo memisahkannya per akun. Jika ingin mencoba konfigurasi berbeda, buka proposal lain yang belum memakai fitur tersebut. Kewajiban yang sudah dikunci tidak gugur saat pengaturan diubah.

Konfigurasi berada di `/api/review-tools`. Percakapan berada di `/api/proposals/{id}/clarifications`. Standalone menyimpan publikasi pada `account_changes`, demo pada preferensi akun. Versi pemeriksaan, kejadian klarifikasi, bukti tambahan dan data tanda tangan keputusan memakai catatan `review_events` yang hanya dapat ditambah. Tidak ada migrasi skema. Hanya salinan bukti final yang menyertakan coretan keputusan. Anotasi privat tidak disisipkan.

Tahap ini belum mencakup tanda tangan tersimpan, PSrE, PIN tambahan per keputusan, persetujuan dua Administrator, skor risiko terkalibrasi atau pengujian iPad dan Apple Pencil fisik. Gunakan data sintetis dan coretan uji. [Persetujuan produksi](PRODUCTION.md) serta pemulihan pemindai tetap diperlukan.

## Hasil uji lokal 30 Desember 2026

- Image `6e56fdce7b24` terpasang dan terverifikasi pada web dan worker demo serta standalone. Perbandingan laporan sebelum dan sesudah rilis menunjukkan jumlah dan status kasus tetap sama. UAT-12 masih diteruskan ke Direktur saat pemeriksaan. UAT-04 dan UAT-10 tetap berbeda dari skenario latihan awal.
- 71 tes aplikasi lulus di database sementara. Uji browser terpisah mencakup pertanyaan Direktur, penerusan oleh Sekretaris, jawaban PIC, pembatalan coretan, tanda tangan wajib, PDF final dan pemeriksaan integritas. Uji panduan dan tata letak kedua instalasi lulus dengan respons peran tiruan.
- Pengujian standalone terisolasi mencakup konfigurasi Administrator, pratinjau, publikasi, konflik versi dan karantina. Pengujian persetujuan dari unggahan baru dan email standalone masih menunggu pemulihan pemindai.
