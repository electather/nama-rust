import type { ComponentProps } from "react";

import { FormField } from "@/shared/components/form-field/form-field";

/** A password field named `password`, with Show beside it (`SecretInput`). */
export function PasswordField(field: Omit<ComponentProps<typeof FormField>, "name" | "type">) {
  return <FormField {...field} name="password" type="password" />;
}
