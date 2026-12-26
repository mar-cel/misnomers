import type { Animal } from "./animals";
import { isSameTitle } from "./duplicates";
import { otherTeam, type Game, type GameResult, type GameRoom, type Team } from "./game";
import type { PlayerId } from "./room";

export const MAX_TEAM_NAME_LENGTH = 20;

/** What to call a team on screen. */
export function teamName(room: GameRoom, team: Team): string {
  return room.teamNames?.[team] ?? `Team ${team}`;
}

/** Long enough to type a name. After this a teammate can take over, in case the phone was locked or put away. */
export const NAMING_MS = 60_000;

/** Who is typing this team's name right now. They keep the others out until they save, cancel or run out of time. */
export function teamNamer(room: GameRoom, team: Team, now: number): PlayerId | null {
  const { playerId, since } = room.naming?.[team] ?? {};
  if (!playerId || room.players[playerId]?.team !== team) return null; // They may have left.
  return now < since! + NAMING_MS ? playerId : null;
}

/** On the screens where everyone is waiting for the next turn. */
export function canNameTeam(room: GameRoom): boolean {
  return ["teams", "between_turns", "between_rounds"].includes(room.screen);
}

/** Opens the name for typing, for one teammate at a time, or lets go of it again. */
export function editTeamName(game: Game, playerId: PlayerId, editing: boolean, now: number): GameResult {
  const { room } = game;
  const team = room.players[playerId]?.team;
  if (!team) return { ok: false, error: "not_in_game" };
  if (!canNameTeam(room)) return { ok: false, error: "wrong_screen" };
  if (isTakenByOther(room, team, playerId, now)) return { ok: false, error: "name_in_use" };
  const naming = { ...room.naming, [team]: editing ? { playerId, since: now } : null };
  return { ok: true, game: { ...game, room: { ...room, naming } } };
}

function isTakenByOther(room: GameRoom, team: Team, playerId: PlayerId, now: number): boolean {
  const namer = teamNamer(room, team, now);
  return namer !== null && namer !== playerId;
}

export type TeamNameError = "name_required" | "name_too_long" | "name_taken";

/** Phones check this too, to show what's wrong. */
export function checkTeamName(room: GameRoom, team: Team, rawName: string): TeamNameError | null {
  const name = rawName.trim();
  const other = otherTeam(team);
  if (name === "") return "name_required";
  if (name.length > MAX_TEAM_NAME_LENGTH) return "name_too_long";
  // "Team B" would be confusing for team A, even if B has another name.
  if (isSameTitle(name, teamName(room, other)) || isSameTitle(name, `Team ${other}`)) return "name_taken";
  return null;
}

/** Changes the name and icon of the player's own team, unless a teammate is typing. Also right after time ran out, if nobody took over. */
export function nameTeam(game: Game, playerId: PlayerId, name: string, now: number, animal?: Animal): GameResult {
  const { room } = game;
  const team = room.players[playerId]?.team;
  if (!team) return { ok: false, error: "not_in_game" };
  if (!canNameTeam(room)) return { ok: false, error: "wrong_screen" };
  if (isTakenByOther(room, team, playerId, now)) return { ok: false, error: "name_in_use" };
  const error = checkTeamName(room, team, name);
  if (error) return { ok: false, error };
  const { teamAnimals } = room;
  if (animal && animal === teamAnimals?.[otherTeam(team)]) return { ok: false, error: "icon_taken" };
  const teamNames = { ...room.teamNames, [team]: name.trim() };
  // Games from before teams had animals keep the plain icon.
  const animals = animal && teamAnimals ? { ...teamAnimals, [team]: animal } : teamAnimals;
  return { ok: true, game: { ...game, room: { ...room, teamNames, teamAnimals: animals ?? null, naming: { ...room.naming, [team]: null } } } };
}
