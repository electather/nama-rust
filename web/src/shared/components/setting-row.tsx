import { cn } from "cn";
import { type ReactNode, useId } from "react";

import type { ControlSize } from "@/shared/lib/control-size";

/** What a row hands its control, so the label and hint name and describe it. */
export interface RowControl {
  id: string;
  "aria-labelledby": string;
  "aria-describedby": string;
}

// A hairline between rows only: none over the first one, under a heading. The last row gives back
// its bottom padding, as the item lists' `-mb-1.5` does, so the next group sits 16px below its box.
const ROW = "flex items-center gap-x-5 gap-y-2.5 py-3.5 not-first:border-t last:-mb-3.5";

// Each `ControlSize`'s width. A choice is as wide as what's chosen, up to half the row, so a long
// one, such as a GPU's name, cuts off rather than squeezing the label and hint into a column.
const SIZES: Record<ControlSize, string> = {
  field: "w-40 md:w-52",
  number: "w-36 md:w-32",
  choice: "min-w-32 max-w-1/2",
  own: "",
};

/**
 * One setting, in Settings or in a Plugin's own settings: its `label` and `hint`, and at the end
 * the control `children` renders, as wide as its `size` says, at the row's end. A `wide` control,
 * such as a row of choices, drops under its label on a phone, and a sized one then fills the row.
 * An `inset` row belongs to the one above it, so it and its hairline start further in.
 */
export function SettingRow({
  setting,
  label,
  hint,
  error,
  wide = false,
  size = "own",
  inset = false,
  children,
}: {
  /** The key `?setting=` finds the row by, from its Section's label map. */
  setting?: string | undefined;
  label: string;
  hint?: ReactNode;
  /** What's wrong with the setting as it is, in red under its hint. */
  error?: string | undefined;
  wide?: boolean;
  size?: ControlSize;
  inset?: boolean;
  children: (control: RowControl) => ReactNode;
}) {
  const id = useId();
  return (
    <div
      data-setting={setting}
      className={cn(ROW, wide && "max-md:flex-col max-md:items-stretch", inset && "ms-6")}
    >
      <div className="min-w-0 flex-1">
        <label id={`${id}-label`} htmlFor={id} className="block text-sm">
          {label}
        </label>
        <span id={`${id}-hint`} className="block text-xs text-pretty text-muted-foreground">
          {hint}
        </span>
        <span
          id={`${id}-error`}
          role="alert"
          className="block text-xs text-pretty text-destructive empty:hidden"
        >
          {error}
        </span>
      </div>
      <div
        className={cn(
          "flex shrink-0 justify-end max-md:justify-start",
          SIZES[size],
          wide && size !== "own" && "max-md:w-full max-md:max-w-none",
        )}
      >
        {children({
          id,
          "aria-labelledby": `${id}-label`,
          "aria-describedby": `${id}-hint ${id}-error`,
        })}
      </div>
    </div>
  );
}
