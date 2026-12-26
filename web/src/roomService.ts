import type { JoinResult, PlayerId, Room } from "@misnomers/shared";

export const CONNECTION_ERROR = "Can't connect. Check your internet and try again.";

/** What the screens need from the backend. */
export interface RoomService {
  /** This phone's player. */
  playerId: PlayerId;
  /** Creates an empty room and returns its code. */
  createRoom(): Promise<string>;
  roomExists(code: string): Promise<boolean>;
  joinRoom(code: string, name: string): Promise<JoinResult>;
  /** Calls onChange now and after every change. Returns a function that stops watching. */
  watchRoom(code: string, onChange: (room: Room) => void): () => void;
}
