import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLinkItem,
  DropdownMenuTrigger,
} from "nama-ui/components/dropdown-menu";

import { useSignOut } from "@/app/data/use-sign-out";
import { SignOutToast } from "@/app/top-bar/sign-out-toast";
import { UserAvatar } from "@/features/auth/components/user-avatar";
import { useSignOutAccount } from "@/features/auth/data/use-sign-out-account";
import { allSections, sectionSearch } from "@/shared/lib/settings-address";

const watchlistLink = <Link to="/watchlist" />;

/**
 * The signed-in User's menu, behind their Avatar, `avatarUrl`, or initials: their Watchlist,
 * switching to another of this Device's Users, their Settings, and signing out. At the Hub,
 * `atHub`, it's the Account's, which has no other User to switch to.
 */
export function UserMenu({
  userName,
  avatarUrl,
  atHub,
}: {
  userName: string;
  avatarUrl: string;
  atHub: boolean;
}) {
  const navigate = useNavigate();
  const here = useLocation({ select: (location) => location.href });
  const signOutAccount = useSignOutAccount();
  const signOutUser = useSignOut();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            aria-label={`${userName}’s menu`}
            className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full border border-input bg-card ps-0.75 pe-2 text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          />
        }
      >
        <UserAvatar name={userName} url={avatarUrl} size="sm" />
        <ChevronDown aria-hidden strokeWidth={1.5} className="size-3.5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuLinkItem render={watchlistLink}>Watchlist</DropdownMenuLinkItem>
        {!atHub && (
          <DropdownMenuItem
            onClick={() => {
              void navigate({ to: "/switch-user", search: { redirect: here } });
            }}
          >
            Switch User
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          onClick={() => {
            // A history entry of its own, so Back closes Settings.
            void navigate({
              to: ".",
              search: (rest) => ({ ...rest, ...sectionSearch(allSections) }),
            });
          }}
        >
          Settings
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={signOutAccount.isPending || signOutUser.isPending}
          onClick={() => {
            if (atHub) {
              signOutAccount.mutate();
            } else {
              signOutUser.mutate();
            }
          }}
        >
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
      {/* Beside the menu's content, not in it, so it outlives the closed menu. */}
      <SignOutToast
        error={signOutAccount.error ?? signOutUser.error}
        atHub={atHub}
        onDismiss={() => {
          signOutAccount.reset();
          signOutUser.reset();
        }}
      />
    </DropdownMenu>
  );
}
