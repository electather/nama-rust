import { Plus } from "lucide-react";
import { Button } from "nama-ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "nama-ui/components/dropdown-menu";
import { useRef } from "react";

import { AccountUserDialog } from "@/features/admin-users/components/account-user-dialog";
import { NewUserDialog } from "@/features/admin-users/components/new-user-dialog";
import { InviteDialog } from "@/features/invites/components/invite-dialog";
import { useInvites } from "@/features/invites/data/use-invites";
import { useAccountSignIn } from "@/shared/hooks/use-account-sign-in";
import { useModalContainer } from "@/shared/hooks/use-modal-container";
import { useSignedInUser } from "@/shared/hooks/use-signed-in-user";
import type { Opener } from "@/shared/lib/opener";

/**
 * The plus beside Settings' close while the Users are listed: a new User with a password, one from
 * a Hub Account on a Server Linked to it, and an Invite while the Server has a Server URL.
 */
export function AddUserMenu() {
  const [trigger, container] = useModalContainer();
  const linked = useAccountSignIn() === true;
  const { serverUrlSet } = useInvites();
  const you = useSignedInUser();
  const withPassword = useRef<Opener>(null);
  const fromAccount = useRef<Opener>(null);
  const invite = useRef<Opener>(null);
  const plus = <Button ref={trigger} variant="ghost" size="icon-sm" aria-label="Add a User" />;
  const menu = (
    <DropdownMenuContent container={container} align="end">
      <DropdownMenuItem onClick={() => withPassword.current?.open()}>New User…</DropdownMenuItem>
      {linked && (
        <DropdownMenuItem onClick={() => fromAccount.current?.open()}>
          New User from an Account…
        </DropdownMenuItem>
      )}
      {serverUrlSet && (
        <DropdownMenuItem onClick={() => invite.current?.open()}>New Invite…</DropdownMenuItem>
      )}
    </DropdownMenuContent>
  );
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={plus}>{plusIcon}</DropdownMenuTrigger>
        {menu}
      </DropdownMenu>
      <NewUserDialog ref={withPassword} />
      {linked && <AccountUserDialog ref={fromAccount} />}
      {serverUrlSet && <InviteDialog ref={invite} you={you} />}
    </>
  );
}

const plusIcon = <Plus aria-hidden strokeWidth={1.5} />;
