import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import { XIcon } from "lucide-react";
import { Button } from "nama-ui/components/button";
import type { ComponentProps } from "react";

/** A modal dialog's state: open it, and hear why it would close, through `open` and `onOpenChange`. */
function Dialog(props: DialogPrimitive.Root.Props) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />;
}

/** The button that opens its dialog. */
function DialogTrigger(props: DialogPrimitive.Trigger.Props) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />;
}

/** Puts a dialog's scrim and content at the end of the page, over everything else. */
function DialogPortal(props: DialogPrimitive.Portal.Props) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />;
}

/** A control that closes its dialog. */
function DialogClose(props: DialogPrimitive.Close.Props) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />;
}

/** The scrim behind a dialog (ADR 0016). Scrolling over it doesn't scroll the page behind. */
function DialogOverlay({ className, ...props }: DialogPrimitive.Backdrop.Props) {
  return (
    <DialogPrimitive.Backdrop
      data-slot="dialog-overlay"
      className={cn(
        "fixed inset-0 isolate z-50 overscroll-contain bg-scrim transition-opacity duration-150 ease-out-expo data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none",
        className,
      )}
      {...props}
    />
  );
}

const dialogContentVariants = cva(
  "fixed z-50 overscroll-contain outline-none motion-reduce:transition-none",
  {
    variants: {
      size: {
        // DESIGN.md's Dialog, which asks before something goes ahead. It floats above the page, so
        // it alone gets a shadow ("Elevation"). `inset-4` keeps 16px clear of a phone's edges, and
        // `h-fit` with `m-auto` centres it.
        default:
          "inset-4 m-auto grid h-fit max-w-lg gap-4 rounded-lg border bg-popover p-5 text-sm text-popover-foreground shadow-lg transition duration-150 ease-out-expo data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0",
        // A dialog the size of a page, such as Settings: it fills the window 16px in from its
        // edges, up to 760px tall, then sits centred. On a phone it's a sheet 11/12 of the window
        // tall that slides up from the bottom, so the page it was opened on shows above it.
        // Clipped, not hidden: a hidden overflow can still be scrolled by the browser, such as to
        // show a list that opens near its foot.
        page: "inset-0 m-auto flex flex-col overflow-clip bg-background text-foreground shadow-lg max-md:mb-0 max-md:h-11/12 max-md:w-full max-md:rounded-t-2xl max-md:border-t max-md:transition-transform max-md:duration-300 max-md:ease-out-expo max-md:motion-safe:data-starting-style:translate-y-full md:inset-4 md:max-h-190 md:max-w-175 md:rounded-lg md:border lg:max-w-200 xl:max-w-5xl",
      },
    },
    defaultVariants: { size: "default" },
  },
);

/**
 * The dialog itself, over its scrim, with a ✕ in its corner unless `showCloseButton` is false.
 * Base UI traps focus in it, makes the page behind inert, locks its scrolling and returns focus
 * when it closes.
 */
function DialogContent({
  className,
  children,
  size,
  showCloseButton = true,
  ...props
}: DialogPrimitive.Popup.Props &
  VariantProps<typeof dialogContentVariants> & { showCloseButton?: boolean }) {
  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Popup
        data-slot="dialog-content"
        className={cn(dialogContentVariants({ size }), className)}
        {...props}
      >
        {children}
        {showCloseButton && <DialogCornerClose />}
      </DialogPrimitive.Popup>
    </DialogPortal>
  );
}

// Placed by a wrapper: nama-ui's lint lets no `className` restyle a `Button`, placement included.
function DialogCornerClose() {
  return (
    <span className="absolute inset-e-2 top-2">
      <DialogPrimitive.Close
        data-slot="dialog-close"
        render={<Button variant="ghost" size="icon-sm" />}
      >
        <XIcon />
        <span className="sr-only">Close</span>
      </DialogPrimitive.Close>
    </span>
  );
}

/** A dialog's title and description, clear of its ✕. */
function DialogHeader({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex flex-col gap-1.5 pe-10", className)}
      {...props}
    />
  );
}

/** A dialog's buttons, under a hairline, with a Close button too if `showCloseButton`. */
function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: ComponentProps<"div"> & { showCloseButton?: boolean }) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "-mx-5 -mb-5 flex flex-col-reverse gap-2 rounded-b-lg border-t p-5 sm:flex-row sm:justify-end",
        className,
      )}
      {...props}
    >
      {children}
      {showCloseButton && (
        <DialogPrimitive.Close render={<Button variant="outline" />}>Close</DialogPrimitive.Close>
      )}
    </div>
  );
}

/** A dialog's title, which names it to screen readers. */
function DialogTitle({ className, ...props }: DialogPrimitive.Title.Props) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn("text-lg/8 font-semibold text-balance", className)}
      {...props}
    />
  );
}

/** A dialog's description, which screen readers read after its title. */
function DialogDescription({ className, ...props }: DialogPrimitive.Description.Props) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn(
        "text-sm text-pretty wrap-anywhere text-muted-foreground *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-foreground",
        className,
      )}
      {...props}
    />
  );
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
};
