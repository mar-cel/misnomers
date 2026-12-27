import type { Lobby } from "./cards";
import type { Game, Team } from "./game";
import { lastTurnRound } from "./recap";
import type { PlayerId } from "./room";
import type { GameSettings, RoundType } from "./settings";

// What we keep about every game after its room is gone. No names, card titles or custom rules.

/** A player in the history, like "p3". Only means something within one game. */
export type PlayerNumber = string;

export type GameEventType =
  | "start_turn"
  | "got_it"
  | "skip"
  | "undo" // takes back the got_it or skip before it
  | "end_turn" // time ran out
  | "score_card" // skipped, then voted in
  | "veto" // voted out
  | "skip_player"
  | "remove_player"
  | "add_player"; // joined after the game started

export interface GameEvent {
  at: number; // server time in ms
  type: GameEventType;
  round: number; // from 1
  clueGiver: PlayerNumber;
  card?: string; // its ID in the deck, like "c7"
  player?: PlayerNumber; // who was removed or added
}

/** Kept with the live game, readable by nobody. Events are only ever added, even by an undo. */
export interface GameRecord {
  id: string;
  previousId?: string; // the game before Play again
  startedAt: number;
  numbers: Record<PlayerId, PlayerNumber>;
  teams: Record<PlayerNumber, Team>; // includes people who were removed
  events?: GameEvent[];
}

/** What's saved for good. */
export interface GameHistory {
  id: string;
  previousId?: string;
  startedAt: number;
  finishedAt?: number; // missing if the game was never finished
  settings: Omit<GameSettings, "rounds"> & { rounds: (RoundType | "custom")[] };
  cardCount: number;
  teams: Record<PlayerNumber, Team>;
  scores: Record<Team, number>[]; // one entry per round
  events: GameEvent[];
}

/** Starts the record of a new game. */
export function startRecord(game: Game, lobby: Lobby, id: string, now: number): Game {
  const numbers = Object.fromEntries(Object.keys(game.room.players).map((playerId, i) => [playerId, `p${i + 1}`]));
  const { previousGameId } = lobby;
  const record: GameRecord = {
    id,
    ...(previousGameId && { previousId: previousGameId }),
    startedAt: now,
    numbers,
    teams: teamsOf(game, numbers),
  };
  return { ...game, record };
}

/** For someone who joins later. Someone who was here before keeps their number. */
export function numberPlayer(game: Game, id: PlayerId): Game {
  const { record } = game;
  if (!record || record.numbers[id]) return game;
  const last = Math.max(0, ...Object.values(record.numbers).map((number) => Number(number.slice(1))));
  return { ...game, record: { ...record, numbers: { ...record.numbers, [id]: `p${last + 1}` } } };
}

/** What happened. The card and player are only needed where the game itself doesn't show them. */
export type NewEvent = { type: GameEventType; card?: string; player?: PlayerId };

const CORRECTIONS: GameEventType[] = ["score_card", "veto"];

/** Adds what just happened. `before` and `after` are the game around that one change. */
export function recordEvent(before: Game, after: Game, event: NewEvent, now: number): Game {
  const { record } = before;
  if (!record) return after; // A debug game, or one from before we kept records.

  // An undo can bring back a round and clue giver that were already over.
  const { room, currentCard } = event.type === "undo" ? after : before;
  // A correction belongs to the turn that just ended, not to the player up next.
  const isCorrection = CORRECTIONS.includes(event.type);
  const card = event.card ?? currentCard?.id;
  // Saving undefined would fail the tap itself.
  const numberOf = (id: PlayerId) => record.numbers[id] ?? "unknown";
  const added: GameEvent = {
    at: now,
    type: event.type,
    round: isCorrection ? lastTurnRound(room) : room.round,
    clueGiver: numberOf(isCorrection ? room.lastTurn!.clueGiver : room.turn.clueGiver),
    ...(card && { card }),
    ...(event.player && { player: numberOf(event.player) }),
  };
  return {
    ...after,
    record: {
      ...record,
      teams: { ...record.teams, ...teamsOf(before, record.numbers) }, // Shuffling changes them.
      events: [...(record.events ?? []), added],
    },
  };
}

/** Adds every card that a vote gave or took a point in this change. */
export function recordVotes(before: Game, after: Game, now: number): Game {
  const find = ({ room }: Game, cardId: string) => room.lastTurn?.cards?.find(({ id }) => id === cardId);
  const events = (after.room.lastTurn?.cards ?? []).flatMap(({ id, scored, vote }): NewEvent[] => {
    const old = find(before, id);
    if (!vote || !old || old.vote || old.scored === scored) return [];
    return [{ type: scored ? "score_card" : "veto", card: id }];
  });
  return events.reduce((game, event) => recordEvent({ ...before, record: game.record }, game, event, now), after);
}

/** The part of a game we save for good, or null if it has no record. */
export function toHistory(game: Game): GameHistory | null {
  const { record, room, deck } = game;
  if (!record) return null;
  const { numbers: _ids, events = [], ...rest } = record;
  // The last card to score ends the game, with a Got it or a vote.
  const lastScored = events.filter(({ type }) => type === "got_it" || type === "score_card").at(-1);
  return {
    ...rest,
    ...(room.screen === "results" && lastScored && { finishedAt: lastScored.at }),
    settings: { ...room.settings, rounds: room.settings.rounds.map((round) => (typeof round === "string" ? round : "custom")) },
    cardCount: Object.keys(deck.cards).length,
    scores: room.scores,
    events,
  };
}

function teamsOf({ room }: Game, numbers: GameRecord["numbers"]): GameRecord["teams"] {
  return Object.fromEntries(Object.entries(room.players).map(([id, { team }]) => [numbers[id]!, team]));
}
