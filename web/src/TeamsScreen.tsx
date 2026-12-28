import type { GameRoom } from "@misnomers/shared";
import { TopBar } from "./GameParts";
import type { GameService } from "./gameService";
import { ShuffleIcon } from "./Icons";
import { JoinRequestLine } from "./JoinRequestLine";
import { RoundButton } from "./RoundButton";
import { StartOrWait } from "./StartOrWait";
import { TeamCards } from "./TeamCards";
import { useTap } from "./useTap";

export function TeamsScreen({ service, room }: { service: GameService; room: GameRoom }) {
  const { busy, error, send } = useTap();
  const shuffle = (
    <RoundButton label="Shuffle teams" disabled={busy} onClick={() => void send(() => service.shuffleTeams())}>
      <ShuffleIcon />
    </RoundButton>
  );
  return (
    <main>
      <TopBar title="Teams" extra={shuffle} room={room} />
      <JoinRequestLine service={service} room={room} />
      <TeamCards service={service} room={room} />
      {error && <p role="alert" className="error">{error}</p>}
      <StartOrWait service={service} room={room} startLabel="Start my turn" />
    </main>
  );
}
