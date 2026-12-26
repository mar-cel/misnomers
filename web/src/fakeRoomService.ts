import { createRoom, joinRoom, type Room } from "@misnomers/shared";
import type { RoomService } from "./roomService";

const PLAYER_ID = "me";
const CODES = ["MOON", "LAMP", "KITE", "SOUP"];

/** Keeps rooms in memory on this phone. Starts with room FROG, with Gus and Hana in it. */
export function createFakeRoomService(): RoomService {
  const rooms = new Map<string, Room>();
  const watchers = new Map<string, Set<(room: Room) => void>>();

  function save(room: Room) {
    rooms.set(room.code, room);
    watchers.get(room.code)?.forEach((onChange) => onChange(room));
  }

  save({ ...createRoom("FROG"), players: { p1: { name: "Gus" }, p2: { name: "Hana" } } });

  return {
    playerId: PLAYER_ID,

    async createRoom() {
      const code = CODES.find((candidate) => !rooms.has(candidate));
      if (!code) throw new Error("The fake has run out of codes. Reload the page.");
      save(createRoom(code));
      return code;
    },

    async roomExists(code) {
      return rooms.has(code);
    },

    async joinRoom(code, name) {
      const room = rooms.get(code);
      if (!room) throw new Error(`No room ${code}`);
      const result = joinRoom(room, PLAYER_ID, name);
      if (result.ok) save(result.room);
      return result;
    },

    watchRoom(code, onChange) {
      const roomWatchers = watchers.get(code) ?? new Set();
      watchers.set(code, roomWatchers.add(onChange));
      const room = rooms.get(code);
      if (room) onChange(room);
      return () => roomWatchers.delete(onChange);
    },
  };
}
