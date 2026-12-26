import { pickAnimals } from "./animals";
import { battingOrder, type Game, type GamePlayer, type GameResult, type Random, shuffle, type Team } from "./game";
import type { Player, PlayerId } from "./room";

/** Random teams and batting orders. Never the same split as before, so a shuffle always changes something. */
export function splitTeams(before: Record<PlayerId, Player>, random: Random): Record<PlayerId, GamePlayer> {
  const ids = shuffle(Object.keys(before), random);
  const teamA = ids.slice(0, Math.ceil(ids.length / 2));
  const teamB = ids.slice(teamA.length);

  // Trading one person from each team is enough. New people don't have a team from before.
  const a = teamA.findIndex((id) => before[id]!.team);
  const b = teamB.findIndex((id) => before[id]!.team);
  const old = (team: PlayerId[]) => new Set(team.flatMap((id) => before[id]!.team ?? []));
  if (a >= 0 && b >= 0 && old(teamA).size === 1 && old(teamB).size === 1) {
    [teamA[a], teamB[b]] = [teamB[b]!, teamA[a]!];
  }

  const place = (team: Team) => (id: PlayerId, order: number) => [id, { ...before[id]!, team, order }];
  return Object.fromEntries([...teamA.map(place("A")), ...teamB.map(place("B"))]);
}

/** The smaller team starts. */
export function pickStarter(players: Record<PlayerId, GamePlayer>, random: Random): Team {
  const sizeA = battingOrder(players, "A").length;
  const sizeB = battingOrder(players, "B").length;
  if (sizeA === sizeB) return random() < 0.5 ? "A" : "B";
  return sizeA < sizeB ? "A" : "B";
}

/** Anyone can shuffle, as often as they like, until the first turn starts. */
export function shuffleTeams(game: Game, playerId: PlayerId, random: Random): GameResult {
  const { room } = game;
  if (room.screen !== "teams") return { ok: false, error: "wrong_screen" };
  if (!room.players[playerId]) return { ok: false, error: "not_in_game" };

  const players = splitTeams(room.players, random);
  const roundStarter = pickStarter(players, random);
  const turn = { ...room.turn, clueGiver: battingOrder(players, roundStarter)[0]! };
  // The names belonged to the old teams.
  const shuffled = { ...room, players, roundStarter, nextUp: { A: 0, B: 0 }, turn, ...pickAnimals(random), naming: null };
  return { ok: true, game: { ...game, room: shuffled } };
}
