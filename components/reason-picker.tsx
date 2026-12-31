"use client";
import { useState } from "react";
import type { Item } from "../lib/client";
import { reasons, type Purpose } from "../lib/reasons";

export function ReasonPicker({
  item,
  purpose,
  selected,
  apply,
  hasText,
  disabled,
}: {
  item: Item;
  purpose: Purpose;
  selected?: string;
  apply: (text: string, id: string) => void;
  hasText: boolean;
  disabled?: boolean;
}) {
  const [filter, setFilter] = useState(""),
    [choice, setChoice] = useState(""),
    [extra, setExtra] = useState("");
  if (!item.templatesEnabled) return null;
  const options = reasons.filter(
    (r) =>
      r.purpose === purpose &&
      (r.name + " " + r.text)
        .toLowerCase()
        .includes(filter.trim().toLowerCase()),
  );
  const chosen = options.find((r) => r.id === choice) ?? options[0];
  const needs = chosen?.text.includes("{{rincian}}");
  const draft = chosen?.text
    .replace("{nomor}", () => item.number)
    .replace("{revisi}", String(item.revision_no))
    .replace("{{rincian}}", () => extra.trim() || "…");
  const saved = reasons.find((r) => r.id === selected);
  return (
    <details className="reason-picker">
      <summary>{saved ? "Templat · " + saved.name : "Pilih templat"}</summary>
      <fieldset disabled={disabled}>
        <input
          type="search"
          aria-label="Cari templat"
          placeholder="Cari templat"
          value={filter}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.preventDefault();
          }}
          onChange={(e) => {
            setFilter(e.target.value);
            setExtra("");
          }}
        />
        {chosen ? (
          <>
            <select
              aria-label="Jenis templat"
              value={chosen.id}
              onChange={(e) => {
                setChoice(e.target.value);
                setExtra("");
              }}
            >
              {options.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
            {needs && (
              <input
                placeholder="Lengkapi rincian"
                aria-label="Rincian templat"
                maxLength={220}
                value={extra}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.preventDefault();
                }}
                onChange={(e) => setExtra(e.target.value)}
              />
            )}
            <p>{draft}</p>
            <button
              type="button"
              className="secondary"
              disabled={needs && !extra.trim()}
              onClick={(e) => {
                apply(draft, chosen.id);
                const root = e.currentTarget.closest("details")!;
                root.open = false;
                root.parentElement?.querySelector("textarea")?.focus();
              }}
            >
              {hasText ? "Ganti isi draf" : "Gunakan templat"}
            </button>
          </>
        ) : (
          <small>Templat tidak ditemukan.</small>
        )}
      </fieldset>
    </details>
  );
}
