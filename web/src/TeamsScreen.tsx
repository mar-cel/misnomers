import type { GameRoom } from "@misnomers/shared";
import { TopBar } from "./GameParts";
import type { GameService } from "./gameService";
import { ShuffleIcon } from "./Icons";
import { StartOrWait } from "./StartOrWait";
import { TeamCards } from "./TeamCards";
import { useTap } from "./useTap";

export function TeamsScreen({ service, room }: { service: GameService; room: GameRoom }) {
  const { clueGiver } = room.turn;
  const { busy, error, send } = useTap();
  const shuffle = (
    <button type="button" className="round" aria-label="Shuffle teams" disabled={busy} onClick={() => void send(() => service.shuffleTeams())}>
      <ShuffleIcon />
    </button>
  );
  return (
    <main>
      <TopBar title="Teams" help="teams" extra={shuffle} />
      <TeamCards service={service} room={room} />
      {error && <p role="alert" className="error">{error}</p>}
      {clueGiver !== service.playerId && <strong className="up-next">Waiting for {room.players[clueGiver]!.name}</strong>}
      <StartOrWait service={service} room={room} startLabel="Start my turn" />
    </main>
  );
}
