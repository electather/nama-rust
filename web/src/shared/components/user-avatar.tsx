import { Avatar, AvatarFallback, AvatarImage } from "nama-ui/components/avatar";

import { useServerUrl } from "@/shared/hooks/use-server-url";

/**
 * A User's Avatar, the picture at `url` on the Server, or their initials while it loads, if it
 * fails, or when `url` is `""` for none. It's hidden from assistive technology: their name is
 * always beside it or in its control's label.
 */
export function UserAvatar({
  name,
  url = "",
  size = "default",
}: {
  name: string;
  url?: string;
  size?: "default" | "sm" | "lg";
}) {
  const src = useServerUrl(url);
  return (
    <Avatar aria-hidden size={size}>
      {url !== "" && <AvatarImage src={src} alt="" />}
      <AvatarFallback>{initials(name)}</AvatarFallback>
    </Avatar>
  );
}

/** Splits a word into the letters a reader sees, so an emoji or an accented letter stays whole. */
const graphemes = new Intl.Segmenter();

/** The first letters of `name`'s first and last words, such as "AC" for "ada de la Cruz". */
function initials(name: string) {
  const words = name.trim().split(/\s+/u);
  const ends = words.length > 1 ? [words[0], words.at(-1)] : words;
  return ends
    .map((word = "") => [...graphemes.segment(word)][0]?.segment)
    .join("")
    .toUpperCase();
}
