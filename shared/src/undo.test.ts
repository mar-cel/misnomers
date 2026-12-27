import { describe, expect, it } from "vitest";
import type { Game, GameResult } from "./game";
import { playAgain } from "./playAgain";
import { takeSeatBack } from "./seat";
import { newGame, noShuffle, saveAndLoad, unwrap } from "./testGame";
import { endTurn, gotIt, skipCard, skipPlayer, startTurn } from "./turn";
import { canUndo, undoTap } from "./undo";

const START = 1_000_000;
const load = (result: GameResult) => saveAndLoad(unwrap(result));

// p3 gives clues for team B, with cards c1, c2, c3.
const playing = (cardCount = 3, round = 1, vetoes = false) => {
  const settings = { ...newGame().room.settings, vetoes };
  return load(startTurn(newGame(cardCount, { round, settings }), "p3", START));
};
const tap = (game: Game, action: "got" | "skip") => {
  const { step, clueGiver } = game.room.turn;
  return load(action === "got" ? gotIt(game, clueGiver, step, START + 5000, noShuffle) : skipCard(game, clueGiver, step, START + 5000));
};
const undo = (game: Game, id = "p3", now = START + 9000) => undoTap(game, id, game.room.turn.step, now);

/** Everything that matters for play. Step never goes back, so old taps can't count. */
const state = ({ room, currentCard, deck }: Game) => ({
  screen: room.screen,
  round: room.round,
  scores: room.scores,
  playerPoints: room.points,
  points: room.turn.points,
  cardsLeft: room.turn.cardsLeft,
  nextUp: room.nextUp,
  currentCard,
  order: deck.order ?? [],
  guessed: deck.guessed ?? {},
});

describe("during the turn", () => {
  it.each(["got", "skip"] as const)("puts everything back after %s", (action) => {
    for (const before of [playing(), tap(playing(), "got"), tap(playing(), "skip")]) {
      if (action === "got" && !before.deck.order) continue;
      const after = load(undo(tap(before, action)));
      expect(state(after)).toEqual(state(before));
      expect(after.room.turn.step).toBe(before.room.turn.step + 2);
      expect(after.room.turn.startedAt).toBe(START); // the timer keeps running
    }
  });

  it("goes back only one tap, and only for the clue giver", () => {
    const game = tap(tap(playing(), "got"), "skip");
    expect(undo(game, "p4")).toEqual({ ok: false, error: "not_your_turn" });
    const once = load(undo(game));
    expect(canUndo(once.room, "p3")).toBe(false);
    expect(undo(once)).toEqual({ ok: false, error: "stale_tap" });
  });

  it("doesn't work before the first tap, twice for one tap, or after time is up", () => {
    expect(undo(playing())).toEqual({ ok: false, error: "stale_tap" });
    const game = tap(playing(), "got");
    expect(undoTap(game, "p3", 0, START)).toEqual({ ok: false, error: "stale_tap" });
    expect(undo(game, "p3", START + 60_000)).toEqual({ ok: false, error: "time_up" });
    const over = load(endTurn(game, "p1", START + 60_000));
    expect(canUndo(over.room, "p3")).toBe(false);
    expect(undo(over).ok).toBe(false);
  });
});

describe("after the last card, with vetoes off", () => {
  it.each([[1, "between_rounds"], [3, "results"]])("reopens round %i", (round, screen) => {
    const before = playing(1, round);
    const over = tap(before, "got");
    expect(over.room.screen).toBe(screen);
    expect(canUndo(over.room, "p3")).toBe(true);
    expect(canUndo(over.room, "p1")).toBe(false);

    const after = load(undo(over, "p3", START + 90_000));
    expect(state(after)).toEqual(state(before));
    expect(after.room.lastRoundCards).toBeUndefined();
    expect(after.room.turn.startedAt).toBe(START + 85_000); // 5 seconds were used
    expect(state(tap(after, "got")).screen).toBe(screen);
  });

  it("isn't possible with vetoes on, because a vote can take the point back", () => {
    for (const round of [1, 3]) {
      const over = tap(playing(1, round, true), "got");
      expect(canUndo(over.room, "p3")).toBe(false);
      expect(undo(over)).toEqual({ ok: false, error: "stale_tap" });
    }
  });

  it("isn't possible once the game moves on", () => {
    const over = tap(playing(1), "got");
    const next = over.room.turn.clueGiver;
    expect(undo(load(startTurn(over, next, START + 9000))).ok).toBe(false);
    expect(undo(load(skipPlayer(over, "p1", next))).ok).toBe(false);
    const moved = takeSeatBack({ ...over, seatKeys: { p3: "key" } }, "new", "key")!;
    expect(undo(moved, "new").ok).toBe(false);
    const again = playAgain(tap(playing(1, 3), "got"), "p1");
    expect(again.ok && "undo" in again.lobby).toBe(false);
  });
});

it("puts a guessed card's title in the room, but never a skipped or taken back one", () => {
  const shown = (game: Game) => JSON.stringify(game.room).includes("card 1");
  const got = tap(playing(), "got");
  expect(got.room.turn.lastCard).toEqual({ id: "c1", title: "card 1" });
  expect(shown(tap(playing(), "skip"))).toBe(false);
  expect(shown(tap(got, "skip"))).toBe(false);
  expect(shown(load(undo(got)))).toBe(false);
  expect(load(endTurn(got, "p1", START + 60_000)).room.turn.lastCard).toBeUndefined();
  expect(shown(load(undo(tap(playing(1), "got"))))).toBe(false);
});
