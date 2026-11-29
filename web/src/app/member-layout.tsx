import { Outlet } from "@tanstack/react-router";

import { AppChrome } from "@/app/app-chrome";
import { useEvents } from "@/app/data/use-events";
import { SettingsLoader } from "@/app/settings-loader";
import { ConfirmItsYou } from "@/shared/components/confirm-its-you/confirm-its-you";
import { useSignedInUser } from "@/shared/hooks/use-signed-in-user";

/**
 * Pages for the signed-in User, under the app chrome unless they fill the screen, with Settings
 * over them while the address asks for it.
 */
export function MemberLayout() {
  useEvents();
  // The route's access check asked who is signed in; this reads it again once it changes, such as
  // once they set their Avatar.
  const you = useSignedInUser();
  return (
    <ConfirmItsYou>
      <AppChrome userName={you?.name ?? ""} avatarUrl={you?.avatarUrl} />
      <Outlet />
      <SettingsLoader user={you} />
    </ConfirmItsYou>
  );
}
