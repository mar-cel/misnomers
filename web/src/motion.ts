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

function wantsLessMotion(): boolean {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function play(element: HTMLElement, steps: Keyframe[]): Animation | undefined {
  if (!element.animate || wantsLessMotion()) return;
  return element.animate(steps, { duration: 220, easing: "ease-out", fill: "forwards" });
}
