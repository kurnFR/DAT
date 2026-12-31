"use client";
import { useRef, useState, type ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Check,
  Circle,
  Eye,
  EyeOff,
  Hand,
  Highlighter,
  Italic,
  List,
  ListOrdered,
  Palette,
  PenLine,
  Redo2,
  Signature,
  Square,
  Strikethrough,
  Type,
  Underline,
  Undo2,
  X,
} from "lucide-react";
import { hex, parseHex, palette, maxLines, maxText } from "../lib/annotations";
import type { Mark } from "../lib/review";

export type TextMark = Extract<Mark, { kind: "TEXT" }>;
export const tools = {
  PEN: ["Pena", PenLine],
  SIGN: ["Paraf", Signature],
  HIGHLIGHT: ["Stabilo", Highlighter],
  STRIKE: ["Coret", Strikethrough],
  RECT: ["Kotak", Square],
  ELLIPSE: ["Lingkaran", Circle],
  TEXT: ["Teks", Type],
} as const;
export type Tool = keyof typeof tools;
type ButtonProps = {
  label: string;
  children: ReactNode;
  run: () => void;
  pressed?: boolean;
  disabled?: boolean;
};
function IconButton({ label, children, run, pressed, disabled }: ButtonProps) {
  return (
    <button
      className="annotation-button"
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={run}
    >
      {children}
    </button>
  );
}

const presets = {
  Hitam: "#151515",
  Merah: palette.red,
  Jingga: "#E57018",
  Kuning: palette.gold,
  Hijau: palette.teal,
  Biru: palette.blue,
  Ungu: "#7D3CBC",
  "Merah muda": "#DC2874",
};
function Popup({
  title,
  children,
  close,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  wide?: boolean;
}) {
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <Dialog.Portal container={document.fullscreenElement}>
        <Dialog.Overlay className="overlay annotation-overlay" />
        <Dialog.Content
          aria-describedby={undefined}
          className={"annotation-dialog" + (wide ? " annotation-editor" : "")}
          onPointerDownOutside={(e) => e.preventDefault()}
          onOpenAutoFocus={(e) => {
            const input = (
              e.currentTarget as HTMLElement
            )?.querySelector<HTMLElement>("[data-initial]");
            if (input) {
              e.preventDefault();
              input.focus();
            }
          }}
        >
          <div className="annotation-heading">
            <Dialog.Title>{title}</Dialog.Title>
            <IconButton label="Batal dan tutup" run={close}>
              <X />
            </IconButton>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function ColorButton({
  label,
  value,
  change,
  marker = false,
  clear,
}: {
  label: string;
  value: string;
  change: (v: string) => void;
  marker?: boolean;
  clear?: () => void;
}) {
  const [draft, set] = useState<string>();
  const trigger = useRef<HTMLButtonElement>(null);
  const chosen = parseHex(draft ?? "");
  function close() {
    set(undefined);
    trigger.current?.focus({ preventScroll: true });
  }
  return (
    <>
      <button
        type="button"
        className="annotation-button ink-chip"
        ref={trigger}
        title={label + " · " + hex(value)}
        aria-label={label}
        aria-haspopup="dialog"
        onClick={() => set(hex(value).toUpperCase())}
      >
        {marker ? (
          <Highlighter />
        ) : label === "Warna teks" ? (
          <span>A</span>
        ) : (
          <Palette />
        )}
        <i style={{ background: hex(value) }} />
      </button>
      {draft !== undefined && (
        <Popup title={label} close={close}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (chosen) {
                change(chosen);
                close();
              }
            }}
          >
            <div className="annotation-palette">
              {Object.entries(presets).map(([key, code]) => (
                <button
                  type="button"
                  key={key}
                  aria-label={key}
                  title={key}
                  aria-pressed={chosen === code.toUpperCase()}
                  style={{ backgroundColor: code }}
                  onClick={() => set(code.toUpperCase())}
                />
              ))}
            </div>
            <div className="annotation-code">
              <label>
                Pilih warna
                <input
                  aria-label="Pilih warna"
                  type="color"
                  value={chosen ?? hex(value)}
                  onChange={(e) => set(e.target.value.toUpperCase())}
                />
              </label>
              <label>
                Kode HEX
                <input
                  data-initial
                  value={draft}
                  aria-invalid={!chosen}
                  placeholder="#2563EB"
                  onFocus={(e) => e.target.select()}
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={7}
                  onChange={(e) => set(e.target.value)}
                />
              </label>
            </div>
            {!chosen && (
              <p role="alert">
                Gunakan 3 atau 6 digit heksadesimal, misalnya #08F atau #0088FF.
              </p>
            )}
            <div className="annotation-actions">
              {clear && (
                <button
                  type="button"
                  className="secondary"
                  onClick={() => {
                    clear();
                    close();
                  }}
                >
                  Tanpa latar
                </button>
              )}
              <button className="primary" disabled={!chosen}>
                <Check />
                Pakai warna
              </button>
            </div>
          </form>
        </Popup>
      )}
    </>
  );
}

export function AnnotationTools({
  tool,
  visible,
  toggleVisible,
  select,
  ink,
  marker,
  setInk,
  setMarker,
  undo,
  redo,
  blocked,
  limit,
}: {
  tool: Tool | null;
  visible: boolean;
  toggleVisible: () => void;
  select: (t: Tool | null) => void;
  ink: string;
  marker: string;
  setInk: (c: string) => void;
  setMarker: (c: string) => void;
  undo?: () => void;
  redo?: () => void;
  blocked: boolean;
  limit: boolean;
}) {
  const [hidden, hide] = useState(false);
  if (hidden)
    return (
      <button
        type="button"
        className="annotation-reopen secondary"
        onClick={() => hide(false)}
      >
        <PenLine />
        Anotasi
      </button>
    );
  function toolButton(key: Tool) {
    const [name, Icon] = tools[key];
    return (
      <IconButton
        key={key}
        label={name}
        pressed={tool === key}
        run={() => select(key === tool ? null : key)}
      >
        <Icon />
      </IconButton>
    );
  }
  return (
    <div className="annotation-strip">
      <div className="annotation-bar" role="group" aria-label="Alat anotasi">
        <div className="annotation-group">
          <IconButton label="Baca" pressed={!tool} run={() => select(null)}>
            <Hand />
          </IconButton>
          {toolButton("PEN")}
          {toolButton("SIGN")}
          {toolButton("HIGHLIGHT")}
          {toolButton("STRIKE")}
        </div>
        <div className="annotation-group">
          {toolButton("RECT")}
          {toolButton("ELLIPSE")}
          {toolButton("TEXT")}
        </div>
        <div className="annotation-group">
          <ColorButton label="Warna tinta" value={ink} change={setInk} />
          <ColorButton
            label="Warna stabilo"
            marker
            value={marker}
            change={setMarker}
          />
        </div>
        <div className="annotation-group">
          <IconButton
            label="Urungkan"
            disabled={blocked || !undo}
            run={() => undo?.()}
          >
            <Undo2 />
          </IconButton>
          <IconButton
            label="Ulangi"
            disabled={blocked || !redo}
            run={() => redo?.()}
          >
            <Redo2 />
          </IconButton>
          <IconButton
            label={visible ? "Sembunyikan anotasi" : "Tampilkan anotasi"}
            run={toggleVisible}
            disabled={blocked}
          >
            {visible ? <Eye /> : <EyeOff />}
          </IconButton>
          <IconButton
            label="Tutup alat anotasi"
            run={() => {
              select(null);
              hide(true);
            }}
          >
            <X />
          </IconButton>
        </div>
      </div>
      {(!visible || limit || tool) && (
        <div className="annotation-tip" aria-live="polite">
          {!visible
            ? "Anotasi disembunyikan. Ketuk ikon mata untuk menampilkannya."
            : limit
              ? "Batas 60 tanda tercapai. Hapus satu untuk menambah anotasi."
              : tool === "TEXT"
                ? "Teks · Ketuk dokumen untuk menulis atau mengedit teks."
                : tool &&
                  tools[tool][0] +
                    " · " +
                    (tool === "PEN" || tool === "SIGN"
                      ? "Goreskan pada dokumen."
                      : "Tarik dari titik awal ke titik akhir.")}
        </div>
      )}
    </div>
  );
}

// Both the editor and the PDF overlay display plain text, never user HTML.
export function StyledText({ mark }: { mark: TextMark }) {
  return (
    <div
      className="annotation-copy"
      style={{
        color: hex(mark.color),
        fontWeight: mark.bold ? 700 : 400,
        fontStyle: mark.italic ? "italic" : "normal",
        textAlign: mark.align,
        textDecorationLine:
          [mark.underline ? "underline" : "", mark.strike ? "line-through" : ""]
            .join(" ")
            .trim() || "none",
      }}
    >
      {mark.text.split("\n").map((line, i) => (
        <div key={i}>
          <span
            style={{
              backgroundColor: mark.background
                ? hex(mark.background)
                : undefined,
            }}
          >
            {mark.list === "number"
              ? i + 1 + ". "
              : mark.list === "bullet"
                ? "• "
                : ""}
            {line || "\u00a0"}
          </span>
        </div>
      ))}
    </div>
  );
}

export function TextEditor({
  initial,
  marker,
  commit,
  close,
}: {
  initial: TextMark;
  marker: string;
  commit: (m: TextMark) => void;
  close: () => void;
}) {
  const [history, set] = useState([initial]);
  const [index, move] = useState(0);
  const draft = history[index];
  function edit(patch: Partial<TextMark>) {
    const steps = [
      ...history.slice(Math.max(0, index - 79), index + 1),
      { ...draft, ...patch },
    ];
    set(steps);
    move(steps.length - 1);
  }
  const tooMany = draft.text.split("\n").length > maxLines;
  const flags = [
    ["bold", "Tebal", Bold],
    ["italic", "Miring", Italic],
    ["underline", "Garis bawah", Underline],
    ["strike", "Coret teks", Strikethrough],
  ] as const;
  const aligns = [
    ["left", "Rata kiri", AlignLeft],
    ["center", "Rata tengah", AlignCenter],
    ["right", "Rata kanan", AlignRight],
    ["justify", "Rata kiri kanan", AlignJustify],
  ] as const;
  return (
    <Popup title={"Anotasi teks · Hal. " + draft.page} close={close} wide>
      <div
        className="annotation-bar"
        role="group"
        aria-label="Format anotasi teks"
      >
        <div className="annotation-group">
          {flags.map(([key, label, Icon]) => (
            <IconButton
              key={key}
              label={label}
              pressed={draft[key]}
              run={() => edit({ [key]: !draft[key] })}
            >
              <Icon />
            </IconButton>
          ))}
        </div>
        <div className="annotation-group">
          <ColorButton
            label="Warna teks"
            value={draft.color}
            change={(color) => edit({ color })}
          />
          <ColorButton
            label="Latar teks"
            marker
            value={draft.background ?? marker}
            change={(background) => edit({ background })}
            clear={() => edit({ background: null })}
          />
        </div>
        <div className="annotation-group">
          {aligns.map(([key, label, Icon]) => (
            <IconButton
              key={key}
              label={label}
              pressed={draft.align === key}
              run={() => edit({ align: key })}
            >
              <Icon />
            </IconButton>
          ))}
        </div>
        <div className="annotation-group">
          <IconButton
            label="Daftar poin"
            pressed={draft.list === "bullet"}
            run={() =>
              edit({ list: draft.list === "bullet" ? "none" : "bullet" })
            }
          >
            <List />
          </IconButton>
          <IconButton
            label="Daftar nomor"
            pressed={draft.list === "number"}
            run={() =>
              edit({ list: draft.list === "number" ? "none" : "number" })
            }
          >
            <ListOrdered />
          </IconButton>
        </div>
        <div className="annotation-group">
          <IconButton
            label="Urungkan teks"
            disabled={!index}
            run={() => move(index - 1)}
          >
            <Undo2 />
          </IconButton>
          <IconButton
            label="Ulangi teks"
            disabled={index === history.length - 1}
            run={() => move(index + 1)}
          >
            <Redo2 />
          </IconButton>
        </div>
      </div>
      <textarea
        data-initial
        aria-label="Isi anotasi"
        placeholder="Tulis catatan pada halaman ini…"
        value={draft.text}
        rows={3}
        maxLength={maxText}
        onChange={(e) => edit({ text: e.target.value })}
      />
      {tooMany && <p role="alert">Maksimal {maxLines} baris per anotasi.</p>}
      {draft.text && (
        <div className="annotation-preview">
          <StyledText mark={draft} />
        </div>
      )}
      <div className="annotation-actions">
        <small>
          {draft.text.length}/{maxText}
        </small>
        <button
          type="button"
          className="primary"
          disabled={!draft.text.trim() || tooMany}
          onClick={() => commit(draft)}
        >
          <Check />
          Terapkan teks
        </button>
      </div>
    </Popup>
  );
}
