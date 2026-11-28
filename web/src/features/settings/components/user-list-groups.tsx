import { Invites } from "@/features/invites/components/invites";
import { DefaultsRow } from "@/features/settings/components/defaults-row";
import { SettingGroup } from "@/features/settings/components/setting-group";
import { UserGroup } from "@/features/settings/components/user-group";
import { userLabels } from "@/features/settings/lib/pane-labels";
import type { User } from "@/gen/nama/v1/sign_in_pb";

/** The groups of the list of Users: the Users, the pending Invites and what new Users get. */
export function UserListGroups({ users, you }: { users: User[]; you: User | undefined }) {
  const newUsers = (
    <SettingGroup setting="defaults" title="New Users">
      <ul aria-label="New Users" className="-mb-1.5 flex flex-col">
        <DefaultsRow />
      </ul>
    </SettingGroup>
  );
  return (
    <>
      <UserGroup users={users} you={you} />
      <SettingGroup setting="invites" title={userLabels.invites.label}>
        <Invites />
      </SettingGroup>
      {newUsers}
    </>
  );
}
