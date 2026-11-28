import type { Ref } from "react";

import { useCreateUserFromAccount } from "@/features/admin-users/data/use-create-user-from-account";
import { createFromAccountErrors } from "@/features/admin-users/lib/user-refusals";
import { ConfirmDialog } from "@/shared/components/confirm-dialog/confirm-dialog";
import { FormField } from "@/shared/components/form-field/form-field";
import { formText } from "@/shared/lib/forms";
import type { Opener } from "@/shared/lib/opener";

/**
 * The dialog that creates a User from a Hub Account, opened by `ref`. Only for a Server Linked to
 * the Hub.
 */
export function AccountUserDialog({ ref }: { ref: Ref<Opener> }) {
  const create = useCreateUserFromAccount();
  return (
    <ConfirmDialog
      ref={ref}
      trigger={false}
      destructive={false}
      action="Create User"
      name="New User from an Account"
      title="New User from an Account"
      description="They accept on the Hub, then sign in with their Account. Whether an Account has this email isn’t shown."
      onConfirm={async (typed) => {
        await create.mutateAsync({
          name: formText(typed, "name"),
          email: formText(typed, "email"),
        });
      }}
      refusal={(error) => {
        const errors = createFromAccountErrors(error);
        return errors.form ?? errors.name;
      }}
    >
      <FormField label="Username" name="name" autoComplete="off" maxLength={64} />
      <FormField label="Their Account’s email" name="email" type="email" autoComplete="off" />
    </ConfirmDialog>
  );
}
