import { describe, expect, it } from "vitest";
import type { Card } from "./game";
import { joinRoom } from "./room";
import { DEFAULT_ADVANCED } from "./settings";
import { lobby as roomWith } from "./testGame";
import { addDescription, giveAiCardBack, MAX_AI_CARDS, MAX_DESCRIPTION_LENGTH, saveCard, submitCards, takeAiCard, type Lobby } from "./cards";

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

describe("saveCard", () => {
  function save(lobby: Lobby, playerId: string, card: Card, oldTitle?: string): Lobby {
    const result = saveCard(lobby, playerId, card, oldTitle);
    if (!result.ok) throw new Error(result.error);
    return result.lobby;
  }
  const titles = (lobby: Lobby, playerId = "p1") => lobby.myCards?.[playerId]?.map(({ title }) => title);

  it("marks a player done with their last card, and not before", () => {
    let lobby: Lobby = { room: roomWith(2) };
    const isDone = cards().map((card) => {
      lobby = save(lobby, "p1", card);
      return lobby.room.players.p1?.doneWriting;
    });
    expect(isDone).toEqual([false, false, false, true]);
    expect(lobby.room.players.p2?.doneWriting).toBeUndefined();
    expect(lobby.myCards).toEqual({ p1: cards() });
  });

  it("replaces a card in its place, and can save the same thing twice", () => {
    const lobby = submit({ room: roomWith(1) }, "p1", cards());
    const edited = save(lobby, "p1", { title: " Hot yoga ", description: " " }, "card 2");
    expect(titles(edited)).toEqual(["card 1", "Hot yoga", "card 3", "card 4"]);
    expect(save(edited, "p1", { title: "Hot yoga" }, "card 2").myCards).toEqual(edited.myCards);
    expect(save(edited, "p1", { title: "Hot yoga" }).myCards).toEqual(edited.myCards);
    expect(edited.room.players.p1?.doneWriting).toBe(true);
  });

  it("rejects a card someone else has, only while the check is on", () => {
    const room = roomWith(2);
    const lobby = save({ room }, "p1", { title: "Hot yoga" });
    expect(saveCard(lobby, "p2", { title: "HOT  yoga" })).toEqual({ ok: false, error: "duplicate" });
    const off = { ...lobby, room: { ...lobby.room, settings: { ...room.settings, duplicateCheck: false } } };
    const both = save(off, "p2", { title: "HOT  yoga" });
    // Turned on again, a card that's already there can still change its description.
    const on = { ...both, room: { ...both.room, settings: room.settings } };
    expect(save(on, "p2", { title: "HOT  yoga", description: "Sweaty" }, "HOT  yoga").myCards?.p2?.[0]?.description).toBe("Sweaty");
  });

  it("rejects renaming a card to another of your own", () => {
    const lobby = submit({ room: roomWith(1) }, "p1", cards());
    expect(saveCard(lobby, "p1", { title: "card 1" }, "card 2")).toEqual({ ok: false, error: "duplicate" });
  });

  it("rejects bad cards, a full list, strangers and a started game", () => {
    const room = roomWith(1);
    const error = (lobby: Lobby, card: Card, id = "p1") => {
      const result = saveCard(lobby, id, card);
      return result.ok ? undefined : result.error;
    };
    expect(error({ room }, { title: " " })).toBe("title_required");
    expect(error({ room }, { title: "a".repeat(DEFAULT_ADVANCED.maxTitleLength + 1) })).toBe("title_too_long");
    expect(error({ room }, { title: "a", description: "a".repeat(MAX_DESCRIPTION_LENGTH + 1) })).toBe("description_too_long");
    const full = Array.from({ length: 12 }, (_, i) => ({ title: `full ${i}` }));
    expect(error({ room, myCards: { p1: full } }, { title: "a" })).toBe("wrong_card_count");
    expect(error({ room }, { title: "a" }, "p2")).toBe("not_in_room");
    expect(error({ room: { ...room, screen: "teams" as const } as never }, { title: "a" })).toBe("game_started");
  });

  it("adds AI's description only to a card that still has none", () => {
    const lobby = save(save({ room: roomWith(1) }, "p1", { title: "Mars" }), "p1", { title: "Van", description: "Mine" });
    expect(addDescription(lobby, "p1", "Mars", "Red planet")?.myCards?.p1).toEqual([
      { title: "Mars", description: "Red planet" },
      { title: "Van", description: "Mine" },
    ]);
    expect(addDescription(lobby, "p1", "Van", "Other")).toBeNull();
    expect(addDescription(lobby, "p1", "Gone", "Other")).toBeNull();
  });
});

describe("AI cards", () => {
  const take = (lobby: Lobby | null) => takeAiCard(lobby!, "p1");

  it("gives each player a few, and one back when AI has none", () => {
    let lobby: Lobby | null = { room: roomWith(2) };
    for (let i = 0; i < MAX_AI_CARDS; i++) lobby = take(lobby);
    expect(lobby!.room.players.p1!.aiCards).toBe(MAX_AI_CARDS);
    expect(take(lobby)).toBeNull();
    expect(takeAiCard(lobby!, "p2")).not.toBeNull();
    expect(take(giveAiCardBack(lobby!, "p1"))).toEqual(lobby);
    expect(giveAiCardBack({ room: roomWith(1) }, "p1")).toBeNull();
  });

  it("keeps counting when a card is saved", () => {
    const lobby = submit(take({ room: roomWith(1) })!, "p1", cards());
    expect(lobby.room.players.p1!.aiCards).toBe(1);
  });

  it("gives none to strangers, with AI help off or once the game started", () => {
    const room = roomWith(1);
    expect(takeAiCard({ room }, "stranger")).toBeNull();
    expect(take({ room: { ...room, settings: { ...room.settings, aiHelp: false } } })).toBeNull();
    expect(take({ room: { ...room, screen: "turn" } })).toBeNull();
  });
});
