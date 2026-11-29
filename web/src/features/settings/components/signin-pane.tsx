import { AvatarChoice } from "@/features/settings/components/avatar-choice";
import { PaneFrame } from "@/features/settings/components/pane-frame";
import { PasswordForm } from "@/features/settings/components/password-form";
import { SectionBoundary } from "@/features/settings/components/section-boundary";
import { SettingGroup } from "@/features/settings/components/setting-group";
import { SwitchPinForm } from "@/features/settings/components/switch-pin-form";
import { UserLink } from "@/features/settings/components/user-link";
import { signinLabels } from "@/features/settings/lib/pane-labels";
import type { User } from "@/gen/nama/v1/sign_in_pb";
import { SettingRow } from "@/shared/components/setting-row";
import { rowText } from "@/shared/lib/setting-text";

/**
 * Who the signed-in `user` is on this Server and how they sign in to it: their username and Avatar,
 * changing their password, their Switch PIN, and their Link to an Account on the Hub.
 */
export function SigninPane({ user }: { user: User | undefined }) {
  const usernameRow = (
    <SettingRow {...rowText(signinLabels, "username")}>
      {(control) => (
        <output {...control} className="text-sm font-medium">
          {user?.name}
        </output>
      )}
    </SettingRow>
  );
  return (
    <PaneFrame>
      {/* Last in its own box, so the row gives back its bottom padding before "Password". */}
      <div>{usernameRow}</div>
      {user && <AvatarChoice user={user} isYou />}
      <SettingGroup title="Password">
        <PasswordForm />
      </SettingGroup>
      <SettingGroup title="Switch PIN">
        <SwitchPinForm />
      </SettingGroup>
      {/* Shows once it has loaded, the rest without waiting for it. */}
      <SectionBoundary what="your Account Link">
        <UserLink />
      </SectionBoundary>
    </PaneFrame>
  );
}
