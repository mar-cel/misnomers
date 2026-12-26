import { isSameTitle } from "./duplicates";
import { battingOrder, otherTeam, type Game, type GameResult, type GameRoom, type Team } from "./game";
import type { PlayerId, Room } from "./room";

export const MAX_TEAM_NAME_LENGTH = 20;

/** What to call a team on screen. */
export function teamName(room: Room | GameRoom, team: Team): string {
  return room.teamNames?.[team] ?? `Team ${team}`;
}

/**
 * The one person who can name this team: the last to give clues, so they aren't getting ready to start.
 * The order is shuffled for every game, so it's a random person, and someone else takes over if they leave.
 */
export function teamNamer(room: GameRoom, team: Team): PlayerId {
  return battingOrder(room.players, team).at(-1)!;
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

/** Names the player's own team. Optional, and possible on every screen except during a turn and the results. */
export function nameTeam(game: Game, playerId: PlayerId, name: string): GameResult {
  const { room } = game;
  const team = room.players[playerId]?.team;
  if (!team) return { ok: false, error: "not_in_game" };
  if (!["teams", "between_turns", "between_rounds"].includes(room.screen)) return { ok: false, error: "wrong_screen" };
  if (playerId !== teamNamer(room, team)) return { ok: false, error: "not_your_turn" };
  const error = checkTeamName(room, team, name);
  if (error) return { ok: false, error };
  return { ok: true, game: { ...game, room: { ...room, teamNames: { ...room.teamNames, [team]: name.trim() } } } };
}
