import { createRoom, joinRoom, submitWords, type Lobby, type Room } from "@misnomers/shared";
import type { RoomService } from "./roomService";

const PLAYER_ID = "me";
const CODES = ["MOON", "LAMP", "KITE", "SOUP"];

/** For tests. Keeps rooms in memory. Starts with room FROG, where Gus is done and Hana is writing. */
export function createFakeRoomService(): RoomService {
  const lobbies = new Map<string, Lobby>();
  const watchers = new Map<string, Set<(room: Room) => void>>();

  function save(lobby: Lobby) {
    const { code } = lobby.room;
    lobbies.set(code, lobby);
    watchers.get(code)?.forEach((onChange) => onChange(lobby.room));
  }

  function find(code: string): Lobby {
    const lobby = lobbies.get(code);
    if (!lobby) throw new Error(`No room ${code}`);
    return lobby;
  }

  const players = { p1: { name: "Gus", doneWriting: true }, p2: { name: "Hana" } };
  save({ room: { ...createRoom("FROG"), players } });

  return {
    playerId: PLAYER_ID,

    async createRoom() {
      const code = CODES.find((candidate) => !lobbies.has(candidate));
      if (!code) throw new Error("The fake has run out of codes. Reload the page.");
      save({ room: createRoom(code) });
      return code;
    },

    async roomExists(code) {
      return lobbies.has(code);
    },

    async joinRoom(code, name) {
      const lobby = find(code);
      const result = joinRoom(lobby.room, PLAYER_ID, name);
      if (result.ok) save({ ...lobby, room: result.room });
      return result;
    },

    async submitWords(code, words) {
      const result = submitWords(find(code), PLAYER_ID, words);
      if (!result.ok) return result;
      save(result.lobby);
      return { ok: true };
    },

    async myWords(code) {
      return find(code).myWords?.[PLAYER_ID] ?? [];
    },

    watchRoom(code, onChange) {
      const roomWatchers = watchers.get(code) ?? new Set();
      watchers.set(code, roomWatchers.add(onChange));
      const lobby = lobbies.get(code);
      if (lobby) onChange(lobby.room);
      return () => roomWatchers.delete(onChange);
    },
  };
}
