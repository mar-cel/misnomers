import { type TouchEvent, useEffect, useRef, useState } from "react";
import { HELP_TOPICS, type HelpScreen, SCREEN_HELP } from "./helpText";
import { LookPicker } from "./LookPicker";

/** The ? on every screen. Opens a bottom sheet over the game, which keeps running behind it. */
export function HelpButton({ screen, clueRule }: { screen: HelpScreen; clueRule?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="round" aria-label="Help" onClick={() => setOpen(true)}>?</button>
      {open && <HelpSheet screen={screen} clueRule={clueRule} onClose={() => setOpen(false)} />}
    </>
  );
}

const SWIPE_PX = 60;

interface SheetProps {
  screen: HelpScreen;
  clueRule?: string;
  onClose: () => void;
}

function HelpSheet({ screen, clueRule, onClose }: SheetProps) {
  const sheet = useRef<HTMLDialogElement>(null);
  const swipeStart = useRef<number>(undefined);

  useEffect(() => sheet.current?.showModal(), []);

  // Only from the top, so scrolling back up through the text doesn't close it.
  function startSwipe(event: TouchEvent) {
    swipeStart.current = sheet.current?.scrollTop ? undefined : event.touches[0]?.clientY;
  }

  function endSwipe(event: TouchEvent) {
    const end = event.changedTouches[0]?.clientY;
    if (swipeStart.current === undefined || end === undefined) return;
    if (end - swipeStart.current > SWIPE_PX) onClose();
  }

  return (
    <dialog
      ref={sheet}
      className="sheet"
      aria-label="Help"
      onClose={onClose}
      onClick={(event) => event.target === sheet.current && onClose()} // the dimmed area
      onTouchStart={startSwipe}
      onTouchEnd={endSwipe}
    >
      <div className="sheet-content">
        <div className="handle" />
        <div className="row">
          <h1>Help</h1>
          <button type="button" className="small" onClick={onClose}>Close</button>
        </div>
        {clueRule && <p className="clue-rule"><strong>Clue rule:</strong> {clueRule}</p>}
        {SCREEN_HELP[screen].map((line) => <p key={line}>{line}</p>)}
        {HELP_TOPICS.map(({ title, text }) => (
          <details key={title}>
            <summary>{title}</summary>
            {text.map((line) => <p key={line}>{line}</p>)}
          </details>
        ))}
        <LookPicker />
        <p className="credit">
          Animal icons from <a href="https://game-icons.net" target="_blank" rel="noreferrer">game-icons.net</a> (Lorc, Delapouite and others),{" "}
          <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer">CC BY 3.0</a>
        </p>
      </div>
    </dialog>
  );
}
