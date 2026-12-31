export type Purpose =
  | "CORRECTION"
  | "ASK"
  | "REJECTED"
  | "REVISION_REQUIRED"
  | "RELEASE_REJECTED"
  | "RELEASE_REVISION_REQUIRED";
export const reasons: {
  id: string;
  purpose: Purpose;
  name: string;
  text: string;
}[] = [
  {
    id: "file-v1",
    purpose: "CORRECTION",
    name: "Berkas sulit dibaca",
    text: "Mohon unggah ulang berkas yang terbaca jelas untuk {nomor}. Periksa bagian {{rincian}}.",
  },
  {
    id: "attachment-v1",
    purpose: "CORRECTION",
    name: "Lampiran belum lengkap",
    text: "Mohon lengkapi lampiran berikut untuk {nomor} sebelum verifikasi ulang. {{rincian}}",
  },
  {
    id: "proof-v1",
    purpose: "CORRECTION",
    name: "Bukti persetujuan",
    text: "Mohon periksa kembali referensi persetujuan awal dan lampirkan bukti yang sesuai untuk {nomor}.",
  },
  {
    id: "budget-v1",
    purpose: "ASK",
    name: "Rincian anggaran",
    text: "Mohon jelaskan dasar perhitungan total biaya dan tunjukkan halaman pendukungnya.",
  },
  {
    id: "terms-v1",
    purpose: "ASK",
    name: "Ketentuan pelaksanaan",
    text: "Mohon konfirmasi jadwal, penanggung jawab dan ketentuan pelaksanaan untuk {nomor}.",
  },
  {
    id: "reject-budget-v1",
    purpose: "REJECTED",
    name: "Prioritas anggaran",
    text: "Pengajuan belum sesuai dengan prioritas anggaran periode ini.",
  },
  {
    id: "reject-evidence-v1",
    purpose: "REJECTED",
    name: "Dasar pengajuan",
    text: "Dasar pengajuan belum memadai untuk memberikan persetujuan. {{rincian}}",
  },
  {
    id: "revise-budget-v1",
    purpose: "REVISION_REQUIRED",
    name: "Sesuaikan biaya",
    text: "Mohon sesuaikan rincian biaya dan total anggaran, lalu ajukan kembali dengan perhitungan pendukung.",
  },
  {
    id: "revise-scope-v1",
    purpose: "REVISION_REQUIRED",
    name: "Perjelas cakupan",
    text: "Mohon perjelas cakupan pekerjaan, jadwal dan indikator keberhasilan untuk {nomor}.",
  },
  {
    id: "release-reject-v1",
    purpose: "RELEASE_REJECTED",
    name: "Pemberitahuan penolakan",
    text: "Proposal {nomor} revisi {revisi} ditolak dengan pertimbangan berikut. {{rincian}}",
  },
  {
    id: "release-revise-v1",
    purpose: "RELEASE_REVISION_REQUIRED",
    name: "Tindak lanjut revisi",
    text: "Mohon revisi proposal {nomor} dengan memperhatikan catatan berikut. {{rincian}} Silakan ajukan kembali setelah persetujuan awal dilengkapi.",
  },
];
export const incomplete = (text: string) =>
  /\{\{|\}\}|\{(?:nomor|revisi|rincian)\}/i.test(text);
