import type { ReactNode } from "react";

interface Props {
  /** Shows the toast unless it's false or 0. A new value slides it in again. */
  show: number | false;
  /** For what the clue giver tapped: taller, and with its own space at the end of the screen instead of floating over it. */
  tap?: boolean;
  children: ReactNode;
}

/** The app's only toast. Slides up from the bottom. In a pop-up, put it inside the <dialog>, or it's hidden behind it. */
export function Toast({ show, tap = false, children }: Props) {
  return (
    <div className={tap ? "toast-area in-page" : "toast-area"} role="status">
      {show !== false && show !== 0 && <div key={show} className={tap ? "toast tap" : "toast"}>{children}</div>}
    </div>
  );
}
