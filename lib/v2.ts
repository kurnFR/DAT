// This registry changes presentation only. Approval authority and release policy
// are deliberately outside its scope.
export const features = {
  workspace: [
    "Ruang kerja fleksibel",
    "Baca versi sebelumnya dan buku aktif berdampingan, dengan panel AI di kanan.",
  ],
  assistant: [
    "Ringkasan AI",
    "Kelompokkan kutipan OCR menurut biaya, jadwal, kontrak dan promo. Tampilkan sumber dan temuan SOP.",
  ],
  navigation: [
    "Navigasi perubahan",
    "Telusuri perubahan satu per satu dan lompat ke halaman sumber.",
  ],
  filters: [
    "Filter perubahan",
    "Pilih jenis perubahan atau hanya angka dan klausul penting.",
  ],
  table: [
    "Tabel sebelum dan sesudah",
    "Bandingkan kutipan dan hitung selisih total rupiah yang terbaca jelas.",
  ],
  prompts: [
    "Pertanyaan cepat",
    "Tambahkan pertanyaan contoh dan jawaban perbandingan berujukan ke AI Chat.",
  ],
  queue: [
    "Filter favorit dan pintasan",
    "Simpan tampilan kotak masuk per akun dan aktifkan pintasan navigasi jika diperlukan.",
  ],
  tracking: [
    "Akses buku Direktur",
    "Tampilkan waktu pertama Direktur membuka buku pada revisi aktif.",
  ],
  sla: [
    "Pengingat SLA",
    "Tampilkan sisa waktu dan tandai proposal yang mendekati atau melewati target.",
  ],
  templates: [
    "Templat alasan",
    "Sediakan draf yang bisa disunting untuk koreksi, klarifikasi, keputusan dan rilis.",
  ],
} as const;
export type Feature = keyof typeof features;
export const featureKeys = Object.keys(features) as Feature[];
export type Flags = Record<Feature, boolean>;
export const disabled: Flags = {
  workspace: false,
  assistant: false,
  navigation: false,
  filters: false,
  table: false,
  prompts: false,
  queue: false,
  tracking: false,
  sla: false,
  templates: false,
};
export const enabled = Object.fromEntries(
  featureKeys.map((key) => [key, true]),
) as Flags;
export type Version = {
  version: string;
  scope: string;
  flags: Flags;
  reason: string;
  actor: string;
  at: string;
  inherit?: boolean;
};
export type Config = { history: Version[]; current: Version[] };
export function effective(current: Version[], dept: string, role: string) {
  for (const scope of new Set([
    dept + ":" + role,
    dept + ":*",
    "*:" + role,
    "*:*",
  ])) {
    const row = current.find((r) => r.scope === scope);
    if (row && !row.inherit) return row;
  }
  return { scope: "*:*", version: "0", flags: disabled };
}
