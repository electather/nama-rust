import { UserAvatar } from "@/features/auth/components/user-avatar";
import { AvatarChange } from "@/features/settings/components/avatar-change";
import { SettingGroup } from "@/features/settings/components/setting-group";
import type { User } from "@/gen/nama/v1/sign_in_pb";

/** `user`'s Avatar, which they upload or remove themself. */
export function AvatarChoice({ user }: { user: User }) {
  return (
    <SettingGroup title="Avatar">
      <p className="mt-1 mb-4 max-w-sm text-sm text-pretty text-muted-foreground">
        Everyone on this Server sees you by it, in place of your initials. JPEG, PNG or WebP, up to
        20 MB. You drag and zoom it to a square before it uploads.
      </p>
      <div className="flex items-start gap-4">
        <UserAvatar name={user.name} url={user.avatarUrl} size="lg" />
        <AvatarChange user={user} />
      </div>
    </SettingGroup>
  );
}
