"use client";
import { useState, useEffect } from "react";
import {
  Palette,
  SlidersHorizontal,
  Building2,
  Layers,
  LogOut,
  Plus,
  Search,
  UserRoundPlus,
  ChevronRight,
  Users,
  Mail,
  History,
} from "lucide-react";
import { ThemeCenter, type ThemeActions } from "./theme-center";
import { SettingsCenter } from "./v2-settings";
import { AdminSettings, AllProposals, type Profile } from "./administration";
import type { Rule } from "../lib/sop";
import { Files, ShieldCheck, ListChecks } from "lucide-react";
import { GuideButton } from "./guide";
import { Sheet } from "./ui/dialog";
import { api, roles, errorText, date } from "../lib/client";

type Member = {
  profile_id?: string;
  id: string;
  name: string;
  dept: string;
  position: string;
  email: string;
  manager: string | null;
  role: string;
  active: boolean;
  local_enabled: boolean;
};
type Directory = {
  profiles: Profile[];
  rules: Rule[];
  users: Member[];
  departments: { id: string; name: string }[];
  history: {
    administrator: string;
    action: string;
    target: string;
    occurred_at: string;
  }[];
  messages: {
    message_key: string;
    event: string;
    recipient: string;
    created_at: string;
    state: keyof typeof states;
    attempts: number;
    next_at: string | null;
    captured_at: string | null;
    envelope: {
      from: string;
      to: string;
      subject: string;
      text: string;
    } | null;
  }[];
};
type Invite = { id: string; code: string; expires: string };
const states = {
  PENDING: "Menunggu",
  SENDING: "Sedang dikirim",
  RETRY: "Menunggu percobaan ulang",
  FAILED: "Gagal",
  SUPPRESSED: "Dibatalkan",
  CAPTURED: "Diterima di kotak uji",
};
const actions: Record<string, string> = {
  THEME: "Tema aplikasi",
  REVIEW_V2: "Pengaturan ruang kerja",
  REVIEW_TOOLS: "Playbook, klarifikasi dan tanda tangan",
  ARCHIVE: "Hapus pegawai",
  VIEW: "Lihat proposal",
  DOWNLOAD: "Unduh dokumen",
  SAVE_SOP: "Simpan aturan",
  DELETE_SOP: "Hapus aturan",
  CREATE_ROLE: "Tambah peran",
  EDIT_ROLE: "Ubah peran",
  DELETE_ROLE: "Hapus peran",
  RETRY_MAIL: "Antrekan ulang email uji",
  INVITE: "Terbitkan kode aktivasi",
  DISABLE: "Nonaktifkan akun",
  ENABLE: "Aktifkan kembali",
  REVOKE: "Cabut sesi",
  CREATE: "Tambah pegawai",
  EDIT: "Ubah profil",
  ACTIVATE: "Aktivasi berhasil",
  DEPARTMENT: "Tambah departemen",
};
const events: Record<string, string> = {
  SUBMITTED: "Pengajuan baru",
  FORWARDED: "Menunggu keputusan",
  DECIDED: "Keputusan tercatat",
  PUBLISHED: "Hasil tersedia",
};
const tabs = [
  ["Pegawai", Users],
  ["Peran", ShieldCheck],
  ["Proposal", Files],
  ["AI & SOP", ListChecks],
  ["Settings Center", SlidersHorizontal],
  ["Tema aplikasi", Palette],
  ["Departemen", Building2],
  ["Email uji", Mail],
  ["Riwayat", History],
] as const;
export function Admin({
  logout,
  preview,
  save,
}: { logout: () => Promise<void> } & ThemeActions) {
  const [data, setData] = useState<Directory>(),
    [panel, setPanel] = useState(""),
    [selected, setSelected] = useState<Member>(),
    [dept, setDept] = useState(""),
    [role, setRole] = useState("");
  const [tab, setTab] = useState("Pegawai"),
    [filter, setFilter] = useState(""),
    [invite, setInvite] = useState<Invite>(),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const refresh = async () => setData(await api<Directory>("admin"));
  useEffect(() => {
    void refresh().catch((e) => setError(errorText(e)));
  }, []);
  const open = (name: string, member?: Member) => {
    setError("");
    setSelected(member);
    setPanel(name);
    setInvite(undefined);
    setRole(member?.profile_id ?? member?.role ?? "");
    setDept(member?.dept ?? "");
  };
  const submit = async (fields: object) => {
    setBusy(true);
    setError("");
    try {
      const response = await api<Invite | { ok: true }>("admin", {
        action: panel,
        ...fields,
      });
      if ("code" in response) {
        setPanel("CODE");
        setInvite(response);
      } else open("");
      await refresh();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  const users = data?.users ?? [],
    departments = data?.departments ?? [];
  const profiles = data?.profiles ?? [];
  const base = profiles.find((p) => p.id === role)?.base ?? role;
  const managers = users.filter(
    (m) =>
      m.id !== selected?.id &&
      m.role === "MANAGER" &&
      m.active &&
      m.dept === dept,
  );
  const visible = users.filter((u) =>
    [u.id, u.email, u.name, u.position, u.dept, roles[u.role]]
      .join(" ")
      .toLowerCase()
      .includes(filter.toLowerCase()),
  );
  return (
    <>
      <nav>
        <div className="wrap row justify-between">
          <div className="brand row">
            <span>
              <Layers />
            </span>
            DAT
          </div>
          <div className="row">
            Administrator
            <button
              className="icon"
              aria-label="Keluar"
              onClick={() => void logout().catch((e) => setError(errorText(e)))}
            >
              <LogOut />
            </button>
          </div>
        </div>
      </nav>
      <main className="wrap local-admin">
        <div className="title row justify-between">
          <div>
            <div className="eyebrow">Uji lokal · Administrator</div>
            <h1>Manajemen akses</h1>
          </div>
          <div className="row flex-wrap">
            <GuideButton role="ADMIN" />
            <button
              data-guide="department"
              className="secondary"
              onClick={() => open("DEPARTMENT")}
            >
              <Plus />
              Departemen
            </button>
            <button
              className="primary"
              data-guide="employee"
              disabled={!departments.length}
              onClick={() => open("CREATE")}
            >
              <UserRoundPlus />
              Tambah pegawai
            </button>
          </div>
        </div>
        <section className="panel">
          <div className="local-tabs">
            {tabs.map(([name, Icon]) => (
              <button
                key={name}
                data-section={name}
                aria-pressed={tab === name}
                onClick={() => {
                  setTab(name);
                  setFilter("");
                  void refresh().catch((e) => setError(errorText(e)));
                }}
              >
                <Icon />
                {name}
              </button>
            ))}
          </div>
          {error && !panel && (
            <p className="p-4" role="alert">
              {error}
            </p>
          )}
          {!data ? (
            <p className="p-6">Memuat data…</p>
          ) : tab === "Settings Center" ? (
            <SettingsCenter
              departments={departments}
              openThemes={() => setTab("Tema aplikasi")}
            />
          ) : tab === "Tema aplikasi" ? (
            <ThemeCenter
              departments={departments}
              save={save}
              preview={preview}
            />
          ) : tab === "Proposal" ? (
            <AllProposals departments={departments} />
          ) : tab === "Peran" || tab === "AI & SOP" ? (
            <AdminSettings
              key={tab}
              profiles={profiles}
              rules={data.rules ?? []}
              departments={departments}
              members={users}
              forRoles={tab === "Peran"}
              reload={refresh}
            />
          ) : tab === "Pegawai" ? (
            <>
              <div className="local-toolbar row justify-between">
                <strong>{users.length} pegawai</strong>
                <label className="relative">
                  <Search />
                  <input
                    aria-label="Cari pegawai"
                    placeholder="Cari nama, ID, atau jabatan"
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                  />
                </label>
              </div>
              {!visible.length && (
                <div className="empty">
                  <Users />
                  <h3>
                    {filter ? "Pegawai tidak ditemukan" : "Belum ada pegawai"}
                  </h3>
                  <p>
                    {filter
                      ? "Coba kata kunci lain."
                      : !departments.length
                        ? "Tambahkan departemen pertama untuk mulai mengatur akun."
                        : "Buat akun manajer sebelum menambahkan PIC."}
                  </p>
                </div>
              )}
              {visible.map((u) => (
                <button
                  className="local-person"
                  key={u.id}
                  onClick={() => open("EDIT", u)}
                >
                  <span>
                    <strong>{u.name}</strong>
                    <small>
                      {u.id} · {u.position}
                    </small>
                  </span>
                  <span>
                    {profiles.find((p) => p.id === u.profile_id)?.name ??
                      roles[u.role]}
                    <small>
                      {departments.find((d) => d.id === u.dept)?.name}
                    </small>
                  </span>
                  <span
                    className={
                      u.active && u.local_enabled ? "local-active" : ""
                    }
                  >
                    {!u.active
                      ? "Nonaktif"
                      : u.local_enabled
                        ? "Aktif"
                        : "Menunggu aktivasi"}
                  </span>
                  <ChevronRight />
                </button>
              ))}
            </>
          ) : tab === "Departemen" ? (
            <>
              {departments.map((d) => (
                <div className="local-line" key={d.id}>
                  <span>
                    {d.name} · {d.id}
                  </span>
                  <small>
                    {users.filter((u) => u.dept === d.id).length} pegawai
                  </small>
                </div>
              ))}
              {!departments.length && (
                <p className="p-6">Belum ada departemen.</p>
              )}
            </>
          ) : tab === "Email uji" ? (
            <>
              <div className="local-toolbar row justify-between">
                <strong>Kotak email uji</strong>
                <button
                  className="secondary"
                  disabled={busy}
                  onClick={() => {
                    setError("");
                    void refresh().catch((e) => setError(errorText(e)));
                  }}
                >
                  Muat ulang
                </button>
              </div>
              <p className="px-6 pb-5 hint">
                30 peristiwa terbaru. Semua pesan memakai alamat uji dan tetap
                di server ini.
              </p>
              {!data.messages.length && (
                <p className="local-line">Belum ada pemberitahuan.</p>
              )}
              {data.messages.map((m) => (
                <div key={m.message_key} className="local-line">
                  <div>
                    <strong>
                      {events[m.event]} · {m.recipient}
                    </strong>
                    <small>
                      {states[m.state]} · {m.attempts} percobaan
                    </small>
                    {m.state === "RETRY" && m.next_at && (
                      <small>Coba lagi {date(m.next_at)}</small>
                    )}
                    {m.state === "SUPPRESSED" && (
                      <small>Akses, penugasan atau status bukti berubah.</small>
                    )}
                    {m.envelope && m.captured_at && (
                      <details className="mail-preview">
                        <summary>Lihat email</summary>
                        <strong>{m.envelope.subject}</strong>
                        <small>Dari {m.envelope.from}</small>
                        <small>Ke {m.envelope.to}</small>
                        <p>{m.envelope.text}</p>
                        <small>Diterima {date(m.captured_at)}</small>
                      </details>
                    )}
                    {m.state === "FAILED" && (
                      <button
                        className="secondary"
                        disabled={busy}
                        onClick={() =>
                          void submit({
                            action: "RETRY_MAIL",
                            id: m.message_key,
                          })
                        }
                      >
                        Coba kirim ulang
                      </button>
                    )}
                  </div>
                  <small>{date(m.created_at)}</small>
                </div>
              ))}
            </>
          ) : (
            <>
              {data.history.map((h, i) => (
                <div className="local-line" key={i}>
                  <span>
                    {actions[h.action] ?? h.action} · {h.target}
                    <small>{h.administrator}</small>
                  </span>
                  <small>{date(h.occurred_at)}</small>
                </div>
              ))}
            </>
          )}
        </section>
        <p className="bottom hint">
          Akun lokal menggunakan autentikator. Integrasi CORE dan Microsoft 365
          belum terhubung.
        </p>
      </main>
      {panel && (
        <Sheet
          title={actions[panel] ?? "Kode aktivasi"}
          subtitle={selected?.id ?? "Administrasi DAT"}
          close={() => {
            if (!busy) open("");
          }}
        >
          {invite ? (
            <div className="stack">
              <p>
                Berikan kode ini secara privat kepada{" "}
                <strong>{invite.id}</strong>. Kode hanya tampil sekali dan
                berlaku hingga {date(invite.expires)}.
              </p>
              <label>
                Kode aktivasi
                <input
                  readOnly
                  value={invite.code}
                  onFocus={(e) => e.target.select()}
                />
              </label>
              <p>
                Pilih Aktivasi akun pada halaman masuk, lalu hubungkan
                autentikator.
              </p>
              <button className="primary" onClick={() => open("")}>
                Selesai
              </button>
            </div>
          ) : ["CREATE", "EDIT", "DEPARTMENT"].includes(panel) ? (
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                const fields = Object.fromEntries(
                  new FormData(e.currentTarget),
                );
                void submit(
                  panel === "DEPARTMENT"
                    ? fields
                    : {
                        ...fields,
                        role: base,
                        profileId: role === base ? null : role,
                      },
                );
              }}
            >
              <label>
                {panel === "DEPARTMENT" ? "Kode departemen" : "ID pegawai"}
                <input
                  name="id"
                  required
                  pattern="[A-Za-z0-9_\-]{2,30}"
                  title="2–30 karakter huruf, angka, garis bawah atau tanda hubung"
                  maxLength={30}
                  readOnly={!!selected}
                  defaultValue={selected?.id}
                />
              </label>
              <label>
                {panel === "DEPARTMENT" ? "Nama departemen" : "Nama lengkap"}
                <input
                  name="name"
                  maxLength={80}
                  required
                  defaultValue={selected?.name}
                />
              </label>
              {panel !== "DEPARTMENT" && (
                <>
                  <label>
                    Jabatan
                    <input
                      name="position"
                      required
                      maxLength={80}
                      defaultValue={selected?.position}
                    />
                  </label>
                  <label>
                    Email kerja
                    <input
                      type="email"
                      name="email"
                      required
                      defaultValue={selected?.email}
                    />
                  </label>
                  <div className="pair">
                    <label>
                      Departemen
                      <select
                        name="dept"
                        required
                        value={dept}
                        onChange={(e) => setDept(e.target.value)}
                      >
                        <option value="">Pilih</option>
                        {departments.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Peran
                      <select
                        name="role"
                        required
                        value={role}
                        onChange={(e) => setRole(e.target.value)}
                      >
                        <option value="">Pilih</option>
                        {!!profiles.length && (
                          <optgroup label="Peran khusus">
                            {profiles.map((p) => (
                              <option value={p.id} key={p.id}>
                                {p.name} · {roles[p.base]}
                              </option>
                            ))}
                          </optgroup>
                        )}
                        {Object.entries(roles).map(([id, name]) => (
                          <option key={id} value={id}>
                            {name}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  {base === "PIC" && (
                    <label>
                      Manajer
                      <select
                        key={dept}
                        name="manager"
                        required
                        defaultValue={selected?.manager ?? ""}
                      >
                        <option value="">
                          {managers.length
                            ? "Pilih manajer"
                            : "Tambahkan manajer aktif dahulu"}
                        </option>
                        {managers.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </>
              )}
              <button disabled={busy} className="primary">
                {panel === "EDIT"
                  ? "Simpan dan cabut sesi"
                  : panel === "CREATE"
                    ? "Buat akun dan kode"
                    : "Simpan departemen"}
              </button>
              {selected && (
                <div className="stack border-t pt-5">
                  {!selected.local_enabled && (
                    <p>
                      Setelah menyimpan perubahan, terbitkan kode aktivasi baru.
                    </p>
                  )}
                  {(selected.active
                    ? ["INVITE", "REVOKE", "DISABLE", "ARCHIVE"]
                    : ["ENABLE", "ARCHIVE"]
                  ).map((action) => (
                    <button
                      key={action}
                      className="secondary"
                      disabled={busy}
                      type="button"
                      onClick={() => open(action, selected)}
                    >
                      {actions[action]}
                    </button>
                  ))}
                </div>
              )}
            </form>
          ) : (
            selected && (
              <div className="stack">
                <p>
                  {selected.name} · {selected.id}
                </p>
                <p>
                  {panel === "ARCHIVE"
                    ? "Akun akan diarsipkan. Semua sesi, kode aktivasi dan kredensial dicabut. Nama dan ID tetap disimpan untuk riwayat proposal. ID tidak bisa digunakan kembali."
                    : panel === "INVITE"
                      ? "Kata sandi dan autentikator lama akan dihapus. Pegawai harus mengaktifkan ulang akun."
                      : "Semua sesi dan kode aktivasi akun ini akan dicabut."}
                </p>
                <button
                  disabled={busy}
                  className="primary"
                  onClick={() => void submit({ id: selected.id })}
                >
                  Konfirmasi
                </button>
                <button
                  className="secondary"
                  disabled={busy}
                  onClick={() => open("EDIT", selected)}
                >
                  Batal
                </button>
              </div>
            )
          )}
          {error && <p role="alert">{error}</p>}
        </Sheet>
      )}
    </>
  );
}
