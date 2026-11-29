import { Link } from "@tanstack/react-router";
import { LogIn } from "lucide-react";
import { buttonVariants } from "nama-ui/components/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "nama-ui/components/tooltip";

import { SIGN_IN_DEVICE } from "@/features/settings/lib/sign-in-device";
import { useModalContainer } from "@/shared/hooks/use-modal-container";
import { detailSearch } from "@/shared/lib/settings-address";

/**
 * Sign in a Device, as an icon beside Settings' close. It stays while its form is open, so Cancel
 * can hand focus back to it.
 */
export function SignInDeviceLink() {
  const [trigger, container] = useModalContainer();
  const link = (
    <Link
      ref={trigger}
      to="."
      search={(rest) => ({ ...rest, ...detailSearch({ kind: "device-sign-in" }) })}
      aria-label={SIGN_IN_DEVICE}
      className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
    >
      <LogIn aria-hidden strokeWidth={1.5} />
    </Link>
  );
  return (
    <Tooltip>
      <TooltipTrigger render={link} />
      {/* The link's own name says it, so the tooltip is only seen. */}
      <TooltipContent container={container} aria-hidden>
        {SIGN_IN_DEVICE}
      </TooltipContent>
    </Tooltip>
  );
}
