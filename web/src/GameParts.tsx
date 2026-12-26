import { type GameRoom, totalScores } from "@misnomers/shared";
import { HelpButton } from "./HelpButton";
import type { HelpScreen } from "./helpText";
import { ROUND_TEXT } from "./roundText";

// Small pieces that several game screens share.

interface TopBarProps {
  title: string;
  detail?: string;
  help: HelpScreen;
  /** Set during turns, so the help panel starts with this round's rule. */
  room?: GameRoom;
}

export function TopBar({ title, detail, help, room }: TopBarProps) {
  return (
    <header className="top-bar">
      <strong>{title}</strong>
      {detail && <span>{detail}</span>}
      <HelpButton screen={help} clueRule={room && clueRule(room)} />
    </header>
  );
}

export function cardsLeft(room: GameRoom): string {
  const count = room.turn.cardsLeft;
  return `${count} ${count === 1 ? "card" : "cards"} left`;
}

export function ScoreBoard({ room }: { room: GameRoom }) {
  const totals = totalScores(room);
  return (
    <div className="scores">
      <div>Team A <strong>{totals.A}</strong></div>
      <div>Team B <strong>{totals.B}</strong></div>
    </div>
  );
}

export function ClueRule({ room }: { room: GameRoom }) {
  return <p className="clue-rule"><strong>Clue rule:</strong> {clueRule(room)}</p>;
}

function clueRule(room: GameRoom): string {
  return ROUND_TEXT[room.settings.rounds[room.round - 1]!].clueRule;
}
