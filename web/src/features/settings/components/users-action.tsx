import { UserMenu } from "@/features/admin-users/components/user-menu";
import { AddUserMenu } from "@/features/settings/components/add-user-menu";
import { useOpenUser } from "@/features/settings/hooks/use-open-user";
import { useSettingsAddress } from "@/shared/hooks/use-settings-address";
import { useSignedInUser } from "@/shared/hooks/use-signed-in-user";

/** Beside Settings' close: adding a User over the list, or what acts on the User open. */
export function UsersAction() {
  const open = useOpenUser();
  const you = useSignedInUser();
  const { detail } = useSettingsAddress();
  if (open) {
    return <UserMenu user={open} isYou={open.id === you?.id} />;
  }
  return detail === undefined ? <AddUserMenu /> : null;
}
