"use client";
import { useStandalone } from "./environment";
import { useState, useRef } from "react";
import {
  ArrowUp,
  ArrowDown,
  Trash2,
  CloudUpload,
  Download,
} from "lucide-react";
import { Person, Fields, Draft, errorText, api } from "../lib/client";

import { Sheet } from "./ui/dialog";
export function Editor({
  draft,
  people,
  close,
  finish,
  refresh,
}: {
  draft: Draft;
  people: Person[];
  close: () => void;
  finish: (s: string) => void;
  refresh: () => Promise<void>;
}) {
  const localMode = useStandalone();
  const [fields, setFields] = useState(draft.fields),
    [version, setVersion] = useState(draft.version);
  const [saved, setSaved] = useState(draft.files),
    [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [dirty, setDirty] = useState(!draft.version);
  const [notice, setNotice] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  const change = (patch: Partial<Fields>) => {
    setFields({ ...fields, ...patch });
    setDirty(true);
    setNotice("");
  };
  const arrange = (newFiles: File[]) => {
    setFiles(newFiles);
    setDirty(true);
    setNotice("");
  };
  const move = (i: number, j: number) => {
    const copy = [...files];
    copy.splice(j, 0, ...copy.splice(i, 1));
    arrange(copy);
  };
  const save = async (submit: boolean) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      let v = version,
        staged = saved;
      if (dirty) {
        const form = new FormData();
        form.set(
          "fields",
          JSON.stringify({ ...fields, id: draft.id, version }),
        );
        files.forEach((f) => form.append("files", f));
        const updated = await api<Draft>("drafts", form);
        v = updated.version;
        staged = updated.files;
        setSaved(staged);
        setVersion(v);
        setFiles([]);
        setDirty(false);
      }
      if (staged.some((f) => f.scan !== "CLEAN"))
        throw Error(
          localMode
            ? "Berkas dikarantina. Periksa berkas dan status pemindai sebelum mengunggah ulang."
            : "Draf disimpan. Berkas dikarantina. Ganti seluruh daftar dengan berkas contoh.",
        );
      if (submit) {
        const r = await api<{ replay: boolean }>(
          "submit",
          { id: draft.id, version: v },
          draft.id + "-" + v,
        );
        finish(
          r.replay
            ? "Proposal sudah diterima. Tidak ada duplikasi."
            : "Proposal berhasil dikirim ke kotak masuk.",
        );
      } else {
        setNotice("Draf tersimpan.");
        await refresh();
      }
    } catch (e) {
      setError(errorText(e));
      await refresh().catch(() => {});
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet
      title={
        fields.resubmission
          ? "Ajukan revisi " + fields.resubmission.next
          : fields.correction
            ? "Koreksi berkas"
            : draft.version
              ? "Edit draf"
              : "Proposal baru"
      }
      subtitle="Unggah manual"
      close={() => {
        if (!busy) close();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save(
            (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") ===
              "send",
          );
        }}
      >
        <fieldset className="stack" disabled={busy}>
          <ProposalFields fields={fields} people={people} change={change} />
          <div>
            <strong>Berkas proposal</strong>
            {localMode ? (
              <>
                <p className="hint">
                  PDF, JPG atau PNG. Maksimal 5 berkas uji, masing-masing 2 MB
                  dan total 100 halaman. Unggah dokumen utama terlebih dahulu.
                </p>
                <a href="/contoh-proposal.pdf" download>
                  <Download />
                  Unduh PDF contoh
                </a>
              </>
            ) : (
              <>
                <p className="hint">
                  Gunakan berkas contoh di bawah. Berkas lain dikarantina atau
                  ditolak. Maksimal 5 berkas, masing-masing 2 MB.
                </p>
                <div className="row flex-wrap">
                  {[
                    "proposal.pdf",
                    "lampiran.jpg",
                    "bukti.png",
                    "kontrak-1.pdf",
                    "kontrak-2.pdf",
                  ].map((name) => (
                    <a key={name} href={"/api/samples/" + name} download>
                      <Download />
                      {name}
                    </a>
                  ))}
                </div>
              </>
            )}
          </div>
          <input
            hidden
            ref={picker}
            type="file"
            multiple
            accept=".pdf,.jpg,.jpeg,.png"
            aria-label="Pilih berkas"
            onChange={(e) => {
              arrange([...files, ...Array.from(e.target.files ?? [])]);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            className="upload"
            onClick={() => picker.current?.click()}
          >
            <CloudUpload />
            {saved.length && !files.length
              ? "Ganti semua berkas"
              : "Pilih berkas"}
          </button>
          <div className="stack short">
            {files.length
              ? files.map((f, i) => (
                  <div className="row file" key={i}>
                    <span className="grow">
                      {i + 1}. {f.name}
                    </span>
                    <button
                      type="button"
                      aria-label="Naik"
                      className="icon"
                      disabled={i === 0}
                      onClick={() => move(i, i - 1)}
                    >
                      <ArrowUp />
                    </button>
                    <button
                      type="button"
                      aria-label="Turun"
                      className="icon"
                      disabled={i === files.length - 1}
                      onClick={() => move(i, i + 1)}
                    >
                      <ArrowDown />
                    </button>
                    <button
                      type="button"
                      aria-label="Hapus"
                      className="icon"
                      onClick={() => arrange(files.filter((_, j) => i !== j))}
                    >
                      <Trash2 />
                    </button>
                  </div>
                ))
              : saved.map((f) => (
                  <div className="file" key={f.id}>
                    {f.ordinal}. {f.filename} ·{" "}
                    {f.scan === "CLEAN" ? "Lolos" : "Karantina"}
                  </div>
                ))}
          </div>
          <p className="hint">
            Berkas pertama menjadi dokumen utama. Berkas berikutnya menjadi
            lampiran sesuai urutan.
          </p>
          {notice && <p role="status">{notice}</p>}
          {error && <p role="alert">{error}</p>}
          <div className="row flex-wrap">
            <button className="secondary" value="draft">
              Simpan draf
            </button>
            <button
              className="primary"
              value="send"
              disabled={
                (fields.resubmission && !fields.resubmission.note.trim()) ||
                !fields.evidence.trim() ||
                (!files.length && !saved.length)
              }
            >
              Kirim proposal
            </button>
          </div>
        </fieldset>
      </form>
    </Sheet>
  );
}

export function ProposalFields({
  fields,
  people,
  change,
}: {
  fields: Fields;
  people: Person[];
  change: (patch: Partial<Fields>) => void;
}) {
  return (
    <>
      <label data-guide="title">
        Judul proposal
        <input
          required
          maxLength={140}
          readOnly={!!(fields.correction || fields.resubmission)}
          value={fields.title}
          onChange={(e) => change({ title: e.target.value })}
          placeholder="Contoh: Perlengkapan ruang kerja"
        />
      </label>
      <div className="pair">
        <label>
          Nomor proposal
          <input
            required
            maxLength={55}
            readOnly={!!(fields.correction || fields.resubmission)}
            value={fields.number}
            onChange={(e) => change({ number: e.target.value })}
            placeholder="PR-001"
          />
        </label>
        <label>
          Kategori
          <input
            required
            maxLength={60}
            readOnly={!!(fields.correction || fields.resubmission)}
            value={fields.category}
            onChange={(e) => change({ category: e.target.value })}
          />
        </label>
      </div>
      <div className="pair" data-guide="person">
        <label>
          PIC
          <select
            disabled={!!(fields.correction || fields.resubmission)}
            value={fields.pic}
            onChange={(e) =>
              change({
                pic: e.target.value,
                manager: people.find((p) => p.id === e.target.value)!.manager,
              })
            }
          >
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Manajer
          <input
            readOnly
            value={people.find((p) => p.id === fields.pic)?.managerName ?? ""}
          />
        </label>
      </div>
      {fields.resubmission && (
        <label>
          Catatan perubahan
          <input
            maxLength={500}
            value={fields.resubmission.note}
            onChange={(e) =>
              change({
                resubmission: {
                  ...fields.resubmission!,
                  note: e.target.value,
                },
              })
            }
          />
          <small>Lampirkan bukti persetujuan PIC dan Manajer yang baru.</small>
        </label>
      )}
      <label data-guide="evidence">
        Referensi persetujuan awal
        <input
          value={fields.evidence}
          onChange={(e) => change({ evidence: e.target.value })}
          maxLength={500}
          placeholder="Nomor bukti persetujuan PIC dan Manajer"
        />
      </label>
    </>
  );
}
