// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { CardDeck } from "./CardDeck";

const yoga = { id: "c1", title: "Hot yoga" };
const sushi = { id: "c2", title: "Airport sushi" };
let animations: { element: HTMLElement; direction?: string; onfinish?: () => void }[] = [];

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(HTMLElement.prototype, "animate");
  animations = [];
});

function allowMotion() {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  HTMLElement.prototype.animate = function (this: HTMLElement, _steps, options) {
    const animation = { element: this, direction: (options as KeyframeAnimationOptions).direction, cancel: vi.fn() };
    animations.push(animation);
    return animation as unknown as Animation;
  };
}

it("keeps the old card on top until it has left", () => {
  allowMotion();
  const { container, rerender } = render(<CardDeck card={yoga} hasMore />);
  rerender(<CardDeck card={sushi} move={{ tap: "skip" }} hasMore />);
  expect(container.textContent).toBe("Airport sushiHot yoga");
  expect(animations[0]).toMatchObject({ direction: "normal" });
  expect(animations[0]!.element.textContent).toBe("Hot yoga");
  act(() => animations[0]!.onfinish!());
  expect(container.textContent).toBe("Airport sushi");
});

it("brings the card back in reverse for an Undo", () => {
  allowMotion();
  const { rerender } = render(<CardDeck card={sushi} hasMore />);
  rerender(<CardDeck card={yoga} move={{ tap: "skip", undo: true }} hasMore />);
  expect(animations[0]).toMatchObject({ direction: "reverse" });
  expect(animations[0]!.element.textContent).toBe("Hot yoga");
});

it("doesn't move for the same card or without animations", () => {
  const { container, rerender } = render(<CardDeck card={yoga} hasMore />);
  rerender(<CardDeck card={{ ...yoga }} move={{ tap: "skip" }} hasMore />);
  rerender(<CardDeck card={sushi} move={{ tap: "skip" }} hasMore />);
  expect(container.textContent).toBe("Airport sushi");
});
