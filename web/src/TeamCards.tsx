import { type GameRoom, otherTeam, type Team, teamName, totalScores } from "@misnomers/shared";
import { Guessers, TeamIcon } from "./GameParts";
import type { GameService } from "./gameService";
import { CautionIcon } from "./Icons";
import { NameTeam } from "./NameTeam";

interface Props {
  service: GameService;
  room: GameRoom;
}

/** Both teams and their scores, your own on top. During a turn, the team that's guessing is open. */
export function TeamCards({ service, room }: Props) {
  const mine = room.players[service.playerId]!.team;
  const giver = room.players[room.turn.clueGiver]!;
  const scores = totalScores(room);

  const card = (team: Team) => (
    <section className="team-card" data-team={team} aria-label={teamName(room, team)}>
      <h2>
        {team === mine
          ? <NameTeam service={service} room={room} />
          : <><TeamIcon room={room} team={team} /><span>{teamName(room, team)}</span></>}
        <strong>{scores[team]}</strong>
      </h2>
      {room.screen === "turn" && giver.team === team && (
        <div className="turn-info">
          {team !== mine && <p className="warning"><CautionIcon />Don't help your opponents</p>}
          <p className="giver"><i className="dot" role="img" aria-label="Giving clues" />{giver.name}</p>
          <Guessers room={room} playerId={service.playerId} />
        </div>
      )}
    </section>
  );
  return <div className="team-cards">{card(mine)}{card(otherTeam(mine))}</div>;
}
