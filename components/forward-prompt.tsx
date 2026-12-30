import * as Dialog from "@radix-ui/react-dialog";
import type { Analysis } from "../lib/assistance";

// The inert tutorial uses plain headings so it cannot label its parent dialog.
export function ForwardPrompt({
  reference,
  title,
  aiStatus,
  preview = false,
}: {
  reference: string;
  title: string;
  aiStatus?: Analysis["status"];
  preview?: boolean;
}) {
  const Heading = preview ? "h2" : Dialog.Title;
  const Description = preview ? "p" : Dialog.Description;
  return (
    <>
      <Heading>Teruskan ke Direktur?</Heading>
      <Description>
        <span className="forward-reference">
          <span className="eyebrow">{reference}</span>
          <strong>{title}</strong>
        </span>
        Pastikan buku lengkap, koreksi dan bukti sudah diperiksa. Catatan
        Sekretaris akan dikunci setelah dikirim.
        <span className="forward-ai">
          {aiStatus === "READY"
            ? "AI READY"
            : "AI UNAVAILABLE · Tinjau seluruh buku secara manual."}
        </span>
      </Description>
    </>
  );
}
