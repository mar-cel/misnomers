import { type GameRoom, leader, type Team, totalScores } from "@misnomers/shared";
import { TopBar } from "./GameParts";
import { ROUND_TEXT } from "./roundText";

interface Props {
  room: GameRoom;
  team: Team;
  onNewGame: () => void;
}

export function ResultsScreen({ room, team, onNewGame }: Props) {
  const totals = totalScores(room);
  const winner = leader(room);
  const high = Math.max(totals.A, totals.B);
  const low = Math.min(totals.A, totals.B);
  return (
    <main>
      <TopBar title="Game over" help="results" team={team} />
      <div className="headline results">
        <h1>{winner === "tie" ? "It's a tie" : `Team ${winner} wins`}</h1>
        <p>{high} to {low}</p>
      </div>
      <table>
        <thead>
          <tr><th scope="col">Round</th><th scope="col">Team A</th><th scope="col">Team B</th></tr>
        </thead>
        <tbody>
          {room.scores.map((score, i) => (
            <tr key={i}>
              <th scope="row">{i + 1}. {ROUND_TEXT[room.settings.rounds[i]!].name}</th>
              <td>{score.A}</td>
              <td>{score.B}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr><th scope="row">Total</th><td>{totals.A}</td><td>{totals.B}</td></tr>
        </tfoot>
      </table>
      <div className="bottom">
        <button type="button" className="primary" onClick={onNewGame}>New game</button>
      </div>
    </main>
  );
}
