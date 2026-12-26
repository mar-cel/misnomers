import type { Lobby } from "./cards";
import type { Game, GameError } from "./game";
import type { PlayerId } from "./room";

/** Takes a finished game back to the lobby: same people, teams, settings and code, but no cards yet. */
export function playAgain(
  game: Game,
  playerId: PlayerId,
): { ok: true; lobby: Lobby } | { ok: false; error: GameError } {
  const { room, myCards, pastCards = [], seatKeys = {} } = game;

  // Also makes a second tap harmless, because the room is a lobby by then.
  if (room.screen !== "results") return { ok: false, error: "wrong_screen" };
  if (!room.players[playerId]) return { ok: false, error: "not_in_game" };

  const players = Object.fromEntries(
    Object.entries(room.players).map(([id, { name, team }]) => [id, { name, team }]),
  );
  return {
    ok: true,
    lobby: {
      room: {
        code: room.code,
        screen: "lobby",
        players,
        groupSize: Object.keys(players).length,
        settings: room.settings,
        ...(room.teamNames && { teamNames: room.teamNames }),
      },
      pastCards: myCards ? [...pastCards, myCards] : pastCards,
      seatKeys,
    },
  };
}
