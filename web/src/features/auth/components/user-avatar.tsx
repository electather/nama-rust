import { Avatar, AvatarFallback } from "nama-ui/components/avatar";

/**
 * The circle where a User's Avatar goes, holding their initials. It's hidden from assistive
 * technology: their name is always beside it or in its control's label.
 */
export function UserAvatar({ name, size = "default" }: { name: string; size?: "default" | "sm" }) {
  return (
    <Avatar aria-hidden size={size}>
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
