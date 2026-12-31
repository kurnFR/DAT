"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ChartColumn,
  ChevronLeft,
  ChevronRight,
  FileText,
  FolderOpen,
  Inbox,
  Palette,
  Search,
  Settings2,
} from "lucide-react";
import { label, type Item } from "../lib/client";
import { Sheet } from "./ui/dialog";

export function Cakrawala({
  user,
  dashboard,
  inbox,
  drafts,
  items,
  navigate,
  open,
  appearance,
  settings,
}: {
  user: string;
  dashboard: boolean;
  inbox: boolean;
  drafts: boolean;
  items: Item[];
  navigate: (tab: string) => void;
  open: (id: string) => void;
  appearance: () => void;
  settings?: () => void;
}) {
  const storage = "dat:cakrawala:" + user;
  const [compact, collapse] = useState(() => {
    try {
      return localStorage.getItem(storage) === "compact";
    } catch {
      return false;
    }
  });
  const [width, resize] = useState(() => {
    try {
      const saved = Number(localStorage.getItem(storage + ":width"));
      if (saved >= 224 && saved <= 360) return saved;
    } catch {}
    return 264;
  });
  useLayoutEffect(() => {
    document.body.style.setProperty("--sky-width", width + "px");
    return () => {
      document.body.style.removeProperty("--sky-width");
    };
  }, [width]);
  const [query, search] = useState<string>();
  const field = useRef<HTMLInputElement>(null);
  const drag = useRef<{ id: number; x: number; width: number } | null>(null);
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (
        !(e.ctrlKey || e.metaKey) ||
        e.altKey ||
        e.shiftKey ||
        e.key.toLowerCase() !== "k" ||
        e.isComposing ||
        document.querySelector('[role="dialog"],[role="alertdialog"]')
      )
        return;
      e.preventDefault();
      search("");
    }
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, []);
  const opened = query !== undefined;
  useEffect(() => {
    if (!opened) return;
    const id = requestAnimationFrame(() => field.current?.focus());
    return () => cancelAnimationFrame(id);
  }, [opened]);

  function changeWidth(n: number, save = false) {
    const next = Math.max(224, Math.min(360, Math.round(n)));
    resize(next);
    if (save)
      try {
        localStorage.setItem(storage + ":width", String(next));
      } catch {}
  }
  const needle = query?.trim().toLowerCase() ?? "";
  const links = [
    {
      name: "Dashboard",
      icon: ChartColumn,
      allowed: dashboard,
      run: () => navigate("dashboard"),
    },
    {
      name: "Kotak masuk",
      icon: Inbox,
      allowed: inbox,
      run: () => navigate("inbox"),
    },
    {
      name: "Draf saya",
      icon: FolderOpen,
      allowed: drafts,
      run: () => navigate("draft"),
    },
    { name: "Tampilan", icon: Palette, allowed: true, run: appearance },
    {
      name: "Settings Center",
      icon: Settings2,
      allowed: !!settings,
      run: () => settings?.(),
    },
  ].filter((l) => l.allowed && l.name.toLowerCase().includes(needle));
  const results =
    inbox && needle
      ? items.filter((item) =>
          [item.title, item.number, item.owner, label(item)]
            .join(" ")
            .toLowerCase()
            .includes(needle),
        )
      : [];
  function choose(run: () => void) {
    search(undefined);
    run();
  }
  return (
    <>
      <div className="sky-controls" data-compact={compact}>
        <button
          className="sky-search"
          aria-label="Cari menu dan proposal"
          title="Cari menu dan proposal (Ctrl + K)"
          aria-keyshortcuts="Control+K Meta+K"
          onClick={() => search("")}
        >
          <Search size={18} />
          <span>Cari menu</span>
          <kbd>Ctrl K</kbd>
        </button>
        <button
          className="sky-collapse"
          aria-expanded={!compact}
          aria-label={compact ? "Perluas navigasi" : "Ciutkan navigasi"}
          title={compact ? "Perluas navigasi" : "Ciutkan navigasi"}
          onClick={() => {
            collapse(!compact);
            try {
              localStorage.setItem(storage, compact ? "open" : "compact");
            } catch {}
          }}
        >
          {compact ? <ChevronRight /> : <ChevronLeft />}
        </button>
      </div>
      {!compact && (
        <div
          className="sky-divider"
          role="separator"
          aria-orientation="vertical"
          aria-label="Lebar navigasi"
          tabIndex={0}
          aria-valuemin={224}
          aria-valuemax={360}
          aria-valuenow={width}
          title="Seret untuk mengatur lebar navigasi. Klik dua kali untuk ukuran awal."
          onDoubleClick={() => changeWidth(264, true)}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") changeWidth(width - 16, true);
            else if (e.key === "ArrowRight") changeWidth(width + 16, true);
            else if (e.key === "Enter") changeWidth(264, true);
            else return;
            e.preventDefault();
          }}
          onPointerDown={(e) => {
            if (!e.isPrimary || e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { id: e.pointerId, x: e.clientX, width };
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (d?.id === e.pointerId) changeWidth(d.width + e.clientX - d.x);
          }}
          onPointerUp={(e) => {
            const d = drag.current;
            if (d?.id !== e.pointerId) return;
            drag.current = null;
            changeWidth(d.width + e.clientX - d.x, true);
          }}
          onLostPointerCapture={() => {
            if (drag.current) resize(drag.current.width);
            drag.current = null;
          }}
        />
      )}
      {opened && (
        <Sheet
          className="sky-finder"
          title="Cari menu dan proposal"
          subtitle="DAT · Pencarian cepat"
          close={() => search(undefined)}
        >
          <input
            ref={field}
            aria-label="Kata pencarian"
            placeholder={
              inbox ? "Nama menu, nomor, judul, atau PIC" : "Nama menu"
            }
            value={query}
            onChange={(e) => search(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
              e.preventDefault();
              if (links.length) choose(links[0].run);
              else if (results.length) choose(() => open(results[0].id));
            }}
          />
          {links.map(({ name, icon: Icon, run }) => (
            <button key={name} onClick={() => choose(run)}>
              <Icon />
              {name}
              <ChevronRight />
            </button>
          ))}
          {results.length > 0 && <h3>Proposal ({results.length})</h3>}
          {results.map((item) => (
            <button key={item.id} onClick={() => choose(() => open(item.id))}>
              <FileText />
              <span>
                {item.title}
                <small>
                  {label(item)} · {item.number} · {item.owner}
                </small>
              </span>
              <ChevronRight />
            </button>
          ))}
          {!links.length && !results.length && (
            <p role="status">Tidak ada hasil pencarian.</p>
          )}
        </Sheet>
      )}
    </>
  );
}
