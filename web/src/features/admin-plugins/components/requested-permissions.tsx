import { PermissionSwitch } from "@/features/admin-plugins/components/permission-switch";
import type { PluginPermission } from "@/gen/nama/v1/plugin_pb";

/** A switch for each Plugin Permission the Plugin requests. */
export function RequestedPermissions({ requested }: { requested: PluginPermission[] }) {
  return (
    <div className="flex flex-col">
      {requested.map((permission) => (
        <PermissionSwitch key={permission} permission={permission} />
      ))}
    </div>
  );
}
