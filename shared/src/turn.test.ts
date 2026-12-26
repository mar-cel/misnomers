import { describe, expect, it } from "vitest";
import type { GameRoom } from "./game";
import { newGame, noShuffle, saveAndLoad, unwrap } from "./testGame";
import { endRound, endTurn, nextIfSkipped, skipPlayer, skipCard, startTurn } from "./turn";

const START = 1_000_000;
const TIME_UP = START + 60_000;

const playing = (cardCount = 3, changes: Partial<GameRoom> = {}) =>
  unwrap(startTurn(newGame(cardCount, changes), "p3", START));

describe("startTurn", () => {
  it("gives the clue giver the top card and starts the timer", () => {
    const game = playing();
    expect(game.currentCard).toEqual({ id: "c1", title: "card 1" });
    expect(game.deck.order).toEqual(["c2", "c3"]);
    expect(game.room).toMatchObject({ screen: "turn", turn: { startedAt: START, cardsLeft: 3 } });
  });

  it("only works for the next clue giver", () => {
    expect(startTurn(newGame(), "p1", START)).toEqual({ ok: false, error: "not_your_turn" });
  });

  it("ignores a second tap, so the timer can't restart", () => {
    expect(startTurn(playing(), "p3", START + 5000)).toEqual({ ok: false, error: "wrong_screen" });
  });
});

describe("skipCard", () => {
  it("sends the card to the bottom without changing the score", () => {
    const game = unwrap(skipCard(playing(), "p3", 0, START));
    expect(game.currentCard?.id).toBe("c2");
    expect(game.deck.order).toEqual(["c3", "c1"]);
    expect(game.room.turn).toMatchObject({ step: 1, points: 0, cardsLeft: 3 });
  });

  it("shows the same card again when it's the only one left", () => {
    const game = unwrap(skipCard(saveAndLoad(playing(1)), "p3", 0, START));
    expect(game.currentCard?.id).toBe("c1");
  });

  it("refuses taps that shouldn't count", () => {
    const skip = (id: string, step: number, now: number) => skipCard(playing(), id, step, now);
    expect(skip("p4", 0, START)).toEqual({ ok: false, error: "not_your_turn" });
    expect(skip("p3", 0, TIME_UP)).toEqual({ ok: false, error: "time_up" });
    expect(skipCard(newGame(), "p3", 0, START)).toEqual({ ok: false, error: "wrong_screen" });
  });

  it("counts the same tap only once", () => {
    const game = unwrap(skipCard(playing(), "p3", 0, START));
    expect(skipCard(game, "p3", 0, START)).toEqual({ ok: false, error: "stale_tap" });
  });
});

describe("endTurn", () => {
  it("returns the unfinished card and passes to the other team", () => {
    const game = unwrap(endTurn(playing(), "p1", TIME_UP));
    expect(game.currentCard).toBeNull();
    expect(game.deck.order).toEqual(["c2", "c3", "c1"]);
    expect(game.room).toMatchObject({
      screen: "between_turns",
      lastTurn: { clueGiver: "p3", points: 0 },
      turn: { clueGiver: "p1", startedAt: null, cardsLeft: 3 },
    });
  });

  it("waits until time is really up", () => {
    expect(endTurn(playing(), "p1", TIME_UP - 1)).toEqual({ ok: false, error: "time_left" });
  });

  it("ends the turn once, however many phones report it", () => {
    const game = unwrap(endTurn(playing(), "p1", TIME_UP));
    expect(endTurn(game, "p2", TIME_UP)).toEqual({ ok: false, error: "wrong_screen" });
  });

  it("ignores someone who isn't in the game", () => {
    expect(endTurn(playing(), "stranger", TIME_UP)).toEqual({ ok: false, error: "not_in_game" });
  });

  it("follows the batting order and repeats it", () => {
    let game = newGame();
    const clueGivers = [];
    for (let i = 0; i < 5; i++) {
      const { clueGiver } = game.room.turn;
      clueGivers.push(clueGiver);
      game = saveAndLoad(unwrap(startTurn(game, clueGiver, START)));
      game = saveAndLoad(unwrap(endTurn(game, "p1", TIME_UP)));
    }
    expect(clueGivers).toEqual(["p3", "p1", "p4", "p2", "p3"]);
  });
});

describe("skipPlayer", () => {
  it("moves to the next player on the same team", () => {
    expect(unwrap(skipPlayer(newGame(), "p1", "p3")).room.turn.clueGiver).toBe("p4");
  });

  it("matches who nextIfSkipped names, also at the end of the order", () => {
    const atStart = newGame();
    expect(nextIfSkipped(atStart.room)).toBe("p4");
    const atEnd = unwrap(skipPlayer(atStart, "p1", "p3"));
    expect(nextIfSkipped(atEnd.room)).toBe("p3");
  });

  it("skips one player when two people tap at once", () => {
    const game = unwrap(skipPlayer(newGame(), "p1", "p3"));
    expect(skipPlayer(game, "p2", "p3")).toEqual({ ok: false, error: "stale_tap" });
  });

  it("can't interrupt a turn", () => {
    expect(skipPlayer(playing(), "p1", "p3")).toEqual({ ok: false, error: "wrong_screen" });
  });
});

describe("endRound", () => {
  it("reshuffles every card and shows the next round", () => {
    const game = endRound({ ...playing(), deck: { ...playing().deck, order: [] } }, noShuffle);
    expect(game.deck.order).toEqual(["c1", "c2", "c3"]);
    expect(game.currentCard).toBeNull();
    expect(game.room).toMatchObject({ screen: "between_rounds", round: 2, turn: { cardsLeft: 3 } });
  });

  it("lets the team with fewer points start", () => {
    const scores = [{ A: 1, B: 2 }, { A: 0, B: 0 }, { A: 0, B: 0 }];
    expect(endRound(playing(3, { scores }), noShuffle).room.turn.clueGiver).toBe("p1");
  });

  it("carries on the batting order across rounds", () => {
    const scores = [{ A: 2, B: 1 }, { A: 0, B: 0 }, { A: 0, B: 0 }];
    // p3 just played, so B's next clue giver is p4.
    expect(endRound(playing(3, { scores }), noShuffle).room.turn.clueGiver).toBe("p4");
  });

  it.each([
    ["A", "B"],
    ["B", "A"],
  ] as const)("on a tie, if %s started the last round, %s starts", (last, next) => {
    const { room } = endRound(playing(3, { roundStarter: last }), noShuffle);
    expect(room.roundStarter).toBe(next);
  });

  it("shows the results after the last round", () => {
    const { room } = endRound(playing(3, { round: 3 }), noShuffle);
    expect(room).toMatchObject({ screen: "results", round: 3 });
  });
});
