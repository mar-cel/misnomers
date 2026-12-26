// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useKeepScreenOn } from "./useKeepScreenOn";

const release = vi.fn(async () => {});
const request = vi.fn(async () => ({ release }));

beforeEach(() => {
  vi.clearAllMocks();
  Object.defineProperty(navigator, "wakeLock", { value: { request }, configurable: true });
});
afterEach(() => {
  cleanup();
  Reflect.deleteProperty(navigator, "wakeLock");
});

const start = (isOn: boolean) => renderHook(useKeepScreenOn, { initialProps: isOn });

it("keeps the screen on only during a turn", async () => {
  const { rerender } = start(false);
  expect(request).not.toHaveBeenCalled();
  await act(async () => rerender(true));
  expect(request).toHaveBeenCalledOnce();
  await act(async () => rerender(false));
  expect(release).toHaveBeenCalledOnce();
});

it("asks again when you come back to the game", async () => {
  start(true);
  await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
  expect(request).toHaveBeenCalledTimes(2);
});

it("lets go if the turn ends before the browser answers", async () => {
  const { unmount } = start(true);
  unmount();
  await vi.waitFor(() => expect(release).toHaveBeenCalledOnce());
});

it("carries on when the browser refuses or can't", async () => {
  request.mockRejectedValueOnce(new Error("low battery"));
  await act(async () => void start(true));
  Reflect.deleteProperty(navigator, "wakeLock");
  expect(() => start(true)).not.toThrow();
});
