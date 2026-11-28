import { DefaultPermissionsDetail } from "@/features/settings/components/default-permissions-detail";
import { UserDetail } from "@/features/settings/components/user-detail";
import { UserList } from "@/features/settings/components/user-list";
import { useOpenUser } from "@/features/settings/hooks/use-open-user";
import type { User } from "@/gen/nama/v1/sign_in_pb";
import { useSettingsAddress } from "@/shared/hooks/use-settings-address";
import { useUsers } from "@/shared/hooks/use-users";

/**
 * The Server's Users, for a User who manages them: the list of them, or in its place the one
 * `?user=<id>` names, to manage, or with `?user=defaults` the Permissions new Users get.
 */
export function UsersPane({ user: you }: { user: User | undefined }) {
  const users = useUsers();
  const open = useOpenUser();
  const { detail } = useSettingsAddress();
  if (detail?.kind === "user-defaults") {
    return <DefaultPermissionsDetail you={you} />;
  }
  return open ? <UserDetail user={open} you={you} /> : <UserList users={users} you={you} />;
}
