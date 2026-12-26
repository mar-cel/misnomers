import type { Game, GameResult, GameRoom, Random } from "./game";
import { addPoint, removePoint, withCards } from "./recap";
import type { PlayerId } from "./room";
import { withoutUndo } from "./undo";

/** Whether the card should have its point: "keep" is thumbs up, "veto" is thumbs down. */
export type Vote = "keep" | "veto";

export interface Veto {
  startedAt?: number; // server time in ms, missing if the card was vetoed during the turn
  votes: Record<PlayerId, Vote>; // whoever asked for the vote is the first one
}

/** By card ID. */
export type Vetoes = Record<string, Veto>;

/** One timer for all open votes. It starts again with each card someone asks a vote for, and canceling puts the start back. A veto from during the turn starts it when the turn ends. */
export function vetoTimerStart(room: GameRoom): number {
  const starts = Object.values(room.vetoes ?? {}).map(({ startedAt }) => startedAt ?? 0);
  return Math.max(room.lastTurn?.endedAt ?? 0, ...starts);
}

/** The turn is over and there's a card to vote on, so the game waits. */
export function isVoting(room: GameRoom): boolean {
  return room.screen !== "turn" && Boolean(room.vetoes);
}

/** Anyone can veto a guessed card until the next turn starts. During the turn, everyone but the clue giver can. */
export function vetoCard(game: Game, playerId: PlayerId, cardId: string, now: number): GameResult {
  const { room, deck } = game;
  if (!room.players[playerId]) return { ok: false, error: "not_in_game" };
  if (!room.settings.vetoes) return { ok: false, error: "stale_tap" };
  const open = room.vetoes?.[cardId];
  const withVeto = (veto: Omit<Veto, "votes">) =>
    withVetoes(game, { ...room.vetoes, [cardId]: { ...veto, votes: { ...open?.votes, [playerId]: "veto" } } });

  if (room.screen === "turn") {
    const { clueGiver, points } = room.turn;
    if (playerId === clueGiver) return { ok: false, error: "not_your_turn" };
    const guessed = deck.guessed?.[room.players[clueGiver]!.team] ?? [];
    // Someone may tap just as the next card is guessed, so any card from this turn is fine.
    if (!guessed.slice(guessed.length - points).includes(cardId)) return { ok: false, error: "stale_tap" };
    return { ok: true, game: withVeto({}) };
  }

  const card = findCard(room, cardId);
  if (!card?.scored || card.vote) return { ok: false, error: "stale_tap" };
  if (isVetoOver(room, now)) return { ok: false, error: "time_up" };
  // If two people veto the same card at once, the second one only votes.
  const { votes: _votes, ...started } = open ?? { votes: {}, startedAt: now };
  // Undo would reopen the turn in the middle of the vote.
  return { ok: true, game: withoutUndo(withVeto(started)) };
}

/** The clue giver asks for the point of a card they skipped, after the turn. From then on, everyone can see it. */
export function claimCard(game: Game, playerId: PlayerId, cardId: string, now: number): GameResult {
  const { room, recap } = game;
  if (room.screen === "turn") return { ok: false, error: "wrong_screen" };
  if (playerId !== room.lastTurn?.clueGiver) return { ok: false, error: "not_your_turn" };

  const shown = room.lastTurn.cards ?? [];
  const card = recap?.cards?.find(({ id }) => id === cardId);
  // A card gets one vote.
  const isShown = shown.some(({ id }) => id === cardId);
  if (!room.settings.vetoes || !card || isShown) return { ok: false, error: "stale_tap" };
  if (isVetoOver(room, now)) return { ok: false, error: "time_up" };

  const listed = withCards(game, [...shown, { ...card, scored: false, skipped: true }]);
  const vetoes: Vetoes = { ...room.vetoes, [cardId]: { startedAt: now, votes: { [playerId]: "keep" } } };
  return { ok: true, game: withoutUndo(withVetoes(listed, vetoes)) };
}

/** Whether this player can still call off the vote they asked for: nobody else has voted on the card. */
export function canCancelVeto(room: GameRoom, playerId: PlayerId, cardId: string): boolean {
  const votes = room.vetoes?.[cardId]?.votes ?? {};
  return votes[playerId] === (isSkipped(room, cardId) ? "keep" : "veto") && Object.keys(votes).length === 1;
}

export function cancelVeto(game: Game, playerId: PlayerId, cardId: string, random: Random): GameResult {
  if (!canCancelVeto(game.room, playerId, cardId)) return { ok: false, error: "stale_tap" };
  // A skipped card is only for the clue giver again.
  const hidden = isSkipped(game.room, cardId)
    ? withCards(game, game.room.lastTurn!.cards!.filter(({ id }) => id !== cardId))
    : game;
  const cancelled = withVetoes(hidden, withoutCard(game.room.vetoes, cardId));
  // Everyone may have voted on the other cards already.
  const { room } = cancelled;
  return { ok: true, game: isVoting(room) && hasEveryoneVoted(room) ? countVotes(cancelled, random) : cancelled };
}

/** Call when a turn ends. */
export function startVetoTimer(game: Game, now: number): Game {
  const lastTurn = { ...game.room.lastTurn!, endedAt: now };
  const timed = { ...game, room: { ...game.room, lastTurn } };
  return isVoting(timed.room) ? withoutUndo(timed) : timed;
}

/** Everyone can vote, also the clue giver, and change it until the vote ends. */
export function castVote(
  game: Game,
  playerId: PlayerId,
  cardId: string,
  vote: Vote,
  now: number,
  random: Random,
): GameResult {
  const { room } = game;
  if (!room.players[playerId]) return { ok: false, error: "not_in_game" };
  if (!isVoting(room)) return { ok: false, error: "wrong_screen" };
  if (isVetoOver(room, now)) return { ok: false, error: "time_up" };
  const veto = room.vetoes![cardId];
  if (!veto) return { ok: false, error: "stale_tap" };

  const voted = withVetoes(game, { ...room.vetoes, [cardId]: { ...veto, votes: { ...veto.votes, [playerId]: vote } } });
  return { ok: true, game: hasEveryoneVoted(voted.room) ? countVotes(voted, random) : voted };
}

/** Any phone can report that the time to vote is up. */
export function endVote(game: Game, playerId: PlayerId, now: number, random: Random): GameResult {
  if (!game.room.players[playerId]) return { ok: false, error: "not_in_game" };
  if (!isVoting(game.room)) return { ok: false, error: "wrong_screen" };
  if (!isVetoOver(game.room, now)) return { ok: false, error: "time_left" };
  return { ok: true, game: countVotes(game, random) };
}

/** Drops a card from the vetoes. */
export function withoutCard(vetoes: GameRoom["vetoes"], cardId: string): Vetoes | null {
  const { [cardId]: _dropped, ...others } = vetoes ?? {};
  return Object.keys(others).length > 0 ? others : null;
}

/** Whether this player has voted on every card. */
export function hasVoted(room: GameRoom, playerId: PlayerId): boolean {
  return Object.values(room.vetoes ?? {}).every(({ votes }) => votes[playerId]);
}

/** How many people have voted on every card. */
export function votedCount(room: GameRoom): number {
  return Object.keys(room.players).filter((id) => hasVoted(room, id)).length;
}

/** Nobody can change a card alone, so the person who asked for the vote needs at least one more. */
const MIN_VOTES = 2;

/** A card loses its point with more votes against it, and a skipped one gets it with more votes for it. A tie changes nothing. */
function countVotes(game: Game, random: Random): Game {
  const { players, vetoes } = game.room;
  const results = Object.entries(vetoes!).map(([id, { votes }]) => {
    // Skips anyone who was removed in the meantime.
    const count = (choice: Vote) => Object.keys(players).filter((playerId) => votes[playerId] === choice).length;
    const wins = (choice: Vote, other: Vote) => count(choice) >= MIN_VOTES && count(choice) > count(other);
    const hasPoint = isSkipped(game.room, id) ? wins("keep", "veto") : !wins("veto", "keep");
    return { id, vote: hasPoint ? ("keep" as const) : ("veto" as const) };
  });

  let counted = withVetoes(game, null);
  // Points go away first, so a new one can't end a round that goes on.
  for (const { id, vote } of results) {
    if (vote === "veto" && !isSkipped(game.room, id)) counted = removePoint(counted, id);
  }
  for (const { id, vote } of results) {
    if (vote === "keep" && isSkipped(game.room, id)) counted = addPoint(counted, findCard(game.room, id)!, random);
  }
  const voteOn = (cardId: string) => results.find(({ id }) => id === cardId)?.vote;
  return withCards(counted, counted.room.lastTurn!.cards!.map((card) => {
    const vote = voteOn(card.id);
    return vote ? { ...card, vote } : card;
  }));
}

function findCard(room: GameRoom, cardId: string) {
  return room.lastTurn?.cards?.find(({ id }) => id === cardId);
}

function isSkipped(room: GameRoom, cardId: string): boolean {
  return findCard(room, cardId)?.skipped ?? false;
}

function hasEveryoneVoted(room: GameRoom): boolean {
  return votedCount(room) === Object.keys(room.players).length;
}

/** Without an open vote, no timer runs. */
function isVetoOver(room: GameRoom, now: number): boolean {
  return isVoting(room) && now >= vetoTimerStart(room) + room.settings.vetoSeconds * 1000;
}

function withVetoes(game: Game, vetoes: Vetoes | null): Game {
  return { ...game, room: { ...game.room, vetoes } };
}
