import type { ReactNode } from "react";

interface Props {
  /** Shows the toast unless it's false or 0. A new value slides it in again. */
  show: number | false;
  /** "guessed" has room for a title and a button, "quiet" is gray. */
  kind?: "guessed" | "quiet";
  /** Keeps its own space at the end of the screen, instead of floating over it. */
  inPage?: boolean;
  children: ReactNode;
}

/** The app's only toast. Slides up from the bottom. In a pop-up, put it inside the <dialog>, or it's hidden behind it. */
export function Toast({ show, kind, inPage = false, children }: Props) {
  return (
    <div className={inPage ? "toast-area in-page" : "toast-area"} role="status">
      {show !== false && show !== 0 && <div key={show} className={kind ? `toast ${kind}` : "toast"}>{children}</div>}
    </div>
  );
}
