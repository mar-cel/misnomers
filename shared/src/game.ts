import type { Lobby } from "./cards";
import type { GameSettings } from "./settings";
import type { Player, PlayerId, Room } from "./room";
import type { Undo } from "./undo";

export const MIN_PLAYERS = 4;
export const DEBUG_TURN_SECONDS = 5;

export type Team = "A" | "B";

export interface Card {
  title: string;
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
  cardsLeft: number; // includes the card being played
  lastTap?: "got_it" | "skip" | "undo" | null; // so other phones can show it, and for undo
}

/** In the order they were guessed. The database drops empty lists, so a team can be missing. */
export type TeamCards = Partial<Record<Team, string[]>>;

/** Empty until someone names their team. */
export type TeamNames = Partial<Record<Team, string>>;

/** What everyone in the room can read. */
export interface GameRoom {
  code: string;
  screen: "teams" | "turn" | "between_turns" | "between_rounds" | "results";
  players: Record<PlayerId, GamePlayer>;
  settings: GameSettings;
  teamNames?: TeamNames;
  round: number; // from 1
  roundStarter: Team;
  nextUp: Record<Team, number>; // each team's place in its batting order
  turn: Turn;
  lastTurn: { clueGiver: PlayerId; points: number } | null;
  scores: Record<Team, number>[]; // one entry per round
  lastRoundCards?: TeamCards; // titles, set when a round ends
}

/** The whole game, split by who can read it. Only our function sees all of it. */
export interface Game {
  room: GameRoom;
  currentCard: (Card & { id: string }) | null; // only the clue giver can read
  deck: {
    cards: Record<string, Card>;
    order: string[]; // cards still to play this round, without the current one
    guessed?: TeamCards; // card IDs, this round only
  };
  undo?: Undo | null;
  myCards?: Lobby["myCards"]; // kept from the lobby, so we still know who wrote what
  pastCards?: Lobby["pastCards"];
  seatKeys?: Lobby["seatKeys"];
}

export type GameError =
  | "game_started"
  | "too_few_players"
  | "still_writing"
  | "no_cards"
  | "no_rounds"
  | "wrong_screen"
  | "not_in_game"
  | "not_your_turn"
  | "team_too_small"
  | "stale_tap"
  | "time_up"
  | "time_left"
  | "name_required"
  | "name_too_long"
  | "name_taken";

export type GameResult = { ok: true; game: Game } | { ok: false; error: GameError };

/** Returns a number from 0 up to 1, like Math.random. Tests pass a fixed one. */
export type Random = () => number;

/** Anyone in the room can start, once everyone in it has submitted their cards. */
export function startFromLobby(
  lobby: Lobby,
  playerId: PlayerId,
  random: Random,
  { shortTurns = false } = {}, // for debug mode
): GameResult {
  const { room, myCards = {}, pastCards = [], seatKeys = {} } = lobby;
  const ids = Object.keys(room.players);

  if (room.screen !== "lobby") return { ok: false, error: "game_started" };
  if (!room.players[playerId]) return { ok: false, error: "not_in_game" };
  if (ids.some((id) => !room.players[id]!.doneWriting)) return { ok: false, error: "still_writing" };

  // Someone can have extra cards if the setting went down after they submitted.
  const cards = ids.flatMap((id) => (myCards[id] ?? []).slice(0, room.settings.cardsPerPlayer));
  const settings = shortTurns ? { ...room.settings, turnSeconds: DEBUG_TURN_SECONDS } : room.settings;
  const result = startGame(room, cards, settings, random);
  return result.ok ? { ok: true, game: { ...result.game, myCards, pastCards, seatKeys } } : result;
}

/** Locks the lobby: splits the teams, shuffles the deck and picks who goes first. */
export function startGame(
  room: Room,
  cards: Card[],
  settings: GameSettings,
  random: Random,
): GameResult {
  const ids = shuffle(Object.keys(room.players ?? {}), random);

  if (room.screen !== "lobby") return { ok: false, error: "game_started" };
  if (ids.length < MIN_PLAYERS) return { ok: false, error: "too_few_players" };
  if (cards.length === 0) return { ok: false, error: "no_cards" };
  if (settings.rounds.length === 0) return { ok: false, error: "no_rounds" };

  // After Play again people keep their team. New people even the teams out.
  const newIds = ids.filter((id) => !room.players[id]!.team);
  const keptA = ids.filter((id) => room.players[id]!.team === "A").length;
  const newOnA = new Set(newIds.slice(0, Math.max(0, Math.ceil(ids.length / 2) - keptA)));

  // The IDs are shuffled, so new teams and every batting order are random.
  const players: Record<PlayerId, GamePlayer> = {};
  const size = { A: 0, B: 0 };
  for (const id of ids) {
    const team = room.players[id]!.team ?? (newOnA.has(id) ? "A" : "B");
    players[id] = { ...room.players[id]!, team, order: size[team]++ };
  }

  // The smaller team starts.
  const starter: Team = size.A === size.B ? (random() < 0.5 ? "A" : "B") : size.A < size.B ? "A" : "B";
  const deckCards = Object.fromEntries(cards.map((card, i) => [`c${i + 1}`, card]));

  return {
    ok: true,
    game: {
      room: {
        code: room.code,
        screen: "teams",
        players,
        settings,
        ...(room.teamNames && { teamNames: room.teamNames }),
        round: 1,
        roundStarter: starter,
        nextUp: { A: 0, B: 0 },
        turn: {
          clueGiver: battingOrder(players, starter)[0]!,
          startedAt: null,
          step: 0,
          points: 0,
          cardsLeft: cards.length,
        },
        lastTurn: null,
        scores: settings.rounds.map(() => ({ A: 0, B: 0 })),
      },
      currentCard: null,
      deck: { cards: deckCards, order: shuffle(Object.keys(deckCards), random) },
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
