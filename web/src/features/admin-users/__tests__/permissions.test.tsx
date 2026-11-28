import { Code } from "@connectrpc/connect";
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test } from "vite-plus/test";

import { PlaybackLimit } from "@/gen/nama/v1/playback_pb";
import { RefusalReason } from "@/gen/nama/v1/refusal_pb";
import { Permission } from "@/gen/nama/v1/sign_in_pb";
import { openApp } from "@/test-app";
import { refused } from "@/test-refusal";
import { admin, fakeServer, newUser } from "@/test-server";
import { offered, pick, switchState } from "@/test-settings";

afterEach(cleanup);
/** Settings' Users section and its Default Permissions page, the addresses a test opens. */
/** Settings' Users section, the address a test opens it at. */
const usersSection = "/code?settings=users";
const defaultsPage = "/code?settings=users&user=defaults";

/** Opens `name`'s details from the list of Users, once they're in its place. */
async function openUser(name: string) {
  fireEvent.click(await screen.findByRole("link", { name }));
  await screen.findByRole("region", { name });
}

/** A User the fake Server keeps, whose Permissions a test changes. */
interface Holder {
  id: bigint;
  name: string;
  permissions: Permission[];
}

test("a User's Permissions are saved as they're changed, and are there after reloading", async () => {
  let alex: Holder = { id: 2n, name: "Alex", permissions: [...newUser] };
  const { transport } = fakeServer(
    { signedIn: admin },
    {
      UserService: {
        listUsers: () => ({ users: [alex] }),
        setPermissions: ({ permissions }) => {
          alex = { ...alex, permissions };
          return {};
        },
      },
    },
  );
  openApp(usersSection, transport);

  await openUser("Alex");
  fireEvent.click(await screen.findByRole("switch", { name: "Manage Libraries" }));
  fireEvent.click(screen.getByRole("switch", { name: "View Requests" }));
  await waitFor(() => {
    expect(alex.permissions).toStrictEqual([Permission.REQUEST, Permission.MANAGE_LIBRARIES]);
  });
  cleanup();
  openApp(usersSection, transport);
  await openUser("Alex");

  const manageLibraries = await screen.findByRole("switch", { name: "Manage Libraries" });
  expect(switchState(manageLibraries).on).toBe(true);
  expect(switchState(screen.getByRole("switch", { name: "View Requests" })).on).toBe(false);
  expect(screen.queryByRole("button", { name: /Save/u })).toBeNull();
});

test("an Admin may give a User Download, which they lacked", async () => {
  let alex: Holder = { id: 2n, name: "Alex", permissions: [...newUser] };
  openApp(
    usersSection,
    fakeServer(
      { signedIn: admin },
      {
        UserService: {
          listUsers: () => ({ users: [alex] }),
          setPermissions: ({ permissions }) => {
            alex = { ...alex, permissions };
            return {};
          },
        },
      },
    ).transport,
  );

  await openUser("Alex");
  const download = await screen.findByRole("switch", { name: "Download" });
  expect(switchState(download).on).toBe(false);
  fireEvent.click(download);

  await waitFor(() => {
    expect(alex.permissions).toStrictEqual([...newUser, Permission.DOWNLOAD]);
  });
});

test("a User's cap for remote playback starts at No cap and is saved with their Permissions as it's picked", async () => {
  const saves: unknown[] = [];
  openApp(
    usersSection,
    fakeServer(
      { signedIn: admin },
      {
        UserService: {
          listUsers: () => ({
            users: [
              {
                id: 2n,
                name: "Alex",
                permissions: newUser,
                remotePlaybackLimit: PlaybackLimit.PLAYBACK_LIMIT_ORIGINAL,
              },
            ],
          }),
          setPermissions: ({ permissions, remotePlaybackLimit }) => {
            saves.push({ permissions, remotePlaybackLimit });
            return {};
          },
        },
      },
    ).transport,
  );
  const cap = "Most for remote playback";

  await openUser("Alex");
  const select = await screen.findByRole("combobox", { name: cap });
  const caps = await offered(cap);
  expect(select.textContent).toBe("No cap");
  pick(cap, "720p");

  await expect
    .poll(() => saves)
    .toStrictEqual([
      { permissions: newUser, remotePlaybackLimit: PlaybackLimit.PLAYBACK_LIMIT_720P },
    ]);
  expect(caps).toStrictEqual(["No cap", "1080p", "720p", "480p"]);
});

test("a parent Permission turned on shows its children as covered", async () => {
  openApp(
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

  await openUser("Alex");
  const movies = await screen.findByRole("switch", { name: "Request Movies" });
  expect(switchState(movies)).toStrictEqual({ on: true, fixed: true });

  fireEvent.click(screen.getByRole("switch", { name: "Request" }));
  expect(switchState(movies)).toStrictEqual({ on: false, fixed: false });
});

test.each([
  [
    "removing the last Admin",
    refused(Code.FailedPrecondition, "refused", { reason: RefusalReason.LAST_ADMIN }),
    "Sam is the only Admin who can sign in with a password. Make another User with a password an Admin first.",
  ],
  [
    "a change only an Admin may make",
    refused(Code.PermissionDenied, "refused", {
      reason: RefusalReason.PERMISSION_REQUIRED,
      params: { permission: "PERMISSION_ADMIN" },
    }),
    "This needs the Admin Permission.",
  ],
])(
  "a change to Permissions the Server refuses for %s is undone, and says why",
  async (_, refusal, shown) => {
    openApp(
      usersSection,
      fakeServer(
        { signedIn: admin },
        {
          UserService: {
            listUsers: () => ({ users: [{ id: 1n, name: "Sam", permissions: admin }] }),
            setPermissions: () => {
              throw refusal;
            },
          },
        },
      ).transport,
    );

    await openUser("Sam");
    const adminSwitch = await screen.findByRole("switch", { name: "Admin" });
    fireEvent.click(adminSwitch);

    await expect(screen.findByText(shown)).resolves.toBeDefined();
    expect(switchState(adminSwitch).on).toBe(true);
  },
);

test("removing your own Admin Permission takes Users out of Settings", async () => {
  const users = [
    { id: 1n, name: "Sam", permissions: admin },
    { id: 2n, name: "Alex", permissions: admin },
  ];
  let listUsers = () => ({ users });
  const { server, transport } = fakeServer(
    { signedIn: admin },
    {
      UserService: {
        listUsers: () => listUsers(),
        // Sam demotes themselves, so the Server refuses them the Users from then on.
        setPermissions: ({ permissions }) => {
          server.signedIn = permissions;
          listUsers = () => {
            throw refused(Code.PermissionDenied, "this needs the MANAGE_USERS Permission", {
              reason: RefusalReason.PERMISSION_REQUIRED,
              params: { permission: "PERMISSION_MANAGE_USERS" },
            });
          };
          return {};
        },
      },
    },
  );
  openApp(usersSection, transport);

  await openUser("Sam");
  fireEvent.click(await screen.findByRole("switch", { name: "Admin" }));

  await expect(
    screen.findByRole("link", { name: "Playback", current: "page" }),
  ).resolves.toBeDefined();
  expect(screen.queryByRole("link", { name: "Users" })).toBeNull();
  expect(screen.queryByRole("link", { name: "Admin" })).toBeNull();
});

test("removing your own Admin Permission but keeping Manage Users leaves only Users in Settings' Admin group", async () => {
  let sam: Holder = { id: 1n, name: "Sam", permissions: [...admin] };
  const { server, transport } = fakeServer(
    { signedIn: admin },
    {
      UserService: {
        listUsers: () => ({ users: [sam] }),
        setPermissions: ({ permissions }) => {
          server.signedIn = permissions;
          sam = { ...sam, permissions };
          return {};
        },
      },
    },
  );
  openApp(usersSection, transport);

  await openUser("Sam");
  fireEvent.click(await screen.findByRole("switch", { name: "Admin" }));
  fireEvent.click(screen.getByRole("switch", { name: "Manage Users" }));

  await waitFor(() => {
    expect(screen.queryByRole("link", { name: "Server" })).toBeNull();
  });
  expect(screen.getByRole("region", { name: "Sam" })).toBeDefined();
});

// Sam is you, and Pat is an Admin.
test.each([
  { name: "Sam", changeable: false },
  { name: "Alex", changeable: true },
  { name: "Pat", changeable: false },
])(
  "without the Admin Permission, whether $name's Permissions, Maximum Age and Libraries can be changed is $changeable, never to Admin",
  async ({ name, changeable }) => {
    openApp(
      usersSection,
      fakeServer(
        { signedIn: [Permission.MANAGE_USERS] },
        {
          UserService: {
            listUsers: () => ({
              users: [
                { id: 1n, name: "Sam", permissions: [Permission.MANAGE_USERS] },
                { id: 2n, name: "Alex", permissions: newUser },
                { id: 3n, name: "Pat", permissions: admin },
              ],
            }),
          },
        },
      ).transport,
    );

    await openUser(name);

    await screen.findByRole("button", { name: `More for ${name}` });
    expect(screen.queryByRole("switch", { name: "Request" }) !== null).toBe(changeable);
    expect(screen.queryByRole("combobox", { name: "Maximum Age" }) !== null).toBe(changeable);
    expect(screen.queryByRole("combobox", { name: "Libraries" }) !== null).toBe(changeable);
    expect(screen.queryByRole("switch", { name: "Admin" })).toBeNull();
  },
);

test("default Permissions are saved as they're changed, and are there after reloading", async () => {
  let defaults: Permission[] = [...newUser];
  const { transport } = fakeServer(
    { signedIn: admin },
    {
      UserService: {
        getDefaultPermissions: () => ({ permissions: defaults }),
        setDefaultPermissions: ({ permissions }) => {
          defaults = permissions;
          return {};
        },
      },
    },
  );
  openApp(defaultsPage, transport);

  fireEvent.click(await screen.findByRole("switch", { name: "Request" }));
  fireEvent.click(screen.getByRole("switch", { name: "Request Movies" }));
  await waitFor(() => {
    expect(defaults).toStrictEqual([Permission.VIEW_REQUESTS, Permission.REQUEST_MOVIE]);
  });
  cleanup();
  openApp(defaultsPage, transport);

  const requestMovies = await screen.findByRole("switch", { name: "Request Movies" });
  expect(switchState(requestMovies).on).toBe(true);
  expect(switchState(screen.getByRole("switch", { name: "Request" })).on).toBe(false);
  expect(screen.queryByRole("button", { name: /Save/u })).toBeNull();
});

test("the default cap for remote playback is saved with the default Permissions as it's picked", async () => {
  const saves: unknown[] = [];
  openApp(
    defaultsPage,
    fakeServer(
      { signedIn: admin },
      {
        UserService: {
          setDefaultPermissions: ({ permissions, remotePlaybackLimit }) => {
            saves.push({ permissions, remotePlaybackLimit });
            return {};
          },
        },
      },
    ).transport,
  );
  const cap = "Most for remote playback";

  const select = await screen.findByRole("combobox", { name: cap });
  expect(select.textContent).toBe("No cap");
  pick(cap, "480p");

  await expect
    .poll(() => saves)
    .toStrictEqual([
      { permissions: newUser, remotePlaybackLimit: PlaybackLimit.PLAYBACK_LIMIT_480P },
    ]);
});

test("a refused change to the default Permissions is undone, and says why", async () => {
  openApp(
    defaultsPage,
    fakeServer(
      { signedIn: admin },
      {
        UserService: {
          setDefaultPermissions: () => {
            throw refused(Code.PermissionDenied, "refused", {
              reason: RefusalReason.PERMISSION_REQUIRED,
              params: { permission: "PERMISSION_ADMIN" },
            });
          },
        },
      },
    ).transport,
  );

  const request = await screen.findByRole("switch", { name: "Request" });
  fireEvent.click(request);

  await expect(screen.findByText("This needs the Admin Permission.")).resolves.toBeDefined();
  expect(switchState(request).on).toBe(true);
});

test("without the Admin Permission, default Permissions holding Admin are named, not changed", async () => {
  openApp(
    defaultsPage,
    fakeServer(
      { signedIn: [Permission.MANAGE_USERS] },
      {
        UserService: {
          getDefaultPermissions: () => ({ permissions: [Permission.ADMIN, Permission.REQUEST] }),
        },
      },
    ).transport,
  );

  await expect(screen.findByText("Admin · Request")).resolves.toBeDefined();
  expect(screen.queryByRole("switch", { name: "Admin" })).toBeNull();
  expect(screen.queryByRole("switch", { name: "Request" })).toBeNull();
});
