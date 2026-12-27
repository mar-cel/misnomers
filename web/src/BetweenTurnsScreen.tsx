import type { GameRoom } from "@misnomers/shared";
import { DeckCount, TopBar } from "./GameParts";
import type { GameService } from "./gameService";
import { JoinRequestLine } from "./JoinRequestLine";
import { StartOrWait } from "./StartOrWait";
import { TeamCards } from "./TeamCards";
import { TurnRecap } from "./TurnRecap";

export function BetweenTurnsScreen({ service, room }: { service: GameService; room: GameRoom }) {
  return (
    <main>
      <TopBar title={`Round ${room.round}`} detail={<DeckCount room={room} />} help="between_turns" room={room} />
      <JoinRequestLine service={service} room={room} />
      <h2 className="section-title">Standings</h2>
      <TeamCards service={service} room={room} />
      <TurnRecap service={service} room={room} />
      <div className="sticky">
        <StartOrWait service={service} room={room} startLabel="Start my turn" />
      </div>
    </main>
  );
}
