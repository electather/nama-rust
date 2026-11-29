import { vi } from "vite-plus/test";

/**
 * An image that loads as soon as it's given a source, which happy-dom's never does, so a component
 * that waits for its image to load, such as an Avatar, shows it.
 */
class LoadedImage {
  public onload: (() => void) | null = null;
  public onerror: (() => void) | null = null;
  public complete = false;
  public naturalWidth = 0;

  private source = "";

  public get src() {
    return this.source;
  }

  public set src(url: string) {
    this.source = url;
    setTimeout(() => this.onload?.(), 0);
  }
}

/** Has every image the app loads from here on load at once, until `vi.unstubAllGlobals`. */
export function loadImagesAtOnce() {
  vi.stubGlobal("Image", LoadedImage);
}

/** The source of the picture inside `element`, or `undefined` if it shows none. */
export function pictureIn(element: Element) {
  return element.querySelector("img")?.getAttribute("src") ?? undefined;
}
