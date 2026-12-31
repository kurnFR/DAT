"use client";
import { useEffect, useState } from "react";
import { api, date, errorText } from "../lib/client";
import {
  type ToolData,
  type Rule,
  type Settings,
  type Seal,
  type Finding,
  stampColors,
  emptyRule,
  toolDefaults,
} from "../lib/review-tools";
import type { Snippet } from "../lib/assistance";

export function Findings({
  items,
  follow,
}: {
  items: Finding[];
  follow?: (s: Snippet) => void;
}) {
  return (
    <div className="dat-findings">
      {items.length === 0 ? (
        <p>Tidak ada aturan yang sesuai.</p>
      ) : (
        items.map((f, i) => (
          <div key={i} className={f.warning ? "attention" : ""}>
            <small>
              Aturan {f.rule} ·{" "}
              {f.warning ? "Perlu ditinjau" : "Hasil pemeriksaan"}
            </small>
            <strong>{f.text}</strong>
            {f.line &&
              (follow ? (
                <button className="suggestion" onClick={() => follow(f.line!)}>
                  Hal. {f.line.page} · {f.line.quote}
                </button>
              ) : (
                <p>{f.line.quote}</p>
              ))}
          </div>
        ))
      )}
    </div>
  );
}
export function StampPreview({ seal }: { seal: Seal }) {
  return (
    <div className="proof-preview">
      <small>Pratinjau · Halaman bukti internal</small>
      <strong>DAT / APPROVED</strong>
      <small>
        ID persetujuan · Proposal · Revisi · Waktu · Metode · SHA-256
      </small>
      {seal.custom && (
        <div
          style={{
            alignSelf: seal.position === "Kiri" ? "flex-start" : "flex-end",
            color: stampColors[seal.color],
            fontSize: Math.min(seal.size, 228 / Math.max(seal.text.length, 1)),
          }}
        >
          {seal.text}
        </div>
      )}
      <small>
        QR verifikasi {seal.pad ? " · Area tanda tangan keputusan" : ""}
      </small>
    </div>
  );
}
function Toggle({
  title,
  value,
  change,
}: {
  title: string;
  value: boolean;
  change: (next: boolean) => void;
}) {
  return (
    <label className="v2-toggle">
      <span>{title}</span>
      <input
        type="checkbox"
        role="switch"
        checked={value}
        onChange={(e) => change(e.target.checked)}
      />
    </label>
  );
}
type Dept = { id: string; name: string };
export function ToolEditor({
  departments,
  director,
}: {
  departments?: Dept[];
  director: boolean;
}) {
  const [data, setData] = useState<ToolData>(),
    [draft, setDraft] = useState<Settings>(toolDefaults);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [note, setNote] = useState(""),
    [reason, setReason] = useState(departments ? "" : "Uji aturan demo");
  const [preview, setPreview] = useState<ToolData["preview"]>();
  const [restored, setRestored] = useState("");
  async function request(action?: "PREVIEW" | "PUBLISH") {
    setBusy(true);
    setError("");
    setNote("");
    try {
      const result = await api<ToolData>(
        "review-tools",
        action
          ? {
              action,
              settings: draft,
              reason,
              version: data!.current.version,
              key: preview?.key,
            }
          : undefined,
      );
      setData(result);
      setPreview(result.preview);
      if (action !== "PREVIEW") {
        setDraft(result.current.settings);
        setRestored("");
        if (action) {
          setNote(
            "Konfigurasi v" +
              result.current.version +
              " diterbitkan. Buka kembali buku untuk memeriksa versi yang berlaku.",
          );
          if (departments) setReason("");
        }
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
  function edit(change: Partial<Settings>) {
    setPreview(undefined);
    setNote("");
    setError("");
    setDraft({ ...draft, ...change });
  }
  const seal = draft.seal;
  const updateSeal = (value: Partial<Seal>) =>
    edit({ seal: { ...seal, ...value } });
  const setRule = (i: number, value: Partial<Rule>) =>
    edit({
      rules: draft.rules.map((r, j) => (i === j ? { ...r, ...value } : r)),
    });
  const editor = director || !!departments;
  if (!data)
    return (
      <p role={error ? "alert" : undefined}>
        {error || "Memuat aturan…"}
        {error && <button onClick={() => void request()}>Muat ulang</button>}
      </p>
    );
  const current = data.current.settings;
  const sections = (s: Settings) =>
    [
      s.playbook ? "Playbook (" + s.rules.length + ")" : "",
      s.questions ? "Klarifikasi" : "",
      s.seal.pad
        ? s.seal.required
          ? "Tanda tangan wajib"
          : "Tanda tangan opsional"
        : "",
      s.seal.custom ? "Stempel khusus" : "",
    ]
      .filter(Boolean)
      .join(" · ") || "Semua nonaktif";
  return (
    <fieldset className="dat-tools" disabled={busy}>
      <div>
        <h3>Aturan & keputusan · v{data.current.version}</h3>
        <p>
          {departments
            ? "Berlaku untuk seluruh departemen. Batasi tiap aturan Playbook bila diperlukan."
            : "Simulasi per akun. Gunakan akun Direktur untuk mengatur klarifikasi, tanda tangan dan stempel."}
        </p>
        <small>Versi aktif · {sections(current)}</small>
      </div>
      {restored && (
        <p role="status">
          Draf dari v{restored}. Tinjau sebelum menerbitkan versi baru.
        </p>
      )}
      {!departments && (
        <button
          className="secondary"
          onClick={() =>
            edit({
              ...toolDefaults,
              playbook: true,
              rules: [
                {
                  ...emptyRule,
                  limit: 10000000,
                  required: "pembayaran",
                  forbidden: "denda",
                },
              ],
              questions: director,
              files: director,
              template: director
                ? "Mohon jelaskan dasar perhitungan total biaya."
                : "",
              seal: { ...toolDefaults.seal, pad: director, custom: director },
            })
          }
        >
          Isi contoh simulasi
        </button>
      )}
      <div className="v2-card">
        <Toggle
          title="AI Playbook"
          value={draft.playbook}
          change={(v) =>
            edit({
              playbook: v,
              rules: v && !draft.rules.length ? [emptyRule] : draft.rules,
            })
          }
        />
        {draft.playbook && (
          <div className="tool-fields">
            <small>
              Semua aturan yang sesuai diperiksa bersama. Hasilnya menjadi bahan
              tinjauan manusia.
            </small>
            {draft.rules.map((r, i) => (
              <div key={i} className="tool-fields rule-block">
                <div className="row justify-between">
                  <strong>Aturan {i + 1}</strong>
                  <button
                    onClick={() =>
                      edit({ rules: draft.rules.filter((_, j) => i !== j) })
                    }
                  >
                    Hapus aturan
                  </button>
                </div>
                <div className="v2-pair">
                  {departments && (
                    <label>
                      Departemen aturan
                      <select
                        value={r.dept}
                        onChange={(e) => setRule(i, { dept: e.target.value })}
                      >
                        <option value="">Semua</option>
                        {departments.map((d) => (
                          <option value={d.id} key={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <label>
                    Kategori
                    <input
                      maxLength={100}
                      value={r.category}
                      placeholder="Semua kategori"
                      onChange={(e) => setRule(i, { category: e.target.value })}
                    />
                  </label>
                  <label>
                    Mulai berlaku
                    <input
                      type="date"
                      value={r.from}
                      onChange={(e) => setRule(i, { from: e.target.value })}
                    />
                  </label>
                  <label>
                    Berlaku hingga
                    <input
                      type="date"
                      value={r.until}
                      onChange={(e) => setRule(i, { until: e.target.value })}
                    />
                  </label>
                  <label>
                    Plafon (Rp)
                    <input
                      type="number"
                      min={1}
                      max={999999999999999}
                      placeholder="Tanpa batas"
                      value={r.limit || ""}
                      onChange={(e) =>
                        setRule(i, { limit: Number(e.target.value) })
                      }
                    />
                  </label>
                  <label>
                    Batas diskon (%)
                    <input
                      type="number"
                      min={0}
                      max={100}
                      placeholder="Opsional"
                      value={r.discount ?? ""}
                      onChange={(e) =>
                        setRule(i, {
                          discount:
                            e.target.value === ""
                              ? null
                              : Number(e.target.value),
                        })
                      }
                    />
                  </label>
                  {(["required", "forbidden", "attachment"] as const).map(
                    (key, k) => (
                      <label key={key}>
                        {
                          [
                            "Frasa wajib",
                            "Frasa terlarang",
                            "Nama lampiran memuat",
                          ][k]
                        }
                        <input
                          maxLength={100}
                          value={r[key]}
                          onChange={(e) =>
                            setRule(i, { [key]: e.target.value })
                          }
                        />
                      </label>
                    ),
                  )}
                </div>
              </div>
            ))}
            <button
              className="secondary"
              disabled={draft.rules.length >= 12}
              onClick={() => edit({ rules: [...draft.rules, emptyRule] })}
            >
              Tambah aturan
            </button>
          </div>
        )}
      </div>
      {editor && (
        <>
          <div className="v2-card">
            <Toggle
              title="Klarifikasi Direktur"
              value={draft.questions}
              change={(questions) => edit({ questions })}
            />
            {draft.questions && (
              <div className="tool-fields">
                <div className="v2-pair">
                  <label>
                    Maksimal terbuka
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={draft.maxOpen}
                      onChange={(e) =>
                        edit({ maxOpen: Number(e.target.value) })
                      }
                    />
                  </label>
                  <label>
                    Pengingat di layar (jam)
                    <input
                      type="number"
                      min={1}
                      max={720}
                      value={draft.hours}
                      onChange={(e) => edit({ hours: Number(e.target.value) })}
                    />
                  </label>
                </div>
                <label>
                  Contoh pertanyaan
                  <textarea
                    value={draft.template}
                    maxLength={300}
                    onChange={(e) => edit({ template: e.target.value })}
                  />
                </label>
                <Toggle
                  title="Izinkan lampiran PDF pada jawaban"
                  value={draft.files}
                  change={(files) => edit({ files })}
                />
              </div>
            )}
          </div>
          <div className="v2-card">
            <Toggle
              title="Pad tanda tangan keputusan"
              value={seal.pad}
              change={(pad) =>
                updateSeal({ pad, required: pad && seal.required })
              }
            />
            {seal.pad && (
              <Toggle
                title="Wajib saat Setujui elektronik"
                value={seal.required}
                change={(required) => updateSeal({ required })}
              />
            )}
            <Toggle
              title="Stempel khusus"
              value={seal.custom}
              change={(custom) => updateSeal({ custom })}
            />
            {seal.custom && (
              <div className="tool-fields v2-pair">
                <label>
                  Teks tambahan
                  <input
                    maxLength={20}
                    value={seal.text}
                    onChange={(e) =>
                      updateSeal({ text: e.target.value.toUpperCase() })
                    }
                  />
                </label>
                <label>
                  Warna
                  <select
                    value={seal.color}
                    onChange={(e) =>
                      updateSeal({ color: e.target.value as Seal["color"] })
                    }
                  >
                    {Object.keys(stampColors).map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Posisi
                  <select
                    value={seal.position}
                    onChange={(e) =>
                      updateSeal({
                        position: e.target.value as Seal["position"],
                      })
                    }
                  >
                    <option>Kiri</option>
                    <option>Kanan</option>
                  </select>
                </label>
                <label>
                  Ukuran maksimum
                  <select
                    value={seal.size}
                    onChange={(e) =>
                      updateSeal({
                        size: Number(e.target.value) as Seal["size"],
                      })
                    }
                  >
                    {[14, 18, 22].map((n) => (
                      <option key={n} value={n}>
                        {n} pt
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}
            <small>
              Stempel standar dan QR tetap ada. Gunakan coretan latihan untuk
              bukti internal.
            </small>
          </div>
        </>
      )}
      <div className="v2-save">
        <small>
          Perubahan tidak mengganti versi Playbook atau tanda tangan yang sudah
          dikunci pada suatu revisi. Pertanyaan yang sudah dikirim tetap dapat
          dijawab.
        </small>
        <label>
          Alasan penerbitan
          <input
            maxLength={240}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </label>
        <button className="secondary" onClick={() => void request("PREVIEW")}>
          Pratinjau konfigurasi
        </button>
        {preview && (
          <>
            <strong>Usulan · {sections(draft)}</strong>
            {draft.playbook && (
              <>
                <p>
                  Simulasi semua aturan dengan total Rp12.000.000, diskon 15%,
                  klausul pembayaran 14 hari, kontrak-1.pdf dan bukti.png.
                </p>
                <Findings items={preview.findings} />
              </>
            )}
            {editor && (seal.pad || seal.custom) && (
              <StampPreview seal={seal} />
            )}
            <button
              className="primary"
              disabled={reason.trim().length < 3}
              onClick={() => void request("PUBLISH")}
            >
              Terbitkan konfigurasi
            </button>
          </>
        )}
        {note && <p role="status">{note}</p>}
        {error && <p role="alert">{error}</p>}
        <button
          onClick={() => {
            setRestored("");
            void request();
          }}
        >
          Muat ulang versi aktif
        </button>
      </div>
      <details>
        <summary>Riwayat konfigurasi · {data.history.length}</summary>
        {data.history.map((row) => (
          <div className="v2-history" key={row.version}>
            <strong>
              v{row.version} · {sections(row.settings)}
            </strong>
            <small>
              {date(row.at)} · {row.actor} · {row.reason}
            </small>
            <button
              className="secondary"
              onClick={() => {
                edit(row.settings);
                setRestored(row.version);
                setReason("Pulihkan versi " + row.version);
              }}
            >
              Gunakan v{row.version} sebagai draf
            </button>
          </div>
        ))}
        <button
          className="secondary"
          onClick={() => {
            edit(toolDefaults);
            setRestored("0");
          }}
        >
          Kembali ke bawaan
        </button>
      </details>
    </fieldset>
  );
}
