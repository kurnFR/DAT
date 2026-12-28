"use client";
import { useEffect, useState } from "react";
import { LockKeyhole, Check } from "lucide-react";
import { type Appearance, type Preferences } from "../lib/appearance";
import { api, errorText } from "../lib/client";
import { Sheet } from "./ui/dialog";

const themes = [
  "Corporate",
  "Midnight",
  "Ocean",
  "Emerald",
  "Violet",
  "Minimal",
] as const;
const options = {
  mode: [
    "Kecerahan",
    { light: "Terang", dark: "Gelap", system: "Ikuti sistem" },
  ],
  accent: [
    "Aksen",
    { auto: "Sesuai tema", teal: "Toska", indigo: "Nila", amber: "Amber" },
  ],
  font: ["Huruf", { system: "Sistem", humanist: "Humanis", serif: "Serif" }],
  density: ["Kerapatan", { roomy: "Lapang", compact: "Ringkas" }],
  sidebar: ["Navigasi dashboard", { open: "Ikon dan teks", compact: "Ikon" }],
  motion: ["Animasi", { system: "Ikuti sistem", reduced: "Kurangi gerakan" }],
} as const;
export function useAppearance(value?: Appearance) {
  useEffect(() => {
    if (!value) return;
    const root = document.documentElement;
    const scheme = matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      Object.assign(root.dataset, value);
      root.dataset.dark = String(
        value.mode === "dark" || (value.mode === "system" && scheme.matches),
      );
    };
    apply();
    scheme.addEventListener("change", apply);
    return () => {
      scheme.removeEventListener("change", apply);
      for (const key of [...Object.keys(value), "dark"])
        delete root.dataset[key];
    };
  }, [value]);
}
export function AppearancePanel({
  initial,
  save,
  close,
}: {
  initial: Preferences;
  save: (v: Preferences) => void;
  close: () => void;
}) {
  const [value, set] = useState(initial.settings),
    [busy, lock] = useState(false),
    [error, fail] = useState("");
  const frozen = (key: keyof Appearance) => Object.hasOwn(initial.locks, key);
  return (
    <Sheet title="Tampilan" subtitle="Preferensi akun" close={close}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          lock(true);
          try {
            const diff = Object.fromEntries(
              Object.entries(value).filter(
                ([k, v]) =>
                  !frozen(k as keyof Appearance) &&
                  v !== initial.settings[k as keyof Appearance],
              ),
            );
            save(await api<Preferences>("preferences", diff));
          } catch (err) {
            fail(errorText(err));
          } finally {
            lock(false);
          }
        }}
      >
        <fieldset disabled={frozen("theme")}>
          <legend>Tema {frozen("theme") && " · Dikunci"}</legend>
          <div className="skins">
            {themes.map((t) => (
              <button
                type="button"
                key={t}
                data-theme={t}
                aria-pressed={value.theme === t}
                onClick={() => set({ ...value, theme: t })}
              >
                <span />
                {t}
                {value.theme === t && <Check />}
              </button>
            ))}
          </div>
        </fieldset>
        {(Object.keys(options) as (keyof typeof options)[]).map((key) => {
          const [title, values] = options[key];
          return (
            <label key={key}>
              <span className="row">
                {title}
                {frozen(key) && (
                  <>
                    <LockKeyhole />
                    Dikunci admin
                  </>
                )}
              </span>
              <select
                aria-label={title}
                disabled={frozen(key)}
                value={value[key]}
                onChange={(e) => set({ ...value, [key]: e.target.value })}
              >
                {Object.entries(values).map(([v, text]) => (
                  <option key={v} value={v}>
                    {text}
                  </option>
                ))}
              </select>
            </label>
          );
        })}
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy}>
          Simpan tampilan
        </button>
      </form>
    </Sheet>
  );
}
