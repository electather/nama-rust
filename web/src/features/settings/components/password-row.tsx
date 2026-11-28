import { SecretInput } from "@/shared/components/form-field/secret-input";
import { SettingRow } from "@/shared/components/setting-row";

/** A password field on its row, with Show beside it, with what's wrong with what was typed under its hint. */
export function PasswordRow({
  setting,
  label,
  hint,
  name,
  autoComplete,
  error,
}: {
  setting: string;
  label: string;
  hint: string | undefined;
  name: string;
  autoComplete: "current-password" | "new-password";
  error: string | undefined;
}) {
  return (
    <SettingRow wide setting={setting} label={label} hint={hint} error={error} size="field">
      {(control) => (
        <SecretInput
          {...control}
          label={label}
          name={name}
          autoComplete={autoComplete}
          aria-invalid={error !== undefined}
        />
      )}
    </SettingRow>
  );
}
