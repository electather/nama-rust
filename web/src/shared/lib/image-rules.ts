/** What a kind of image may be. */
export interface ImageRules {
  /** The file types the picker offers. */
  accept: string;
  /** Why the Server refused an upload or removal, by its HTTP status. */
  refusals: Partial<Record<number, string>>;
}

/** The file types the Server takes for any uploaded image. */
export const uploadTypes = "image/jpeg,image/png,image/webp";

/** Why the Server refuses any uploaded image, by its HTTP status. */
export const uploadRefusals = {
  413: "That file is over 20 MB. Pick a smaller one.",
  415: "That isn’t a JPEG, PNG or WebP image.",
  422: "That image is over 12 megapixels. Pick a smaller one.",
};
