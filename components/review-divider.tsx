"use client";
import { useLayoutEffect, useRef, useState } from "react";

export function ReviewDivider({
  user,
  narrow,
}: {
  user: string;
  narrow: boolean;
}) {
  const key = "dat:review:width:" + user + (narrow ? ":compact" : ":wide");
  const handle = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; start: number; width: number } | null>(
    null,
  );
  const [available, setAvailable] = useState(() => window.innerWidth);
  const [preferred, setPreferred] = useState<number | null>(() => {
    try {
      const width = Number(localStorage.getItem(key));
      if (Number.isFinite(width) && width > 0) return width;
    } catch {}
    return null;
  });
  const max = Math.max(
    0,
    Math.floor(
      narrow ? available * 0.96 : Math.min(available * 0.6, available - 520),
    ),
  );
  const min = Math.min(max, 320);
  const clamp = (w: number) => Math.max(min, Math.min(max, Math.round(w)));
  const standard = narrow
    ? 400
    : Math.min(445, Math.max(340, available * 0.29));
  const width = clamp(preferred ?? standard);

  useLayoutEffect(() => {
    const desk = handle.current!.parentElement!;
    const measure = () => setAvailable(desk.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(desk);
    return () => {
      observer.disconnect();
      desk.style.removeProperty("--panel-width");
    };
  }, []);
  // Only the divider rerenders while dragging. The books track their own scroll anchors.
  useLayoutEffect(() => {
    const desk = handle.current!.parentElement!;
    desk.style.setProperty("--panel-width", width + "px");
  }, [width]);

  function commit(next: number | null) {
    setPreferred(next);
    try {
      if (next === null) localStorage.removeItem(key);
      else localStorage.setItem(key, String(next));
    } catch {}
  }

  return (
    <div
      ref={handle}
      className="review-divider"
      hidden={min === max}
      role="separator"
      aria-orientation="vertical"
      aria-label="Lebar AI Review"
      aria-controls="director-panel"
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={width}
      aria-valuetext={width + " piksel"}
      tabIndex={0}
      title="Seret untuk mengatur lebar AI Review. Klik dua kali untuk mengembalikan ukuran awal."
      onDoubleClick={() => commit(null)}
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0 || drag.current) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { id: e.pointerId, start: e.clientX, width };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (d?.id === e.pointerId)
          setPreferred(clamp(d.width + d.start - e.clientX));
      }}
      onPointerUp={(e) => {
        const d = drag.current;
        if (d?.id !== e.pointerId) return;
        drag.current = null;
        if (e.clientX !== d.start) commit(clamp(d.width + d.start - e.clientX));
        else setPreferred(d.width);
      }}
      onLostPointerCapture={(e) => {
        if (drag.current?.id === e.pointerId) {
          setPreferred(drag.current.width);
          drag.current = null;
        }
      }}
      onKeyDown={(e) => {
        const step = e.shiftKey ? 64 : 16;
        switch (e.key) {
          case "ArrowLeft":
            commit(clamp(width + step));
            break;
          case "ArrowRight":
            commit(clamp(width - step));
            break;
          case "Home":
            commit(min);
            break;
          case "End":
            commit(max);
            break;
          case "Enter":
            commit(null);
            break;
          default:
            return;
        }
        e.preventDefault();
        e.stopPropagation();
      }}
    />
  );
}
