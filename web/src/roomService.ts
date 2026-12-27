import type { GameRoom, JoinAnswer, PlayerId, Room, Card, CardsRejected, SaveCardResult, SettingsChange, StartOptions, WrittenCard } from "@misnomers/shared";
import type { GameService } from "./gameService";

export const CONNECTION_ERROR = "Can't connect. Check your internet and try again.";

export type SubmitResult = { ok: true } | CardsRejected;

/** What the screens need from the backend. */
export interface RoomService {
  /** This phone's player. */
  playerId: PlayerId;
  /** False while AI is off for the whole app. Each game also has its own setting. */
  hasAi: boolean;
  /** Creates an empty room with settings for about this many people, and returns its code. */
  createRoom(groupSize: number, maxTitleLength?: number): Promise<string>;
  /**
   * The room with this code, or null if there is none. If this phone had a place in it
   * under a sign-in it has since lost, it gets that place back first.
   */
  findRoom(code: string): Promise<Room | GameRoom | null>;
  /** With `ask`, a game that has started gets a request to join, which the watched room shows. */
  joinRoom(code: string, name: string, ask?: boolean): Promise<JoinAnswer>;
  /** Takes back this player's request to join. */
  cancelRequest(code: string): Promise<void>;
  /** Adds a card, or replaces the one called oldTitle, unless someone already wrote it. The watched room shows who's done. */
  saveCard(code: string, card: Card, oldTitle?: string): Promise<SaveCardResult>;
  /** Replaces all of this player's cards at once. For debug mode. */
  submitCards(code: string, cards: Card[]): Promise<SubmitResult>;
  /** A description AI wrote for this card, or null if it has none. It's saved too, unless the card has changed. */
  suggestDescription(code: string, title: string): Promise<string | null>;
  /** A whole card from AI, not saved yet, or null if it can't write one. Each player gets a few per game. */
  writeCard(code: string): Promise<WrittenCard | null>;
  /** Deletes some of this player's cards. With too few left, the watched room shows them as writing. */
  deleteCards(code: string, titles: string[]): Promise<void>;
  /** Changes only the settings given. If the rules say no, this resolves and the watched room shows why. */
  changeSettings(code: string, change: SettingsChange): Promise<void>;
  /** The cards this player saved. Nobody can read anyone else's. */
  myCards(code: string): Promise<Card[]>;
  /**
   * Calls onChange now and after every change, and onClosed if the room is gone.
   * Returns a function that stops watching.
   */
  watchRoom(code: string, onChange: (room: Room | GameRoom) => void, onClosed?: () => void): () => void;
  /** Takes someone out of the lobby. */
  removePlayer(code: string, removedId: PlayerId): Promise<void>;
  /** Anyone can start. If the rules say no, this resolves and the watched room shows why. */
  startGame(code: string, options?: StartOptions & { debug?: boolean }): Promise<void>;
  /** The game being played in this room, once it has started. */
  openGame(code: string): GameService;
}
