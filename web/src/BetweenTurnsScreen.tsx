import { type GameRoom, isVoting, votedCount } from "@misnomers/shared";
import { cardsLeft, ClueRule, Teammates, TopBar } from "./GameParts";
import type { GameService } from "./gameService";
import { StartOrWait } from "./StartOrWait";
import { TeamCards } from "./TeamCards";
import { TurnRecap } from "./TurnRecap";

export function BetweenTurnsScreen({ service, room }: { service: GameService; room: GameRoom }) {
  const { team } = room.players[service.playerId]!;
  const next = room.players[room.turn.clueGiver]!;
  const isNext = room.turn.clueGiver === service.playerId;
  const voting = isVoting(room);
  return (
    <main>
      <TopBar title={`Round ${room.round}`} detail={cardsLeft(room)} help="between_turns" />
      {voting ? (
        <div className="headline votes" role="status">
          <h1>Waiting for votes</h1>
          <p>{votedCount(room)} of {Object.keys(room.players).length} have voted</p>
        </div>
      ) : (
        <div className={next.team === team ? "headline solid" : "headline"} data-team={next.team}>
          <h1>{isNext ? `${next.name}, you're up` : `Waiting for ${next.name}`}</h1>
          <Teammates room={room} playerId={service.playerId} team={next.team} />
        </div>
      )}
      <TeamCards service={service} room={room} />
      <TurnRecap service={service} room={room} />
      <ClueRule room={room} />
      {!voting && (
        <div className="sticky">
          <StartOrWait service={service} room={room} startLabel="Start my turn" />
        </div>
      )}
    </main>
  );
}
