"use client";
import { ReasonPicker } from "./reason-picker";
import { incomplete } from "../lib/reasons";
import { useState } from "react";
import { Bell, CircleCheck, Download, Send, Pause, Play } from "lucide-react";
import { api, date, errorText, type Detail } from "../lib/client";

const labels: Record<string, string> = {
  APPROVED: "Disetujui",
  REJECTED: "Ditolak",
  REVISION_REQUIRED: "Perlu revisi",
  REVOKED: "Bukti dicabut",
};
const states: Record<string, string> = {
  PENDING: "Dalam antrean",
  RETRY: "Menunggu percobaan ulang",
  RECONCILE: "Perlu rekonsiliasi",
  REPLAY: "Dijadwalkan ulang",
  DELIVERED: "Berhasil",
  SUPPRESSED: "Dihentikan",
};
const events: Record<string, string> = {
  RELEASE: "Rilis manual",
  AUTO_RELEASE: "Rilis otomatis",
  REMINDER: "Pengingat",
  HOLD: "Hold",
  RESUME: "Hold dilepas",
  REPLAY: "Kirim ulang",
};
type Prompt = {
  action: "HOLD" | "RESUME" | "RELEASE" | "REPLAY";
  revision: string;
  job?: string;
  commandId: string;
};
export function Distribution({
  item,
  secretary,
  resubmit,
  finish,
}: {
  item: Detail;
  secretary: boolean;
  resubmit?: () => void;
  finish: (s: string) => void;
}) {
  const [template, selectTemplate] = useState<string>();
  const [prompt, set] = useState<Prompt>(),
    [reason, edit] = useState(""),
    [error, fail] = useState(""),
    [busy, lock] = useState(false);
  const d = item.distribution;
  const approved = item.outcome === "APPROVED";
  const pending =
    secretary && d && !item.released_at && item.outcome !== "REVOKED";
  const manual = item.channel === "MANUAL";
  function ask(
    action: Prompt["action"],
    revision = item.revision,
    job?: string,
  ) {
    set({ action, commandId: crypto.randomUUID(), revision, job });
    fail("");
    edit("");
    selectTemplate(undefined);
  }
  async function confirm() {
    if (!prompt || busy) return;
    lock(true);
    fail("");
    try {
      const { action } = prompt;
      const extra =
        action === "RELEASE"
          ? { decisionId: d!.decision_id }
          : action === "REPLAY"
            ? {}
            : { holdVersion: d!.hold_version };
      await api("proposals/" + item.id + "/release", {
        ...prompt,
        ...extra,
        template,
        reason,
        confirmed: true,
      });
      finish(
        action === "RELEASE"
          ? manual
            ? "Hasil tersedia untuk PIC dan Manajer."
            : "Rilis tercatat. Menunggu ACK aplikasi asal."
          : events[action] + " tercatat.",
      );
    } catch (e) {
      fail(errorText(e));
    } finally {
      lock(false);
    }
  }
  const required = prompt?.action !== "RELEASE" || !approved;
  return (
    <>
      {d && (
        <section className="distribution">
          <h3>Distribusi hasil</h3>
          <p>
            {manual ? "Publikasi di DAT" : "Aplikasi pusat"} · Kebijakan v
            {d.version} · {approved ? d.settings.mode : "MANUAL"}
          </p>
          {item.reminder && (
            <strong className="row">
              <Bell />
              Pengingat rilis untuk Sekretaris
            </strong>
          )}
          <dl>
            <div>
              <dt>Keputusan</dt>
              <dd>{date(d.decided_at)}</dd>
            </div>
            {d.reminder_at && !d.released_at && item.outcome !== "REVOKED" && (
              <div>
                <dt>Pengingat</dt>
                <dd>{date(d.reminder_at)}</dd>
              </div>
            )}
            {d.due_at && !d.released_at && item.outcome !== "REVOKED" && (
              <div>
                <dt>Rilis otomatis</dt>
                <dd>{date(d.due_at)}</dd>
              </div>
            )}
            {d.released_at && (
              <div>
                <dt>Dirilis oleh {d.releaser}</dt>
                <dd>{date(d.released_at)}</dd>
              </div>
            )}
          </dl>
          {d.held && item.outcome !== "REVOKED" && (
            <p>
              Hold aktif. Rilis manual tetap tersedia dan tenggat tidak berubah.
            </p>
          )}
          {pending && approved && !d.stamped && (
            <p role="alert">
              Bukti belum siap. Buka buku untuk mengulang stempel.
            </p>
          )}
          {!d.assigned && !item.completed_at && (
            <p role="alert">
              Periksa penugasan PIC dan Manajer sebelum publikasi.
            </p>
          )}
          {pending && !prompt && (
            <div className="row flex-wrap">
              <button
                className="primary"
                disabled={(approved && !d.stamped) || (manual && !d.assigned)}
                onClick={() => ask("RELEASE")}
              >
                <Send />
                Rilis hasil
              </button>
              {approved && d.due_at && (
                <button
                  className="secondary"
                  onClick={() => ask(d.held ? "RESUME" : "HOLD")}
                >
                  {d.held ? <Play /> : <Pause />}
                  {d.held ? "Lepas Hold" : "Pasang Hold"}
                </button>
              )}
            </div>
          )}
          {d.events && (
            <details>
              <summary>Riwayat rilis</summary>
              {d.events.map((e) => (
                <div key={e.id} className="timeline">
                  <strong>
                    {events[e.action]} · {e.actor}
                  </strong>
                  <p>
                    {date(e.happened_at)} {e.reason}
                  </p>
                </div>
              ))}
            </details>
          )}
        </section>
      )}
      {item.results.map((r) => (
        <section className="distribution result" key={r.revision}>
          <h3 className="row">
            <CircleCheck />
            {labels[r.outcome]} · Revisi {r.revision_no}
          </h3>
          <p>Dipublikasikan {date(r.completed_at)}</p>
          {r.release_reason && <strong>{r.release_reason}</strong>}
          {!d && r.outcome === "APPROVED" && (
            <>
              <a href={"/api/results/" + r.revision} download>
                <Download />
                Unduh hasil persetujuan
              </a>
              <details>
                <summary>SHA-256 final</summary>
                <code>{r.hash}</code>
              </details>
            </>
          )}
          {manual &&
            resubmit &&
            item.revision === r.revision &&
            ["REJECTED", "REVISION_REQUIRED"].includes(r.outcome) && (
              <button className="secondary" onClick={resubmit}>
                Ajukan revisi
              </button>
            )}
        </section>
      ))}
      {!!item.jobs?.length && (
        <section className="distribution">
          <h3>Pengiriman simulasi</h3>
          {item.jobs.map((j) => (
            <div key={j.id}>
              <strong>
                R{j.revision_no} ·{" "}
                {j.kind === "CALLBACK" ? "Callback" : "WhatsApp"} ·{" "}
                {j.recipient}
              </strong>
              <p>
                {states[j.state]} · {j.owner} · Percobaan {j.attempt}
              </p>
              {j.next_at && <small>Jadwal ulang {date(j.next_at)}</small>}
              {["RETRY", "RECONCILE"].includes(j.state) && !prompt && (
                <button
                  className="secondary"
                  onClick={() => ask("REPLAY", j.revision, j.id)}
                >
                  Ulangi pengiriman
                </button>
              )}
            </div>
          ))}
        </section>
      )}
      {prompt && (
        <section className="distribution confirm">
          <h3>
            {events[prompt.action]} · {item.number}
          </h3>
          {prompt.action === "RELEASE" && (
            <p>
              {labels[item.outcome!]} · R{item.revision_no} ·{" "}
              {manual
                ? "Hasil langsung tersedia untuk PIC dan Manajer."
                : "Hasil tersedia setelah konfirmasi aplikasi asal."}
            </p>
          )}
          {prompt.action === "REPLAY" && (
            <p>
              Ulangi pengiriman yang sama untuk{" "}
              {item.jobs?.find((j) => j.id === prompt.job)?.recipient}.
            </p>
          )}
          {prompt.action === "HOLD" && (
            <p>
              Hanya rilis otomatis yang dihentikan. Tenggat dan pengingat tetap
              berlaku.
            </p>
          )}
          {prompt.action === "RELEASE" && pending && !approved && (
            <ReasonPicker
              item={item}
              purpose={
                item.outcome === "REJECTED"
                  ? "RELEASE_REJECTED"
                  : "RELEASE_REVISION_REQUIRED"
              }
              hasText={!!reason}
              selected={template}
              disabled={busy}
              apply={(text, id) => {
                edit(text);
                selectTemplate(id);
              }}
            />
          )}
          <label>
            {prompt.action === "RELEASE"
              ? "Alasan untuk penerima"
              : "Alasan tindakan"}
            {required ? " (wajib)" : " (opsional)"}
            <textarea
              maxLength={500}
              value={reason}
              disabled={busy}
              onChange={(e) => {
                edit(e.target.value);
                if (!e.target.value.trim()) selectTemplate(undefined);
              }}
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <div className="row flex-wrap">
            <button
              className="primary"
              disabled={
                busy ||
                (!!template && incomplete(reason)) ||
                (required && !reason.trim())
              }
              onClick={confirm}
            >
              Konfirmasi{" "}
              {prompt.action === "RELEASE" ? "rilis" : events[prompt.action]}
            </button>
            <button disabled={busy} onClick={() => set(undefined)}>
              Batal
            </button>
          </div>
        </section>
      )}
    </>
  );
}
