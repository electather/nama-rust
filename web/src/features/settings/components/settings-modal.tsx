import { Dialog, DialogContent } from "nama-ui/components/dialog";
import { type ComponentProps, useId, useRef } from "react";

import { HubSettings } from "@/features/settings/components/hub-settings";
import { SettingsBody } from "@/features/settings/components/settings-body";
import { useCloseSettings } from "@/features/settings/hooks/use-close-settings";
import { holdsText } from "@/features/settings/lib/holds-text";
import { phoneWidth } from "@/features/settings/lib/phone-width";
import { groupsFor } from "@/features/settings/lib/sections";
import type { User } from "@/gen/nama/v1/sign_in_pb";
import { ConfirmItsYou } from "@/shared/components/confirm-its-you/confirm-its-you";
import type { SettingsPage } from "@/shared/lib/settings-address";

type CloseDetails = Parameters<NonNullable<ComponentProps<typeof Dialog>["onOpenChange"]>>[1];

/**
 * Whether Settings should stay open for a close asked for by `details`. Escape spares text typed in
 * a field, and leaves a native `<dialog>` inside Settings, such as one that asks before a delete,
 * to close itself. A tap outside closes only a phone's sheet, as a phone's own sheets close, and
 * spares typed text too; wider, a tap outside leaves Settings open.
 */
function staysOpen({ reason, event }: CloseDetails) {
  if (reason === "escape-key") {
    // A field that handles Escape itself, such as by cancelling its form, prevents its default.
    return event.defaultPrevented || sparesOnEscape(event.target);
  }
  return reason === "outside-press" && sparesOnTap();
}

function sparesOnEscape(target: EventTarget | null) {
  if (!(target instanceof Element)) {
    return false;
  }
  return target.closest("dialog") !== null || holdsText(target);
}

function sparesOnTap() {
  const focused = document.activeElement;
  return !phoneWidth() || (focused !== null && holdsText(focused));
}

/**
 * Settings, over the page it was opened on: the sections `user` may open, or `atHub` the Account's
 * and those of the Server it picks, beside the pane of the one `section` asks for. It's open while
 * it's mounted, and its owner unmounts it once the address stops asking for it.
 */
export function SettingsModal({
  section,
  user,
  atHub,
}: {
  section: SettingsPage;
  user: User | undefined;
  atHub: boolean;
}) {
  const popup = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const close = useCloseSettings();
  const header = { titleId, onClose: close };
  const body = atHub ? (
    <HubSettings section={section} header={header} />
  ) : (
    // Its own "Confirm it’s you", inside it: while Settings is open, Base UI makes the page's
    // inert, as it does all of the page outside Settings.
    <ConfirmItsYou>
      <SettingsBody groups={groupsFor(user, false)} section={section} user={user} header={header} />
    </ConfirmItsYou>
  );
  return (
    <Dialog
      open
      // Escape and a tap outside leave as the close button does, by the address.
      onOpenChange={(open, details) => {
        if (!open && !staysOpen(details)) {
          close();
        }
      }}
    >
      <DialogContent
        ref={popup}
        size="page"
        showCloseButton={false}
        aria-labelledby={titleId}
        // Wider than a phone, Settings starts on Search, so typing finds a setting at once; it's
        // found by its name, as a Section's pane holds comboboxes too. On a phone, Search would
        // open the keyboard over Settings, so it starts on the sheet itself.
        initialFocus={() =>
          (phoneWidth()
            ? undefined
            : popup.current?.querySelector<HTMLElement>('[aria-label="Search settings"]')) ??
          popup.current
        }
      >
        {/* Settings is denser than the rest of the app, with its sections beside the pane. */}
        <div className="flex min-h-0 flex-1 flex-col text-sm-dense md:flex-row">{body}</div>
      </DialogContent>
    </Dialog>
  );
}
