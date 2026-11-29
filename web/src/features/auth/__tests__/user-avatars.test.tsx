import { cleanup, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";

import { openApp } from "@/test-app";
import { loadImagesAtOnce, pictureIn } from "@/test-images";
import { fakeServer, newUser } from "@/test-server";

beforeEach(loadImagesAtOnce);

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const SAMS_AVATAR = "/media/avatars/1/v1";

/** A Device signed in as Sam, who has an Avatar, and Ada, who has none, acting as Sam. */
function sharedTv() {
  const sam = { id: 1n, name: "Sam", avatarUrl: SAMS_AVATAR };
  return fakeServer(
    {},
    {
      SignInService: {
        whoAmI: () => ({
          user: { ...sam, permissions: newUser },
          deviceUsers: [sam, { id: 2n, name: "Ada" }],
        }),
      },
    },
  ).transport;
}

test("the top bar's menu shows the User's Avatar", async () => {
  openApp("/code", sharedTv());

  const menu = await screen.findByRole("button", { name: "Sam’s menu" });

  await waitFor(() => {
    expect(pictureIn(menu)).toBe(SAMS_AVATAR);
  });
});

test("the User picker shows each User's Avatar, or their initials without one", async () => {
  openApp("/switch-user?redirect=%2Fcode", sharedTv());

  const list = await screen.findByRole("list", { name: "Users on this Device" });
  const sam = within(list).getByRole("button", { name: "Sam" });
  const ada = within(list).getByRole("button", { name: "Ada" });

  await waitFor(() => {
    expect(pictureIn(sam)).toBe(SAMS_AVATAR);
  });
  expect(pictureIn(ada)).toBeUndefined();
  expect(ada.textContent).toBe("AAda");
});
