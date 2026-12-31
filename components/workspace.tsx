"use client";
import {
  AnnotationTools,
  StyledText,
  TextEditor,
  tools,
  type Tool,
  type TextMark,
} from "./annotation-tools";
import { hex, textDefaults, type Point } from "../lib/annotations";
import type { Mark } from "../lib/review";
import { ReasonPicker } from "./reason-picker";
import { incomplete } from "../lib/reasons";
import { QuestionButton } from "./questions";
import { Findings } from "./tool-editor";
import { DecisionInk } from "./decision-ink";
import {
  validInk,
  type Playbook,
  type Signing,
  type Stroke,
} from "../lib/review-tools";
import type { Options } from "../lib/questions";
import * as Dialog from "@radix-ui/react-dialog";
import { Comparison, Summary } from "./v2-review";
import { disabled, type Flags } from "../lib/v2";
import {
  changes,
  type AttachmentChange,
  type Change,
} from "../lib/comparison";
import { ReviewDivider } from "./review-divider";
import { BookPages } from "./book-pages";
import { ForwardPrompt } from "./forward-prompt";
import { Correction } from "./correction";
import { useStandalone } from "./environment";
import { useState, useEffect, useRef, type RefObject } from "react";
import {
  Eye,
  EyeOff,
  Highlighter,
  PanelRightClose,
  PanelRightOpen,
  Pin,
  PinOff,
  Check,
  X,
  MessageCircle,
  Info,
  RotateCcw,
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
  ScanLine,
  ChevronLeft,
  ChevronRight,
  FileCheck2,
} from "lucide-react";
import { api, date, errorText, label, type Detail } from "../lib/client";
import { lineAnchor } from "../lib/highlights";
import type { Analysis, Snippet } from "../lib/assistance";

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
type Layer = {
  actor: string;
  role: string;
  marks: Mark[];
  note: string;
  version: number;
};
type State = {
  checks?: Playbook | null;
  signing?: Signing | null;
  questions?: Options | null;
  threadCount?: number;
  openCount?: number;
  v2?: { flags: Flags; version: string };
  original?: {
    hash: string;
    pages: number;
    revision_no: number;
    snapshot_no: number;
  } | null;
  attachmentDiff?: AttachmentChange[];
  verified: boolean;
  ai: Analysis | null;
  version: number;
  editable: boolean;
  layers: Layer[];
  data: {
    signed?: boolean;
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
const aiMark = (s: Snippet, color: string): Mark => ({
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
  textIndex,
}: {
  mark: Mark;
  textIndex?: number;
  automatic?: boolean;
  focused?: boolean;
}) {
  const { points, color, kind } = mark;
  const [x, y] = points[0],
    [u, v] = points.at(-1)!;
  if (kind === "TEXT")
    return (
      <foreignObject
        data-annotation="TEXT"
        x={Math.min(x * 1000, 560)}
        y={0}
        width={440}
        height={1415}
        pointerEvents="none"
      >
        <div className="annotation-anchor">
          <div style={{ height: y * 1415 }} />
          <div
            data-text-index={textIndex}
            style={{ pointerEvents: textIndex === undefined ? "none" : "auto" }}
          >
            <StyledText mark={mark} />
          </div>
        </div>
      </foreignObject>
    );
  if (kind === "RECT" || kind === "ELLIPSE") {
    const width = Math.abs(x - u) * 1000,
      height = Math.abs(y - v) * 1415;
    const line = {
      stroke: hex(color),
      strokeWidth: 4,
      fill: "none",
      "data-annotation": kind,
    };
    return kind === "RECT" ? (
      <rect
        {...line}
        x={Math.min(x, u) * 1000}
        y={Math.min(y, v) * 1415}
        width={width}
        height={height}
      />
    ) : (
      <ellipse
        {...line}
        cx={(x + u) * 500}
        cy={(y + v) * 707.5}
        rx={width / 2}
        ry={height / 2}
      />
    );
  }
  if (kind === "AI" || kind === "HIGHLIGHT")
    return (
      <rect
        data-automatic={automatic || undefined}
        data-focused={focused || undefined}
        x={Math.min(x, u) * 1000}
        y={Math.min(y, v) * 1415}
        width={Math.abs(x - u) * 1000}
        height={Math.max(12, Math.abs(y - v) * 1415)}
        fill={hex(color)}
        fillOpacity={automatic ? 0.44 : 0.33}
      />
    );
  const path = kind === "STRIKE" ? [points[0], points.at(-1)!] : points;
  return (
    <polyline
      points={path.map(([x, y]) => [1000 * x, 1415 * y].join(",")).join(" ")}
      fill="none"
      stroke={hex(color)}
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
  onWide,
  item,
  book,
  facts,
  user,
  finish,
  flush,
}: {
  onWide: (wide: boolean) => void;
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
  const cancel = useRef<HTMLButtonElement>(null);
  const decisionTrigger = useRef<HTMLButtonElement>(null);
  const localMode = useStandalone();
  const director = user.role === "DIRECTOR";
  const [state, setState] = useState<State>();
  const flags = state?.v2?.flags ?? disabled;
  const reader = director || flags.workspace;
  const original = (flags.workspace && state?.original) || null;
  const oldScroller = useRef<HTMLDivElement>(null);
  const [seenChanges, setSeenChanges] = useState<string[]>([]);
  const [conversation, setConversation] = useState<
    { question: string; answer: Answer }[]
  >([]);
  const [oldPage, setOldPage] = useState(1),
    [oldJump, setOldJump] = useState<{ page: number; line?: Snippet }>();
  const [oldFocus, setOldFocus] = useState<Snippet>(),
    [changeFocus, setChangeFocus] = useState<Snippet>();
  const [narrow, setNarrow] = useState(
    () => window.matchMedia("(max-width: 899px)").matches,
  );
  const [layout, setLayout] = useState("balanced"),
    [split, setSplit] = useState(50);
  const onlyOld = !!original && layout === "old";
  const showBoth = !!original && !narrow && layout === "balanced";
  const layoutKey =
    "dat:v2:layout:" + user.id + ":" + (narrow ? "compact" : "wide");
  useEffect(() => {
    if (!flags.workspace) return;
    setLayout("balanced");
    setSplit(50);
    try {
      const pref = JSON.parse(localStorage.getItem(layoutKey) ?? "null");
      if (["balanced", "current"].includes(pref?.layout))
        setLayout(pref.layout);
      if (pref?.split >= 30 && pref.split <= 70) setSplit(pref.split);
    } catch {}
  }, [flags.workspace, layoutKey]);
  function preset(next: string, width = split) {
    setLayout(next);
    setSplit(width);
    if (next !== "old")
      try {
        localStorage.setItem(
          layoutKey,
          JSON.stringify({ layout: next, split: width }),
        );
      } catch {}
  }
  useEffect(() => {
    onWide(flags.workspace);
  }, [flags.workspace, onWide]);
  const [panel, setPanel] = useState(
    () => window.matchMedia("(min-width: 900px)").matches,
  );
  const [pinned, setPinned] = useState(true);
  const [tab, setTab] = useState<"review" | "chat" | "detail">(
    item.outcome || user.role === "SECRETARY" ? "detail" : "review",
  );
  const [jump, setJump] = useState<{ page: number; line?: Snippet }>();
  const side = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  function hidePanel() {
    if (side.current?.contains(document.activeElement))
      toggle.current?.focus({ preventScroll: true });
    setPanel(false);
  }
  const compact = () => window.matchMedia("(max-width: 899px)").matches;
  function goTo(n: number, line?: Snippet) {
    if (reader && (compact() || !pinned)) hidePanel();
    if (onlyOld) setLayout("current");
    setChangeFocus(undefined);
    setOldFocus(undefined);
    setPage(n);
    setJump({ page: n, line });
  }
  useEffect(() => {
    if (!reader) return;
    const media = window.matchMedia("(max-width: 899px)");
    const change = () => {
      setPanel(!media.matches);
      setNarrow(media.matches);
    };
    change();
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, [reader]);
  useEffect(() => {
    side.current?.scrollTo(0, 0);
  }, [tab]);
  const viewer = useRef<HTMLDivElement>(null);
  const printFrame = useRef<HTMLIFrameElement>(null);
  const [printReady, setPrintReady] = useState(false);
  const pdfViewer = navigator.pdfViewerEnabled !== false;
  const scroller = useRef<HTMLDivElement>(null);
  const [full, setFull] = useState(false);
  const [checked, setChecked] = useState(false),
    [downloaded, setDownloaded] = useState(false);
  const [readyPages, setReadyPages] = useState<Set<number>>(() => new Set());
  const [undo, setUndo] = useState<Mark[][]>([]);
  const [redo, setRedo] = useState<Mark[][]>([]);
  const [editing, editText] = useState<{ mark: TextMark; index: number }>();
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
  const [showMarks, setShowMarks] = useState(true);
  const [showHighlights, setShowHighlights] = useState(true);
  const [focusLine, setFocusLine] = useState<Snippet>();
  const [handled, setHandled] = useState<Set<string>>(() => new Set());
  const [page, setPage] = useState<number>(start.page);
  const loaded = readyPages.has(page);
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [note, setNote] = useState(""),
    [marks, setMarks] = useState<Mark[]>([]),
    [stroke, setStroke] = useState<Exclude<Mark, TextMark>>(),
    [dirty, setDirty] = useState(false),
    [saving, setSaving] = useState(false);
  const [tool, setTool] = useState<Tool | null>(null),
    [penColor, setPenColor] = useState("teal"),
    [markerColor, setMarkerColor] = useState("gold"),
    [query, setQuery] = useState(""),
    [answer, setAnswer] = useState<Answer>(),
    [target, setTarget] = useState<Snippet>();
  const [ink, setInk] = useState<Stroke[]>([]);
  const [template, selectTemplate] = useState<string>();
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
      if (e.key === "Escape" && !document.querySelector(".annotation-dialog")) {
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
  async function binary(action: string, extra?: object, signal?: AbortSignal) {
    const r = await fetch("/api/" + endpoint, {
      method: "POST",
      signal,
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
    setConversation([]);
    setAnswer(undefined);
    setTarget(undefined);
    setChangeFocus(undefined);
    setOldFocus(undefined);
    version.current = s.version;
    const own = s.layers.find((l) => l.actor === user.id);
    setMarks(own?.marks ?? []);
    setUndo([]);
    setRedo([]);
    editText(undefined);
    latest.current = { marks: own?.marks ?? [], note: own?.note ?? "" };
    setNote(own?.note ?? "");
    setDirty(false);
  }
  useEffect(() => {
    void refresh().catch((e) => setError(errorText(e)));
  }, []);
  useEffect(() => {
    if (!reader) {
      setReadyPages(new Set());
      setStroke(undefined);
    }
  }, [page, reader]);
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
    flush.current = busy || !!stroke || !!editing ? async () => false : save;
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
  }, [dirty, marks, note, busy, stroke, editing]);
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
  function update(m: Mark[], direction: "undo" | "redo" | "edit" = "edit") {
    setShowMarks(true);
    setUndo(
      direction === "undo" ? undo.slice(0, -1) : [...undo.slice(-59), marks],
    );
    setRedo(
      direction === "undo"
        ? [...redo, marks]
        : direction === "redo"
          ? redo.slice(0, -1)
          : [],
    );
    latest.current.marks = m;
    edits.current++;
    setMarks(m);
    setDirty(true);
  }
  function startText(page: number, point: Point, index = -1) {
    const existing = marks[index];
    if (existing?.kind === "TEXT") editText({ mark: existing, index });
    else if (marks.length < 60)
      editText({
        index: -1,
        mark: {
          kind: "TEXT",
          points: [point],
          page,
          color: penColor,
          text: "",
          ...textDefaults,
        },
      });
  }
  function position(e: React.MouseEvent<SVGSVGElement>): Point {
    const rect = e.currentTarget.getBoundingClientRect();
    const unit = (v: number) =>
      Math.min(1, Math.max(0, Math.round(v * 10000) / 10000));
    return [
      unit((e.clientX - rect.left) / rect.width),
      unit((e.clientY - rect.top) / rect.height),
    ];
  }
  const suggest = (s: Snippet) => {
    if (reader) side.current?.scrollTo(0, 0);
    goTo(s.page, s);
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
  function followChange(c: Change) {
    setTarget(undefined);
    setFocusLine(undefined);
    if (c.after) goTo(c.after.page, c.after);
    setChangeFocus(c.after);
    setOldFocus(c.before);
    if (original && c.before) {
      setOldJump({ page: c.before.page, line: c.before });
      setLayout(narrow ? (c.after ? "current" : "old") : "balanced");
      if (narrow || !pinned) hidePanel();
    }
  }
  function followSummary(l: Snippet) {
    suggest(l);
    if (original && ai?.previous?.hash === original.hash) {
      const match = changes(ai.removed, ai.added).find(
        (c) =>
          c.after === l || (c.after && lineAnchor(c.after) === lineAnchor(l)),
      );
      if (match?.before) {
        setOldFocus(match.before);
        setOldJump({ page: match.before.page, line: match.before });
        if (!narrow) setLayout("balanced");
      }
    }
  }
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
  const focused =
    focusLine && (reader || focusLine.page === page)
      ? hints.indexOf(focusLine)
      : -1;
  const active = [
    ...(showMarks ? readOnly.flatMap((l) => l.marks) : []),
    ...(showMarks ? marks : []),
    ...(stroke ? [stroke] : []),
    ...(target ? [aiMark(target, markerColor)] : []),
  ];
  function applyTarget(line: Snippet) {
    setHandled((old) => new Set(old).add(lineAnchor(line)));
    update([...marks, aiMark(line, markerColor)]);
    setTarget(undefined);
  }
  const preview = target && (
    <div className="decision-note">
      <strong>Pratinjau · Hal. {target.page}</strong>
      <p>{target.quote}</p>
      {reader && (
        <button onClick={() => goTo(target.page, target)}>
          Lihat kutipan di buku
        </button>
      )}
      {editable && (
        <button
          disabled={blocked || marks.length >= 60 || target.quote.length > 300}
          onClick={() => applyTarget(target)}
        >
          Terapkan sorotan
        </button>
      )}
      <button onClick={() => setTarget(undefined)}>Tutup pratinjau</button>
    </div>
  );
  const signing = director && decision === "APPROVED" ? state.signing : null;
  const needsInk =
    !!signing && (signing.seal.required || ink.length > 0) && !validInk(ink);
  const clarification = !!state.threadCount || !!state.questions;
  const confirmation = decision && (
    <>
      {paper && (
        <>
          <strong>
            {outcomes[decision]} · {label(item)} · R{item.revision_no}
          </strong>
          <p>SHA-256 · {book.hash.slice(0, 16)}…</p>
        </>
      )}
      {director && decision !== "APPROVED" && (
        <ReasonPicker
          item={item}
          purpose={decision}
          selected={template}
          hasText={!!reason}
          disabled={busy}
          apply={(text, id) => {
            setReason(text);
            selectTemplate(id);
          }}
        />
      )}
      <label>
        Alasan Direktur (opsional)
        <textarea
          value={reason}
          maxLength={500}
          onChange={(e) => {
            setReason(e.target.value);
            if (!e.target.value.trim()) selectTemplate(undefined);
          }}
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
      {signing && (
        <DecisionInk policy={signing} ink={ink} change={setInk} busy={busy} />
      )}
      <div className={paper ? "stack" : "forward-actions"}>
        {director && (
          <Dialog.Close className="secondary" ref={cancel} disabled={busy}>
            Tidak
          </Dialog.Close>
        )}
        <button
          className="primary"
          disabled={
            blocked ||
            (!!template && incomplete(reason)) ||
            needsInk ||
            (paper && !returned)
          }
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
                ...(signing ? { signingVersion: signing.version, ink } : {}),
                version: version.current,
                outcome: decision,
                template,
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
          {paper ? (
            <>
              <FileCheck2 />
              Konfirmasi keputusan
            </>
          ) : busy ? (
            "Menyimpan…"
          ) : (
            "Ya"
          )}
        </button>
        {paper && (
          <button disabled={blocked} onClick={() => setDecision(undefined)}>
            Batal
          </button>
        )}
      </div>
    </>
  );
  const autoHide = () => {
    if (reader && panel && (!pinned || compact())) hidePanel();
  };
  return (
    <div
      className={reader ? "desk director-desk" : "desk"}
      data-v2={flags.workspace}
      data-panel={panel}
    >
      <div
        ref={viewer}
        onWheel={() => {
          if (!stroke) autoHide();
        }}
        onPointerDown={(e) => {
          if (!tool && scroller.current?.contains(e.target as Node)) autoHide();
        }}
        className={"viewer" + (full ? " is-full" : "")}
      >
        <div className="row justify-between">
          <div className="row">
            {!reader && (
              <button
                aria-label="Sebelumnya"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                <ChevronLeft />
              </button>
            )}
            <strong>
              Hal. {onlyOld ? oldPage : page} /{" "}
              {onlyOld ? original.pages : book.pages}
            </strong>
            {!reader && (
              <button
                aria-label="Berikutnya"
                disabled={page >= book.pages}
                onClick={() => setPage(page + 1)}
              >
                <ChevronRight />
              </button>
            )}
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
                if (!reader) scroller.current?.scrollTo(0, 0);
                else if (scroller.current) scroller.current.scrollLeft = 0;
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
            {!reader && (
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
            )}
          </div>
          {!onlyOld && (
            <a
              aria-label="Unduh buku PDF"
              title="Unduh buku PDF"
              href={book.url}
              onClick={() => setDownloaded(true)}
              download={label(item) + "-r" + item.revision_no + ".pdf"}
            >
              <Download /> <span>Unduh buku PDF</span>
            </a>
          )}
          {reader && (
            <button
              ref={toggle}
              className="reader-toggle"
              aria-expanded={panel}
              aria-controls="director-panel"
              onClick={() => {
                if (panel) hidePanel();
                else {
                  if (flags.workspace) setTab("review");
                  setPanel(true);
                }
              }}
            >
              {panel ? <PanelRightClose /> : <PanelRightOpen />} AI Review
            </button>
          )}
        </div>
        {editable && !onlyOld && (
          <AnnotationTools
            tool={tool}
            visible={showMarks}
            toggleVisible={() => {
              setTool(null);
              setShowMarks(!showMarks);
            }}
            select={(next) => {
              setShowMarks(true);
              setTool(next);
            }}
            ink={penColor}
            setInk={setPenColor}
            marker={markerColor}
            setMarker={setMarkerColor}
            blocked={busy || !!stroke}
            limit={marks.length >= 60}
            undo={
              undo.length || marks.length
                ? () => update(undo.at(-1) ?? marks.slice(0, -1), "undo")
                : undefined
            }
            redo={redo.length ? () => update(redo.at(-1)!, "redo") : undefined}
          />
        )}
        {!editable &&
          !onlyOld &&
          state.layers.some((l) => l.marks.length > 0) && (
            <button
              type="button"
              className="annotation-reopen secondary"
              onClick={() => setShowMarks(!showMarks)}
            >
              {showMarks ? <Eye /> : <EyeOff />}
              {showMarks ? "Sembunyikan anotasi" : "Tampilkan anotasi"}
            </button>
          )}
        {editable && editing && (
          <TextEditor
            initial={editing.mark}
            marker={markerColor}
            close={() => editText(undefined)}
            commit={(next) => {
              update(
                editing.index < 0
                  ? [...marks, next]
                  : marks.map((m, i) => (i === editing.index ? next : m)),
              );
              editText(undefined);
              setTool(null);
            }}
          />
        )}
        {original && (
          <div className="v2-presets">
            <button
              aria-pressed={onlyOld}
              onClick={() => preset(onlyOld ? "current" : "old")}
            >
              {onlyOld ? "Kembali ke revisi" : "Original"}
            </button>
            {!narrow && (
              <button
                aria-pressed={showBoth}
                onClick={() => preset(showBoth ? "current" : "balanced")}
              >
                {showBoth ? "Tutup perbandingan" : "Seimbang"}
              </button>
            )}
            {showBoth && (
              <input
                type="range"
                aria-label="Lebar original"
                min="30"
                max="70"
                value={split}
                onChange={(e) => preset(layout, Number(e.target.value))}
              />
            )}
          </div>
        )}
        <div className={flags.workspace ? "v2-books" : "v2-pass"}>
          {original && (showBoth || onlyOld) && (
            <div
              className="v2-book previous"
              style={{ flexBasis: onlyOld ? "100%" : split + "%" }}
            >
              <div className="v2-caption">
                Original · R{original.revision_no}.{original.snapshot_no} ·{" "}
                {original.hash.slice(0, 8)} · {oldPage}/{original.pages}{" "}
                {oldFocus && <strong>Nilai lama</strong>}
              </div>
              <BookPages
                original
                scroller={oldScroller}
                continuous
                pages={original.pages}
                page={oldPage}
                zoom={zoom}
                jump={oldJump}
                onPage={setOldPage}
                onReady={() => {}}
                load={(n, signal) =>
                  binary(
                    "ORIGINAL_PAGE",
                    { page: n, previousHash: original.hash },
                    signal,
                  )
                }
                overlay={(n) =>
                  oldFocus?.page === n && (
                    <svg
                      aria-hidden
                      viewBox="0 0 1000 1415"
                      preserveAspectRatio="none"
                    >
                      <Ink mark={aiMark(oldFocus, "gold")} automatic focused />
                    </svg>
                  )
                }
              />
            </div>
          )}
          <div
            className={flags.workspace ? "v2-book current" : "v2-pass"}
            inert={onlyOld}
            data-hidden={onlyOld}
          >
            {original && (
              <div className="v2-caption">
                Revisi aktif · R{item.revision_no}.{item.snapshot_no} ·{" "}
                {book.hash.slice(0, 8)}{" "}
                {changeFocus && <strong>Berubah</strong>}
              </div>
            )}
            <BookPages
              scroller={scroller}
              continuous={reader}
              drawingPage={stroke?.page}
              pages={book.pages}
              page={page}
              zoom={zoom}
              jump={jump}
              onPage={setPage}
              onReady={(n) =>
                setReadyPages((prev) =>
                  prev.has(n) ? prev : new Set(prev).add(n),
                )
              }
              load={(n, signal) => binary("PAGE", { page: n }, signal)}
              overlay={(page) => (
                <svg
                  aria-label="Kanvas anotasi"
                  viewBox="0 0 1000 1415"
                  preserveAspectRatio="none"
                  style={{
                    touchAction:
                      editable && tool && tool !== "TEXT" ? "none" : "auto",
                    cursor: editable && tool ? "crosshair" : "auto",
                  }}
                  tabIndex={editable && tool === "TEXT" ? 0 : undefined}
                  onKeyDown={(e) => {
                    if (
                      editable &&
                      !busy &&
                      tool === "TEXT" &&
                      e.key === "Enter"
                    ) {
                      e.preventDefault();
                      startText(page, [0.28, 0.45]);
                    }
                  }}
                  onClick={(e) => {
                    if (!editable || busy || tool !== "TEXT") return;
                    const hit = (e.target as Element).closest<HTMLElement>(
                      "[data-text-index]",
                    );
                    startText(
                      page,
                      position(e),
                      Number(hit?.dataset.textIndex ?? -1),
                    );
                  }}
                  onPointerDown={(e) => {
                    if (
                      !editable ||
                      !tool ||
                      tool === "TEXT" ||
                      !e.currentTarget.parentElement?.querySelector("img")
                        ?.naturalWidth ||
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
                      color: tool === "HIGHLIGHT" ? markerColor : penColor,
                      points: [position(e)],
                    });
                  }}
                  onPointerMove={(e) => {
                    if (stroke?.page !== page || !e.isPrimary) return;
                    const p = position(e);
                    if (stroke.kind !== "PEN" && stroke.kind !== "SIGN")
                      setStroke({ ...stroke, points: [stroke.points[0], p] });
                    else if (stroke.points.length < 399)
                      setStroke({ ...stroke, points: [...stroke.points, p] });
                  }}
                  onPointerCancel={() => setStroke(undefined)}
                  onLostPointerCapture={() => setStroke(undefined)}
                  onPointerUp={(e) => {
                    if (stroke?.page !== page || !e.isPrimary) return;
                    setStroke(undefined);
                    const end = position(e),
                      first = stroke.points[0];
                    if (
                      (stroke.kind === "RECT" || stroke.kind === "ELLIPSE") &&
                      (Math.abs(first[0] - end[0]) < 0.003 ||
                        Math.abs(first[1] - end[1]) < 0.003)
                    )
                      return;
                    const points =
                      stroke.kind === "PEN" || stroke.kind === "SIGN"
                        ? [...stroke.points, end]
                        : [first, end];
                    update([...marks, { ...stroke, points }]);
                  }}
                >
                  {showHighlights &&
                    hints.map((s) =>
                      s.page === page &&
                      (!changeFocus ||
                        lineAnchor(s) !== lineAnchor(changeFocus)) &&
                      (!target || lineAnchor(s) !== lineAnchor(target)) ? (
                        <Ink
                          key={lineAnchor(s)}
                          mark={aiMark(s, "gold")}
                          automatic
                          focused={s === focusLine}
                        />
                      ) : null,
                    )}
                  {changeFocus?.page === page && (
                    <Ink mark={aiMark(changeFocus, "gold")} automatic focused />
                  )}
                  {active
                    .filter((m) => m.page === page)
                    .map((m, i) => (
                      <Ink
                        key={i}
                        mark={m}
                        textIndex={
                          editable &&
                          tool === "TEXT" &&
                          m.kind === "TEXT" &&
                          marks.includes(m)
                            ? marks.indexOf(m)
                            : undefined
                        }
                      />
                    ))}
                </svg>
              )}
            />
          </div>
        </div>
        {(full || (reader && !decision)) && error && (
          <p role="alert">{error}</p>
        )}
        {!onlyOld && !!hints.length && (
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
                goTo(next.page, next);
                setFocusLine(next);
              }}
            >
              {focused < 0 ? "Telusuri" : focused + 1 + " / " + hints.length}
              <ChevronRight />
            </button>
          </div>
        )}
        {editable && !reader && (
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
      {reader && panel && <div className="reader-shade" onClick={hidePanel} />}
      {reader && panel && !full && (
        <ReviewDivider
          key={user.id + ":" + narrow}
          user={user.id}
          narrow={narrow}
        />
      )}
      <div
        className="desk-side"
        ref={side}
        id={reader ? "director-panel" : undefined}
        inert={reader && !panel}
      >
        {reader && (
          <div className="reader-nav">
            <div className="row justify-between">
              <h3 className="row">
                <Sparkles /> AI Review
              </h3>
              <div className="row">
                <button
                  className="reader-pin"
                  aria-label="Sematkan panel"
                  title={
                    pinned
                      ? "Lepas sematan agar panel otomatis tersembunyi saat membaca"
                      : "Sematkan panel"
                  }
                  aria-pressed={pinned}
                  onClick={() => setPinned(!pinned)}
                >
                  {pinned ? <Pin /> : <PinOff />}
                </button>
                <button aria-label="Sembunyikan panel" onClick={hidePanel}>
                  <PanelRightClose />
                </button>
              </div>
            </div>
            <div className="reader-tabs">
              <button
                aria-pressed={tab === "review"}
                onClick={() => setTab("review")}
              >
                <Highlighter />
                Sorotan
              </button>
              <button
                aria-pressed={tab === "chat"}
                onClick={() => setTab("chat")}
              >
                <MessageCircle />
                AI Chat
              </button>
              <button
                aria-pressed={tab === "detail"}
                onClick={() => setTab("detail")}
              >
                <Info />
                {secret ? "Periksa" : "Detail"}
              </button>
            </div>
          </div>
        )}
        {!reader && error && <p role="alert">{error}</p>}
        {clarification &&
          (secret || (director && !!data.outcome)) &&
          (!reader || tab === "detail") && (
            <section>
              <QuestionButton
                item={item}
                role={user.role}
                initial={state.openCount}
              />
            </section>
          )}
        {secret && !data.outcome && (!reader || tab === "detail") && (
          <section>
            {onlyOld ? (
              <button className="primary" onClick={() => preset("current")}>
                Kembali ke revisi aktif
              </button>
            ) : (
              <>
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
                          reference={
                            label(item) + " / Revisi " + item.revision_no
                          }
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
                    submit={(reason, template) =>
                      perform(async () => {
                        await api("proposals/" + item.id + "/correction", {
                          template,
                          revision: item.revision,
                          reason,
                        });
                        finish("Koreksi diminta. Verifikasi baru diperlukan.");
                      })
                    }
                  />
                )}
              </>
            )}
          </section>
        )}
        {(!reader || tab === "detail") && (
          <>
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
                  aria-current={
                    page >= first && page <= last ? "page" : undefined
                  }
                  onClick={() => {
                    goTo(first);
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
                  <p>
                    {data.scan_hash ? "Pindaian terlampir" : "Tanpa pindaian"}
                  </p>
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
                          setTimeout(
                            () => URL.revokeObjectURL(link.href),
                            10000,
                          );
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
                  <button
                    disabled={blocked || !dirty}
                    onClick={() => void save()}
                  >
                    Simpan draf
                  </button>
                </div>
                {marks.map((m, i) => (
                  <div key={i} className="mark-row">
                    <span>
                      Hal. {m.page} ·{" "}
                      {m.kind === "TEXT"
                        ? m.text
                        : m.kind === "AI"
                          ? m.quote
                          : tools[m.kind][0]}
                    </span>
                    {m.kind === "TEXT" && (
                      <button
                        disabled={blocked}
                        onClick={() => editText({ mark: m, index: i })}
                      >
                        Edit teks
                      </button>
                    )}
                    <button
                      disabled={blocked}
                      onClick={() =>
                        update(
                          marks.map((v, k) =>
                            i === k
                              ? {
                                  ...v,
                                  color:
                                    v.kind === "AI" || v.kind === "HIGHLIGHT"
                                      ? markerColor
                                      : penColor,
                                }
                              : v,
                          ),
                        )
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
          </>
        )}
        {reader && !ai && tab !== "detail" && (
          <p>AI tidak tersedia. Periksa buku secara manual.</p>
        )}
        {ai && (!reader || tab !== "detail") && (
          <section className={reader ? "reader-analysis" : undefined}>
            {!reader && (
              <h3 className="row">
                <Sparkles />
                Bantuan AI lokal
              </h3>
            )}
            {reader && (
              <p className="reader-info">
                {tab === "chat"
                  ? "Tanyakan isi proposal. Jawaban mengacu pada kutipan dokumen."
                  : "Pencarian lokal · Cocokkan hasil OCR dengan buku."}
              </p>
            )}
            {reader && preview}
            {state.checks && (!reader || tab === "review") && (
              <div className="tool-fields">
                <h3>AI Playbook · v{state.checks.version}</h3>
                <small>
                  Bandingkan temuan dengan sumber. Keputusan tetap pada
                  Direktur.
                </small>
                <Findings
                  items={state.checks.findings}
                  follow={followSummary}
                />
              </div>
            )}
            {(!reader || tab === "review") && (
              <>
                {ai.previous && (flags.table || flags.navigation) && (
                  <button
                    className="secondary"
                    onClick={() => {
                      side.current
                        ?.querySelector<HTMLElement>(".v2-compare")
                        ?.scrollIntoView({ block: "start" });
                      side.current
                        ?.querySelector<HTMLElement>(".v2-compare button")
                        ?.focus({ preventScroll: true });
                    }}
                  >
                    Lihat perbandingan revisi
                  </button>
                )}
                {flags.assistant && ai.status === "READY" && (
                  <Summary ai={ai} hash={book.hash} follow={followSummary} />
                )}
                {reader && !flags.assistant && ai.status === "READY" && (
                  <>
                    <h3>Sorotan penting · {hints.length}</h3>
                    {!hints.length && (
                      <p>
                        Tidak ada sorotan otomatis. Periksa catatan dan isi
                        buku.
                      </p>
                    )}
                    {hints.map((l) => (
                      <button
                        className="suggestion reader-quote"
                        key={lineAnchor(l)}
                        onClick={() => suggest(l)}
                      >
                        <small>Hal. {l.page}</small>
                        {l.quote}
                        <ChevronRight />
                      </button>
                    ))}
                  </>
                )}
                {!reader && !!hints.length && (
                  <p className="hint">
                    Sorotan kuning otomatis membantu Sekretaris dan Direktur
                    menemukan poin penting. Cocokkan dengan dokumen asli. Pilih
                    kutipan lalu Terapkan sorotan untuk menyimpan tanda dalam
                    catatan.
                  </p>
                )}
                {ai.findings && (
                  <>
                    <strong>
                      SOP pemeriksaan · {ai.findings.length} aturan
                    </strong>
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
                          <p
                            className={r.kind === "REQUIRED" ? "warn" : "hint"}
                          >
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
              </>
            )}
            {ai.status === "UNAVAILABLE" ? (
              <p className="warn">
                AI UNAVAILABLE · Tinjau seluruh isi buku secara manual.
              </p>
            ) : (
              <>
                {(!reader || tab === "review") && (
                  <>
                    {!reader && (
                      <p>
                        {label(item)} · R{item.revision_no} · OCR dan pencarian
                        kutipan
                      </p>
                    )}
                    {ai.previous && (
                      <p className="hint" data-testid="attachment-diff-note">
                        Isi lampiran tidak dibandingkan
                        {state.attachmentDiff?.some(
                          (a) => a.status === "REPLACED",
                        )
                          ? "; file lampiran diganti (" +
                            state.attachmentDiff
                              .filter((a) => a.status === "REPLACED")
                              .map((a) => a.filename)
                              .join(", ") +
                            ")."
                          : state.attachmentDiff?.length
                            ? "; daftar lampiran berubah (" +
                              state.attachmentDiff
                                .map((a) => a.filename)
                                .join(", ") +
                              ")."
                            : "."}
                      </p>
                    )}
                    {ai.previous && (flags.table || flags.navigation) ? (
                      <>
                        <small>
                          Versi sebelumnya · {ai.previous.hash.slice(0, 10)}
                          {!original && " · Kutipan OCR saja"}
                        </small>
                        <Comparison
                          flags={flags}
                          removed={ai.removed}
                          added={ai.added}
                          follow={followChange}
                          checks={
                            secret
                              ? { seen: seenChanges, setSeen: setSeenChanges }
                              : undefined
                          }
                        />
                      </>
                    ) : ai.previous ? (
                      <details open>
                        <summary>
                          {reader
                            ? "Perbandingan revisi"
                            : "Perubahan dari versi sebelumnya"}
                        </summary>
                        {reader && !!ai.removed.length && (
                          <strong>
                            Versi sebelumnya · {ai.removed.length} baris hilang
                          </strong>
                        )}
                        {ai.removed.map((l, i) => (
                          <p className="reader-removed" key={i}>
                            − Hal. {l.page} · {l.quote}
                          </p>
                        ))}
                        {reader && !!ai.added.length && (
                          <strong>
                            Versi aktif · {ai.added.length} baris baru
                          </strong>
                        )}
                        {ai.added.map((l, i) => (
                          <button
                            className="suggestion reader-added"
                            key={i}
                            onClick={() => suggest(l)}
                          >
                            + Hal. {l.page} · {l.quote}
                          </button>
                        ))}
                        {!ai.removed.length && !ai.added.length && (
                          <p>Tidak ada perubahan teks yang terdeteksi.</p>
                        )}
                      </details>
                    ) : (
                      <div>
                        {reader && <h3>Perbandingan</h3>}
                        <p>Belum ada versi pembanding.</p>
                      </div>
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
                    {!reader &&
                      hints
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
                  </>
                )}
                {(!reader || tab === "chat") && (
                  <>
                    {flags.prompts && (
                      <div className="v2-prompts">
                        {[
                          "Cari total",
                          "Cari pembayaran",
                          "Apa perubahan revisi?",
                          ...(ai.findings ? ["Apa SOP yang berlaku?"] : []),
                        ].map((q) => (
                          <button
                            type="button"
                            key={q}
                            onClick={() => setQuery(q)}
                          >
                            {q}
                          </button>
                        ))}
                      </div>
                    )}
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void perform(async () => {
                          const r = await send<Answer>("ASK", {
                            question: query,
                          });
                          if (flags.prompts)
                            setConversation((history) =>
                              [
                                { question: query, answer: r },
                                ...history,
                              ].slice(0, 10),
                            );
                          setAnswer(r);
                          if (r.preview) {
                            if (reader && (compact() || !pinned))
                              setTarget(r.preview);
                            else suggest(r.preview);
                          } else setTarget(undefined);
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
                    {flags.prompts && conversation.length > 1 && (
                      <details>
                        <summary>
                          Pertanyaan sebelumnya · {conversation.length - 1}
                        </summary>
                        {conversation
                          .slice(1)
                          .map(({ question, answer }, i) => (
                            <div className="v2-history" key={i}>
                              <strong>{question}</strong>
                              <p className="whitespace-pre-line">
                                {answer.text}
                              </p>
                              {answer.citations.map((l, j) => (
                                <button
                                  className="suggestion"
                                  key={j}
                                  onClick={() => suggest(l)}
                                >
                                  Hal. {l.page} · {l.quote}
                                </button>
                              ))}
                            </div>
                          ))}
                      </details>
                    )}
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
                            {r.idr.toLocaleString("id-ID")} ·{" "}
                            {date(r.queried_at)}
                          </p>
                        ))}
                      </div>
                    )}
                  </>
                )}
                {!reader && preview}
              </>
            )}
          </section>
        )}
        {paper && !data.outcome && (
          <section>
            <h3>Kertas · akun kelolaan · operator {user.id}</h3>
            {!printed ? (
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
              confirmation
            )}
          </section>
        )}
        {(!reader || tab === "detail") && (
          <>
            <details>
              <summary>Jejak pemeriksaan</summary>
              {data.signed && (
                <p>
                  Tanda tangan keputusan elektronik tercatat pada persetujuan.
                </p>
              )}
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
          </>
        )}
      </div>
      {secret && reader && !data.outcome && (
        <div className="decision-bar">
          <span>
            {saving
              ? "Menyimpan…"
              : dirty
                ? "Belum tersimpan"
                : "Pemeriksaan Sekretaris"}
          </span>
          <button
            className="primary"
            onClick={() => {
              if (onlyOld) setLayout("current");
              setPanel(true);
              setTab("detail");
              side.current?.scrollTo(0, 0);
            }}
          >
            Periksa proposal
          </button>
        </div>
      )}
      {director && !data.outcome && editable && (
        <div className="decision-bar">
          <span aria-live="polite">
            {saving
              ? "Menyimpan…"
              : dirty
                ? "Belum tersimpan"
                : version.current
                  ? "Draf tersimpan"
                  : "Keputusan Direktur"}
          </span>
          {!onlyOld && clarification && (
            <QuestionButton
              role={user.role}
              item={item}
              page={page}
              hash={book.hash}
              options={state.questions}
              initial={state.openCount}
            />
          )}
          {onlyOld ? (
            <button className="primary" onClick={() => preset("current")}>
              Kembali ke revisi aktif
            </button>
          ) : (
            (["REVISION_REQUIRED", "REJECTED", "APPROVED"] as const).map(
              (d) => {
                const Icon =
                  d === "APPROVED" ? Check : d === "REJECTED" ? X : RotateCcw;
                return (
                  <button
                    className={"reader-action " + d}
                    key={d}
                    disabled={blocked || !!stroke}
                    aria-haspopup="dialog"
                    onClick={(event) => {
                      decisionTrigger.current = event.currentTarget;
                      setReason("");
                      selectTemplate(undefined);
                      setInk([]);
                      setDecision(d);
                    }}
                  >
                    <Icon />
                    {outcomes[d]}
                  </button>
                );
              },
            )
          )}
          <Dialog.Root
            open={!!decision}
            onOpenChange={(open) => {
              if (!open && !busy) {
                setDecision(undefined);
                setInk([]);
              }
            }}
          >
            <Dialog.Portal>
              <Dialog.Overlay className="overlay forward-overlay" />
              <Dialog.Content
                className="forward-popup reader-confirm"
                role="alertdialog"
                onPointerDownOutside={(event) => event.preventDefault()}
                onCloseAutoFocus={(event) => {
                  if (decisionTrigger.current?.isConnected) {
                    event.preventDefault();
                    decisionTrigger.current.focus({ preventScroll: true });
                  }
                }}
                onOpenAutoFocus={(e) => {
                  e.preventDefault();
                  cancel.current?.focus({ preventScroll: true });
                }}
              >
                <Dialog.Title>
                  {decision && outcomes[decision]} proposal ini?
                </Dialog.Title>
                <Dialog.Description>
                  <span className="forward-reference">
                    <span className="eyebrow">
                      {label(item)} / Revisi {item.revision_no}
                    </span>
                    <strong>{item.title}</strong>
                    <span className="forward-ai">
                      Elektronik · SHA-256 {book.hash.slice(0, 16)}…
                    </span>
                  </span>
                  Keputusan akan dicatat dan Sekretaris akan diberi tahu. Hasil
                  belum dirilis.
                </Dialog.Description>
                {error && <p role="alert">{error}</p>}
                {state.checks && (
                  <small>
                    AI Playbook ·{" "}
                    {state.checks.findings.filter((f) => f.warning).length}{" "}
                    temuan perlu ditinjau
                  </small>
                )}
                {confirmation}
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      )}
    </div>
  );
}
