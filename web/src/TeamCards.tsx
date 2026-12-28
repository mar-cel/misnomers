import { type GameRoom, isVoting, leader, otherTeam, type RankedPlayer, rankedPlayers, type Team, teamName, totalScores } from "@misnomers/shared";
import { Fragment, useLayoutEffect, useRef, useState } from "react";
import { PeopleIcon, TeamIcon, Teammates } from "./GameParts";
import type { GameService } from "./gameService";
import { CautionIcon, CheckIcon, CrownIcon, DownIcon, RightIcon, TrophyIcon } from "./Icons";
import { animateHeight } from "./motion";
import { NameTeam } from "./NameTeam";
import { shownName } from "./people";
import { Points } from "./Points";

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
  const [playersOpen, setPlayersOpen] = useState(false);
  const isMine = room.players[service.playerId]!.team === team;
  const giver = room.players[room.turn.clueGiver]; // may have left after the game
  const isTurn = screen === "turn";
  const isRoundOver = screen === "between_rounds" || screen === "results";
  const hasGiver = giver?.team === team && screen !== "results";
  const cards = (isRoundOver && room.lastRoundCards?.[team]) || [];
  const players = screen === "results" ? rankedPlayers(room, team) : [];
  return (
    <section ref={useSlidingHeight(team)} className="team-card" data-team={team} aria-label={teamName(room, team)}>
      <h2>
        {isMine && screen !== "results"
          ? <NameTeam service={service} room={room} />
          : <><TeamIcon room={room} team={team} /><span>{teamName(room, team)}</span></>}
        {screen === "results" && !isVoting(room) && leader(room) === team && <i role="img" aria-label="Won"><TrophyIcon /></i>}
        {screen !== "teams" && <strong><Points value={totalScores(room)[team]} /></strong>}
      </h2>
      {(hasGiver || screen === "teams" || players.length > 0 || cards.length > 0) && (
        <div className="turn-info">
          {isTurn && !isMine && <p className="warning"><CautionIcon />Don't help your opponents</p>}
          {hasGiver && (
            <p className="giver">
              {isTurn
                ? <i className="dot" role="img" aria-label="Giving clues" />
                : <span role="img" aria-label={screen === "teams" ? "Goes first" : "Up next"}><RightIcon /></span>}
              {shownName(room.turn.clueGiver, giver.name, service.playerId)}
            </p>
          )}
          {(hasGiver || screen === "teams") && <Teammates room={room} playerId={service.playerId} team={team} />}
          {players.length > 0 && (
            <Players players={players} myId={service.playerId} open={playersOpen} onToggle={() => setPlayersOpen(!playersOpen)} />
          )}
          {cards.length > 0 && <GuessedCards cards={cards} open={listOpen} onToggle={() => setListOpen(!listOpen)} />}
        </div>
      )}
    </section>
  );
}

interface PlayersProps {
  players: RankedPlayer[];
  myId: string;
  open: boolean;
  onToggle: () => void;
}

/** Everyone's name, best clue giver first. Opens to one name per line with their points. */
function Players({ players, myId, open, onToggle }: PlayersProps) {
  return (
    <div className="opens players">
      <button type="button" aria-expanded={open} onClick={onToggle}>
        <PeopleIcon />
        <span>
          {players.map(({ id, name, points, isBest }, i) => (
            <Fragment key={id}>
              <span>
                {open && points !== undefined && <strong>{points} </strong>}
                {shownName(id, name, myId)}
                {isBest && <i role="img" aria-label="Most points"><CrownIcon /></i>}
                {!open && i < players.length - 1 && ","}
              </span>{" "}
            </Fragment>
          ))}
        </span>
        <DownIcon />
      </button>
    </div>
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
    <div className="opens guessed">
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
