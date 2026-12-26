import {
  battingOrder,
  leader,
  otherTeam,
  shuffle,
  type Game,
  type GameError,
  type GameResult,
  type GameRoom,
  type Random,
  type Team,
} from "./game";
import { withRecap } from "./recap";
import type { PlayerId } from "./room";
import { isVoting, startVetoTimer } from "./veto";
import { undoRoundEnd, withoutUndo } from "./undo";

// `now` is always our function's clock, never the phone's.

/** The clue giver taps Start. The same tap moves on from any waiting screen. */
export function startTurn(game: Game, playerId: PlayerId, now: number): GameResult {
  if (!isWaiting(game.room)) return { ok: false, error: "wrong_screen" };
  if (isVoting(game.room)) return { ok: false, error: "vote_open" };
  if (playerId !== game.room.turn.clueGiver) return { ok: false, error: "not_your_turn" };

  const { room, deck } = game;
  const started = {
    ...room,
    screen: "turn" as const,
    naming: null,
    turn: { ...room.turn, startedAt: now, points: 0, skips: 0, lastCard: null },
    vetoes: null,
    lastTurn: room.lastTurn ? { ...room.lastTurn, cards: null } : null,
  };
  const ready = { ...game, recap: null, deck: { ...deck, skipped: null, finished: null }, room: started };
  return { ok: true, game: drawCard(withoutUndo(ready)) };
}

/** The team guessed the card. The last card in the deck also ends the round. */
export function gotIt(
  game: Game,
  playerId: PlayerId,
  step: number,
  now: number,
  random: Random,
): GameResult {
  const error = checkTap(game, playerId, step, now);
  if (error) return { ok: false, error };

  const { room, deck, currentCard } = game;
  const team = clueGiverTeam(room);
  const guessed = { ...deck.guessed, [team]: [...(deck.guessed?.[team] ?? []), currentCard!.id] };
  const scores = room.scores.map((score, i) =>
    i === room.round - 1 ? { ...score, [team]: score[team] + 1 } : score,
  );
  const turn = {
    ...room.turn,
    step: room.turn.step + 1,
    points: room.turn.points + 1,
    lastTap: "got_it" as const,
    lastCard: { id: currentCard!.id, title: currentCard!.title },
  };
  const isLastCard = deckOrder(game).length === 0;
  const undo = isLastCard ? undoRoundEnd(game, now) : { cardId: currentCard!.id };
  const scored = { ...game, undo, deck: { ...deck, guessed }, room: { ...room, scores, turn } };

  return { ok: true, game: isLastCard ? startVetoTimer(endRound(scored, random), now) : drawCard(scored) };
}

/** Sends the card to the bottom of the deck. */
export function skipCard(game: Game, playerId: PlayerId, step: number, now: number): GameResult {
  const error = checkTap(game, playerId, step, now);
  if (error) return { ok: false, error };

  const { room, deck } = game;
  if (skipsLeft(room) <= 0) return { ok: false, error: "no_skips_left" };
  const { step: lastStep, skips = 0 } = room.turn;
  const turn = { ...room.turn, step: lastStep + 1, skips: skips + 1, lastTap: "skip" as const, lastCard: null };
  const cardId = game.currentCard!.id;
  const passed = { ...deck, skipped: [...(deck.skipped ?? []), cardId] };
  return { ok: true, game: drawCard(returnCard({ ...game, undo: { cardId }, deck: passed, room: { ...room, turn } })) };
}

/** Infinity without a limit. */
export function skipsLeft(room: GameRoom): number {
  return (room.settings.skipsPerTurn ?? Infinity) - (room.turn.skips ?? 0);
}

/** Any phone can report that time is up. Later reports get wrong_screen. */
export function endTurn(game: Game, playerId: PlayerId, now: number): GameResult {
  if (!game.room.players[playerId]) return { ok: false, error: "not_in_game" };
  if (game.room.screen !== "turn") return { ok: false, error: "wrong_screen" };
  if (!isTimeUp(game.room, now)) return { ok: false, error: "time_left" };

  const team = clueGiverTeam(game.room);
  const finished = finishTurn(game);
  const room = upNextAfter({ ...finished.room, screen: "between_turns" }, team);
  return { ok: true, game: startVetoTimer(withoutUndo(returnCard({ ...finished, room })), now) };
}

/**
 * Anyone can pass over a clue giver who isn't there. They keep their place in the order.
 * `missingId` is who the phone showed, so two people tapping at once skip only one player.
 */
export function skipPlayer(game: Game, playerId: PlayerId, missingId: PlayerId): GameResult {
  if (!game.room.players[playerId]) return { ok: false, error: "not_in_game" };
  if (!isWaiting(game.room)) return { ok: false, error: "wrong_screen" };
  if (isVoting(game.room)) return { ok: false, error: "vote_open" };
  if (missingId !== game.room.turn.clueGiver) return { ok: false, error: "stale_tap" };

  const team = clueGiverTeam(game.room);
  return { ok: true, game: withoutUndo({ ...game, room: upNext(advanceOrder(game.room, team), team) }) };
}

/** Who would go next if the current clue giver is passed over. */
export function nextIfSkipped(room: GameRoom): PlayerId {
  const team = clueGiverTeam(room);
  return upNext(advanceOrder(room, team), team).turn.clueGiver;
}

/** Why a Got it, Skip or Undo can't count, or null if it can. */
export function checkTap(game: Game, playerId: PlayerId, step: number, now: number): GameError | null {
  if (game.room.screen !== "turn") return "wrong_screen";
  if (playerId !== game.room.turn.clueGiver) return "not_your_turn";
  if (step !== game.room.turn.step) return "stale_tap";
  if (isTimeUp(game.room, now)) return "time_up";
  return null;
}

/** The clue giver guessed the last card. */
export function endRound(game: Game, random: Random): Game {
  return closeRound(finishTurn(game), random);
}

/** Every card is guessed: go to the results, or reshuffle all the cards for the next round. */
export function closeRound(game: Game, random: Random): Game {
  const { guessed = {}, ...rest } = game.deck;
  const deck = { ...rest, finished: { guessed, roundStarter: game.room.roundStarter } };
  const titles = (team: Team) => (guessed[team] ?? []).map((id) => deck.cards[id]!.title);
  // Safe to show now: every card has been played.
  const lastRoundCards = { A: titles("A"), B: titles("B") };
  const room = game.room.settings.roundCards ? { ...game.room, lastRoundCards } : game.room;
  if (room.round === room.settings.rounds.length) {
    const results: GameRoom = { ...room, screen: "results", turn: { ...room.turn, cardsLeft: 0 } };
    return { ...game, currentCard: null, deck, room: results };
  }

  // Fewer points starts. If tied, it's the team that didn't start this round.
  const ahead = leader(room);
  const starter = otherTeam(ahead === "tie" ? room.roundStarter : ahead);
  const order = shuffle(Object.keys(deck.cards), random);
  const next: GameRoom = {
    ...room,
    screen: "between_rounds",
    round: room.round + 1,
    roundStarter: starter,
    turn: { ...room.turn, cardsLeft: order.length },
  };
  return { ...game, currentCard: null, deck: { ...deck, order }, room: upNext(next, starter) };
}

/** Moves the top card of the deck to the clue giver. */
function drawCard(game: Game): Game {
  const [id, ...order] = deckOrder(game);
  if (id === undefined) throw new Error("The deck is empty");
  const { room, deck } = game;
  return {
    ...game,
    currentCard: { id, ...deck.cards[id]! },
    deck: { ...deck, order },
    room: { ...room, turn: { ...room.turn, cardsLeft: order.length + 1 } },
  };
}

/** The database drops empty lists, so order can be missing on the last card. */
function deckOrder(game: Game): string[] {
  return game.deck.order ?? [];
}

function clueGiverTeam(room: GameRoom): Team {
  return room.players[room.turn.clueGiver]!.team;
}

/** Puts the current card at the bottom of the deck. */
function returnCard(game: Game): Game {
  if (!game.currentCard) return game;
  const order = [...deckOrder(game), game.currentCard.id];
  return { ...game, currentCard: null, deck: { ...game.deck, order } };
}

function finishTurn(game: Game): Game {
  const listed = withRecap(game);
  const room = advanceOrder(listed.room, clueGiverTeam(listed.room));
  return { ...listed, room: { ...room, turn: { ...room.turn, startedAt: null } } };
}

function advanceOrder(room: GameRoom, team: Team): GameRoom {
  const size = battingOrder(room.players, team).length;
  return { ...room, nextUp: { ...room.nextUp, [team]: (room.nextUp[team] + 1) % size } };
}

/** After a team's turn, the other team is up. */
export function upNextAfter(room: GameRoom, team: Team): GameRoom {
  return upNext(room, otherTeam(team));
}

function upNext(room: GameRoom, team: Team): GameRoom {
  const clueGiver = battingOrder(room.players, team)[room.nextUp[team]]!;
  return { ...room, turn: { ...room.turn, clueGiver } };
}

function isWaiting(room: GameRoom): boolean {
  return ["teams", "between_turns", "between_rounds"].includes(room.screen);
}

function isTimeUp(room: GameRoom, now: number): boolean {
  return now >= (room.turn.startedAt ?? 0) + room.settings.turnSeconds * 1000;
}
