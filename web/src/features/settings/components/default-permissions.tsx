import { PermissionsFieldset } from "@/features/settings/components/permissions-fieldset";
import { RemoteCapField } from "@/features/settings/components/remote-cap-field";
import { SettingGroup } from "@/features/settings/components/setting-group";
import type { PlaybackLimit } from "@/gen/nama/v1/playback_pb";
import type { Permission, User } from "@/gen/nama/v1/sign_in_pb";
import { labelsOf, mayChangeDefaultPermissions } from "@/shared/lib/permissions";

/**
 * The Permissions new Users get, as switches, and their cap for remote playback, when `you` may
 * change them, else the Permissions named.
 */
export function DefaultPermissions({
  you,
  held,
  cap,
  onChange,
}: {
  you: User | undefined;
  held: Permission[];
  cap: PlaybackLimit;
  onChange: (changes: { permissions: Permission[] } | { cap: PlaybackLimit }) => void;
}) {
  const about = (
    <p className="text-sm text-pretty text-muted-foreground">
      What new Users get. Changing them leaves the Users already here as they are.
    </p>
  );
  if (!mayChangeDefaultPermissions(you, held)) {
    return (
      <SettingGroup title="Permissions">
        {about}
        <p className="mt-3 text-sm">{labelsOf(held)}</p>
      </SettingGroup>
    );
  }
  return (
    <>
      {about}
      <SettingGroup title="Permissions">
        <PermissionsFieldset
          legend="Default Permissions"
          you={you}
          held={held}
          onChange={onChange}
        />
      </SettingGroup>
      <SettingGroup title="Playback">
        <RemoteCapField cap={cap} onChange={onChange} />
      </SettingGroup>
    </>
  );
}
