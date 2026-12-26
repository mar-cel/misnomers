import { describe, expect, it } from "vitest";
import { deleteCards, type Lobby, submitCards } from "./cards";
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

it("lets you submit your own cards again, and counts other people's extra cards", () => {
  const saved = withCards(["Frog", "Van", "Extra"]);
  expect(submitCards(saved, "p1", cards("Frog", "Bus")).ok).toBe(true);
  expect(submitCards(saved, "p2", cards("Bus", "extra")).ok).toBe(false);
});

describe("deleteCards", () => {
  /** p1 is done with these cards. The game uses 2 each. */
  function done(...titles: string[]): Lobby {
    const result = submitCards(withCards([]), "p1", cards(...titles));
    if (!result.ok) throw new Error(result.error);
    return result.lobby;
  }
  function remove(lobby: Lobby, id: string, ...titles: string[]): Lobby {
    const result = deleteCards(lobby, id, titles);
    if (!result.ok) throw new Error(result.error);
    return result.lobby;
  }

  it("keeps you done while an extra card can move up", () => {
    const lobby = remove(done("Frog", "Van", "Bus"), "p1", "Frog");
    expect(lobby.myCards!.p1).toEqual(cards("Van", "Bus"));
    expect(lobby.room.players.p1!.doneWriting).toBe(true);
  });

  it("puts you back to writing when you're short, and frees the title", () => {
    const lobby = remove(done("Frog", "Van"), "p1", "Frog");
    expect(lobby.myCards!.p1).toEqual(cards("Van"));
    expect(lobby.room.players.p1!.doneWriting).toBe(false);
    expect(submitCards(lobby, "p2", cards("frog", "Bus")).ok).toBe(true);
  });

  it("never touches someone else's cards, or a started game", () => {
    const lobby = done("Frog", "Van");
    expect(remove(lobby, "p2", "Frog").myCards!.p1).toEqual(cards("Frog", "Van"));
    const started = { ...lobby, room: { ...lobby.room, screen: "teams" } } as unknown as Lobby;
    expect(deleteCards(started, "p1", ["Frog"])).toEqual({ ok: false, error: "game_started" });
  });
});
