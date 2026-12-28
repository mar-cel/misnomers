import { type ReactNode, type TouchEvent, useEffect, useRef, useState } from "react";
import { Details } from "./Details";
import { AI_CARDS_HELP, CARDS_TOPIC, HELP_INTRO, HELP_TOPICS } from "./helpText";
import { CrossIcon } from "./Icons";
import { LookPicker } from "./LookPicker";
import { slideOut } from "./motion";

interface HelpProps {
  clueRule?: ReactNode;
  /** Adds what AI does with your cards. */
  hasAi?: boolean;
}

/** The ? on every screen. Opens a bottom sheet over the game, which keeps running behind it. */
export function HelpButton(props: HelpProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="round" aria-label="Help" onClick={() => setOpen(true)}>?</button>
      {open && <HelpSheet {...props} onClose={() => setOpen(false)} />}
    </>
  );
}

const SWIPE_PX = 60;

interface SheetProps extends HelpProps {
  onClose: () => void;
}

function HelpSheet({ clueRule, hasAi, onClose }: SheetProps) {
  const sheet = useRef<HTMLDialogElement>(null);
  const swipeStart = useRef<number>(undefined);

  useEffect(() => sheet.current?.showModal(), []);

  function close() {
    const animation = slideOut(sheet.current!);
    if (animation) animation.onfinish = onClose;
    else onClose();
  }

  // Only from the top, so scrolling back up through the text doesn't close it.
  function startSwipe(event: TouchEvent) {
    swipeStart.current = sheet.current?.scrollTop ? undefined : event.touches[0]?.clientY;
  }

  function endSwipe(event: TouchEvent) {
    const end = event.changedTouches[0]?.clientY;
    if (swipeStart.current === undefined || end === undefined) return;
    if (end - swipeStart.current > SWIPE_PX) close();
  }

  return (
    <dialog
      ref={sheet}
      className="sheet"
      aria-label="Help"
      onClose={onClose}
      onClick={(event) => event.target === sheet.current && close()} // the dimmed area
      onTouchStart={startSwipe}
      onTouchEnd={endSwipe}
    >
      <div className="sheet-content">
        <div className="handle" />
        <div className="row">
          <h1>Help</h1>
          <button type="button" className="round" aria-label="Close" onClick={close}><CrossIcon /></button>
        </div>
        {clueRule && <p className="clue-rule">{clueRule}</p>}
        {HELP_INTRO.map((line) => <p key={line}>{line}</p>)}
        {HELP_TOPICS.map(({ title, text }) => (
          <Details key={title} title={title}>
            {text.map((line) => <p key={line}>{line}</p>)}
            {hasAi && title === CARDS_TOPIC && <p>{AI_CARDS_HELP}</p>}
          </Details>
        ))}
        <LookPicker />
        <p className="credit">
          Animal icons from <a href="https://game-icons.net" target="_blank" rel="noreferrer">game-icons.net</a> (Lorc, Delapouite and others),{" "}
          <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer">CC BY 3.0</a>
        </p>
        <p className="credit">This site is protected by reCAPTCHA.</p>
      </div>
    </dialog>
  );
}
