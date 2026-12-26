import type { GameRoom } from "@misnomers/shared";
import { useEffect, useRef, useState } from "react";

const FLASH_MS = 1200;

const FLASHES = {
  got_it: { text: "Got it", className: "guessed" },
  skip: { text: "Skipped", className: "skipped" },
  undo: { text: "Undone", className: "undone" },
};

/** Shows everyone else what the clue giver just tapped. Never says which card was skipped. */
export function TapFlash({ turn }: { turn: GameRoom["turn"] }) {
  const last = useRef(turn);
  const [flash, setFlash] = useState<{ step: number; tap: keyof typeof FLASHES }>();

  // Every tap raises step.
  useEffect(() => {
    const before = last.current;
    last.current = turn;
    if (turn.step > before.step && turn.lastTap) setFlash({ step: turn.step, tap: turn.lastTap });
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
          <strong>{FLASHES[flash.tap].text}</strong>
        </div>
      )}
    </div>
  );
}
