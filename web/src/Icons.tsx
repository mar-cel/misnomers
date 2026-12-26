import type { ReactNode } from "react";

// Like vector drawables tinted with the button's text color. The button's aria-label is the contentDescription.
function Icon({ children }: { children: ReactNode }) {
  return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">{children}</svg>;
}

export const CheckIcon = () => <Icon><path d="M4 12.5 9.5 18 20 6.5" /></Icon>;
export const SkipIcon = () => <Icon><path d="M6 5v14l10-7z" fill="currentColor" /><path d="M19 5v14" /></Icon>;
export const UndoIcon = () => <Icon><path d="M8 4 3.5 8.5 8 13" /><path d="M4 8.5h10a5.5 5.5 0 0 1 0 11H8" /></Icon>;
