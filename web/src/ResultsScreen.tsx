import { type GameRoom, isVoting, leader, teamName, totalScores } from "@misnomers/shared";
import { useState } from "react";
import { ConfirmDialog } from "./ConfirmDialog";
import { MyTeam, RoundCards, TopBar } from "./GameParts";
import type { GameService } from "./gameService";
import { ROUND_TEXT } from "./roundText";
import { TurnRecap } from "./TurnRecap";
import { UndoLastCard } from "./UndoLastCard";
import { VoteStatus } from "./VoteStatus";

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
      <TopBar title="Game over" help="results" team={<MyTeam room={room} playerId={service.playerId} />} />
      <div
        className={`headline results ${winner === "tie" ? "tie" : "solid"}`}
        data-team={winner === "tie" ? undefined : winner}
      >
        <h1>{winner === "tie" ? "It's a tie" : `${teamName(room, winner)} wins`}</h1>
        <p>{high} to {low}</p>
      </div>
      <table>
        <thead>
          <tr><th scope="col">Round</th><th scope="col" data-team="A">{teamName(room, "A")}</th><th scope="col" data-team="B">{teamName(room, "B")}</th></tr>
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
      <TurnRecap service={service} room={room} />
      <RoundCards room={room} round={room.round} />
      <div className="bottom sticky">
        <UndoLastCard service={service} room={room} />
        {isVoting(room)
          ? <VoteStatus room={room} />
          : <button type="button" className="primary" onClick={() => setConfirming(true)}>Play again</button>}
        <button type="button" onClick={onNewGame}>New game</button>
      </div>
      {confirming && (
        <ConfirmDialog
          title="Play again with this group?"
          text="Everyone leaves the results and writes new cards. You get new random teams."
          cancelLabel="Not yet"
          confirmLabel="Play again"
          onConfirm={() => service.playAgain()}
          onClose={() => setConfirming(false)}
        />
      )}
    </main>
  );
}
