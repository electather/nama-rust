import type { Ref } from "react";

import { useDeleteUser } from "@/features/admin-users/data/use-delete-user";
import { userChangeRefusal } from "@/features/admin-users/lib/user-refusals";
import type { User } from "@/gen/nama/v1/sign_in_pb";
import { ConfirmDialog } from "@/shared/components/confirm-dialog/confirm-dialog";
import type { Opener } from "@/shared/lib/opener";

/** Deletes `user`, once confirmed in the dialog `ref` opens. */
export function DeleteUser({ user, ref }: { user: User; ref: Ref<Opener> }) {
  const remove = useDeleteUser();
  return (
    <ConfirmDialog
      ref={ref}
      trigger={false}
      action="Delete"
      name={`Delete ${user.name}`}
      title={`Delete ${user.name}?`}
      description={`${user.name} can’t sign in any more, and all of their Devices are signed out. This can’t be undone.`}
      onConfirm={async () => {
        await remove.mutateAsync({ userId: user.id });
      }}
      refusal={(error) => userChangeRefusal(error, user.name, "delete this User")}
    />
  );
}
