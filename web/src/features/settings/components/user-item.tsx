import { Link } from "@tanstack/react-router";

import { UserAvatar } from "@/features/auth/components/user-avatar";
import { ItemRow } from "@/features/settings/components/item-row";
import type { User } from "@/gen/nama/v1/sign_in_pb";
import { labelsOf } from "@/shared/lib/permissions";
import { detailSearch } from "@/shared/lib/settings-address";

/**
 * One User on the list: their Avatar, and their name over their Permissions, after whether they
 * can't sign in. All of the row opens them.
 */
export function UserItem({
  user,
  isYou,
  cantSignIn,
}: {
  user: User;
  isYou: boolean;
  cantSignIn: boolean;
}) {
  const name = (
    <Link
      to="."
      search={(rest) => ({ ...rest, ...detailSearch({ kind: "user", id: Number(user.id) }) })}
      className="outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
    >
      {user.name}
    </Link>
  );
  const about = [
    isYou && "You",
    cantSignIn && "Can’t sign in until given a password",
    labelsOf(user.permissions),
  ].filter((words) => words !== false);
  const avatar = <UserAvatar name={user.name} url={user.avatarUrl} size="sm" />;
  return <ItemRow linked start={avatar} name={name} meta={about.join(" · ")} />;
}
