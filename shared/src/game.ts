import type { Player, PlayerId, Room } from "./room";

export const MIN_PLAYERS = 4;

export type Team = "A" | "B";
export type RoundType = "say_anything" | "one_word" | "charades";

export interface GameSettings {
  turnSeconds: number;
  rounds: RoundType[];
}

export const DEFAULT_ROUNDS: RoundType[] = ["say_anything", "one_word", "charades"];

export interface WordEntry {
  word: string;
  description?: string;
}

export interface GamePlayer extends Player {
  team: Team;
  order: number; // batting order within the team, from 0
}

export interface Turn {
  clueGiver: PlayerId; // before the turn starts, this is who's up next
  startedAt: number | null; // server time in ms, null until the clue giver taps Start
  step: number; // goes up with every Got it and Skip, for the whole game
  points: number;
  wordsLeft: number; // includes the word being played
}

/** What everyone in the room can read. */
export interface GameRoom {
  code: string;
  screen: "teams" | "turn" | "between_turns" | "between_rounds" | "results";
  players: Record<PlayerId, GamePlayer>;
  settings: GameSettings;
  round: number; // from 1
  roundStarter: Team;
  nextUp: Record<Team, number>; // each team's place in its batting order
  turn: Turn;
  lastTurn: { clueGiver: PlayerId; points: number } | null;
  scores: Record<Team, number>[]; // one entry per round
}

/** The whole game, split by who can read it. Only our function sees all of it. */
export interface Game {
  room: GameRoom;
  currentWord: (WordEntry & { id: string }) | null; // only the clue giver can read
  deck: {
    words: Record<string, WordEntry>;
    order: string[]; // words still to play this round, without the current one
  };
}

export type GameError =
  | "game_started"
  | "too_few_players"
  | "no_words"
  | "no_rounds"
  | "wrong_screen"
  | "not_in_game"
  | "not_your_turn"
  | "stale_tap"
  | "time_up"
  | "time_left";

export type GameResult = { ok: true; game: Game } | { ok: false; error: GameError };

/** Returns a number from 0 up to 1, like Math.random. Tests pass a fixed one. */
export type Random = () => number;

/** Locks the lobby: splits the teams, shuffles the deck and picks who goes first. */
export function startGame(
  room: Room,
  words: WordEntry[],
  settings: GameSettings,
  random: Random,
): GameResult {
  const ids = shuffle(Object.keys(room.players ?? {}), random);

  if (room.screen !== "lobby") return { ok: false, error: "game_started" };
  if (ids.length < MIN_PLAYERS) return { ok: false, error: "too_few_players" };
  if (words.length === 0) return { ok: false, error: "no_words" };
  if (settings.rounds.length === 0) return { ok: false, error: "no_rounds" };

  // The IDs are shuffled, so the first half is a random team in a random order.
  const half = Math.ceil(ids.length / 2);
  const players: Record<PlayerId, GamePlayer> = {};
  ids.forEach((id, i) => {
    const team = i < half ? "A" : "B";
    players[id] = { ...room.players[id]!, team, order: i < half ? i : i - half };
  });

  // With an odd number, B is the smaller team and starts.
  const starter: Team = ids.length % 2 === 1 ? "B" : random() < 0.5 ? "A" : "B";
  const deckWords = Object.fromEntries(words.map((word, i) => [`w${i + 1}`, word]));

  return {
    ok: true,
    game: {
      room: {
        code: room.code,
        screen: "teams",
        players,
        settings,
        round: 1,
        roundStarter: starter,
        nextUp: { A: 0, B: 0 },
        turn: {
          clueGiver: battingOrder(players, starter)[0]!,
          startedAt: null,
          step: 0,
          points: 0,
          wordsLeft: words.length,
        },
        lastTurn: null,
        scores: settings.rounds.map(() => ({ A: 0, B: 0 })),
      },
      currentWord: null,
      deck: { words: deckWords, order: shuffle(Object.keys(deckWords), random) },
    },
  };
}

export function battingOrder(players: Record<PlayerId, GamePlayer>, team: Team): PlayerId[] {
  return Object.entries(players)
    .filter(([, player]) => player.team === team)
    .sort(([, a], [, b]) => a.order - b.order)
    .map(([id]) => id);
}

export function otherTeam(team: Team): Team {
  return team === "A" ? "B" : "A";
}

export function totalScores(room: GameRoom): Record<Team, number> {
  return room.scores.reduce((sum, round) => ({ A: sum.A + round.A, B: sum.B + round.B }), {
    A: 0,
    B: 0,
  });
}

/** Who is ahead. On the results screen, that's the winner. */
export function leader(room: GameRoom): Team | "tie" {
  const { A, B } = totalScores(room);
  return A === B ? "tie" : A > B ? "A" : "B";
}

/** Fisher-Yates: every order is equally likely. Returns a new array. */
export function shuffle<T>(items: T[], random: Random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}
