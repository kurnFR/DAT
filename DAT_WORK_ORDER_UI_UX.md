# Work order AI agent: UI/UX DAT v7.4

Repo: https://github.com/kurnFR/DAT · Acuan: `DAT_PRD_v7.4_UI_UX.md`, `DAT_MASTER_PRD.md`, `dat-prototipe.html` (simpan di `docs/prototype/`)

## Aturan untuk agent
1. Kerjakan berurutan, satu work order per branch dan PR. Berhenti setelah tiap PR untuk ditinjau.
2. Data sintetis saja. Jangan deploy, mengirim ke sistem luar, atau menyentuh data nyata.
3. Otorisasi, waktu, keputusan dan rilis ditegakkan di server. Jangan memindahkan logika prototipe ke klien.
4. Pakai komponen, tabel dan API yang sudah ada. Migrasi baru harus aditif dan punya langkah rollback.
5. Jangan melemahkan atau menghapus tes agar lulus. Laporkan yang gagal apa adanya.
6. Jika aturan bertentangan atau K1–K4 memengaruhi hasil, tanyakan sebelum menulis kode.
7. Node `>=24.10 <25`. Sebelum PR: `npm run check`, `npm test`, `npm run build`, `npm run test:e2e` pada database uji terisolasi (lihat README).

## Urutan kerja
| WO | Pekerjaan | Bergantung | Selesai bila |
|---|---|---|---|
| 00 | Audit celah: petakan tiap ID UX ke `components/`, `app/`, `lib/`, `db/`, `tests/` | - | Tabel ada/sebagian/belum dengan bukti file dan baris; baseline tes dicatat. Tanpa perubahan kode |
| 01 | Data perbandingan revisi: perubahan per halaman proposal, hash lampiran, status gagal | 00 | UX-D05–D07 di level API; AT-80–82 |
| 02 | Layar Direktur: antrean, tiga panel, layar sempit, bar keputusan | 01 | UX-D01–D05, D09, D10; AT-84, AT-88 |
| 03 | Anotasi: stabilo, pena, stylus, tanda tangan, autosave | 02 | UX-D08; AT-83 |
| 04 | Monitoring Sekretaris: daftar, waktu, aksi baris, revisi | 00 | UX-S01–S05; AT-85, AT-86 |
| 05 | Verifikasi Sekretaris: perubahan, highlight, catatan, pratinjau alasan | 01, 04 | UX-S06–S08 |
| 06 | Admin, upload PIC, tampilan PIC/Manajer | 00 | UX-A01, P01, P02; AT-87 |
| 07 | Tema Apple dan aksesibilitas | 02, 04 | UX-V01–V04 |
| 08 | Regresi, uji perangkat, pembaruan dokumen | semua | AT-80–89; hasil, commit dan lingkungan dicatat |

WO-00 wajib lebih dulu: repo mungkin sudah memiliki sebagian fitur, jadi jangan membangun ulang.

WO-08 juga memperbarui `DAT_MASTER_PRD.md`, `DAT_MASTER_PRD.docx` dan `DAT_MASTER_DEVELOPMENT.md` dalam satu perubahan (PRD v7.3 bagian 4), setelah v7.4 disetujui. AT-89 perlu manusia dengan iPad; agent menandainya "belum diuji".

## Format laporan tiap PR
- ID UX dan AT yang dikerjakan
- File yang diubah dan migrasi
- Perintah tes dan hasilnya
- Tangkapan layar 390, 820, 1366 px (untuk perubahan UI)
- Yang belum selesai, risiko, dan cara rollback

## Prompt awal
> Baca DAT_WORK_ORDER_UI_UX.md, DAT_PRD_v7.4_UI_UX.md dan DAT_MASTER_PRD.md. Kerjakan hanya WO-00. Jangan ubah kode. Laporkan celah, konflik dan pertanyaan, lalu berhenti.
