import type { GameRoom } from "@misnomers/shared";
import { useEffect, useRef, useState } from "react";

const FLASH_MS = 3000; // long enough to read a title

const FLASHES = {
  got_it: { text: "Got it", className: "guessed" },
  skip: { text: "Skipped", className: "skipped" },
  undo: { text: "Undone", className: "undone" },
};

/** Shows everyone else what the clue giver just tapped. Names a guessed card, never a skipped one. */
export function TapFlash({ turn }: { turn: GameRoom["turn"] }) {
  const last = useRef(turn);
  const [flash, setFlash] = useState<{ step: number; tap: keyof typeof FLASHES; title?: string | null }>();

  // Every tap raises step.
  useEffect(() => {
    const before = last.current;
    last.current = turn;
    if (turn.step > before.step && turn.lastTap) {
      setFlash({ step: turn.step, tap: turn.lastTap, title: turn.lastGuessed });
    }
  }, [turn]);

  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(undefined), FLASH_MS);
    return () => clearTimeout(timer);
  }, [flash]);

  return (
    <div role="status" className="tap-status">
      {flash && (
        // The key restarts the animation when the next tap comes quickly.
        <div key={flash.step} className={`tap-flash ${FLASHES[flash.tap].className}`}>
          <div className="tap-message">
            <strong>{FLASHES[flash.tap].text}</strong>
            {flash.title && <span>{flash.title}</span>}
          </div>
        </div>
      )}
    </div>
  );
}
