import { useRef } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
export function Sheet({
  className = "",
  title,
  subtitle,
  close,
  children,
}: {
  className?: string;
  title: string;
  subtitle: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const opener = useRef<HTMLElement | null>(null);
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content
          className={"sheet " + className}
          onOpenAutoFocus={() => {
            const active = document.activeElement;
            if (active instanceof HTMLElement) opener.current = active;
          }}
          onCloseAutoFocus={(event) => {
            // These controlled panels have no Radix trigger. Return keyboard
            // focus only if the original control still exists after the action.
            const target = opener.current;
            if (
              target?.isConnected &&
              document.activeElement === document.body
            ) {
              event.preventDefault();
              target.focus({ preventScroll: true });
            }
          }}
          onEscapeKeyDown={(e) => {
            if (document.querySelector(".review-sheet .is-full"))
              e.preventDefault();
          }}
        >
          <header className="row justify-between">
            <div>
              <Dialog.Description className="eyebrow">
                {subtitle}
              </Dialog.Description>
              <Dialog.Title>{title}</Dialog.Title>
            </div>
            <Dialog.Close className="icon" aria-label="Tutup">
              <X />
            </Dialog.Close>
          </header>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
