const SLIDE: KeyframeAnimationOptions = { duration: 200, easing: "ease-out", fill: "forwards" };

/** Slides an element from one height to another, like animateContentSize. Does nothing if the phone asks for less motion. */
export function animateHeight(element: HTMLElement, from: number, to: number): Animation | undefined {
  if (from === to) return;
  const animation = play(element, [{ height: `${from}px`, overflow: "hidden" }, { height: `${to}px`, overflow: "hidden" }]);
  animation?.addEventListener("finish", () => animation.cancel()); // back to its own height
  return animation;
}

export function slideOut(element: HTMLElement): Animation | undefined {
  return play(element, [{}, { transform: "translateY(100%)" }]);
}

export function scrollToMiddle(element: Element) {
  element.scrollIntoView({ block: "center", behavior: wantsLessMotion() ? "auto" : "smooth" });
}

/** A small card flies up into the score. */
export function flyCard(card: HTMLElement): Animation | undefined {
  return play(card, [
    { opacity: 1, transform: "translateY(84px)" },
    { opacity: 1, offset: 0.6 },
    { opacity: 0, transform: "scale(0.3)" },
  ], { duration: 300, easing: "ease-in" });
}

export function dropCard(card: HTMLElement): Animation | undefined {
  return play(card, [
    { opacity: 1, transform: "scale(0.5)" },
    { opacity: 0, transform: "translateY(64px) rotate(14deg) scale(1.1)" },
  ], { duration: 400, easing: "ease-in" });
}

const TOP_CARD_MS = 380;
export type TopCardMove = "got_it" | "skip";

/** The clue giver's card flies into the points, or slides out and under the pile. An Undo plays it in reverse. */
export function moveTopCard(card: HTMLElement, move: TopCardMove, reverse: boolean): Animation | undefined {
  const steps = move === "got_it" ? flyToPoints(card) : [
    { transform: "none", zIndex: 2 },
    { transform: "translateX(70%) rotate(8deg)", zIndex: 2, offset: 0.5 },
    { transform: "translateX(70%) rotate(8deg)", zIndex: -1, offset: 0.5 },
    { transform: "translateY(10px) scale(0.95)", zIndex: -1 },
  ];
  return play(card, steps, { ...topCardTiming(reverse), easing: move === "got_it" ? "ease-in" : "ease-in-out" });
}

/** The next card comes up from the pile. */
export function raiseNextCard(card: HTMLElement, reverse: boolean): Animation | undefined {
  return play(card, [{ transform: "translateY(10px) scale(0.95)" }, { transform: "none" }], topCardTiming(reverse));
}

/** Moves nothing, but finishes when the top card lands. */
export function waitForTopCard(number: HTMLElement): Animation | undefined {
  return play(number, [], { duration: TOP_CARD_MS });
}

function topCardTiming(reverse: boolean): KeyframeAnimationOptions {
  return { duration: TOP_CARD_MS, easing: "ease-out", fill: "both", direction: reverse ? "reverse" : "normal" };
}

function flyToPoints(card: HTMLElement): Keyframe[] {
  const from = card.getBoundingClientRect();
  const to = card.closest("main")!.querySelector(".points")!.getBoundingClientRect();
  const x = to.x + to.width / 2 - from.x - from.width / 2;
  const y = to.y + to.height / 2 - from.y - from.height / 2;
  return [
    { transform: "none", opacity: 1, zIndex: 2 },
    { opacity: 1, offset: 0.8 },
    { transform: `translate(${x}px, ${y}px) scale(0.06)`, opacity: 0, zIndex: 2 },
  ];
}

export function popNumber(number: HTMLElement): Animation | undefined {
  return play(number, [{}, { color: "var(--gain)", transform: "scale(1.35)", offset: 0.4 }, {}], { duration: 350, easing: "ease-out" });
}

export function shakeNumber(number: HTMLElement): Animation | undefined {
  const color = "var(--loss)";
  const steps = [0, -4, 4, -3, 3, 0].map((x) => ({ color, transform: `translateX(${x}px)` }));
  return play(number, steps, { duration: 350 });
}

function wantsLessMotion(): boolean {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function play(element: HTMLElement, steps: Keyframe[], options: KeyframeAnimationOptions = SLIDE): Animation | undefined {
  if (!element.animate || wantsLessMotion()) return;
  return element.animate(steps, options);
}
