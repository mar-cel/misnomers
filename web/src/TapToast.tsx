import { canCancelVeto, type GameRoom } from "@misnomers/shared";
import { useEffect, useRef, useState } from "react";
import type { GameService } from "./gameService";
import { CheckIcon, SkipIcon, ThumbDownIcon, UndoIcon } from "./Icons";
import { useTap } from "./useTap";

const TOAST_MS = 3000;
const GUESSED_MS = 5000; // long enough to read the title and veto it

interface Props {
  service: GameService;
  room: GameRoom;
}

/** Shows everyone else what the clue giver just tapped, with Veto on a guessed card. A skipped card is never named. */
export function TapToast({ service, room }: Props) {
  const { turn, vetoes } = room;
  const { busy, error, send } = useTap();
  const isGuessed = turn.lastTap === "got_it";
  const isRecent = useRecentStep(turn.step, isGuessed ? GUESSED_MS : TOAST_MS) === turn.step;
  const card = isRecent && isGuessed ? turn.lastCard : null;
  const isVetoed = Boolean(card && vetoes?.[card.id]?.votes[service.playerId]);
  return (
    <>
      {/* The keys restart the animations when the next tap comes quickly. */}
      {isRecent && turn.lastTap && <div key={turn.step} className={`tint ${turn.lastTap}`} />}
      <div className="tap-toast" role="status">
        {card && (
          <div key={turn.step} className="guessed-card">
            <span role="img" aria-label="Got it"><CheckIcon /></span>
            <strong>{card.title}</strong>
            {room.settings.vetoes && (
              <button
                type="button"
                className="circle"
                disabled={busy || (isVetoed && !canCancelVeto(room, service.playerId, card.id))}
                aria-label={`Thumbs down: ${card.title}`}
                aria-pressed={isVetoed}
                onClick={() => void send(() => (isVetoed ? service.cancelVeto(card.id) : service.vetoCard(card.id)))}
              >
                <ThumbDownIcon />
              </button>
            )}
          </div>
        )}
        {isRecent && turn.lastTap === "skip" && <span key={turn.step} role="img" aria-label="Skipped" className="tap-icon"><SkipIcon /></span>}
        {isRecent && turn.lastTap === "undo" && <span key={turn.step} role="img" aria-label="Undone" className="tap-icon"><UndoIcon /></span>}
      </div>
      {error && <p role="alert" className="error">{error}</p>}
    </>
  );
}

/** The step of a tap that just happened. Opening the page in the middle of a turn isn't a tap. */
function useRecentStep(step: number, ms: number): number | undefined {
  const last = useRef(step);
  const [recent, setRecent] = useState<number>();
  useEffect(() => {
    if (step === last.current) return;
    last.current = step;
    setRecent(step);
    const timer = setTimeout(() => setRecent(undefined), ms);
    return () => clearTimeout(timer);
  }, [step, ms]);
  return recent;
}
