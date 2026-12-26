import type { Lobby } from "./cards";
import { battingOrder, type Game, type GameError, type GameRoom, type Team } from "./game";
import type { PlayerId } from "./room";
import { withoutUndo } from "./undo";
import { isVoting } from "./veto";

/** A clue giver and someone to guess. */
export const MIN_TEAM_SIZE = 2;

export type RemoveResult = { ok: true; saved: Lobby | Game } | { ok: false; error: GameError };

/** Anyone can take someone out, in the lobby or between turns. After the game, people can only leave themselves. */
export function removePlayer(saved: Lobby | Game, playerId: PlayerId, removedId: PlayerId): RemoveResult {
  const { room } = saved;
  if (!room.players[playerId]) return { ok: false, error: "not_in_game" };
  if (!room.players[removedId]) return { ok: false, error: "stale_tap" }; // Someone else was faster.

  if (room.screen === "lobby") return { ok: true, saved: removeFromLobby(saved as Lobby, removedId) };
  const isLeavingResults = room.screen === "results" && playerId === removedId;
  if (room.screen === "turn" || (room.screen === "results" && !isLeavingResults)) return { ok: false, error: "wrong_screen" };

  const gameRoom = room as GameRoom;
  if (isVoting(gameRoom)) return { ok: false, error: "vote_open" };
  const isTeamTooSmall = !canRemove(gameRoom, removedId);
  if (isTeamTooSmall && !isLeavingResults) return { ok: false, error: "team_too_small" };
  const seatKeys = withoutSeatKey(saved, removedId);
  // Their cards stay in the deck, because they may already be scored.
  const newRoom = removeFromGame(gameRoom, removedId);
  // Without the last turn, no veto can reopen a game that's short of people.
  if (isTeamTooSmall) newRoom.lastTurn = null;
  const removed = { ...saved, seatKeys, room: newRoom } as Game;
  return { ok: true, saved: withoutUndo(removed) };
}

export function canRemove(room: GameRoom, removedId: PlayerId): boolean {
  return battingOrder(room.players, room.players[removedId]!.team).length > MIN_TEAM_SIZE;
}

/** Without the key, their phone can't take the place back. */
function withoutSeatKey(saved: Lobby | Game, removedId: PlayerId): Record<PlayerId, string> {
  const { [removedId]: _key, ...seatKeys } = saved.seatKeys ?? {};
  return seatKeys;
}

export function removeFromLobby(lobby: Lobby, removedId: PlayerId): Lobby {
  const { [removedId]: _player, ...players } = lobby.room.players;
  const { [removedId]: _cards, ...myCards } = lobby.myCards ?? {};
  return { ...lobby, room: { ...lobby.room, players }, myCards, seatKeys: withoutSeatKey(lobby, removedId) };
}

function removeFromGame(room: GameRoom, removedId: PlayerId): GameRoom {
  const { [removedId]: removed, ...players } = room.players;
  const team: Team = removed!.team;
  const place = battingOrder(room.players, team).indexOf(removedId);
  const order = battingOrder(players, team);

  // nextUp is a place in the order, so it moves up when someone before it leaves.
  const oldNext = room.nextUp[team];
  const next = (place < oldNext ? oldNext - 1 : oldNext) % Math.max(1, order.length);
  const wasUp = room.turn.clueGiver === removedId;
  return {
    ...room,
    players,
    nextUp: { ...room.nextUp, [team]: next },
    turn: wasUp ? { ...room.turn, clueGiver: order[next] ?? removedId } : room.turn,
    lastTurn: room.lastTurn?.clueGiver === removedId ? null : (room.lastTurn ?? null),
  };
}
