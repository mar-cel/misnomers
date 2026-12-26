import { type GameRoom, teamName } from "@misnomers/shared";
import { cardsLeft, ClueRule, Guessers, myTeam, ScoreBoard, TopBar } from "./GameParts";
import type { GameService } from "./gameService";
import { NameTeam } from "./NameTeam";
import { StartOrWait } from "./StartOrWait";

export function BetweenTurnsScreen({ service, room }: { service: GameService; room: GameRoom }) {
  const { team } = room.players[service.playerId]!;
  const next = room.players[room.turn.clueGiver]!;
  const isNext = room.turn.clueGiver === service.playerId;
  const { lastTurn } = room;
  const last = lastTurn && room.players[lastTurn.clueGiver]!;
  return (
    <main>
      <TopBar title={`Round ${room.round}`} detail={cardsLeft(room)} help="between_turns" team={myTeam(room, service.playerId)} />
      <div className={next.team === team ? "headline solid" : "headline"} data-team={next.team}>
        <h1>{isNext ? `${next.name}, you're up` : `Waiting for ${next.name}`}</h1>
        <Guessers room={room} playerId={service.playerId} />
      </div>
      {last && <p className="last-turn">{last.name} got {lastTurn.points} for {teamName(room, last.team)}</p>}
      <ScoreBoard room={room} team={team} />
      {!room.teamNames?.[team] && <NameTeam service={service} room={room} />}
      <ClueRule room={room} />
      <StartOrWait service={service} room={room} startLabel="Start my turn" />
    </main>
  );
}
