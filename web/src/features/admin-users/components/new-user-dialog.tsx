import type { Ref } from "react";

import { NewUserFields } from "@/features/admin-users/components/new-user-fields";
import { useCreateUser } from "@/features/admin-users/data/use-create-user";
import { createUserErrors } from "@/features/admin-users/lib/user-refusals";
import { ConfirmDialog } from "@/shared/components/confirm-dialog/confirm-dialog";
import { formText } from "@/shared/lib/forms";
import type { Opener } from "@/shared/lib/opener";

/** The dialog that creates a User with a starting password, opened by `ref`. */
export function NewUserDialog({ ref }: { ref: Ref<Opener> }) {
  const create = useCreateUser();
  return (
    <ConfirmDialog
      ref={ref}
      trigger={false}
      destructive={false}
      action="Create User"
      name="New User"
      title="New User"
      description="They sign in with this name and password."
      onConfirm={async (typed) => {
        await create.mutateAsync({
          name: formText(typed, "name"),
          password: formText(typed, "password"),
        });
      }}
      refusal={(error) => {
        const errors = createUserErrors(error);
        return errors.form ?? errors.name ?? errors.password;
      }}
    >
      <NewUserFields errors={{}} />
    </ConfirmDialog>
  );
}
