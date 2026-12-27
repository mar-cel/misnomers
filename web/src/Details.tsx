import { type MouseEvent, type ReactNode, useRef } from "react";
import { DownIcon } from "./Icons";
import { animateHeight } from "./motion";

interface Props {
  title: string;
  /** Shown under the title while it's closed. */
  closedText?: string;
  className?: string;
  children: ReactNode;
}

/** A <details> that slides open and closed. */
export function Details({ title, closedText, className, children }: Props) {
  const details = useRef<HTMLDetailsElement>(null);
  const running = useRef<Animation>(undefined);

  function toggle(event: MouseEvent) {
    event.preventDefault(); // The browser would snap it.
    const element = details.current!;
    const isOpening = element.dataset.open !== "true";
    const from = element.offsetHeight;
    running.current?.cancel();
    element.dataset.open = String(isOpening); // turns the arrow
    element.open = isOpening;
    running.current = animateHeight(element, from, element.offsetHeight);
    if (isOpening || !running.current) return;
    element.open = true; // The content stays until it's closed.
    running.current.onfinish = () => (element.open = false);
  }

  return (
    <details ref={details} className={className}>
      <summary onClick={toggle}>{title}<DownIcon />{closedText && <p>{closedText}</p>}</summary>
      {children}
    </details>
  );
}
