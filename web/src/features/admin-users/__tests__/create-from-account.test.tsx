import { Code, ConnectError } from "@connectrpc/connect";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, test } from "vite-plus/test";

import { openApp } from "@/test-app";
import { openMenu, pickFromMenu } from "@/test-menu";
import { confirmItsYou, recentAuthenticationRequired } from "@/test-refusal";
import { admin, fakeServer } from "@/test-server";
import type { Answers } from "@/test-server-api";

afterEach(cleanup);

/** Settings' Users section on a Server Linked when `linked`, creating Users from Accounts with `create`. */
function openUsers(
  linked: boolean,
  create: NonNullable<Answers["UserService"]>["createUserFromAccount"] = () => ({ id: 2n }),
) {
  openApp(
    "/code?settings=users",
    fakeServer(
      { signedIn: admin, info: { accountSignIn: linked } },
      { UserService: { createUserFromAccount: create } },
    ).transport,
  );
}

/** Asks to create Grace from grace@example.com's Account, returning the dialog that asks. */
async function createFromAccount() {
  await pickFromMenu("Add a User", "New User from an Account…");
  const dialog = await screen.findByRole("alertdialog", { name: "New User from an Account" });
  fireEvent.change(within(dialog).getByLabelText("Username"), { target: { value: "Grace" } });
  fireEvent.change(within(dialog).getByLabelText("Their Account’s email"), {
    target: { value: "grace@example.com" },
  });
  fireEvent.click(within(dialog).getByRole("button", { name: "Create User" }));
  return dialog;
}

/** Waits for the dialog to close, which it does once the User is created. */
async function expectCreated() {
  await waitFor(() => {
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });
}

test("a Server that isn't Linked offers no User from an Account", async () => {
  openUsers(false);

  await openMenu("Add a User");
  await screen.findByRole("menuitem", { name: "New User…" });
  expect(screen.queryByRole("menuitem", { name: "New User from an Account…" })).toBeNull();
});

test("a User created from an Account is asked of the Server, and its dialog closes", async () => {
  const asked: { name: string; email: string }[] = [];
  openUsers(true, ({ name, email }) => {
    asked.push({ name, email });
    return { id: 2n };
  });

  await createFromAccount();

  await expectCreated();
  expect(asked).toStrictEqual([{ name: "Grace", email: "grace@example.com" }]);
});

test("while the Hub is down, no User is created and the Server says so", async () => {
  openUsers(true, () => {
    throw new ConnectError(
      "the Server couldn't ask the Hub, so no User was created; try again later",
      Code.Unavailable,
    );
  });

  const dialog = await createFromAccount();

  await expect(
    within(dialog).findByText(
      "The Server couldn't ask the Hub, so no User was created; try again later.",
    ),
  ).resolves.toBeDefined();
});

/**
 * Creates a User from an Account once the Device has Recent Authentication, refusing the first
 * time, recording the names it created in `created`.
 */
function oncePastRecentAuthentication(created: string[]) {
  let asked = false;
  return ({ name }: { name: string }) => {
    if (!asked) {
      asked = true;
      throw recentAuthenticationRequired();
    }
    created.push(name);
    return { id: 2n };
  };
}

test("creating a User from an Account asks the Admin to confirm it's them first", async () => {
  const created: string[] = [];
  openUsers(true, oncePastRecentAuthentication(created));

  await createFromAccount();
  await confirmItsYou();

  await expectCreated();
  expect(created).toStrictEqual(["Grace"]);
});
