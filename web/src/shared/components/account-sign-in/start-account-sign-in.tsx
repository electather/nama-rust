import { Button } from "nama-ui/components/button";

import { FormNotices } from "@/shared/components/sign-in-layout/form-notices";
import { useStartAccountSignIn } from "@/shared/hooks/use-start-account-sign-in";
import { accountSignInErrors } from "@/shared/lib/account-sign-in";

// The button's look and words: the form's own, or the quiet way past a password beside its buttons.
const LOOKS = {
  own: { variant: "outline", size: "lg", idle: "Sign in with your Account" },
  instead: { variant: "link", size: "link", idle: "Use your Account instead" },
} as const;

/**
 * The button that goes to the Hub to sign in with an Account, which sends this browser back to
 * `returnUrl`, and why it couldn't. In the `instead` look it's the quiet way past a password,
 * beside a form's own buttons.
 */
export function StartAccountSignIn({
  returnUrl,
  look = "own",
}: {
  returnUrl: string;
  look?: keyof typeof LOOKS;
}) {
  const start = useStartAccountSignIn();
  // Once started, the browser is on its way to the Hub.
  const going = start.isPending || start.isSuccess;
  const { variant, size, idle } = LOOKS[look];
  return (
    <>
      <Button
        variant={variant}
        size={size}
        disabled={going}
        onClick={() => {
          start.mutate({ returnUrl });
        }}
      >
        {going ? "Going to the Hub…" : idle}
      </Button>
      {start.error && <FormNotices errors={accountSignInErrors(start.error)} />}
    </>
  );
}
