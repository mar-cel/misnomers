import type { GameRoom, Team, TeamNames } from "./game";
import { DEFAULT_GROUP_SIZE, defaultSettings, type GameSettings } from "./settings";

export const MAX_NAME_LENGTH = 20;

export type PlayerId = string;

export interface Player {
  name: string;
  doneWriting?: boolean;
  team?: Team; // in the lobby, only after Play again
}

export interface Room {
  code: string;
  screen: "lobby" | GameRoom["screen"];
  players: Record<PlayerId, Player>;
  groupSize: number; // the creator's guess, for suggesting settings
  settings: GameSettings;
  teamNames?: TeamNames; // only after Play again
}

export type JoinError = "name_required" | "name_too_long" | "name_taken" | "game_started";

export type JoinResult =
  | { ok: true; room: Room }
  | { ok: false; error: JoinError };

export function createRoom(code: string, groupSize = DEFAULT_GROUP_SIZE): Room {
  return { code, screen: "lobby", players: {}, groupSize, settings: defaultSettings(groupSize) };
}

/** Fills in players, because the database drops empty objects. Use on every room read from it. */
export function withPlayers<R extends Room | GameRoom>(room: R): R {
  // Lobbies made before settings existed get the defaults.
  const defaults = room.screen === "lobby" ? createRoom(room.code) : {};
  return { ...defaults, ...room, players: room.players ?? {} };
}

/** Returns a new room with the player added. Never changes the room passed in. */
export function joinRoom(room: Room, playerId: PlayerId, rawName: string): JoinResult {
  const name = rawName.trim();

  if (room.screen !== "lobby") return { ok: false, error: "game_started" };
  if (name === "") return { ok: false, error: "name_required" };
  if (name.length > MAX_NAME_LENGTH) return { ok: false, error: "name_too_long" };
  if (isNameTaken(room, playerId, name)) return { ok: false, error: "name_taken" };

  // Same ID joining again (e.g. a retry) updates the name and keeps the rest of the player.
  return {
    ok: true,
    room: { ...room, players: { ...room.players, [playerId]: { ...room.players?.[playerId], name } } },
  };
}

function isNameTaken(room: Room, playerId: PlayerId, name: string): boolean {
  // The database drops empty objects, so players can be missing.
  return Object.entries(room.players ?? {}).some(
    ([id, player]) => id !== playerId && player.name.toLowerCase() === name.toLowerCase(),
  );
}
