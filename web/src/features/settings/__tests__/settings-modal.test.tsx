import { Code, ConnectError } from "@connectrpc/connect";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { DetachedWindowAPI } from "happy-dom";
import { afterEach, beforeEach, describe, expect, test } from "vite-plus/test";

import { fill, openApp } from "@/test-app";
import { fakeServer, newUser } from "@/test-server";
import { openSettings } from "@/test-settings";

afterEach(cleanup);

declare global {
  // The test environment's window, whose viewport a test may resize.
  var happyDOM: DetachedWindowAPI;
}

/** The links to Settings' sections, as its sidebar lists them. */
function sections() {
  const nav = screen.getByRole("navigation", { name: "Settings" });
  return within(nav)
    .getAllByRole("link")
    .map((link) => link.textContent);
}

test("your menu opens Settings over the page you're on, and Back closes it", async () => {
  const router = openApp("/code", fakeServer({ signedIn: newUser }).transport);

  fireEvent.click(await screen.findByRole("button", { name: "Sam’s menu" }));
  fireEvent.click(await screen.findByRole("menuitem", { name: "Settings" }));
  await expect(screen.findByRole("dialog", { name: "Settings" })).resolves.toBeDefined();
  expect(router.state.location.pathname).toBe("/code");
  router.history.back();

  await waitFor(() => {
    expect(screen.queryByRole("dialog", { name: "Settings" })).toBeNull();
  });
  expect(router.state.location.pathname).toBe("/code");
});

describe("on a phone", () => {
  // Under `md`, 48rem, where focus on Search would open the keyboard.
  beforeEach(() => {
    globalThis.happyDOM.setViewport({ width: 375 });
  });
  afterEach(() => {
    // happy-dom's default.
    globalThis.happyDOM.setViewport({ width: 1024 });
  });

  test("opening Settings focuses the sheet, not Search", async () => {
    openSettings("playback", fakeServer({ signedIn: newUser }).transport);

    const sheet = await screen.findByRole("dialog", { name: "Settings" });

    await waitFor(() => {
      expect(document.activeElement).toBe(sheet);
    });
  });

  test("all of Settings is a page of its sections, with Search, and no section's pane", async () => {
    openSettings("all", fakeServer({ signedIn: newUser }).transport);

    await expect(screen.findByRole("link", { name: "Playback" })).resolves.toBeDefined();
    expect(screen.getByRole("combobox", { name: "Search settings" })).toBeDefined();
    expect(screen.queryByRole("heading", { name: "Playback" })).toBeNull();
  });

  test("a section opens as a page of its own, without Search, and Back returns to the list", async () => {
    const router = openSettings("all", fakeServer({ signedIn: newUser }).transport);

    fireEvent.click(await screen.findByRole("link", { name: "Playback" }));

    await expect(screen.findByRole("heading", { name: "Playback" })).resolves.toBeDefined();
    expect(screen.queryByRole("combobox", { name: "Search settings" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    await expect(screen.findByRole("link", { name: "Playback" })).resolves.toBeDefined();
    expect(router.state.location.search.settings).toBe("all");
  });

  test("a tap on the scrim above the sheet closes Settings, and one on the sheet doesn't", async () => {
    const router = openSettings("all", fakeServer({ signedIn: newUser }).transport);
    const sheet = await screen.findByRole("dialog", { name: "Settings" });

    tap(sheet);
    expect(screen.getByRole("dialog", { name: "Settings" })).toBeDefined();
    tap(scrim());

    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "Settings" })).toBeNull();
    });
    expect(router.state.location.search.settings).toBeUndefined();
  });

  test("a section a link opened goes back to the list in its place", async () => {
    const router = openSettings("devices", fakeServer({ signedIn: newUser }).transport);

    fireEvent.click(await screen.findByRole("button", { name: "Settings" }));

    await expect(screen.findByRole("link", { name: "Devices" })).resolves.toBeDefined();
    expect(router.state.location.search.settings).toBe("all");
  });
});

test("closing Settings leaves the page it was over", async () => {
  const router = openSettings("devices", fakeServer({ signedIn: newUser }).transport);

  fireEvent.click(await screen.findByRole("button", { name: "Close Settings" }));

  await waitFor(() => {
    expect(screen.queryByRole("dialog", { name: "Settings" })).toBeNull();
  });
  expect(router.state.location.pathname).toBe("/code");
  expect(router.state.location.search.settings).toBeUndefined();
});

test("your menu opens all of Settings, on Playback wider than a phone, dropping a Job and other details left in the address", async () => {
  const router = openApp(
    "/code?job=7&plugin=tmdb&user=2&library=3&setting=quality",
    fakeServer({ signedIn: newUser }).transport,
  );

  fireEvent.click(await screen.findByRole("button", { name: "Sam’s menu" }));
  fireEvent.click(await screen.findByRole("menuitem", { name: "Settings" }));

  await expect(screen.findByRole("heading", { name: "Playback" })).resolves.toBeDefined();
  expect(router.state.location.href).toBe("/code?settings=all");
});

test("closing Settings clears every Settings detail from the address, a Job too", async () => {
  const router = openApp(
    "/code?settings=jobs&job=7&plugin=tmdb&user=2&library=3&setting=quality",
    fakeServer({ signedIn: newUser }).transport,
  );

  fireEvent.click(await screen.findByRole("button", { name: "Close Settings" }));

  await waitFor(() => {
    expect(screen.queryByRole("dialog", { name: "Settings" })).toBeNull();
  });
  expect(router.state.location.href).toBe("/code");
});

test("a section's link opens it, and a word that names none opens Playback", async () => {
  openApp("/code?settings=nonsense", fakeServer({ signedIn: newUser }).transport);

  await expect(screen.findByRole("heading", { name: "Playback" })).resolves.toBeDefined();
  expect(sections()).toStrictEqual([
    "Sign-in",
    "Devices",
    "Playback",
    "Home",
    "Requests",
    "Connections",
  ]);
  fireEvent.click(screen.getByRole("link", { name: "Devices" }));

  await expect(screen.findByRole("heading", { name: "Devices" })).resolves.toBeDefined();
  expect(screen.getByRole("link", { name: "Devices" }).getAttribute("aria-current")).toBe("page");
});

/** A press and release on `element`, as Base UI hears a tap outside a dialog. */
function tap(element: Element) {
  fireEvent.pointerDown(element, { pointerType: "touch" });
  fireEvent.mouseDown(element);
  fireEvent.pointerUp(element, { pointerType: "touch" });
  fireEvent.mouseUp(element);
  fireEvent.click(element);
}

/** The scrim behind Settings, which has no role to find it by. */
function scrim() {
  const found = document.querySelector('[data-slot="dialog-overlay"]');
  if (found === null) {
    throw new Error("no scrim");
  }
  return found;
}

function locked(): object {
  throw new ConnectError("the database is locked", Code.Internal);
}

test("a pane that doesn't load says so in place, and Try again loads it", async () => {
  let listDevices = locked;
  openSettings(
    "devices",
    fakeServer({ signedIn: newUser }, { UserService: { listDevices: () => listDevices() } })
      .transport,
  );

  await expect(screen.findByText("Couldn’t load your Devices.")).resolves.toBeDefined();
  // The rest of Settings is still there.
  expect(sections()).toContain("Playback");
  listDevices = () => ({ devices: [{ id: 1n, name: "Laptop", isCurrent: true }] });
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));

  await expect(screen.findByText("Laptop")).resolves.toBeDefined();
});

test("a part of a pane that doesn't load says so in its place, and the rest of the pane shows", async () => {
  let listNotificationPreferences = locked;
  openSettings(
    "connections",
    fakeServer(
      { signedIn: newUser },
      { UserService: { listNotificationPreferences: () => listNotificationPreferences() } },
    ).transport,
  );

  await expect(
    screen.findByText("Couldn’t load what you’re messaged about."),
  ).resolves.toBeDefined();
  expect(screen.getByText("No Plugins on this Server can message you yet.")).toBeDefined();
  listNotificationPreferences = () => ({});
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));

  await waitFor(() => {
    expect(screen.queryByText("Couldn’t load what you’re messaged about.")).toBeNull();
  });
});

test("pressing Escape in a form holding typed text keeps Settings open, and leaves it to close from anywhere else", async () => {
  openSettings("signin", fakeServer({ signedIn: newUser }).transport);
  const current = await screen.findByLabelText("Current password");
  fill("Current password", "ui-draft");

  fireEvent.keyDown(current, { key: "Escape" });
  fireEvent.keyDown(screen.getByLabelText("New password"), { key: "Escape" });
  expect(screen.getByRole("dialog", { name: "Settings" })).toBeDefined();
  fireEvent.keyDown(screen.getByRole("button", { name: "Close Settings" }), { key: "Escape" });

  await waitFor(() => {
    expect(screen.queryByRole("dialog", { name: "Settings" })).toBeNull();
  });
});
