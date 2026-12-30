"use client";
import { useEffect, useState } from "react";
import { Plus, ChevronRight, RefreshCw, Files, Trash2 } from "lucide-react";
import {
  api,
  roles,
  errorText,
  label,
  type Detail,
  type Item,
} from "../lib/client";
import type { Rule } from "../lib/sop";
import { ProposalRow } from "./proposal-row";
import { Review } from "./review";
import { Sheet } from "./ui/dialog";

export type Profile = {
  id: string;
  name: string;
  description: string;
  base: string;
};
type Department = { id: string; name: string };
const rights: Record<string, string> = {
  PIC: "Unggah dan pantau proposal sendiri, unduh hasil setelah rilis.",
  MANAGER: "Pantau proposal PIC yang ditugaskan dan hasil yang dirilis.",
  SECRETARY:
    "Ajukan, verifikasi, tinjau, teruskan dan rilis hasil di departemen.",
  DIRECTOR: "Tinjau dan putuskan proposal yang diteruskan secara elektronik.",
  RECORDER: "Catat keputusan kertas setelah cetak dikonfirmasi.",
  CONTROL: "Periksa dan cabut bukti persetujuan.",
  LEAD: "Baca laporan departemen sesuai kebijakan akses.",
  AUDITOR: "Baca laporan sesuai cakupan audit.",
};
export const kinds = {
  HIGHLIGHT: "Sorot teks",
  REQUIRED: "Periksa kelengkapan",
  EXCLUDE: "Batasi kutipan AI",
  CHECKLIST: "Instruksi manual",
};
const help = {
  HIGHLIGHT:
    "Sorot baris yang memuat salah satu kata kunci dan tampilkan instruksi pemeriksaan.",
  REQUIRED:
    "Beri peringatan bila tidak satu pun kata kunci terbaca. Peninjau tetap memeriksa dokumen asli.",
  EXCLUDE:
    "Keluarkan seluruh baris yang cocok dari kutipan, pencarian dan sorotan AI. Dokumen asli dan catatan manusia tetap terlihat.",
  CHECKLIST:
    "Selalu tampilkan instruksi ini kepada peninjau, termasuk bila OCR tidak tersedia.",
};
type Settings = {
  profiles: Profile[];
  rules: Rule[];
  departments: Department[];
  members: { profile_id?: string }[];
  forRoles: boolean;
  reload: () => Promise<void>;
};
export function AdminSettings({
  profiles,
  rules,
  departments,
  members,
  forRoles,
  reload,
}: Settings) {
  const [editing, set] = useState<Rule | Profile | null | undefined>();
  const [kind, setKind] = useState<Rule["kind"]>("HIGHLIGHT");
  const [base, setBase] = useState("SECRETARY");
  const [busy, lock] = useState(false),
    [error, fail] = useState(""),
    [removing, remove] = useState(false);
  function open(value: typeof editing) {
    set(value);
    fail("");
    remove(false);
    setKind(value && "kind" in value ? value.kind : "HIGHLIGHT");
    setBase(value && "base" in value ? value.base : "SECRETARY");
  }
  const profile = editing && "base" in editing ? editing : undefined;
  const rule = editing && "kind" in editing ? editing : undefined;
  const used = profile && members.some((u) => u.profile_id === profile.id);
  const noun = forRoles ? "peran" : "aturan";
  async function save(fields: object) {
    lock(true);
    fail("");
    try {
      await api("admin", fields);
      open(undefined);
      await reload();
    } catch (e) {
      fail(errorText(e));
    } finally {
      lock(false);
    }
  }
  return (
    <>
      <div className="local-toolbar row justify-between">
        <div>
          <h3>{forRoles ? "Peran khusus" : "Aturan tinjauan dan SOP"}</h3>
          <p className="hint">
            {forRoles
              ? "Setiap peran khusus mewarisi satu akses dasar DAT."
              : "Berlaku untuk Sekretaris dan Direktur saat membuka buku terverifikasi."}
          </p>
        </div>
        <button className="primary" onClick={() => open(null)}>
          <Plus />
          Tambah {noun}
        </button>
      </div>
      {forRoles ? (
        <>
          {profiles.map((p) => (
            <button
              className="local-line admin-line"
              key={p.id}
              onClick={() => open(p)}
            >
              <span>
                <strong>{p.name}</strong>
                <small>
                  {p.id} · {roles[p.base]} ·{" "}
                  {members.filter((u) => u.profile_id === p.id).length} pegawai
                </small>
                {p.description}
              </span>
              <ChevronRight />
            </button>
          ))}
          <div className="local-toolbar">
            <h3>Akses dasar DAT</h3>
            <p>
              Pilih peran dasar saat membuat peran khusus. Hak persetujuan dan
              publikasi tetap terpisah.
            </p>
          </div>
          {Object.entries(roles).map(([id, name]) => (
            <div key={id} className="local-line">
              <span>
                <strong>{name}</strong>
                <p>{rights[id]}</p>
              </span>
            </div>
          ))}
        </>
      ) : (
        <>
          <p className="hint px-6 pb-4">
            Pencocokan kata kunci memakai OCR lokal. Teks instruksi memandu
            manusia. AI tidak dapat mengubah status atau mengambil keputusan.
            Periksa aturan contoh sebelum dipakai.
          </p>
          {rules.map((r) => (
            <button
              key={r.id}
              className="local-line admin-line"
              onClick={() => open(r)}
            >
              <span>
                <strong>{r.name}</strong> · v{r.version}
                <small>
                  {kinds[r.kind]} · {r.dept || "Semua departemen"} ·{" "}
                  {r.category || "Semua kategori"}
                </small>
                <p>{r.instruction}</p>
                {!!r.keywords.length && <small>{r.keywords.join(" · ")}</small>}
              </span>
              <span className="row">
                <span className={r.enabled ? "local-active" : ""}>
                  {r.enabled ? "Aktif" : "Nonaktif"}
                </span>
                <ChevronRight />
              </span>
            </button>
          ))}
          {!rules.length && <p className="p-6">Belum ada aturan.</p>}
        </>
      )}
      {error && editing === undefined && <p role="alert">{error}</p>}
      {editing !== undefined && (
        <Sheet
          title={(removing ? "Hapus " : editing ? "Ubah " : "Tambah ") + noun}
          subtitle={forRoles ? "Manajemen akses" : "AI dan SOP"}
          close={() => {
            if (!busy) open(undefined);
          }}
        >
          {removing && editing ? (
            <div className="stack">
              <p>
                Hapus {noun} <strong>{editing.name}</strong>? Riwayat perubahan
                tetap tersimpan.
              </p>
              <button
                className="primary"
                disabled={busy}
                onClick={() =>
                  void save(
                    forRoles
                      ? { action: "DELETE_ROLE", id: editing.id }
                      : {
                          action: "DELETE_SOP",
                          id: editing.id,
                          version: rule?.version,
                        },
                  )
                }
              >
                Konfirmasi hapus
              </button>
              <button disabled={busy} onClick={() => remove(false)}>
                Batal
              </button>
            </div>
          ) : (
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                if (forRoles)
                  void save({
                    action: profile ? "EDIT_ROLE" : "CREATE_ROLE",
                    id: f.get("id"),
                    name: f.get("name"),
                    description: f.get("description"),
                    base,
                  });
                else
                  void save({
                    action: "SAVE_SOP",
                    id: rule?.id,
                    version: rule?.version ?? 0,
                    name: f.get("name"),
                    kind,
                    keywords:
                      kind === "CHECKLIST"
                        ? []
                        : String(f.get("keywords"))
                            .split(",")
                            .map((k) => k.trim())
                            .filter(Boolean),
                    dept: f.get("dept") || null,
                    category: f.get("category"),
                    instruction: f.get("instruction"),
                    enabled: f.has("enabled"),
                  });
              }}
            >
              {forRoles && (
                <label>
                  Kode peran
                  <input
                    required
                    name="id"
                    pattern="[A-Za-z0-9_\-]{2,30}"
                    readOnly={!!profile}
                    defaultValue={profile?.id}
                  />
                </label>
              )}
              <label>
                Nama {noun}
                <input
                  name="name"
                  required
                  maxLength={80}
                  defaultValue={editing?.name}
                />
              </label>
              {forRoles ? (
                <>
                  <label>
                    Akses dasar
                    <select
                      value={base}
                      disabled={!!used}
                      onChange={(e) => setBase(e.target.value)}
                    >
                      {Object.entries(roles).map(([id, name]) => (
                        <option key={id} value={id}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <p>{rights[base]}</p>
                  <label>
                    Deskripsi
                    <textarea
                      name="description"
                      rows={3}
                      maxLength={500}
                      defaultValue={profile?.description}
                    />
                  </label>
                  {used && (
                    <p>
                      Pindahkan pengguna ke peran lain sebelum mengubah akses
                      dasar atau menghapus peran ini.
                    </p>
                  )}
                </>
              ) : (
                <>
                  <label>
                    Jenis aturan
                    <select
                      value={kind}
                      onChange={(e) => setKind(e.target.value as Rule["kind"])}
                    >
                      {Object.entries(kinds).map(([id, name]) => (
                        <option value={id} key={id}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <p>{help[kind]}</p>
                  <div className="pair">
                    <label>
                      Departemen
                      <select name="dept" defaultValue={rule?.dept ?? ""}>
                        <option value="">Semua departemen</option>
                        {departments.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Kategori proposal
                      <input
                        name="category"
                        defaultValue={rule?.category}
                        maxLength={60}
                        placeholder="Semua kategori"
                      />
                    </label>
                  </div>
                  {kind !== "CHECKLIST" && (
                    <label>
                      Kata kunci
                      <input
                        name="keywords"
                        required
                        defaultValue={rule?.keywords.join(", ")}
                        placeholder="jatuh tempo, pembayaran"
                      />
                      <small>
                        Pisahkan dengan koma. Maksimal 20 frasa, masing-masing
                        2–80 karakter. Huruf besar dan kecil dianggap sama.
                      </small>
                    </label>
                  )}
                  <label>
                    Instruksi SOP
                    <textarea
                      name="instruction"
                      required
                      rows={4}
                      minLength={3}
                      maxLength={1000}
                      defaultValue={rule?.instruction}
                      placeholder="Cocokkan nilai pengajuan dengan rincian anggaran."
                    />
                  </label>
                  <label className="row">
                    <input
                      type="checkbox"
                      name="enabled"
                      defaultChecked={rule?.enabled ?? true}
                    />
                    Aturan aktif
                  </label>
                </>
              )}
              <button className="primary" disabled={busy}>
                Simpan {noun}
              </button>
              {editing && (
                <button
                  className="secondary"
                  type="button"
                  disabled={busy || !!used}
                  onClick={() => remove(true)}
                >
                  <Trash2 />
                  Hapus {noun}
                </button>
              )}
            </form>
          )}
          {error && <p role="alert">{error}</p>}
        </Sheet>
      )}
    </>
  );
}

type Entry = Item & { dept: string };
export function AllProposals({ departments }: { departments: Department[] }) {
  const [items, setItems] = useState<Entry[]>(),
    [item, select] = useState<Detail>();
  const [dept, setDept] = useState(""),
    [search, setSearch] = useState(""),
    [error, fail] = useState(""),
    [busy, lock] = useState(false);
  async function load(id?: string) {
    lock(true);
    fail("");
    try {
      if (id) select(await api<Detail>("proposals/" + id));
      else setItems(await api<Entry[]>("admin/proposals"));
    } catch (e) {
      fail(errorText(e));
    } finally {
      lock(false);
    }
  }
  useEffect(() => {
    void load();
  }, []);
  const visible = items?.filter(
    (p) =>
      (!dept || p.dept === dept) &&
      [p.title, p.owner, p.manager_name, p.number, p.category, label(p)]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  return (
    <>
      <div className="local-toolbar row justify-between">
        <div>
          <strong>Semua proposal · {visible?.length ?? 0}</strong>
          <p className="hint">
            Lintas departemen · Hanya baca · Akses dokumen dicatat
          </p>
        </div>
        <button
          className="secondary"
          disabled={busy}
          onClick={() => void load()}
        >
          <RefreshCw />
          Muat ulang
        </button>
        <div className="pair w-full">
          <input
            aria-label="Cari semua proposal"
            placeholder="Cari nomor, judul, PIC, atau Manajer"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            aria-label="Filter departemen"
            value={dept}
            onChange={(e) => setDept(e.target.value)}
          >
            <option value="">Semua departemen</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      {error && <p role="alert">{error}</p>}
      {visible?.map((i) => (
        <div key={i.id} className="admin-record">
          <small>
            {i.dept} · {i.category}
          </small>
          <ProposalRow
            item={i}
            open={(id) => {
              if (!busy) void load(id);
            }}
          />
        </div>
      ))}
      {busy && <p className="p-6">Memuat proposal…</p>}
      {!busy && !error && !visible?.length && (
        <div className="empty">
          <Files />
          <h3>{items?.length ? "Tidak ada hasil" : "Belum ada proposal"}</h3>
          <p>
            Proposal muncul setelah PIC atau Sekretaris mengirimnya. Draf
            pribadi tetap berada di akun pembuat.
          </p>
        </div>
      )}
      {item && (
        <Review
          item={item}
          user={{ role: "ADMIN", id: "ADMIN" }}
          canVerify={false}
          close={() => select(undefined)}
          finish={() => select(undefined)}
        />
      )}
    </>
  );
}
