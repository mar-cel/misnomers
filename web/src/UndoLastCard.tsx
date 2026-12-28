import { canUndo, type GameRoom } from "@misnomers/shared";
import type { GameService } from "./gameService";
import { UndoIcon } from "./Icons";
import { RoundButton } from "./RoundButton";
import { useTap } from "./useTap";

/** Only without vetoes: after the last card ended the round, the clue giver can say it was a mistake. */
export function UndoLastCard({ service, room }: { service: GameService; room: GameRoom }) {
  const { busy, error, send } = useTap();
  if (!canUndo(room, service.playerId)) return null;
  return (
    <>
      {error && <p role="alert" className="error">{error}</p>}
      <RoundButton label="Undo last Got it" disabled={busy} onClick={() => void send(() => service.undoTap(room.turn.step))}>
        <UndoIcon />
      </RoundButton>
    </>
  );
}
