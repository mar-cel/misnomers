import { findDuplicates } from "./duplicates";
import type { Card } from "./game";
import type { PlayerId, Room } from "./room";

export const MAX_TITLE_LENGTH = 60;
export const MAX_DESCRIPTION_LENGTH = 200;

/** A game before it starts, split by who can read it. */
export interface Lobby {
  room: Room;
  myCards?: Record<PlayerId, Card[]>; // each player can read only their own
  pastCards?: Record<PlayerId, Card[]>[]; // one entry per finished game in this room
  seatKeys?: Record<PlayerId, string>; // secrets, readable by nobody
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

/** Saves all of a player's cards at once and marks them done. Submitting again replaces them. */
export function submitCards(
  lobby: Lobby,
  playerId: PlayerId,
  rawCards: Card[],
): { ok: true; lobby: Lobby } | CardsRejected {
  const { room } = lobby;
  const player = room.players[playerId];
  const cards = rawCards.map(cleanCard);

  if (room.screen !== "lobby") return { ok: false, error: "game_started" };
  if (!player) return { ok: false, error: "not_in_room" };
  if (cards.length !== room.settings.cardsPerPlayer) return { ok: false, error: "wrong_card_count" };
  if (cards.some(({ title }) => title === "")) return { ok: false, error: "title_required" };
  if (cards.some(({ title }) => title.length > MAX_TITLE_LENGTH)) return { ok: false, error: "title_too_long" };
  if (cards.some(({ description = "" }) => description.length > MAX_DESCRIPTION_LENGTH)) {
    return { ok: false, error: "description_too_long" };
  }

  // Only the cards that will be played count. Someone has more if the setting went down.
  const otherCards = Object.entries(lobby.myCards ?? {})
    .filter(([id]) => id !== playerId)
    .flatMap(([, saved]) => saved.slice(0, room.settings.cardsPerPlayer));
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

/** Trims both fields and leaves out a blank description, which the database can't store as undefined. */
export function cleanCard({ title, description = "" }: Card): Card {
  const trimmed = description.trim();
  return { title: title.trim(), ...(trimmed && { description: trimmed }) };
}
