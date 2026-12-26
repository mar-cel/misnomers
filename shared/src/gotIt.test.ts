import { describe, expect, it } from "vitest";
import { totalScores, type GameRoom } from "./game";
import { newGame, noShuffle, saveAndLoad, unwrap } from "./testGame";
import { endTurn, gotIt, skipCard, startTurn } from "./turn";

const START = 1_000_000;
const TIME_UP = START + 60_000;

const playing = (cardCount = 3, changes: Partial<GameRoom> = {}) =>
  unwrap(startTurn(newGame(cardCount, changes), "p3", START));

describe("gotIt", () => {
  it("scores the card and shows the next one", () => {
    const game = unwrap(gotIt(playing(), "p3", 0, START, noShuffle));
    expect(game.room.scores[0]).toEqual({ A: 0, B: 1 });
    expect(game.room.turn).toMatchObject({ points: 1, step: 1, cardsLeft: 2 });
    expect(game.currentCard?.id).toBe("c2");
    expect(game.deck.order).toEqual(["c3"]);
  });

  it("adds the point to the round being played", () => {
    const game = unwrap(gotIt(playing(3, { round: 2 }), "p3", 0, START, noShuffle));
    expect(game.room.scores).toEqual([{ A: 0, B: 0 }, { A: 0, B: 1 }, { A: 0, B: 0 }]);
  });

  it("counts the same tap only once", () => {
    const game = unwrap(gotIt(playing(), "p3", 0, START, noShuffle));
    expect(gotIt(game, "p3", 0, START, noShuffle)).toEqual({ ok: false, error: "stale_tap" });
  });

  it("only counts for the clue giver, before time is up", () => {
    const tap = (id: string, now: number) => gotIt(playing(), id, 0, now, noShuffle);
    expect(tap("p4", START)).toEqual({ ok: false, error: "not_your_turn" });
    expect(tap("p3", TIME_UP)).toEqual({ ok: false, error: "time_up" });
  });

  it("ends the round on the last card", () => {
    // Saving drops the empty deck, which is what the function will really see.
    const game = unwrap(gotIt(saveAndLoad(playing(1)), "p3", 0, START, noShuffle));
    expect(game.room).toMatchObject({
      screen: "between_rounds",
      round: 2,
      lastTurn: { clueGiver: "p3", points: 1 },
      turn: { clueGiver: "p1", step: 1 },
    });
  });

  it("shows which team guessed which cards only when the round ends", () => {
    let game = saveAndLoad(unwrap(gotIt(playing(), "p3", 0, START, noShuffle)));
    game = saveAndLoad(unwrap(skipCard(game, "p3", 1, START)));
    game = saveAndLoad(unwrap(endTurn(game, "p1", TIME_UP)));
    game = saveAndLoad(unwrap(startTurn(game, "p1", TIME_UP)));
    expect(game.room.lastRoundCards).toBeUndefined();

    game = saveAndLoad(unwrap(gotIt(game, "p1", 2, TIME_UP, noShuffle)));
    expect(game.room.lastRoundCards).toBeUndefined();
    game = unwrap(gotIt(game, "p1", 3, TIME_UP, noShuffle));
    expect(game.room.lastRoundCards).toEqual({ A: ["card 2", "card 3"], B: ["card 1"] });
    expect(game.deck.guessed).toBeUndefined();
  });

  it("does not change the game passed in", () => {
    const game = playing();
    const before = structuredClone(game);
    gotIt(game, "p3", 0, START, noShuffle);
    expect(game).toEqual(before);
  });

  it("plays a whole game, two cards a turn", () => {
    let game = newGame(5);
    let turns = 0;
    while (game.room.screen !== "results") {
      if (++turns > 50) throw new Error("The game never ends");
      const { clueGiver } = game.room.turn;
      game = saveAndLoad(unwrap(startTurn(game, clueGiver, START)));
      for (let i = 0; i < 2 && game.room.screen === "turn"; i++) {
        game = saveAndLoad(unwrap(gotIt(game, clueGiver, game.room.turn.step, START, Math.random)));
      }
      if (game.room.screen === "turn") {
        game = saveAndLoad(unwrap(endTurn(game, "p1", TIME_UP)));
      }
    }
    // The results show the last round's cards, matching its score.
    const last = game.room.scores[2]!;
    const { A: cardsA = [], B: cardsB = [] } = game.room.lastRoundCards!;
    expect([cardsA.length, cardsB.length]).toEqual([last.A, last.B]);
    expect(new Set([...cardsA, ...cardsB]).size).toBe(5);

    const { A, B } = totalScores(game.room);
    expect(A + B).toBe(15); // 5 cards, 3 rounds
    expect(turns).toBe(9);
  });
});
