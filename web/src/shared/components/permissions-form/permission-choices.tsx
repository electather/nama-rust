import { Fragment } from "react";

import { ChildPermissions } from "@/shared/components/permissions-form/child-permissions";
import {
  PermissionSwitch,
  type ToggleProps,
} from "@/shared/components/permissions-form/permission-switch";
import type { PermissionChoice } from "@/shared/lib/permissions";

/**
 * The top-level Permissions of `offer`, each with its children under it, as one run of rows: the
 * rows' hairlines and last-row spacing need them to be siblings.
 */
export function PermissionChoices({
  offer,
  ...props
}: ToggleProps & { offer: PermissionChoice[] }) {
  return (
    <div className="flex flex-col">
      {offer
        .filter((choice) => choice.parent === undefined)
        .map((choice) => (
          <Fragment key={choice.permission}>
            <PermissionSwitch choice={choice} {...props} />
            <ChildPermissions parent={choice.permission} {...props} />
          </Fragment>
        ))}
    </div>
  );
}
