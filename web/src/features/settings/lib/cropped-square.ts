import type { Area } from "react-easy-crop";

/** The side of the square the Server keeps of an Avatar, so a bigger one would only be shrunk. */
const AVATAR_SIDE = 512;

/**
 * `area` of the picture in `file`, in its own pixels, drawn as a square no wider than the Server
 * keeps. Rejects if the browser can't draw or encode it.
 */
export async function croppedSquare(file: Blob, area: Area) {
  const picture = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  const side = Math.min(AVATAR_SIDE, area.width);
  canvas.width = side;
  canvas.height = side;
  const { x, y, width, height } = area;
  canvas.getContext("2d")?.drawImage(picture, x, y, width, height, 0, 0, side, side);
  picture.close();
  // PNG keeps transparency, which the Server keeps too, and every browser encodes it.
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((square) => {
      if (square) {
        resolve(square);
      } else {
        reject(new Error("The browser couldn’t encode the cropped Avatar"));
      }
    }, "image/png");
  });
}
