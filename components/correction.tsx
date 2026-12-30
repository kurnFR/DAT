import type { Detail } from "../lib/client";
export function Correction({
  item,
  busy,
  submit,
}: {
  item: Detail;
  busy: boolean;
  submit: (reason: string) => Promise<void>;
}) {
  if (item.reason || item.forwarded || item.channel !== "MANUAL") return null;
  return (
    <details className="correction">
      <summary>Minta koreksi berkas</summary>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          const reason = String(
            new FormData(e.currentTarget).get("reason") ?? "",
          ).trim();
          if (reason && !busy) void submit(reason);
        }}
      >
        <label>
          Alasan koreksi
          <textarea name="reason" required maxLength={500} rows={3} />
        </label>
        <p>Setelah dikirim, berkas pengganti harus diverifikasi ulang.</p>
        <button className="secondary" disabled={busy}>
          Kirim permintaan koreksi
        </button>
      </form>
    </details>
  );
}
