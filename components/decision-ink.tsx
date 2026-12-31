"use client";
import { useState, type PointerEvent } from "react";
import { type Stroke, type Signing, validInk } from "../lib/review-tools";
import { StampPreview } from "./tool-editor";

export function DecisionInk({
  policy,
  ink,
  change,
  busy,
}: {
  policy: Signing;
  ink: Stroke[];
  change: (next: Stroke[]) => void;
  busy: boolean;
}) {
  const [stroke, draw] = useState<Stroke>([]),
    [redo, setRedo] = useState<Stroke[]>([]);
  function point(e: PointerEvent<SVGSVGElement>): [number, number] {
    const r = e.currentTarget.getBoundingClientRect(),
      unit = (n: number) =>
        Math.min(1, Math.max(0, Math.round(n * 10000) / 10000));
    return [
      unit((e.clientX - r.left) / r.width),
      unit((e.clientY - r.top) / r.height),
    ];
  }
  const { seal } = policy;
  return (
    <div className="decision-ink">
      <div className="stamp-sample">
        <StampPreview seal={seal} />
      </div>
      {seal.pad && (
        <>
          <strong>
            Tanda tangan keputusan · {seal.required ? "Wajib" : "Opsional"}
          </strong>
          <small>
            Gunakan coretan uji. Tanda ini akan terlihat pada PDF bukti internal
            setelah Anda memilih Ya.
          </small>
          <svg
            role="img"
            aria-label="Pad tanda tangan keputusan"
            viewBox="0 0 300 120"
            preserveAspectRatio="none"
            onPointerDown={(e) => {
              if (!e.isPrimary || e.button !== 0 || busy || ink.length >= 16)
                return;
              e.currentTarget.setPointerCapture(e.pointerId);
              draw([point(e)]);
            }}
            onPointerMove={(e) => {
              if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
              const p = point(e);
              draw((s) => (s.length && s.length < 399 ? [...s, p] : s));
            }}
            onPointerUp={(e) => {
              if (
                !e.currentTarget.hasPointerCapture(e.pointerId) ||
                !stroke.length
              )
                return;
              const path = [...stroke, point(e)];
              if (path.length >= 3) {
                change([...ink, path]);
                setRedo([]);
              }
              draw([]);
            }}
            onLostPointerCapture={() => draw([])}
            onPointerCancel={() => draw([])}
          >
            {[...ink, stroke].map((path, i) => (
              <polyline
                key={i}
                points={path
                  .map(([x, y]) => [x * 300, y * 120].join(","))
                  .join(" ")}
                fill="none"
                stroke="#122947"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
          </svg>
          <div className="row">
            <button
              disabled={busy || !ink.length}
              onClick={() => {
                setRedo([...redo, ink.at(-1)!]);
                change(ink.slice(0, -1));
              }}
            >
              Urungkan garis
            </button>
            <button
              disabled={busy || !redo.length}
              onClick={() => {
                change([...ink, redo.at(-1)!]);
                setRedo(redo.slice(0, -1));
              }}
            >
              Ulangi garis
            </button>
            <button
              disabled={busy || !ink.length}
              onClick={() => {
                change([]);
                setRedo([]);
              }}
            >
              Hapus semua
            </button>
          </div>
          <small>
            {!validInk(ink) && (ink.length || seal.required)
              ? "Gambar tanda tangan untuk melanjutkan."
              : "Bukti internal · Konfigurasi v" + policy.version}
          </small>
        </>
      )}
    </div>
  );
}
