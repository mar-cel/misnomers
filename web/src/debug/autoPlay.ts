import { type GameRoom, isVoting, otherTeam, totalScores } from "@misnomers/shared";
import type { RoomService } from "../roomService";

export type Goal = "round_end" | "last_card" | "results" | "tie";

type Phone = Pick<RoomService, "playerId" | "findRoom" | "openGame">;

const CHECK_MS = 250;

/** Taps for the fake players until the game reaches the goal. Uses the same taps as a real game. */
export async function playTo(goal: Goal, phones: Phone[], code: string): Promise<void> {
  let tapped = false;
  for (;;) {
    const room = (await phones[0]!.findRoom(code)) as GameRoom;
    if (room.screen === "results" || isReached(goal, room, tapped)) return;

    if (isVoting(room)) {
      await new Promise((resolve) => setTimeout(resolve, CHECK_MS)); // You're voting, or time will run out.
      continue;
    }

    const { clueGiver, step } = room.turn;
    const phone = phones.find(({ playerId }) => playerId === clueGiver);
    if (!phone) throw new Error(`It's ${room.players[clueGiver]!.name}'s turn, on their own phone.`);
    const game = phone.openGame(code);

    if (room.screen !== "turn") {
      await game.startTurn();
    } else if (isTimeUp(room, game.serverNow())) {
      await game.endTurn();
    } else if (goal === "tie" && hasHalf(room)) {
      await new Promise((resolve) => setTimeout(resolve, CHECK_MS)); // Lets this turn run out.
    } else {
      await game.gotIt(step);
    }
    tapped = true;
  }
}

function isReached(goal: Goal, room: GameRoom, tapped: boolean): boolean {
  if (goal === "round_end") return tapped && room.screen === "between_rounds";
  if (goal !== "last_card") return false;
  return (
    room.round === room.settings.rounds.length && room.screen === "turn" && room.turn.cardsLeft === 1
  );
}

/** For a tie, a team stops at half of all the points, unless the other team is already past that. */
function hasHalf(room: GameRoom): boolean {
  const totals = totalScores(room);
  const { A, B } = room.scores[room.round - 1]!;
  const deckSize = A + B + room.turn.cardsLeft;
  const half = (deckSize * room.settings.rounds.length) / 2;
  const { team } = room.players[room.turn.clueGiver]!;
  return totals[team] >= half && totals[otherTeam(team)] < half;
}

function isTimeUp(room: GameRoom, now: number): boolean {
  return now >= (room.turn.startedAt ?? 0) + room.settings.turnSeconds * 1000;
}
