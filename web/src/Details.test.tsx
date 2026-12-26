// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Details } from "./Details";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(HTMLElement.prototype, "animate");
});

const tap = () => fireEvent.click(screen.getByText("Advanced"));
const isOpen = () => screen.getByRole<HTMLDetailsElement>("group").open;

it("opens and closes at once without animations", () => {
  render(<Details title="Advanced">Text</Details>);
  tap();
  expect(isOpen()).toBe(true);
  tap();
  expect(isOpen()).toBe(false);
});

it("keeps its content until it has slid closed, unless it's opened again", () => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
    return (this as HTMLDetailsElement).open ? 200 : 50;
  });
  const animations: Animation[] = [];
  HTMLElement.prototype.animate = () => {
    const animation = { cancel: vi.fn(), addEventListener: vi.fn() } as unknown as Animation;
    animations.push(animation);
    return animation;
  };
  render(<Details title="Advanced">Text</Details>);
  tap();
  tap();
  expect(isOpen()).toBe(true);
  animations.at(-1)!.onfinish!({} as AnimationPlaybackEvent);
  expect(isOpen()).toBe(false);
  tap();
  tap();
  tap();
  expect(animations.at(-2)!.cancel).toHaveBeenCalled();
  expect(isOpen()).toBe(true);
});
