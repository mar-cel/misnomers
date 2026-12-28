const SLIDE: KeyframeAnimationOptions = { duration: 220, easing: "ease-out", fill: "forwards" };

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
