"use client";
import { useEffect, useState } from "react";
import { LockKeyhole, Check } from "lucide-react";
import { type Appearance, type Preferences } from "../lib/appearance";
import { api, errorText } from "../lib/client";
import { Sheet } from "./ui/dialog";

import { themes, type Theme } from "../lib/themes";

const captions: Record<Theme, string> = {
  Apple: "Gaya sistem netral untuk iPhone, iPad dan Mac",
  Cakrawala: "Menu biru lipat dan kepala halaman toska",
  Indigo: "Kartu terpisah dan tabel bergaris",
  Marina: "Navigasi biru laut dan aksen toska",
  Orchid: "Menu atas dan kartu bergradasi",
  Corporate: "Biru bisnis",
  Midnight: "Biru malam",
  Ocean: "Biru samudra",
  Emerald: "Hijau zamrud",
  Violet: "Ungu klasik",
  Minimal: "Abu monokrom",
};
export function Gallery({
  value,
  choose,
}: {
  value: Theme;
  choose: (t: Theme) => void;
}) {
  return (
    <div className="theme-gallery">
      {themes.map((t) => (
        <button
          key={t}
          type="button"
          aria-label={t}
          title={captions[t]}
          data-theme={t}
          aria-pressed={t === value}
          onClick={() => choose(t)}
        >
          <i className="theme-mini" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
            <i />
          </i>
          <strong>
            {t}
            {t === value && <Check />}
          </strong>
          <small>{captions[t]}</small>
        </button>
      ))}
    </div>
  );
}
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
  preview,
  save,
  close,
}: {
  initial: Preferences;
  preview: (settings?: Appearance) => void;
  save: (v: Preferences) => void;
  close: () => void;
}) {
  const [value, set] = useState(initial.settings),
    [busy, lock] = useState(false),
    [error, fail] = useState("");
  const [personal, setPersonal] = useState(!!initial.personalTheme);
  useEffect(() => {
    preview(value);
    return () => preview(undefined);
  }, [value, preview]);
  const frozen = (key: keyof Appearance) => Object.hasOwn(initial.locks, key);
  return (
    <Sheet
      title="Tampilan"
      subtitle={"Tema aktif · " + initial.settings.theme}
      close={close}
    >
      <p className="hint">
        {frozen("theme")
          ? "Tema dikunci Administrator. Anda tetap bisa mengatur kecerahan."
          : "Perubahan hanya berlaku untuk akun ini. Tutup tanpa menyimpan untuk membatalkan."}
      </p>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          lock(true);
          try {
            const diff: Record<string, string | null> = Object.fromEntries(
              Object.entries(value).filter(
                ([k, v]) =>
                  !frozen(k as keyof Appearance) &&
                  v !== initial.settings[k as keyof Appearance],
              ),
            );
            if (!frozen("theme") && personal !== !!initial.personalTheme)
              diff.theme = personal ? value.theme : null;
            save(await api<Preferences>("preferences", diff));
          } catch (err) {
            fail(errorText(err));
          } finally {
            lock(false);
          }
        }}
      >
        <fieldset disabled={frozen("theme")}>
          <legend aria-live="polite">
            {frozen("theme") ? "Dikunci" : "Pratinjau"} · {value.theme}
          </legend>
          <Gallery
            value={value.theme}
            choose={(theme) => {
              set({ ...value, theme });
              setPersonal(true);
            }}
          />
          {!frozen("theme") && initial.defaultTheme && (
            <button
              type="button"
              className="secondary w-full mt-3"
              disabled={!personal}
              onClick={() => {
                set({ ...value, theme: initial.defaultTheme! });
                setPersonal(false);
              }}
            >
              Ikuti bawaan · {initial.defaultTheme}
            </button>
          )}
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
          {busy ? "Menyimpan…" : "Simpan tampilan"}
        </button>
      </form>
    </Sheet>
  );
}
