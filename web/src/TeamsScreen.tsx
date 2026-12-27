import type { GameRoom } from "@misnomers/shared";
import { TopBar } from "./GameParts";
import type { GameService } from "./gameService";
import { ShuffleIcon } from "./Icons";
import { JoinRequestLine } from "./JoinRequestLine";
import { StartOrWait } from "./StartOrWait";
import { TeamCards } from "./TeamCards";
import { useTap } from "./useTap";

export function TeamsScreen({ service, room }: { service: GameService; room: GameRoom }) {
  const { busy, error, send } = useTap();
  const shuffle = (
    <button type="button" className="round" aria-label="Shuffle teams" disabled={busy} onClick={() => void send(() => service.shuffleTeams())}>
      <ShuffleIcon />
    </button>
  );
  return (
    <main>
      <TopBar title="Teams" help="teams" extra={shuffle} room={room} />
      <JoinRequestLine service={service} room={room} />
      <TeamCards service={service} room={room} />
      {error && <p role="alert" className="error">{error}</p>}
      <StartOrWait service={service} room={room} startLabel="Start my turn" />
    </main>
  );
}
