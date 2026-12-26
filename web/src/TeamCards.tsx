import { type GameRoom, leader, otherTeam, type Team, teamName, totalScores } from "@misnomers/shared";
import { useLayoutEffect, useRef, useState } from "react";
import { TeamIcon, Teammates } from "./GameParts";
import type { GameService } from "./gameService";
import { CautionIcon, CheckIcon, DownIcon, RightIcon, TrophyIcon } from "./Icons";
import { animateHeight } from "./motion";
import { NameTeam } from "./NameTeam";

interface Props {
  service: GameService;
  room: GameRoom;
}

/** Both teams, your own on top. A card is open for whoever is guessing or up next, and for the cards a team guessed. */
export function TeamCards(props: Props) {
  const mine = props.room.players[props.service.playerId]!.team;
  return (
    <div className="team-cards">
      <TeamCard {...props} team={mine} />
      <TeamCard {...props} team={otherTeam(mine)} />
    </div>
  );
}

function TeamCard({ service, room, team }: Props & { team: Team }) {
  const { screen } = room;
  const [listOpen, setListOpen] = useState(false);
  const isMine = room.players[service.playerId]!.team === team;
  const giver = room.players[room.turn.clueGiver]; // may have left after the game
  const isTurn = screen === "turn";
  const isRoundOver = screen === "between_rounds" || screen === "results";
  const hasGiver = giver?.team === team && screen !== "results";
  const cards = (isRoundOver && room.lastRoundCards?.[team]) || [];
  return (
    <section ref={useSlidingHeight(team)} className="team-card" data-team={team} aria-label={teamName(room, team)}>
      <h2>
        {isMine && screen !== "results"
          ? <NameTeam service={service} room={room} />
          : <><TeamIcon room={room} team={team} /><span>{teamName(room, team)}</span></>}
        {screen === "results" && leader(room) === team && <i role="img" aria-label="Won"><TrophyIcon /></i>}
        {screen !== "teams" && <strong>{totalScores(room)[team]}</strong>}
      </h2>
      {(hasGiver || screen === "teams" || cards.length > 0) && (
        <div className="turn-info">
          {isTurn && !isMine && <p className="warning"><CautionIcon />Don't help your opponents</p>}
          {hasGiver && (
            <p className="giver">
              {isTurn
                ? <i className="dot" role="img" aria-label="Giving clues" />
                : <span role="img" aria-label={screen === "teams" ? "Goes first" : "Up next"}><RightIcon /></span>}
              {room.turn.clueGiver === service.playerId ? "You" : giver.name}
            </p>
          )}
          {(hasGiver || screen === "teams") && <Teammates room={room} playerId={service.playerId} team={team} />}
          {cards.length > 0 && <GuessedCards cards={cards} open={listOpen} onToggle={() => setListOpen(!listOpen)} />}
        </div>
      )}
    </section>
  );
}

interface GuessedCardsProps {
  cards: string[];
  open: boolean;
  onToggle: () => void;
}

/** One line that opens to one card per line, so the last turn's votes stay on screen. */
function GuessedCards({ cards, open, onToggle }: GuessedCardsProps) {
  return (
    <div className="guessed">
      <button type="button" aria-expanded={open} aria-label={`${cards.length} guessed`} onClick={onToggle}>
        <CheckIcon /><strong>{cards.length}</strong><span>{!open && cards.join(", ")}</span><DownIcon />
      </button>
      {open && <ul>{cards.map((title, i) => <li key={i}>{title}</li>)}</ul>}
    </div>
  );
}

/** Outside the component, because each game screen draws its own cards and they should slide from the last one. */
const lastHeights = new Map<Team, number>();

/** Slides the card whenever its content changes its height. */
function useSlidingHeight(team: Team) {
  const card = useRef<HTMLElement>(null);
  const running = useRef<Animation>(undefined);
  useLayoutEffect(() => {
    const element = card.current!;
    const isRunning = running.current?.playState === "running";
    const from = isRunning ? element.offsetHeight : lastHeights.get(team);
    running.current?.cancel();
    const to = element.offsetHeight;
    lastHeights.set(team, to);
    if (from !== undefined) running.current = animateHeight(element, from, to);
  });
  return card;
}
