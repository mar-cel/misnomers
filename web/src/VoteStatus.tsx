import { type GameRoom, votedCount } from "@misnomers/shared";

/** Takes the place of the main button while a vote is open, because the game waits for it. */
export function VoteStatus({ room }: { room: GameRoom }) {
  return (
    <div className="vote-status" role="status">
      <strong>Waiting for votes</strong>
      <span>{votedCount(room)} of {Object.keys(room.players).length} have voted</span>
    </div>
  );
}
