// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Points } from "./Points";

let animations: { onfinish?: () => void; cancel: () => void }[] = [];

function allowMotion() {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  HTMLElement.prototype.animate = () => {
    const animation = { cancel: vi.fn() };
    animations.push(animation);
    return animation as unknown as Animation;
  };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(HTMLElement.prototype, "animate");
  animations = [];
});

it("adds the point when the card lands", () => {
  allowMotion();
  const { container, rerender } = render(<Points value={3} />);
  expect(animations).toHaveLength(0);
  rerender(<Points value={4} />);
  expect(container.textContent).toBe("3");
  act(() => animations[0]!.onfinish!());
  expect(container.textContent).toBe("4");
});

it("takes a point away right away, also while a card is flying in", () => {
  allowMotion();
  const { container, rerender } = render(<Points value={3} />);
  rerender(<Points value={4} />);
  rerender(<Points value={2} />);
  expect(animations[0]!.cancel).toHaveBeenCalled();
  expect(container.textContent).toBe("2");
});

it("only changes the number if the phone asks for less motion", () => {
  allowMotion();
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  const { container, rerender } = render(<Points value={3} />);
  rerender(<Points value={4} />);
  expect(container.textContent).toBe("4");
  expect(animations).toHaveLength(0);
});
