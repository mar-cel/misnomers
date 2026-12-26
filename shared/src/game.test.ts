import { describe, expect, it } from "vitest";
import { battingOrder, DEFAULT_ROUNDS, leader, shuffle, startGame, totalScores } from "./game";
import { lobby, newGame, noShuffle, unwrap } from "./testGame";

const settings = { turnSeconds: 60, rounds: DEFAULT_ROUNDS };
const words = [{ word: "frog" }];

describe("startGame", () => {
  it.each([
    [4, 2, 2],
    [9, 5, 4],
    [20, 10, 10],
  ])("splits %i players into teams of %i and %i", (count, a, b) => {
    const { players } = unwrap(startGame(lobby(count), words, settings, Math.random)).room;
    const teamA = battingOrder(players, "A");
    const teamB = battingOrder(players, "B");
    expect([teamA.length, teamB.length]).toEqual([a, b]);
    expect(new Set([...teamA, ...teamB]).size).toBe(count);
  });

  it("lets the smaller team start", () => {
    const { room } = unwrap(startGame(lobby(5), words, settings, () => 0));
    expect(room.players[room.turn.clueGiver]?.team).toBe("B");
  });

  it.each([
    [0, "A"],
    [0.999, "B"],
  ])("tosses a coin when the teams are the same size", (random, team) => {
    const { room } = unwrap(startGame(lobby(4), words, settings, () => random));
    expect(room.roundStarter).toBe(team);
    expect(room.players[room.turn.clueGiver]).toMatchObject({ team, order: 0 });
  });

  it("puts every word in the deck and shows nobody a word yet", () => {
    const game = newGame(3);
    expect(game.deck.order).toEqual(["w1", "w2", "w3"]);
    expect(game.deck.words.w2).toEqual({ word: "word 2" });
    expect(game.currentWord).toBeNull();
    expect(game.room).toMatchObject({ screen: "teams", round: 1, turn: { wordsLeft: 3 } });
  });

  it("refuses a game that can't be played", () => {
    const start = (count: number, entries = words, rounds = DEFAULT_ROUNDS) =>
      startGame(lobby(count), entries, { turnSeconds: 60, rounds }, noShuffle);
    expect(start(3)).toEqual({ ok: false, error: "too_few_players" });
    expect(start(4, [])).toEqual({ ok: false, error: "no_words" });
    expect(start(4, words, [])).toEqual({ ok: false, error: "no_rounds" });
  });

  it("starts only once", () => {
    const room = { ...lobby(4), screen: "teams" as const };
    expect(startGame(room, words, settings, noShuffle)).toEqual({ ok: false, error: "game_started" });
  });
});

describe("scores", () => {
  it("adds up the rounds and finds the winner", () => {
    const { room } = newGame(3, { scores: [{ A: 5, B: 2 }, { A: 1, B: 6 }] });
    expect(totalScores(room)).toEqual({ A: 6, B: 8 });
    expect(leader(room)).toBe("B");
  });

  it("can end in a tie", () => {
    expect(leader(newGame(3, { scores: [{ A: 4, B: 4 }] }).room)).toBe("tie");
  });
});

it("shuffle keeps every item and leaves the original alone", () => {
  const items = [1, 2, 3, 4, 5];
  expect(shuffle(items, () => 0)).toEqual([2, 3, 4, 5, 1]);
  expect(items).toEqual([1, 2, 3, 4, 5]);
});
