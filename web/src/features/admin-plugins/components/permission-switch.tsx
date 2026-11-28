import { Switch } from "nama-ui/components/switch";

import { pluginPermissions } from "@/features/admin-plugins/lib/plugin-permissions";
import type { PluginPermission } from "@/gen/nama/v1/plugin_pb";
import { SettingRow } from "@/shared/components/setting-row";

/** One requested Plugin Permission as a setting's row, off until the Admin grants it. */
export function PermissionSwitch({ permission }: { permission: PluginPermission }) {
  const { label, about } = pluginPermissions[permission] ?? {
    label: `Permission ${String(permission)}`,
    about: "This app doesn’t know it yet.",
  };
  return (
    <SettingRow label={label} hint={about}>
      {(control) => <Switch {...control} name="permission" value={String(permission)} />}
    </SettingRow>
  );
}
