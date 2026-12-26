import type { WordEntry } from "./game";
import type { PlayerId, Room } from "./room";

export const WORDS_PER_PLAYER = 4; // becomes a setting later
export const MAX_WORD_LENGTH = 60;
export const MAX_DESCRIPTION_LENGTH = 200;

/** A game before it starts, split by who can read it. */
export interface Lobby {
  room: Room;
  myWords?: Record<PlayerId, WordEntry[]>; // each player can read only their own
}

export type WordsError =
  | "game_started"
  | "not_in_room"
  | "wrong_word_count"
  | "word_required"
  | "word_too_long"
  | "description_too_long";

/** Saves all of a player's words at once and marks them done. Submitting again replaces them. */
export function submitWords(
  lobby: Lobby,
  playerId: PlayerId,
  rawWords: WordEntry[],
): { ok: true; lobby: Lobby } | { ok: false; error: WordsError } {
  const { room } = lobby;
  const player = room.players[playerId];
  const words = rawWords.map(cleanWord);

  if (room.screen !== "lobby") return { ok: false, error: "game_started" };
  if (!player) return { ok: false, error: "not_in_room" };
  if (words.length !== WORDS_PER_PLAYER) return { ok: false, error: "wrong_word_count" };
  if (words.some(({ word }) => word === "")) return { ok: false, error: "word_required" };
  if (words.some(({ word }) => word.length > MAX_WORD_LENGTH)) return { ok: false, error: "word_too_long" };
  if (words.some(({ description = "" }) => description.length > MAX_DESCRIPTION_LENGTH)) {
    return { ok: false, error: "description_too_long" };
  }

  return {
    ok: true,
    lobby: {
      ...lobby,
      room: { ...room, players: { ...room.players, [playerId]: { ...player, doneWriting: true } } },
      myWords: { ...lobby.myWords, [playerId]: words },
    },
  };
}

/** Trims both fields and leaves out a blank description, which the database can't store as undefined. */
export function cleanWord({ word, description = "" }: WordEntry): WordEntry {
  const trimmed = description.trim();
  return { word: word.trim(), ...(trimmed && { description: trimmed }) };
}
