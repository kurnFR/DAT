"use client";
import { ReasonPicker } from "./reason-picker";
import { incomplete } from "../lib/reasons";
import * as Dialog from "@radix-ui/react-dialog";
import { useState, useEffect } from "react";
import { MessageCircle, X } from "lucide-react";
import { api, date, errorText, type Item } from "../lib/client";
import type { Question, Options } from "../lib/questions";
const pending = (q: Question) => !q.reply && !q.closed;
type Props = {
  item: Item;
  role: string;
  options?: Options | null;
  hash?: string;
  page?: number;
  initial?: number;
};
export function QuestionButton({
  item,
  role,
  options,
  page,
  hash,
  initial,
}: Props) {
  const [count, setCount] = useState(initial ?? item.clarification_count ?? 0);
  const [open, setOpen] = useState(false);
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button
          className="question-trigger"
          title="Klarifikasi"
          aria-label="Klarifikasi"
        >
          <MessageCircle />
          <b>Klarifikasi</b>
          {count > 0 && <em>{count}</em>}
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay forward-overlay" />
        <Dialog.Content className="forward-popup question-popup">
          <div className="row justify-between">
            <Dialog.Title>Klarifikasi</Dialog.Title>
            <Dialog.Close aria-label="Tutup klarifikasi">
              <X />
            </Dialog.Close>
          </div>
          <Dialog.Description>
            {item.number} · Revisi {item.revision_no} · Pertanyaan dan jawaban
            tidak mengubah buku atau keputusan.
          </Dialog.Description>
          <Threads
            item={item}
            role={role}
            options={options}
            hash={hash}
            page={page}
            count={setCount}
          />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
function Threads({
  item,
  role,
  options,
  hash,
  page,
  count,
}: Props & { count: (n: number) => void }) {
  const path = "proposals/" + item.id + "/clarifications";
  const [rows, setRows] = useState<Question[]>(),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [note, setNote] = useState("");
  const [template, selectTemplate] = useState<string>();
  const [question, ask] = useState(options?.template ?? "");
  const [active, setActive] = useState(""),
    [action, setAction] = useState("REPLY"),
    [reply, setReply] = useState(""),
    [file, setFile] = useState<File>();
  async function request(fields?: object) {
    setError("");
    setBusy(true);
    setNote("");
    try {
      const result = await api<{ threads: Question[] }>(
        path,
        fields ? { ...fields, revision: item.revision } : undefined,
      );
      setRows(result.threads);
      count(result.threads.filter(pending).length);
      if (fields) {
        setActive("");
        setFile(undefined);
        setReply("");
        ask("");
        selectTemplate(undefined);
        setNote("Klarifikasi diperbarui.");
      }
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    void request();
  }, []);
  function start(q: Question, next: string) {
    setActive(q.id);
    setAction(next);
    setReply("");
    setFile(undefined);
    setNote("");
    setError("");
  }
  async function send() {
    try {
      setBusy(true);
      let attachment;
      if (action === "REPLY" && file) {
        if (file.size > 2097152) throw Error("Batas lampiran 2 MB.");
        const data = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result).split(",")[1]);
          reader.onerror = () => reject(Error("Gagal membaca PDF."));
          reader.readAsDataURL(file);
        });
        attachment = { name: file.name, data };
      }
      const route = action === "PIC" || action === "MANAGER";
      await request({
        id: active,
        action: route ? "ROUTE" : action,
        role: route ? action : undefined,
        text: reply,
        file: attachment,
      });
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }
  async function download(q: Question) {
    setBusy(true);
    setError("");
    try {
      const result = await fetch("/api/" + path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "FILE",
          revision: item.revision,
          id: q.id,
        }),
      });
      if (!result.ok) throw Error((await result.json()).error);
      const link = document.createElement("a");
      link.href = URL.createObjectURL(await result.blob());
      link.download = q.reply!.file!.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  const open = rows?.filter(pending).length ?? 0;
  return (
    <fieldset disabled={busy} className="tool-fields question-threads">
      <div className="row justify-between">
        <strong>{rows ? open + " terbuka" : "Memuat…"}</strong>
        <button className="secondary" onClick={() => void request()}>
          Segarkan percakapan
        </button>
      </div>
      {options && rows && (
        <div className="tool-fields">
          <ReasonPicker
            item={item}
            purpose="ASK"
            hasText={!!question}
            selected={template}
            disabled={busy}
            apply={(text, id) => {
              ask(text);
              selectTemplate(id);
            }}
          />
          <label>
            Pertanyaan untuk Sekretaris · Hal. {page}
            <textarea
              maxLength={900}
              value={question}
              onChange={(e) => {
                ask(e.target.value);
                if (!e.target.value.trim()) selectTemplate(undefined);
              }}
            />
          </label>
          <small>
            Pengingat setelah {options.hours} jam · Maksimal {options.maxOpen}{" "}
            terbuka {options.files ? "· Jawaban boleh menyertakan PDF" : ""}
          </small>
          <button
            className="primary"
            disabled={
              (!!template && incomplete(question)) ||
              open >= options.maxOpen ||
              question.trim().length < 3
            }
            onClick={() =>
              void request({
                action: "ASK",
                template,
                bookHash: hash,
                page,
                text: question,
              })
            }
          >
            Kirim pertanyaan
          </button>
        </div>
      )}
      {error && <div role="alert">{error}</div>}
      {note && <p role="status">{note}</p>}
      {rows
        ?.slice()
        .reverse()
        .map((q) => (
          <div key={q.id} className="question-thread">
            <small>
              {q.expired
                ? "Kedaluwarsa oleh keputusan"
                : q.closed
                  ? "Ditutup"
                  : q.reply
                    ? "Dijawab"
                    : q.route
                      ? "Diteruskan"
                      : "Terbuka"}{" "}
              · Hal. {q.page} · {date(q.ask.at)}
            </small>
            <strong>{q.ask.text}</strong>
            {q.route && (
              <p>
                Ke {q.route.recipient} · {q.route.text}
              </p>
            )}
            {pending(q) && Date.now() > Date.parse(q.due) && (
              <p className="attention">Pengingat · Menunggu jawaban.</p>
            )}
            {q.reply && (
              <>
                <small>
                  {q.reply.by} · {date(q.reply.at)}
                </small>
                <p>{q.reply.text}</p>
                {q.reply.file && (
                  <button
                    className="secondary"
                    onClick={() => void download(q)}
                  >
                    Lampiran klarifikasi · {q.reply.file.name}
                  </button>
                )}
              </>
            )}
            {q.closed && <p>{q.closed.text}</p>}
            {pending(q) &&
              role !== "DIRECTOR" &&
              (active === q.id ? (
                <div className="tool-fields">
                  <label>
                    {action === "REPLY"
                      ? "Jawaban dan referensi berkas"
                      : action === "CLOSE"
                        ? "Alasan penutupan"
                        : "Pesan untuk " +
                          (action === "PIC" ? "PIC" : "Manajer")}
                    <textarea
                      maxLength={900}
                      value={reply}
                      onChange={(e) => setReply(e.target.value)}
                    />
                  </label>
                  {action === "REPLY" && q.files && (
                    <label>
                      Lampiran tambahan · PDF maks. 2 MB
                      <input
                        type="file"
                        accept="application/pdf"
                        onChange={(e) => setFile(e.target.files?.[0])}
                      />
                    </label>
                  )}
                  {(action === "PIC" || action === "MANAGER") && (
                    <small>
                      Hanya pesan yang Anda tulis dan nomor halaman yang
                      diteruskan. Jangan sertakan catatan privat.
                    </small>
                  )}
                  <button
                    className="primary"
                    disabled={reply.trim().length < 3}
                    onClick={() => void send()}
                  >
                    {action === "REPLY"
                      ? "Kirim jawaban"
                      : action === "CLOSE"
                        ? "Tutup percakapan"
                        : "Kirim pesan"}
                  </button>
                  <button onClick={() => setActive("")}>Batal</button>
                </div>
              ) : (
                <div className="row flex-wrap">
                  <button
                    className="secondary"
                    onClick={() => start(q, "REPLY")}
                  >
                    Jawab
                  </button>
                  {role === "SECRETARY" && (
                    <>
                      {!q.route && (
                        <>
                          <button onClick={() => start(q, "PIC")}>
                            Teruskan ke PIC
                          </button>
                          <button onClick={() => start(q, "MANAGER")}>
                            Teruskan ke Manajer
                          </button>
                        </>
                      )}
                      <button onClick={() => start(q, "CLOSE")}>
                        Tutup utas
                      </button>
                    </>
                  )}
                </div>
              ))}
          </div>
        ))}
    </fieldset>
  );
}
