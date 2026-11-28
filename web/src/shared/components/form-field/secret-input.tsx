import { Eye, EyeOff } from "lucide-react";
import { Input } from "nama-ui/components/input";
import { type ComponentProps, useState } from "react";

import { IconAction } from "@/shared/components/icon-action";

/**
 * A password, PIN or other secret's input, hidden as it's typed, with Show beside it so the User
 * can check what they typed. Every secret field in the app is this one, wherever it's laid out.
 */
export function SecretInput({
  label,
  ...input
}: Omit<ComponentProps<typeof Input>, "type"> & {
  /** The field's name, which Show and Hide say they act on. */
  label: string;
}) {
  const [shown, setShown] = useState(false);
  return (
    <div className="flex w-full items-center gap-2">
      <Input {...input} type={shown ? "text" : "password"} />
      <IconAction
        label={shown ? "Hide" : "Show"}
        Icon={shown ? EyeOff : Eye}
        aria-label={`${shown ? "Hide" : "Show"} ${label}`}
        aria-pressed={shown}
        onClick={() => {
          setShown(!shown);
        }}
      />
    </div>
  );
}
