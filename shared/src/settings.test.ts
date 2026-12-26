import { describe, expect, it } from "vitest";
import { type Lobby, submitCards } from "./cards";
import { changeSettings, defaultSettings, type GameSettings } from "./settings";
import { lobby as roomWith } from "./testGame";

function change(lobby: Lobby, changes: Partial<GameSettings>): Lobby {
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
    lobby = change(lobby, { rounds: ["charades", "charades"], vetoSeconds: 20 });
    expect(change(lobby, { vetoSeconds: 35 }).room.settings.vetoSeconds).toBe(35);
    expect(lobby.room.settings).toEqual({ cardsPerPlayer: 4, turnSeconds: 90, rounds: ["charades", "charades"], vetoSeconds: 20 });
    expect(change(lobby, { vetoSeconds: 35 }).room.settings.vetoSeconds).toBe(35);
  });

  it("sends people back to writing when they need more cards, and keeps what they wrote", () => {
    const lobby = change(lobbyWithOneDone(), { cardsPerPlayer: 5 });
    expect(lobby.room.players.p1?.doneWriting).toBe(false);
    expect(lobby.myCards?.p1).toHaveLength(4);
  });

  it("leaves people done when they need fewer cards", () => {
    let lobby = change(lobbyWithOneDone(), { cardsPerPlayer: 3 });
    expect(lobby.room.players.p1?.doneWriting).toBe(true);
    lobby = change(lobby, { cardsPerPlayer: 4 });
    expect(lobby.room.players.p1?.doneWriting).toBe(true);
  });

  it.each([
    { cardsPerPlayer: 1 }, { cardsPerPlayer: 13 }, { cardsPerPlayer: 4.5 }, { cardsPerPlayer: "4" },
    { turnSeconds: 29 }, { turnSeconds: 91 }, { turnSeconds: null }, { vetoSeconds: 9 }, { vetoSeconds: 61 },
    { rounds: [] }, { rounds: ["mime"] }, { rounds: "charades" }, { rounds: Array(7).fill("charades") },
  ])("rejects %o", (changes) => {
    const result = changeSettings({ room: roomWith(1) }, "p1", changes as Partial<GameSettings>);
    expect(result).toEqual({ ok: false, error: "bad_setting" });
  });

  it("only works in the lobby, for people in the room", () => {
    const room = roomWith(1);
    expect(changeSettings({ room }, "p2", {})).toEqual({ ok: false, error: "not_in_room" });
    const started = { ...room, screen: "teams" as const };
    expect(changeSettings({ room: started }, "p1", {})).toEqual({ ok: false, error: "game_started" });
  });
});
