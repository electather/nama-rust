import { Avatar, AvatarFallback } from "nama-ui/components/avatar";

/** A User's Avatar, their initials in a circle, beside their name, so it says nothing more. */
export function UserAvatar({ name, size = "default" }: { name: string; size?: "default" | "sm" }) {
  return (
    <Avatar aria-hidden size={size}>
      <AvatarFallback>{initials(name)}</AvatarFallback>
    </Avatar>
  );
}

/** Splits a word into the letters a reader sees, so an emoji or an accented letter stays whole. */
const letters = new Intl.Segmenter();

/** The first letters of `name`'s first and last words, such as "AC" for "ada de la Cruz". */
function initials(name: string) {
  const words = name.trim().split(/\s+/u);
  const ends = words.length > 1 ? [words[0], words.at(-1)] : words;
  return ends
    .map((word = "") => [...letters.segment(word)][0]?.segment)
    .join("")
    .toUpperCase();
}
