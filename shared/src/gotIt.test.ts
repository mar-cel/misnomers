import { describe, expect, it } from "vitest";
import { totalScores, type GameRoom } from "./game";
import { newGame, noShuffle, saveAndLoad, unwrap } from "./testGame";
import { endTurn, gotIt, startTurn } from "./turn";

const START = 1_000_000;
const TIME_UP = START + 60_000;

const playing = (wordCount = 3, changes: Partial<GameRoom> = {}) =>
  unwrap(startTurn(newGame(wordCount, changes), "p3", START));

// Remove `.skip` once gotIt is written.
describe.skip("gotIt", () => {
  it("scores the word and shows the next one", () => {
    const game = unwrap(gotIt(playing(), "p3", 0, START, noShuffle));
    expect(game.room.scores[0]).toEqual({ A: 0, B: 1 });
    expect(game.room.turn).toMatchObject({ points: 1, step: 1, wordsLeft: 2 });
    expect(game.currentWord?.id).toBe("w2");
    expect(game.deck.order).toEqual(["w3"]);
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

  it("ends the round on the last word", () => {
    // Saving drops the empty deck, which is what the function will really see.
    const game = unwrap(gotIt(saveAndLoad(playing(1)), "p3", 0, START, noShuffle));
    expect(game.room).toMatchObject({
      screen: "between_rounds",
      round: 2,
      lastTurn: { clueGiver: "p3", points: 1 },
      turn: { clueGiver: "p1", step: 1 },
    });
  });

  it("does not change the game passed in", () => {
    const game = playing();
    const before = structuredClone(game);
    gotIt(game, "p3", 0, START, noShuffle);
    expect(game).toEqual(before);
  });

  it("plays a whole game, two words a turn", () => {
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
    const { A, B } = totalScores(game.room);
    expect(A + B).toBe(15); // 5 words, 3 rounds
    expect(turns).toBe(9);
  });
});
