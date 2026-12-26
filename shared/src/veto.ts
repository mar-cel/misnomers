import type { Game, GameResult, GameRoom } from "./game";
import { removePoint } from "./recap";
import type { PlayerId } from "./room";
import { DEFAULT_VETO_SECONDS } from "./settings";
import { withoutUndo } from "./undo";

export type Vote = "keep" | "veto";

export interface Veto {
  startedAt?: number; // server time in ms, missing if the card was vetoed during the turn
  votes: Record<PlayerId, Vote>; // the veto itself is the first one
}

/** By card ID. */
export type Vetoes = Record<string, Veto>;

/** One timer for all vetoes and votes. */
export function vetoSeconds(room: GameRoom): number {
  return room.settings.vetoSeconds ?? DEFAULT_VETO_SECONDS;
}

/** The timer starts when the turn ends, and again with each vetoed card. Canceling a veto puts the start back. */
export function vetoTimerStart(room: GameRoom): number {
  const starts = Object.values(room.vetoes ?? {}).map(({ startedAt }) => startedAt ?? 0);
  return Math.max(room.lastTurn?.endedAt ?? 0, ...starts);
}

/** The turn is over and there's a card to vote on, so the game waits. */
export function isVoting(room: GameRoom): boolean {
  return room.screen !== "turn" && Boolean(room.vetoes);
}

/** Anyone but the clue giver can veto a guessed card, during the turn or until the timer runs out. */
export function vetoCard(game: Game, playerId: PlayerId, cardId: string, now: number): GameResult {
  const { room, deck } = game;
  if (!room.players[playerId]) return { ok: false, error: "not_in_game" };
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

  const { lastTurn } = room;
  if (playerId === lastTurn?.clueGiver) return { ok: false, error: "not_your_turn" };
  const card = lastTurn?.cards?.find(({ id }) => id === cardId);
  if (!card?.scored || card.vote) return { ok: false, error: "stale_tap" };
  if (isVetoOver(room, now)) return { ok: false, error: "time_up" };
  // If two people veto the same card at once, the second one only votes.
  const { votes: _votes, ...started } = open ?? { votes: {}, startedAt: now };
  // Undo would reopen the turn in the middle of the vote.
  return { ok: true, game: withoutUndo(withVeto(started)) };
}

/** Whether this player's veto can still be taken back: nobody else has voted on the card. */
export function canCancelVeto(room: GameRoom, playerId: PlayerId, cardId: string): boolean {
  const votes = room.vetoes?.[cardId]?.votes ?? {};
  return votes[playerId] === "veto" && Object.keys(votes).length === 1;
}

export function cancelVeto(game: Game, playerId: PlayerId, cardId: string): GameResult {
  if (!canCancelVeto(game.room, playerId, cardId)) return { ok: false, error: "stale_tap" };
  const cancelled = withVetoes(game, withoutCard(game.room.vetoes, cardId));
  // Everyone may have voted on the other cards already.
  const { room } = cancelled;
  return { ok: true, game: isVoting(room) && hasEveryoneVoted(room) ? countVotes(cancelled) : cancelled };
}

/** Call when a turn ends. */
export function startVetoTimer(game: Game, now: number): Game {
  const lastTurn = { ...game.room.lastTurn!, endedAt: now };
  const timed = { ...game, room: { ...game.room, lastTurn } };
  return isVoting(timed.room) ? withoutUndo(timed) : timed;
}

/** Everyone can vote, also the clue giver, and change it until the vote ends. */
export function castVote(game: Game, playerId: PlayerId, cardId: string, vote: Vote, now: number): GameResult {
  const { room } = game;
  if (!room.players[playerId]) return { ok: false, error: "not_in_game" };
  if (!isVoting(room)) return { ok: false, error: "wrong_screen" };
  if (isVetoOver(room, now)) return { ok: false, error: "time_up" };
  const veto = room.vetoes![cardId];
  if (!veto) return { ok: false, error: "stale_tap" };

  const voted = withVetoes(game, { ...room.vetoes, [cardId]: { ...veto, votes: { ...veto.votes, [playerId]: vote } } });
  return { ok: true, game: hasEveryoneVoted(voted.room) ? countVotes(voted) : voted };
}

/** Any phone can report that the time to vote is up. */
export function endVote(game: Game, playerId: PlayerId, now: number): GameResult {
  if (!game.room.players[playerId]) return { ok: false, error: "not_in_game" };
  if (!isVoting(game.room)) return { ok: false, error: "wrong_screen" };
  if (!isVetoOver(game.room, now)) return { ok: false, error: "time_left" };
  return { ok: true, game: countVotes(game) };
}

/** Drops a card from the vetoes. */
export function withoutCard(vetoes: GameRoom["vetoes"], cardId: string): Vetoes | null {
  const { [cardId]: _dropped, ...others } = vetoes ?? {};
  return Object.keys(others).length > 0 ? others : null;
}

/** How many people have voted on every card. */
export function votedCount(room: GameRoom): number {
  const vetoes = Object.values(room.vetoes ?? {});
  return Object.keys(room.players).filter((id) => vetoes.every(({ votes }) => votes[id])).length;
}

/** A card loses its point if more people voted against it than for it. */
function countVotes(game: Game): Game {
  let counted = withVetoes(game, null);
  for (const [cardId, { votes }] of Object.entries(game.room.vetoes!)) {
    // Skips anyone who was removed in the meantime.
    const valid = Object.keys(game.room.players).map((id) => votes[id]);
    const against = valid.filter((vote) => vote === "veto").length;
    const isVetoed = against > valid.filter((vote) => vote === "keep").length;
    if (isVetoed) counted = removePoint(counted, cardId);

    const lastTurn = counted.room.lastTurn!;
    const cards = lastTurn.cards!.map((card) =>
      card.id === cardId ? { ...card, vote: isVetoed ? ("veto" as const) : ("keep" as const) } : card,
    );
    counted = { ...counted, room: { ...counted.room, lastTurn: { ...lastTurn, cards } } };
  }
  return counted;
}

function hasEveryoneVoted(room: GameRoom): boolean {
  return votedCount(room) === Object.keys(room.players).length;
}

function isVetoOver(room: GameRoom, now: number): boolean {
  return now >= vetoTimerStart(room) + vetoSeconds(room) * 1000;
}

function withVetoes(game: Game, vetoes: Vetoes | null): Game {
  return { ...game, room: { ...game.room, vetoes } };
}
