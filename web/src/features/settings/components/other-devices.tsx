import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { DeviceItems } from "@/features/settings/components/device-items";
import { RevokeOthers } from "@/features/settings/components/revoke-others";
import { SettingGroup } from "@/features/settings/components/setting-group";
import { SignInDevice } from "@/features/settings/components/sign-in-device";
import { deviceLabels } from "@/features/settings/lib/pane-labels";
import { SIGN_IN_DEVICE } from "@/features/settings/lib/sign-in-device";
import type { Device } from "@/gen/nama/v1/sign_in_pb";
import { useSettingsAddress } from "@/shared/hooks/use-settings-address";
import { sectionSearch } from "@/shared/lib/settings-address";

/**
 * The User's Devices but this one, `others`, with signing in another over them, here in the pane,
 * while the address asks for it (Sign in a Device, beside Settings' close), and once it's done,
 * which Device was.
 */
export function OtherDevices({ others }: { others: Device[] }) {
  const adding = useSettingsAddress().detail?.kind === "device-sign-in";
  const [signedIn, setSignedIn] = useState<string>();
  const navigate = useNavigate();
  // In the opened form's place, so Back doesn't open it again.
  const closeForm = () => {
    void navigate({
      to: ".",
      search: (rest) => ({ ...rest, ...sectionSearch("devices") }),
      replace: true,
    });
  };
  const signIn = (
    <SignInDevice
      onSignedIn={(name) => {
        setSignedIn(name);
        closeForm();
      }}
      onCancel={() => {
        // The form that has focus is going, so focus goes back to what opened it.
        document.querySelector<HTMLElement>(`[aria-label="${SIGN_IN_DEVICE}"]`)?.focus();
        closeForm();
      }}
    />
  );
  return (
    <SettingGroup
      setting="others"
      title={deviceLabels.others.label}
      action={others.length > 1 ? <RevokeOthers others={others} /> : undefined}
    >
      {adding && signIn}
      <output className="py-1 text-sm text-muted-foreground empty:hidden">
        {adding || signedIn === undefined ? "" : `“${signedIn}” is signed in.`}
      </output>
      <DeviceItems label={deviceLabels.others.label} devices={others} />
      {others.length === 0 && (
        <p className="py-2.5 text-sm text-muted-foreground">You’re signed in nowhere else.</p>
      )}
    </SettingGroup>
  );
}
