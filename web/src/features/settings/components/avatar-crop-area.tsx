import { type ComponentProps, Suspense, lazy } from "react";
import type Cropper from "react-easy-crop";

import { ErrorBoundary } from "@/shared/components/error-boundary";

// Only the crop dialog uses it, so the first page never downloads it.
const LazyCropper = lazy(async () => {
  const module = await import("react-easy-crop");
  return { default: module.default };
});

/**
 * The picture at `url` under a round crop the User drags and zooms, once the crop library has
 * loaded, filling the nearest positioned box. `onUndrawable` hears that the browser can't draw the
 * picture.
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
    // A crop library that fails to load leaves its box empty, and Cancel still closes the dialog.
    <ErrorBoundary failed={null}>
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
    </ErrorBoundary>
  );
}
