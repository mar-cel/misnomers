import { type GameRoom, leader, totalScores } from "@misnomers/shared";
import { useState } from "react";
import { ConfirmDialog } from "./ConfirmDialog";
import { RoundCards, TopBar } from "./GameParts";
import type { GameService } from "./gameService";
import { ROUND_TEXT } from "./roundText";

interface Props {
  service: GameService;
  room: GameRoom;
  onNewGame: () => void;
}

export function ResultsScreen({ service, room, onNewGame }: Props) {
  const [confirming, setConfirming] = useState(false);
  const { team } = room.players[service.playerId]!;
  const totals = totalScores(room);
  const winner = leader(room);
  const high = Math.max(totals.A, totals.B);
  const low = Math.min(totals.A, totals.B);
  return (
    <main>
      <TopBar title="Game over" help="results" team={team} />
      <div
        className={`headline results ${winner === "tie" ? "tie" : "solid"}`}
        data-team={winner === "tie" ? undefined : winner}
      >
        <h1>{winner === "tie" ? "It's a tie" : `Team ${winner} wins`}</h1>
        <p>{high} to {low}</p>
      </div>
      <table>
        <thead>
          <tr><th scope="col">Round</th><th scope="col" data-team="A">Team A</th><th scope="col" data-team="B">Team B</th></tr>
        </thead>
        <tbody>
          {room.scores.map((score, i) => (
            <tr key={i}>
              <th scope="row">{i + 1}. {ROUND_TEXT[room.settings.rounds[i]!].name}</th>
              <td data-team="A">{score.A}</td>
              <td data-team="B">{score.B}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr><th scope="row">Total</th><td data-team="A">{totals.A}</td><td data-team="B">{totals.B}</td></tr>
        </tfoot>
      </table>
      <RoundCards room={room} round={room.round} />
      <div className="bottom sticky">
        <button type="button" className="primary" onClick={() => setConfirming(true)}>Play again</button>
        <button type="button" onClick={onNewGame}>New game</button>
      </div>
      {confirming && (
        <ConfirmDialog
          title="Play again with this group?"
          text="Everyone leaves the results and writes new cards. Teams stay the same."
          cancelLabel="Not yet"
          confirmLabel="Play again"
          onConfirm={() => service.playAgain()}
          onClose={() => setConfirming(false)}
        />
      )}
    </main>
  );
}
