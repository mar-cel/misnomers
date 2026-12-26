import { findDuplicates, isSameTitle } from "./duplicates";
import type { Card } from "./game";
import type { PlayerId, Room } from "./room";
import { MAX_CARDS } from "./settings";

export const MAX_DESCRIPTION_LENGTH = 200;

/** A game before it starts, split by who can read it. */
export interface Lobby {
  room: Room;
  myCards?: Record<PlayerId, Card[]>; // each player can read only their own
  pastCards?: Record<PlayerId, Card[]>[]; // one entry per finished game in this room
  seatKeys?: Record<PlayerId, string>; // secrets, readable by nobody
  previousGameId?: string; // in the history, after Play again
  lastActive?: number; // server time in ms of the last change, for closing old rooms
}

export type CardsError =
  | "game_started"
  | "not_in_room"
  | "wrong_card_count"
  | "title_required"
  | "title_too_long"
  | "description_too_long";

export type CardsRejected =
  | { ok: false; error: CardsError }
  | { ok: false; error: "duplicate"; duplicates: number[] }; // places in the submitted list

/**
 * Saves all of a player's cards at once and marks them done. Submitting again replaces them.
 * Extra cards, from before the card count went down, are kept but not played.
 */
export function submitCards(
  lobby: Lobby,
  playerId: PlayerId,
  rawCards: Card[],
): { ok: true; lobby: Lobby } | CardsRejected {
  const { room } = lobby;
  const player = room.players[playerId];
  const { maxTitleLength, duplicateCheck } = room.settings;
  const cards = rawCards.map(cleanCard);

  if (room.screen !== "lobby") return { ok: false, error: "game_started" };
  if (!player) return { ok: false, error: "not_in_room" };
  if (cards.length < room.settings.cardsPerPlayer || cards.length > MAX_CARDS) {
    return { ok: false, error: "wrong_card_count" };
  }
  if (cards.some(({ title }) => title === "")) return { ok: false, error: "title_required" };
  if (cards.some(({ title }) => title.length > maxTitleLength)) return { ok: false, error: "title_too_long" };
  if (cards.some(({ description = "" }) => description.length > MAX_DESCRIPTION_LENGTH)) {
    return { ok: false, error: "description_too_long" };
  }

  // Extra cards count too, because they're played once a card before them is deleted.
  const otherCards = Object.entries(lobby.myCards ?? {})
    .filter(([id]) => duplicateCheck && id !== playerId)
    .flatMap(([, saved]) => saved);
  const duplicates = findDuplicates(cards, otherCards);
  if (duplicates.length > 0) return { ok: false, error: "duplicate", duplicates };

  return {
    ok: true,
    lobby: {
      ...lobby,
      room: { ...room, players: { ...room.players, [playerId]: { ...player, doneWriting: true } } },
      myCards: { ...lobby.myCards, [playerId]: cards },
    },
  };
}

/** Deletes some of a player's own cards. They stay done if they still have enough. */
export function deleteCards(
  lobby: Lobby,
  playerId: PlayerId,
  titles: string[],
): { ok: true; lobby: Lobby } | { ok: false; error: "game_started" | "not_in_room" } {
  const { room } = lobby;
  const player = room.players[playerId];
  if (room.screen !== "lobby") return { ok: false, error: "game_started" };
  if (!player) return { ok: false, error: "not_in_room" };

  const cards = (lobby.myCards?.[playerId] ?? []).filter(
    (card) => !titles.some((title) => isSameTitle(title, card.title)),
  );
  const doneWriting = Boolean(player.doneWriting) && cards.length >= room.settings.cardsPerPlayer;
  return {
    ok: true,
    lobby: {
      ...lobby,
      room: { ...room, players: { ...room.players, [playerId]: { ...player, doneWriting } } },
      myCards: { ...lobby.myCards, [playerId]: cards },
    },
  };
}

/** Trims both fields and leaves out a blank description, which the database can't store as undefined. */
export function cleanCard({ title, description = "" }: Card): Card {
  const trimmed = description.trim();
  return { title: title.trim(), ...(trimmed && { description: trimmed }) };
}
