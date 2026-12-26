import { battingOrder, type GameRoom, type PlayerId, type Team, totalScores } from "@misnomers/shared";
import { HelpButton } from "./HelpButton";
import type { HelpScreen } from "./helpText";
import { ROUND_TEXT } from "./roundText";

// Small pieces that several game screens share.

interface TopBarProps {
  title: string;
  detail?: string;
  help: HelpScreen;
  /** Your own team, so nobody has to remember it. */
  team?: Team;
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
      {team && <span className="my-team" data-team={team}>You're Team {team}</span>}
      <HelpButton screen={help} clueRule={room && clueRule(room)} />
    </header>
  );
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
  return <p className="guessers"><strong>Guessing for Team {team}:</strong> {names.join(", ")}</p>;
}

export function ScoreBoard({ room, team }: { room: GameRoom; team: Team }) {
  const totals = totalScores(room);
  const you = (side: Team) => (side === team ? " (you)" : "");
  return (
    <div className="scores">
      <div data-team="A">Team A{you("A")} <strong>{totals.A}</strong></div>
      <div data-team="B">Team B{you("B")} <strong>{totals.B}</strong></div>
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
          <section key={team} data-team={team} aria-label={`Team ${team}'s cards`}>
            <h3>Team {team}</h3>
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
