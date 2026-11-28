import { PaneFrame } from "@/features/settings/components/pane-frame";
import { UserListGroups } from "@/features/settings/components/user-list-groups";
import type { User } from "@/gen/nama/v1/sign_in_pb";

/**
 * Every User on the Server, each opening in place of the list, the pending Invites, and the way to
 * the Permissions new Users get. Adding a User is beside Settings' close (`AddUserMenu`).
 */
export function UserList({ users, you }: { users: User[]; you: User | undefined }) {
  return (
    <PaneFrame>
      <UserListGroups users={users} you={you} />
    </PaneFrame>
  );
}
