import type { Lobby } from "./cards";
import type { PlayerId } from "./room";

export type RoundType = "say_anything" | "one_word" | "charades";

export interface GameSettings {
  cardsPerPlayer: number;
  turnSeconds: number;
  rounds: RoundType[];
  vetoSeconds?: number; // missing in rooms from before it existed
}

export const ROUND_TYPES: RoundType[] = ["say_anything", "one_word", "charades"];
export const DEFAULT_ROUNDS = ROUND_TYPES;
export const DEFAULT_GROUP_SIZE = 10;

export const MIN_CARDS = 2;
export const MAX_CARDS = 12;
export const MIN_TURN_SECONDS = 30;
export const MAX_TURN_SECONDS = 90;
export const MAX_ROUNDS = 6;
export const DEFAULT_VETO_SECONDS = 20;
export const MIN_VETO_SECONDS = 10;
export const MAX_VETO_SECONDS = 60;

/** Small groups write more cards and big ones fewer, so games last about as long. */
export function defaultSettings(groupSize: number): GameSettings {
  return {
    cardsPerPlayer: defaultCards(groupSize),
    turnSeconds: groupSize >= 12 ? 45 : 60,
    rounds: DEFAULT_ROUNDS,
    vetoSeconds: DEFAULT_VETO_SECONDS,
  };
}

/** The planning doc's table: up to this many people, and the cards each one writes. */
const CARDS_BY_GROUP_SIZE = [[4, 10], [5, 8], [6, 7], [7, 6], [9, 5], [12, 4], [19, 3]] as const;

function defaultCards(groupSize: number): number {
  return CARDS_BY_GROUP_SIZE.find(([upTo]) => groupSize <= upTo)?.[1] ?? 2;
}

export type SettingsError = "game_started" | "not_in_room" | "bad_setting";

/** Anyone in the lobby can change settings. Leaves out what didn't change, so two people can't undo each other. */
export function changeSettings(
  lobby: Lobby,
  playerId: PlayerId,
  change: Partial<GameSettings>,
): { ok: true; lobby: Lobby } | { ok: false; error: SettingsError } {
  const { room, myCards = {} } = lobby;
  const {
    cardsPerPlayer = room.settings.cardsPerPlayer,
    turnSeconds = room.settings.turnSeconds,
    rounds = room.settings.rounds,
    vetoSeconds = room.settings.vetoSeconds ?? DEFAULT_VETO_SECONDS,
  } = change;

  if (room.screen !== "lobby") return { ok: false, error: "game_started" };
  if (!room.players[playerId]) return { ok: false, error: "not_in_room" };
  if (
    !isBetween(cardsPerPlayer, MIN_CARDS, MAX_CARDS) ||
    !isBetween(turnSeconds, MIN_TURN_SECONDS, MAX_TURN_SECONDS) ||
    !isBetween(vetoSeconds, MIN_VETO_SECONDS, MAX_VETO_SECONDS) ||
    !isRoundList(rounds)
  ) {
    return { ok: false, error: "bad_setting" };
  }

  // Anyone who now has too few cards goes back to writing. Their cards stay saved.
  const players = Object.fromEntries(
    Object.entries(room.players).map(([id, player]) => {
      const needsMore = player.doneWriting && (myCards[id] ?? []).length < cardsPerPlayer;
      return [id, needsMore ? { ...player, doneWriting: false } : player];
    }),
  );
  const settings = { cardsPerPlayer, turnSeconds, rounds, vetoSeconds };
  return { ok: true, lobby: { ...lobby, room: { ...room, settings, players } } };
}

function isBetween(value: number, min: number, max: number): boolean {
  return Number.isInteger(value) && value >= min && value <= max;
}

function isRoundList(rounds: RoundType[]): boolean {
  return (
    Array.isArray(rounds) &&
    isBetween(rounds.length, 1, MAX_ROUNDS) &&
    rounds.every((round) => ROUND_TYPES.includes(round))
  );
}
