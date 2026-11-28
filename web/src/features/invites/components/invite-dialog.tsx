import { Modal, ModalClose, ModalHeader } from "nama-ui/components/modal";
import { type Ref, useId, useImperativeHandle, useRef, useState } from "react";

import { CreateInvite } from "@/features/invites/components/create-invite";
import type { User } from "@/gen/nama/v1/sign_in_pb";
import type { Opener } from "@/shared/lib/opener";

/**
 * The dialog that makes an Invite, opened by `ref`. Unlike a confirm dialog it stays open once the
 * Invite is made, since its link shows only then.
 */
export function InviteDialog({ ref, you }: { ref: Ref<Opener>; you: User | undefined }) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [openings, setOpenings] = useState(0);
  useImperativeHandle(ref, () => ({
    open: () => {
      setOpenings(openings + 1);
      dialog.current?.showModal();
    },
  }));
  return (
    <Modal ref={dialog} id={id}>
      <div className="flex flex-col gap-4">
        <ModalHeader
          id={id}
          title="New Invite"
          description="A link someone opens to create their own User, with the Permissions you pick."
        />
        {/* Keyed by the opening, so each starts afresh, without the last link. */}
        {openings > 0 && <CreateInvite key={openings} you={you} />}
        <ModalClose onClose={() => dialog.current?.close()} />
      </div>
    </Modal>
  );
}
