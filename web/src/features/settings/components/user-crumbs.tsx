import { Crumbs } from "@/features/settings/components/crumbs";
import { ListCrumb } from "@/features/settings/components/list-crumb";
import { useOpenSection } from "@/features/settings/hooks/open-section";
import { useOpenUser } from "@/features/settings/hooks/use-open-user";
import { userLabels } from "@/features/settings/lib/pane-labels";
import { useSettingsAddress } from "@/shared/hooks/use-settings-address";

/**
 * Users, then the User `?user=` opens, or Default Permissions, whose Users crumb goes back to the
 * list.
 */
export function UserCrumbs() {
  const { title } = useOpenSection();
  const open = useOpenUser();
  const { detail } = useSettingsAddress();
  if (detail?.kind === "user-defaults") {
    return <Crumbs parent={<ListCrumb />} current={userLabels.defaults.label} />;
  }
  if (!open) {
    return <Crumbs current={title} />;
  }
  return <Crumbs parent={<ListCrumb />} current={open.name} />;
}
