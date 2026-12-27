import type { ReactNode } from "react";

/** Slides up like the toasts during a turn. In a pop-up, put it inside the <dialog>, or it's hidden behind it. */
export function Toast({ children }: { children: ReactNode }) {
  return <div className="bottom-toast" role="status">{children}</div>;
}
