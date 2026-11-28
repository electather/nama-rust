import { X } from "lucide-react";
import { Button } from "nama-ui/components/button";
import type { ReactNode, RefObject } from "react";

/**
 * DESIGN.md's Dialog: a native modal `<dialog>`, opened with `showModal()` on `ref`, that asks
 * before something goes ahead. Its title's id is `${id}-title` and its description's
 * `${id}-description`, which name it to screen readers.
 */
export function Modal({
  ref,
  id,
  onClose,
  children,
}: {
  ref: RefObject<HTMLDialogElement | null>;
  id: string;
  /** Called whenever it closes, Escape included. */
  onClose?: (() => void) | undefined;
  children: ReactNode;
}) {
  return (
    // ponytail: the native modal <dialog> traps focus, closes on Escape and returns focus itself.
    <dialog
      ref={ref}
      role="alertdialog"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-description`}
      onClose={onClose}
      // Floats above the page, so it alone gets a shadow ("Elevation"). On a phone the browser's
      // own max-width keeps it clear of the edges. Scrolling inside it, or over its backdrop,
      // doesn't scroll the page behind.
      className="m-auto w-full overscroll-contain rounded-lg border bg-popover p-5 text-popover-foreground shadow-lg backdrop:overflow-hidden backdrop:overscroll-contain backdrop:bg-scrim sm:max-w-lg"
    >
      {children}
    </dialog>
  );
}

/** A dialog's title and description, named for `Modal`'s `id`, clear of its `ModalClose`. */
export function ModalHeader({
  id,
  title,
  description,
}: {
  id: string;
  title: string;
  description: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5 pe-10">
      <h2 id={`${id}-title`} className="text-lg/8 font-semibold text-balance">
        {title}
      </h2>
      <p
        id={`${id}-description`}
        className="text-sm text-pretty wrap-anywhere text-muted-foreground"
      >
        {description}
      </p>
    </div>
  );
}

/**
 * A dialog's ✕, on its title's line. It goes last in the dialog, so opening it focuses the first
 * field, not this.
 */
export function ModalClose({
  onClose,
  disabled = false,
}: {
  onClose: () => void;
  disabled?: boolean;
}) {
  return (
    <span className="absolute inset-e-4 top-5">
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Close"
        disabled={disabled}
        onClick={onClose}
      >
        <X aria-hidden strokeWidth={1.5} />
      </Button>
    </span>
  );
}

/**
 * A dialog's buttons, at its end: `children`, Cancel then the one that goes ahead, and at the start
 * another way through, `start`, if there is one. On a phone they stack, the one that goes ahead on
 * top.
 */
export function ModalFooter({ start, children }: { start?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col-reverse gap-2 pt-2 *:w-full sm:flex-row sm:items-center sm:justify-end sm:*:w-auto">
      {start !== undefined && (
        <div className="flex flex-col items-center gap-2 sm:me-auto sm:items-start">{start}</div>
      )}
      {children}
    </div>
  );
}
