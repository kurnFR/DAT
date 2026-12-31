"use client";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import type { Snippet } from "../lib/assistance";

type Props = {
  original?: boolean;
  scroller: RefObject<HTMLDivElement | null>;
  continuous: boolean;
  drawingPage?: number;
  pages: number;
  page: number;
  zoom: number;
  jump?: { page: number; line?: Snippet };
  onPage: (n: number) => void;
  load: (n: number, signal: AbortSignal) => Promise<string>;
  onReady: (n: number) => void;
  overlay: (page: number) => ReactNode;
};

function Folio({
  number,
  original,
  load,
  onReady,
  overlay,
}: Pick<Props, "original" | "load" | "onReady" | "overlay"> & {
  number: number;
}) {
  const [image, setImage] = useState("");
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let url = "";
    load(number, controller.signal)
      .then((path) => {
        if (controller.signal.aborted) URL.revokeObjectURL(path);
        else {
          url = path;
          setImage(path);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [number, retry]);
  if (failed)
    return (
      <p role="alert">
        Halaman {number} tidak tersedia.{" "}
        {original
          ? "Periksa akses versi sebelumnya."
          : "Unduh buku untuk pemeriksaan manual."}{" "}
        <button
          onClick={() => {
            setImage("");
            setFailed(false);
            setRetry((n) => n + 1);
          }}
        >
          Coba lagi
        </button>
      </p>
    );
  if (!image) return <p>Memuat halaman {number}…</p>;
  return (
    <>
      <img
        src={image}
        alt={(original ? "Original halaman " : "Buku halaman ") + number}
        draggable={false}
        onLoad={(e) => {
          const img = e.currentTarget;
          img.parentElement!.style.aspectRatio = String(
            img.naturalWidth / img.naturalHeight,
          );
          onReady(number);
        }}
        onError={() => setFailed(true)}
      />
      {overlay(number)}
    </>
  );
}

// Keep page slots stable, but only decode the visible sheets and their neighbours.
// The original book, hash and access checks stay on the existing PAGE endpoint.
export function BookPages({
  scroller,
  continuous,
  drawingPage,
  pages,
  page,
  zoom,
  jump,
  onPage,
  ...folio
}: Props) {
  const [range, setRange] = useState([page - 1, page + 1]);
  const syncPosition = useRef<(() => void) | null>(null);
  const position = useRef({ number: page, fraction: 0 });
  useLayoutEffect(() => {
    const root = scroller.current!;
    if (!continuous) {
      root.scrollTo(0, 0);
      return;
    }
    const sheets = Array.from(root.children) as HTMLElement[];
    // Recalculate offsets only on resize, not on every scroll event.
    let offsets: number[] = [];

    function track() {
      const y = root.scrollTop;
      const first = Math.max(
        0,
        offsets.findLastIndex((top) => top <= y + 1),
      );
      const last = Math.max(
        first,
        offsets.findLastIndex((top) => top < y + root.clientHeight),
      );
      const current =
        y + root.clientHeight >= root.scrollHeight - 1
          ? last
          : Math.max(
              first,
              offsets.findLastIndex(
                (top) => top <= y + root.clientHeight * 0.32,
              ),
            );
      position.current = {
        number: first + 1,
        fraction: (y - offsets[first]) / sheets[first].offsetHeight,
      };
      onPage(current + 1);
      setRange((old) =>
        old[0] === first && old[1] === last + 2 ? old : [first, last + 2],
      );
    }
    function restore() {
      const base = sheets[0].offsetTop;
      offsets = sheets.map((el) => el.offsetTop - base);
      const { number, fraction } = position.current;
      const el = sheets[number - 1];
      root.scrollTop = offsets[number - 1] + fraction * el.offsetHeight;
      track();
    }
    syncPosition.current = track;
    restore();
    const observer = new ResizeObserver(restore);
    observer.observe(root);
    for (const sheet of sheets) observer.observe(sheet);
    root.addEventListener("scroll", track);
    return () => {
      syncPosition.current = null;
      observer.disconnect();
      root.removeEventListener("scroll", track);
    };
  }, [continuous, continuous ? 0 : page]);
  useLayoutEffect(() => {
    if (!jump) return;
    const root = scroller.current!;
    const el = root.children[continuous ? jump.page - 1 : 0] as HTMLElement;
    if (!el) return;
    const line = jump.line;
    root.scrollTo({
      top:
        el.offsetTop -
        (root.firstElementChild as HTMLElement).offsetTop +
        (line
          ? (line.y + line.h / 2) * el.offsetHeight - root.clientHeight / 2
          : 0),
      left: line
        ? el.offsetLeft +
          (line.x + line.w / 2) * el.offsetWidth -
          root.clientWidth / 2
        : 0,
    });
    syncPosition.current?.();
  }, [jump]);
  return (
    <div
      ref={scroller}
      className="paper-scroll"
      tabIndex={0}
      role="region"
      aria-label={folio.original ? "Halaman original" : "Halaman buku"}
    >
      {Array.from({ length: continuous ? pages : 1 }, (_, i) => {
        const number = continuous ? i + 1 : page;
        const mounted =
          !continuous ||
          number === drawingPage ||
          (number >= range[0] && number <= range[1]);
        return (
          <div
            key={number}
            data-page={number}
            className="folio"
            style={{ width: zoom + "%" }}
          >
            {mounted && <Folio number={number} {...folio} />}
          </div>
        );
      })}
    </div>
  );
}
