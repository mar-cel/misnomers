import { type GameRoom, otherTeam, type Team, teamName, totalScores } from "@misnomers/shared";
import { TeamIcon, Teammates } from "./GameParts";
import type { GameService } from "./gameService";
import { CautionIcon, RightIcon } from "./Icons";
import { NameTeam } from "./NameTeam";

interface Props {
  service: GameService;
  room: GameRoom;
}

/** Both teams, your own on top. Open on the Teams screen. During a turn, only the team that's guessing is. */
export function TeamCards({ service, room }: Props) {
  const mine = room.players[service.playerId]!.team;
  const giver = room.players[room.turn.clueGiver]!;
  const scores = totalScores(room);
  const isTeamsScreen = room.screen === "teams";

  const card = (team: Team) => (
    <section className="team-card" data-team={team} aria-label={teamName(room, team)}>
      <h2>
        {team === mine
          ? <NameTeam service={service} room={room} />
          : <><TeamIcon room={room} team={team} /><span>{teamName(room, team)}</span></>}
        {!isTeamsScreen && <strong>{scores[team]}</strong>}
      </h2>
      {(isTeamsScreen || (room.screen === "turn" && giver.team === team)) && (
        <div className="turn-info">
          {!isTeamsScreen && team !== mine && <p className="warning"><CautionIcon />Don't help your opponents</p>}
          {giver.team === team && (
            <p className="giver">
              {isTeamsScreen
                ? <span role="img" aria-label="Goes first"><RightIcon /></span>
                : <i className="dot" role="img" aria-label="Giving clues" />}
              {room.turn.clueGiver === service.playerId ? "you" : giver.name}
            </p>
          )}
          <Teammates room={room} playerId={service.playerId} team={team} />
        </div>
      )}
    </section>
  );
  return <div className="team-cards">{card(mine)}{card(otherTeam(mine))}</div>;
}
