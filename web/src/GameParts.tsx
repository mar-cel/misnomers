import { type Animal, battingOrder, type GameRoom, type PlayerId, type Team, teamName, totalScores } from "@misnomers/shared";
import type { ReactNode, SVGProps } from "react";
import { ANIMAL_PATHS } from "./animalPaths";
import { HelpButton } from "./HelpButton";
import type { HelpScreen } from "./helpText";
import { ROUND_TEXT } from "./roundText";

// Small pieces that several game screens share.

interface TopBarProps {
  title: string;
  detail?: string;
  help: HelpScreen;
  /** Your own team, so nobody has to remember it. */
  team?: ReactNode;
  /** Set during turns, so the help panel starts with this round's rule. */
  room?: GameRoom;
}

export function TopBar({ title, detail, help, team, room }: TopBarProps) {
  return (
    <header className="top-bar">
      <div>
        <strong>{title}</strong>
        {detail && <span>{detail}</span>}
      </div>
      {team}
      <HelpButton screen={help} clueRule={room && clueRule(room)} />
    </header>
  );
}

/** This phone's own team, for the top bar. NameTeam is the same label, but you can tap it. */
export function MyTeam({ room, playerId }: { room: GameRoom; playerId: PlayerId }) {
  const { team } = room.players[playerId]!;
  return (
    <span className="my-team" data-team={team}>
      <TeamIcon room={room} team={team} label="Your team" />
      <span>{teamName(room, team)}</span>
    </span>
  );
}

/** The team's animal. The label is what screen readers say, like a contentDescription. */
export function TeamIcon({ room, team, label }: { room: GameRoom; team: Team; label?: string }) {
  const animal = room.teamAnimals?.[team];
  const reader = label ? { role: "img", "aria-label": label } : { "aria-hidden": true };
  if (animal) return <AnimalIcon animal={animal} {...reader} />;
  // Two people, for games from before teams had animals.
  return (
    <svg className="team-icon" viewBox="0 0 24 24" {...reader}>
      <circle cx="9" cy="8" r="4" />
      <path d="M1.5 20.5a7.5 7 0 0 1 15 0z" />
      <path d="M15.5 4.3a4 4 0 0 1 0 7.4M18.5 14.3a7 7 0 0 1 4 6.2h-3.6" />
    </svg>
  );
}

export function AnimalIcon({ animal, ...svg }: { animal: Animal } & SVGProps<SVGSVGElement>) {
  return <svg className="team-icon" viewBox="0 0 512 512" {...svg}><path d={ANIMAL_PATHS[animal]} /></svg>;
}

export function cardsLeft(room: GameRoom): string {
  const count = room.turn.cardsLeft;
  return `${count} ${count === 1 ? "card" : "cards"} left`;
}

/** Who guesses for the current or next clue giver. */
export function Guessers({ room, playerId }: { room: GameRoom; playerId: PlayerId }) {
  const { clueGiver } = room.turn;
  const { team } = room.players[clueGiver]!;
  const names = battingOrder(room.players, team)
    .filter((id) => id !== clueGiver)
    .map((id) => (id === playerId ? "you" : room.players[id]!.name));
  return <p className="guessers"><strong>Guessing for {teamName(room, team)}:</strong> {names.join(", ")}</p>;
}

export function ScoreBoard({ room, team }: { room: GameRoom; team: Team }) {
  const totals = totalScores(room);
  const you = (side: Team) => (side === team ? " (you)" : "");
  return (
    <div className="scores">
      <div data-team="A">{teamName(room, "A")}{you("A")} <strong>{totals.A}</strong></div>
      <div data-team="B">{teamName(room, "B")}{you("B")} <strong>{totals.B}</strong></div>
    </div>
  );
}

/** Which cards each team guessed in the round that just ended. */
export function RoundCards({ room, round }: { room: GameRoom; round: number }) {
  const cards = room.lastRoundCards;
  if (!cards) return null; // The game started before we kept these.
  return (
    <section>
      <h2>Cards guessed in round {round}</h2>
      <div className="teams round-cards">
        {(["A", "B"] as const).map((team) => (
          <section key={team} data-team={team} aria-label={`${teamName(room, team)}'s cards`}>
            <h3>{teamName(room, team)}</h3>
            {cards[team]?.length ? (
              <ul>{cards[team].map((title, i) => <li key={i}>{title}</li>)}</ul>
            ) : (
              <p>None</p>
            )}
          </section>
        ))}
      </div>
    </section>
  );
}

export function ClueRule({ room }: { room: GameRoom }) {
  return <p className="clue-rule"><strong>Clue rule:</strong> {clueRule(room)}</p>;
}

function clueRule(room: GameRoom): string {
  return ROUND_TEXT[room.settings.rounds[room.round - 1]!].clueRule;
}
