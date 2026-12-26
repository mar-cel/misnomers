import { type GameRoom, leader, otherTeam, type Team, teamName, totalScores } from "@misnomers/shared";
import { useState } from "react";
import { TeamIcon, Teammates } from "./GameParts";
import type { GameService } from "./gameService";
import { CautionIcon, CheckIcon, DownIcon, RightIcon, TrophyIcon } from "./Icons";
import { NameTeam } from "./NameTeam";

interface Props {
  service: GameService;
  room: GameRoom;
}

/** Both teams, your own on top. A card is open for whoever is guessing or up next, and for the cards a team guessed. */
export function TeamCards({ service, room }: Props) {
  const { screen } = room;
  const mine = room.players[service.playerId]!.team;
  const giver = room.players[room.turn.clueGiver]; // may have left after the game
  const scores = totalScores(room);
  const isTurn = screen === "turn";
  const isRoundOver = screen === "between_rounds" || screen === "results";

  const card = (team: Team) => {
    const hasGiver = giver?.team === team && screen !== "results";
    const cards = (isRoundOver && room.lastRoundCards?.[team]) || [];
    return (
      <section className="team-card" data-team={team} aria-label={teamName(room, team)}>
        <h2>
          {team === mine && screen !== "results"
            ? <NameTeam service={service} room={room} />
            : <><TeamIcon room={room} team={team} /><span>{teamName(room, team)}</span></>}
          {screen === "results" && leader(room) === team && <i role="img" aria-label="Won"><TrophyIcon /></i>}
          {screen !== "teams" && <strong>{scores[team]}</strong>}
        </h2>
        {(hasGiver || screen === "teams" || cards.length > 0) && (
          <div className="turn-info">
            {isTurn && team !== mine && <p className="warning"><CautionIcon />Don't help your opponents</p>}
            {hasGiver && (
              <p className="giver">
                {isTurn
                  ? <i className="dot" role="img" aria-label="Giving clues" />
                  : <span role="img" aria-label={screen === "teams" ? "Goes first" : "Up next"}><RightIcon /></span>}
                {room.turn.clueGiver === service.playerId ? "You" : giver.name}
              </p>
            )}
            {(hasGiver || screen === "teams") && <Teammates room={room} playerId={service.playerId} team={team} />}
            {cards.length > 0 && <GuessedCards cards={cards} />}
          </div>
        )}
      </section>
    );
  };
  return <div className="team-cards">{card(mine)}{card(otherTeam(mine))}</div>;
}

/** One line that opens to one card per line, so the last turn's votes stay on screen. */
function GuessedCards({ cards }: { cards: string[] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="guessed">
      <button type="button" aria-expanded={open} aria-label={`${cards.length} guessed`} onClick={() => setOpen(!open)}>
        <CheckIcon /><strong>{cards.length}</strong><span>{!open && cards.join(", ")}</span><DownIcon />
      </button>
      {open && <ul>{cards.map((title, i) => <li key={i}>{title}</li>)}</ul>}
    </div>
  );
}
