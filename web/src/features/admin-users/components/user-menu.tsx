import { Ellipsis } from "lucide-react";
import { Button } from "nama-ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "nama-ui/components/dropdown-menu";
import { useRef } from "react";

import { ClearSwitchPin } from "@/features/admin-users/components/clear-switch-pin";
import { DeleteUser } from "@/features/admin-users/components/delete-user";
import { ResetPassword } from "@/features/admin-users/components/reset-password";
import type { User } from "@/gen/nama/v1/sign_in_pb";
import { useModalContainer } from "@/shared/hooks/use-modal-container";
import type { Opener } from "@/shared/lib/opener";

/**
 * The "…" beside Settings' close while `user` is open: resetting their password, unless they're
 * you, clearing their Switch PIN, and deleting them, each asking first.
 */
export function UserMenu({ user, isYou }: { user: User; isYou: boolean }) {
  const [trigger, container] = useModalContainer();
  const reset = useRef<Opener>(null);
  const clear = useRef<Opener>(null);
  const remove = useRef<Opener>(null);
  const more = (
    <Button ref={trigger} variant="ghost" size="icon-sm" aria-label={`More for ${user.name}`} />
  );
  const menu = (
    <DropdownMenuContent container={container} align="end">
      {/* The Server refuses to reset your own: changing it in Settings keeps this Device signed in. */}
      {!isYou && (
        <DropdownMenuItem onClick={() => reset.current?.open()}>Reset password…</DropdownMenuItem>
      )}
      <DropdownMenuItem onClick={() => clear.current?.open()}>Clear Switch PIN…</DropdownMenuItem>
      <DropdownMenuItem onClick={() => remove.current?.open()}>Delete…</DropdownMenuItem>
    </DropdownMenuContent>
  );
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={more}>{ellipsis}</DropdownMenuTrigger>
        {menu}
      </DropdownMenu>
      {!isYou && <ResetPassword ref={reset} user={user} />}
      <ClearSwitchPin ref={clear} user={user} />
      <DeleteUser ref={remove} user={user} />
    </>
  );
}

const ellipsis = <Ellipsis aria-hidden strokeWidth={1.5} />;
