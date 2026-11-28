import type { Ref } from "react";

import { clearSwitchPinRefusal } from "@/features/admin-users/lib/user-refusals";
import type { User } from "@/gen/nama/v1/sign_in_pb";
import { ConfirmDialog } from "@/shared/components/confirm-dialog/confirm-dialog";
import { useClearSwitchPin } from "@/shared/hooks/use-clear-switch-pin";
import type { Opener } from "@/shared/lib/opener";

/** Clears `user`'s Switch PIN, such as one they forgot, once confirmed in the dialog `ref` opens. */
export function ClearSwitchPin({ user, ref }: { user: User; ref: Ref<Opener> }) {
  const clear = useClearSwitchPin();
  return (
    <ConfirmDialog
      ref={ref}
      trigger={false}
      action="Clear Switch PIN"
      name={`Clear Switch PIN for ${user.name}`}
      title={`Clear ${user.name}’s Switch PIN?`}
      description={`Switching to ${user.name} then needs no Switch PIN, until they set a new one.`}
      onConfirm={async () => {
        await clear.mutateAsync({ userId: user.id });
      }}
      refusal={(error) => clearSwitchPinRefusal(error, user.name)}
    />
  );
}
