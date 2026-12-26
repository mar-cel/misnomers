import { leader } from "@misnomers/shared";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { newGame } from "../../../shared/src/testGame";
import { createFakeGame, type FakeGame } from "../fakeGameService";
import { playTo } from "./autoPlay";

let game: FakeGame;

beforeEach(() => {
  vi.useFakeTimers();
  game = createFakeGame(newGame(8));
});
afterEach(() => void vi.useRealTimers());

const phonesOf = (...ids: string[]) =>
  ids.map((playerId) => ({
    playerId,
    findRoom: async () => game.current().room,
    openGame: () => game.phone(playerId),
  }));
const everyone = () => phonesOf("p1", "p2", "p3", "p4");

it("jumps to the end of each round", async () => {
  await playTo("round_end", everyone(), "FROG");
  expect(game.current().room).toMatchObject({ screen: "between_rounds", round: 2 });
  await playTo("round_end", everyone(), "FROG");
  expect(game.current().room).toMatchObject({ screen: "between_rounds", round: 3 });
});

it("jumps to the last card, ready to be guessed", async () => {
  await playTo("last_card", everyone(), "FROG");
  expect(game.current().room).toMatchObject({ screen: "turn", round: 3, turn: { cardsLeft: 1 } });
});

it("jumps to a tied result by letting turns run out", async () => {
  const done = playTo("tie", everyone(), "FROG");
  await vi.advanceTimersByTimeAsync(10 * 60_000);
  await done;
  expect(game.current().room.screen).toBe("results");
  expect(leader(game.current().room)).toBe("tie");
});

it("stops at a real player's turn", async () => {
  await expect(playTo("results", phonesOf("p1", "p2"), "FROG")).rejects.toThrow("It's Player 3's turn");
});
