import type { Permission } from "@/gen/nama/v1/sign_in_pb";
import {
  PermissionSwitch,
  type ToggleProps,
} from "@/shared/components/permissions-form/permission-switch";
import { permissionChoices } from "@/shared/lib/permissions";

/** The Permissions under `parent`, inset under its row, or nothing when it has none. */
export function ChildPermissions({ parent, ...props }: ToggleProps & { parent: Permission }) {
  return permissionChoices
    .filter((choice) => choice.parent === parent)
    .map((choice) => <PermissionSwitch key={choice.permission} choice={choice} inset {...props} />);
}
