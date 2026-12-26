import type { GameRoom } from "@misnomers/shared";
import { useEffect, useRef, useState } from "react";

const FLASH_MS = 1200;

/** Shows everyone else what the clue giver just tapped. Never says which card was skipped. */
export function TapFlash({ turn }: { turn: GameRoom["turn"] }) {
  const last = useRef(turn);
  const [flash, setFlash] = useState<{ step: number; gotIt: boolean }>();

  // Every tap raises step, and only Got it raises points too.
  useEffect(() => {
    const before = last.current;
    last.current = turn;
    if (turn.step > before.step) setFlash({ step: turn.step, gotIt: turn.points > before.points });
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
        <div key={flash.step} className={flash.gotIt ? "tap-flash guessed" : "tap-flash skipped"}>
          <strong>{flash.gotIt ? "Got it" : "Skipped"}</strong>
        </div>
      )}
    </div>
  );
}
