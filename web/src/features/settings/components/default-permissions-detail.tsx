import { useSetDefaultPermissions } from "@/features/admin-users/data/use-set-default-permissions";
import { DefaultPermissions } from "@/features/settings/components/default-permissions";
import { PaneFrame } from "@/features/settings/components/pane-frame";
import { SaveToast } from "@/features/settings/components/save-toast";
import { useAutoSave } from "@/features/settings/hooks/use-auto-save";
import { refusedWords } from "@/features/settings/lib/refused-words";
import type { User } from "@/gen/nama/v1/sign_in_pb";
import { useDefaultPermissions } from "@/shared/hooks/use-default-permissions";

/**
 * The Permissions and cap for remote playback new Users get, in place of the list of Users, saved
 * as they're changed.
 */
export function DefaultPermissionsDetail({ you }: { you: User | undefined }) {
  const setDefaults = useSetDefaultPermissions();
  const defaults = useDefaultPermissions();
  const { values, refused, edit, dismiss } = useAutoSave(
    { permissions: defaults.permissions, cap: defaults.remotePlaybackLimit },
    async ({ permissions, cap }) => {
      await setDefaults.mutateAsync({ permissions, remotePlaybackLimit: cap });
    },
  );
  const fields = (
    <DefaultPermissions you={you} held={values.permissions} cap={values.cap} onChange={edit} />
  );
  return (
    <>
      <PaneFrame>{fields}</PaneFrame>
      <SaveToast
        says={refusedWords(refused, { permissions: { label: "the default Permissions" } }).form}
        onDismiss={dismiss}
      />
    </>
  );
}
