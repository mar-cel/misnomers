import type { Lobby } from "./cards";
import type { PlayerId } from "./room";

export type RoundType = "say_anything" | "one_word" | "charades";

/** A round the group made up. */
export interface CustomRound {
  name: string;
  rule: string;
}

export type Round = RoundType | CustomRound;

/** Most groups never change these, so they sit in a collapsed section. */
export interface AdvancedSettings {
  skipsPerTurn: number | null; // null means no limit
  vetoes: boolean;
  vetoSeconds: number;
  tapAlerts: boolean; // the Got it and Skipped messages on other phones
  roundCards: boolean; // the guessed cards, listed after each round
  duplicateCheck: boolean;
  aiHelp: boolean; // descriptions, and duplicates in other words
  maxTitleLength: number; // picked on the Create game screen, then fixed
}

export interface GameSettings extends AdvancedSettings {
  cardsPerPlayer: number;
  turnSeconds: number;
  rounds: Round[];
}

/** What can still change in the lobby. */
export type SettingsChange = Partial<Omit<GameSettings, "maxTitleLength">>;

export const ROUND_TYPES: RoundType[] = ["say_anything", "one_word", "charades"];
export const DEFAULT_ROUNDS = ROUND_TYPES;
export const DEFAULT_GROUP_SIZE = 10;

export const MIN_CARDS = 2;
export const MAX_CARDS = 12;
export const MIN_TURN_SECONDS = 30;
export const MAX_TURN_SECONDS = 90;
export const TURN_SECONDS_STEP = 5;
export const MAX_ROUNDS = 6;
export const MAX_ROUND_NAME_LENGTH = 20;
export const MAX_ROUND_RULE_LENGTH = 100; // so it fits on the turn screen
export const MAX_SKIPS = 10;
export const MIN_VETO_SECONDS = 10;
export const MAX_VETO_SECONDS = 60;
export const VETO_SECONDS_STEP = 5;
export const MIN_TITLE_LENGTH = 20;
export const MAX_TITLE_LENGTH = 100;

export const DEFAULT_ADVANCED: AdvancedSettings = {
  skipsPerTurn: null,
  vetoes: true,
  vetoSeconds: 20,
  tapAlerts: true,
  roundCards: true,
  duplicateCheck: true,
  aiHelp: true,
  maxTitleLength: 60,
};

/** Small groups write more cards and big ones fewer, so games last about as long. */
export function defaultSettings(groupSize: number): GameSettings {
  return {
    cardsPerPlayer: defaultCards(groupSize),
    turnSeconds: groupSize >= 12 ? 45 : 60,
    rounds: DEFAULT_ROUNDS,
    ...DEFAULT_ADVANCED,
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
  change: SettingsChange,
): { ok: true; lobby: Lobby } | { ok: false; error: SettingsError } {
  const { room, myCards = {} } = lobby;
  const settings = pickChanges(room.settings, change);
  const { cardsPerPlayer } = settings;

  if (room.screen !== "lobby") return { ok: false, error: "game_started" };
  if (!room.players[playerId]) return { ok: false, error: "not_in_room" };
  if (!isValid(settings)) return { ok: false, error: "bad_setting" };

  // Whoever now has too few cards goes back to writing, and whoever now has enough is done. All cards stay saved.
  const players = Object.fromEntries(
    Object.entries(room.players).map(([id, player]) => {
      const doneWriting = (myCards[id] ?? []).length >= cardsPerPlayer;
      return [id, doneWriting === Boolean(player.doneWriting) ? player : { ...player, doneWriting }];
    }),
  );
  return { ok: true, lobby: { ...lobby, room: { ...room, settings, players } } };
}

/** Takes only the fields that can change, because the request can hold anything. */
function pickChanges(settings: GameSettings, change: SettingsChange): GameSettings {
  const {
    cardsPerPlayer = settings.cardsPerPlayer,
    turnSeconds = settings.turnSeconds,
    rounds = settings.rounds,
    skipsPerTurn = settings.skipsPerTurn,
    vetoes = settings.vetoes,
    vetoSeconds = settings.vetoSeconds,
    tapAlerts = settings.tapAlerts,
    roundCards = settings.roundCards,
    duplicateCheck = settings.duplicateCheck,
    aiHelp = settings.aiHelp,
  } = change;
  return { ...settings, cardsPerPlayer, turnSeconds, rounds: cleanRounds(rounds), skipsPerTurn, vetoes, vetoSeconds, tapAlerts, roundCards, duplicateCheck, aiHelp };
}

function isValid(settings: GameSettings): boolean {
  const { skipsPerTurn, vetoes, tapAlerts, roundCards, duplicateCheck, aiHelp } = settings;
  return (
    isBetween(settings.cardsPerPlayer, MIN_CARDS, MAX_CARDS) &&
    isBetween(settings.turnSeconds, MIN_TURN_SECONDS, MAX_TURN_SECONDS) &&
    isRoundList(settings.rounds) &&
    (skipsPerTurn === null || isBetween(skipsPerTurn, 0, MAX_SKIPS)) &&
    isBetween(settings.vetoSeconds, MIN_VETO_SECONDS, MAX_VETO_SECONDS) &&
    [vetoes, tapAlerts, roundCards, duplicateCheck, aiHelp].every((value) => typeof value === "boolean")
  );
}

export function isTitleLength(value: unknown): value is number {
  return isBetween(value as number, MIN_TITLE_LENGTH, MAX_TITLE_LENGTH);
}

function isBetween(value: number, min: number, max: number): boolean {
  return Number.isInteger(value) && value >= min && value <= max;
}

function isRoundList(rounds: Round[]): boolean {
  return (
    Array.isArray(rounds) &&
    isBetween(rounds.length, 1, MAX_ROUNDS) &&
    rounds.every((round) => ROUND_TYPES.includes(round as RoundType) || isCustomRound(round))
  );
}

function isCustomRound(round: unknown): boolean {
  const { name, rule } = (round ?? {}) as Partial<CustomRound>;
  return isText(name, MAX_ROUND_NAME_LENGTH) && isText(rule, MAX_ROUND_RULE_LENGTH);
}

function isText(value: unknown, maxLength: number): boolean {
  return typeof value === "string" && value.trim() !== "" && value.length <= maxLength;
}

/** Keeps only the two fields of a custom round, because the request can hold anything. */
function cleanRounds(rounds: Round[]): Round[] {
  if (!Array.isArray(rounds)) return rounds; // isValid rejects it
  return rounds.map((round) => (isCustomRound(round) ? cleanRound(round as CustomRound) : round));
}

export function cleanRound({ name, rule }: CustomRound): CustomRound {
  return { name: name.trim(), rule: rule.trim() };
}
