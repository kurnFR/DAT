"use client";
import * as Dialog from "@radix-ui/react-dialog";
import { ForwardPrompt } from "./forward-prompt";
import { Correction } from "./correction";
import { useStandalone } from "./environment";
import {
  useState,
  useEffect,
  useRef,
  type RefObject,
  type PointerEvent,
} from "react";
import {
  Printer,
  ClipboardCheck,
  Download,
  Paperclip,
  FileText,
  Image as ImageIcon,
  CircleCheck,
  Sparkles,
  SquarePen,
  Plus,
  Minus,
  Maximize,
  Minimize,
  Redo2,
  Hand,
  ScanLine,
  ChevronLeft,
  ChevronRight,
  PenLine,
  Highlighter,
  Strikethrough,
  Signature,
  Undo2,
  FileCheck2,
} from "lucide-react";
import { api, date, errorText, label, type Detail } from "../lib/client";
import { lineAnchor } from "../lib/highlights";
import type { Analysis, Snippet } from "../lib/assistance";

const palette = {
  teal: "#067862",
  red: "#bb3445",
  blue: "#195ac1",
  gold: "#f8b900",
};
const tools = {
  PEN: ["Pena", PenLine],
  SIGN: ["Paraf", Signature],
  HIGHLIGHT: ["Stabilo", Highlighter],
  STRIKE: ["Coret", Strikethrough],
} as const;
export const outcomes = {
  APPROVED: "Setujui",
  REJECTED: "Tolak",
  REVISION_REQUIRED: "Minta revisi",
};
export const pendingLabels: Record<string, string> = {
  APPROVED: "Disetujui · belum dirilis",
  REJECTED: "Ditolak · belum dirilis",
  REVISION_REQUIRED: "Revisi · belum dirilis",
  REVOKED: "Bukti dicabut",
};
type Point = [number, number];
type Color = keyof typeof palette;
type Mark = {
  kind: keyof typeof tools | "AI";
  points: Point[];
  page: number;
  color: Color;
  quote?: string;
};
type Layer = {
  actor: string;
  role: string;
  marks: Mark[];
  note: string;
  version: number;
};
type State = {
  verified: boolean;
  ai: Analysis | null;
  version: number;
  editable: boolean;
  layers: Layer[];
  data: {
    forwarded_at?: string;
    actor?: string;
    method?: string;
    reason?: string;
    outcome?: string;
    decided_at: string;
    token?: string;
    final_hash?: string;
    scan_hash?: string;
    revoked_at?: string;
    revocation_reason?: string;
  };
  actions: { actor: string; event: string; occurred_at: string }[];
  opened: { actor: string; first_requested_at: string }[];
};
type Answer = {
  text: string;
  citations: Snippet[];
  preview?: Snippet;
  source?: string;
  data?: { period: string; idr: number; queried_at: string }[];
};
const events: Record<string, string> = {
  RECEIVED: "Diterima",
  PRINTED: "Cetak diminta",
  FORWARDED: "Diteruskan",
  DECIDED: "Diputuskan",
  REVOKED: "Dicabut",
};
const aiMark = (s: Snippet, color: Color): Mark => ({
  kind: "AI",
  color,
  page: s.page,
  quote: s.quote,
  points: [
    [s.x, s.y],
    [s.x + s.w, s.y + s.h],
  ],
});
function Ink({
  mark,
  automatic,
  focused,
}: {
  mark: Mark;
  automatic?: boolean;
  focused?: boolean;
}) {
  const { points, color, kind } = mark;
  const [x, y] = points[0],
    [u, v] = points.at(-1)!;
  if (kind === "AI" || kind === "HIGHLIGHT")
    return (
      <rect
        data-automatic={automatic || undefined}
        data-focused={focused || undefined}
        x={Math.min(x, u) * 1000}
        y={Math.min(y, v) * 1415}
        width={Math.abs(x - u) * 1000}
        height={Math.max(12, Math.abs(y - v) * 1415)}
        fill={palette[color]}
        fillOpacity={automatic ? 0.44 : 0.33}
      />
    );
  const path = kind === "STRIKE" ? [points[0], points.at(-1)!] : points;
  return (
    <polyline
      points={path.map(([x, y]) => [1000 * x, 1415 * y].join(",")).join(" ")}
      fill="none"
      stroke={palette[color]}
      strokeWidth={4}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

export function EvidenceCheck({ token }: { token: string }) {
  const [result, setResult] = useState("");
  return (
    <div className="book">
      <h3>Periksa keaslian PDF</h3>
      <p>Unggah PDF final. QR saja tidak membuktikan isi berkas.</p>
      <input
        type="file"
        accept=".pdf"
        aria-label="Periksa PDF final"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          setResult("Memeriksa…");
          try {
            const res = await fetch("/api/evidence/" + token, {
              method: "POST",
              body: file,
              cache: "no-store",
            });
            const r = await res.json();
            setResult(
              !res.ok
                ? r.error
                : r.revoked
                  ? "Bukti telah dicabut"
                  : r.valid
                    ? "Dokumen cocok · " + r.id
                    : "Isi PDF tidak cocok",
            );
          } catch {
            setResult("Pemeriksaan gagal. Coba kembali.");
          }
        }}
      />
      <strong aria-live="polite">{result}</strong>
    </div>
  );
}

export function Workspace({
  item,
  book,
  facts,
  user,
  finish,
  flush,
}: {
  item: Detail;
  book: {
    url: string;
    hash: string;
    pages: number;
    ranges: [number, number][];
  };
  facts: React.ReactNode;
  user: { role: string; id: string };
  finish: (s: string) => void;
  flush: RefObject<(() => Promise<boolean>) | null>;
}) {
  const localMode = useStandalone();
  const viewer = useRef<HTMLDivElement>(null);
  const printFrame = useRef<HTMLIFrameElement>(null);
  const [printReady, setPrintReady] = useState(false);
  const pdfViewer = navigator.pdfViewerEnabled !== false;
  const scroller = useRef<HTMLDivElement>(null);
  const [full, setFull] = useState(false);
  const [checked, setChecked] = useState(false),
    [downloaded, setDownloaded] = useState(false);
  const [loaded, setLoaded] = useState(false),
    [aspect, setAspect] = useState(595 / 842);
  const [redo, setRedo] = useState<Mark[]>([]);
  const positionKey =
    "dat:page:" + user.id + ":" + item.revision + ":" + book.hash;
  const [start] = useState(() => {
    try {
      const [page, zoom] = JSON.parse(
        sessionStorage.getItem(positionKey) ?? "null",
      );
      if (
        Number.isInteger(page) &&
        page >= 1 &&
        page <= book.pages &&
        Number.isInteger(zoom) &&
        zoom >= 50 &&
        zoom <= 300
      )
        return { page, zoom };
    } catch {}
    return { page: 1, zoom: 100 };
  });
  const [zoom, setZoom] = useState<number>(start.zoom);
  const [showHighlights, setShowHighlights] = useState(true);
  const [focusLine, setFocusLine] = useState<Snippet>();
  const [handled, setHandled] = useState<Set<string>>(() => new Set());
  const [state, setState] = useState<State>(),
    [page, setPage] = useState<number>(start.page),
    [image, setImage] = useState(""),
    [imageError, setImageError] = useState(false);
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [note, setNote] = useState(""),
    [marks, setMarks] = useState<Mark[]>([]),
    [stroke, setStroke] = useState<Mark>(),
    [dirty, setDirty] = useState(false),
    [saving, setSaving] = useState(false);
  const [tool, setTool] = useState<keyof typeof tools | null>(null),
    [color, setColor] = useState<Color>("teal"),
    [query, setQuery] = useState(""),
    [answer, setAnswer] = useState<Answer>(),
    [target, setTarget] = useState<Snippet>();
  const [decision, setDecision] = useState<keyof typeof outcomes>(),
    [reason, setReason] = useState(""),
    [scan, setScan] = useState<File>(),
    [returned, setReturned] = useState(false),
    [forward, setForward] = useState(false);
  useEffect(() => {
    try {
      sessionStorage.setItem(positionKey, JSON.stringify([page, zoom]));
    } catch {}
  }, [page, zoom, positionKey]);
  function exitFull() {
    setFull(false);
    if (
      document.fullscreenElement === viewer.current &&
      document.fullscreenElement
    )
      void document.exitFullscreen().catch(() => {});
  }
  useEffect(() => {
    if (!full) return;
    const onChange = () => {
      if (!document.fullscreenElement) setFull(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        exitFull();
      }
    };
    document.addEventListener("fullscreenchange", onChange);
    window.addEventListener("keydown", escape, true);
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      window.removeEventListener("keydown", escape, true);
    };
  }, [full]);
  const edits = useRef(0);
  const latest = useRef({ note, marks });
  const version = useRef(0),
    pending = useRef<Promise<boolean> | null>(null);
  const endpoint = "proposals/" + item.id + "/review";
  const payload = (action: string, extra: object = {}) => ({
    revision: item.revision,
    bookHash: book.hash,
    action,
    ...extra,
  });
  const send = <T,>(action: string, extra?: object) =>
    api<T>(endpoint, payload(action, extra));
  async function binary(action: string, extra?: object) {
    const r = await fetch("/api/" + endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload(action, extra)),
      cache: "no-store",
    });
    if (!r.ok) throw Error((await r.json()).error);
    return URL.createObjectURL(await r.blob());
  }
  async function refresh() {
    const s = await send<State>("OPEN");
    setState(s);
    version.current = s.version;
    const own = s.layers.find((l) => l.actor === user.id);
    setMarks(own?.marks ?? []);
    latest.current = { marks: own?.marks ?? [], note: own?.note ?? "" };
    setNote(own?.note ?? "");
    setDirty(false);
  }
  useEffect(() => {
    void refresh().catch((e) => setError(errorText(e)));
  }, []);
  useEffect(() => {
    let active = true,
      url = "";
    setLoaded(false);
    setStroke(undefined);
    scroller.current?.scrollTo(0, 0);
    setImage("");
    setImageError(false);
    void binary("PAGE", { page })
      .then((path) => {
        if (active) {
          url = path;
          setImage(path);
        } else URL.revokeObjectURL(path);
      })
      .catch(() => {
        if (active) setImageError(true);
      });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [page]);
  useEffect(() => {
    if (!focusLine || !loaded || focusLine.page !== page || !showHighlights)
      return;
    scroller.current
      ?.querySelector("[data-focused]")
      ?.scrollIntoView({ block: "center", inline: "nearest" });
  }, [focusLine, page, loaded, showHighlights]);

  function save(): Promise<boolean> {
    if (pending.current) return pending.current;
    if (!dirty) return Promise.resolve(true);
    setSaving(true);
    // Keep typing during autosave. A later edit must never be marked saved
    // by the response to an earlier version.
    pending.current = (async () => {
      let checkpoint: number;
      do {
        checkpoint = edits.current;
        const r = await send<{ version: number }>("SAVE", {
          version: version.current,
          ...latest.current,
        });
        version.current = r.version;
      } while (checkpoint !== edits.current);
      setDirty(false);
      setError("");
      return true;
    })()
      .catch((e) => {
        setError("Belum tersimpan. " + errorText(e));
        return false;
      })
      .finally(() => {
        pending.current = null;
        setSaving(false);
      });
    return pending.current;
  }
  useEffect(() => {
    flush.current = busy || !!stroke ? async () => false : save;
    if (!dirty) return;
    const guard = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", guard);
    const timer = setTimeout(() => void save(), 900);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("beforeunload", guard);
    };
  }, [dirty, marks, note, busy, stroke]);
  async function perform(op: () => Promise<void>) {
    if (busy || saving) return;
    setBusy(true);
    setError("");
    try {
      if (await save()) await op();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  function update(m: Mark[], history: Mark[] = []) {
    setRedo(history);
    latest.current.marks = m;
    edits.current++;
    setMarks(m);
    setDirty(true);
  }
  function position(e: PointerEvent<SVGSVGElement>): Point {
    const rect = e.currentTarget.getBoundingClientRect();
    const unit = (v: number) =>
      Math.min(1, Math.max(0, Math.round(v * 10000) / 10000));
    return [
      unit((e.clientX - rect.left) / rect.width),
      unit((e.clientY - rect.top) / rect.height),
    ];
  }
  const suggest = (s: Snippet) => {
    setPage(s.page);
    setFocusLine(undefined);
    setTarget(s);
  };
  const secret = user.role === "SECRETARY",
    paper = user.role === "RECORDER";
  if (!state)
    return (
      <div className="book">
        {error ? <p role="alert">{error}</p> : "Menyiapkan buku dan bukti…"}
      </div>
    );
  const { ai, editable, data } = state;
  const printed = state.actions.some((a) => a.event === "PRINTED"),
    received = state.actions.some((a) => a.event === "RECEIVED");
  const blocked = busy || saving;
  async function printBook() {
    const pdf = printFrame.current?.contentWindow;
    if (!pdf || !printReady) {
      setError(
        "Aktifkan penampil PDF di peramban atau buka buku di peramban lain untuk mencetak.",
      );
      return;
    }
    // Print the hash-checked PDF, never the DAT page or the current raster.
    // Browsers cannot distinguish closing the preview from physical output.
    try {
      pdf.print();
    } catch {
      setError(
        "Dialog cetak tidak dapat dibuka. Periksa pengaturan PDF di peramban.",
      );
      return;
    }
    if (printed) return;
    try {
      await send("PRINTED", { confirmed: true });
    } catch (e) {
      setError("Permintaan cetak belum tercatat. " + errorText(e));
      return;
    }
    // Only update the audit trail. A refresh of the whole workspace would
    // replace notes or annotations made while the request was in flight.
    const { actions } = await send<State>("OPEN");
    setState((current) => current && { ...current, actions });
  }
  const readOnly = state.layers.filter((l) => l.actor !== user.id);
  const hints = (ai?.suggestions ?? []).filter(
    (s) => !handled.has(lineAnchor(s)),
  );
  const sopLines = new Set(
    ai?.findings?.flatMap((rule) => rule.matches.map(lineAnchor)),
  );
  const focused = focusLine?.page === page ? hints.indexOf(focusLine) : -1;
  const active = [
    ...readOnly.flatMap((l) => l.marks),
    ...marks,
    ...(stroke ? [stroke] : []),
    ...(target ? [aiMark(target, color)] : []),
  ];
  return (
    <div className="desk">
      <div ref={viewer} className={"viewer" + (full ? " is-full" : "")}>
        <div className="row justify-between">
          <div className="row">
            <button
              aria-label="Sebelumnya"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              <ChevronLeft />
            </button>
            <strong>
              Hal. {page} / {book.pages}
            </strong>
            <button
              aria-label="Berikutnya"
              disabled={page >= book.pages}
              onClick={() => setPage(page + 1)}
            >
              <ChevronRight />
            </button>
          </div>
          <div className="row zoom">
            <button
              aria-label="Perkecil"
              title="Perkecil"
              disabled={zoom <= 50}
              onClick={() => setZoom(zoom - 25)}
            >
              <Minus />
            </button>
            <button
              aria-label="Pas lebar"
              title="Pas lebar"
              onClick={() => {
                setZoom(100);
                scroller.current?.scrollTo(0, 0);
              }}
            >
              <ScanLine />
              {zoom}%
            </button>
            <button
              aria-label="Perbesar"
              title="Perbesar"
              disabled={zoom >= 300}
              onClick={() => setZoom(zoom + 25)}
            >
              <Plus />
            </button>
            <button
              aria-label={full ? "Keluar layar penuh" : "Layar penuh"}
              title={full ? "Keluar layar penuh" : "Layar penuh"}
              onClick={() => {
                if (full) {
                  exitFull();
                  return;
                }
                setFull(true);
                void viewer.current?.requestFullscreen?.().catch(() => {});
              }}
            >
              {full ? <Minimize /> : <Maximize />}
            </button>
          </div>
          <a
            href={book.url}
            onClick={() => setDownloaded(true)}
            download={label(item) + "-r" + item.revision_no + ".pdf"}
          >
            <Download /> Unduh buku PDF
          </a>
        </div>
        {editable && (
          <div className="toolbar">
            <button
              aria-pressed={!tool}
              onClick={() => setTool(null)}
              title="Geser halaman tanpa menandai"
            >
              <Hand />
              Baca
            </button>
            {(Object.keys(tools) as (keyof typeof tools)[]).map((t) => {
              const [title, Icon] = tools[t];
              return (
                <button
                  key={t}
                  aria-pressed={tool === t}
                  onClick={() => {
                    setTool(t);
                    if (t === "HIGHLIGHT") setColor("gold");
                    else if (tool === "HIGHLIGHT") setColor("teal");
                  }}
                >
                  <Icon />
                  {title}
                </button>
              );
            })}
            <button
              disabled={blocked || !marks.length}
              onClick={() =>
                update(marks.slice(0, -1), [...redo, marks.at(-1)!])
              }
            >
              <Undo2 />
              Urungkan
            </button>
            <button
              disabled={blocked || !redo.length}
              onClick={() =>
                update([...marks, redo.at(-1)!], redo.slice(0, -1))
              }
            >
              <Redo2 />
              Ulangi
            </button>
            <div className="row">
              {(Object.keys(palette) as Color[]).map((c) => (
                <button
                  key={c}
                  aria-label={c}
                  aria-pressed={color === c}
                  className="swatch"
                  style={{ background: palette[c] }}
                  onClick={() => setColor(c)}
                />
              ))}
            </div>
          </div>
        )}
        <div
          ref={scroller}
          className="paper-scroll"
          tabIndex={0}
          role="region"
          aria-label="Halaman buku"
        >
          <div
            className="folio"
            style={{ width: zoom + "%", aspectRatio: String(aspect) }}
          >
            {image ? (
              <>
                <img
                  onLoad={(e) => {
                    const img = e.currentTarget;
                    setAspect(img.naturalWidth / img.naturalHeight);
                    setLoaded(true);
                  }}
                  onError={() => {
                    setImage("");
                    setImageError(true);
                  }}
                  src={image}
                  alt={"Buku halaman " + page}
                />
                <svg
                  aria-label="Kanvas anotasi"
                  viewBox="0 0 1000 1415"
                  preserveAspectRatio="none"
                  style={{
                    touchAction: editable && tool ? "none" : "auto",
                    cursor: editable && tool ? "crosshair" : "auto",
                  }}
                  onPointerDown={(e) => {
                    if (
                      !editable ||
                      !tool ||
                      !loaded ||
                      e.button !== 0 ||
                      busy ||
                      !e.isPrimary ||
                      marks.length >= 60
                    )
                      return;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setStroke({
                      page,
                      kind: tool,
                      color,
                      points: [position(e)],
                    });
                  }}
                  onPointerMove={(e) => {
                    if (stroke && e.isPrimary && stroke.points.length < 399)
                      setStroke({
                        ...stroke,
                        points: [...stroke.points, position(e)],
                      });
                  }}
                  onPointerCancel={() => setStroke(undefined)}
                  onPointerUp={(e) => {
                    if (!stroke || !e.isPrimary) return;
                    update([
                      ...marks,
                      { ...stroke, points: [...stroke.points, position(e)] },
                    ]);
                    setStroke(undefined);
                  }}
                >
                  {showHighlights &&
                    hints.map((s, i) =>
                      s.page === page &&
                      (!target || lineAnchor(s) !== lineAnchor(target)) ? (
                        <Ink
                          key={lineAnchor(s)}
                          mark={aiMark(s, "gold")}
                          automatic
                          focused={i === focused}
                        />
                      ) : null,
                    )}
                  {active
                    .filter((m) => m.page === page)
                    .map((m, i) => (
                      <Ink key={i} mark={m} />
                    ))}
                </svg>
              </>
            ) : (
              <p>
                {imageError
                  ? "Gambar tidak tersedia. Unduh buku untuk pemeriksaan manual."
                  : "Memuat halaman…"}
              </p>
            )}
          </div>
        </div>
        {full && error && <p role="alert">{error}</p>}
        {!!hints.length && (
          <div className="auto-highlights">
            <label>
              <input
                type="checkbox"
                checked={showHighlights}
                onChange={(e) => {
                  setShowHighlights(e.target.checked);
                  setFocusLine(undefined);
                }}
              />
              Sorotan otomatis ({hints.length})
            </label>
            <button
              type="button"
              aria-label="Sorotan berikutnya"
              onClick={() => {
                const next = hints[(focused + 1) % hints.length];
                setTarget(undefined);
                setShowHighlights(true);
                setPage(next.page);
                setFocusLine(next);
              }}
            >
              {focused < 0 ? "Telusuri" : focused + 1 + " / " + hints.length}
              <ChevronRight />
            </button>
          </div>
        )}
        {editable && (
          <p className="hint">
            Paraf dan anotasi tidak memberikan persetujuan. {marks.length}/60
            tanda.{" "}
            {saving
              ? "Menyimpan…"
              : dirty
                ? "Belum tersimpan"
                : version.current
                  ? "Tersimpan"
                  : ""}
          </p>
        )}
      </div>
      <div className="desk-side">
        {error && <p role="alert">{error}</p>}
        {secret && !data.outcome && (
          <section>
            <div className="row justify-between review-heading">
              <h3 className="row">
                <ClipboardCheck />
                {data.forwarded_at
                  ? "Diteruskan ke Direktur"
                  : "Pemeriksaan Sekretaris"}
              </h3>
              {state.verified && received && (
                <>
                  {pdfViewer && (
                    <iframe
                      ref={printFrame}
                      className="print-frame"
                      src={book.url}
                      title="Buku PDF untuk dicetak"
                      tabIndex={-1}
                      aria-hidden="true"
                      onLoad={() => setPrintReady(true)}
                    />
                  )}
                  <button
                    type="button"
                    className="icon print-book"
                    aria-label={
                      printed ? "Cetak ulang buku PDF" : "Cetak buku PDF"
                    }
                    title={
                      printed
                        ? "Cetak ulang buku PDF"
                        : "Cetak buku PDF · Permintaan otomatis tercatat"
                    }
                    disabled={blocked || (pdfViewer && !printReady)}
                    onClick={() => perform(printBook)}
                  >
                    <Printer />
                  </button>
                </>
              )}
            </div>
            {!state.verified && (
              <>
                <label className="row">
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={busy || (!loaded && !downloaded)}
                    onChange={(e) => setChecked(e.target.checked)}
                  />
                  Saya sudah memeriksa PIC, Manajer, bukti persetujuan,
                  kelengkapan dan urutan halaman buku PDF.
                </label>
                <button
                  className="primary"
                  disabled={!checked || (!loaded && !downloaded) || blocked}
                  onClick={() =>
                    perform(async () => {
                      await api("proposals/" + item.id + "/verify", {
                        revision: item.revision,
                        confirmed: true,
                        bookHash: book.hash,
                      });
                      await refresh();
                    })
                  }
                >
                  <FileCheck2 />
                  Verifikasi proposal
                </button>
                <p>
                  Penerimaan tercatat saat verifikasi atau saat permintaan
                  koreksi dikirim.
                </p>
              </>
            )}
            {state.verified && !data.forwarded_at && (
              <p className="row verified" role="status">
                <CircleCheck /> Verifikasi Sekretaris tercatat.
              </p>
            )}
            {state.verified && !data.forwarded_at && (
              <Dialog.Root
                open={forward}
                onOpenChange={(open) => {
                  if (busy) return;
                  if (open) setError("");
                  setForward(open);
                }}
              >
                <Dialog.Trigger className="primary" disabled={blocked}>
                  Teruskan ke Direktur
                </Dialog.Trigger>
                <Dialog.Portal>
                  <Dialog.Overlay className="overlay forward-overlay" />
                  <Dialog.Content
                    role="alertdialog"
                    className="forward-popup"
                    onPointerDownOutside={(event) => event.preventDefault()}
                  >
                    <ForwardPrompt
                      reference={label(item) + " / Revisi " + item.revision_no}
                      title={item.title}
                      aiStatus={ai?.status}
                    />
                    {error && <p role="alert">{error}</p>}
                    <div className="forward-actions">
                      <Dialog.Close className="secondary" disabled={busy}>
                        Tidak
                      </Dialog.Close>
                      <button
                        className="primary"
                        disabled={blocked}
                        onClick={() =>
                          perform(async () => {
                            await send("FORWARD", {
                              version: version.current,
                              confirmed: true,
                              aiStatus: ai?.status,
                              policyVersion: ai?.policyVersion,
                            });
                            finish("Buku diteruskan ke Direktur.");
                          })
                        }
                      >
                        {busy ? "Mengirim…" : "Ya"}
                      </button>
                    </div>
                  </Dialog.Content>
                </Dialog.Portal>
              </Dialog.Root>
            )}
            {!data.forwarded_at && (
              <Correction
                item={item}
                busy={blocked}
                submit={(reason) =>
                  perform(async () => {
                    await api("proposals/" + item.id + "/correction", {
                      revision: item.revision,
                      reason,
                    });
                    finish("Koreksi diminta. Verifikasi baru diperlukan.");
                  })
                }
              />
            )}
          </section>
        )}
        <details>
          <summary>Detail dan persetujuan awal</summary>
          {facts}
        </details>
        <section className="manifest">
          <h3 className="row">
            <Paperclip />
            Urutan lampiran
          </h3>
          {book.ranges.map(([first, last], i) => (
            <button
              key={item.files[i].id}
              aria-current={page >= first && page <= last ? "page" : undefined}
              onClick={() => {
                setPage(first);
                viewer.current?.scrollIntoView({ block: "nearest" });
              }}
            >
              {item.files[i].filename.toLowerCase().endsWith(".pdf") ? (
                <FileText />
              ) : (
                <ImageIcon />
              )}
              Hal. {first === last ? first : first + "–" + last} ·{" "}
              {item.files[i].filename}
            </button>
          ))}
          <details>
            <summary>SHA-256 buku</summary>
            <code>{book.hash}</code>
          </details>
        </section>
        {data.outcome && (
          <section className="decision-note">
            <h3>
              {data.revoked_at
                ? pendingLabels.REVOKED
                : item.completed_at
                  ? "Hasil dirilis"
                  : item.released_at
                    ? "Menunggu ACK"
                    : pendingLabels[data.outcome]}
            </h3>
            <p>
              {data.method === "PAPER"
                ? "Kertas · dicatat oleh"
                : "Elektronik · dikonfirmasi oleh"}{" "}
              {data.actor}
            </p>
            <p>{date(data.decided_at)}</p>
            <p>{data.reason || "Tanpa alasan Direktur"}</p>
            {data.method === "PAPER" && (
              <p>{data.scan_hash ? "Pindaian terlampir" : "Tanpa pindaian"}</p>
            )}
            {data.revoked_at ? (
              <p>{data.revocation_reason}</p>
            ) : data.token ? (
              <>
                <button
                  className="secondary"
                  disabled={busy}
                  onClick={() =>
                    perform(async () => {
                      const link = document.createElement("a");
                      link.href = await binary("FINAL");
                      link.download = label(item) + "-final.pdf";
                      link.click();
                      setTimeout(() => URL.revokeObjectURL(link.href), 10000);
                    })
                  }
                >
                  Unduh PDF final
                </button>
                <details>
                  <summary>SHA-256 final</summary>
                  <code>{data.final_hash}</code>
                </details>
                <EvidenceCheck token={data.token} />
              </>
            ) : (
              data.outcome === "APPROVED" && (
                <>
                  <p>Stempel tertunda. Rilis diblokir.</p>
                  {secret && (
                    <button
                      onClick={() =>
                        perform(async () => {
                          await send("RETRY_STAMP");
                          await refresh();
                        })
                      }
                    >
                      Coba stempel lagi
                    </button>
                  )}
                </>
              )
            )}
            {user.role === "CONTROL" && !data.revoked_at && (
              <details>
                <summary>Cabut bukti</summary>
                <input
                  aria-label="Alasan pencabutan"
                  placeholder="Alasan pencabutan"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
                <button
                  disabled={!reason.trim() || busy}
                  onClick={() =>
                    perform(async () => {
                      await send("REVOKE", { confirmed: true, reason });
                      finish("Pencabutan tercatat.");
                    })
                  }
                >
                  Konfirmasi pencabutan
                </button>
              </details>
            )}
          </section>
        )}
        {editable && (
          <section>
            <h3 className="row">
              <SquarePen />
              Catatan tinjauan
            </h3>
            <textarea
              aria-label="Catatan tinjauan"
              placeholder="Tambahkan catatan…"
              maxLength={1500}
              rows={3}
              readOnly={busy}
              value={note}
              onChange={(e) => {
                latest.current.note = e.target.value;
                edits.current++;
                setNote(e.target.value);
                setDirty(true);
              }}
            />
            <div className="row justify-between">
              <span aria-live="polite">
                {saving
                  ? "Menyimpan…"
                  : dirty
                    ? "Belum tersimpan"
                    : version.current
                      ? "Draf tersimpan"
                      : "Belum ada catatan"}
              </span>
              <button disabled={blocked || !dirty} onClick={() => void save()}>
                Simpan draf
              </button>
            </div>
            {marks.map((m, i) => (
              <div key={i} className="mark-row">
                <span>
                  Hal. {m.page} ·{" "}
                  {m.quote ?? tools[m.kind === "AI" ? "HIGHLIGHT" : m.kind][0]}
                </span>
                <button
                  disabled={blocked}
                  onClick={() =>
                    update(marks.map((v, k) => (i === k ? { ...v, color } : v)))
                  }
                >
                  Warnai
                </button>
                <button
                  disabled={blocked}
                  onClick={() => update(marks.filter((_, k) => k !== i))}
                >
                  Hapus
                </button>
              </div>
            ))}
          </section>
        )}
        {state.layers
          .filter((l) => l.note && (!editable || l.actor !== user.id))
          .map((l) => (
            <section key={l.actor}>
              <h3>Catatan · {l.actor}</h3>
              <p>{l.note}</p>
            </section>
          ))}
        {ai && (
          <section>
            <h3 className="row">
              <Sparkles />
              Bantuan AI lokal
            </h3>
            {!!hints.length && (
              <p className="hint">
                Sorotan kuning otomatis membantu Sekretaris dan Direktur
                menemukan poin penting. Cocokkan dengan dokumen asli. Pilih
                kutipan lalu Terapkan sorotan untuk menyimpan tanda dalam
                catatan.
              </p>
            )}
            {ai.findings && (
              <>
                <strong>SOP pemeriksaan · {ai.findings.length} aturan</strong>
                {ai.findings.map((r) => (
                  <div className="sop-entry" key={r.id}>
                    <strong>
                      {r.name} · v{r.version}
                    </strong>
                    <p>{r.instruction}</p>
                    {r.kind === "CHECKLIST" ? (
                      <small>Pemeriksaan manual</small>
                    ) : ai.status !== "READY" ? (
                      <small>Periksa secara manual</small>
                    ) : r.kind === "EXCLUDE" ? (
                      <small>
                        {r.count} baris dikecualikan dari kutipan AI
                      </small>
                    ) : !r.count ? (
                      <p className={r.kind === "REQUIRED" ? "warn" : "hint"}>
                        {r.kind === "REQUIRED"
                          ? "Perlu diperiksa · kata kunci tidak terbaca. Cek dokumen asli."
                          : "Tidak ditemukan pada teks yang tersedia."}
                      </p>
                    ) : (
                      <>
                        <small>
                          {r.count} baris cocok
                          {r.count > r.matches.length
                            ? " · ditampilkan 6 pertama"
                            : ""}
                        </small>
                        {r.matches.map((l, i) => (
                          <button
                            key={i}
                            className="suggestion"
                            onClick={() => suggest(l)}
                          >
                            Hal. {l.page} · {l.quote}
                          </button>
                        ))}
                      </>
                    )}
                  </div>
                ))}
              </>
            )}
            {ai.status === "UNAVAILABLE" ? (
              <p className="warn">
                AI UNAVAILABLE · Tinjau seluruh isi buku secara manual.
              </p>
            ) : (
              <>
                <p>
                  {label(item)} · R{item.revision_no} · OCR dan pencarian
                  kutipan
                </p>
                {ai.previous ? (
                  <details open>
                    <summary>Perubahan dari versi sebelumnya</summary>
                    {ai.removed.map((l, i) => (
                      <p key={i}>
                        − Hal. {l.page} · {l.quote}
                      </p>
                    ))}
                    {ai.added.map((l, i) => (
                      <p key={i}>
                        + Hal. {l.page} · {l.quote}
                      </p>
                    ))}
                    {!ai.removed.length && !ai.added.length && (
                      <p>Tidak ada perubahan teks yang terdeteksi.</p>
                    )}
                  </details>
                ) : (
                  <p>Belum ada versi pembanding.</p>
                )}
                {item.versions.at(-2)?.reason && (
                  <p>
                    Periksa kembali permintaan sebelumnya ·{" "}
                    {item.versions.at(-2)?.reason}
                  </p>
                )}
                {!ai.lines.length && (
                  <p>Bukti teks tidak cukup. Periksa gambar asli.</p>
                )}
                {hints
                  .filter((l) => !sopLines.has(lineAnchor(l)))
                  .map((l, i) => (
                    <button
                      key={i}
                      className="suggestion"
                      onClick={() => suggest(l)}
                    >
                      Hal. {l.page} · {l.quote}
                    </button>
                  ))}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void perform(async () => {
                      const r = await send<Answer>("ASK", { question: query });
                      setAnswer(r);
                      if (r.preview) suggest(r.preview);
                    });
                  }}
                >
                  <label>
                    Tanya isi buku
                    <input
                      maxLength={300}
                      required
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder={
                        ai.findings
                          ? "Apa SOP yang berlaku?"
                          : "Contoh · sorot total"
                      }
                    />
                  </label>
                  <button className="secondary" disabled={blocked}>
                    Tanya asisten
                  </button>
                </form>
                {answer && (
                  <div aria-live="polite">
                    <p className="whitespace-pre-line">{answer.text}</p>
                    {answer.citations.map((l, i) => (
                      <button
                        key={i}
                        className="suggestion"
                        onClick={() => suggest(l)}
                      >
                        Hal. {l.page} · {l.quote}
                      </button>
                    ))}
                    {answer.data?.map((r) => (
                      <p key={r.period}>
                        {answer.source} · {r.period} · Rp{" "}
                        {r.idr.toLocaleString("id-ID")} · {date(r.queried_at)}
                      </p>
                    ))}
                  </div>
                )}
                {target && (
                  <div className="decision-note">
                    <strong>Pratinjau · Hal. {target.page}</strong>
                    <p>{target.quote}</p>
                    {editable && (
                      <button
                        disabled={
                          blocked ||
                          marks.length >= 60 ||
                          target.quote.length > 300
                        }
                        onClick={() => {
                          setHandled((old) =>
                            new Set(old).add(lineAnchor(target)),
                          );
                          update([...marks, aiMark(target, color)]);
                          setTarget(undefined);
                        }}
                      >
                        Terapkan sorotan
                      </button>
                    )}
                    <button onClick={() => setTarget(undefined)}>
                      Tutup pratinjau
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
        )}
        {(paper || user.role === "DIRECTOR") && !data.outcome && (
          <section>
            <h3>
              {paper
                ? "Kertas · akun kelolaan · operator " + user.id
                : "Keputusan Direktur"}
            </h3>
            {paper && !printed ? (
              <p>Menunggu permintaan cetak dari Sekretaris.</p>
            ) : !decision ? (
              <>
                {(Object.keys(outcomes) as (keyof typeof outcomes)[]).map(
                  (d) => (
                    <button
                      key={d}
                      className={d === "APPROVED" ? "primary" : "secondary"}
                      disabled={blocked}
                      onClick={() => setDecision(d)}
                    >
                      {outcomes[d]}
                    </button>
                  ),
                )}
              </>
            ) : (
              <>
                <strong>
                  {outcomes[decision]} · {label(item)} · R{item.revision_no}
                </strong>
                <p>SHA-256 · {book.hash.slice(0, 16)}…</p>
                <label>
                  Alasan Direktur (opsional)
                  <textarea
                    value={reason}
                    maxLength={500}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </label>
                {paper && (
                  <>
                    <label className="row">
                      <input
                        type="checkbox"
                        checked={returned}
                        onChange={(e) => setReturned(e.target.checked)}
                      />
                      Keputusan kertas sudah diterima
                    </label>
                    <label>
                      {localMode
                        ? "Pindaian PDF (opsional)"
                        : "Pindaian PDF contoh (opsional)"}
                      <input
                        type="file"
                        accept=".pdf"
                        onChange={(e) => setScan(e.target.files?.[0])}
                      />
                    </label>
                  </>
                )}
                <button
                  className="primary"
                  disabled={blocked || (paper && !returned)}
                  onClick={() =>
                    perform(async () => {
                      if (scan && scan.size > 2097152)
                        throw Error("Pindaian terlalu besar");
                      const file = scan
                        ? await new Promise<string>((ok, fail) => {
                            const reader = new FileReader();
                            reader.onload = () =>
                              ok(String(reader.result).split(",")[1]);
                            reader.onerror = () =>
                              fail(Error("Gagal membaca pindaian"));
                            reader.readAsDataURL(scan);
                          })
                        : undefined;
                      await send("DECIDE", {
                        version: version.current,
                        outcome: decision,
                        policyVersion: ai?.policyVersion,
                        confirmed: true,
                        reason,
                        method: paper ? "PAPER" : "ELECTRONIC",
                        ...(paper ? { returned, scan: file } : {}),
                      });
                      finish("Keputusan tercatat. Hasil belum dirilis.");
                    })
                  }
                >
                  <FileCheck2 />
                  Konfirmasi keputusan
                </button>
                <button
                  disabled={blocked}
                  onClick={() => setDecision(undefined)}
                >
                  Batal
                </button>
              </>
            )}
          </section>
        )}
        <details>
          <summary>Jejak pemeriksaan</summary>
          {state.opened.map((o) => (
            <p key={o.actor}>
              {o.actor} · Buka pertama · {date(o.first_requested_at)}
            </p>
          ))}
          {state.actions.map((a) => (
            <p key={a.event}>
              {a.actor} · {events[a.event]} · {date(a.occurred_at)}
            </p>
          ))}
        </details>
      </div>
    </div>
  );
}
