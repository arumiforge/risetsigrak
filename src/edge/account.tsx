import { createRoot } from "react-dom/client";
import * as Dialog from "@radix-ui/react-dialog";
import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon, Download01Icon, UserCircleIcon } from "@hugeicons/core-free-icons";

const mount = document.getElementById("edge-account");
if (mount) {
  const email = document.body.dataset.accountEmail;
  createRoot(mount).render(
    <Dialog.Root>
      <Dialog.Trigger className="edge-button edge-account-trigger" data-slot="button">
        <HugeiconsIcon icon={UserCircleIcon} size={18} aria-hidden="true" /> Akun
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="edge-overlay" data-slot="dialog-overlay" />
        <Dialog.Content className="edge-card edge-dialog" data-slot="dialog-content">
          <Dialog.Title>Akun</Dialog.Title>
          <Dialog.Description className="edge-description">{email}</Dialog.Description>
          <Dialog.Close className="edge-button edge-dialog-close" aria-label="Tutup">
            <HugeiconsIcon icon={Cancel01Icon} size={18} aria-hidden="true" />
          </Dialog.Close>
          <div className="edge-account-actions">
            <a className="edge-button" href="/unduh/panduan.zip">
              <HugeiconsIcon icon={Download01Icon} size={18} aria-hidden="true" /> Unduh panduan luring
            </a>
            <form action="/logout" method="post">
              <button className="edge-button edge-primary" type="submit">Keluar</button>
            </form>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>,
  );
}
