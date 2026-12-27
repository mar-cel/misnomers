import type { Lobby } from "./cards";
import type { Game } from "./game";
import type { PlayerId } from "./room";
import { withoutUndo } from "./undo";

/**
 * Gives a player's place to their new ID, after their phone lost its sign-in.
 * The key is a secret that only the phone that joined knows, so a name is never enough.
 * Returns null if the key fits nobody, or if the new ID already has a place.
 */
export function takeSeatBack<T extends Lobby | Game>(saved: T, newId: PlayerId, key: string): T | null {
  const oldId = Object.entries(saved.seatKeys ?? {}).find(([, seatKey]) => seatKey === key)?.[0];
  if (!oldId || saved.room.players[newId]) return null;

  const rename = (id: PlayerId) => (id === oldId ? newId : id);
  const renameKeys = <V>(byPlayer: Record<PlayerId, V>) =>
    Object.fromEntries(Object.entries(byPlayer).map(([id, value]) => [rename(id), value]));

  const { room } = saved;
  const { record, undo, recap } = saved as Game;
  const inGame = "turn" in room && {
    ...(room.requests && {
      requests: Object.fromEntries(Object.entries(room.requests).map(([id, request]) => [
        rename(id),
        { ...request, ...(request.declinedBy && { declinedBy: renameKeys(request.declinedBy) }) },
      ])),
    }),
    turn: { ...room.turn, clueGiver: rename(room.turn.clueGiver) },
    lastTurn: room.lastTurn ? { ...room.lastTurn, clueGiver: rename(room.lastTurn.clueGiver) } : null,
    ...(room.vetoes && {
      vetoes: Object.fromEntries(Object.entries(room.vetoes).map(([id, veto]) => [id, { ...veto, votes: renameKeys(veto.votes) }])),
    }),
  };
  const moved = {
    ...saved,
    ...(recap && { recap: { ...recap, playerId: rename(recap.playerId) } }),
    room: { ...room, players: renameKeys(room.players), ...inGame },
    seatKeys: renameKeys(saved.seatKeys!),
    ...(saved.myCards && { myCards: renameKeys(saved.myCards) }),
    ...(saved.pastCards && { pastCards: saved.pastCards.map(renameKeys) }),
    ...(record && { record: { ...record, numbers: renameKeys(record.numbers) } }),
  } as T;
  // A saved round end still has the old ID.
  return undo?.roundEnd ? (withoutUndo(moved as Game) as T) : moved;
}
