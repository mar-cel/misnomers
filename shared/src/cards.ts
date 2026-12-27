import { findDuplicates, isSameTitle } from "./duplicates";
import type { Card } from "./game";
import type { PlayerId, Room } from "./room";
import { MAX_CARDS } from "./settings";

export const MAX_DESCRIPTION_LENGTH = 200;
export const MAX_AI_CARDS = 3; // whole cards AI writes, per person and game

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

/** A card from AI, and how many more the player can get in this game. */
export interface WrittenCard {
  card: Card;
  left: number;
}

export type SaveCardResult = { ok: true } | { ok: false; error: CardsError | "duplicate" };

export type CardsRejected =
  | { ok: false; error: CardsError }
  | { ok: false; error: "duplicate"; duplicates: number[] }; // places in the submitted list

/**
 * Adds one card, or replaces the one called `oldTitle`. Players are done once they have enough cards.
 * Saving the same card again is fine, because a phone may not hear that the first time worked.
 */
export function saveCard(
  lobby: Lobby,
  playerId: PlayerId,
  rawCard: Card,
  oldTitle?: string,
): { ok: true; lobby: Lobby } | { ok: false; error: CardsError | "duplicate" } {
  const { room, myCards = {} } = lobby;
  const player = room.players[playerId];
  const { cardsPerPlayer, duplicateCheck } = room.settings;
  const card = cleanCard(rawCard);

  if (room.screen !== "lobby") return { ok: false, error: "game_started" };
  if (!player) return { ok: false, error: "not_in_room" };
  const error = checkCard(card, room);
  if (error) return { ok: false, error };

  const mine = myCards[playerId] ?? [];
  const oldPlace = oldTitle === undefined ? -1 : mine.findIndex(({ title }) => isSameTitle(title, oldTitle));
  const samePlace = mine.findIndex(({ title }) => isSameTitle(title, card.title));
  if (oldPlace >= 0 && samePlace >= 0 && samePlace !== oldPlace) return { ok: false, error: "duplicate" };
  // Only new titles, so a card from before the check was on can still get a description.
  if (samePlace < 0 && duplicateCheck && findDuplicates([card], cardsOfOthers(lobby, playerId)).length > 0) {
    return { ok: false, error: "duplicate" };
  }

  const place = oldPlace >= 0 ? oldPlace : samePlace;
  const cards = place < 0 ? [...mine, card] : mine.map((old, i) => (i === place ? card : old));
  if (cards.length > MAX_CARDS) return { ok: false, error: "wrong_card_count" };
  return {
    ok: true,
    lobby: {
      ...lobby,
      room: { ...room, players: { ...room.players, [playerId]: { ...player, doneWriting: cards.length >= cardsPerPlayer } } },
      myCards: { ...myCards, [playerId]: cards },
    },
  };
}

/** Adds what AI wrote, or returns null if the card is gone or got a description in the meantime. */
export function addDescription(lobby: Lobby, playerId: PlayerId, title: string, description: string): Lobby | null {
  const mine = lobby.myCards?.[playerId] ?? [];
  const fits = (card: Card) => card.title === title && !card.description;
  if (lobby.room.screen !== "lobby" || !mine.some(fits)) return null;
  const cards = mine.map((card) => (fits(card) ? { ...card, description } : card));
  return { ...lobby, myCards: { ...lobby.myCards, [playerId]: cards } };
}

/** Uses up one of a player's AI cards, or returns null if they can't have another one. */
export function takeAiCard(lobby: Lobby, playerId: PlayerId): Lobby | null {
  const { screen, players, settings } = lobby.room;
  const used = players[playerId]?.aiCards ?? 0;
  if (screen !== "lobby" || !players[playerId] || !settings.aiHelp || used >= MAX_AI_CARDS) return null;
  return withAiCards(lobby, playerId, used + 1);
}

/** For when AI had no card after all. */
export function giveAiCardBack(lobby: Lobby, playerId: PlayerId): Lobby | null {
  const used = lobby.room.players[playerId]?.aiCards ?? 0;
  return lobby.room.screen === "lobby" && used > 0 ? withAiCards(lobby, playerId, used - 1) : null;
}

function withAiCards(lobby: Lobby, playerId: PlayerId, aiCards: number): Lobby {
  const { room } = lobby;
  return { ...lobby, room: { ...room, players: { ...room.players, [playerId]: { ...room.players[playerId]!, aiCards } } } };
}

/** Every card in this room, also from the games before. */
export function allCards({ myCards = {}, pastCards = [] }: Lobby): Card[] {
  return [myCards, ...pastCards].flatMap((byPlayer) => Object.values(byPlayer).flat());
}

/**
 * Saves all of a player's cards at once and marks them done. Submitting again replaces them.
 * Only debug mode and the tests use it.
 * Extra cards, from before the card count went down, are kept but not played.
 */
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
  if (cards.length < room.settings.cardsPerPlayer || cards.length > MAX_CARDS) {
    return { ok: false, error: "wrong_card_count" };
  }
  const error = cards.map((card) => checkCard(card, room)).find(Boolean);
  if (error) return { ok: false, error };

  const duplicates = findDuplicates(cards, room.settings.duplicateCheck ? cardsOfOthers(lobby, playerId) : []);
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

function checkCard({ title, description = "" }: Card, room: Room): CardsError | undefined {
  if (title === "") return "title_required";
  if (title.length > room.settings.maxTitleLength) return "title_too_long";
  if (description.length > MAX_DESCRIPTION_LENGTH) return "description_too_long";
  return undefined;
}

/** Extra cards count too, because they're played once a card before them is deleted. */
function cardsOfOthers(lobby: Lobby, playerId: PlayerId): Card[] {
  return Object.entries(lobby.myCards ?? {}).filter(([id]) => id !== playerId).flatMap(([, saved]) => saved);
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
