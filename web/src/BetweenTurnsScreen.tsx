import { type GameRoom, isVoting, votedCount } from "@misnomers/shared";
import { cardsLeft, ClueRule, Guessers, myTeam, ScoreBoard, TopBar } from "./GameParts";
import type { GameService } from "./gameService";
import { NameTeam } from "./NameTeam";
import { StartOrWait } from "./StartOrWait";
import { TurnRecap } from "./TurnRecap";

export function BetweenTurnsScreen({ service, room }: { service: GameService; room: GameRoom }) {
  const { team } = room.players[service.playerId]!;
  const next = room.players[room.turn.clueGiver]!;
  const isNext = room.turn.clueGiver === service.playerId;
  const voting = isVoting(room);
  return (
    <main>
      <TopBar title={`Round ${room.round}`} detail={cardsLeft(room)} help="between_turns" team={myTeam(room, service.playerId)} />
      {voting ? (
        <div className="headline votes" role="status">
          <h1>Waiting for votes</h1>
          <p>{votedCount(room)} of {Object.keys(room.players).length} have voted</p>
        </div>
      ) : (
        <div className={next.team === team ? "headline solid" : "headline"} data-team={next.team}>
          <h1>{isNext ? `${next.name}, you're up` : `Waiting for ${next.name}`}</h1>
          <Guessers room={room} playerId={service.playerId} />
        </div>
      )}
      <ScoreBoard room={room} team={team} />
      <TurnRecap service={service} room={room} />
      {!room.teamNames?.[team] && <NameTeam service={service} room={room} />}
      <ClueRule room={room} />
      {!voting && (
        <div className="sticky">
          <StartOrWait service={service} room={room} startLabel="Start my turn" />
        </div>
      )}
    </main>
  );
}
