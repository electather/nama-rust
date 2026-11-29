import { useEffect, useId, useRef } from "react";

import { SaveToast } from "@/features/settings/components/save-toast";
import { UserGroups } from "@/features/settings/components/user-groups";
import { useUserSettings } from "@/features/settings/hooks/use-user-settings";
import type { User } from "@/gen/nama/v1/sign_in_pb";

/**
 * The User `user` in place of the list: their Avatar, their Permissions, cap, Maximum Age and
 * Libraries, saved as they're changed when `you` may, and their Devices. What acts on them is
 * beside Settings' close (`UserMenu`).
 */
export function UserDetail({ user, you }: { user: User; you: User | undefined }) {
  const titleId = useId();
  const title = useRef<HTMLHeadingElement>(null);
  const { values, edit, dismiss, says } = useUserSettings(user, you);
  useEffect(() => {
    // The list this replaced held focus, so it moves to what took its place.
    title.current?.focus();
  }, []);
  return (
    <>
      <section
        aria-labelledby={titleId}
        className="flex flex-col gap-4 p-4 md:px-5 md:pt-2 md:pb-6"
      >
        {/* The crumbs show their name, so here it's only said, and takes the list's focus. */}
        <h3 ref={title} id={titleId} tabIndex={-1} className="sr-only">
          {user.name}
        </h3>
        <UserGroups user={user} you={you} values={values} onChange={edit} />
      </section>
      <SaveToast says={says} onDismiss={dismiss} />
    </>
  );
}
