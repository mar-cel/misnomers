import type { GameRoom } from "@misnomers/shared";
import { TopBar } from "./GameParts";
import type { GameService } from "./gameService";
import { JoinRequestLine } from "./JoinRequestLine";
import { ROUND_TEXT } from "./roundText";
import { StartOrWait } from "./StartOrWait";
import { TeamCards } from "./TeamCards";
import { TurnRecap } from "./TurnRecap";
import { UndoLastCard } from "./UndoLastCard";

/** The room is already on the next round here, so the finished one is round - 1. */
export function BetweenRoundsScreen({ service, room }: { service: GameService; room: GameRoom }) {
  const round = ROUND_TEXT[room.settings.rounds[room.round - 1]!];
  return (
    <main>
      <TopBar title={`Round ${room.round} of ${room.settings.rounds.length}`} help="between_rounds" room={room} />
      <JoinRequestLine service={service} room={room} />
      <h2 className="section-title">Up next</h2>
      <section className="next-round">
        <h1>{round.name}</h1>
        <p>{round.intro}</p>
      </section>
      <h2 className="section-title">Standings</h2>
      <TeamCards service={service} room={room} />
      <TurnRecap service={service} room={room} />
      <div className="sticky">
        <UndoLastCard service={service} room={room} />
        <StartOrWait service={service} room={room} startLabel={`Start round ${room.round}`} />
      </div>
    </main>
  );
}
