import type { GameRoom, JoinResult, PlayerId, Room, Card, CardsError } from "@misnomers/shared";
import type { GameService } from "./gameService";

export const CONNECTION_ERROR = "Can't connect. Check your internet and try again.";

export type SubmitResult = { ok: true } | { ok: false; error: CardsError };

/** What the screens need from the backend. */
export interface RoomService {
  /** This phone's player. */
  playerId: PlayerId;
  /** Creates an empty room and returns its code. */
  createRoom(): Promise<string>;
  /** The room with this code, or null if there is none. */
  findRoom(code: string): Promise<Room | GameRoom | null>;
  joinRoom(code: string, name: string): Promise<JoinResult>;
  /** Replaces this player's cards and marks them done. */
  submitCards(code: string, cards: Card[]): Promise<SubmitResult>;
  /** The cards this player submitted. Nobody can read anyone else's. */
  myCards(code: string): Promise<Card[]>;
  /** Calls onChange now and after every change. Returns a function that stops watching. */
  watchRoom(code: string, onChange: (room: Room | GameRoom) => void): () => void;
  /** Anyone can start. If the rules say no, this resolves and the watched room shows why. */
  startGame(code: string, turnSeconds?: number): Promise<void>;
  /** The game being played in this room, once it has started. */
  openGame(code: string): GameService;
}
