import { describe, expect, it } from "vitest";
import { type Lobby, saveCard, submitCards } from "./cards";
import { changeSettings, DEFAULT_ADVANCED, defaultSettings, isTitleLength, type SettingsChange } from "./settings";
import { lobby as roomWith } from "./testGame";

function change(lobby: Lobby, changes: SettingsChange): Lobby {
  const result = changeSettings(lobby, "p1", changes);
  if (!result.ok) throw new Error(result.error);
  return result.lobby;
}

/** Two players, where only p1 has submitted their 4 cards. */
function lobbyWithOneDone(): Lobby {
  const cards = ["a", "b", "c", "d"].map((title) => ({ title }));
  const result = submitCards({ room: roomWith(2) }, "p1", cards);
  if (!result.ok) throw new Error(result.error);
  return result.lobby;
}

it.each([
  [2, 10, 60], [4, 10, 60], [5, 8, 60], [6, 7, 60], [7, 6, 60], [8, 5, 60], [9, 5, 60],
  [10, 4, 60], [11, 4, 60], [12, 4, 45], [13, 3, 45], [19, 3, 45], [20, 2, 45], [50, 2, 45],
])("suggests settings for %i people", (groupSize, cardsPerPlayer, turnSeconds) => {
  expect(defaultSettings(groupSize)).toMatchObject({ cardsPerPlayer, turnSeconds });
});

describe("changeSettings", () => {
  it("changes only what was sent, so two people's changes both count", () => {
    let lobby = change({ room: roomWith(1) }, { turnSeconds: 90 });
    lobby = change(lobby, { rounds: ["charades", "charades"] });
    expect(lobby.room.settings).toEqual({ ...DEFAULT_ADVANCED, cardsPerPlayer: 4, turnSeconds: 90, rounds: ["charades", "charades"] });
  });

  it("sends people back to writing when they need more cards, and keeps what they wrote", () => {
    const lobby = change(lobbyWithOneDone(), { cardsPerPlayer: 5 });
    expect(lobby.room.players.p1?.doneWriting).toBe(false);
    expect(lobby.myCards?.p1).toHaveLength(4);
  });

  it("marks someone done when they already wrote enough for the new count", () => {
    const { lobby } = saveCard({ room: roomWith(2) }, "p1", { title: "a" }) as { lobby: Lobby };
    const two = (saveCard(lobby, "p1", { title: "b" }) as { lobby: Lobby }).lobby;
    expect(two.room.players.p1?.doneWriting).toBe(false);
    const changed = change(two, { cardsPerPlayer: 2 });
    expect([changed.room.players.p1?.doneWriting, changed.room.players.p2?.doneWriting]).toEqual([true, undefined]);
  });

  it("leaves people done when they need fewer cards", () => {
    let lobby = change(lobbyWithOneDone(), { cardsPerPlayer: 3 });
    expect(lobby.room.players.p1?.doneWriting).toBe(true);
    lobby = change(lobby, { cardsPerPlayer: 4 });
    expect(lobby.room.players.p1?.doneWriting).toBe(true);
  });

  it.each([
    { cardsPerPlayer: 1 }, { cardsPerPlayer: 13 }, { cardsPerPlayer: 4.5 }, { cardsPerPlayer: "4" },
    { turnSeconds: 29 }, { turnSeconds: 91 }, { turnSeconds: null },
    { rounds: [] }, { rounds: ["mime"] }, { rounds: "charades" }, { rounds: Array(7).fill("charades") },
    { rounds: [{ name: " ", rule: "Hum" }] }, { rounds: [{ name: "Hum" }] }, { rounds: [null] },
    { rounds: [{ name: "a".repeat(21), rule: "Hum" }] }, { rounds: [{ name: "Hum", rule: "a".repeat(101) }] },
    { skipsPerTurn: -1 }, { skipsPerTurn: 11 }, { skipsPerTurn: "2" }, { vetoSeconds: 5 }, { vetoSeconds: 65 },
    { tapAlerts: "yes" }, { roundCards: null }, { duplicateCheck: 1 }, { aiHelp: "on" }, { vetoes: 0 },
  ])("rejects %o", (changes) => {
    const result = changeSettings({ room: roomWith(1) }, "p1", changes as SettingsChange);
    expect(result).toEqual({ ok: false, error: "bad_setting" });
  });

  it("takes custom rounds, without spaces around them or unknown fields", () => {
    const round = { name: " Humming ", rule: "Hum a tune. No words. ", cheat: true };
    const { rounds } = change({ room: roomWith(1) }, { rounds: ["charades", round] }).room.settings;
    expect(rounds).toEqual(["charades", { name: "Humming", rule: "Hum a tune. No words." }]);
  });

  it("sets and removes the skip limit", () => {
    const limited = change({ room: roomWith(1) }, { skipsPerTurn: 0 });
    expect(limited.room.settings.skipsPerTurn).toBe(0);
    expect(change(limited, { turnSeconds: 45 }).room.settings.skipsPerTurn).toBe(0);
    expect(change(limited, { skipsPerTurn: null }).room.settings.skipsPerTurn).toBeNull();
  });

  it("can't change the title length or add unknown settings", () => {
    const sent = { maxTitleLength: 100, cheat: true } as SettingsChange;
    expect(change({ room: roomWith(1) }, sent).room.settings).toEqual(defaultSettings(10));
  });

  it("only works in the lobby, for people in the room", () => {
    const room = roomWith(1);
    expect(changeSettings({ room }, "p2", {})).toEqual({ ok: false, error: "not_in_room" });
    const started = { ...room, screen: "teams" as const };
    expect(changeSettings({ room: started }, "p1", {})).toEqual({ ok: false, error: "game_started" });
  });
});

it.each([[20, true], [100, true], [19, false], [101, false], ["60", false], [null, false]])(
  "checks a title length of %s", (value, ok) => expect(isTitleLength(value)).toBe(ok),
);
