import { describe, expect, it } from "vitest";
import type { Game, GameResult } from "./game";
import { setScored } from "./recap";
import { takeSeatBack } from "./seat";
import { newGame, noShuffle, saveAndLoad, unwrap } from "./testGame";
import { endTurn, gotIt, skipCard, skipPlayer, startTurn } from "./turn";
import { undoTap } from "./undo";

const START = 1_000_000;
const load = (result: GameResult) => saveAndLoad(unwrap(result));

/** p3 gives clues for team B with cards c1, c2..., taps, and then time runs out unless the round ends. */
function turn(taps: ("got" | "skip" | "undo")[], cardCount = 4, round = 1): Game {
  let game = load(startTurn(newGame(cardCount, { round }), "p3", START));
  for (const tap of taps) {
    const { step } = game.room.turn;
    game = load(
      tap === "got" ? gotIt(game, "p3", step, START, noShuffle)
      : tap === "skip" ? skipCard(game, "p3", step, START)
      : undoTap(game, "p3", step, START),
    );
  }
  return game.room.screen === "turn" ? load(endTurn(game, "p1", START + 60_000)) : game;
}
const set = (game: Game, cardId: string, scored: boolean, id = "p3") => setScored(game, id, cardId, scored, noShuffle);
const ids = (cards?: { id: string }[] | null) => (cards ?? []).map(({ id }) => id);
const allCards = ({ deck }: Game) =>
  [...(deck.order ?? []), ...(deck.guessed?.A ?? []), ...(deck.guessed?.B ?? [])].sort();

describe("after a turn", () => {
  it("lists guessed cards for everyone, and the others only for the clue giver", () => {
    const game = turn(["got", "skip", "got"]); // c4 is on screen when time runs out
    expect(ids(game.room.lastTurn!.cards)).toEqual(["c1", "c3"]);
    expect(game.recap!.playerId).toBe("p3");
    expect(ids(game.recap!.cards)).toEqual(["c2", "c4"]);
    expect(JSON.stringify(game.room)).not.toMatch(/card [24]/);
  });

  it("lists a card once: not if its skip was undone, or if it was guessed later", () => {
    expect(ids(turn(["skip", "undo", "got", "got"]).recap!.cards)).toEqual(["c3"]);
    const later = turn(["skip", "got", "got", "skip", "got"]); // c2, c3, then c4 skipped and c1 guessed
    expect(ids(later.room.lastTurn!.cards)).toEqual(["c2", "c3", "c1"]);
    expect(ids(later.recap!.cards)).toEqual(["c4"]);
    expect(ids(turn([]).room.lastTurn!.cards)).toEqual([]);
  });

  it("takes a point back and counts it again, as often as needed", () => {
    const game = turn(["got", "got"]);
    const without = load(set(game, "c1", false));
    expect(without.room.scores[0]).toEqual({ A: 0, B: 1 });
    expect(without.room.lastTurn!.points).toBe(1);
    expect(without.room.turn.cardsLeft).toBe(3);
    expect(without.deck.order!.at(-1)).toBe("c1");
    expect(allCards(without)).toEqual(["c1", "c2", "c3", "c4"]);

    const again = load(set(without, "c1", true));
    expect(again.room.scores).toEqual(game.room.scores);
    expect(again.room.lastTurn).toEqual(game.room.lastTurn);
    expect(again.deck.order).toEqual(game.deck.order);
    expect(allCards(again)).toEqual(allCards(game));
  });

  it("counts a skipped card, and then everyone sees it", () => {
    const game = load(set(turn(["skip"]), "c1", true));
    expect(game.room.scores[0]).toEqual({ A: 0, B: 1 });
    expect(game.room.lastTurn!.cards).toEqual([{ id: "c1", title: "card 1", scored: true }]);
    expect(game.deck.order).not.toContain("c1");
  });

  it("says no to anyone else, repeated taps, other cards, and once the next turn starts", () => {
    const game = turn(["got"]);
    expect(set(game, "c1", false, "p4")).toEqual({ ok: false, error: "not_your_turn" });
    expect(set(game, "c1", true)).toEqual({ ok: false, error: "stale_tap" });
    expect(set(game, "c4", true)).toEqual({ ok: false, error: "stale_tap" });
    const next = load(startTurn(game, "p1", START + 70_000));
    expect(set(next, "c1", false)).toEqual({ ok: false, error: "wrong_screen" });
    expect(next.recap).toBeUndefined();
    expect(next.room.lastTurn!.cards).toBeUndefined();
  });
});

describe("around the end of a round", () => {
  it.each([[1, "between_rounds"], [3, "results"]])("reopens round %i, and can end it again", (round, screen) => {
    const over = turn(["got", "got"], 2, round);
    expect(over.room.screen).toBe(screen);
    const open = load(set(over, "c1", false));
    expect(open.room).toMatchObject({ screen: "between_turns", round, roundStarter: "B" });
    expect(open.room.turn).toMatchObject({ clueGiver: "p1", cardsLeft: 1 });
    expect(open.room.scores[round - 1]).toEqual({ A: 0, B: 1 });
    expect(open.room.lastRoundCards).toBeUndefined();
    expect(allCards(open)).toEqual(["c1", "c2"]);

    // Either the clue giver changes their mind, or the other team gets it.
    expect(load(set(open, "c1", true)).room).toMatchObject({ screen, scores: over.room.scores });
    const played = load(startTurn(open, "p1", START));
    const done = load(gotIt(played, "p1", played.room.turn.step, START, noShuffle));
    expect(done.room.screen).toBe(screen);
    expect(done.room.scores[round - 1]).toEqual({ A: 1, B: 1 });
    expect(done.room.lastRoundCards).toEqual({ A: ["card 1"], B: ["card 2"] });
  });

  it("ends the round when the last card counts after all", () => {
    const game = load(set(turn(["got"], 2), "c2", true));
    expect(game.room).toMatchObject({ screen: "between_rounds", round: 2, scores: [{ B: 2 }, {}, {}] });
    expect(game.deck.order).toHaveLength(2);
  });

  it("still works after someone is skipped, and Undo stops working once a card changes", () => {
    const over = turn(["got", "got"], 2);
    const skipped = load(skipPlayer(over, "p1", over.room.turn.clueGiver));
    expect(load(set(skipped, "c2", false)).room.screen).toBe("between_turns");
    const changed = load(set(over, "c2", false));
    expect(undoTap(changed, "p3", changed.room.turn.step, START).ok).toBe(false);
  });

  it("keeps the turn's skipped cards when Undo reopens it", () => {
    const over = turn(["skip", "got", "got"], 2);
    const back = load(undoTap(over, "p3", over.room.turn.step, START));
    expect(back.recap).toBeUndefined();
    expect(back.room.lastTurn?.cards).toBeUndefined();
    expect(ids(load(endTurn(back, "p1", START + 60_000)).recap!.cards)).toEqual(["c1"]);
  });
});

it("moves with a player who gets their place back", () => {
  const moved = takeSeatBack({ ...turn(["got", "skip"]), seatKeys: { p3: "key" } }, "new", "key")!;
  expect(moved.recap!.playerId).toBe("new");
  expect(set(moved, "c2", true, "new").ok).toBe(true);
});
