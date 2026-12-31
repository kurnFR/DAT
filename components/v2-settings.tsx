"use client";
import { useEffect, useState } from "react";
import { api, date, errorText } from "../lib/client";
import {
  type Config,
  type Flags,
  type Version,
  type Feature,
  features,
  featureKeys,
  enabled,
  disabled,
  effective,
} from "../lib/v2";
import { Integrations } from "./integrations";
import { ToolEditor } from "./tool-editor";
import { Sample } from "./v2-review";

export function SettingsCenter({
  openThemes,
  departments,
  director = false,
}: {
  openThemes?: () => void;
  departments?: { id: string; name: string }[];
  director?: boolean;
}) {
  const demo = !departments;
  const [tab, setTab] = useState("display"),
    [opened, setOpened] = useState(false);
  const [data, setData] = useState<Config>(),
    [draft, setDraft] = useState<Flags>(),
    [dept, setDept] = useState("*"),
    [role, setRole] = useState("*");
  const [query, setQuery] = useState(""),
    [reason, setReason] = useState(demo ? "Uji tampilan demo" : ""),
    [inherit, setInherit] = useState(false);
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState("");
  const scope = dept + ":" + role;
  const current = data?.current ?? [],
    own = current.find((row) => row.scope === scope);
  const active = effective(current, dept, role);
  const parent = effective(
    current.filter((row) => row.scope !== scope),
    dept,
    role,
  );
  const flags = inherit ? parent.flags : (draft ?? active.flags);
  const diff = featureKeys.filter((k) => flags[k] !== active.flags[k]);
  const changed =
    diff.length > 0 ||
    inherit ||
    (!!draft && scope !== "*:*" && active.scope !== scope);
  const invalid = flags.filters && !flags.navigation && !flags.table;
  function reset() {
    setDraft(undefined);
    setInherit(false);
    setError("");
    setMessage("");
    if (!demo) setReason("");
  }
  async function load(save = false) {
    setBusy(true);
    setError("");
    try {
      const result = await api<Config>(
        "review-settings",
        save
          ? { scope, flags, version: own?.version ?? "0", inherit, reason }
          : undefined,
      );
      setData(result);
      reset();
      if (save)
        setMessage(
          "Pengaturan tersimpan. Tutup pengaturan atau buka ulang buku untuk melihat perubahan.",
        );
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    void load();
  }, []);
  function stage(next: Flags) {
    setDraft(next);
    setInherit(false);
    setMessage("");
    setError("");
  }
  function restore(row: Version) {
    const [d, r] = row.scope.split(":");
    setDept(d);
    setRole(r);
    stage(row.flags);
    setQuery("");
    setMessage(
      "Pratinjau versi " +
        row.version +
        ". Simpan untuk menerbitkan versi baru.",
    );
  }
  const name = (s: string) => {
    const [d, r] = s.split(":");
    return (
      (d === "*" ? "Semua departemen" : d) +
      " · " +
      (r === "*"
        ? "Kedua peran"
        : r === "SECRETARY"
          ? "Sekretaris"
          : "Direktur")
    );
  };
  function option(k: Feature) {
    const [label, hint] = features[k];
    if (
      ![label, hint]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase())
    )
      return null;
    return (
      <label className="v2-toggle" key={k}>
        <span>
          <strong>{label}</strong>
          <small>{hint}</small>
        </span>
        <input
          type="checkbox"
          role="switch"
          aria-label={label}
          checked={flags[k]}
          onChange={(e) => stage({ ...flags, [k]: e.target.checked })}
        />
      </label>
    );
  }
  const options = featureKeys.map(option);
  return (
    <div className="v2-center">
      <div>
        {!demo && <h2>Settings Center</h2>}
        <p>
          {demo
            ? "Simulasi untuk akun demo yang dipilih. Semua penguji akun ini berbagi pengaturan."
            : "Tampilan Sekretaris dan Direktur. Pengaturan yang lebih spesifik tetap berlaku."}
        </p>
        <small>
          Hak akses, audit, verifikasi dan keputusan tetap mengikuti aturan DAT.
        </small>
        {openThemes && (
          <button className="text-sm underline mt-2" onClick={openThemes}>
            Atur tema aplikasi
          </button>
        )}
      </div>
      <div className="tool-tabs">
        <button
          aria-pressed={tab === "display"}
          onClick={() => setTab("display")}
        >
          Tampilan
        </button>
        <button
          aria-pressed={tab === "tools"}
          onClick={() => {
            setTab("tools");
            setOpened(true);
          }}
        >
          Aturan & keputusan
        </button>
        <button
          aria-pressed={tab === "services"}
          onClick={() => setTab("services")}
        >
          Integrasi
        </button>
      </div>
      {tab === "services" && <Integrations />}
      {opened && (
        <div hidden={tab !== "tools"}>
          <ToolEditor director={director} departments={departments} />
        </div>
      )}
      <div hidden={tab !== "display"}>
        {error && (
          <div role="alert">
            {error} <button onClick={() => void load()}>Muat ulang</button>
          </div>
        )}
        {!data ? (
          <p>{busy ? "Memuat pengaturan…" : ""}</p>
        ) : (
          <fieldset disabled={busy}>
            {!demo && (
              <div className="v2-card">
                <div className="v2-pair">
                  <label>
                    Departemen
                    <select
                      value={dept}
                      onChange={(e) => {
                        reset();
                        setDept(e.target.value);
                      }}
                    >
                      <option value="*">Semua departemen</option>
                      {departments.map((d) => (
                        <option value={d.id} key={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Peran
                    <select
                      value={role}
                      onChange={(e) => {
                        reset();
                        setRole(e.target.value);
                      }}
                    >
                      <option value="*">Kedua peran</option>
                      <option value="SECRETARY">Sekretaris</option>
                      <option value="DIRECTOR">Direktur</option>
                    </select>
                  </label>
                </div>
                <small>
                  {active.version === "0"
                    ? "Bawaan · Semua fitur V2 nonaktif"
                    : "Berlaku · " +
                      name(active.scope) +
                      " · v" +
                      active.version}
                </small>
                {scope !== "*:*" && own && !own.inherit && (
                  <button
                    className="secondary"
                    onClick={() => {
                      reset();
                      setInherit(true);
                    }}
                  >
                    Ikuti pengaturan induk
                  </button>
                )}
              </div>
            )}
            <div className="v2-controls">
              <input
                type="search"
                placeholder="Cari fitur"
                aria-label="Cari fitur"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <button className="secondary" onClick={() => stage(enabled)}>
                Aktifkan semua
              </button>
              <button className="secondary" onClick={() => stage(disabled)}>
                Matikan semua
              </button>
            </div>
            <div className="v2-card">
              {options}
              {!options.some(Boolean) && <p>Tidak ada fitur yang cocok.</p>}
            </div>
            {invalid && (
              <p role="alert">
                Aktifkan navigasi atau tabel untuk memakai filter.
              </p>
            )}
            <div className="v2-save">
              <strong>
                {featureKeys.filter((k) => flags[k]).length} dari{" "}
                {featureKeys.length} fitur aktif {changed ? "· Pratinjau" : ""}
              </strong>
              {inherit && <p>Pengaturan cakupan ini akan mengikuti induk.</p>}
              {diff.length > 0 && (
                <small>
                  {diff
                    .map((k) => (flags[k] ? "+ " : "− ") + features[k][0])
                    .join(" · ")}
                </small>
              )}
              {!demo && (
                <label>
                  Alasan perubahan
                  <input
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    maxLength={240}
                    placeholder="Contoh · Uji pembaca PDF untuk tim Keuangan"
                  />
                </label>
              )}
              <div className="row flex-wrap">
                <button
                  className="primary"
                  onClick={() => void load(true)}
                  disabled={!changed || invalid || reason.trim().length < 3}
                >
                  Simpan pengaturan
                </button>
                {changed && (
                  <button className="secondary" onClick={reset}>
                    Batal
                  </button>
                )}
              </div>
              {message && <p role="status">{message}</p>}
            </div>
            {demo && (
              <details>
                <summary>Coba perbandingan</summary>
                <Sample
                  flags={flags.table || flags.navigation ? flags : enabled}
                />
              </details>
            )}
            <details>
              <summary>Riwayat versi · {data.history.length}</summary>
              {!data.history.length && <p>Belum ada perubahan.</p>}
              {data.history.map((row) => (
                <div className="v2-history" key={row.version}>
                  <strong>
                    v{row.version} · {demo ? row.actor : name(row.scope)}
                  </strong>
                  <small>
                    {date(row.at)} · {row.actor} · {row.reason}
                  </small>
                  <p>
                    {row.inherit
                      ? "Mengikuti induk"
                      : featureKeys
                          .filter((k) => row.flags[k])
                          .map((k) => features[k][0])
                          .join(", ") || "Semua nonaktif"}
                  </p>
                  {!row.inherit && (
                    <button className="secondary" onClick={() => restore(row)}>
                      Pratinjau v{row.version}
                    </button>
                  )}
                </div>
              ))}
            </details>
          </fieldset>
        )}
      </div>
    </div>
  );
}
