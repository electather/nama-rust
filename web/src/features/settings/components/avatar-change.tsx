import { cn } from "cn";
import { Button, ghostHang } from "nama-ui/components/button";
import { Modal } from "nama-ui/components/modal";
import { useId, useRef, useState } from "react";

import { AvatarCrop } from "@/features/settings/components/avatar-crop";
import type { User } from "@/gen/nama/v1/sign_in_pb";
import { UploadButton } from "@/shared/components/change-image/upload-button";
import { useChangeImage } from "@/shared/hooks/use-change-image";
import { type ImageRules, uploadRefusals, uploadTypes } from "@/shared/lib/image-rules";

const avatars: ImageRules = {
  accept: uploadTypes,
  refusals: uploadRefusals,
};

/** A file the User picked, and the URL the crop dialog shows it from till it closes. */
interface Picked {
  file: File;
  url: string;
}

/**
 * Upload, which crops the picked file in a dialog, and, once `user` has an Avatar, Remove, and why
 * the Server refused either. `isYou` says whose Remove names.
 */
export function AvatarChange({ user, isYou }: { user: User; isYou: boolean }) {
  const { upload, change, pending, error } = useChangeImage(
    `/users/${String(user.id)}/avatar`,
    avatars,
  );
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [picked, setPicked] = useState<Picked>();

  function forgetPicked() {
    if (picked) {
      URL.revokeObjectURL(picked.url);
    }
    setPicked(undefined);
  }

  return (
    <div className="min-w-0 flex-1">
      <div className={cn(ghostHang, "flex flex-wrap")}>
        <UploadButton
          name="new Avatar"
          accept={avatars.accept}
          pending={pending}
          onPicked={(file) => {
            setPicked({ file, url: URL.createObjectURL(file) });
            dialog.current?.showModal();
          }}
        />
        {user.avatarUrl !== "" && (
          <Button
            variant="ghost"
            aria-label={isYou ? "Remove your Avatar" : `Remove ${user.name}’s Avatar`}
            disabled={pending}
            onClick={() => {
              void change({ method: "DELETE" });
            }}
          >
            Remove
          </Button>
        )}
      </div>
      <Modal ref={dialog} id={id} onClose={forgetPicked}>
        {picked && (
          <AvatarCrop
            key={picked.url}
            id={id}
            {...picked}
            onUpload={(picture) => {
              // The crop encodes after Upload, and a User who cancels meanwhile uploads nothing.
              if (dialog.current?.open === true) {
                dialog.current.close();
                upload(picture);
              }
            }}
            close={() => dialog.current?.close()}
          />
        )}
      </Modal>
      {error !== undefined && (
        <p role="alert" className="text-sm text-pretty text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
