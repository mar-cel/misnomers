import type { Animal } from "./animals";
import type { GameRoom, Team, TeamNames } from "./game";
import { DEFAULT_ADVANCED, DEFAULT_GROUP_SIZE, defaultSettings, type GameSettings } from "./settings";

export const MAX_NAME_LENGTH = 20;

export type PlayerId = string;

export interface Player {
  name: string;
  doneWriting?: boolean;
  aiCards?: number; // whole cards AI wrote for them, since the last Play again
  team?: Team; // in the lobby, the one from the last game
}

export interface Room {
  code: string;
  screen: "lobby" | GameRoom["screen"];
  players: Record<PlayerId, Player>;
  groupSize: number; // the creator's guess, for suggesting settings
  settings: GameSettings;
  // From the last game, for playing again with the same teams.
  teamNames?: TeamNames | null;
  teamAnimals?: Record<Team, Animal> | null;
}

export type JoinError = "name_required" | "name_too_long" | "name_taken" | "game_started" | "denied";

export type JoinResult =
  | { ok: true; room: Room }
  | { ok: false; error: JoinError };

/** What a phone hears back. The watched room shows the rest. */
export type JoinAnswer = { ok: true } | { ok: false; error: JoinError };

export function createRoom(
  code: string,
  groupSize = DEFAULT_GROUP_SIZE,
  maxTitleLength = DEFAULT_ADVANCED.maxTitleLength,
): Room {
  const settings = { ...defaultSettings(groupSize), maxTitleLength };
  return { code, screen: "lobby", players: {}, groupSize, settings };
}

/** Fills in what the database drops, such as empty players and nulls. Use on every room read from it. */
export function withPlayers<R extends Room | GameRoom>(room: R): R {
  // Lobbies made before settings existed get the defaults.
  const defaults = room.screen === "lobby" ? createRoom(room.code) : undefined;
  // Rooms made before a setting existed get its default too.
  const settings = { ...DEFAULT_ADVANCED, ...(room.settings ?? defaults?.settings) };
  return { ...defaults, ...room, settings, players: room.players ?? {} };
}

/** Returns a new room with the player added. Never changes the room passed in. */
export function joinRoom(room: Room, playerId: PlayerId, rawName: string): JoinResult {
  const name = rawName.trim();

  if (room.screen !== "lobby") return { ok: false, error: "game_started" };
  const error = checkName(room.players ?? {}, playerId, name); // The database drops empty objects.
  if (error) return { ok: false, error };

  // Same ID joining again (e.g. a retry) updates the name and keeps the rest of the player.
  return {
    ok: true,
    room: { ...room, players: { ...room.players, [playerId]: { ...room.players?.[playerId], name } } },
  };
}

/** Why this trimmed name can't be used, or null if it can. */
export function checkName(others: Record<PlayerId, { name: string }>, playerId: PlayerId, name: string): JoinError | null {
  if (name === "") return "name_required";
  if (name.length > MAX_NAME_LENGTH) return "name_too_long";
  const isTaken = Object.entries(others).some(
    ([id, other]) => id !== playerId && other.name.toLowerCase() === name.toLowerCase(),
  );
  return isTaken ? "name_taken" : null;
}
