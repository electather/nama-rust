import type { Area } from "react-easy-crop";

/** The side of the square the Server keeps of an Avatar, so a bigger one would only be shrunk. */
const AVATAR_SIDE = 512;

/**
 * `area` of `picture`, in its own pixels, drawn as a square no wider than the Server
 * keeps. Rejects if the browser can't draw or encode it.
 */
export async function croppedSquare(picture: Blob, area: Area) {
  const canvas = document.createElement("canvas");
  const side = Math.min(AVATAR_SIDE, area.width);
  canvas.width = side;
  canvas.height = side;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("The browser has no 2D canvas to crop the Avatar on");
  }
  const bitmap = await createImageBitmap(picture);
  const { x, y, width, height } = area;
  context.drawImage(bitmap, x, y, width, height, 0, 0, side, side);
  bitmap.close();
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
