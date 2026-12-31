"use client";
import { useState, useEffect } from "react";
import { SlidersHorizontal, Star, Clock3, BookOpen } from "lucide-react";
import { api, date, errorText, type State, type Item } from "../lib/client";
import {
  defaults,
  timing,
  stages,
  type Filters,
  type Worklist,
  type Personal,
} from "../lib/queue";

export function useClock(time?: number) {
  const [tick, setTick] = useState({ base: 0, now: 0 });
  useEffect(() => {
    if (!time) return;
    const start = performance.now();
    const id = setInterval(
      () => setTick({ base: time, now: time + performance.now() - start }),
      30000,
    );
    return () => clearInterval(id);
  }, [time]);
  return time === tick.base ? tick.now : (time ?? 0);
}

function useKeys(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    function key(e: KeyboardEvent) {
      if (
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey ||
        e.defaultPrevented ||
        e.isComposing ||
        document.querySelector('[role="dialog"],[role="alertdialog"]')
      )
        return;
      if (
        !(e.target instanceof HTMLElement) ||
        e.target.closest(
          "input,textarea,select,[contenteditable],summary,[role=textbox]",
        )
      )
        return;
      if (e.key === "/") {
        e.preventDefault();
        document
          .querySelector<HTMLInputElement>(".messages .search input")
          ?.focus();
      }
      if (!["j", "k"].includes(e.key)) return;
      const rows = Array.from(
        document.querySelectorAll<HTMLButtonElement>(".messages button.record"),
      );
      if (!rows.length) return;
      const index = rows.indexOf(document.activeElement as HTMLButtonElement);
      const next =
        e.key === "j"
          ? Math.min(index + 1, rows.length - 1)
          : index === -1
            ? rows.length - 1
            : Math.max(index - 1, 0);
      e.preventDefault();
      rows[next].focus({ preventScroll: true });
      rows[next].scrollIntoView({ block: "center" });
    }
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [enabled]);
}

export function QueueBar({
  work,
  items,
  user,
  filters,
  update,
  save,
  now,
  count,
}: {
  work: Worklist;
  items: Item[];
  user: State["user"];
  filters: Filters;
  update: (f: Filters) => void;
  save: (p: Personal) => void;
  now: number;
  count: number;
}) {
  const personal = work.personal;
  const [show, toggle] = useState(false),
    [name, setName] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [pendingKeys, setPendingKeys] = useState<boolean>();
  const shortcuts = pendingKeys ?? !!personal?.shortcuts;
  useKeys(shortcuts);
  if (!personal && !work.sla && !work.tracking) return null;
  const saved = personal?.views ?? [];
  const match = saved.find(
    (v) => v.name.toLowerCase() === name.trim().toLowerCase(),
  );
  const due = (tag: string) =>
    items.filter((i) => timing(work.clocks[i.revision], now) === tag).length;
  const apply = (f: Filters) =>
    update({
      ...f,
      ...(!work.sla
        ? {
            timing: "all" as const,
            order: f.order === "deadline" ? ("new" as const) : f.order,
          }
        : {}),
      ...(!work.tracking ? { opened: "all" as const } : {}),
    });
  async function change(
    fields:
      | { action: "SHORTCUTS"; enabled: boolean }
      | { action: "REMOVE"; name: string }
      | { action: "SAVE"; name: string; replace: boolean; filters: Filters },
  ) {
    if (!personal || busy) return;
    setBusy(true);
    setError("");
    try {
      const next = await api<Personal>("inbox/views", {
        ...fields,
        version: personal.version,
        actor: user.id,
        role: user.role,
        dept: user.dept,
      });
      save(next);
      if (fields.action !== "SHORTCUTS") setName("");
    } catch (e) {
      setError(errorText(e));
    } finally {
      setPendingKeys(undefined);
      setBusy(false);
    }
  }
  function menu(
    key: keyof Filters,
    title: string,
    choices: Record<string, string>,
  ) {
    return (
      <label>
        {title}
        <select
          value={filters[key]}
          onChange={(e) => update({ ...filters, [key]: e.target.value })}
        >
          {Object.entries(choices).map(([id, text]) => (
            <option key={id} value={id}>
              {text}
            </option>
          ))}
          {!Object.hasOwn(choices, filters[key]) && (
            <option value={filters[key]}>Pilihan tidak tersedia</option>
          )}
        </select>
      </label>
    );
  }
  const active = Object.keys(defaults).filter(
    (k) => filters[k as keyof Filters] !== defaults[k as keyof Filters],
  ).length;
  return (
    <section className="queue" aria-label="Antrean saya">
      <div className="queue-strip">
        <button
          data-guide="queue"
          aria-expanded={show}
          onClick={() => toggle(!show)}
        >
          <SlidersHorizontal />
          {personal ? "Filter & favorit" : "Filter antrean"}
          {active ? " · " + active : ""}
        </button>
        {work.sla &&
          (["late", "soon"] as const).map((t) => (
            <button
              key={t}
              data-urgency={due(t) > 0 ? t : "none"}
              className={
                !show && due(t) === 0 && filters.timing !== t
                  ? "empty-sla"
                  : undefined
              }
              aria-pressed={filters.timing === t}
              onClick={() =>
                update({ ...filters, timing: filters.timing === t ? "all" : t })
              }
            >
              {t === "late" ? "Terlambat" : "Mendekati SLA"} <b>{due(t)}</b>
            </button>
          ))}
        {!!active && (
          <button
            onClick={() => {
              update(defaults);
              setName("");
            }}
          >
            Atur ulang · {count} hasil
          </button>
        )}
      </div>
      {!!saved.length && (
        <div className="queue-strip favorites">
          {saved.map((v) => (
            <button
              key={v.name}
              onClick={() => {
                apply(v.filters);
                setName(v.name);
                setError("");
              }}
            >
              <Star />
              {v.name}
            </button>
          ))}
        </div>
      )}
      {show && (
        <div className="queue-panel">
          <div className="queue-select">
            {personal && (
              <>
                {menu("stage", "Tahap", stages)}
                {menu("category", "Kategori", {
                  "": "Semua kategori",
                  ...Object.fromEntries(
                    items.map((i) => [i.category, i.category]),
                  ),
                })}
                {menu("pic", "PIC", {
                  "": "Semua PIC",
                  ...Object.fromEntries(items.map((i) => [i.pic, i.owner])),
                })}
                {menu("order", "Urutan", {
                  new: "Terbaru",
                  old: "Terlama",
                  ...(work.sla ? { deadline: "Tenggat terdekat" } : {}),
                })}
              </>
            )}
            {work.tracking &&
              menu("opened", "Akses Direktur", {
                all: "Semua buku",
                yes: "Buku dibuka",
                no: "Belum tercatat setelah diteruskan",
              })}
            {work.sla &&
              menu("timing", "SLA", {
                all: "Semua waktu",
                soon: "Mendekati SLA",
                late: "Terlambat",
              })}
          </div>
          {work.sla && (
            <small>
              SLA berjalan dari penerimaan Sekretaris sampai publikasi, termasuk
              saat Hold. Peringatan tampil ketika waktu tersisa 20% atau kurang.
              Muat ulang untuk memeriksa perubahan status.
            </small>
          )}
          {personal && (
            <>
              <div className="queue-save">
                <input
                  aria-label="Nama favorit"
                  maxLength={48}
                  placeholder="Nama favorit"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setError("");
                  }}
                />
                <button
                  className="secondary"
                  disabled={busy || !name.trim() || filters.search.length > 160}
                  onClick={() =>
                    void change({
                      action: "SAVE",
                      name,
                      filters,
                      replace: !!match,
                    })
                  }
                >
                  {match ? "Perbarui favorit" : "Simpan favorit"}
                </button>
                {match && (
                  <button
                    disabled={busy}
                    onClick={() => void change({ action: "REMOVE", name })}
                  >
                    Hapus favorit
                  </button>
                )}
              </div>
              <small>
                Favorit menyimpan pencarian, status, jalur dan filter di akun
                ini. Penguji yang memakai akun demo yang sama dapat melihat
                favoritnya.
                {filters.search.length > 160
                  ? " Batasi pencarian hingga 160 karakter untuk menyimpan."
                  : ""}
              </small>
              <label className="row">
                <input
                  type="checkbox"
                  checked={shortcuts}
                  disabled={busy}
                  onChange={(e) => {
                    setPendingKeys(e.target.checked);
                    void change({
                      action: "SHORTCUTS",
                      enabled: e.target.checked,
                    });
                  }}
                />
                Pintasan keyboard
              </label>
              <small>
                <kbd>/</kbd> Cari · <kbd>J</kbd> Berikutnya · <kbd>K</kbd>{" "}
                Sebelumnya · <kbd>Enter</kbd> Buka baris terpilih
              </small>
              {error && <p role="alert">{error}</p>}
            </>
          )}
        </div>
      )}
    </section>
  );
}

export function QueueInfo({
  work,
  item,
  now,
}: {
  work: Worklist;
  item: Item;
  now: number;
}) {
  const c = work.clocks[item.revision];
  const status = timing(c, now);
  if (!status && !(work.tracking && item.forwarded)) return null;
  const delta = c?.deadline ? Date.parse(c.deadline) - now : 0;
  const minutes = Math.ceil(Math.abs(delta) / 60000);
  const span =
    minutes >= 60
      ? Math.floor(minutes / 60) + " jam " + (minutes % 60) + " mnt"
      : minutes + " mnt";
  return (
    <span className="queue-info">
      {work.tracking && item.forwarded && (
        <small>
          <BookOpen />
          {c?.opened
            ? "Dibuka Direktur · " + date(c.opened)
            : "Akses Direktur belum tercatat"}
        </small>
      )}
      {status && c.deadline && (
        <small
          data-urgency={status}
          title={"Tenggat SLA · " + date(c.deadline)}
        >
          <Clock3 />
          {status === "late"
            ? "Terlambat "
            : status === "soon"
              ? "Mendekati SLA · sisa "
              : "SLA · sisa "}
          {span}
        </small>
      )}
    </span>
  );
}
