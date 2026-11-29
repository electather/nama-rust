import { type ComponentProps, Suspense, lazy } from "react";
import type Cropper from "react-easy-crop";

// Only the crop dialog uses it, so the first page never downloads it.
const LazyCropper = lazy(async () => {
  const module = await import("react-easy-crop");
  return { default: module.default };
});

/**
 * The picture at `url` under a round crop the User drags and zooms, once the crop library has
 * loaded. `onUndrawable` hears that the browser can't draw the picture.
 */
export function AvatarCropArea({
  url,
  onUndrawable,
  ...cropping
}: Pick<
  ComponentProps<typeof Cropper>,
  "crop" | "zoom" | "maxZoom" | "onCropChange" | "onZoomChange" | "onCropComplete"
> & { url: string; onUndrawable: () => void }) {
  return (
    <div className="relative aspect-square w-full overflow-hidden rounded-md bg-muted">
      <Suspense fallback={null}>
        <LazyCropper
          image={url}
          aspect={1}
          cropShape="round"
          showGrid={false}
          mediaProps={{ alt: "Your new Avatar", onError: onUndrawable }}
          {...cropping}
        />
      </Suspense>
    </div>
  );
}
