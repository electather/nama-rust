import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";

import { Permission } from "@/gen/nama/v1/sign_in_pb";
import { openApp } from "@/test-app";
import { loadImagesAtOnce, pictureIn } from "@/test-images";
import { fakeServer, newUser } from "@/test-server";
import { openSettings } from "@/test-settings";

beforeEach(loadImagesAtOnce);

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const AVATAR = "/media/avatars/1/v1";

/** A Server where Sam is signed in with the Avatar `avatarUrl`, which a test may change. */
function samWith(avatarUrl: string) {
  const sam = { avatarUrl };
  const { transport } = fakeServer(
    {},
    {
      SignInService: {
        whoAmI: () => ({
          user: { id: 1n, name: "Sam", permissions: newUser, avatarUrl: sam.avatarUrl },
        }),
      },
    },
  );
  return { sam, transport };
}

/** Has the Server answer every upload or removal with `status`, after `then`. */
function answerEachChange(status: number, then = () => {}) {
  // oxlint-disable-next-line require-await, typescript/require-await -- fetch is async, and this fake answers at once
  return vi.spyOn(globalThis, "fetch").mockImplementation(async () => {
    then();
    return new Response(status === 204 ? null : "refused", { status });
  });
}

test("an uploaded Avatar goes to the User's own path and shows in Settings and the top bar", async () => {
  const { sam, transport } = samWith("");
  const fetched = answerEachChange(204, () => {
    sam.avatarUrl = AVATAR;
  });
  openSettings("signin", transport);
  expect(screen.queryByRole("button", { name: "Remove your Avatar" })).toBeNull();

  const file = new File(["avatar"], "me.png", { type: "image/png" });
  fireEvent.change(await screen.findByLabelText("Upload a new Avatar"), {
    target: { files: [file] },
  });

  await screen.findByRole("button", { name: "Remove your Avatar" });
  expect(fetched).toHaveBeenCalledWith("/users/1/avatar", { method: "PUT", body: file });
  await waitFor(() => {
    expect(pictureIn(screen.getByRole("button", { name: "Sam’s menu", hidden: true }))).toBe(
      AVATAR,
    );
  });
});

test("removing an Avatar asks the Server to and brings back the User's initials", async () => {
  const { sam, transport } = samWith(AVATAR);
  const fetched = answerEachChange(204, () => {
    sam.avatarUrl = "";
  });
  openSettings("signin", transport);

  fireEvent.click(await screen.findByRole("button", { name: "Remove your Avatar" }));

  await waitFor(() => {
    expect(screen.queryByRole("button", { name: "Remove your Avatar" })).toBeNull();
  });
  expect(fetched).toHaveBeenCalledWith("/users/1/avatar", { method: "DELETE" });
  expect(
    pictureIn(screen.getByRole("button", { name: "Sam’s menu", hidden: true })),
  ).toBeUndefined();
});

test.each([
  [415, "That isn’t a JPEG, PNG or WebP image."],
  [413, "That file is over 20 MB. Pick a smaller one."],
  [422, "That image is over 12 megapixels. Pick a smaller one."],
])("an Avatar the Server refuses with %i says why", async (status, reason) => {
  const { transport } = samWith("");
  answerEachChange(status);
  openSettings("signin", transport);

  const file = new File(["<svg/>"], "me.svg", { type: "image/svg+xml" });
  fireEvent.change(await screen.findByLabelText("Upload a new Avatar"), {
    target: { files: [file] },
  });

  await expect(screen.findByText(reason)).resolves.toHaveProperty("role", "alert");
});

/** A Server listing Alex with the Avatar `avatarUrl`, which a test may change, and Grace with none. */
function alexWith(avatarUrl: string) {
  const alex = { avatarUrl };
  const { transport } = fakeServer(
    { signedIn: [Permission.MANAGE_USERS] },
    {
      UserService: {
        listUsers: () => ({
          users: [
            { id: 2n, name: "Alex", permissions: newUser, avatarUrl: alex.avatarUrl },
            { id: 3n, name: "Grace", permissions: newUser },
          ],
        }),
      },
    },
  );
  return { alex, transport };
}

test("the User list shows each User's Avatar, or their initials without one", async () => {
  openApp("/code?settings=users", alexWith(AVATAR).transport);

  const list = await screen.findByRole("list", { name: "Users" });
  const users = within(list).getAllByRole("listitem");

  await waitFor(() => {
    expect(users.map((user) => pictureIn(user))).toStrictEqual([AVATAR, undefined]);
  });
  expect(users[1]?.textContent).toMatch(/^GGrace/u);
});

test("a User who manages Users uploads another User's Avatar on their page, to that User's path", async () => {
  const { alex, transport } = alexWith("");
  const fetched = answerEachChange(204, () => {
    alex.avatarUrl = AVATAR;
  });
  openApp("/code?settings=users&user=2", transport);

  const file = new File(["avatar"], "alex.png", { type: "image/png" });
  fireEvent.change(await screen.findByLabelText("Upload a new Avatar"), {
    target: { files: [file] },
  });

  await screen.findByRole("button", { name: "Remove Alex’s Avatar" });
  expect(fetched).toHaveBeenCalledWith("/users/2/avatar", { method: "PUT", body: file });
});

test("a User who manages Users removes another User's Avatar on their page", async () => {
  const { alex, transport } = alexWith(AVATAR);
  const fetched = answerEachChange(204, () => {
    alex.avatarUrl = "";
  });
  openApp("/code?settings=users&user=2", transport);

  fireEvent.click(await screen.findByRole("button", { name: "Remove Alex’s Avatar" }));

  await waitFor(() => {
    expect(screen.queryByRole("button", { name: "Remove Alex’s Avatar" })).toBeNull();
  });
  expect(fetched).toHaveBeenCalledWith("/users/2/avatar", { method: "DELETE" });
});
