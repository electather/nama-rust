import { manageUsersOnChosenLibraries } from "@/features/admin-users/lib/user-refusals";
import { AvatarChoice } from "@/features/settings/components/avatar-choice";
import { LibraryAccessField } from "@/features/settings/components/library-access-field";
import { MaximumAgeField } from "@/features/settings/components/maximum-age-field";
import { PermissionsFieldset } from "@/features/settings/components/permissions-fieldset";
import { RemoteCapField } from "@/features/settings/components/remote-cap-field";
import { SettingGroup } from "@/features/settings/components/setting-group";
import type { useUserSettings } from "@/features/settings/hooks/use-user-settings";
import { needsEveryLibrary } from "@/features/settings/lib/needs-every-library";
import type { Permission, User } from "@/gen/nama/v1/sign_in_pb";
import { DeviceList } from "@/shared/components/device-list/device-list";
import { mayChangePermissions } from "@/shared/lib/permissions";

/**
 * What's under a User's header: their Avatar, their Permissions, as switches, their cap for remote
 * playback, Maximum Age and Libraries, when `you` may change them, and their Devices.
 */
export function UserGroups({
  user,
  you,
  values,
  onChange,
}: {
  user: User;
  you: User | undefined;
  values: ReturnType<typeof useUserSettings>["values"];
  onChange: ReturnType<typeof useUserSettings>["edit"];
}) {
  const mayChange = mayChangePermissions(you, user);
  // The Server refuses to leave a User on Chosen Libraries with Manage Users alone.
  const refuses = (permissions: Permission[]) =>
    values.libraryAccess && needsEveryLibrary(permissions)
      ? manageUsersOnChosenLibraries(user.name)
      : undefined;
  return (
    <div className="flex flex-col gap-4">
      {/* The Server lets anyone with Manage Users, who alone see this page, set anyone's. */}
      <AvatarChoice user={user} isYou={user.id === you?.id} />
      {mayChange && (
        <SettingGroup title="Permissions">
          <PermissionsFieldset
            legend="Permissions"
            you={you}
            held={values.permissions}
            onChange={onChange}
            refuses={refuses}
          />
        </SettingGroup>
      )}
      {mayChange && (
        <SettingGroup title="Playback">
          <RemoteCapField cap={values.cap} onChange={onChange} />
        </SettingGroup>
      )}
      {mayChange && (
        <SettingGroup title="What they see">
          <MaximumAgeField maximumAge={values.maximumAge} onChange={onChange} />
          <LibraryAccessField
            libraryAccess={values.libraryAccess}
            permissions={values.permissions}
            onChange={onChange}
          />
        </SettingGroup>
      )}
      <SettingGroup title="Devices">
        <DeviceList user={user} />
      </SettingGroup>
    </div>
  );
}
