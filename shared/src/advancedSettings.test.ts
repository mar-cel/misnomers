import { describe, expect, it } from "vitest";
import { submitCards } from "./cards";
import type { Game } from "./game";
import { createRoom, type Room, withPlayers } from "./room";
import { type AdvancedSettings, DEFAULT_ADVANCED } from "./settings";
import { lobby, newGame, noShuffle, saveAndLoad, unwrap } from "./testGame";
import { endTurn, gotIt, skipCard, skipsLeft, startTurn } from "./turn";
import { undoTap } from "./undo";

const START = 1_000_000;

/** Saved and loaded the way our function does it. */
function load(game: Game): Game {
  const saved = saveAndLoad(game);
  return { ...saved, room: withPlayers(saved.room) };
}

function playing(changes: Partial<AdvancedSettings>, cardCount = 3): Game {
  const game = newGame(cardCount);
  const settings = { ...game.room.settings, ...changes };
  return load(unwrap(startTurn({ ...game, room: { ...game.room, settings } }, "p3", START)));
}
const skip = (game: Game) => skipCard(game, game.room.turn.clueGiver, game.room.turn.step, START);

describe("skip limit", () => {
  it("stops at the limit, and undo gives the skip back", () => {
    const once = load(unwrap(skip(playing({ skipsPerTurn: 1 }))));
    expect(skipsLeft(once.room)).toBe(0);
    expect(skip(once)).toEqual({ ok: false, error: "no_skips_left" });
    const undone = load(unwrap(undoTap(once, "p3", once.room.turn.step, START)));
    expect(skipsLeft(undone.room)).toBe(1);
    expect(skip(undone).ok).toBe(true);
  });

  it("starts over every turn", () => {
    const once = load(unwrap(skip(playing({ skipsPerTurn: 1 }))));
    const over = load(unwrap(endTurn(once, "p1", START + 60_000)));
    const next = load(unwrap(startTurn(over, over.room.turn.clueGiver, START + 70_000)));
    expect(skipsLeft(next.room)).toBe(1);
  });

  it("can turn skips off, and has no limit by default", () => {
    expect(skip(playing({ skipsPerTurn: 0 })).ok).toBe(false);
    let game = playing({});
    for (let i = 0; i < 20; i++) game = load(unwrap(skip(game)));
    expect(skipsLeft(game.room)).toBe(Infinity);
  });
});

it.each([true, false])("keeps the round's cards for everyone only if they're on (%s)", (roundCards) => {
  const game = playing({ roundCards }, 1);
  const { room } = unwrap(gotIt(game, "p3", 0, START, noShuffle));
  expect(room.screen).toBe("between_rounds");
  expect(Boolean(room.lastRoundCards)).toBe(roundCards);
});

describe("writing cards", () => {
  const cards = (first: string) => [first, "b", "c", "d"].map((title) => ({ title }));
  const other = ["x", "y", "z", "a"].map((title) => ({ title }));
  const roomWith = (changes: Partial<AdvancedSettings>): Room => {
    const room = lobby(2);
    return { ...room, settings: { ...room.settings, ...changes } };
  };

  it("allows someone else's card when the duplicate check is off", () => {
    const submit = (duplicateCheck: boolean) =>
      submitCards({ room: roomWith({ duplicateCheck }), myCards: { p2: other } }, "p1", cards("a"));
    expect(submit(true)).toEqual({ ok: false, error: "duplicate", duplicates: [0] });
    expect(submit(false).ok).toBe(true);
  });

  it("uses the title length picked when the game was created", () => {
    const room = { ...lobby(1), settings: createRoom("FROG", 10, 80).settings };
    expect(submitCards({ room }, "p1", cards("a".repeat(80))).ok).toBe(true);
    expect(submitCards({ room }, "p1", cards("a".repeat(81)))).toEqual({ ok: false, error: "title_too_long" });
  });
});

it("fills in settings that a room from before them doesn't have", () => {
  const game = newGame();
  const old = { cardsPerPlayer: 4, turnSeconds: 45, rounds: game.room.settings.rounds };
  const room = { ...game.room, settings: old } as unknown as Room;
  expect(withPlayers(room).settings).toEqual({ ...DEFAULT_ADVANCED, ...old });
});
