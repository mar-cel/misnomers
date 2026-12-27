import { type Animal, pickAnimals } from "./animals";
import type { Lobby } from "./cards";
import type { GameRecord } from "./history";
import { removeFromLobby } from "./removePlayer";
import type { JoinRequests } from "./joinRequest";
import type { GameSettings } from "./settings";
import type { Player, PlayerId, Room } from "./room";
import type { PrivateRecap, RecapCard } from "./recap";
import { pickStarter, teamsForGame } from "./teams";
import type { Undo } from "./undo";
import type { Vetoes, Vote } from "./veto";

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
  skips?: number; // this turn, for the skip limit. Missing in games from before the limit.
  cardsLeft: number; // includes the card being played
  lastTap?: "got_it" | "skip" | "undo" | null; // so other phones can show it, and for undo
  lastCard?: RecapCard | null; // the guessed card, only right after a Got it. Skipped cards stay secret.
}

/** `vote` is how a vote on it ended. */
/** `skipped` is only there while the clue giver asks for the point, or after the vote said no. */
export type PlayedCard = RecapCard & { scored: boolean; skipped?: true; vote?: Vote };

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
  teamNames?: TeamNames | null;
  teamAnimals?: Record<Team, Animal> | null; // each team's icon
  naming?: Partial<Record<Team, { playerId: PlayerId; since: number } | null>> | null; // who is typing a name
  round: number; // from 1
  roundStarter: Team;
  nextUp: Record<Team, number>; // each team's place in its batting order
  turn: Turn;
  /** `cards` has every card that scored, even if it was voted out later, and skipped ones that were voted on. Gone once the next turn starts. */
  lastTurn: { clueGiver: PlayerId; points: number; cards?: PlayedCard[] | null; endedAt?: number } | null;
  scores: Record<Team, number>[]; // one entry per round
  points?: Record<PlayerId, number> | null; // cards guessed from each clue giver, all rounds. Missing in older games.
  vetoes?: Vetoes | null; // for this turn or the last one
  lastRoundCards?: TeamCards | null; // titles, set when a round ends
  requests?: JoinRequests | null; // people who asked to join since the game started
}

/** The whole game, split by who can read it. Only our function sees all of it. */
export interface Game {
  room: GameRoom;
  currentCard: (Card & { id: string }) | null; // only the clue giver can read
  deck: {
    cards: Record<string, Card>;
    order: string[]; // cards still to play this round, without the current one
    guessed?: TeamCards; // card IDs, this round only
    skipped?: string[] | null; // card IDs, this turn only
    /** The round that just ended, in case a veto reopens it. */
    finished?: { guessed: TeamCards; roundStarter: Team } | null;
  };
  undo?: Undo | null;
  recap?: PrivateRecap | null;
  record?: GameRecord; // copied to the history, only our function can read
  myCards?: Lobby["myCards"]; // kept from the lobby, so we still know who wrote what
  pastCards?: Lobby["pastCards"];
  seatKeys?: Lobby["seatKeys"];
  lastActive?: Lobby["lastActive"];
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
  | "no_skips_left"
  | "time_up"
  | "time_left"
  | "vote_open"
  | "name_required"
  | "name_too_long"
  | "name_taken"
  | "name_in_use"
  | "icon_taken";

export type GameResult = { ok: true; game: Game } | { ok: false; error: GameError };

/** Returns a number from 0 up to 1, like Math.random. Tests pass a fixed one. */
export type Random = () => number;

export interface StartOptions {
  shortTurns?: boolean; // for debug mode
  withoutIds?: PlayerId[]; // people to leave out if they're still writing
}

/** Anyone who submitted their cards can start, once everyone else has too or is left out. */
export function startFromLobby(
  lobby: Lobby,
  playerId: PlayerId,
  random: Random,
  { shortTurns = false, withoutIds = [] }: StartOptions = {},
): GameResult {
  // Someone who submitted in the last moment still plays.
  const lateIds = withoutIds.filter((id) => lobby.room.players[id] && !lobby.room.players[id].doneWriting);
  const { room, myCards = {}, pastCards = [], seatKeys = {} } = lateIds.reduce(removeFromLobby, lobby);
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

/** The names and icons from the last game, or new ones. */
function teamLooks({ teamNames, teamAnimals }: Room, random: Random) {
  const picked = pickAnimals(random);
  return { teamNames: { ...picked.teamNames, ...teamNames }, teamAnimals: teamAnimals ?? picked.teamAnimals };
}

/** Locks the lobby: makes and names the teams, shuffles the deck and picks who goes first. */
export function startGame(
  room: Room,
  cards: Card[],
  settings: GameSettings,
  random: Random,
): GameResult {
  if (room.screen !== "lobby") return { ok: false, error: "game_started" };
  if (Object.keys(room.players).length < MIN_PLAYERS) return { ok: false, error: "too_few_players" };
  if (cards.length === 0) return { ok: false, error: "no_cards" };
  if (settings.rounds.length === 0) return { ok: false, error: "no_rounds" };

  const players = teamsForGame(room.players, random);
  const starter = pickStarter(players, random);
  const deckCards = Object.fromEntries(cards.map((card, i) => [`c${i + 1}`, card]));

  return {
    ok: true,
    game: {
      room: {
        code: room.code,
        screen: "teams",
        players,
        settings,
        ...teamLooks(room, random),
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
        points: Object.fromEntries(Object.keys(players).map((id) => [id, 0])),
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

/** Changes this round's score, for the team and its clue giver. */
export function changeScore(room: GameRoom, clueGiver: PlayerId, change: 1 | -1): Pick<GameRoom, "scores" | "points"> {
  const { team } = room.players[clueGiver]!;
  const { points } = room;
  return {
    scores: room.scores.map((score, i) => (i === room.round - 1 ? { ...score, [team]: score[team] + change } : score)),
    ...(points && { points: { ...points, [clueGiver]: (points[clueGiver] ?? 0) + change } }),
  };
}

export interface RankedPlayer {
  id: PlayerId;
  name: string;
  points?: number; // missing in older games
  isBest: boolean;
}

/** A team's players, most points first. Everyone tied for first is the best, unless nobody has a point. */
export function rankedPlayers(room: GameRoom, team: Team): RankedPlayer[] {
  const { points } = room;
  const ids = battingOrder(room.players, team);
  const pointsOf = (id: PlayerId) => points?.[id] ?? 0;
  const most = Math.max(0, ...ids.map(pointsOf));
  return ids
    .sort((a, b) => pointsOf(b) - pointsOf(a))
    .map((id) => ({
      id,
      name: room.players[id]!.name,
      ...(points && { points: pointsOf(id) }),
      isBest: most > 0 && pointsOf(id) === most,
    }));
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
