import { useState } from "react";
import { createRoot } from "react-dom/client";
import * as Dialog from "@radix-ui/react-dialog";
import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon, Download01Icon } from "@hugeicons/core-free-icons";

let dialogOpen = false;

export function openAccount(trigger: HTMLAnchorElement) {
  if (dialogOpen) return;
  dialogOpen = true;
  const mount = document.createElement("div");
  document.body.appendChild(mount);
  const root = createRoot(mount);
  root.render(<AccountDialog trigger={trigger} remove={() => {
    root.unmount();
    mount.remove();
    dialogOpen = false;
  }} />);
}

function AccountDialog({ trigger, remove }: { trigger: HTMLAnchorElement; remove: () => void }) {
  const [open, setOpen] = useState(true);
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="edge-overlay" data-slot="dialog-overlay" />
        <Dialog.Content className="edge-card edge-dialog" data-slot="dialog-content" onCloseAutoFocus={event => {
          event.preventDefault();
          const target = trigger.getClientRects().length ? trigger : document.getElementById("show-nav");
          target?.focus();
          remove();
        }}>
          <Dialog.Title>Akun</Dialog.Title>
          <Dialog.Description className="edge-description">{document.body.dataset.accountEmail}</Dialog.Description>
          <Dialog.Close className="edge-button edge-dialog-close" aria-label="Tutup">
            <HugeiconsIcon icon={Cancel01Icon} size={18} aria-hidden="true" />
          </Dialog.Close>
          <div className="edge-account-actions">
            <a className="edge-button" href="/akun#credentials-title">Ganti kata sandi</a>
            <a className="edge-button" href="/unduh/panduan.zip">
              <HugeiconsIcon icon={Download01Icon} size={18} aria-hidden="true" /> Unduh panduan luring
            </a>
            <form action="/logout" method="post">
              <button className="edge-button edge-primary" type="submit">Keluar</button>
            </form>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
