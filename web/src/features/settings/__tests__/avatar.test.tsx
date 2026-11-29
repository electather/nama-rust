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

/** Picks `file` to upload as Sam's new Avatar, which opens the crop dialog. */
async function pickAvatar(file = new File(["avatar"], "me.png", { type: "image/png" })) {
  fireEvent.change(await screen.findByLabelText("Upload a new Avatar"), {
    target: { files: [file] },
  });
  return screen.findByRole("alertdialog", { name: "Crop your Avatar" });
}

/** Has the browser draw and encode a picked picture, which happy-dom can't, into `square`. */
function encodeInto(square: Blob) {
  // oxlint-disable-next-line require-await, typescript/require-await -- the browser's is async, and this fake decodes at once
  vi.stubGlobal("createImageBitmap", async () => ({ close: () => {} }));
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
    // oxlint-disable-next-line typescript/no-unsafe-argument -- happy-dom has no 2D context to type it as, and this fake only takes the drawing
    Object.assign(Object.create(null), { drawImage: () => {} }),
  );
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((done) => {
    done(square);
  });
}

/** Has the crop dialog's `picture` load, as a 1000 by 600 one, so it can be cropped. */
function loadPicture(picture: HTMLElement) {
  Object.defineProperties(picture, {
    naturalWidth: { value: 1000 },
    naturalHeight: { value: 600 },
  });
  fireEvent.load(picture);
}

test("an Avatar is cropped in a dialog, and the square goes to the User's own path and shows in Settings and the top bar", async () => {
  const { sam, transport } = samWith("");
  const fetched = answerEachChange(204, () => {
    sam.avatarUrl = AVATAR;
  });
  const square = new Blob(["square"], { type: "image/png" });
  encodeInto(square);
  openSettings("signin", transport);
  expect(screen.queryByRole("button", { name: "Remove your Avatar" })).toBeNull();

  const dialog = await pickAvatar();
  loadPicture(await within(dialog).findByRole("img"));
  fireEvent.click(await within(dialog).findByRole("button", { name: "Upload" }));

  await screen.findByRole("button", { name: "Remove your Avatar" });
  expect(fetched).toHaveBeenCalledWith("/users/1/avatar", { method: "PUT", body: square });
  expect(screen.queryByRole("alertdialog", { name: "Crop your Avatar" })).toBeNull();
  await waitFor(() => {
    expect(pictureIn(screen.getByRole("button", { name: "Sam’s menu", hidden: true }))).toBe(
      AVATAR,
    );
  });
});

test("cancelling the crop dialog uploads nothing", async () => {
  const { transport } = samWith("");
  const fetched = answerEachChange(204);
  openSettings("signin", transport);

  const dialog = await pickAvatar();
  fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));

  await waitFor(() => {
    expect(screen.queryByRole("alertdialog", { name: "Crop your Avatar" })).toBeNull();
  });
  expect(fetched).not.toHaveBeenCalled();
});

test("cancelling the crop dialog while the square encodes uploads nothing", async () => {
  const { transport } = samWith("");
  const fetched = answerEachChange(204);
  encodeInto(new Blob(["square"], { type: "image/png" }));
  openSettings("signin", transport);

  const dialog = await pickAvatar();
  // The picture decodes only once the User has cancelled.
  vi.stubGlobal("createImageBitmap", async () => {
    await new Promise((resolve) => {
      dialog.addEventListener("close", resolve, { once: true });
    });
    return { close: () => {} };
  });
  loadPicture(await within(dialog).findByRole("img"));
  fireEvent.click(await within(dialog).findByRole("button", { name: "Upload" }));
  fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
  await new Promise((resolve) => {
    setTimeout(resolve, 20);
  });

  expect(fetched).not.toHaveBeenCalled();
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

  // A file the browser can't draw goes to the Server as it is, so the Server says why.
  const dialog = await pickAvatar(new File(["<svg/>"], "me.svg", { type: "image/svg+xml" }));
  fireEvent.error(await within(dialog).findByRole("img"));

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
  const square = new Blob(["square"], { type: "image/png" });
  encodeInto(square);
  openApp("/code?settings=users&user=2", transport);

  const dialog = await pickAvatar();
  loadPicture(await within(dialog).findByRole("img"));
  fireEvent.click(await within(dialog).findByRole("button", { name: "Upload" }));

  await screen.findByRole("button", { name: "Remove Alex’s Avatar" });
  expect(fetched).toHaveBeenCalledWith("/users/2/avatar", { method: "PUT", body: square });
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
