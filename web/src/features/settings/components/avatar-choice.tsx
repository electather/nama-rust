import { UserAvatar } from "@/features/auth/components/user-avatar";
import { AvatarChange } from "@/features/settings/components/avatar-change";
import { SettingGroup } from "@/features/settings/components/setting-group";
import type { User } from "@/gen/nama/v1/sign_in_pb";

/**
 * `user`'s Avatar, which they upload or remove, or unless `isYou` a User with Manage Users does for
 * them.
 */
export function AvatarChoice({ user, isYou = true }: { user: User; isYou?: boolean }) {
  const seenBy = isYou
    ? "Everyone on this Server sees you by it, in place of your initials."
    : `Everyone on this Server sees ${user.name} by it, in place of their initials.`;
  return (
    <SettingGroup title="Avatar">
      <p className="mt-1 mb-4 max-w-sm text-sm text-pretty text-muted-foreground">
        {seenBy} JPEG, PNG or WebP, up to 20 MB. The middle of a wide or tall picture is kept.
      </p>
      <div className="flex items-start gap-4">
        <UserAvatar name={user.name} url={user.avatarUrl} size="lg" />
        <AvatarChange user={user} isYou={isYou} />
      </div>
    </SettingGroup>
  );
}
