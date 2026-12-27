import { expect, it } from "vitest";
import type { Game } from "./game";
import { type NewEvent, recordEvent, recordVotes, startRecord, toHistory } from "./history";
import { playAgain } from "./playAgain";
import { removePoint } from "./recap";
import { removePlayer } from "./removePlayer";
import { takeSeatBack } from "./seat";
import { lobby, newGame, noShuffle, saveAndLoad, unwrap } from "./testGame";
import { endTurn, gotIt, skipCard, startTurn } from "./turn";
import { undoTap } from "./undo";
import { castVote, claimCard, endVote, vetoCard } from "./veto";

/** Team A is p1, p2 and B is p3, p4. p3 is up first. */
const recorded = (cardCount: number, changes = {}) =>
  startRecord(newGame(cardCount, changes), { room: lobby(4) }, "game1", 1000);

/** Applies a change and records it, saving in between like our function does. */
function apply(game: Game, event: NewEvent, now: number, change: (game: Game) => Game): Game {
  return saveAndLoad(recordEvent(game, change(game), event, now));
}
const start = (game: Game, at: number) =>
  apply(game, { type: "start_turn" }, at, (g) => unwrap(startTurn(g, g.room.turn.clueGiver, at)));
const got = (game: Game, at: number) =>
  apply(game, { type: "got_it" }, at, (g) => unwrap(gotIt(g, g.room.turn.clueGiver, g.room.turn.step, at, noShuffle)));
const skip = (game: Game, at: number) =>
  apply(game, { type: "skip" }, at, (g) => unwrap(skipCard(g, g.room.turn.clueGiver, g.room.turn.step, at)));

const timeUp = (game: Game, at: number) =>
  apply(game, { type: "end_turn" }, at, (g) => unwrap(endTurn(g, "p1", at)));
const voteOver = (game: Game, at: number) =>
  saveAndLoad(recordVotes(game, unwrap(endVote(game, "p1", at, noShuffle)), at));
function voteIn(game: Game, card: string, at: number): Game {
  const claimed = unwrap(claimCard(game, game.room.lastTurn!.clueGiver, card, at - 20_000));
  return voteOver(unwrap(castVote(claimed, "p4", card, "keep", at - 1, noShuffle)), at);
}

it("saves who gave the clues for each tap, and when, without names or titles", () => {
  let game = start(recorded(3), 2000);
  game = got(game, 3000);
  game = skip(game, 4000);
  game = apply(game, { type: "end_turn" }, 62_000, (g) => unwrap(endTurn(g, "p1", 62_000)));
  game = start(game, 70_000);

  const history = toHistory(game)!;
  expect(history).toMatchObject({ id: "game1", startedAt: 1000, cardCount: 3, scores: [{ A: 0, B: 1 }, {}, {}] });
  expect(history.teams).toEqual({ p1: "A", p2: "A", p3: "B", p4: "B" });
  expect(history.finishedAt).toBeUndefined();
  expect(history.events).toEqual([
    { at: 2000, type: "start_turn", round: 1, clueGiver: "p3" },
    { at: 3000, type: "got_it", round: 1, clueGiver: "p3", card: "c1" },
    { at: 4000, type: "skip", round: 1, clueGiver: "p3", card: "c2" },
    { at: 62_000, type: "end_turn", round: 1, clueGiver: "p3", card: "c3" },
    { at: 70_000, type: "start_turn", round: 1, clueGiver: "p1" },
  ]);
  expect(JSON.stringify(history)).not.toMatch(/(Player|card) \d/);
});

it("keeps the tap that was undone, and gives the undo to the round it reopened", () => {
  const settings = { ...newGame().room.settings, vetoes: false }; // else there's no undo after a round
  let game = got(start(recorded(1, { settings }), 2000), 3000);
  expect(game.room.round).toBe(2);
  game = apply(game, { type: "undo" }, 4000, (g) => unwrap(undoTap(g, "p3", g.room.turn.step, 4000)));
  expect(toHistory(game)!.events.slice(1)).toEqual([
    { at: 3000, type: "got_it", round: 1, clueGiver: "p3", card: "c1" },
    { at: 4000, type: "undo", round: 1, clueGiver: "p3", card: "c1" },
  ]);
});

it("gives a card that was voted in to the turn that ended, also when it ends the round", () => {
  const game = voteIn(timeUp(start(recorded(1), 2000), 62_000), "c1", 83_000);
  expect(game.room.round).toBe(2);
  expect(toHistory(game)!.events.at(-1)).toEqual(
    { at: 83_000, type: "score_card", round: 1, clueGiver: "p3", card: "c1" },
  );
});

it("adds cards that were voted out, but not the ones that stayed", () => {
  let game = got(got(start(recorded(2), 2000), 3000), 4000);
  game = unwrap(vetoCard(game, "p1", "c1", 5000));
  game = unwrap(vetoCard(game, "p1", "c2", 5000));
  for (const id of ["p2", "p3", "p4"]) game = unwrap(castVote(game, id, "c1", "veto", 6000, noShuffle));
  for (const id of ["p2", "p3"]) game = unwrap(castVote(game, id, "c2", "keep", 6000, noShuffle));
  const voted = unwrap(castVote(game, "p4", "c2", "keep", 7000, noShuffle));
  const saved = saveAndLoad(recordVotes(game, voted, 7000));
  expect(toHistory(saved)!.events.slice(3)).toEqual([
    { at: 7000, type: "veto", round: 1, clueGiver: "p3", card: "c1" },
  ]);
  expect(recordVotes(saved, saved, 8000)).toBe(saved);

  // A skipped card that stays skipped changed nothing.
  const over = timeUp(start(recorded(2), 2000), 62_000);
  const claimed = unwrap(claimCard(over, "p3", "c1", 62_000));
  const lost = voteOver(unwrap(castVote(claimed, "p1", "c1", "veto", 63_000, noShuffle)), 83_000);
  expect(toHistory(lost)!.events.at(-1)!.type).toBe("end_turn");
});

it("marks when a game finished, and links the next one after Play again", () => {
  const settings = { ...newGame().room.settings, rounds: ["charades" as const] };
  const game = got(start(recorded(1, { settings }), 2000), 3000);
  expect(toHistory(game)).toMatchObject({ finishedAt: 3000 });

  // Voting the last card out reopens the game.
  expect(toHistory(removePoint(game, "c1"))!.finishedAt).toBeUndefined();
  // A card that is voted in can end it too.
  const counted = voteIn(timeUp(start(recorded(1, { settings }), 2000), 62_000), "c1", 83_000);
  expect(toHistory(counted)).toMatchObject({ finishedAt: 83_000 });

  const result = playAgain(game, "p1");
  if (!result.ok) throw new Error(result.error);
  expect(toHistory(startRecord(newGame(), result.lobby, "game2", 5000))).toMatchObject({ previousId: "game1" });
});

it("doesn't keep what people wrote for a custom round", () => {
  const settings = { ...newGame().room.settings, rounds: ["charades" as const, { name: "Humming", rule: "Hum a tune" }] };
  const history = toHistory(recorded(1, { settings }))!;
  expect(history.settings.rounds).toEqual(["charades", "custom"]);
  expect(JSON.stringify(history)).not.toMatch(/hum/i);
});

it("still knows a player who was removed, or who came back with a new sign-in", () => {
  let game: Game = { ...recorded(3), seatKeys: { p3: "key" } };
  // Teams need 2 people to stay, so B gets a third.
  game.room.players.p5 = { name: "Player 5", team: "B", order: 2 };
  game = startRecord(game, { room: lobby(5) }, "game1", 1000);
  game = takeSeatBack(game, "new", "key")!;
  game = apply(game, { type: "remove_player", player: "new" }, 2000, (g) => {
    const result = removePlayer(g, "p1", "new");
    if (!result.ok) throw new Error(result.error);
    return result.saved as Game;
  });
  const { teams, events } = toHistory(game)!;
  expect(teams.p3).toBe("B");
  expect(events).toEqual([{ at: 2000, type: "remove_player", round: 1, clueGiver: "p3", player: "p3" }]);
});

it("leaves a game without a record alone", () => {
  const game = newGame();
  expect(recordEvent(game, game, { type: "skip" }, 0)).toBe(game);
  expect(toHistory(game)).toBeNull();
});
