import { cleanup, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";

import { RequestState } from "@/gen/nama/v1/request_pb";
import { openApp } from "@/test-app";
import { loadImagesAtOnce, pictureIn } from "@/test-images";
import { fakeServer, newUser } from "@/test-server";

beforeEach(loadImagesAtOnce);

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const SAMS_AVATAR = "/media/avatars/1/v1";

/** Heat, asked for by Sam, the signed-in User, who has an Avatar, and Ada, who has none. */
const heat = {
  id: 2n,
  movieOrSeason: {
    case: "movie" as const,
    value: { id: { namespace: "tmdb", value: "949" }, title: "Heat", releaseDate: "1995-12-15" },
  },
  state: RequestState.PENDING,
  requesters: [
    { userId: 1n, name: "Sam", avatarUrl: SAMS_AVATAR },
    { userId: 2n, name: "Ada" },
  ],
};

test("a Request's Requesters show their Avatars, or their initials without one", async () => {
  const { transport } = fakeServer(
    { signedIn: newUser },
    { RequestService: { listRequests: () => ({ requests: [heat] }) } },
  );
  openApp("/?settings=requests", transport);

  const list = await screen.findByRole("list", { name: /^(?:Your|All) Requests$/u });
  const row = await within(list).findByRole("listitem");

  await waitFor(() => {
    expect(pictureIn(row)).toBe(SAMS_AVATAR);
  });
  expect(row.textContent).toBe("HeatPending1995 · Requested by you and AdaA");
});
