import { expect, it } from "vitest";
import { DAILY_LIMIT, GAME_LIMIT, reserve } from "./budget";

it("adds each call to the day and to its game", () => {
  const first = reserve(null, "FROG", 100);
  expect(first).toEqual({ total: 100, games: { FROG: 100 } });
  expect(reserve(first!, "MOON", 50)).toEqual({ total: 150, games: { FROG: 100, MOON: 50 } });
});

it("stops one game at its own limit, but not the others", () => {
  const spending = { total: GAME_LIMIT, games: { FROG: GAME_LIMIT } };
  expect(reserve(spending, "FROG", 1)).toBeUndefined();
  expect(reserve(spending, "MOON", 1)).toBeDefined();
});

it("stops everyone at the daily limit", () => {
  const spending = { total: DAILY_LIMIT - 10, games: {} };
  expect(reserve(spending, "FROG", 10)).toBeDefined();
  expect(reserve(spending, "FROG", 11)).toBeUndefined();
});
