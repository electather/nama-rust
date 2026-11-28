import { Switch } from "nama-ui/components/switch";

import type { Permission } from "@/gen/nama/v1/sign_in_pb";
import { SettingRow } from "@/shared/components/setting-row";
import { type PermissionChoice, isCovered, toggledPermissions } from "@/shared/lib/permissions";

/** The Permissions turned on so far, and what turning one on or off does. */
export interface ToggleProps {
  held: Permission[];
  onToggle: (permission: Permission, checked: boolean) => void;
  /** Why the Permissions a toggle would leave can't be held, if they can't. */
  refuses?: ((permissions: Permission[]) => string | undefined) | undefined;
}

/**
 * One Permission as a setting's row with a switch, `inset` under the one it belongs to: on and fixed
 * while another the User holds covers it, and fixed, saying why, while `refuses` refuses what
 * toggling it would leave.
 */
export function PermissionSwitch({
  choice: { permission, label, about },
  inset = false,
  held,
  onToggle,
  refuses,
}: ToggleProps & { choice: PermissionChoice; inset?: boolean }) {
  const covered = isCovered(held, permission);
  const checked = covered || held.includes(permission);
  const why = refuses?.(toggledPermissions(held, permission, !checked));
  return (
    <SettingRow label={label} hint={why ?? about} inset={inset}>
      {(control) => (
        <Switch
          {...control}
          checked={checked}
          disabled={covered || why !== undefined}
          onCheckedChange={(on) => {
            onToggle(permission, on);
          }}
        />
      )}
    </SettingRow>
  );
}
