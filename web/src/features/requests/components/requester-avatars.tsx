import { AvatarGroup } from "nama-ui/components/avatar";

import type { Requester } from "@/gen/nama/v1/request_pb";
import { UserAvatar } from "@/shared/components/user-avatar";

/** Each of `requesters`' Avatars, in the order "Requested by" names them. */
export function RequesterAvatars({ requesters }: { requesters: Requester[] }) {
  return (
    <AvatarGroup>
      {requesters.map(({ userId, name, avatarUrl }) => (
        <UserAvatar key={userId} name={name} url={avatarUrl} size="sm" />
      ))}
    </AvatarGroup>
  );
}
