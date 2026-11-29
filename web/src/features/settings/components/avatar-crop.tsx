import { Button } from "nama-ui/components/button";
import { ModalClose, ModalFooter, ModalHeader } from "nama-ui/components/modal";
import { Slider } from "nama-ui/components/slider";
import { useState } from "react";
import type { Area, Point } from "react-easy-crop";

import { AvatarCropArea } from "@/features/settings/components/avatar-crop-area";
import { croppedSquare } from "@/features/settings/lib/cropped-square";

const MAX_ZOOM = 3;

/**
 * The inside of the crop dialog, named for its `Modal`'s `id`, where the User drags and zooms a
 * square of `file`, shown from `url`, and hands it to `onUpload`. A file the browser can't draw
 * goes to `onUpload` as it is, so the Server says why it refuses it.
 */
export function AvatarCrop({
  id,
  file,
  url,
  onUpload,
  close,
}: {
  id: string;
  file: File;
  url: string;
  onUpload: (picture: Blob) => void;
  close: () => void;
}) {
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState<Area>();
  const [encoding, setEncoding] = useState(false);

  async function upload(cropped: Area) {
    setEncoding(true);
    try {
      onUpload(await croppedSquare(file, cropped));
    } catch {
      onUpload(file);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <ModalHeader
        id={id}
        title="Crop your Avatar"
        description="Drag and zoom the picture to frame what others see."
      />
      <div className="relative aspect-square w-full overflow-hidden rounded-md bg-muted">
        <AvatarCropArea
          url={url}
          crop={crop}
          zoom={zoom}
          maxZoom={MAX_ZOOM}
          onCropChange={setCrop}
          onZoomChange={setZoom}
          onCropComplete={(_, pixels) => {
            setArea(pixels);
          }}
          onUndrawable={() => {
            onUpload(file);
          }}
        />
      </div>
      <Slider
        label="Zoom"
        value={zoom}
        min={1}
        max={MAX_ZOOM}
        step={0.01}
        onValueChange={setZoom}
      />
      <ModalFooter>
        <Button variant="outline" onClick={close}>
          Cancel
        </Button>
        <Button
          disabled={area === undefined || encoding}
          onClick={() => {
            if (area) {
              void upload(area);
            }
          }}
        >
          Upload
        </Button>
      </ModalFooter>
      <ModalClose onClose={close} />
    </div>
  );
}
