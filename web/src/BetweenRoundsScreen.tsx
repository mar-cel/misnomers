import { type GameRoom, isVoting, leader, teamName } from "@misnomers/shared";
import { Guessers, RoundCards, ScoreBoard, TopBar } from "./GameParts";
import type { GameService } from "./gameService";
import { NameTeam } from "./NameTeam";
import { ROUND_TEXT } from "./roundText";
import { StartOrWait } from "./StartOrWait";
import { TurnRecap } from "./TurnRecap";
import { UndoLastCard } from "./UndoLastCard";

/** The room is already on the next round here, so the finished one is round - 1. */
export function BetweenRoundsScreen({ service, room }: { service: GameService; room: GameRoom }) {
  const { team } = room.players[service.playerId]!;
  const next = room.players[room.turn.clueGiver]!;
  const isNext = room.turn.clueGiver === service.playerId;
  const round = ROUND_TEXT[room.settings.rounds[room.round - 1]!];
  const starter = teamName(room, room.roundStarter);
  return (
    <main>
      <TopBar title={`Round ${room.round - 1} done`} help="between_rounds" team={<NameTeam service={service} room={room} />} />
      <ScoreBoard room={room} team={team} />
      <TurnRecap service={service} room={room} />
      <RoundCards room={room} round={room.round - 1} />
      <p>
        {leader(room) === "tie"
          ? `It's tied. ${starter} didn't start the last round, so they start.`
          : `${starter} scored fewer points, so they start.`}
      </p>
      <section className="next-round">
        <p>Round {room.round} of {room.settings.rounds.length}</p>
        <h1>{round.name}</h1>
        <p>{round.intro}</p>
      </section>
      <p>Same cards as before, reshuffled.</p>
      <div className="sticky">
        <UndoLastCard service={service} room={room} />
        {!isVoting(room) && (
          <div className="up-next">
            <strong>{isNext ? `${next.name}, you're up` : `Waiting for ${next.name}`}</strong>
            <Guessers room={room} playerId={service.playerId} />
          </div>
        )}
        <StartOrWait service={service} room={room} startLabel={`Start round ${room.round}`} />
      </div>
    </main>
  );
}
