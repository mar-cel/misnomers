import { DEFAULT_ROUNDS, startGame, type Game, type GameResult, type GameRoom } from "./game";
import { createRoom, joinRoom } from "./room";

// Helpers for tests only.

/** With this, shuffle leaves the order alone and team B wins the coin toss. */
export const noShuffle = () => 0.999;

export function unwrap(result: GameResult): Game {
  if (!result.ok) throw new Error(result.error);
  return result.game;
}

export function lobby(playerCount: number) {
  let room = createRoom("FROG");
  for (let i = 1; i <= playerCount; i++) {
    const result = joinRoom(room, `p${i}`, `Player ${i}`);
    if (!result.ok) throw new Error(result.error);
    room = result.room;
  }
  return room;
}

/** Four players: A is p1, p2 and B is p3, p4. B starts, so p3 is up first. */
export function newGame(wordCount = 3, changes: Partial<GameRoom> = {}): Game {
  const words = Array.from({ length: wordCount }, (_, i) => ({ word: `word ${i + 1}` }));
  const settings = { turnSeconds: 60, rounds: DEFAULT_ROUNDS };
  const game = unwrap(startGame(lobby(4), words, settings, noShuffle));
  return { ...game, room: { ...game.room, ...changes } };
}

/** What comes back after saving: the database drops nulls and empty objects and lists. */
export function saveAndLoad(game: Game): Game {
  return JSON.parse(JSON.stringify(game), (_key, value) => {
    const isEmpty = value === null || (typeof value === "object" && Object.keys(value).length === 0);
    return isEmpty ? undefined : value;
  });
}
