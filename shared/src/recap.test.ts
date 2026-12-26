import { describe, expect, it } from "vitest";
import type { Game, GameResult } from "./game";
import { countCard, removePoint } from "./recap";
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
const count = (game: Game, cardId: string, id = "p3") => countCard(game, id, cardId, noShuffle);
const remove = (game: Game, cardId: string) => saveAndLoad(removePoint(game, cardId));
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

  it("takes a point away and returns the card to the deck", () => {
    const game = remove(turn(["got", "got"]), "c1");
    expect(game.room.scores[0]).toEqual({ A: 0, B: 1 });
    expect(game.room.lastTurn!.points).toBe(1);
    expect(game.room.turn.cardsLeft).toBe(3);
    expect(game.deck.order!.at(-1)).toBe("c1");
    expect(allCards(game)).toEqual(["c1", "c2", "c3", "c4"]);
  });

  it("counts a skipped card, and then everyone sees it", () => {
    const game = load(count(turn(["skip"]), "c1"));
    expect(game.room.scores[0]).toEqual({ A: 0, B: 1 });
    expect(game.room.lastTurn!.cards).toEqual([{ id: "c1", title: "card 1", scored: true }]);
    expect(game.deck.order).not.toContain("c1");
  });

  it("says no to anyone else, repeated taps, other cards, and once the next turn starts", () => {
    const game = turn(["got"]); // c2 is on screen when time runs out
    expect(count(game, "c2", "p4")).toEqual({ ok: false, error: "not_your_turn" });
    expect(count(load(count(game, "c2")), "c2")).toEqual({ ok: false, error: "stale_tap" });
    expect(count(game, "c1")).toEqual({ ok: false, error: "stale_tap" });
    expect(count(game, "c4")).toEqual({ ok: false, error: "stale_tap" });
    const next = load(startTurn(game, "p1", START + 70_000));
    expect(count(next, "c2")).toEqual({ ok: false, error: "wrong_screen" });
    expect(next.recap).toBeUndefined();
    expect(next.room.lastTurn!.cards).toBeUndefined();
  });
});

describe("around the end of a round", () => {
  it.each([[1, "between_rounds"], [3, "results"]])("reopens round %i, and can end it again", (round, screen) => {
    const over = turn(["got", "got"], 2, round);
    expect(over.room.screen).toBe(screen);
    const open = remove(over, "c1");
    expect(open.room).toMatchObject({ screen: "between_turns", round, roundStarter: "B" });
    expect(open.room.turn).toMatchObject({ clueGiver: "p1", cardsLeft: 1 });
    expect(open.room.scores[round - 1]).toEqual({ A: 0, B: 1 });
    expect(open.room.lastRoundCards).toBeUndefined();
    expect(allCards(open)).toEqual(["c1", "c2"]);

    const played = load(startTurn(open, "p1", START));
    const done = load(gotIt(played, "p1", played.room.turn.step, START, noShuffle));
    expect(done.room.screen).toBe(screen);
    expect(done.room.scores[round - 1]).toEqual({ A: 1, B: 1 });
    expect(done.room.lastRoundCards).toEqual({ A: ["card 1"], B: ["card 2"] });
  });

  it("ends the round when the last card counts after all", () => {
    const game = load(count(turn(["got"], 2), "c2"));
    expect(game.room).toMatchObject({ screen: "between_rounds", round: 2, scores: [{ B: 2 }, {}, {}] });
    expect(game.deck.order).toHaveLength(2);
  });

  it("still works after someone is skipped, and Undo stops working once a card changes", () => {
    const over = turn(["got", "got"], 2);
    const skipped = load(skipPlayer(over, "p1", over.room.turn.clueGiver));
    expect(remove(skipped, "c2").room.screen).toBe("between_turns");
    const changed = remove(over, "c2");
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
  expect(count(moved, "c2", "new").ok).toBe(true);
});
