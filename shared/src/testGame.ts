import { startGame, type Game, type GameResult, type GameRoom } from "./game";
import { defaultSettings } from "./settings";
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
export function newGame(cardCount = 3, changes: Partial<GameRoom> = {}): Game {
  const cards = Array.from({ length: cardCount }, (_, i) => ({ title: `card ${i + 1}` }));
  const settings = defaultSettings(10);
  const game = unwrap(startGame(lobby(4), cards, settings, noShuffle));
  // Without random names, so tests can say "Team A".
  return { ...game, room: { ...game.room, teamNames: null, teamAnimals: null, ...changes } };
}

/** What comes back after saving: the database drops nulls and empty objects and lists. */
export function saveAndLoad(game: Game): Game {
  return JSON.parse(JSON.stringify(game), (_key, value) => {
    const isEmpty = value === null || (typeof value === "object" && Object.keys(value).length === 0);
    return isEmpty ? undefined : value;
  });
}
