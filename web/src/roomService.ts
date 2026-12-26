import type { JoinResult, PlayerId, Room, Card, CardsError } from "@misnomers/shared";

export const CONNECTION_ERROR = "Can't connect. Check your internet and try again.";

export type SubmitResult = { ok: true } | { ok: false; error: CardsError };

/** What the screens need from the backend. */
export interface RoomService {
  /** This phone's player. */
  playerId: PlayerId;
  /** Creates an empty room and returns its code. */
  createRoom(): Promise<string>;
  roomExists(code: string): Promise<boolean>;
  joinRoom(code: string, name: string): Promise<JoinResult>;
  /** Replaces this player's cards and marks them done. */
  submitCards(code: string, cards: Card[]): Promise<SubmitResult>;
  /** The cards this player submitted. Nobody can read anyone else's. */
  myCards(code: string): Promise<Card[]>;
  /** Calls onChange now and after every change. Returns a function that stops watching. */
  watchRoom(code: string, onChange: (room: Room) => void): () => void;
}
