# PRD Improvement DAT — Prototype V2 dan Adopsi Fitur Referensi

> **Panel AI Review · 31 Desember 2026** · [Panduan mengatur lebar panel dan membandingkan revisi](V2-LOCAL.md). DAT-V2-02 menggunakan pembatas yang bisa diseret. Tombol **Revisi aktif** dan **Fokus AI** dihapus. Kontrol versi hanya tampil saat tersedia dokumen pembanding.

> **Anotasi PDF · 31 Desember 2026** · [Panduan alat dan warna](ANNOTATIONS.md). Implementasi lokal sebagian DAT-V2-17 menambahkan kotak, lingkaran, teks berformat, warna HEX, visibilitas anotasi dan pengulangan tindakan. Hak akses dan alur keputusan tetap sama.

> **Tema aplikasi** · Cakrawala menambahkan navigasi samping yang bisa dilipat dan diubah lebarnya, pencarian cepat serta kepala halaman bergradasi. [Panduan sepuluh tema, pratinjau, dan kunci per departemen](THEMES.md). Administrator mengelola tema di tab **Tema aplikasi**. Pengguna mencoba tema melalui ikon palet **Tampilan**. Di port 3200, pilih **Administrator demo** untuk menguji kebijakan tema tanpa mengubah standalone.

> **Tahap keempat V2** · [Antrean, favorit, pintasan, akses buku, SLA dan templat alasan](V2-QUEUE.md). Empat sakelar baru tersedia di tab **Tampilan**.

> **Tahap ketiga V2** · [Status layanan dan pratinjau notifikasi](V2-INTEGRATIONS.md). Coba **Settings Center → Integrasi** dan **Kotak masuk → Pratinjau notifikasi**. Pengiriman eksternal tetap nonaktif.

> **Tahap kedua V2** · [Panduan AI Playbook, klarifikasi Direktur, tanda tangan dan stempel](V2-REVIEW-TOOLS.md). Buka tab **Aturan & keputusan** di Settings Center.

> **Uji lokal 30 Desember 2026** · Lihat [panduan adopsi V2](V2-LOCAL.md) untuk empat prioritas awal. Semua fitur tambahan mulai nonaktif.

**DAT — Director Approval Tracker**
**Gerbang terakhir persetujuan Sekretaris → Presiden Direktur**

| Item | Keterangan |
|---|---|
| Versi dokumen | 0.1 (Draft untuk review pemilik produk, Sekretaris, delegasi Direktur, IT/keamanan, Legal, dan Audit) |
| Tanggal | 30 Desember 2026 |
| Status | **Draft — belum disetujui untuk implementasi produksi** |
| Basis review | Repository `kurnFR/DAT`, commit `a8ca5fc7` (29 Desember 2026), dibaca sebagai teks: `README.md`, `DAT_MASTER_PRD.md` v7.3, `DAT_MASTER_DEVELOPMENT.md`, `docs/G1.md`–`docs/G5.md`, `docs/PRODUCTION.md`, `docs/INTEGRATED_AUDIT.md`, `components/`, `lib/`, `db/migrations/001`–`007`, dan `tests/` |
| Metode review | Pembacaan teks dan pemetaan bukti path file. **Tidak ada kode, test, build, atau script repository yang dijalankan untuk PRD ini.** Klaim hasil uji di dokumen ini adalah klaim yang tertulis di repository, bukan hasil pengujian ulang |
| Dokumen induk | `DAT_MASTER_PRD.md` v7.3 tetap menjadi baseline produk. PRD ini adalah dokumen improvement; bila ada pertentangan, baseline v7.3 dan keputusan D1–D9 yang sudah disetujui menang sampai perubahan disetujui lewat change control |
| Batasan | PRD ini tidak mengubah kode, tidak mengotorisasi data asli, integrasi nyata, pengiriman eksternal, atau deployment produksi |

---

## Daftar isi

1. Ringkasan eksekutif
2. Hasil review DAT saat ini
3. Gap matrix: existing vs target V2
4. Tujuan, non-tujuan, persona, dan prinsip desain
5. Arsitektur Setting / Feature Flag Administrator
6. Katalog fitur DAT-V2-01 sampai DAT-V2-19
7. Fitur yang sengaja tidak diadopsi
8. Fase rilis dan ketergantungan
9. Keamanan dan privasi
10. Tata kelola AI
11. Metrik keberhasilan
12. Keputusan terbuka V2-D1 dan seterusnya
13. Lampiran A — Benchmark referensi singkat
14. Lampiran B — Ketertelusuran ke PRD v7.3 dan D1–D9
15. Lampiran C — Sumber

---

## 1. Ringkasan eksekutif

DAT bukan prototype kosong. Pada commit yang direview, DAT sudah memiliki fondasi G1–G5 untuk simulasi lokal dengan data sintetis: dua jalur masuk (aplikasi sumber dan unggah manual PDF/JPG/PNG), buku PDF berversi dengan manifest dan SHA-256, verifikasi Sekretaris, OCR lokal Tesseract, bantuan ekstraktif berujukan kutipan, anotasi berlapis, keputusan elektronik Direktur pribadi atau pencatatan keputusan kertas oleh operator berwenang, bukti persetujuan berstempel internal dengan QR dan verifikasi byte persis, kebijakan rilis berversi dengan snapshot per revisi, Hold, callback bertanda tangan dengan ACK, distribusi dan notifikasi WhatsApp simulasi, dashboard KPI/SLA langsung, serta preferensi tampilan dengan kunci per departemen. Bukti ringkasnya ada di `README.md`, `DAT_MASTER_DEVELOPMENT.md`, dan `docs/INTEGRATED_AUDIT.md`.

Karena itu, improvement Prototype V2 **bukan** membangun ulang approval system. Nilai tambahnya ada pada empat hal yang belum dimiliki DAT saat ini:

1. **Kecepatan membaca Direktur.** Workspace saat ini adalah dua kolom — penampil buku dan panel samping (`components/workspace.tsx`, `app/globals.css` kelas `.desk`). Belum ada workspace tiga panel Original | Revisi | Panel AI, preset fokus, divider yang dapat digeser, atau sticky decision bar. Perbandingan versi saat ini berupa daftar baris teks ditambah/dihapus dari OCR, bukan panel dokumen original berdampingan.
2. **AI yang terstruktur dan diatur playbook perusahaan.** Bantuan saat ini adalah OCR Tesseract bahasa Inggris dan pencarian ekstraktif berbasis aturan (`lib/assistance.ts`, model `tesseract-eng/extractive-v1`). Belum ada LLM lokal, ringkasan eksekutif, highlight terstruktur biaya/promo/legal, skor kelengkapan/risiko, rekomendasi, atau playbook plafon dan pasal standar yang diatur Administrator.
3. **Fleksibilitas setting yang sesungguhnya.** Kebijakan rilis sudah berversi dan di-snapshot per revisi (`lib/policy.ts`, `db/migrations/006_distribution.sql`), dan tampilan dapat dikunci per departemen (`lib/appearance.ts`). Tetapi belum ada peran Administrator di aplikasi, Settings Center, registry feature flag, audit perubahan setting yang lengkap, atau kemampuan mengaktifkan/menonaktifkan fitur per grup. Perubahan kebijakan saat ini dilakukan operator lokal lewat CLI dengan identitas tetap `demo-admin` (`scripts/operator.ts`).
4. **Produktivitas Sekretaris dan tindak lanjut.** Belum ada saved views, bulk action, shortcut keyboard khusus antrean, template alasan, routing berbasis risiko/nilai, kartu ringkasan WhatsApp/email dengan deep link, eskalasi SLA, delegasi/plt. Direktur, reassignment, repository proposal serupa, atau opsi tanda tangan tersertifikasi PSrE.

Permintaan pemilik produk untuk PRD ini tegas: **semua fitur baru harus fleksibel di Setting sehingga Administrator dapat mengaktifkan atau menonaktifkannya.** PRD ini menjadikan arsitektur setting sebagai fitur fondasi DAT-V2-01, bukan tambahan di akhir. Setiap fitur katalog memiliki toggle, parameter, default rekomendasi, scope, dependensi, dan dampak mematikan. Sejumlah guardrail dinyatakan tidak dapat dimatikan oleh Administrator: audit trail, imutabilitas dokumen dan hash, kontrol akses antar-departemen, kewajiban alasan sebelum hasil negatif dirilis, dan larangan AI memutuskan.

Usulan fase:

- **V2.0 — UI dan Settings Center dengan data sintetis/mock:** workspace tiga panel, panel AI terstruktur dengan data contoh yang diberi label simulasi, playbook mock, navigasi perubahan, template alasan, saved views, dan Settings Center yang benar-benar menghidupkan/mematikan fitur di UI. Tujuannya validasi UX Sekretaris dan Direktur sebelum backend AI dibangun.
- **V2.1 — Backend dan integrasi bertahap:** registry setting persisten dan beraudit, snapshot setting per revisi, AI lokal hasil commissioning, kartu notifikasi melalui gateway yang disetujui, routing risiko, eskalasi, delegasi, dan audit viewed/reassignment.
- **Fase lanjut:** tanda tangan tersertifikasi PSrE dan e-Meterai/e-Stamp bila Legal memutuskan perlu, repository proposal serupa, dan kolom AI historis.

PRD ini tidak mengusulkan ulang fitur yang sudah ada sebagai fitur baru. Fitur existing ditandai **Existing** atau **Extend** pada gap matrix dan katalog.

---

## 2. Hasil review DAT saat ini

### 2.1 Posisi produk yang sudah benar

DAT sudah selaras dengan konsep gerbang terakhir. `README.md` menyatakan DAT mengelola persetujuan akhir Presiden Direktur setelah persetujuan berjenjang di unit asal selesai; Sekretaris memeriksa berkas, Direktur memutuskan, lalu DAT merilis hasil sesuai kebijakan, dengan keputusan dan rilis dicatat terpisah. `DAT_MASTER_PRD.md` §1–§2 menetapkan dua jalur masuk, keputusan elektronik atau kertas, dan larangan menggantikan approval hulu atau mengotorisasi keputusan lewat chat, balasan notifikasi, atau gambar tanda tangan.

Pemisahan keputusan dan rilis adalah kekuatan penting. Hasil negatif tidak pernah dirilis otomatis dan memerlukan alasan Sekretaris sebelum rilis manual (PRD v7.3 §2.4, §5.2). Persetujuan dapat memakai mode MANUAL, AUTOMATIC, atau HYBRID; Hold hanya menahan rilis otomatis dan tidak menggeser tenggat. Untuk proposal terintegrasi, callback hanya dikirim setelah rilis dan penerima eksternal baru melihat hasil setelah ACK aplikasi sumber. Prinsip-prinsip ini harus dipertahankan oleh semua fitur V2, terutama kartu notifikasi dan eskalasi.

### 2.2 Kekuatan existing dengan bukti path

| Area | Yang sudah ada | Bukti path |
|---|---|---|
| Intake dua jalur dan identitas revisi | Proposal aplikasi sumber dan unggah manual; satu ID DAT permanen untuk semua revisi; rantai root–predecessor–urutan; idempotency dan konflik 409 | `DAT_MASTER_PRD.md` §2.1; `lib/intake.ts`; `db/migrations/001_intake.sql`, `003_review_cycles.sql`; `tests/intake.test.ts` |
| Buku PDF dan integritas | Dokumen utama dan lampiran berurutan digabung menjadi buku PDF berversi; manifest, jumlah halaman, SHA-256 berkas dan buku; akses buku dicatat | `lib/book.ts`; `db/migrations/002_books.sql`; `docs/G2.md` |
| Verifikasi dan koreksi Sekretaris | Konfirmasi penerimaan, pembukaan buku, verifikasi terpisah dari unggah, permintaan koreksi sebelum penerusan, snapshot lama dipertahankan | `components/review.tsx`; `components/editor.tsx`; `lib/intake.ts`; `db/migrations/003_review_cycles.sql` |
| OCR dan bantuan ekstraktif | Render halaman Poppler, OCR Tesseract lokal, cache hasil per revisi dan hash buku, saran sorotan dari baris yang cocok aturan, diff baris ditambah/dihapus, tanya isi buku dengan kutipan halaman dan koordinat, penolakan menjawab tanpa bukti, status AI UNAVAILABLE | `lib/assistance.ts`; `components/workspace.tsx`; `docs/G3.md`; `tests/review.test.ts` |
| Anotasi berlapis | Alat Pena, Paraf, Stabilo, Coret; empat warna; catatan per lapisan; versi lapisan; autosave draf; undo tanda terakhir; lapisan Sekretaris yang meneruskan dibagikan, draf Sekretaris lain tetap privat | `components/workspace.tsx`; `lib/review.ts`; `db/migrations/005_director_review.sql`; `docs/INTEGRATED_AUDIT.md` IA02 |
| Keputusan Direktur dan kertas | Setujui/Tolak/Minta revisi dengan konfirmasi eksplisit; alasan Direktur opsional; satu keputusan per revisi; pencatat kertas terpisah dengan label metode dan operator; paraf/anotasi tidak menghasilkan keputusan | `components/workspace.tsx`; `lib/review.ts`; `db/migrations/005_director_review.sql`; `tests/review.test.ts` |
| Bukti, stempel, QR, pencabutan | Halaman bukti persetujuan, QR token acak, SHA-256 final setelah stempel, verifikasi byte PDF persis, retry stempel, pencabutan dengan alasan tanpa menghapus riwayat | `lib/evidence.ts`; `components/workspace.tsx`; `db/migrations/005_director_review.sql` |
| Kebijakan rilis berversi | Mode rilis, otomatisasi, jeda, pengingat jam kerja, kalender libur, SLA, label stempel, mode notifikasi sumber/manual, penerima; versi kebijakan di-snapshot ke revisi; perubahan menolak versi basi dengan 409 | `lib/policy.ts`; `db/migrations/006_distribution.sql`; `docs/G4.md` |
| Hold, callback, ACK, distribusi | Hold dengan alasan, rilis manual saat Hold, callback bertanda tangan, ACK yang cocok, retry terbatas lalu rekonsiliasi, publikasi manual tanpa ACK, pengajuan ulang dengan bukti persetujuan baru | `lib/release.ts`; `lib/distribution.ts`; `components/distribution.tsx`; `tests/release.test.ts` |
| Notifikasi WhatsApp simulasi | Opt-in penerima, mode DAT_ONLY/SOURCE_ONLY/BOTH/DISABLED untuk terintegrasi, DAT_ONLY/DISABLED untuk manual, deduplikasi, retry, pesan umum dan tautan login | `lib/release.ts`; `lib/distribution.ts`; `db/migrations/006_distribution.sql`; `docs/G4.md` |
| Dashboard dan monitoring | KPI bulanan WIB, tren, SLA, antrean, grid monitoring dapat diurutkan dan diekspansi per revisi, filter jalur/metode/PIC, ekspor beraudit, SSE dengan otorisasi ulang | `components/dashboard.tsx`; `lib/reporting.ts`; `lib/metrics.ts`; `db/migrations/007_monitoring.sql`; `tests/dashboard.test.ts` |
| Tampilan dan kunci admin | Sembilan tema, pratinjau, terang/gelap/sistem, aksen, font, kepadatan, panel samping, gerakan dan preferensi tersimpan. Administrator standalone menetapkan tema bawaan atau menguncinya untuk seluruh aplikasi atau per departemen. | [Panduan](THEMES.md), `components/appearance.tsx`, `components/theme-center.tsx`, `lib/appearance.ts` |
| Identitas dan akses | Akun lokal, MFA simulasi untuk peran istimewa, sinkronisasi profil tanpa kata sandi, federasi Entra simulasi, pencabutan sesi, pembatasan departemen dan penolakan eksplisit | `lib/identity.ts`; `db/migrations/004_identity.sql`, `007_monitoring.sql`; `docs/G2.md`, `docs/G5.md` |
| Audit terpadu | Pemeriksaan konsistensi workflow, temuan IA01–IA07, pemulihan dan perbandingan hash pada data sintetis | `lib/workflow-audit.ts`; `docs/INTEGRATED_AUDIT.md`; `tests/integrated.test.ts` |

Catatan penting: kekuatan di atas adalah kekuatan **simulasi lokal**. `README.md` dan `docs/PRODUCTION.md` menyatakan integrasi nyata, penerimaan pengguna, dan deployment produksi masih terbuka; lalu lintas live diblokir dan keputusan D1–D9 menunggu persetujuan. PRD V2 tidak boleh dibaca sebagai izin melewati gerbang tersebut.

### 2.3 Gap terpenting

1. **Belum ada Administrator dan Settings Center di aplikasi.** Peran pada migrasi adalah PIC, MANAGER, SECRETARY, DIRECTOR, RECORDER, CONTROL, SOURCE, LEAD, dan AUDITOR (`db/migrations/007_monitoring.sql`). Tidak ada peran ADMIN. Kebijakan rilis dan kunci tampilan diubah operator CLI lokal dengan aktor tetap `demo-admin` (`lib/policy.ts`, `lib/appearance.ts`, `scripts/operator.ts`). Akibatnya permintaan “Administrator dapat mengaktifkan atau menonaktifkan fitur” belum dapat dipenuhi tanpa fondasi baru.
2. **Workspace belum tiga panel.** `components/workspace.tsx` menampilkan satu buku revisi aktif di kiri dan panel samping berisi catatan, bantuan AI, penerusan, dan keputusan. CSS `.desk` adalah grid dua kolom dan menjadi satu kolom pada lebar sempit (`app/globals.css`). Tidak ada panel Original, preset Fokus AI/Revisi/Original, divider drag, collapse/maximize panel, tab panel khusus HP, atau sticky decision bar. Keputusan Direktur berada di panel samping yang ikut bergulir.
3. **AI belum LLM dan belum terstruktur.** `lib/assistance.ts` memakai Tesseract `eng` dan aturan regex untuk baris mengandung unit, Rp, tanggal, klausul, atau total; saran dibatasi enam baris. Diff adalah baris OCR ditambah/dihapus pada halaman yang sama. Belum ada ringkasan, ekstraksi total biaya dan rincian, mekanisme promo, pasal legal, timeline/KPI, risiko, lampiran kurang, skor, rekomendasi, atau playbook. OCR bahasa Inggris juga berisiko untuk dokumen Bahasa Indonesia, sejalan catatan `docs/G3.md` agar angka dan teks Indonesia diperiksa visual.
4. **Tanya AI sudah ada tetapi sempit.** Pertanyaan dijawab dengan kutipan terkait, perintah sorot memerlukan pratinjau dan konfirmasi, dan permintaan tindakan ditolak (`lib/assistance.ts`). Ini fondasi yang benar. Namun belum ada jawaban sintesis berujukan, riwayat percakapan per proposal, pertanyaan lanjutan, penanda kepercayaan, atau pengaturan Administrator untuk cakupan tanya AI.
5. **Navigasi perubahan belum setara alat compare.** Perubahan ditampilkan sebagai daftar `−` dan `+` per halaman di panel samping. Belum ada tombol Perubahan Berikutnya/Sebelumnya, filter biaya/promo/legal/teks/format, sinkronisasi sorotan Original–Revisi, atau tabel Sebelum → Sesudah per field.
6. **Belum ada klarifikasi Direktur sebagai aksi non-keputusan.** Hasil Direktur hanya APPROVED, REJECTED, dan REVISION_REQUIRED. Sekretaris dapat meminta koreksi berkas sebelum penerusan, tetapi Direktur belum dapat mengajukan pertanyaan klarifikasi yang diteruskan Sekretaris tanpa mengubah status keputusan. Fitur ini harus dirancang hati-hati agar tidak menjadi keputusan keempat yang tersembunyi.
7. **Notifikasi belum berupa kartu ringkasan dan belum ada email.** WhatsApp masih simulasi, opt-in, dan pesannya umum dengan tautan login. Tidak ditemukan kanal email/SMTP pada komponen, lib, atau migrasi. Belum ada kartu ringkasan, deep link ke proposal tertentu, pratinjau template, jam tenang yang dapat diatur di UI, atau status gateway di Settings.
8. **Belum ada metadata nilai dan risiko untuk routing.** Intake menyimpan kategori proposal, tetapi tidak ditemukan field nilai total, mata uang, plafon, atau skor risiko terstruktur untuk memicu kewajiban catatan Sekretaris atau penanda legal. Routing berbasis risiko memerlukan kontrak data baru dari aplikasi sumber dan formulir manual.
9. **Produktivitas antrean Sekretaris terbatas.** Dashboard sudah punya pencarian, filter SLA, dan sortir grid monitoring. Inbox dan dashboard belum memiliki saved views bernama, bulk action yang aman, atau shortcut keyboard khusus antrean. Bulk action juga berisiko bila diterapkan pada keputusan/rilis; PRD ini membatasinya pada tindakan non-keputusan.
10. **Eskalasi dan delegasi belum ada.** Pengingat yang ada adalah pengingat rilis persetujuan HYBRID. PRD v7.3 menyatakan tidak ada eskalasi yang diwajibkan dan pengingat rilis tidak memicu eskalasi bisnis. Eskalasi SLA adalah perubahan kebijakan yang harus default mati dan memerlukan keputusan pemilik. Delegasi/plt. Direktur belum ada; akun kelolaan dan pencatat kertas tidak boleh disamakan dengan delegasi kewenangan elektronik.
11. **Audit viewed sebagian, reassignment belum ada.** `book_access` mencatat pembukaan pertama per aktor dan hash, dan workspace menampilkan “Buka pertama”. Belum ada event viewed per sesi/role yang lengkap, penanda Direktur sudah melihat panel AI, atau reassignment Sekretaris/PIC/Manajer dengan alasan dan audit.
12. **Tanda tangan dan stempel belum fleksibel.** Paraf adalah alat anotasi. Stempel adalah halaman bukti internal dengan label kebijakan `SIMULASI` atau `DEMO INTERNAL` (`lib/policy.ts`, `lib/evidence.ts`). Belum ada pad tanda tangan sebagai bagian konfirmasi persetujuan, penempatan tanda tangan/stempel yang diatur admin, tanda tangan tersimpan, PIN, PSrE, e-Meterai, atau e-Stamp. PRD v7.3 menempatkan certified PDF signing sebagai later scope dan FR-15 prioritas P1.
13. **Anotasi belum lengkap sebagai alat stylus.** Sudah ada pena/paraf/stabilo/coret, warna, catatan, dan undo satu tanda. Belum ada redo, penghapus per goresan, sticky note berpin pada koordinat, ketebalan pena, label penulis yang kaya, atau pengaturan izin anotasi per role dari Settings Center.
14. **Repository historis belum ada.** Pencarian dashboard adalah metadata monitoring. Belum ada pencarian teks penuh lintas proposal yang terotorisasi, proposal serupa, atau kolom AI historis. Fitur ini sensitif terhadap kebocoran antar-departemen dan harus fase lanjut.

### 2.4 Risiko yang harus dijaga selama improvement

- **Kebocoran hasil sebelum rilis.** Setiap kartu notifikasi, deep link, saved view, ekspor, repository, dan jawaban AI harus memakai proyeksi otorisasi yang sama seperti `lib/reporting.ts`: keputusan yang belum dirilis atau belum ACK tidak boleh mengubah hitungan, filter, atau isi yang dilihat penerima.
- **Setting mematikan kontrol.** Fleksibilitas Administrator tidak boleh berarti admin dapat mematikan audit, hash, akses antar-departemen, atau kewajiban alasan hasil negatif. Lihat guardrail §5.3.
- **Perubahan setting di tengah siklus.** Kebijakan rilis existing sudah di-snapshot per revisi. Setting V2 yang memengaruhi kewajiban proses harus mengikuti pola yang sama agar proposal in-flight tidak berubah aturan secara diam-diam.
- **AI mengarang angka atau pasal.** Semua klaim faktual AI wajib berujukan dokumen, revisi, halaman, dan kutipan yang tervalidasi terhadap snapshot terotorisasi, selaras PRD v7.3 §2.5. Bila bukti tidak cukup, AI harus menyatakan tidak cukup bukti.
- **Anotasi disalahartikan sebagai keputusan.** Paraf, coretan, sticky note, dan tanda tangan gambar tidak boleh menghasilkan keputusan. Keputusan tetap konfirmasi eksplisit akun Direktur pribadi atau pencatatan kertas oleh operator berwenang.
- **Bulk action dan shortcut mempercepat kesalahan.** Tindakan massal hanya untuk pekerjaan Sekretaris yang dapat dibatalkan atau dicatat per item; tidak untuk keputusan Direktur dan tidak untuk rilis hasil negatif.
- **Delegasi mengaburkan akuntabilitas.** Plt. Direktur harus tampil sebagai aktor sebenarnya dengan dasar penunjukan dan masa berlaku; tidak boleh tampil sebagai klik pribadi Presiden Direktur.

---

## 3. Gap matrix: existing vs target V2

Status: **Existing** = sudah ada dan dipertahankan; **Extend** = fondasi ada, V2 memperluas; **Baru** = belum ada; **Fase lanjut** = dirancang sekarang, dibangun setelah fondasi dan keputusan terkait.

| Kapabilitas | Status DAT saat ini | Bukti | Target V2 | ID fitur |
|---|---|---|---|---|
| Settings Center dan feature flag | Sebagian: kebijakan rilis berversi dan kunci tampilan via operator CLI; belum ada peran admin/UI registry | `lib/policy.ts`; `lib/appearance.ts`; `scripts/operator.ts` | Registry terpusat, Settings Center, audit, snapshot, kill switch | DAT-V2-01 |
| Workspace Original \| Revisi \| AI | Belum: dua kolom buku aktif + panel samping | `components/workspace.tsx`; `app/globals.css` `.desk` | Tiga panel fleksibel, preset fokus, divider, tab HP, sticky bar | DAT-V2-02 |
| Klarifikasi Direktur | Belum sebagai aksi non-keputusan | Hasil hanya tiga outcome di `lib/review.ts` | Pertanyaan klarifikasi via Sekretaris tanpa mengubah outcome | DAT-V2-03 |
| Highlight AI terstruktur | Sebagian: OCR dan saran baris | `lib/assistance.ts` | Ringkasan, biaya, promo, legal, KPI, risiko, lampiran, skor, rekomendasi berujukan | DAT-V2-04 |
| Playbook perusahaan | Belum | Tidak ditemukan playbook/plafon pada komponen/lib | Aturan plafon, promo, pasal standar, ambang risiko diatur admin | DAT-V2-05 |
| Tanya AI berujukan | Extend: kutipan dan perintah sorot sudah ada | `lib/assistance.ts`; `components/workspace.tsx` | Jawaban sintesis berujukan, riwayat, kepercayaan, setting cakupan | DAT-V2-06 |
| Navigasi dan filter perubahan | Sebagian: daftar baris +/- | `lib/assistance.ts`; `components/workspace.tsx` | Next/previous, filter jenis, sinkronisasi dua panel, tabel Sebelum → Sesudah | DAT-V2-07 |
| Kartu WA/email dan deep link | Sebagian: WA simulasi pesan umum; email belum ada | `lib/distribution.ts`; `lib/release.ts` | Kartu ringkasan aman, deep link terautentikasi, template dan status gateway | DAT-V2-08 |
| Routing risiko/nilai | Belum: tidak ada nilai/risiko terstruktur | `lib/intake.ts`; migrasi 001 | Ambang nilai/risiko, wajib catatan, penanda legal | DAT-V2-09 |
| Template alasan | Belum | Alasan bebas pada koreksi/rilis | Template reject/revisi/lampiran diatur admin, tetap dapat diedit | DAT-V2-10 |
| Saved views, bulk, shortcut | Sebagian: cari/filter/sortir; belum saved/bulk/shortcut antrean | `components/dashboard.tsx` | View bernama, bulk non-keputusan, shortcut terdaftar | DAT-V2-11 |
| Eskalasi SLA dan delegasi | Sebagian: pengingat rilis; eskalasi/delegasi belum ada | `lib/release.ts`; PRD v7.3 §2.4 | Pengingat bertahap opsional, plt. berjangka dan beraudit | DAT-V2-12 |
| Audit viewed dan reassignment | Sebagian: first open buku; reassignment belum ada | `db/migrations/002_books.sql`; `lib/review.ts` | Event viewed per role, reassignment beralasan | DAT-V2-13 |
| Kunci versi, hash, compare final | Existing/Extend: hash buku/final dan verifikasi byte | `lib/book.ts`; `lib/evidence.ts` | Perbandingan salinan bertanda tangan vs buku terkini | DAT-V2-14 |
| Tanda tangan stylus dan stempel | Sebagian: paraf anotasi dan stempel bukti internal | `components/workspace.tsx`; `lib/evidence.ts`; `lib/policy.ts` | Pad tanda tangan konfirmasi, stempel configurable, pratinjau final | DAT-V2-15 |
| PSrE, e-Meterai, e-Stamp | Belum; later scope PRD v7.3 | FR-15 P1 | Integrasi opsional setelah keputusan Legal | DAT-V2-16 |
| Anotasi stylus | Extend: pena/paraf/stabilo/coret, warna, catatan, undo | `components/workspace.tsx`; `lib/review.ts` | Redo, penghapus, sticky pin, ketebalan, izin per role | DAT-V2-17 |
| Repository proposal serupa | Belum | Pencarian metadata dashboard saja | Pencarian terotorisasi, kemiripan, kolom AI historis | DAT-V2-18 |
| Status integrasi dan provider | Sebagian: mode simulasi dan kebijakan notifikasi | `docs/PRODUCTION.md`; `lib/policy.ts` | Badge API/WA/AI, konfigurasi provider tanpa rahasia di UI | DAT-V2-19 |
| Dashboard KPI/SLA | Existing | `components/dashboard.tsx`; `lib/metrics.ts` | Dipertahankan; tambah indikator V2 hanya bila setting aktif | DAT-V2-11, DAT-V2-12 |
| Keputusan dan rilis terpisah | Existing dan guardrail | PRD v7.3 §2.3–§2.4; `lib/release.ts` | Tidak diubah oleh fitur V2 | Semua |

---

## 4. Tujuan, non-tujuan, persona, dan prinsip desain

### 4.1 Tujuan

1. **Direktur memutuskan lebih cepat tanpa kehilangan kendali.** Dalam satu layar, Direktur melihat perubahan Original ke Revisi, highlight AI yang berujukan, catatan Sekretaris, dan tombol keputusan yang selalu terlihat. Target pengalaman: poin biaya, promo, legal/pasal, dan perubahan revisi dapat ditemukan tanpa membuka banyak halaman.
2. **Sekretaris memproses lebih cepat dan konsisten.** Checklist, template alasan, saved views, bulk action non-keputusan, routing risiko, dan pengingat membantu Sekretaris menyaring proposal tanpa mengorbankan verifikasi.
3. **Administrator mengontrol fitur tanpa mengubah kode.** Setiap fitur V2 dapat diaktifkan, dinonaktifkan, dan diparameterkan dari Settings Center sesuai scope dan dependensi, dengan audit dan rollback.
4. **AI lokal membantu, manusia memutuskan.** AI merangkum, meng-highlight, membandingkan, dan menjawab dengan bukti. AI tidak menyetujui, menolak, merilis, mengubah dokumen, atau mengirim notifikasi keputusan.
5. **Bukti tetap dapat diaudit.** Setiap setting, highlight, pertanyaan AI, anotasi, klarifikasi, delegasi, reassignment, dan keputusan terikat pada proposal, revisi, hash buku, aktor, role, metode, versi setting/kebijakan, dan waktu server.

### 4.2 Non-tujuan

- Mengganti aplikasi sumber atau mengulang approval bertingkat di DAT.
- Mengotorisasi keputusan melalui balasan WhatsApp/email, klik tautan notifikasi, gambar tanda tangan, atau anotasi.
- Mengedit isi PDF/JPG proposal. Anotasi selalu lapisan terpisah.
- Mengirim dokumen proposal ke AI cloud. AI dokumen berjalan lokal/on-premise; provider eksternal untuk data publik hanya bila kebijakan klasifikasi dan D6 mengizinkan, dan bukan untuk isi proposal rahasia.
- Membangun low-code workflow builder penuh. Administrator mengatur fitur dan parameter yang sudah didefinisikan produk, bukan merancang state machine bebas.
- Mengklaim tanda tangan tersertifikasi sebelum integrasi PSrE dan keputusan Legal selesai.
- Mengubah invariant keputusan dan rilis PRD v7.3 tanpa change control.

### 4.3 Persona

| Persona | Kebutuhan utama | Batas kewenangan |
|---|---|---|
| Sekretaris | Inbox cepat, verifikasi, checklist, anotasi, minta koreksi/lampiran, teruskan, Hold, rilis, tindak lanjut klarifikasi | Tidak memutuskan atas nama Direktur; pencatatan kertas hanya bila diberi grant recorder terpisah |
| Presiden Direktur (1 orang) | Ringkasan AI, perbandingan revisi, highlight pasal/biaya/promo, anotasi stylus, keputusan cepat, tanda tangan | Keputusan pribadi eksplisit; tidak otomatis berhak merilis; alasan boleh kosong kecuali setting yang lebih ketat diaktifkan |
| Plt./delegasi Direktur | Memutuskan selama masa penunjukan yang sah bila fitur diaktifkan | Aktor sebenarnya tampil; masa berlaku, cakupan, dan dasar penunjukan tercatat; tidak menyamar sebagai Direktur |
| Administrator | Mengatur fitur, playbook, template, SLA, notifikasi, tampilan, integrasi | Tidak memperoleh kewenangan keputusan atau rilis hanya karena menjadi admin |
| PIC dan Manajer | Mengunggah manual bila berwenang, menerima permintaan koreksi, melihat hasil setelah rilis/publikasi | Tidak melihat keputusan, draf anotasi, atau panel AI internal sebelum waktunya |
| Direktur Departemen / pimpinan unit | Melihat status dan hasil sesuai grant | Read-only dalam cakupan; approval hulu tetap di aplikasi sumber |
| Auditor dan Lead | Monitoring, ekspor, jejak audit, rekonsiliasi | Read-only sesuai grant dan MFA; tidak mengubah workflow |
| Operator integrasi/IT | Status API, WA gateway, AI lokal, antrean, insiden | Mengelola koneksi dan rahasia di vault; tidak membaca isi proposal tanpa grant bisnis |

### 4.4 Prinsip desain

1. **Setting mengontrol fitur, bukan invariant.** Toggle dapat mematikan panel AI, tetapi tidak dapat mematikan audit atau hash.
2. **Default aman.** Fitur yang mengirim keluar, mengeskalasi, mendelegasikan, atau memakai PSrE default mati sampai prasyarat dan keputusan terkait selesai.
3. **Snapshot untuk kewajiban, live untuk tampilan.** Setting yang memengaruhi kewajiban proses di-snapshot per revisi. Setting tampilan pribadi berlaku langsung. Kill switch keamanan berlaku segera dan dicatat.
4. **Bukti sebelum ringkasan.** Setiap highlight dan jawaban AI menampilkan halaman dan kutipan; klik membawa pengguna ke lokasi persis di dokumen.
5. **Satu layar, fokus dapat dipilih.** Workspace tiga panel tidak boleh membuat semua panel kecil. Preset fokus dan tab HP adalah bagian dari kebutuhan, bukan kosmetik.
6. **Tidak ada kejutan status.** Mematikan fitur tidak menghapus data historis, tidak membatalkan keputusan, dan tidak menyembunyikan kewajiban yang sudah timbul.
7. **Akses diperiksa di server setiap permintaan.** Menyembunyikan tombol di UI bukan kontrol keamanan.
8. **Bahasa status konsisten.** Istilah Setujui, Tolak, Minta revisi, Klarifikasi, Hold, Rilis, dan ACK harus dibedakan secara visual dan tidak saling menggantikan.

---

## 5. Arsitektur Setting / Feature Flag Administrator

Bab ini adalah inti PRD. Semua fitur DAT-V2-02 sampai DAT-V2-19 bergantung pada fondasi ini, kecuali perbaikan UI murni yang tidak mengubah perilaku dan tetap harus terdaftar bila dapat dimatikan.

### 5.1 Registry setting terpusat

Setiap fitur dan parameter wajib terdaftar dalam registry yang menjadi sumber kebenaran untuk UI Settings Center, validasi server, dokumentasi, dan audit. Registry tidak boleh hanya berupa daftar toggle di frontend.

Setiap entri registry minimal memiliki:

| Field | Keterangan |
|---|---|
| `key` | Kunci stabil, misalnya `ai.playbook.enabled`. Kunci yang sudah dirilis tidak diganti namanya; gunakan deprecation |
| `group` | Grup Settings Center: AI Review, Workspace, Anotasi, Tanda Tangan & Stempel, Notifikasi, SLA & Eskalasi, Routing Risiko, Produktivitas Sekretaris, Audit & Penugasan, Tampilan, Integrasi, Repository |
| `label` dan `description` | Bahasa Indonesia, menjelaskan dampak bisnis, bukan nama teknis |
| `type` | `toggle`, `choice`, `number`, `text`, `duration`, `money`, `list`, `template`, atau `schedule` |
| `default` | Nilai bawaan rekomendasi PRD ini |
| `scope` | `global`, `department`, `role`, atau kombinasi yang diizinkan. Scope yang lebih spesifik tidak boleh melanggar guardrail global |
| `dependencies` | Setting atau integrasi yang harus aktif, misalnya kartu WA bergantung pada WA gateway terhubung dan opt-in penerima |
| `conflicts` | Kombinasi yang dilarang, misalnya PSrE wajib dan tanda tangan gambar saja sebagai bukti final |
| `effect` | Dampak mengaktifkan dan mematikan, termasuk data historis dan proposal in-flight |
| `snapshotPolicy` | `snapshot-per-revision`, `live`, `next-cycle`, atau `immediate-kill-switch` |
| `permission` | Peran yang boleh melihat dan mengubah; sebagian setting sensitif memerlukan persetujuan dua orang |
| `auditLevel` | Normal atau sensitif. Perubahan sensitif wajib alasan |
| `introducedIn` dan `deprecatedIn` | Versi fitur dan rencana penghentian |

Registry harus dapat diekspor sebagai JSON/YAML tanpa rahasia untuk review perubahan. Nilai rahasia seperti API key, token WA, dan kredensial PSrE tidak disimpan sebagai setting biasa dan tidak ditampilkan di UI; UI hanya menampilkan referensi vault dan status terhubung/tidak.

### 5.2 Scope dan urutan resolusi

Urutan resolusi nilai efektif:

1. Guardrail produk dan hukum.
2. Kill switch global darurat.
3. Setting global Administrator.
4. Setting departemen bila registry mengizinkan.
5. Setting role bila registry mengizinkan.
6. Preferensi pengguna untuk tampilan pribadi yang tidak dikunci admin.
7. Default registry.

Contoh: Administrator dapat mengaktifkan panel AI global, menonaktifkannya untuk departemen tertentu selama pilot, dan mengizinkan Direktur memilih preset layout pribadi. Administrator tidak dapat mengizinkan departemen mana pun mematikan audit.

Setiap layar yang perilakunya dipengaruhi setting harus dapat menunjukkan, untuk pengguna berwenang, versi setting efektif yang dipakai proposal tersebut. Pengguna bisnis tidak perlu melihat kunci teknis, tetapi Auditor dan Administrator harus dapat menelusurinya.

### 5.3 Guardrail yang tidak dapat dimatikan Administrator

Guardrail berikut **bukan toggle**. Settings Center menampilkannya sebagai kartu terkunci dengan penjelasan, agar Administrator memahami batas fleksibilitas:

1. **Audit trail append-only.** Peristiwa bisnis, perubahan setting, akses buku, keputusan, rilis, ACK, pencabutan, delegasi, dan reassignment tetap dicatat. Mematikan fitur tidak menghapus audit historis.
2. **Imutabilitas dokumen dan hash.** Original, manifest, buku terverifikasi, lapisan anotasi berversi, artefak final, dan hash tidak ditimpa. Koreksi membuat versi/snapshot baru sesuai aturan existing.
3. **Kontrol akses antar-departemen dan anti-kebocoran hasil.** Scope, explicit deny, penyembunyian keputusan sebelum rilis/ACK, dan pemeriksaan server pada unduhan, ekspor, stream, pencarian, dan AI tidak dapat dimatikan.
4. **Satu keputusan dan satu rilis per revisi.** Konkurensi tetap menghasilkan satu pemenang; pihak lain menerima konflik. Anotasi, paraf, tanda tangan gambar, dan balasan notifikasi tidak menghasilkan keputusan.
5. **Alasan wajib sebelum hasil negatif dirilis.** DAT existing mengizinkan Direktur menolak atau meminta revisi tanpa mengetik alasan, lalu Sekretaris wajib melengkapi alasan sebelum rilis manual. Invariant V2 adalah: **Reject dan Request Revision tidak dapat dirilis/dipublikasikan tanpa alasan non-kosong yang tercatat.** Administrator boleh membuat aturan lebih ketat, misalnya mewajibkan alasan Direktur sejak keputusan, tetapi tidak boleh menghapus kewajiban alasan pada rilis. Rekomendasi PRD: pertahankan desain existing agar Direktur tetap cepat, dan jadikan `decision.directorReasonRequired` default mati.
6. **AI tidak boleh memutuskan.** AI tidak dapat approve, reject, meminta revisi sebagai keputusan, merilis, mengubah status, mengedit dokumen, atau mengirim hasil. Rekomendasi AI harus diberi label rekomendasi dan tidak mengisi tombol keputusan secara otomatis.
7. **Dokumen rahasia tetap lokal.** Isi proposal dengan klasifikasi Internal, Confidential, atau Restricted tidak dikirim ke AI cloud atau fallback eksternal. Kegagalan AI lokal menghasilkan AI UNAVAILABLE dan jalur manual, bukan pengiriman diam-diam.
8. **Keputusan dan rilis tetap terpisah.** Fitur notifikasi, eskalasi, dan kartu ringkasan tidak boleh mempublikasikan hasil sebelum syarat rilis dan ACK terpenuhi.

### 5.4 Semantik perubahan setting

| Jenis setting | Semantik | Contoh |
|---|---|---|
| Snapshot per revisi | Nilai efektif dibekukan saat revisi diterima atau saat tahap terkait dimulai, mengikuti pola `revision_policies` existing. Perubahan admin berlaku untuk revisi berikutnya | Routing risiko, kewajiban catatan Sekretaris, playbook yang dipakai analisis, mode rilis, SLA, kewajiban tanda tangan |
| Live | Berlaku segera untuk tampilan dan pekerjaan baru tanpa mengubah kewajiban historis | Preset workspace default, saved view bersama, template alasan baru, urutan panel |
| Next-cycle | Berlaku pada siklus revisi berikutnya setelah hasil negatif selesai | Ambang risiko yang diubah saat proposal sedang ditinjau Direktur |
| Immediate kill switch | Berlaku segera untuk menghentikan risiko, dicatat sebagai peristiwa darurat, dan tidak menghapus data | Matikan kartu WA, matikan tanya AI, matikan delegasi, matikan provider eksternal |

Aturan tambahan:

- Perubahan setting tidak boleh mengubah outcome, tenggat yang sudah dihitung, atau kewajiban yang sudah timbul secara retroaktif, kecuali kill switch keamanan yang menghentikan pengiriman atau akses berisiko.
- Bila fitur dimatikan saat proposal in-flight, UI menampilkan status historis dan jalur manual pengganti. Misalnya panel AI dimatikan setelah analisis dibuat: hasil lama tetap dapat diaudit oleh role berwenang, tetapi analisis baru tidak dibuat.
- Bila dependensi dimatikan, fitur turunan masuk status `DISABLED_BY_DEPENDENCY`, bukan error generik. Settings Center menampilkan dependensi yang kurang.
- Setiap perubahan menghasilkan versi konfigurasi baru. Proposal menyimpan `settings_version` dan, untuk analisis AI, `playbook_version`, `model_version`, dan `book_hash`.
- Rollback membuat versi baru yang menunjuk nilai versi lama; riwayat tidak ditimpa.

### 5.5 Izin, persetujuan, pratinjau, dan kill switch

- Peran baru **ADMINISTRATOR** harus ditambahkan secara eksplisit. Admin tidak otomatis menjadi Sekretaris, Direktur, recorder, atau auditor.
- Perubahan setting normal memerlukan MFA dan alasan singkat. Perubahan sensitif — delegasi Direktur, PSrE, provider eksternal, routing yang melonggarkan kewajiban, ekspor konfigurasi, dan kill switch — memerlukan alasan wajib dan, bila `settings.fourEyes.enabled` aktif, persetujuan admin kedua atau pemilik produk.
- Mode pratinjau/uji memungkinkan admin melihat dampak setting pada data sintetis atau proposal contoh tanpa mengubah nilai efektif produksi. Pratinjau wajib menampilkan perbedaan nilai lama dan baru, scope terdampak, dependensi, dan proposal in-flight yang tidak berubah karena snapshot.
- Kill switch darurat tersedia per grup integrasi dan AI. Kill switch tidak memerlukan persetujuan dua orang untuk mematikan, tetapi menghidupkan kembali memerlukan alasan dan pemeriksaan status integrasi.
- Ekspor konfigurasi menghasilkan berkas berversi tanpa rahasia, ditandatangani atau di-hash, dan dapat diimpor ke lingkungan lain setelah validasi registry, dependensi, dan perbedaan versi. Impor tidak boleh mengaktifkan integrasi eksternal secara diam-diam.
- Semua perubahan setting diaudit: aktor, role, waktu server UTC, scope, key, nilai lama, nilai baru, alasan, versi konfigurasi sebelum/sesudah, IP/perangkat bila tersedia, dan hasil validasi.

### 5.6 UX Settings Center

Settings Center adalah halaman Administrator dengan:

- Navigasi grup: **AI Review, Workspace, Anotasi, Tanda Tangan & Stempel, Notifikasi, SLA & Eskalasi, Routing Risiko, Produktivitas Sekretaris, Audit & Penugasan, Tampilan, Integrasi, Repository, Keamanan & Guardrail**.
- Pencarian setting berdasarkan label, deskripsi, dan key.
- Filter: semua, aktif, nonaktif, berubah dari default, memerlukan dependensi, sensitif.
- Setiap kartu setting menampilkan label, deskripsi dampak, toggle/parameter, scope, default, nilai efektif, dependensi, status snapshot/live, dan tautan ke audit perubahan terakhir.
- Badge integrasi jujur: **Belum terhubung**, **Simulasi**, **Terhubung**, **Gangguan**, **Dimatikan kill switch** untuk API aplikasi sumber, WA gateway, email, AI lokal, dan PSrE.
- Peringatan dependensi sebelum menyimpan, misalnya mengaktifkan kartu WA saat gateway belum terhubung hanya mengizinkan pratinjau, bukan pengiriman.
- Panel perbedaan sebelum simpan dan tombol rollback ke versi konfigurasi sebelumnya.
- Kartu guardrail terkunci yang menjelaskan hal yang tidak dapat dimatikan.
- Akses keyboard, fokus terlihat, kontras, dan label status berbasis teks, bukan warna saja.

### 5.7 Matriks setting fitur baru

Default di bawah adalah rekomendasi untuk pilot terkendali. “On” berarti fitur UI/proses aktif; integrasi eksternal tetap tidak mengirim apa pun sampai statusnya terhubung dan keputusan terkait disetujui.

| Key | Fitur/parameter | Default | Scope | Dependensi / catatan |
|---|---|---|---|---|
| `settings.center.enabled` | Settings Center Administrator | On | Global | Peran ADMINISTRATOR dan MFA |
| `settings.fourEyes.enabled` | Persetujuan dua orang untuk setting sensitif | On | Global | Minimal dua admin atau admin + pemilik produk |
| `workspace.threePanel.enabled` | Workspace Original \| Revisi \| AI | On | Global/role | Buku revisi dan, untuk Original, revisi pembanding |
| `workspace.defaultPreset` | Tata letak awal saat pembanding tersedia | Seimbang | Role/departemen | Preferensi pengguna dapat menimpa bila tidak dikunci |
| `workspace.stickyDecisionBar.enabled` | Sticky Approve/Reject/Klarifikasi/Tanda Tangan | On | Role | Klarifikasi mengikuti `clarification.enabled` |
| `clarification.enabled` | Klarifikasi non-keputusan Direktur | On | Global/departemen | Jalur Sekretaris; tidak mengubah outcome |
| `ai.panel.enabled` | Panel AI terstruktur | On (simulasi di V2.0) | Global/departemen | OCR/AI lokal; label simulasi sampai commissioning |
| `ai.playbook.enabled` | Playbook perusahaan | On | Global/departemen | Versi playbook aktif |
| `ai.ask.enabled` | Tanya AI berujukan | On | Global/role | Panel AI dan akses buku |
| `ai.ask.historyEnabled` | Riwayat tanya AI per proposal | On | Global | Retensi mengikuti kebijakan audit |
| `ai.recommendation.enabled` | Rekomendasi AI | On | Global/departemen | Playbook; tidak pernah mengisi keputusan |
| `ai.scores.enabled` | Skor kelengkapan/risiko | On | Global/departemen | Definisi skor dan ambang di playbook |
| `compare.navigation.enabled` | Navigasi perubahan next/previous | On | Global/role | Diff tersedia |
| `compare.filters.enabled` | Filter jenis perubahan | On | Global/role | Klasifikasi perubahan |
| `compare.fieldTable.enabled` | Tabel Sebelum → Sesudah | On | Global/role | Ekstraksi field terstruktur |
| `notify.card.enabled` | Kartu ringkasan WA/email | Off untuk kirim nyata; pratinjau On | Global/departemen | Gateway, opt-in, mode notifikasi existing |
| `notify.deepLink.enabled` | Deep link terautentikasi ke proposal | Off sampai kartu aktif | Global | Origin resmi dan otorisasi ulang |
| `notify.email.enabled` | Kanal email | Off | Global | Provider email dan template disetujui |
| `risk.routing.enabled` | Routing berbasis risiko/nilai | Off sampai metadata nilai tersedia | Global/departemen | Nilai, kategori, skor risiko |
| `risk.secretaryNoteThreshold` | Ambang wajib catatan Sekretaris | Diatur admin | Departemen | Snapshot per revisi |
| `risk.legalFlag.enabled` | Penanda legal untuk risiko tinggi | On bila routing aktif | Departemen | Playbook pasal |
| `templates.reasons.enabled` | Template alasan | On | Global/departemen | Template berversi |
| `secretary.savedViews.enabled` | Saved views | On | Role/departemen | Scope data tetap server-side |
| `secretary.bulkActions.enabled` | Bulk action non-keputusan | Off pada awal pilot | Departemen | Daftar tindakan yang diizinkan |
| `secretary.shortcuts.enabled` | Shortcut keyboard antrean | On | Role/pengguna | Dapat dimatikan pengguna |
| `sla.escalation.enabled` | Eskalasi SLA bertahap | **Off** | Global/departemen | Keputusan pemilik; berbeda dari pengingat rilis existing |
| `sla.reminders.enabled` | Pengingat tahap Sekretaris/Direktur | On untuk internal | Departemen | Kalender kerja dan jam tenang |
| `director.delegation.enabled` | Delegasi/plt. Direktur | **Off** | Global | Dasar penunjukan dan masa berlaku |
| `audit.viewed.enabled` | Event viewed lengkap | On | Global | Retensi dan privasi karyawan |
| `assignment.reassignment.enabled` | Reassignment beralasan | On | Departemen | Grant dan audit |
| `evidence.compareSigned.enabled` | Bandingkan salinan bertanda tangan vs terkini | On | Global/role | Artefak final dan hash |
| `signature.pad.enabled` | Pad tanda tangan stylus saat persetujuan | On | Global | Tidak menggantikan konfirmasi keputusan |
| `signature.saved.enabled` | Tanda tangan tersimpan | Off | Global | Verifikasi identitas dan pencabutan |
| `stamp.configurable.enabled` | Stempel APPROVED configurable | On | Global | Teks, warna, posisi, pratinjau |
| `signature.psre.enabled` | Tanda tangan tersertifikasi PSrE | **Off** | Global | Legal, provider, API, sertifikat |
| `stamp.emeterai.enabled` | e-Meterai/e-Stamp | **Off** | Global | Legal dan provider |
| `annotation.advanced.enabled` | Redo, penghapus, sticky pin, ketebalan | On | Role/departemen | Lapisan anotasi existing |
| `annotation.permissions` | Izin anotasi per role | Sekretaris dan Direktur On; role lain Off | Role | Tahap workflow dan scope |
| `repository.similar.enabled` | Proposal serupa dan kolom AI historis | **Off** | Global/departemen | Indeks terotorisasi dan retensi |
| `integration.statusBadges.enabled` | Badge status API/WA/AI/PSrE | On | Global | Pemeriksaan kesehatan tanpa rahasia |


---

## 6. Katalog fitur DAT-V2

Format setiap fitur: masalah, referensi, user story, kebutuhan fungsional, setting Administrator, UX, dampak data/API/migrasi, acceptance criteria, prioritas, estimasi effort kasar, risiko dan dependensi. Estimasi S/M/L adalah ukuran relatif untuk perencanaan, bukan janji jadwal: S = perubahan terbatas, M = lintas UI/server/data, L = integrasi atau model baru.

### DAT-V2-01 — Settings Center dan registry feature flag

**Status terhadap DAT:** Extend. Fondasi kebijakan rilis berversi, snapshot per revisi, dan kunci tampilan sudah ada; peran admin, registry, dan UI belum ada.
**Masalah:** Administrator belum dapat mengaktifkan/menonaktifkan fitur dari aplikasi. Perubahan kebijakan melalui operator CLI tidak cocok untuk operasional, audit aktor lemah karena identitas tetap, dan fitur baru berisiko menjadi saklar tersebar di kode.
**Referensi:** Pola admin policy pada approval workflow seperti Kissflow dan Pipefy; prinsip DAT existing pada `lib/policy.ts` dan `lib/appearance.ts`.
**User story:** Sebagai Administrator, saya membuka Settings Center, mencari fitur, melihat dampak dan dependensinya, mengubah nilai dengan alasan, dan membuktikan perubahan hanya berlaku sesuai semantik snapshot/live.
**Kebutuhan fungsional:**

- Tambah peran ADMINISTRATOR terpisah, MFA wajib, tanpa kewenangan keputusan/rilis bawaan.
- Registry setting terpusat sesuai §5.1; server memvalidasi key, tipe, scope, dependensi, konflik, dan izin pada setiap perubahan.
- Settings Center dengan grup, pencarian, filter, panel perbedaan, pratinjau, audit, rollback, ekspor/impor tanpa rahasia, dan kill switch.
- Resolusi nilai efektif per global/departemen/role/pengguna sesuai §5.2; API mengembalikan nilai efektif dan versi konfigurasi untuk proposal terkait.
- Snapshot `settings_version` pada revisi untuk setting berkewajiban; analisis AI menyimpan versi playbook/model; kebijakan rilis existing tetap menjadi snapshot rilis dan tidak diduplikasi secara bertentangan.
- Migrasi kebijakan rilis dan kunci tampilan existing ke registry tanpa mengubah nilai efektif proposal lama.

**Setting Administrator:** `settings.center.enabled` On; `settings.fourEyes.enabled` On; `settings.previewRequiredForSensitive` On; `settings.exportEnabled` On untuk admin; kill switch per grup AI/Notifikasi/Integrasi/Delegasi.
**UX:** Kartu setting berbahasa bisnis, badge dependensi, kartu guardrail terkunci, peringatan dampak in-flight, dan riwayat perubahan yang dapat dicari.
**Data/API/migrasi:** Tabel registry atau definisi kode berversi, `settings_versions`, `settings_values`, `settings_audit`, `revision_settings` atau kolom snapshot, peran admin, API baca nilai efektif dan tulis perubahan dengan optimistic locking.
**Acceptance criteria:**

1. Admin mengubah toggle fitur UI dan pengguna role terkait melihat perubahan tanpa deploy ulang.
2. Perubahan setting snapshot tidak mengubah kewajiban proposal in-flight, tetapi berlaku pada revisi berikutnya; bukti ditampilkan di audit proposal.
3. Pengguna non-admin menerima penolakan server saat mencoba membaca setting sensitif atau menulis setting.
4. Dua admin mengubah versi yang sama secara bersamaan menghasilkan satu keberhasilan dan satu konflik 409.
5. Rollback membuat versi konfigurasi baru dan tidak menghapus audit.
6. Ekspor tidak mengandung rahasia dan impor yang mengaktifkan integrasi eksternal memerlukan konfirmasi eksplisit.

**Prioritas:** P0. **Effort:** L. **Risiko/dependensi:** Fondasi semua fitur; risiko terbesar adalah registry menjadi terlalu generik. Batasi pada tipe dan scope yang didefinisikan PRD ini.

### DAT-V2-02 — Workspace fleksibel tiga panel dan sticky decision bar

**Status terhadap DAT:** Baru/Extend. Workspace existing dua kolom; buku, anotasi, panel AI sederhana, dan keputusan sudah ada.
**Masalah:** Direktur harus membandingkan revisi aktif dengan daftar diff teks dan menggulir panel samping untuk memutuskan. Dokumen Original tidak tampil berdampingan, panel dapat terasa kecil, dan tombol keputusan tidak selalu terlihat.
**Referensi:** Adobe Acrobat Compare Files untuk side-by-side dan highlight perbedaan; Docusign Agreement Desk untuk intake sampai keputusan dalam satu hub; Spellbook untuk hasil ekstraksi berdampingan.
**User story:** Sebagai Direktur, saya menyeret batas kiri AI Review untuk memperlebar ringkasan, mengklik highlight biaya, melihat Original dan Revisi tersorot pada lokasi terkait, lalu menyetujui dari sticky bar tanpa berpindah halaman.
**Kebutuhan fungsional:**

- Tiga panel: **Original** (revisi pembanding yang sah), **Revisi** (buku aktif yang akan diputuskan), dan **Panel AI**. Bila tidak ada pembanding, hanya buku aktif dan AI Review yang tampil.
- Pembatas AI Review dapat digeser dengan mouse, sentuhan dan keyboard. Klik dua kali atau tekan Enter untuk kembali ke lebar awal. Perubahan ukuran mempertahankan posisi baca, anotasi dan tab yang dipilih.
- Di HP/tablet sempit, panel menjadi tab Original/Revisi/AI dengan indikator perubahan dan keputusan tetap mudah dijangkau. Layout pilihan pengguna tersimpan per pengguna dan perangkat kelas layar, tunduk pada kunci admin.
- Sinkronisasi halaman dan sorotan: klik highlight AI atau perubahan menggerakkan panel terkait ke halaman dan koordinat kutipan; tanda BERUBAH pada Revisi dan NILAI LAMA pada Original.
- Sticky decision bar untuk role berwenang: Approve/Setujui, Reject/Tolak, Klarifikasi (bila aktif), Tanda Tangan (bila aktif), serta status draf anotasi belum tersimpan. Bar tidak menutupi isi dokumen dan tetap dapat diakses keyboard.
- Konfirmasi keputusan tetap menampilkan nomor proposal, revisi, hash buku, metode, dan ringkasan dampak. Sticky bar hanya membuka konfirmasi; klik pertama tidak langsung memutuskan.
- Keadaan AI UNAVAILABLE tetap memungkinkan tinjauan manual atas buku lengkap. Buku tidak utuh tetap memblokir penerusan dan keputusan sesuai baseline.

**Setting Administrator:** `workspace.threePanel.enabled` On; `workspace.defaultPreset` per role; `workspace.allowUserLayout` On; `workspace.stickyDecisionBar.enabled` On; `workspace.mobileTabs.enabled` On; lebar minimum panel dan preset yang diizinkan dapat diatur.
**UX:** Label panel jelas, indikator revisi dan hash singkat, pegangan pembatas yang terlihat, zoom dokumen, dan peringatan bila panel Original bukan pembanding yang sah.
**Data/API/migrasi:** Preferensi layout per pengguna; API halaman buku untuk revisi pembanding dengan otorisasi dan hash yang sama ketatnya; koordinat highlight dari analisis. Tidak ada perubahan outcome.
**Acceptance criteria:**

1. Di desktop, menggeser pembatas ke kiri memperlebar AI Review dan ke kanan mempersempitnya. Buku dan tombol keputusan tetap terlihat. Lebar dipulihkan saat akun yang sama membuka kembali buku pada kelas layar yang sama.
2. Klik highlight biaya menggerakkan Original dan Revisi ke kutipan terkait atau menampilkan alasan bila kutipan tidak ditemukan.
3. Di lebar HP, tab Original/Revisi/AI dapat diganti satu ketuk dan sticky bar tidak menutupi tombol konfirmasi.
4. Mematikan `workspace.threePanel.enabled` mengembalikan workspace dua kolom existing tanpa kehilangan anotasi atau draf.
5. Pengguna tanpa akses revisi pembanding tidak dapat memuat halaman Original melalui UI maupun API.

**Prioritas:** P0. **Effort:** L. **Risiko/dependensi:** Performa render dua buku dan koordinat OCR. Gunakan render halaman sesuai kebutuhan dan cache per hash.

### DAT-V2-03 — Klarifikasi Direktur sebagai aksi non-keputusan

**Status terhadap DAT:** Baru. Koreksi Sekretaris sebelum penerusan sudah ada; klarifikasi Direktur belum ada.
**Masalah:** Direktur kadang hanya memerlukan penjelasan atau lampiran tambahan, tetapi pilihan existing memaksanya menolak atau meminta revisi, yang mengubah siklus dan dapat memperlambat proposal.
**Referensi:** Pola request clarification pada workflow approval; batas DAT bahwa hanya ada satu keputusan per revisi.
**User story:** Sebagai Direktur, saya mengajukan pertanyaan klarifikasi dari sticky bar; Sekretaris meneruskannya ke PIC/Manajer atau menjawab dari berkas; jawaban tercatat dan saya tetap dapat memutuskan revisi yang sama.
**Kebutuhan fungsional:**

- Klarifikasi adalah peristiwa non-keputusan dengan status Terbuka, Dijawab, Ditutup Sekretaris, atau Kedaluwarsa oleh keputusan. Klarifikasi tidak mengubah outcome, tidak merilis hasil, dan tidak membuka hasil ke penerima.
- Direktur menulis pertanyaan dan dapat menautkan halaman/kutipan atau anotasi. Sekretaris memilih meneruskan ke PIC/Manajer, menjawab sendiri dengan rujukan berkas, atau meminta lampiran tambahan.
- Jawaban dan lampiran klarifikasi menjadi bagian riwayat revisi, diberi label bukan perubahan dokumen utama. Bila jawaban mengubah isi proposal, jalur yang benar adalah koreksi sebelum penerusan atau revisi setelah keputusan sesuai aturan existing; klarifikasi tidak boleh mengganti buku yang sedang diputuskan.
- Pengingat klarifikasi terbuka mengikuti setting SLA internal. Keputusan Direktur menutup klarifikasi terbuka secara otomatis dengan catatan sistem.
- PIC/Manajer hanya melihat pertanyaan yang diteruskan Sekretaris, bukan draf anotasi Direktur atau panel AI internal.

**Setting Administrator:** `clarification.enabled` On; `clarification.allowDirectorAttachmentRequest` On; `clarification.reminderHours` diatur admin; `clarification.maxOpenPerRevision` default 5; template pertanyaan dapat diatur.
**UX:** Tombol Klarifikasi terpisah visual dari Tolak/Minta revisi; panel utas pertanyaan-jawaban; badge jumlah terbuka pada sticky bar.
**Data/API/migrasi:** Tabel `clarifications` dan `clarification_messages`, tautan halaman/kutipan, status, aktor, waktu, lampiran terotorisasi, audit.
**Acceptance criteria:**

1. Klarifikasi terbuka tidak mengubah status keputusan dan tidak mengirim callback hasil.
2. Sekretaris dapat meneruskan pertanyaan tanpa membuka anotasi privat Direktur.
3. Jawaban lampiran tidak mengubah hash buku yang sedang diputuskan.
4. Keputusan yang commit menutup klarifikasi terbuka dan audit menunjukkan urutannya.
5. Mematikan fitur menyembunyikan tombol baru tetapi riwayat klarifikasi lama tetap terbaca role berwenang.

**Prioritas:** P1. **Effort:** M. **Risiko/dependensi:** Klarifikasi dapat menjadi jalur revisi tersembunyi. Mitigasi dengan larangan mengganti buku dan edukasi status.

### DAT-V2-04 — Panel AI terstruktur: highlight, skor, dan rekomendasi

**Status terhadap DAT:** Extend. OCR, saran baris, diff, dan kutipan sudah ada; struktur analisis belum ada.
**Masalah:** Direktur memerlukan poin penting yang siap dibaca, bukan daftar baris OCR. Sekretaris memerlukan pemeriksaan kelengkapan yang konsisten.
**Referensi:** Docusign AI-Assisted Review, Luminance untuk pasal dan risiko, Kira untuk ekstraksi terhubung bukti.
**User story:** Sebagai Direktur, saya membaca ringkasan eksekutif dan highlight total biaya, mekanisme promo, legal/pasal, timeline/KPI, risiko, lampiran kurang, serta perubahan revisi, masing-masing dengan halaman dan kutipan.
**Kebutuhan fungsional:**

- Output AI terstruktur per revisi dan hash buku: ringkasan eksekutif; total biaya dan rincian; perbandingan plafon; mekanisme promo; legal dan pasal penting; timeline/KPI; risiko dan mitigasi; lampiran kurang; perubahan revisi; skor kelengkapan; skor risiko; rekomendasi Layak disetujui, Setujui dengan catatan, atau Perlu klarifikasi.
- Setiap klaim faktual wajib memiliki dokumen, revisi, halaman, kutipan, koordinat, dan kepercayaan. Klaim tanpa bukti ditahan dan ditampilkan sebagai “Bukti tidak cukup”.
- Skor harus dapat dijelaskan: faktor penyusun, bobot playbook, dan bukti per faktor. Skor bukan probabilitas persetujuan dan tidak boleh ditampilkan sebagai kepastian.
- Rekomendasi tidak memilih outcome, tidak mengisi alasan, dan tidak menekan tombol. Direktur tetap mengonfirmasi keputusan.
- Sekretaris dapat menerima, mengedit, mewarnai ulang, atau menghapus saran highlight; saran asli dan perubahan manusia tetap diaudit, selaras AT-58–AT-60.
- Analisis di-cache terhadap revisi, hash buku, versi playbook, dan versi model. Perubahan playbook tidak diam-diam mengubah analisis proposal in-flight.
- Status AI: READY, UNAVAILABLE, STALE, atau DISABLED_BY_SETTING. Buku lengkap tetap dapat ditinjau manual saat AI tidak tersedia.

**Setting Administrator:** `ai.panel.enabled` On; bagian panel dapat diaktifkan per grup biaya/promo/legal/KPI/risiko/lampiran; `ai.scores.enabled` On; `ai.recommendation.enabled` On; ambang kepercayaan minimum; bahasa OCR; batas halaman analisis.
**UX:** Checklist baca cepat Total Biaya, Promo, Legal/Pasal, Perubahan, Risiko; kartu highlight dapat diklik; label simulasi jelas pada V2.0; peringatan bukti tidak cukup.
**Data/API/migrasi:** Skema output analisis berversi, tabel highlight dan faktor skor, versi model/playbook, status pekerjaan analisis, audit edit manusia.
**Acceptance criteria:**

1. Setiap highlight yang tampil memiliki halaman dan kutipan yang tervalidasi terhadap hash buku aktif.
2. Angka total yang tidak ditemukan tidak dikarang; panel menampilkan bukti tidak cukup.
3. Mengedit atau menghapus saran AI tidak menghapus saran asli dari audit.
4. Mematikan rekomendasi menyembunyikan rekomendasi tetapi highlight faktual tetap tersedia bila panel aktif.
5. AI UNAVAILABLE tidak memblokir tinjauan manual buku lengkap dan tidak menghasilkan rekomendasi.

**Prioritas:** P0. **Effort:** L. **Risiko/dependensi:** Commissioning AI lokal, kualitas OCR Bahasa Indonesia, dan benchmark dokumen berlabel sesuai D6.

### DAT-V2-05 — Playbook perusahaan yang diatur Administrator

**Status terhadap DAT:** Baru.
**Masalah:** AI generik tidak tahu plafon biaya, aturan promo, pasal standar, dan ambang risiko perusahaan. Tanpa playbook, highlight tidak konsisten dan sulit diaudit.
**Referensi:** Docusign playbook dan AI-Assisted Review; Luminance review terhadap posisi yang disetujui.
**User story:** Sebagai Administrator, saya mengatur plafon per kategori/departemen, syarat mekanisme promo, pasal wajib/terlarang, dan ambang risiko; AI menandai penyimpangan terhadap versi playbook yang berlaku.
**Kebutuhan fungsional:**

- Playbook berversi berisi: plafon biaya per kategori, departemen, dan periode; mata uang; aturan diskon/promo dan persetujuan tambahan; pasal wajib, pasal terlarang, dan bahasa standar; kewajiban lampiran per kategori; ambang skor risiko; kata/frasa yang memerlukan penanda legal.
- Playbook dapat dibuat draf, dipratinjau pada proposal sintetis, diterbitkan, dan di-rollback. Versi terbit tidak diedit di tempat.
- Analisis menyimpan versi playbook. Penyimpangan menampilkan aturan, nilai proposal, nilai playbook, selisih, halaman, dan kutipan.
- Playbook tidak mengubah outcome dan tidak memblokir keputusan kecuali aturan produk existing menyatakan buku tidak lengkap. Penyimpangan adalah bahan pertimbangan manusia.
- Perubahan playbook sensitif memerlukan alasan dan dapat memerlukan persetujuan dua orang.

**Setting Administrator:** `ai.playbook.enabled` On; `ai.playbook.activeVersion`; `ai.playbook.allowDepartmentOverride` Off pada awal; `ai.playbook.requireFourEyes` On; parameter plafon dan ambang per kategori.
**UX:** Editor playbook berbentuk formulir terstruktur, bukan kode; pratinjau dampak; riwayat versi; peringatan aturan yang bertentangan.
**Data/API/migrasi:** Tabel `ai_playbooks`, `ai_playbook_versions`, aturan terstruktur, audit penerbitan, tautan analisis ke versi.
**Acceptance criteria:**

1. Proposal dengan total di atas plafon menampilkan penyimpangan, selisih, dan kutipan total.
2. Menerbitkan playbook baru tidak mengubah analisis proposal in-flight yang sudah memakai versi lama.
3. Rollback membuat versi aktif baru tanpa menghapus riwayat.
4. Admin departemen tidak dapat melonggarkan plafon global bila override dimatikan.
5. Aturan yang tidak valid ditolak sebelum terbit dengan pesan yang menunjuk field bermasalah.

**Prioritas:** P0. **Effort:** M. **Risiko/dependensi:** Kepemilikan aturan bisnis harus jelas; plafon dan pasal standar memerlukan persetujuan Finance/Legal.

### DAT-V2-06 — Tanya AI tentang proposal dengan jawaban berujukan

**Status terhadap DAT:** Extend. Tanya isi buku, kutipan, perintah sorot, dan penolakan tindakan sudah ada.
**Masalah:** Pertanyaan Direktur dan Sekretaris sering memerlukan sintesis dari beberapa halaman, bukan hanya daftar kutipan. Jawaban tanpa rujukan berbahaya.
**Referensi:** Docusign contract review assistant; Kira evidence-linked extraction.
**User story:** Sebagai Direktur, saya bertanya “Apa perubahan biaya dan pasal pembayaran dari revisi sebelumnya?” dan menerima jawaban ringkas dengan kutipan halaman yang dapat diklik.
**Kebutuhan fungsional:**

- Pertanyaan dibatasi pada proposal, revisi, dan cakupan akses pengguna. AI menjawab hanya dari buku, lampiran terotorisasi, playbook aktif, dan sumber data yang disetujui.
- Jawaban faktual wajib menyertakan kutipan dan halaman. Bila bukti bertentangan atau tidak cukup, AI menyatakan keterbatasan dan menampilkan kutipan yang relevan.
- Perintah sorot tetap memakai pratinjau dan konfirmasi manusia. Pertanyaan yang meminta approve/reject/rilis/ubah status ditolak.
- Riwayat pertanyaan per proposal dapat diaktifkan, dengan aktor, waktu, versi model/playbook, dan kutipan. Riwayat tidak dibagikan ke PIC/Manajer.
- Pertanyaan lintas departemen, harga pasar tanpa konektor terverifikasi, dan penyebab yang tidak didukung bukti tetap ditahan sesuai PRD v7.3 §2.5 dan AT-67–AT-75.

**Setting Administrator:** `ai.ask.enabled` On; `ai.ask.historyEnabled` On; role yang boleh bertanya; batas pertanyaan per revisi; sumber data yang diizinkan; `ai.ask.externalSourcesEnabled` Off.
**UX:** Kotak tanya di panel AI, contoh pertanyaan, jawaban dengan chip halaman/kutipan, tombol sorot setelah pratinjau, dan label AI UNAVAILABLE yang jelas.
**Data/API/migrasi:** Tabel riwayat tanya AI, log model dan kutipan, pemeriksaan akses sebelum retrieval dan sebelum jawaban ditampilkan.
**Acceptance criteria:**

1. Jawaban faktual tanpa kutipan tervalidasi tidak ditampilkan sebagai fakta.
2. Pertanyaan “setujui proposal ini” ditolak dan tidak mengubah status.
3. Pengguna departemen lain tidak dapat bertanya atau melihat riwayat proposal di luar cakupannya.
4. Mematikan tanya AI tidak mematikan highlight panel AI bila setting panel tetap aktif.
5. AI tidak tersedia menghasilkan pesan jujur, bukan jawaban karangan.

**Prioritas:** P0 untuk fondasi berujukan, P1 untuk riwayat lanjutan. **Effort:** M. **Risiko/dependensi:** Prompt injection dari isi dokumen; dokumen diperlakukan sebagai data tidak tepercaya dan alat AI hanya read-only bertipe.

### DAT-V2-07 — Navigasi perubahan, filter, dan tabel Sebelum → Sesudah

**Status terhadap DAT:** Extend. Diff baris OCR sudah ada; navigasi, klasifikasi, dan tabel field belum ada.
**Masalah:** Daftar baris ditambah/dihapus sulit ditelusuri pada dokumen panjang. Direktur perlu melompat ke perubahan penting dan memahami nilai lama ke nilai baru.
**Referensi:** Adobe Acrobat Compare Files; Spellbook version comparison dan tabel ekstraksi berdampingan.
**User story:** Sebagai Direktur, saya menekan Perubahan Berikutnya, memfilter hanya biaya dan legal, lalu melihat tabel Sebelum → Sesudah dengan selisih dan kutipan.
**Kebutuhan fungsional:**

- Setiap perubahan memiliki ID stabil dalam analisis, jenis biaya/promo/legal/timeline/teks/format/lampiran, halaman Original dan Revisi, kutipan lama, kutipan baru, dan kepercayaan.
- Tombol Sebelumnya/Berikutnya, pintasan keyboard, penghitung posisi, filter jenis, dan filter hanya perubahan material.
- Tabel Sebelum → Sesudah untuk field terstruktur: total biaya, rincian utama, tanggal/periode, mekanisme promo, pasal, KPI, dan lampiran. Selisih nominal dan persen dihitung deterministik, bukan oleh LLM.
- Klik perubahan menyinkronkan panel Original dan Revisi. Perubahan yang tidak dapat dipasangkan ditandai tidak pasti.
- Sekretaris dapat menandai perubahan sudah diperiksa; tanda ini adalah catatan tinjauan, bukan keputusan.

**Setting Administrator:** `compare.navigation.enabled` On; `compare.filters.enabled` On; `compare.fieldTable.enabled` On; jenis perubahan yang ditampilkan; ambang materialitas nominal/persen.
**UX:** Bilah perubahan ringkas di panel AI, chip filter, tabel yang dapat diurutkan, dan status sudah diperiksa.
**Data/API/migrasi:** Tabel perubahan terklasifikasi dan field comparison, tautan ke analisis dan hash kedua buku.
**Acceptance criteria:**

1. Filter biaya hanya menampilkan perubahan biaya dan penghitung posisi menyesuaikan.
2. Perubahan Berikutnya bergerak berurutan dan menyorot lokasi pada kedua panel.
3. Selisih tabel cocok dengan nilai kutipan; nilai yang tidak terbaca ditandai tidak pasti, bukan nol.
4. Mematikan tabel field tidak mematikan navigasi perubahan.
5. Revisi pertama tanpa pembanding menampilkan keadaan kosong yang benar.

**Prioritas:** P0. **Effort:** M. **Risiko/dependensi:** Kualitas OCR dan pemasangan baris antarversi; tampilkan kepercayaan dan jangan menyembunyikan ketidakpastian.

### DAT-V2-08 — Kartu ringkasan WhatsApp/email dan deep link

**Status terhadap DAT:** Extend. WhatsApp simulasi, opt-in, mode pengiriman, deduplikasi, dan retry sudah ada; kartu ringkasan, email, dan deep link proposal belum ada.
**Masalah:** Penerima memerlukan pemberitahuan cepat yang cukup informatif untuk membuka DAT, tanpa membocorkan hasil sebelum rilis/ACK dan tanpa menjadikan chat sebagai tempat keputusan.
**Referensi:** Microsoft Teams Approvals untuk kartu keputusan dan audit; Mekari Sign untuk alur dokumen dan WhatsApp.
**User story:** Sebagai PIC, saya menerima kartu ringkasan bahwa hasil proposal sudah dirilis, membuka deep link, login, dan melihat hasil resmi di DAT.
**Kebutuhan fungsional:**

- Kartu ringkasan untuk peristiwa yang diizinkan: proposal diterima Sekretaris, permintaan koreksi/lampiran, klarifikasi diteruskan, pengingat internal, hasil dirilis, dan kegagalan pengiriman yang memerlukan operator. Kartu hasil hanya setelah rilis dan, untuk terintegrasi, setelah ACK.
- Isi kartu minimal: nomor proposal, judul yang disetujui untuk ditampilkan, status umum, tenggat bila relevan, dan deep link terautentikasi. Isi dokumen, alasan lengkap, dan keputusan pending tidak dikirim.
- Deep link membuka proposal tertentu setelah login dan otorisasi ulang. Tautan kedaluwarsa atau pengguna tanpa akses menghasilkan penolakan tanpa membocorkan metadata.
- Balasan WhatsApp/email tidak mengubah status. Tombol pada kartu, bila provider mendukung, hanya membuka DAT; tidak ada Approve/Reject di chat.
- Template per peristiwa dan kanal diatur admin, dengan pratinjau, variabel yang diizinkan, jam tenang, opt-in/opt-out, deduplikasi DAT dan aplikasi sumber, retry, dan status provider.
- Email adalah kanal baru dengan provider, domain pengirim, autentikasi pengiriman, bounce, dan template yang disetujui.

**Setting Administrator:** `notify.card.enabled` Off untuk kirim nyata sampai gateway siap; `notify.whatsapp.enabled` mengikuti mode existing; `notify.email.enabled` Off; `notify.deepLink.enabled` Off sampai kartu aktif; template, jam tenang, penerima, dan mode DAT_ONLY/SOURCE_ONLY/BOTH/DISABLED.
**UX:** Pratinjau kartu di Settings, badge gateway, log pengiriman per penerima/kanal, dan peringatan bila template memuat variabel terlarang.
**Data/API/migrasi:** Perluas delivery jobs untuk email dan template version, deep link token atau route terautentikasi, status provider, deduplication ID.
**Acceptance criteria:**

1. Hasil terintegrasi tidak menghasilkan kartu penerima sebelum ACK yang cocok.
2. Deep link oleh pengguna tanpa akses tidak menampilkan judul, status, atau keputusan.
3. Balasan chat tidak mengubah proposal dan tidak dicatat sebagai keputusan.
4. Opt-out menghentikan kartu opsional tetapi tidak menghapus akses hasil di DAT.
5. Mematikan kartu menghentikan pengiriman baru dan menampilkan pekerjaan tertunda untuk rekonsiliasi.

**Prioritas:** P1. **Effort:** M untuk UI/template, L untuk gateway nyata. **Risiko/dependensi:** D7 kepemilikan notifikasi, provider WA/email, persetujuan penerima, dan deduplikasi dengan aplikasi sumber.

### DAT-V2-09 — Routing berbasis risiko dan nilai

**Status terhadap DAT:** Baru. Kategori proposal ada; nilai dan risiko terstruktur belum ada.
**Masalah:** Proposal bernilai besar atau berisiko legal tinggi memerlukan perhatian Sekretaris dan penanda yang konsisten, sedangkan proposal rutin tidak boleh diperlambat aturan yang sama.
**Referensi:** Ironclad routing bersyarat dan risk scoring; ApprovalMax approval berdasarkan nilai dan aturan keuangan.
**User story:** Sebagai Sekretaris, proposal di atas ambang nilai atau dengan pasal berisiko ditandai wajib catatan dan penanda legal sebelum diteruskan.
**Kebutuhan fungsional:**

- Metadata terstruktur: nilai total, mata uang, kategori, departemen, periode, dan sumber nilai (aplikasi sumber, formulir manual, atau ekstraksi AI yang dikonfirmasi Sekretaris). Nilai ekstraksi AI tidak menjadi fakta routing sebelum dikonfirmasi atau berasal dari sumber tepercaya.
- Aturan routing: ambang nilai, skor risiko playbook, pasal terlarang, lampiran kurang, dan kategori tertentu memicu wajib catatan Sekretaris, penanda legal, checklist tambahan, atau prioritas antrean.
- Routing tidak menambah approval bertingkat baru dan tidak mengubah kewenangan Direktur. Penanda legal adalah permintaan perhatian, bukan keputusan Legal, kecuali proses bisnis terpisah disetujui.
- Aturan dan ambang di-snapshot per revisi. Perubahan ambang tidak mengubah kewajiban proposal in-flight.
- Alasan pemicu routing ditampilkan dengan bukti: nilai, ambang, aturan playbook, halaman, dan kutipan.

**Setting Administrator:** `risk.routing.enabled` Off sampai metadata nilai tersedia; ambang per kategori/departemen; `risk.secretaryNoteRequiredAboveThreshold` On bila routing aktif; `risk.legalFlag.enabled` On; bobot skor risiko dari playbook.
**UX:** Badge risiko pada inbox, panel alasan routing, checklist tambahan, dan filter antrean risiko tinggi.
**Data/API/migrasi:** Field nilai dan mata uang pada intake manual dan kontrak aplikasi sumber, tabel evaluasi routing, snapshot aturan.
**Acceptance criteria:**

1. Proposal di atas ambang tidak dapat diteruskan sebelum catatan Sekretaris terisi bila aturan aktif.
2. Nilai yang hanya diekstrak AI dan belum dikonfirmasi ditandai belum terverifikasi.
3. Perubahan ambang tidak mengubah kewajiban revisi in-flight.
4. Mematikan routing tidak menghapus badge dan evaluasi historis.
5. Pengguna luar departemen tidak dapat melihat alasan routing proposal di luar cakupannya.

**Prioritas:** P1. **Effort:** M. **Risiko/dependensi:** Kontrak nilai dari aplikasi sumber D1 dan kepemilikan ambang oleh Finance/Legal.

### DAT-V2-10 — Template alasan reject, minta revisi, koreksi, dan lampiran

**Status terhadap DAT:** Baru/Extend. Alasan bebas dan kewajiban alasan rilis negatif sudah ada; template belum ada.
**Masalah:** Alasan yang ditulis berulang kali tidak konsisten dan memperlambat Sekretaris. Template yang kaku juga berbahaya bila menggantikan penilaian kasus.
**Referensi:** Praktik template respons pada workflow approval; kebutuhan DAT untuk alasan rilis negatif.
**User story:** Sebagai Sekretaris, saya memilih template alasan yang relevan, menyesuaikannya dengan kasus, dan merilis hasil negatif dengan alasan yang jelas.
**Kebutuhan fungsional:**

- Template berversi per jenis: alasan rilis Reject, alasan rilis Request Revision, permintaan koreksi berkas, permintaan lampiran tambahan, dan pertanyaan klarifikasi.
- Template dapat dibatasi per departemen/kategori dan memiliki variabel aman seperti nomor proposal, revisi, lampiran yang kurang, dan tenggat. Variabel keputusan pending tidak boleh bocor ke penerima sebelum rilis.
- Memilih template mengisi draf yang tetap dapat diedit. Teks final yang dirilis adalah teks yang dikonfirmasi manusia, bukan ID template saja.
- Template tidak dapat membuat alasan kosong menjadi sah. Validasi alasan non-kosong tetap berlaku.
- Riwayat menyimpan template dan versi yang dipakai serta teks final.

**Setting Administrator:** `templates.reasons.enabled` On; template aktif per jenis/departemen; `templates.requireEditAfterSelect` Off; panjang minimum alasan dapat diatur dalam batas guardrail.
**UX:** Pemilih template dengan pencarian, pratinjau, dan penanda variabel yang belum terisi.
**Data/API/migrasi:** Tabel template dan versi, tautan pemakaian pada peristiwa terkait.
**Acceptance criteria:**

1. Template yang dipilih dapat diedit sebelum rilis dan teks final tersimpan.
2. Template dengan variabel kosong tidak dapat dikirim sampai dilengkapi atau dihapus.
3. Menonaktifkan template tidak mengubah alasan historis.
4. Template hasil negatif tidak tersedia untuk dikirim sebelum keputusan dan syarat rilis terpenuhi.

**Prioritas:** P1. **Effort:** S–M. **Risiko/dependensi:** Bahasa template harus disetujui Sekretaris dan Legal agar tidak menjanjikan hal di luar kewenangan.

### DAT-V2-11 — Saved views, bulk action aman, dan shortcut keyboard Sekretaris

**Status terhadap DAT:** Extend. Pencarian, filter, sortir, dashboard, dan akses keyboard dasar sudah ada; saved views, bulk action, dan shortcut antrean belum ada.
**Masalah:** Sekretaris menangani antrean berulang dengan filter yang sama dan tindakan administratif satu per satu.
**Referensi:** Pipefy untuk antrean proses visual; Kissflow untuk routing dan visibilitas status.
**User story:** Sebagai Sekretaris, saya membuka view “Menunggu verifikasi departemen saya”, memilih beberapa proposal, dan menerapkan tindakan administratif yang diizinkan dengan hasil per item.
**Kebutuhan fungsional:**

- Saved views pribadi dan bersama per departemen: filter status, jalur, departemen, kategori, risiko, SLA, PIC, dan sortir. View bersama diatur admin atau Sekretaris lead; view pribadi tidak mengubah scope data.
- Bulk action hanya untuk tindakan non-keputusan yang diizinkan: tetapkan label antrean, minta pengingat internal, ekspor metadata terotorisasi, tandai sudah dilihat Sekretaris, dan reassignment bila fitur aktif. Bulk tidak tersedia untuk keputusan Direktur, rilis hasil negatif, pencabutan bukti, atau penghapusan.
- Setiap bulk action memvalidasi akses dan status per item di server, menghasilkan laporan berhasil/gagal per item, dan mencatat audit per proposal. Kegagalan sebagian tidak menggulung keberhasilan yang sah secara diam-diam.
- Shortcut keyboard untuk navigasi antrean, buka proposal, ganti panel, perubahan berikutnya/sebelumnya, dan simpan draf. Shortcut tidak memicu keputusan tanpa konfirmasi dan dapat dimatikan pengguna.
- Dashboard KPI/SLA existing dipertahankan. Indikator V2 seperti klarifikasi terbuka dan risiko tinggi hanya tampil bila fitur terkait aktif.

**Setting Administrator:** `secretary.savedViews.enabled` On; `secretary.bulkActions.enabled` Off pada awal pilot; daftar bulk action yang diizinkan; `secretary.shortcuts.enabled` On; batas item bulk.
**UX:** Menu view, chip filter aktif, bilah bulk dengan jumlah terpilih, dialog konfirmasi berisi daftar item, dan bantuan shortcut.
**Data/API/migrasi:** Tabel saved views, label antrean, audit bulk per item, preferensi shortcut.
**Acceptance criteria:**

1. Saved view tidak menampilkan proposal di luar scope pengguna walaupun filter diubah manual.
2. Bulk action pada item yang statusnya berubah menghasilkan laporan per item dan tidak memproses item yang tidak lagi memenuhi syarat.
3. Tidak ada bulk action untuk keputusan atau rilis hasil negatif.
4. Shortcut keputusan hanya membuka konfirmasi dan tidak commit keputusan.
5. Mematikan bulk action menyembunyikan bilah bulk tanpa menghapus saved views.

**Prioritas:** P1 untuk saved views/shortcut, P2 untuk bulk. **Effort:** M. **Risiko/dependensi:** Kesalahan massal; default bulk mati dan daftar tindakan sempit.

### DAT-V2-12 — Eskalasi SLA, pengingat tahap, dan delegasi/plt. Direktur

**Status terhadap DAT:** Extend/Baru. Pengingat rilis HYBRID dan SLA dashboard sudah ada; eskalasi tahap dan delegasi belum ada. PRD v7.3 menyatakan eskalasi tidak diwajibkan, sehingga fitur ini opsional dan default mati.
**Masalah:** Proposal dapat menunggu terlalu lama pada tahap Sekretaris atau Direktur, dan Direktur dapat berhalangan. Tanpa aturan, tindak lanjut bergantung pada ingatan manusia dan kewenangan pengganti tidak jelas.
**Referensi:** Kissflow escalations and notifications; Teams Approvals reassignment dan audit.
**User story:** Sebagai Sekretaris lead, saya menerima pengingat bila proposal melewati ambang tahap. Sebagai Administrator, saya mengaktifkan delegasi plt. berjangka dengan dasar penunjukan agar keputusan tetap sah dan teratribusi.
**Kebutuhan fungsional:**

- Pengingat tahap internal untuk menunggu verifikasi, menunggu penerusan, menunggu Direktur, klarifikasi terbuka, dan menunggu rilis. Pengingat berbeda dari tenggat rilis otomatis existing dan tidak mengubahnya.
- Eskalasi bertahap opsional: pengingat ke pemilik tahap, lalu Sekretaris lead, lalu kontak operasional yang disetujui. Eskalasi tidak memutuskan, tidak merilis, dan tidak mengirim hasil ke penerima.
- Kalender kerja, hari libur, jam tenang, dan pengecualian SLA mengikuti kebijakan yang disetujui D3. Hold hanya memengaruhi rilis otomatis sesuai baseline; pengaruh Hold terhadap pengingat tahap harus eksplisit di setting.
- Delegasi/plt. Direktur: penunjukan bernama, dasar dokumen, mulai/akhir, cakupan departemen/kategori/nilai bila dibatasi, MFA, dan pencabutan segera. Keputusan menampilkan aktor plt. dan dasar delegasi, bukan nama Presiden Direktur sebagai pengklik.
- Delegasi tidak berlaku retroaktif dan tidak dapat dibuat oleh penerima delegasi sendiri. Aktivasi memerlukan persetujuan sensitif.
- Bila delegasi berakhir saat proposal belum diputuskan, kewenangan kembali ke Direktur dan riwayat tetap utuh.

**Setting Administrator:** `sla.reminders.enabled` On internal; `sla.escalation.enabled` Off; ambang per tahap; penerima eskalasi; `director.delegation.enabled` Off; batas nilai/kategori delegasi; persetujuan dua orang untuk delegasi.
**UX:** Badge umur tahap, jadwal pengingat berikutnya, panel delegasi aktif dengan sisa masa berlaku, dan peringatan sebelum delegasi berakhir.
**Data/API/migrasi:** Tabel pengingat/eskalasi, delegasi, snapshot kalender, audit aktivasi/pencabutan, pemeriksaan kewenangan pada keputusan.
**Acceptance criteria:**

1. Eskalasi mati secara default dan tidak mengubah tenggat rilis HYBRID.
2. Pengingat tahap tidak mengirim keputusan pending ke PIC/Manajer.
3. Plt. di luar masa berlaku atau cakupan menerima penolakan server saat memutuskan.
4. Keputusan plt. menampilkan aktor sebenarnya dan dasar delegasi di riwayat dan bukti.
5. Pencabutan delegasi segera menghentikan keputusan baru oleh plt. tanpa membatalkan keputusan sah sebelumnya.

**Prioritas:** P1. **Effort:** M–L. **Risiko/dependensi:** D3 kalender/SLA dan D4 kewenangan keputusan; delegasi memerlukan keputusan Legal/manajemen.

### DAT-V2-13 — Audit viewed lengkap dan reassignment

**Status terhadap DAT:** Extend/Baru. Pembukaan pertama buku sudah dicatat; viewed lengkap dan reassignment belum ada.
**Masalah:** Sekretaris dan Auditor perlu tahu apakah proposal sudah dilihat pihak yang berwenang dan siapa yang bertanggung jawab setelah penugasan berubah.
**Referensi:** Microsoft Teams Approvals audit events dan reassignment.
**User story:** Sebagai Sekretaris lead, saya melihat Direktur sudah membuka revisi dan panel AI, lalu mengalihkan proposal ke Sekretaris lain dengan alasan bila beban kerja berubah.
**Kebutuhan fungsional:**

- Event viewed terpisah untuk membuka detail, membuka buku, membuka panel AI, mengunduh buku/final, dan melihat hasil setelah rilis. Event menyimpan aktor, role, revisi, hash bila relevan, waktu server, dan sumber akses.
- Ringkasan viewed hanya untuk role internal berwenang. PIC/Manajer tidak melihat aktivitas tinjauan internal sebelum rilis.
- Reassignment untuk Sekretaris penanggung jawab, PIC, atau Manajer sesuai aturan bisnis, dengan alasan wajib, pemberitahuan internal, dan pemeriksaan scope baru. Reassignment tidak mengubah keputusan, hash, atau riwayat.
- Perubahan penugasan yang membuat penerima hasil tidak valid tetap memblokir publikasi sampai diperbaiki, selaras perilaku existing.
- Retensi dan akses log viewed mengikuti kebijakan privasi karyawan dan audit.

**Setting Administrator:** `audit.viewed.enabled` On; jenis event yang dicatat; `assignment.reassignment.enabled` On; role yang boleh reassign; alasan wajib selalu On.
**UX:** Linimasa viewed yang ringkas, badge “Sudah dilihat Direktur”, dialog reassignment dengan dampak penerima hasil.
**Data/API/migrasi:** Tabel `view_events` atau perluasan audit, riwayat assignment, indeks per revisi dan aktor.
**Acceptance criteria:**

1. Membuka panel AI tercatat berbeda dari membuka buku.
2. PIC tidak dapat melihat viewed internal sebelum hasil dirilis.
3. Reassignment tanpa alasan ditolak.
4. Reassignment tidak mengubah outcome, hash, atau tenggat rilis.
5. Mematikan viewed lengkap tidak menghapus `book_access` first-open existing atau audit bisnis.

**Prioritas:** P1. **Effort:** M. **Risiko/dependensi:** Volume log dan privasi; gunakan agregasi tampilan dan retensi yang disetujui.

### DAT-V2-14 — Kunci versi, hash, dan perbandingan salinan bertanda tangan

**Status terhadap DAT:** Existing/Extend. Hash buku, hash final, QR, verifikasi byte persis, dan pencabutan sudah ada.
**Masalah:** Pengguna perlu membedakan buku yang ditinjau, salinan final bertanda tangan/berstempel, dan versi terkini bila ada koreksi atau pencabutan.
**Referensi:** Adobe Acrobat compare signed version; Docusign audit dan version control.
**User story:** Sebagai Auditor, saya membandingkan salinan final yang saya terima dengan buku yang diputuskan dan melihat apakah perbedaan hanya halaman bukti/stempel atau isi proposal berubah.
**Kebutuhan fungsional:**

- Tampilkan rantai artefak: original, buku terverifikasi, lapisan anotasi, artefak final, dan status pencabutan, masing-masing dengan hash dan waktu.
- Perbandingan salinan bertanda tangan vs buku terkini menampilkan halaman yang sama, halaman bukti/stempel, dan perbedaan isi. Hasil verifikasi byte persis existing tetap menjadi penentu integritas artefak final.
- QR tetap hanya token verifikasi terotorisasi; QR yang disalin tidak membuktikan isi PDF.
- Koreksi setelah keputusan tidak menimpa artefak final. Pencabutan membuat peristiwa kompensasi dan status verifikasi berubah tanpa menghapus bukti lama.

**Setting Administrator:** `evidence.compareSigned.enabled` On; role yang boleh membandingkan; `evidence.qrVerification.enabled` mengikuti kebijakan D4; retensi artefak.
**UX:** Panel rantai bukti, tombol bandingkan, hasil cocok/tidak cocok berbasis teks, dan peringatan pencabutan.
**Data/API/migrasi:** Metadata perbandingan, tautan artefak, audit verifikasi; tidak mengubah skema keputusan existing secara destruktif.
**Acceptance criteria:**

1. PDF final yang diubah satu byte gagal verifikasi persis.
2. Perbandingan menunjukkan halaman bukti sebagai perbedaan yang diharapkan dan perubahan isi sebagai perbedaan material.
3. Artefak yang dicabut menampilkan status dicabut dan riwayat keputusan tetap ada.
4. Pengguna tanpa akses tidak dapat memakai QR untuk memperoleh metadata proposal.

**Prioritas:** P1. **Effort:** M. **Risiko/dependensi:** D4 retensi, QR scope, dan kewenangan pencabutan.

### DAT-V2-15 — Tanda tangan stylus dan stempel APPROVED yang dapat diatur Administrator

**Status terhadap DAT:** Extend. Paraf anotasi dan stempel bukti internal sudah ada; pad tanda tangan keputusan dan konfigurasi stempel belum fleksibel.
**Masalah:** Direktur ingin menandatangani dengan stylus dan melihat stempel APPROVED yang konsisten, sedangkan Administrator perlu mengatur kewajiban, metode, teks, warna, dan posisi tanpa mengubah kode.
**Referensi:** Docusign dan Adobe Acrobat Sign untuk alur tanda tangan; Mekari Sign, Privy, dan PERURI untuk konteks Indonesia. Tanda tangan gambar tidak disamakan dengan PSrE.
**User story:** Sebagai Direktur, setelah memilih Setujui, saya menggambar tanda tangan, melihat pratinjau stempel pada salinan final, lalu mengonfirmasi keputusan. Sebagai Administrator, saya mengatur apakah tanda tangan wajib dan bagaimana stempel tampil.
**Kebutuhan fungsional:**

- Pad tanda tangan mendukung stylus, sentuhan, dan mouse; hapus, ulangi, dan pratinjau. Menggambar tanda tangan tidak menghasilkan keputusan sampai konfirmasi eksplisit selesai.
- Metode yang dapat diatur: gambar setiap persetujuan, tanda tangan tersimpan yang terverifikasi, konfirmasi PIN/MFA tambahan, atau kombinasi. Tanda tangan tersimpan default mati dan dapat dicabut.
- Stempel APPROVED dapat diatur teks, warna, posisi, ukuran, halaman, dan data yang ditampilkan: ID persetujuan, proposal, revisi, waktu server, metode, dan QR verifikasi. Pratinjau wajib sebelum pengaturan diterbitkan.
- Artefak final dihitung hash-nya setelah tanda tangan/stempel diterapkan. Kegagalan membuat artefak memblokir rilis dan dapat dicoba lagi terhadap keputusan yang sama, selaras perilaku stamp job existing.
- Anotasi privat tidak dibakar ke salinan final kecuali kebijakan D4 secara eksplisit mengizinkan lapisan tertentu. Tanda tangan keputusan dan paraf anotasi dibedakan di riwayat.
- Keputusan kertas tetap terpisah; pindaian tanda tangan kertas tidak diubah menjadi tanda tangan elektronik pribadi.

**Setting Administrator:** `signature.pad.enabled` On; `signature.requiredForApproval` diatur admin dengan rekomendasi On untuk elektronik; `signature.saved.enabled` Off; `signature.pinConfirmation.enabled` Off; `stamp.configurable.enabled` On; teks/warna/posisi/ukuran stempel; `stamp.requiredForRelease` On.
**UX:** Modal persetujuan berisi ringkasan AI singkat, nomor/revisi/hash, pad tanda tangan, pratinjau stempel, dan tombol konfirmasi yang jelas.
**Data/API/migrasi:** Metadata tanda tangan keputusan, referensi artefak final, versi konfigurasi stempel pada snapshot revisi, audit pemakaian tanda tangan tersimpan.
**Acceptance criteria:**

1. Menggambar lalu membatalkan modal tidak menghasilkan keputusan atau artefak final.
2. Persetujuan dengan tanda tangan wajib tidak dapat commit sebelum tanda tangan dan konfirmasi eksplisit lengkap.
3. Mengubah warna/posisi stempel hanya berlaku untuk artefak berikutnya sesuai snapshot, bukan artefak lama.
4. Hash final berubah bila isi artefak diubah dan verifikasi gagal.
5. Mematikan pad tanda tangan tidak mematikan konfirmasi keputusan elektronik yang sah menurut kebijakan.

**Prioritas:** P0 untuk pad dan stempel configurable, P1 untuk tanda tangan tersimpan. **Effort:** M. **Risiko/dependensi:** D4 kewenangan tanda tangan, retensi, dan pengungkapan anotasi; uji iPad/Pencil fisik wajib.

### DAT-V2-16 — Opsi tanda tangan tersertifikasi PSrE, e-Meterai, dan e-Stamp

**Status terhadap DAT:** Baru, fase lanjut. PRD v7.3 menempatkan certified signing sebagai later scope FR-15.
**Masalah:** Bila dokumen memerlukan kekuatan hukum tanda tangan elektronik tersertifikasi Indonesia, tanda tangan gambar dan stempel sistem tidak cukup.
**Referensi:** Mekari Sign, Privy, PERURI Sign/Sign It sebagai kategori provider PSrE dan layanan e-Meterai/e-Stamp. Pemilihan provider adalah keputusan pengadaan dan Legal, bukan keputusan PRD ini.
**User story:** Sebagai Direktur, saya menandatangani persetujuan melalui provider PSrE yang disetujui; DAT menyimpan bukti sertifikat, waktu, hash, dan status verifikasi tanpa mengklaim lebih dari yang dibuktikan provider.
**Kebutuhan fungsional:**

- Integrasi provider melalui API dengan kredensial di vault, lingkungan sandbox, idempotency, webhook/callback bertanda tangan, retry, dan rekonsiliasi.
- Alur persetujuan menampilkan kapan tanda tangan PSrE wajib, opsional, atau tidak dipakai berdasarkan kategori/nilai/keputusan Legal.
- DAT menyimpan ID transaksi provider, hash dokumen sebelum/sesudah, identitas penandatangan terverifikasi, waktu, status sertifikat, dan bukti verifikasi. Dokumen tidak dikirim ke provider sebelum klasifikasi dan persetujuan pengiriman jelas.
- e-Meterai/e-Stamp hanya bila jenis dokumen dan aturan Legal memerlukannya; kegagalan provider tidak menghasilkan keputusan ganda dan rilis mengikuti kebijakan artefak final.
- Bila provider tidak tersedia, jalur yang diizinkan adalah menunda artefak final atau memakai metode lain yang sah menurut kebijakan; sistem tidak diam-diam menurunkan klaim menjadi tersertifikasi.

**Setting Administrator:** `signature.psre.enabled` Off; provider aktif; kategori/nilai yang wajib PSrE; `stamp.emeterai.enabled` Off; mode kegagalan provider; persetujuan dua orang untuk mengaktifkan.
**UX:** Badge metode tanda tangan, status transaksi provider, tautan verifikasi terotorisasi, dan bahasa yang membedakan tanda tangan gambar, stempel sistem, dan PSrE.
**Data/API/migrasi:** Tabel transaksi provider, bukti sertifikat, webhook, rekonsiliasi, referensi vault.
**Acceptance criteria:**

1. Sandbox provider membuktikan tanda tangan, callback duplikat, kegagalan, dan rekonsiliasi tanpa keputusan ganda.
2. Dokumen yang diubah setelah PSrE gagal verifikasi.
3. Mengaktifkan PSrE tanpa provider terhubung ditolak atau hanya masuk mode pratinjau.
4. UI tidak menyebut tanda tangan gambar sebagai tersertifikasi.
5. Mematikan PSrE tidak mengubah status artefak tersertifikasi historis.

**Prioritas:** P2/fase lanjut. **Effort:** L. **Risiko/dependensi:** Legal, D4, pengadaan provider, biaya per transaksi, dan klasifikasi pengiriman dokumen.

### DAT-V2-17 — Anotasi stylus lanjutan sebagai lapisan terpisah

**Status terhadap DAT:** Extend. Pena, paraf, stabilo, coret, warna, catatan, versi lapisan, dan undo sudah ada.
**Masalah:** Sekretaris dan Direktur memerlukan alat anotasi yang setara kebiasaan menandai kertas, tanpa mengubah isi PDF/JPG.
**Referensi:** Adobe Acrobat markup dan sticky notes; kebutuhan DAT untuk lapisan berversi dan audit.
**User story:** Sebagai Sekretaris, saya menandai pasal dengan stabilo, menambahkan sticky note pada koordinat, menghapus satu goresan, dan meneruskan lapisan saya ke Direktur.
**Kebutuhan fungsional:**

- Alat: pena, paraf, stabilo, coret, penghapus per goresan, sticky note berpin, pilihan warna, ketebalan, undo, dan redo.
- Setiap tanda memiliki penulis, role, halaman, koordinat, warna, ketebalan, waktu, dan versi lapisan. Label penulis tampil saat tanda dipilih.
- Isi dokumen terkunci. Anotasi disimpan sebagai lapisan terpisah dan tidak mengubah hash buku yang ditinjau.
- Berbagi lapisan mengikuti aturan existing dan D4: lapisan Sekretaris yang meneruskan dibagikan ke Direktur; draf Sekretaris lain tetap privat; anotasi Direktur tidak dibagikan ke PIC/Manajer sebelum rilis dan hanya bila kebijakan mengizinkan.
- Autosave menampilkan status tersimpan/belum tersimpan dan konflik versi. Batas jumlah tanda dan ukuran lapisan diatur admin dalam batas aman.
- Anotasi dapat difilter per penulis, jenis, dan halaman; sticky note dapat dicari oleh role berwenang.

**Setting Administrator:** `annotation.advanced.enabled` On; izin anotasi per role; alat yang diizinkan; warna dan ketebalan bawaan; batas tanda; `annotation.shareDirectorLayerAfterRelease` Off sampai D4 memutuskan.
**UX:** Toolbar ringkas, indikator alat aktif, panel daftar anotasi, dan peringatan “Anotasi tidak memberikan persetujuan”.
**Data/API/migrasi:** Perluas skema mark untuk sticky pin, ketebalan, dan riwayat redo; tetap kompatibel dengan lapisan existing.
**Acceptance criteria:**

1. Sticky note tetap pada halaman dan koordinat yang benar setelah muat ulang.
2. Undo dan redo hanya memengaruhi draf penulis dan tidak menghapus riwayat versi tersimpan.
3. Anotasi tidak mengubah hash buku dan tidak menghasilkan keputusan.
4. Draf Sekretaris lain tidak tampil kepada Direktur sebelum aturan berbagi terpenuhi.
5. Mematikan alat lanjutan menyisakan alat dasar existing dan anotasi lama tetap terbaca.

**Prioritas:** P1. **Effort:** M. **Risiko/dependensi:** Uji stylus fisik, konflik autosave, dan D4 pengungkapan anotasi.

### DAT-V2-18 — Repository proposal serupa dan kolom AI historis

**Status terhadap DAT:** Baru, fase lanjut.
**Masalah:** Sekretaris dan Direktur dapat terbantu melihat proposal serupa sebelumnya, nilai historis, dan hasil akhirnya, tetapi pencarian lintas proposal berisiko membocorkan data antar-departemen.
**Referensi:** Spellbook repository AI columns; Luminance portfolio analysis; Mayan EDMS untuk arsip dan metadata on-premise.
**User story:** Sebagai Sekretaris, saya melihat proposal serupa dari departemen yang sama yang sudah selesai, membandingkan total biaya dan hasil akhirnya, tanpa melihat proposal departemen lain.
**Kebutuhan fungsional:**

- Indeks teks dan metadata hanya untuk proposal yang pengguna berwenang lihat. Hasil belum dirilis tidak masuk repository untuk penerima yang belum berhak.
- Kemiripan berdasarkan kategori, departemen, pemasok/pihak bila tersedia, kata kunci, nilai, dan pasal. Alasan kemiripan ditampilkan.
- Kolom AI historis: total biaya, mekanisme promo, pasal penting, skor risiko, outcome, dan waktu siklus, masing-masing dengan rujukan ke proposal sumber.
- Repository tidak dipakai AI untuk mengarang preseden. Perbandingan historis diberi label data historis dan tanggal.
- Retensi, penghapusan, dan klasifikasi mengikuti kebijakan arsip. Indeks dapat dibangun ulang dan dimatikan tanpa menghapus dokumen sumber.

**Setting Administrator:** `repository.similar.enabled` Off; cakupan departemen; kolom yang ditampilkan; retensi indeks; `repository.crossDepartment.enabled` Off dan memerlukan keputusan keamanan khusus.
**UX:** Panel proposal serupa di Sekretaris, tabel perbandingan historis, dan peringatan cakupan data.
**Data/API/migrasi:** Indeks pencarian/embedding lokal, metadata kolom AI, audit query, pekerjaan pembangunan indeks.
**Acceptance criteria:**

1. Pengguna tidak menemukan proposal di luar scope melalui judul, isi, atau kolom AI.
2. Proposal yang keputusannya belum dirilis tidak tampil sebagai preseden bagi penerima yang belum berhak.
3. Setiap kolom historis dapat ditelusuri ke proposal dan halaman sumber.
4. Mematikan repository menghentikan pencarian baru tanpa menghapus arsip proposal.
5. Indeks yang dibangun ulang menghasilkan hasil yang konsisten untuk data yang sama.

**Prioritas:** P2/fase lanjut. **Effort:** L. **Risiko/dependensi:** Privasi, retensi, kualitas metadata, dan kapasitas AI lokal.

### DAT-V2-19 — Status integrasi, provider AI/WA/API, dan mode simulasi yang jujur

**Status terhadap DAT:** Extend. Mode simulasi, kebijakan notifikasi, dan dokumen produksi sudah ada; Settings Center dan badge kesehatan belum ada.
**Masalah:** Administrator dan pengguna harus tahu apakah API aplikasi sumber, WA gateway, email, AI lokal, dan PSrE benar-benar terhubung, masih simulasi, atau terganggu. Kegagalan integrasi tidak boleh disamarkan sebagai keberhasilan.
**Referensi:** Praktik integration health pada workflow platform; DAT `docs/PRODUCTION.md` yang memblokir lalu lintas live sebelum D1–D9.
**User story:** Sebagai Administrator, saya melihat badge API sumber “Belum terhubung”, WA “Simulasi”, AI lokal “Terhubung”, dan alasan fitur tertentu hanya dapat dipratinjau.
**Kebutuhan fungsional:**

- Kartu status per integrasi: API aplikasi sumber, WA gateway, email, AI lokal/OCR, PSrE, scanner, dan penyimpanan/backup bila relevan.
- Status: Belum terhubung, Simulasi, Terhubung, Gangguan, Dimatikan, Kill switch. Status diturunkan dari pemeriksaan kesehatan dan konfigurasi, bukan label manual semata.
- Konfigurasi provider AI: model, endpoint lokal, timeout, urutan fallback yang diizinkan, klasifikasi data, dan status commissioning. Kunci berada di vault; UI hanya menampilkan referensi dan rotasi terakhir.
- Mode simulasi diberi label jelas pada UI dan data. Data sintetis tidak dapat dicampur menjadi bukti produksi.
- Kegagalan AI menghasilkan AI UNAVAILABLE. Kegagalan WA/email menghasilkan antrean retry/rekonsiliasi. Kegagalan API sumber tidak membuka hasil sebelum ACK.

**Setting Administrator:** `integration.statusBadges.enabled` On; provider dan endpoint non-rahasia; timeout; fallback yang diizinkan; kill switch per integrasi; jadwal pemeriksaan kesehatan.
**UX:** Badge status di Settings dan banner kontekstual pada fitur terdampak, tanpa menampilkan rahasia atau alamat internal sensitif kepada role bisnis.
**Data/API/migrasi:** Tabel status integrasi dan pemeriksaan kesehatan, referensi vault, audit perubahan provider.
**Acceptance criteria:**

1. Fitur kirim nyata tidak dapat diaktifkan penuh saat gateway berstatus Belum terhubung atau Simulasi.
2. AI lokal terganggu menampilkan AI UNAVAILABLE dan jalur manual tetap tersedia untuk buku lengkap.
3. UI tidak menampilkan API key, token, atau kata sandi.
4. Kill switch WA menghentikan pengiriman baru dan mempertahankan antrean untuk rekonsiliasi.
5. Status simulasi terlihat pada data dan layar terkait.

**Prioritas:** P0. **Effort:** M. **Risiko/dependensi:** D1, D6, D7, dan keputusan provider; pemeriksaan kesehatan tidak boleh membocorkan topologi internal.

---

## 7. Fitur yang sengaja tidak diadopsi

| Tidak diadopsi | Alasan | Pengganti di DAT |
|---|---|---|
| Auto-approve oleh AI | DAT adalah gerbang keputusan manusia Presiden Direktur; AI hanya merekomendasikan | Rekomendasi dan skor berujukan, konfirmasi Direktur eksplisit |
| Edit/redline isi dokumen | Isi proposal adalah bukti yang ditinjau; perubahan harus melalui koreksi/revisi berversi | Anotasi lapisan terpisah dan jalur koreksi/revisi existing |
| AI cloud untuk isi proposal | Dokumen dapat rahasia dan AI lokal akan diadakan khusus | OCR/LLM lokal, AI UNAVAILABLE bila gagal, provider eksternal hanya untuk data yang klasifikasinya mengizinkan |
| Low-code workflow builder penuh | State machine keputusan/rilis memiliki invariant keselamatan yang tidak boleh dirancang bebas | Settings Center dengan fitur dan parameter terdaftar |
| Approval bertingkat ulang di DAT | Approval hulu sudah selesai di aplikasi sumber sampai Direktur Departemen | Tampilkan rantai approval sebelumnya dan fokus pada gerbang terakhir |
| Keputusan melalui balasan WA/email | Chat bukan bukti keputusan dan rawan salah identitas/konteks | Kartu ringkasan dan deep link; keputusan hanya di DAT atau pencatatan kertas berwenang |
| Bulk approve/release | Kecepatan tidak sebanding dengan risiko keputusan massal | Bulk hanya tindakan Sekretaris non-keputusan |
| Skor AI sebagai probabilitas persetujuan | Skor playbook bukan prediksi sah dan dapat menyesatkan | Skor kelengkapan/risiko yang dapat dijelaskan per faktor |

---

## 8. Fase rilis dan ketergantungan

### 8.1 V2.0 — UI, Settings Center, dan simulasi yang jujur

Tujuan: memvalidasi pengalaman Sekretaris, Direktur, dan Administrator dengan data sintetis sebelum backend AI dan integrasi nyata dibangun.

Cakupan:

- DAT-V2-01 Settings Center dengan registry dan toggle yang benar-benar memengaruhi UI simulasi.
- DAT-V2-02 workspace tiga panel, preset fokus, divider, tab HP, sticky decision bar.
- DAT-V2-04 panel AI terstruktur dengan data simulasi berlabel jelas, memakai kutipan OCR existing bila tersedia.
- DAT-V2-05 editor playbook mock dan pratinjau penyimpangan.
- DAT-V2-06 tanya AI berujukan di atas fondasi existing.
- DAT-V2-07 navigasi/filter perubahan dan tabel Sebelum → Sesudah.
- DAT-V2-10 template alasan, DAT-V2-11 saved views dan shortcut, DAT-V2-15 pad tanda tangan dan pratinjau stempel, DAT-V2-17 anotasi lanjutan.
- DAT-V2-19 badge integrasi Belum terhubung/Simulasi.

Kriteria keluar V2.0:

- Sekretaris dan delegasi Direktur menyelesaikan skenario UAT sintetis tanpa bantuan pengembang.
- Menghidupkan/mematikan fitur dari Settings Center terbukti mengubah UI dan perilaku simulasi sesuai matriks.
- Tidak ada layar yang mengklaim AI, WA, API, atau tanda tangan tersertifikasi sudah nyata.
- Uji perangkat fisik iPad/stylus dan HP untuk workspace, anotasi, dan pad tanda tangan.

### 8.2 V2.1 — Backend, snapshot setting, dan integrasi bertahap

Tujuan: menjadikan setting dan fitur V2 persisten, beraudit, dan terhubung hanya pada integrasi yang keputusannya selesai.

Cakupan:

- Registry setting persisten, peran Administrator, audit, rollback, ekspor/impor, snapshot per revisi, dan migrasi kebijakan existing.
- AI lokal hasil commissioning D6 dengan benchmark dokumen berlabel, playbook terbit, panel terstruktur, dan tanya AI berujukan.
- Klarifikasi, routing risiko setelah metadata nilai tersedia, kartu notifikasi setelah D7 dan gateway siap, pengingat/eskalasi sesuai D3, delegasi sesuai D4, audit viewed dan reassignment.
- Perbandingan salinan bertanda tangan dan konfigurasi stempel persisten.

Ketergantungan:

| Ketergantungan | Diperlukan untuk | Keputusan terkait |
|---|---|---|
| API aplikasi sumber dan sandbox | Metadata nilai, rantai approval, callback, ACK, deep link sumber | D1 |
| Bukti manual dan batas berkas | Intake manual live, lampiran klarifikasi | D2 |
| Kalender kerja dan SLA | Pengingat, eskalasi, tenggat | D3 |
| Kewenangan kertas, delegasi, stempel, QR, retensi | Tanda tangan, delegasi, bukti final | D4 |
| Identitas perusahaan dan MFA | Administrator, delegasi, akses Settings | D5 |
| AI lokal dan klasifikasi data | Panel AI, playbook, tanya AI, repository | D6 |
| WA/email gateway dan kepemilikan notifikasi | Kartu ringkasan dan deep link | D7 |
| Infrastruktur, GPU, backup, RPO/RTO | AI lokal, repository, pemulihan | D8 |
| Pemilik, pengguna pilot, jadwal, penerimaan | Semua fase | D9 |

### 8.3 Fase lanjut

- DAT-V2-16 PSrE, e-Meterai, dan e-Stamp setelah Legal dan pengadaan provider.
- DAT-V2-18 repository proposal serupa dan kolom AI historis setelah indeks terotorisasi dan retensi disetujui.
- Bulk action yang lebih luas hanya setelah pilot membuktikan tindakan non-keputusan aman.
- Dashboard builder tetap di luar cakupan sampai kebutuhan dan acceptance terpisah disetujui, selaras FR-19 PRD v7.3.

### 8.4 Urutan prioritas ringkas

| Prioritas | Fitur |
|---|---|
| P0 | DAT-V2-01 Settings Center; DAT-V2-02 Workspace tiga panel; DAT-V2-04 Panel AI terstruktur; DAT-V2-05 Playbook; DAT-V2-06 Tanya AI berujukan; DAT-V2-07 Navigasi perubahan; DAT-V2-15 Tanda tangan/stempel configurable; DAT-V2-19 Status integrasi |
| P1 | DAT-V2-03 Klarifikasi; DAT-V2-08 Kartu WA/email; DAT-V2-09 Routing risiko; DAT-V2-10 Template alasan; DAT-V2-11 Saved views/shortcut; DAT-V2-12 Eskalasi/delegasi; DAT-V2-13 Viewed/reassignment; DAT-V2-14 Compare final; DAT-V2-17 Anotasi lanjutan |
| P2 | DAT-V2-16 PSrE/e-Meterai; DAT-V2-18 Repository serupa; bulk action lanjutan |

---

## 9. Keamanan dan privasi

### 9.1 Akses dan identitas

- Administrator, delegasi Direktur, dan pengubah setting sensitif wajib MFA. Sesi dicabut saat peran, departemen, atau delegasi berubah.
- Otorisasi diperiksa di server untuk UI, API, unduhan, ekspor, SSE, pencarian, repository, deep link, dan retrieval AI. Menyembunyikan panel bukan kontrol akses.
- Admin tidak memperoleh akses isi proposal hanya karena dapat mengubah setting. Akses isi memerlukan grant bisnis terpisah dan diaudit.
- Deep link tidak membawa keputusan atau token yang dapat dipakai ulang untuk melihat hasil. Pengguna selalu login dan diotorisasi ulang.

### 9.2 Dokumen, anotasi, dan bukti

- Original, buku, lapisan anotasi, artefak final, dan hash dipertahankan terpisah. Anotasi privat tidak dibakar ke salinan final kecuali kebijakan D4 mengizinkan.
- Berkas karantina tidak dapat dirender, dianalisis AI, diunduh, atau diteruskan.
- Ekspor konfigurasi, saved views bersama, template, dan playbook tidak boleh mengandung isi proposal atau rahasia.
- Pencabutan bukti dan koreksi adalah peristiwa kompensasi; riwayat lama tidak dihapus.

### 9.3 Notifikasi dan integrasi

- Kartu WA/email hanya memuat metadata minimal dan tautan terautentikasi. Hasil terintegrasi menunggu ACK; hasil negatif menunggu rilis beralasan.
- Provider eksternal menerima data minimum yang diperlukan. Kegagalan provider tidak mengubah keputusan atau publikasi internal yang sah.
- Webhook dan callback diverifikasi tanda tangan, waktu, idempotency, dan cakupan. Replay tidak menghasilkan keputusan, rilis, atau notifikasi ganda yang tidak terkendali.

### 9.4 Privasi karyawan

- Event viewed dan riwayat tanya AI adalah data aktivitas kerja. Aksesnya dibatasi, retensinya ditetapkan, dan pengguna diberi tahu tujuan pencatatannya.
- Log tidak menyimpan kata sandi, token, kunci, atau isi dokumen yang tidak diperlukan untuk audit.

---

## 10. Tata kelola AI

1. **Commissioning sebelum produksi.** AI lokal diuji pada dokumen berlabel yang mewakili PDF digital, scan, JPG, dokumen Bahasa Indonesia, dan kasus dwibahasa/kompleks. Target akurasi field dan ambang penerimaan mengikuti D6 dan PRD v7.3 §6.3.
2. **Bukti wajib.** Highlight, skor, rekomendasi, dan jawaban faktual harus menunjuk halaman dan kutipan yang tervalidasi. Klaim tanpa bukti ditahan.
3. **Playbook berversi.** Aturan biaya, promo, pasal, dan risiko dimiliki fungsi bisnis terkait, diterbitkan sebagai versi, dan disimpan bersama analisis.
4. **Manusia mengoreksi.** Sekretaris dapat mengedit atau menghapus saran highlight; saran asli dan koreksi manusia diaudit. Koreksi tidak otomatis melatih model.
5. **Tidak ada training diam-diam.** Dokumen perusahaan tidak dipakai untuk melatih model bersama tanpa izin tertulis pemilik data dan kebijakan retensi.
6. **Fallback aman.** AI gagal berarti AI UNAVAILABLE dan tinjauan manual untuk buku lengkap. Tidak ada fallback cloud diam-diam untuk dokumen rahasia.
7. **Pemantauan kualitas.** Ukur ketepatan angka, pasal, kutipan, halaman, positif palsu, abstain yang benar, latensi, dan waktu telaah manusia. Pisahkan hasil OCR, ekstraksi, dan sintesis LLM.
8. **Perubahan model terkendali.** Model, prompt, playbook, dan ambang kepercayaan adalah versi konfigurasi. Perubahan diuji pada set benchmark sebelum diterbitkan dan dapat di-rollback.

---

## 11. Metrik keberhasilan

Metrik diukur per periode WIB dengan definisi yang konsisten dengan dashboard existing. Target angka final ditetapkan pemilik produk setelah baseline pilot; PRD ini menetapkan metrik dan arah perbaikan.

| Area | Metrik | Arah yang diharapkan |
|---|---|---|
| Kecepatan Direktur | Median waktu dari penerusan ke keputusan; waktu dari membuka workspace ke keputusan; persentase keputusan yang memakai panel AI | Turun tanpa kenaikan koreksi/pencabutan |
| Kecepatan Sekretaris | Median waktu terima ke verifikasi dan verifikasi ke penerusan; jumlah proposal per Sekretaris; pemakaian saved views/template | Turun dan lebih konsisten antar-Sekretaris |
| Kualitas AI | Ketepatan total biaya, pasal, halaman, dan kutipan; positif palsu; abstain benar; koreksi highlight oleh Sekretaris | Naik untuk ketepatan, turun untuk positif palsu |
| Kualitas proses | Persentase hasil negatif dirilis dengan alasan jelas; klarifikasi yang menghindari revisi; revisi berulang karena lampiran kurang | Alasan lengkap 100%; revisi tidak perlu turun |
| SLA dan tindak lanjut | Kepatuhan SLA tahap, umur klarifikasi terbuka, pengingat yang ditindaklanjuti, ACK backlog | Kepatuhan naik, backlog turun |
| Keamanan | Akses antar-departemen ditolak, kebocoran hasil sebelum rilis/ACK, keputusan ganda, rilis ganda | Nol kebocoran dan nol duplikasi |
| Setting | Jumlah perubahan setting, rollback, fitur dimatikan karena dependensi, insiden akibat setting | Terkontrol dan selalu beraudit |
| Adopsi | Pengguna aktif Sekretaris/Direktur, preset workspace yang dipakai, fitur yang dimatikan admin dan alasannya | Adopsi naik; fitur yang selalu mati dievaluasi |

Metrik tidak boleh mendorong perilaku salah. Misalnya, kecepatan Direktur tidak boleh diukur tanpa kualitas keputusan, dan skor AI tidak boleh menjadi target yang membuat Sekretaris menyembunyikan risiko.

---

## 12. Keputusan terbuka

Keputusan D1–D9 pada PRD v7.3 §6.4 tetap berlaku dan tidak diganti nomornya. Keputusan baru V2 diberi ID V2-D agar tidak bertabrakan.

| ID | Pemilik keputusan | Keputusan yang diperlukan | Diperlukan sebelum |
|---|---|---|---|
| V2-D1 | Pemilik produk dan Sekretaris lead | Preset workspace bawaan per role, lebar minimum panel, dan apakah layout pengguna boleh dikunci admin | V2.0 UAT |
| V2-D2 | Direktur delegate dan Sekretaris lead | Apakah klarifikasi Direktur diaktifkan dan siapa yang boleh menjawab/meneruskan | DAT-V2-03 |
| V2-D3 | Finance, Legal, pemilik produk | Isi playbook awal: plafon, aturan promo, pasal standar/terlarang, lampiran wajib, ambang risiko | DAT-V2-05 dan AI produksi |
| V2-D4 | Pemilik data dan keamanan | Klasifikasi dokumen, retensi riwayat tanya AI, dan sumber data yang boleh ditanya AI | DAT-V2-06 |
| V2-D5 | Operasi dan pemilik sumber | Isi kartu WA/email, deep link, jam tenang, template, dan deduplikasi dengan aplikasi sumber | DAT-V2-08, terkait D7 |
| V2-D6 | Finance dan Legal | Metadata nilai, ambang routing, kewajiban catatan, dan arti penanda legal | DAT-V2-09, terkait D1 |
| V2-D7 | Sekretaris lead dan Legal | Bahasa template alasan dan batas panjang minimum alasan | DAT-V2-10 |
| V2-D8 | Pemilik produk dan Sekretaris lead | Daftar bulk action non-keputusan yang diizinkan dan batas item | DAT-V2-11 |
| V2-D9 | Sponsor, Sekretaris lead, Direktur delegate | Apakah eskalasi SLA diaktifkan, ambang per tahap, dan penerima eskalasi | DAT-V2-12, terkait D3 |
| V2-D10 | Sponsor, Legal, Direktur delegate | Dasar hukum/organisasi delegasi plt., cakupan, masa berlaku, dan batas nilai/kategori | DAT-V2-12, terkait D4 |
| V2-D11 | Keamanan, Audit, HR/privasi | Jenis event viewed, akses log, dan retensi | DAT-V2-13 |
| V2-D12 | Direktur delegate dan Legal | Kewajiban tanda tangan gambar, tanda tangan tersimpan, PIN, teks/warna/posisi stempel | DAT-V2-15, terkait D4 |
| V2-D13 | Legal, Finance, pengadaan | Perlu/tidak PSrE dan e-Meterai/e-Stamp, provider, kategori dokumen, biaya | DAT-V2-16 |
| V2-D14 | Pemilik data, Audit, keamanan | Cakupan repository, retensi indeks, dan larangan lintas departemen | DAT-V2-18 |
| V2-D15 | Sponsor dan pemilik produk | Siapa Administrator, siapa menyetujui setting sensitif, dan jumlah admin minimum | DAT-V2-01 |
| V2-D16 | Pemilik produk dan QA | Baseline metrik, target pilot, perangkat uji, dan kriteria keluar V2.0/V2.1 | UAT dan pilot |

---

## 13. Lampiran A — Benchmark referensi singkat

Benchmark ini adalah referensi pola, bukan rekomendasi membeli produk. Penilaian bersifat kualitatif terhadap kebutuhan DAT: gerbang terakhir Sekretaris → Direktur, AI lokal, dokumen terkunci, dan bukti audit.

| Referensi | Pola yang relevan | Yang diadopsi ke DAT | Yang tidak diambil |
|---|---|---|---|
| Docusign IAM / Agreement Desk | Intake terpusat, AI-Assisted Review terhadap playbook, highlight penyimpangan, approval dan audit | Playbook perusahaan, panel AI, tanya AI berujukan, status integrasi | AI cloud untuk dokumen rahasia dan alur kontrak penuh |
| Ironclad CLM | Workflow routing bersyarat, ekstraksi pasal, risk routing | Routing risiko/nilai dan penanda legal | CLM enterprise penuh dan approval bertingkat ulang |
| Kissflow | Routing berdasarkan nilai/departemen, SLA, eskalasi, visibilitas status | Pengingat/eskalasi opsional, saved views, setting proses | Low-code builder bebas |
| Pipefy | Antrean proses visual, intake, API | Saved views dan antrean Sekretaris | Mengganti state machine DAT dengan pipe generik |
| Microsoft Teams Approvals / Power Automate | Kartu approve/reject, audit viewed/approved/rejected/reassigned | Kartu ringkasan, deep link, audit viewed, reassignment | Keputusan final di chat |
| ApprovalMax | Approval keuangan bertingkat berdasarkan nilai dan aturan | Ambang nilai dan kewajiban catatan | Approval keuangan berjenjang ulang di DAT |
| Luminance | Ekstraksi pasal, penandaan risiko, perbandingan versi | Highlight legal/pasal dan penyimpangan playbook | Portfolio contract cloud sebagai sistem utama |
| Kira by Litera | Ekstraksi terhubung ke teks sumber | Kutipan dan koordinat wajib untuk setiap highlight | Klaim AI tanpa bukti |
| Spellbook | Perbandingan versi dan tabel ekstraksi berdampingan | Tabel Sebelum → Sesudah dan kolom historis fase lanjut | Redline isi dokumen oleh AI |
| Adobe Acrobat Pro Compare Files | Side-by-side, highlight perbedaan, filter, navigasi perubahan | Workspace Original/Revisi, next/previous, filter jenis perubahan | Mengedit PDF proposal |
| Mekari Sign | Alur persetujuan, tanda tangan WhatsApp, API | Opsi PSrE dan kartu WA sebagai referensi kategori | Keputusan melalui chat |
| Privy | Tanda tangan tersertifikasi dan identitas digital | Opsi PSrE fase lanjut | Mengklaim tanda tangan gambar sebagai tersertifikasi |
| PERURI Sign / Sign It | PSrE, e-Meterai, e-Stamp, integrasi API/on-premise sebagai kategori | Opsi stempel resmi dan e-Meterai bila Legal memerlukan | Mengaktifkan tanpa keputusan Legal/provider |
| Mayan EDMS | Arsip on-premise, OCR, versi, workflow, audit, API | Arsitektur repository dan retensi fase lanjut | UI generik dan workflow bebas |
| Alfresco Community | Konten on-premise dan proses compliance | Referensi arsip dan kontrol akses | Platform konten penuh menggantikan DAT |

Pembeda DAT yang dipertahankan: Sekretaris sebagai gerbang penyaring terakhir, satu Presiden Direktur, AI lokal, workspace Original | Revisi | Panel AI, anotasi lapisan terpisah, keputusan dan rilis terpisah, serta setting Administrator dengan guardrail.

---

## 14. Lampiran B — Ketertelusuran ke PRD v7.3 dan D1–D9

| PRD v7.3 / keputusan | Hubungan dengan PRD V2 |
|---|---|
| §2.1 Intake dan identitas revisi | DAT-V2-09 menambah metadata nilai; DAT-V2-18 tidak mengubah identitas revisi |
| §2.2 Secretary review | DAT-V2-02, 04, 05, 07, 10, 11, 17 mempercepat dan menstrukturkan tinjauan |
| §2.3 Director decision and annotations | DAT-V2-02, 03, 15, 17; invariant satu keputusan dan anotasi bukan keputusan dipertahankan |
| §2.4 Release and communication | DAT-V2-08 dan 12 tidak mengubah pemisahan keputusan/rilis, Hold, atau ACK |
| §2.5 Evidence-first AI | DAT-V2-04, 05, 06, 18 wajib berujukan dan lokal untuk dokumen rahasia |
| §2.6 Authentication and access | DAT-V2-01, 12, 13 menambah admin/delegasi/viewed tanpa melonggarkan scope |
| §2.7 Interface and operations | DAT-V2-02 dan 11 memperluas workspace dan produktivitas; tema existing dipertahankan |
| §2.8 Manual proposals | Template, routing, dan klarifikasi berlaku sama untuk jalur manual dan terintegrasi |
| §2.9 Evidence and visibility | DAT-V2-14 dan 15 memperluas bukti; anti-kebocoran sebelum rilis tetap guardrail |
| §2.10 Role boundaries | Administrator dan plt. ditambahkan dengan batas eksplisit |
| FR-11 Messaging | DAT-V2-08 adalah perluasan kartu/email; D7 tetap menentukan kepemilikan dan provider |
| FR-12 Policy | DAT-V2-01 menggeneralisasi kebijakan berversi menjadi registry setting |
| FR-15 Certified signing | DAT-V2-16 tetap fase lanjut dan memerlukan keputusan Legal |
| FR-16 Local AI dan FR-25 AI evidence | DAT-V2-04, 05, 06 adalah pendalaman; D6 tetap gerbang commissioning |
| FR-18 Themes | Setting tampilan existing masuk Settings Center tanpa mengubah preferensi pengguna yang sah |
| FR-19 Dashboard builder | Tetap non-tujuan V2 |
| D1 Source contract | Metadata nilai, deep link sumber, callback, dan ACK |
| D2 Manual intake | Lampiran klarifikasi dan batas berkas |
| D3 Calendar and SLA | Pengingat dan eskalasi |
| D4 Decision authority and evidence | Delegasi, tanda tangan, stempel, QR, retensi, anotasi |
| D5 Identity | Administrator, MFA, delegasi, pemulihan |
| D6 AI data and providers | Playbook, model lokal, klasifikasi, repository |
| D7 Notifications | Kartu WA/email, template, opt-in, deduplikasi |
| D8 Infrastructure | GPU AI, repository, backup, RPO/RTO |
| D9 Pilot authorization | Pemilik, pengguna, jadwal, target, dan penerimaan |

---

## 15. Lampiran C — Sumber

Sumber referensi pola yang dicantumkan dalam PRD ini:

- Docusign, “Create and Negotiate Agreements Faster with Automation and Agents”: https://www.docusign.com/blog/create-negotiate-agreeements-faster-automation-agents
- Adobe Acrobat, “How to compare PDFs”: https://www.adobe.com/ie/acrobat/how-to/compare-two-pdf-files.html
- Mayan EDMS overview: https://spiralnet.io/blog/mayan-edms.html
- Perbandingan Luminance, Kira, dan Spellbook: https://legalaiinsights.com/tool-evaluations/contract-review-ai-tools-comparison-luminance-kira-spellbook
- Spellbook, AI tools for contract due diligence: https://spellbook.com/learn/best-ai-tools-for-contract-due-diligence

Sumber internal DAT yang menjadi basis review:

- `README.md`
- `DAT_MASTER_PRD.md` v7.3
- `DAT_MASTER_DEVELOPMENT.md`
- `docs/G1.md`, `docs/G2.md`, `docs/G3.md`, `docs/G4.md`, `docs/G5.md`
- `docs/PRODUCTION.md`
- `docs/INTEGRATED_AUDIT.md`
- `components/workspace.tsx`, `components/review.tsx`, `components/editor.tsx`, `components/dashboard.tsx`, `components/distribution.tsx`, `components/appearance.tsx`
- `lib/assistance.ts`, `lib/policy.ts`, `lib/signatures.ts`, `lib/review.ts`, `lib/release.ts`, `lib/distribution.ts`, `lib/reporting.ts`, `lib/evidence.ts`, `lib/appearance.ts`
- `db/migrations/001_intake.sql` sampai `db/migrations/007_monitoring.sql`
- `tests/intake.test.ts`, `tests/review.test.ts`, `tests/release.test.ts`, `tests/dashboard.test.ts`, `tests/integrated.test.ts`

---

## Penutup

PRD ini mengusulkan improvement yang menghormati fondasi DAT yang sudah kuat: gerbang terakhir, buku berversi dan hash, keputusan dan rilis terpisah, bukti QR, kebijakan snapshot, dan audit. Prototype V2 menambahkan kecepatan membaca Direktur, AI terstruktur berbasis playbook, produktivitas Sekretaris, dan fleksibilitas Administrator melalui Settings Center, tanpa mengorbankan guardrail yang membuat DAT dapat dipercaya.

Langkah berikutnya adalah review dan persetujuan pemilik produk atas prioritas P0, keputusan V2-D1 sampai V2-D16, dan urutan V2.0 sebelum implementasi dimulai.
