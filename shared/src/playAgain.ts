import type { Lobby } from "./cards";
import type { Game, GameError } from "./game";
import type { Player, PlayerId } from "./room";
import { isVoting } from "./veto";

/**
 * Takes a finished game back to the lobby: same people, teams, settings and code, but no cards yet.
 * People still waiting to join come along, unless everyone declined them. They can join with the code.
 */
export function playAgain(
  game: Game,
  playerId: PlayerId,
): { ok: true; lobby: Lobby } | { ok: false; error: GameError } {
  const { room, myCards, pastCards = [], seatKeys = {}, record } = game;

  // Also makes a second tap harmless, because the room is a lobby by then.
  if (room.screen !== "results") return { ok: false, error: "wrong_screen" };
  if (isVoting(room)) return { ok: false, error: "vote_open" };
  if (!room.players[playerId]) return { ok: false, error: "not_in_game" };

  const waiting = Object.entries(room.requests ?? {}).filter(([, { deniedUntil }]) => deniedUntil === undefined);
  const players: Record<PlayerId, Player> = Object.fromEntries([
    ...Object.entries(room.players).map(([id, { name, team }]) => [id, { name, team }]),
    ...waiting.map(([id, { name }]) => [id, { name }]),
  ]);
  return {
    ok: true,
    lobby: {
      room: {
        code: room.code,
        screen: "lobby",
        players,
        groupSize: Object.keys(players).length,
        settings: room.settings,
        teamNames: room.teamNames ?? null,
        teamAnimals: room.teamAnimals ?? null,
      },
      pastCards: myCards ? [...pastCards, myCards] : pastCards,
      seatKeys,
      ...(record && { previousGameId: record.id }),
    },
  };
}
