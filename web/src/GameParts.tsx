import { type Animal, battingOrder, type GameRoom, type PlayerId, type Team } from "@misnomers/shared";
import { type ReactNode, type SVGProps, useState } from "react";
import { ANIMAL_PATHS } from "./animalPaths";
import { HelpButton } from "./HelpButton";
import { CardsIcon, CheckIcon, SkipIcon } from "./Icons";
import { Logo } from "./Logo";
import { QrDialog } from "./QrDialog";
import { shownName } from "./people";
import { Points } from "./Points";
import { roundText } from "./roundText";

// Small pieces that several game screens share.

interface TopBarProps {
  title: string;
  detail?: ReactNode;
  /** Next to the help button. */
  extra?: ReactNode;
  room: GameRoom;
  /** During turns, the help panel starts with this round's rule. */
  showRule?: boolean;
}

/** Tapping the logo shows the QR code, for people who want to join during the game. */
export function TopBar({ title, detail, extra, room, showRule }: TopBarProps) {
  const [showQr, setShowQr] = useState(false);
  return (
    <header className="top-bar">
      <div>
        <button type="button" className="logo-button" aria-label="QR code" onClick={() => setShowQr(true)}><Logo /></button>
        <p><strong>{title}</strong>{detail && <span className="detail">{detail}</span>}</p>
      </div>
      {extra}
      <HelpButton clueRule={showRule ? clueRule(room) : undefined} />
      {showQr && <QrDialog code={room.code} onClose={() => setShowQr(false)} />}
    </header>
  );
}

/** The team's animal. The label is what screen readers say, like a contentDescription. */
export function TeamIcon({ room, team, label }: { room: GameRoom; team: Team; label?: string }) {
  const animal = room.teamAnimals?.[team];
  const reader = label ? { role: "img", "aria-label": label } : { "aria-hidden": true };
  if (animal) return <AnimalIcon animal={animal} {...reader} />;
  return <PeopleIcon {...reader} />; // for games from before teams had animals
}

/** Two people. */
export function PeopleIcon(svg: SVGProps<SVGSVGElement>) {
  return (
    <svg className="team-icon" viewBox="0 0 24 24" {...svg}>
      <circle cx="9" cy="8" r="4" />
      <path d="M1.5 20.5a7.5 7 0 0 1 15 0z" />
      <path d="M15.5 4.3a4 4 0 0 1 0 7.4M18.5 14.3a7 7 0 0 1 4 6.2h-3.6" />
    </svg>
  );
}

export function AnimalIcon({ animal, ...svg }: { animal: Animal } & SVGProps<SVGSVGElement>) {
  return <svg className="team-icon" viewBox="0 0 512 512" {...svg}><path d={ANIMAL_PATHS[animal]} /></svg>;
}

function countCards(count: number): string {
  return `${count} ${count === 1 ? "card" : "cards"}`;
}

/** Cards left in the deck, then guessed and skipped this turn. The clue giver's own card flies into the points. */
export function TurnCounts({ room, animatePoints }: { room: GameRoom; animatePoints?: boolean }) {
  const { cardsLeft, points, skips = 0 } = room.turn;
  return (
    <span className="counts">
      <span role="img" aria-label={`${countCards(cardsLeft)} left`}><CardsIcon />{cardsLeft}</span>
      <span role="img" aria-label={`${points} scored`}><CheckIcon />{animatePoints ? <Points value={points} isWholeCard /> : points}</span>
      <span role="img" aria-label={`${skips} skipped`}><SkipIcon />{skips}</span>
    </span>
  );
}

/** Cards left out of all the cards. Every guessed card is a point, so the total is what's left plus this round's points. */
export function DeckCount({ room }: { room: GameRoom }) {
  const { cardsLeft } = room.turn;
  const { A, B } = room.scores[room.round - 1]!;
  const total = cardsLeft + A + B;
  return (
    <span className="counts">
      <span role="img" aria-label={`${cardsLeft} of ${countCards(total)} left`}><CardsIcon />{cardsLeft}/{total}</span>
    </span>
  );
}

/** A team in clue order, without the current or next clue giver. */
export function Teammates({ room, playerId, team }: { room: GameRoom; playerId: PlayerId; team: Team }) {
  const { clueGiver } = room.turn;
  const names = battingOrder(room.players, team)
    .filter((id) => id !== clueGiver)
    .map((id) => shownName(id, room.players[id]!.name, playerId));
  return <p className="teammates"><PeopleIcon role="img" aria-label="Teammates" /><span>{names.join(", ")}</span></p>;
}

export function ClueRule({ room }: { room: GameRoom }) {
  return <p className="clue-rule">{clueRule(room)}</p>;
}

function clueRule(room: GameRoom): ReactNode {
  const { name, clueRule } = roundText(room.settings.rounds[room.round - 1]!);
  return <><strong>{name}:</strong> {clueRule}</>;
}
