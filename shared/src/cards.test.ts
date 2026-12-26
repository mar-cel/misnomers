import { describe, expect, it } from "vitest";
import type { Card } from "./game";
import { joinRoom } from "./room";
import { DEFAULT_ADVANCED } from "./settings";
import { lobby as roomWith } from "./testGame";
import { MAX_DESCRIPTION_LENGTH, submitCards, type Lobby } from "./cards";

const CARDS_PER_PLAYER = 4; // for the default group size

const cards = (prefix = "card"): Card[] =>
  Array.from({ length: CARDS_PER_PLAYER }, (_, i) => ({ title: `${prefix} ${i + 1}` }));

/** Four good cards, with the first one replaced. */
const withFirst = (first: Card) => [first, ...cards().slice(1)];

function submit(lobby: Lobby, playerId: string, entries: Card[]): Lobby {
  const result = submitCards(lobby, playerId, entries);
  if (!result.ok) throw new Error(result.error);
  return result.lobby;
}

describe("submitCards", () => {
  it("saves the cards and marks only that player done", () => {
    const lobby = submit({ room: roomWith(2) }, "p1", cards());
    expect(lobby.myCards).toEqual({ p1: cards() });
    expect(lobby.room.players.p1?.doneWriting).toBe(true);
    expect(lobby.room.players.p2?.doneWriting).toBeUndefined();
  });

  it("replaces a player's cards and keeps everyone else's", () => {
    let lobby = submit({ room: roomWith(2) }, "p1", cards("old"));
    lobby = submit(lobby, "p2", cards("other"));
    lobby = submit(lobby, "p1", cards("new"));
    expect(lobby.myCards).toEqual({ p1: cards("new"), p2: cards("other") });
  });

  it("trims cards and leaves out blank descriptions", () => {
    const entries = [{ title: " Hot yoga ", description: " Sweaty " }, { title: "Van", description: "  " }];
    const lobby = submit({ room: roomWith(1) }, "p1", [...entries, ...cards().slice(2)]);
    expect(lobby.myCards?.p1?.slice(0, 2)).toStrictEqual([
      { title: "Hot yoga", description: "Sweaty" },
      { title: "Van" },
    ]);
  });

  it.each([
    ["too few cards", cards().slice(1), "wrong_card_count"],
    ["too many cards", Array.from({ length: 13 }, (_, i) => ({ title: `card ${i}` })), "wrong_card_count"],
    ["a blank card", withFirst({ title: "  " }), "title_required"],
    ["a long card", withFirst({ title: "a".repeat(DEFAULT_ADVANCED.maxTitleLength + 1) }), "title_too_long"],
    [
      "a long description",
      withFirst({ title: "a", description: "a".repeat(MAX_DESCRIPTION_LENGTH + 1) }),
      "description_too_long",
    ],
  ])("rejects %s", (_case, entries, error) => {
    expect(submitCards({ room: roomWith(1) }, "p1", entries)).toEqual({ ok: false, error });
  });

  it("rejects someone who isn't in the room", () => {
    expect(submitCards({ room: roomWith(1) }, "p2", cards())).toEqual({ ok: false, error: "not_in_room" });
  });

  it("rejects changes after the game has started", () => {
    const room = { ...roomWith(1), screen: "teams" as const };
    expect(submitCards({ room }, "p1", cards())).toEqual({ ok: false, error: "game_started" });
  });

  it("keeps a player done when they join again", () => {
    const { room } = submit({ room: roomWith(1) }, "p1", cards());
    const result = joinRoom(room, "p1", "New name");
    expect(result.ok && result.room.players.p1).toEqual({ name: "New name", doneWriting: true });
  });
});
