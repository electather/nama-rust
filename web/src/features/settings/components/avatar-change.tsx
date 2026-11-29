import { cn } from "cn";
import { Button, ghostHang } from "nama-ui/components/button";

import type { User } from "@/gen/nama/v1/sign_in_pb";
import { UploadButton } from "@/shared/components/change-image/upload-button";
import { useChangeImage } from "@/shared/hooks/use-change-image";
import { type ImageRules, uploadRefusals } from "@/shared/lib/image-rules";

const avatars: ImageRules = {
  accept: "image/jpeg,image/png,image/webp",
  refusals: uploadRefusals,
};

/** Upload and, once `user` has an Avatar, Remove, and why the Server refused either. */
export function AvatarChange({ user }: { user: User }) {
  const { upload, change, pending, error } = useChangeImage(
    `/users/${String(user.id)}/avatar`,
    avatars,
  );
  return (
    <div className="min-w-0 flex-1">
      <div className={cn(ghostHang, "flex flex-wrap")}>
        <UploadButton
          name="new Avatar"
          accept={avatars.accept}
          pending={pending}
          onPicked={upload}
        />
        {user.avatarUrl !== "" && (
          <Button
            variant="ghost"
            aria-label="Remove your Avatar"
            disabled={pending}
            onClick={() => {
              void change({ method: "DELETE" });
            }}
          >
            Remove
          </Button>
        )}
      </div>
      {error !== undefined && (
        <p role="alert" className="text-sm text-pretty text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
