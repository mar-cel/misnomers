import { expect, it } from "vitest";
import { type Lobby, submitCards } from "./cards";
import { findDuplicates, isSameTitle } from "./duplicates";
import { lobby } from "./testGame";

it.each([
  ["Beyoncé", "beyonce"],
  ["  Hot   yoga ", "hot yoga"],
  ["ÅNGSTRÖM", "angstrom"],
])("treats %j and %j as the same card", (a, b) => {
  expect(isSameTitle(a, b)).toBe(true);
});

it.each([
  ["Beyoncé", "Beyoncé Knowles"],
  ["Spider-Man", "Spiderman"],
  ["🐸", "🐶"],
  ["की", "का"], // Hindi vowel signs aren't accents
])("treats %j and %j as different cards", (a, b) => {
  expect(isSameTitle(a, b)).toBe(false);
});

it("finds repeats of other people's cards and within your own", () => {
  const titles = (...all: string[]) => all.map((title) => ({ title }));
  expect(findDuplicates(titles("a", "b", "A", "c"), titles("B", "x"))).toEqual([1, 2]);
});

const cards = (...titles: string[]) => titles.map((title) => ({ title }));

function withCards(p1Cards: string[]): Lobby {
  const room = lobby(4);
  room.settings = { ...room.settings, cardsPerPlayer: 2 };
  return { room, myCards: { p1: cards(...p1Cards) } };
}

it("rejects a submitted card someone else has, and says which one", () => {
  expect(submitCards(withCards(["Frog", "Van"]), "p2", cards("Bus", "frog"))).toEqual({
    ok: false,
    error: "duplicate",
    duplicates: [1],
  });
});

it("lets you submit your own cards again, and ignores cards that won't be played", () => {
  expect(submitCards(withCards(["Frog", "Van"]), "p1", cards("Frog", "Bus")).ok).toBe(true);
  expect(submitCards(withCards(["Frog", "Van", "Unused"]), "p2", cards("Bus", "Unused")).ok).toBe(true);
});
