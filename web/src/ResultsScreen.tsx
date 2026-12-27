import { type GameRoom, hasVoted, isVoting, leader, otherTeam, type Team, teamName } from "@misnomers/shared";
import { useState } from "react";
import { ConfirmDialog } from "./ConfirmDialog";
import { TeamIcon, TopBar } from "./GameParts";
import type { GameService } from "./gameService";
import { scrollToMiddle } from "./motion";
import { Confetti, Slime } from "./ResultEffects";
import { ROUND_TEXT } from "./roundText";
import { TeamCards } from "./TeamCards";
import { TurnRecap } from "./TurnRecap";
import { UndoLastCard } from "./UndoLastCard";
import { VoteStatus } from "./VoteStatus";

interface Props {
  service: GameService;
  room: GameRoom;
  onLeave: () => Promise<void>;
}

export function ResultsScreen({ service, room, onLeave }: Props) {
  const [confirming, setConfirming] = useState<"play_again" | "leave">();
  const close = () => setConfirming(undefined);
  const { team } = room.players[service.playerId]!;
  const voting = isVoting(room);
  const teams = [team, otherTeam(team)]; // yours first, as in the cards
  return (
    <main className="results">
      {!voting && leader(room) === team && <Confetti />}
      {!voting && leader(room) === otherTeam(team) && <Slime />}
      <TopBar title="Game over" help="results" room={room} />
      <h1 className="outcome">{outcome(leader(room), team, voting)}</h1>
      <h2 className="section-title">Standings</h2>
      <TeamCards service={service} room={room} />
      <TurnRecap service={service} room={room} />
      <table>
        <thead>
          <tr>
            <th scope="col" aria-label="Round" />
            {teams.map((side) => <th key={side} scope="col" data-team={side}><TeamIcon room={room} team={side} label={teamName(room, side)} /></th>)}
          </tr>
        </thead>
        <tbody>
          {room.scores.map((score, i) => (
            <tr key={i}>
              <th scope="row">{ROUND_TEXT[room.settings.rounds[i]!].name}</th>
              {teams.map((side) => <td key={side} data-team={side}>{score[side]}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="bottom sticky">
        <UndoLastCard service={service} room={room} />
        {voting
          ? <VoteOrWait room={room} playerId={service.playerId} />
          : <button type="button" className="primary" onClick={() => setConfirming("play_again")}>Play again</button>}
        {!voting && <button type="button" onClick={() => setConfirming("leave")}>Leave room</button>}
      </div>
      {confirming === "play_again" && (
        <ConfirmDialog
          title="Play again with this group?"
          text="Everyone leaves the results and writes new cards. The teams stay the same, and you can shuffle them before the first turn."
          cancelLabel="Not yet"
          confirmLabel="Play again"
          onConfirm={() => service.playAgain()}
          onClose={close}
        />
      )}
      {confirming === "leave" && (
        <ConfirmDialog
          title="Leave this room?"
          text="If the others play again, you can join with the code."
          cancelLabel="Cancel"
          confirmLabel="Leave"
          onConfirm={onLeave}
          onClose={close}
        />
      )}
    </main>
  );
}

/** A vote can still take the last point back, so nobody has won yet. */
function outcome(winner: Team | "tie", team: Team, voting: boolean): string {
  if (winner === "tie") return voting ? "Tie pending..." : "It's a tie";
  if (winner === team) return voting ? "Win pending..." : "You won!";
  return voting ? "Loss pending..." : "You lost";
}

/** Vote brings the card into view, until you've voted on every one. */
function VoteOrWait({ room, playerId }: { room: GameRoom; playerId: string }) {
  if (hasVoted(room, playerId)) return <VoteStatus room={room} />;
  return <button type="button" className="primary" onClick={showOpenVote}>Vote</button>;
}

function showOpenVote() {
  const card = document.querySelector('.recap li:has(.vote):not(:has([aria-pressed="true"]))');
  if (card) scrollToMiddle(card);
}
