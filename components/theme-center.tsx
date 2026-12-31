"use client";
import { useEffect, useState } from "react";
import { Gallery } from "./appearance";
import type { Appearance, Preferences } from "../lib/appearance";
import { resolveTheme, type ThemeConfig, type ThemeRule } from "../lib/themes";
import { api, date, errorText } from "../lib/client";

type Config = ThemeConfig & { preferences: Preferences };
export type ThemeActions = {
  preview: (value?: Appearance) => void;
  save: (value: Preferences) => void;
};
const labels = { DEFAULT: "Bawaan", LOCK: "Dikunci", INHERIT: "Ikuti induk" };

export function ThemeCenter({
  departments,
  preview,
  save,
}: ThemeActions & { departments: { id: string; name: string }[] }) {
  const [data, setData] = useState<Config>();
  const [scope, select] = useState("*");
  const [error, fail] = useState("");
  const [busy, lock] = useState(false);
  const [message, notify] = useState("");
  useEffect(() => {
    let current = true;
    api<Config>("theme-settings")
      .then((r) => {
        if (current) setData(r);
      })
      .catch((e) => {
        if (current) fail(errorText(e));
      });
    return () => {
      current = false;
    };
  }, []);
  const local = data?.current.find((r) => r.scope === scope);
  const active = resolveTheme(data?.current ?? [], scope);
  const name = (id: string) =>
    id === "*"
      ? "Seluruh aplikasi"
      : (departments.find((d) => d.id === id)?.name ?? id);
  const overrides =
    data?.current.filter((r) => r.scope !== "*" && r.behavior !== "INHERIT") ??
    [];
  return (
    <section className="theme-center">
      <div className="theme-heading">
        <div>
          <h2>Tema aplikasi</h2>
          <p className="hint">
            Tema aktif · {active?.theme ?? "Corporate"} ·{" "}
            {active ? labels[active.behavior] : "Bawaan DAT"}
            {scope !== "*" &&
              active?.scope !== scope &&
              " · Mengikuti aplikasi"}
          </p>
        </div>
        <label>
          Terapkan untuk
          <select
            disabled={busy || !data}
            value={scope}
            onChange={(e) => {
              select(e.target.value);
              notify("");
              fail("");
            }}
          >
            {["*", ...departments.map((d) => d.id)].map((id) => (
              <option key={id} value={id}>
                {name(id)}
                {overrides.some((r) => r.scope === id) ? " · khusus" : ""}
              </option>
            ))}
          </select>
        </label>
      </div>
      {scope === "*" && overrides.length > 0 && (
        <p className="hint">
          Tetap memakai tema departemen ·{" "}
          {overrides.map((r) => name(r.scope)).join(", ")}
        </p>
      )}
      {!data && !error && <p>Memuat tema…</p>}
      {data && (
        <ThemeForm
          key={scope + ":" + local?.version}
          data={data}
          preview={preview}
          scope={scope}
          local={local}
          busy={busy}
          publish={async (change) => {
            lock(true);
            fail("");
            notify("");
            try {
              const result = await api<Config>("theme-settings", change);
              setData(result);
              save(result.preferences);
              notify(
                "Tema tersimpan untuk " +
                  name(scope) +
                  ". Pengaturan berlaku setelah DAT dimuat ulang.",
              );
            } catch (err) {
              fail(errorText(err));
            } finally {
              lock(false);
            }
          }}
        />
      )}
      {message && <p role="status">{message}</p>}
      {error && <p role="alert">{error}</p>}
      {data && data.history.length > 0 && (
        <details>
          <summary>Riwayat perubahan tema</summary>
          {data.history.map((r) => (
            <div className="theme-event" key={r.version}>
              <strong>
                {name(r.scope)} ·{" "}
                {r.behavior === "INHERIT"
                  ? r.scope === "*"
                    ? "Bawaan DAT"
                    : "Ikuti aplikasi"
                  : r.theme + " · " + labels[r.behavior]}
              </strong>
              <p>{r.reason}</p>
              <small>
                {date(r.at)} · {r.actor} · v{r.version}
              </small>
            </div>
          ))}
        </details>
      )}
    </section>
  );
}
function ThemeForm({
  data,
  scope,
  local,
  busy,
  preview,
  publish,
}: {
  data: Config;
  scope: string;
  local?: ThemeRule;
  busy: boolean;
  preview: ThemeActions["preview"];
  publish: (input: Omit<ThemeRule, "at" | "actor">) => Promise<void>;
}) {
  const global = scope === "*";
  const active = resolveTheme(data.current, scope);
  const fallback = global
    ? "Corporate"
    : (resolveTheme(data.current, "*")?.theme ?? "Corporate");
  const [behavior, setBehavior] = useState(local?.behavior ?? "INHERIT");
  const [theme, setTheme] = useState(active?.theme ?? "Corporate");
  const [reason, setReason] = useState("");
  const selected = behavior === "INHERIT" ? fallback : theme;
  const dirty =
    behavior !== (local?.behavior ?? "INHERIT") ||
    selected !== (active?.theme ?? "Corporate");
  useEffect(() => {
    if (!dirty) return;
    preview({ ...data.preferences.settings, theme: selected, accent: "auto" });
    return () => preview(undefined);
  }, [dirty, selected, preview, data]);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (dirty && !busy)
          void publish({
            version: local?.version ?? "0",
            theme: selected,
            behavior,
            scope,
            reason,
          });
      }}
    >
      <fieldset disabled={busy}>
        <legend>
          {dirty
            ? "Pratinjau · " + selected + " · Belum disimpan"
            : "Pilih tema untuk melihat pratinjau"}
        </legend>
        <Gallery
          value={selected}
          choose={(t) => {
            setTheme(t);
            if (behavior === "INHERIT") setBehavior("DEFAULT");
          }}
        />
        <div className="theme-options">
          <label>
            Kebijakan tema
            <select
              value={behavior}
              onChange={(e) =>
                setBehavior(e.target.value as ThemeRule["behavior"])
              }
            >
              <option value="DEFAULT">Bawaan · boleh diganti</option>
              <option value="LOCK">Kunci tema dan aksen</option>
              <option value="INHERIT">
                {global ? "Kembali ke bawaan DAT" : "Ikuti tema aplikasi"} ·{" "}
                {fallback}
              </option>
            </select>
          </label>
          <label>
            Alasan perubahan
            <input
              value={reason}
              placeholder="Contoh, penyesuaian identitas perusahaan"
              minLength={3}
              maxLength={240}
              required
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
        </div>
        <p className="hint">
          {behavior === "LOCK"
            ? "Pilihan pribadi tetap disimpan. Kecerahan, huruf, dan gerakan tetap bisa diatur pengguna."
            : behavior === "DEFAULT"
              ? "Tema bawaan berlaku bagi akun yang belum memilih tema pribadi."
              : "Pengaturan khusus untuk cakupan ini akan dihapus."}
        </p>
        <div className="theme-actions">
          <button
            type="button"
            className="secondary"
            disabled={!dirty && !reason}
            onClick={() => {
              setTheme(active?.theme ?? "Corporate");
              setBehavior(local?.behavior ?? "INHERIT");
              setReason("");
            }}
          >
            Batal
          </button>
          <button
            className="primary"
            disabled={!dirty || reason.trim().length < 3}
          >
            {busy ? "Menyimpan…" : "Simpan tema"}
          </button>
        </div>
      </fieldset>
    </form>
  );
}
