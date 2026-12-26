import { describe, expect, it } from "vitest";
import type { WordEntry } from "./game";
import { joinRoom } from "./room";
import { lobby as roomWith } from "./testGame";
import { MAX_DESCRIPTION_LENGTH, MAX_WORD_LENGTH, submitWords, WORDS_PER_PLAYER, type Lobby } from "./words";

const words = (prefix = "word"): WordEntry[] =>
  Array.from({ length: WORDS_PER_PLAYER }, (_, i) => ({ word: `${prefix} ${i + 1}` }));

/** Four good words, with the first one replaced. */
const withFirst = (first: WordEntry) => [first, ...words().slice(1)];

function submit(lobby: Lobby, playerId: string, entries: WordEntry[]): Lobby {
  const result = submitWords(lobby, playerId, entries);
  if (!result.ok) throw new Error(result.error);
  return result.lobby;
}

describe("submitWords", () => {
  it("saves the words and marks only that player done", () => {
    const lobby = submit({ room: roomWith(2) }, "p1", words());
    expect(lobby.myWords).toEqual({ p1: words() });
    expect(lobby.room.players.p1?.doneWriting).toBe(true);
    expect(lobby.room.players.p2?.doneWriting).toBeUndefined();
  });

  it("replaces a player's words and keeps everyone else's", () => {
    let lobby = submit({ room: roomWith(2) }, "p1", words("old"));
    lobby = submit(lobby, "p2", words("other"));
    lobby = submit(lobby, "p1", words("new"));
    expect(lobby.myWords).toEqual({ p1: words("new"), p2: words("other") });
  });

  it("trims words and leaves out blank descriptions", () => {
    const entries = [{ word: " Hot yoga ", description: " Sweaty " }, { word: "Van", description: "  " }];
    const lobby = submit({ room: roomWith(1) }, "p1", [...entries, ...words().slice(2)]);
    expect(lobby.myWords?.p1?.slice(0, 2)).toStrictEqual([
      { word: "Hot yoga", description: "Sweaty" },
      { word: "Van" },
    ]);
  });

  it.each([
    ["too few words", words().slice(1), "wrong_word_count"],
    ["too many words", [...words(), { word: "extra" }], "wrong_word_count"],
    ["a blank word", withFirst({ word: "  " }), "word_required"],
    ["a long word", withFirst({ word: "a".repeat(MAX_WORD_LENGTH + 1) }), "word_too_long"],
    [
      "a long description",
      withFirst({ word: "a", description: "a".repeat(MAX_DESCRIPTION_LENGTH + 1) }),
      "description_too_long",
    ],
  ])("rejects %s", (_case, entries, error) => {
    expect(submitWords({ room: roomWith(1) }, "p1", entries)).toEqual({ ok: false, error });
  });

  it("rejects someone who isn't in the room", () => {
    expect(submitWords({ room: roomWith(1) }, "p2", words())).toEqual({ ok: false, error: "not_in_room" });
  });

  it("rejects changes after the game has started", () => {
    const room = { ...roomWith(1), screen: "teams" as const };
    expect(submitWords({ room }, "p1", words())).toEqual({ ok: false, error: "game_started" });
  });

  it("keeps a player done when they join again", () => {
    const { room } = submit({ room: roomWith(1) }, "p1", words());
    const result = joinRoom(room, "p1", "New name");
    expect(result.ok && result.room.players.p1).toEqual({ name: "New name", doneWriting: true });
  });
});
