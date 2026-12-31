import { ReasonPicker } from "./reason-picker";
import { incomplete } from "../lib/reasons";
import { useState } from "react";
import type { Detail } from "../lib/client";
export function Correction({
  item,
  busy,
  submit,
}: {
  item: Detail;
  busy: boolean;
  submit: (reason: string, template?: string) => Promise<void>;
}) {
  const [reason, edit] = useState(""),
    [template, select] = useState<string>();
  if (item.reason || item.forwarded || item.channel !== "MANUAL") return null;
  return (
    <details className="correction">
      <summary>Minta koreksi berkas</summary>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (reason.trim() && !busy && !(template && incomplete(reason)))
            void submit(reason.trim(), template);
        }}
      >
        <ReasonPicker
          item={item}
          purpose="CORRECTION"
          hasText={!!reason}
          selected={template}
          disabled={busy}
          apply={(text, id) => {
            edit(text);
            select(id);
          }}
        />
        <label>
          Alasan koreksi
          <textarea
            value={reason}
            onChange={(e) => {
              edit(e.target.value);
              if (!e.target.value.trim()) select(undefined);
            }}
            name="reason"
            required
            maxLength={500}
            rows={3}
          />
        </label>
        <p>Setelah dikirim, berkas pengganti harus diverifikasi ulang.</p>
        <button
          className="secondary"
          disabled={busy || (!!template && incomplete(reason))}
        >
          Kirim permintaan koreksi
        </button>
      </form>
    </details>
  );
}
