import { type GameRoom, totalScores } from "@misnomers/shared";
import { ROUND_TEXT } from "./roundText";

// Small pieces that several game screens share.

export function TopBar({ title, detail }: { title: string; detail?: string }) {
  return (
    <header className="top-bar">
      <strong>{title}</strong>
      {detail && <span>{detail}</span>}
    </header>
  );
}

export function wordsLeft(room: GameRoom): string {
  const count = room.turn.wordsLeft;
  return `${count} ${count === 1 ? "word" : "words"} left`;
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
  const round = room.settings.rounds[room.round - 1]!;
  return (
    <p className="clue-rule"><strong>Clue rule:</strong> {ROUND_TEXT[round].clueRule}</p>
  );
}
