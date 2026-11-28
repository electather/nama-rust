import type { Permission, User } from "@/gen/nama/v1/sign_in_pb";
import { PermissionChoices } from "@/shared/components/permissions-form/permission-choices";
import type { ToggleProps } from "@/shared/components/permissions-form/permission-switch";
import { permissionsToOffer, toggledPermissions } from "@/shared/lib/permissions";

/**
 * The Permissions `you` may give as switches, `held` on.
 * Each one toggled goes to `onChange` with the rest, to save at once, unless `refuses` fixes it.
 */
export function PermissionsFieldset({
  legend,
  you,
  held,
  onChange,
  refuses,
}: Pick<ToggleProps, "refuses"> & {
  /** Said only to screen readers: the group it's in already shows its title. */
  legend: string;
  you: User | undefined;
  held: Permission[];
  onChange: (changes: { permissions: Permission[] }) => void;
}) {
  return (
    <fieldset>
      <legend className="sr-only">{legend}</legend>
      <PermissionChoices
        offer={permissionsToOffer(you)}
        held={held}
        refuses={refuses}
        onToggle={(permission, checked) => {
          onChange({ permissions: toggledPermissions(held, permission, checked) });
        }}
      />
    </fieldset>
  );
}
