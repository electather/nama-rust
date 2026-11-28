import { Link } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";

import { ItemRow } from "@/features/settings/components/item-row";
import { userLabels } from "@/features/settings/lib/pane-labels";
import { IconTile } from "@/shared/components/icon-tile";
import { useDefaultPermissions } from "@/shared/hooks/use-default-permissions";
import { labelsOf } from "@/shared/lib/permissions";
import { detailSearch } from "@/shared/lib/settings-address";

/** The row opening the Permissions new Users get, which it names. All of the row opens them. */
export function DefaultsRow() {
  const { permissions } = useDefaultPermissions();
  const name = (
    <Link
      to="."
      search={(rest) => ({ ...rest, ...detailSearch({ kind: "user-defaults" }) })}
      className="outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
    >
      {userLabels.defaults.label}
    </Link>
  );
  return (
    <ItemRow
      linked
      start={<IconTile Icon={ShieldCheck} />}
      name={name}
      meta={labelsOf(permissions)}
    />
  );
}
