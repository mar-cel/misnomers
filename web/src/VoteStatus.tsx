import { type GameRoom, votedCount } from "@misnomers/shared";
import { people } from "./people";

/** Takes the place of the main button while a vote is open, because the game waits for it. */
export function VoteStatus({ room }: { room: GameRoom }) {
  const missing = Object.keys(room.players).length - votedCount(room);
  return (
    <div className="waiting vote-status" role="status">
      <strong>Waiting for {people(missing)} to vote</strong>
    </div>
  );
}
