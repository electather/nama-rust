import { Button } from "nama-ui/components/button";
import { ModalClose, ModalFooter, ModalHeader } from "nama-ui/components/modal";
import { type ReactNode, useEffect, useRef, useState } from "react";

import type { Confirmation } from "@/shared/components/confirm-dialog/confirm-modal";
import { AlertText } from "@/shared/components/form-field/alert-text";
import { onSubmitted } from "@/shared/lib/forms";

/** The form inside a `ConfirmModal`: its words, fields, the Server's refusal and its buttons. */
export function ConfirmForm({
  id,
  close,
  onCancel,
  destructive,
  action,
  dismiss = "Cancel",
  title,
  description,
  children,
  alternative,
  onConfirm,
  refusal,
}: Confirmation & {
  id: string;
  close: () => void;
  /** Called as soon as Cancel or ✕ is pressed, before it closes. */
  onCancel?: (() => void) | undefined;
  destructive: boolean;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ReactNode>();
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    // Back to what was typed once it's refused, so it can be typed again at once.
    if (error !== undefined) {
      form.current?.querySelector("input")?.select();
    }
  }, [error]);

  function cancel() {
    onCancel?.();
    close();
  }

  async function confirm(typed: FormData) {
    setPending(true);
    try {
      await onConfirm(typed);
      close();
    } catch (error_) {
      setError(refusal(error_));
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      ref={form}
      className="flex flex-col gap-4"
      onSubmit={onSubmitted((typed) => {
        void confirm(typed);
      })}
    >
      <ModalHeader id={id} title={title} description={description} />
      {children}
      <AlertText error={error} />
      <ModalFooter start={alternative}>
        <Button variant="outline" disabled={pending} onClick={cancel}>
          {dismiss}
        </Button>
        <Button type="submit" variant={destructive ? "destructive" : "default"} disabled={pending}>
          {action}
        </Button>
      </ModalFooter>
      <ModalClose disabled={pending} onClose={cancel} />
    </form>
  );
}
