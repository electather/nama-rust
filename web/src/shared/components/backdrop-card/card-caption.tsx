import type { ReactNode } from "react";

/**
 * The blur's steps, each from the band's bottom: they stack, so the art grows blurrier toward the
 * caption. Not one blur faded by `mask-image`: Chromium stops drawing a masked `backdrop-filter`
 * once the card's hover lift composites it, and the blur vanishes.
 */
const blurSteps = [
  "h-full backdrop-blur-[1px]",
  "h-3/4 backdrop-blur-[2px]",
  "h-1/2 backdrop-blur-xs",
  "h-1/4 backdrop-blur-[6px]",
];

/**
 * A card's `caption` at its bottom start and `menu`, its "…", at the end of its last line, on a
 * band that blurs and darkens the art behind them toward the scrim, as tall as the caption plus a
 * fade above it, so a long caption reads over any art (DESIGN.md, "The Legible Over Art Rule").
 */
export function CardCaption({ caption, menu }: { caption: ReactNode; menu: ReactNode }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0">
      {blurSteps.map((step) => (
        <div key={step} aria-hidden className={`absolute inset-x-0 bottom-0 ${step}`} />
      ))}
      <div aria-hidden className="absolute inset-0 caption-scrim" />
      <div className="relative flex items-end gap-2 px-1 pt-14 pb-1">
        <div aria-hidden className="flex min-w-0 flex-1 flex-col gap-0.5 ps-2.5 pb-3">
          {caption}
        </div>
        {/* Dark over the art, whatever the page's theme, so it keeps its contrast. */}
        <div className="dark pointer-events-auto shrink-0 rounded-full">{menu}</div>
      </div>
    </div>
  );
}
