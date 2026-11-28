import { create } from "@bufbuild/protobuf";
import { Code } from "@connectrpc/connect";
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, expect, test } from "vite-plus/test";

import { RefusalReason } from "@/gen/nama/v1/refusal_pb";
import { DeviceSchema, Permission } from "@/gen/nama/v1/sign_in_pb";
import { openApp } from "@/test-app";
import { pickFromMenu } from "@/test-menu";
import { refused } from "@/test-refusal";
import { admin, fakeServer, newUser } from "@/test-server";

afterEach(cleanup);

/** Settings' Users section, the address a test opens it at. */
const usersSection = "/code?settings=users";

test("settings opens on Users for a User who manages Users", async () => {
  openApp(usersSection, fakeServer({ signedIn: [Permission.MANAGE_USERS] }).transport);

  await expect(screen.findByRole("list", { name: "Users" })).resolves.toBeDefined();
  expect(screen.getByRole("link", { name: "Users" }).getAttribute("aria-current")).toBe("page");
});

test("users isn't in Settings for a User who doesn't manage Users", async () => {
  openApp(usersSection, fakeServer({ signedIn: newUser }).transport);

  await screen.findByRole("link", { name: "Playback", current: "page" });
  expect(screen.queryByRole("link", { name: "Users" })).toBeNull();
});

test("a User the Server says can't sign in is marked so on the list", async () => {
  const users = [
    { id: 2n, name: "Alex", permissions: newUser },
    { id: 3n, name: "Grace", permissions: newUser },
  ];
  openApp(
    usersSection,
    fakeServer(
      { signedIn: admin },
      { UserService: { listUsers: () => ({ users, cannotSignInUserIds: [3n] }) } },
    ).transport,
  );

  const list = await screen.findByRole("list", { name: "Users" });
  const marked = within(list)
    .getAllByRole("listitem")
    .map((item) => item.textContent.includes("Can’t sign in until given a password"));
  expect(marked).toStrictEqual([false, true]);
});

test("a User opens in place of the list, focused, under Settings' crumbs, whose Users goes back", async () => {
  const router = openApp(
    usersSection,
    fakeServer(
      { signedIn: admin },
      {
        UserService: {
          listUsers: () => ({ users: [{ id: 2n, name: "Alex", permissions: newUser }] }),
        },
      },
    ).transport,
  );
  await screen.findByRole("list", { name: "Users" });
  const crumbs = screen.getByRole("navigation", { name: "Breadcrumbs" });
  expect(crumbs.textContent).toBe("Users");

  fireEvent.click(screen.getByRole("link", { name: "Alex" }));
  const opened = await screen.findByRole("region", { name: "Alex" });
  expect(router.state.location.search).toMatchObject({ settings: "users", user: 2 });
  expect(router.state.location.searchStr).toBe("?settings=users&user=2");
  expect(document.activeElement).toBe(within(opened).getByRole("heading", { name: "Alex" }));
  expect(crumbs.textContent).toBe("UsersAlex");
  expect(within(crumbs).getByRole("listitem", { current: "page" }).textContent).toBe("Alex");
  expect(
    within(crumbs).getByRole("link", { name: "Users" }).getAttribute("aria-current"),
  ).toBeNull();
  expect(within(opened).queryByRole("navigation")).toBeNull();
  expect(screen.getByRole("button", { name: "More for Alex" })).toBeDefined();
  expect(screen.queryByRole("list", { name: "Users" })).toBeNull();

  fireEvent.click(within(crumbs).getByRole("link", { name: "Users" }));
  await expect(screen.findByRole("list", { name: "Users" })).resolves.toBeDefined();
  expect(router.state.location.search.user).toBeUndefined();
  expect(crumbs.textContent).toBe("Users");
});

test("a User deleted meanwhile is said to be gone, and Settings stays", async () => {
  const sam = { id: 1n, name: "Sam", permissions: admin };
  let users = [sam, { id: 2n, name: "Alex", permissions: newUser }];
  const devices = [create(DeviceSchema, { id: 3n, name: "Phone", createdAt: 1_700_000_000n })];
  let listDevices = () => ({ devices });
  openApp(
    usersSection,
    fakeServer(
      { signedIn: admin },
      {
        UserService: {
          listUsers: () => ({ users }),
          listDevices: () => listDevices(),
          // Another Admin deletes Alex while this one has Alex open.
          revokeDevice: () => {
            users = [sam];
            listDevices = () => {
              throw refused(Code.NotFound, "no such User", {
                reason: RefusalReason.USER_NOT_FOUND,
              });
            };
            throw refused(Code.NotFound, "no such User", { reason: RefusalReason.USER_NOT_FOUND });
          },
        },
      },
    ).transport,
  );

  fireEvent.click(await screen.findByRole("link", { name: "Alex" }));
  fireEvent.click(await screen.findByRole("button", { name: "Revoke Phone" }));
  fireEvent.click(
    within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Revoke" }),
  );

  await expect(screen.findByText("Alex isn’t on this Server any more.")).resolves.toBeDefined();
  expect(screen.getByRole("heading", { name: "Settings" })).toBeDefined();
});

test.each([
  {
    field: "name",
    message: "a User's name needs 1 to 64 characters",
    shown: "A User's name needs 1 to 64 characters.",
  },
  {
    field: "password",
    message: "the password needs at least 8 characters",
    shown: "The password needs at least 8 characters.",
  },
])("a refused $field for a new User is said in its dialog", async ({ field, message, shown }) => {
  openApp(
    usersSection,
    fakeServer(
      { signedIn: admin },
      {
        UserService: {
          createUser: () => {
            throw refused(Code.InvalidArgument, message, { field });
          },
        },
      },
    ).transport,
  );

  await pickFromMenu("Add a User", "New User…");
  const dialog = await screen.findByRole("alertdialog", { name: "New User" });
  fireEvent.change(within(dialog).getByLabelText("Username"), { target: { value: "Alex" } });
  fireEvent.change(within(dialog).getByLabelText("Starting password"), {
    target: { value: "short" },
  });
  fireEvent.click(within(dialog).getByRole("button", { name: "Create User" }));

  await expect(within(dialog).findByText(shown)).resolves.toBeDefined();
});
