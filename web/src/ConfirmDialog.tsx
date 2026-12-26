import { type ReactNode, useEffect, useId, useRef } from "react";
import { useTap } from "./useTap";

interface Props {
  title: string;
  text: string;
  /** Anything extra, below the buttons. */
  children?: ReactNode;
  cancelLabel: string;
  confirmLabel: string;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}

/** Stays open after confirming, until the watched room changes and the screen behind it goes away. */
export function ConfirmDialog({ title, text, children, cancelLabel, confirmLabel, onConfirm, onClose }: Props) {
  const { busy, error, send } = useTap();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  // The browser's own AlertDialog: dims the page, holds focus and closes on Back or Escape.
  useEffect(() => dialog.current?.showModal(), []);

  return (
    <dialog ref={dialog} aria-labelledby={titleId} onClose={onClose}>
      <h1 id={titleId}>{title}</h1>
      <p>{text}</p>
      {error && <p role="alert" className="error">{error}</p>}
      <div className="buttons">
        <button onClick={onClose}>{cancelLabel}</button>
        <button className="primary" disabled={busy} onClick={() => send(onConfirm)}>
          {confirmLabel}
        </button>
      </div>
      {children}
    </dialog>
  );
}
