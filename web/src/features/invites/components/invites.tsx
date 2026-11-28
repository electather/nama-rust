import { InviteRow } from "@/features/invites/components/invite-row";
import { useInvites } from "@/features/invites/data/use-invites";
import { AdminList } from "@/shared/components/admin-list/admin-list";

/**
 * What an Invite is and the pending ones. Making one is beside Settings' close (`AddUserMenu`),
 * while the Server has a Server URL to link to.
 */
export function Invites() {
  const data = useInvites();
  return (
    <>
      <p className="mt-1 text-sm text-pretty text-muted-foreground">
        {data.serverUrlSet
          ? "A link someone opens to create their own User, with the Permissions you pick."
          : "An Invite’s link needs this Server’s Server URL, which is set in Settings."}
      </p>
      {data.invites.length > 0 && (
        <AdminList>
          {data.invites.map((invite) => (
            <InviteRow key={invite.id} invite={invite} />
          ))}
        </AdminList>
      )}
    </>
  );
}
