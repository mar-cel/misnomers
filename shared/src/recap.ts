import type { Game, GameResult, GameRoom, Random, Team } from "./game";
import type { PlayerId } from "./room";
import { closeRound, upNextAfter } from "./turn";
import { withoutUndo } from "./undo";
import { isVoting } from "./veto";

export interface RecapCard {
  id: string;
  title: string;
}

/** Cards from the last turn that didn't score. Only that clue giver can read it, because they're still in the deck. */
export interface PrivateRecap {
  playerId: PlayerId;
  cards?: RecapCard[];
}

/** Lists the turn's cards when it ends: the guessed ones for everyone, the others for the clue giver. */
export function withRecap(game: Game): Game {
  const { room, deck, currentCard } = game;
  const { clueGiver, points } = room.turn;
  const { team } = room.players[clueGiver]!;
  const toRecap = (id: string) => ({ id, title: deck.cards[id]!.title });

  const guessed = deck.guessed?.[team] ?? [];
  const scored = guessed.slice(guessed.length - points);
  // The card on screen when time ran out may have been guessed just in time.
  const seen = new Set([...(deck.skipped ?? []), ...(currentCard ? [currentCard.id] : [])]);
  const missed = [...seen].filter((id) => !scored.includes(id));
  return {
    ...game,
    recap: { playerId: clueGiver, cards: missed.map(toRecap) },
    room: {
      ...room,
      lastTurn: { clueGiver, points, cards: scored.map((id) => ({ ...toRecap(id), scored: true })) },
    },
  };
}

/** The last turn's cards can change until the next turn starts. */
export function canCorrect(room: GameRoom, playerId: PlayerId): boolean {
  return room.screen !== "turn" && playerId === room.lastTurn?.clueGiver;
}

/** The last clue giver switches a card between Got it and Not scored. This can end a round, or reopen one. */
export function setScored(
  game: Game,
  playerId: PlayerId,
  cardId: string,
  scored: boolean,
  random: Random,
): GameResult {
  const { room, recap } = game;
  if (room.screen === "turn") return { ok: false, error: "wrong_screen" };
  if (!canCorrect(room, playerId)) return { ok: false, error: "not_your_turn" };
  if (isVoting(room)) return { ok: false, error: "vote_open" };

  const shown = room.lastTurn!.cards?.find(({ id }) => id === cardId);
  const card = shown ?? recap?.cards?.find(({ id }) => id === cardId);
  if (!card || (shown?.scored ?? false) === scored) return { ok: false, error: "stale_tap" };
  if (shown?.vote === "veto") return { ok: false, error: "voted_out" };
  return { ok: true, game: scored ? addPoint(game, card, random) : removePoint(game, cardId) };
}

/** Counts a card from the last turn after all. If it was the last one in the deck, the round is over. */
function addPoint(game: Game, { id, title }: RecapCard, random: Random): Game {
  const { room, deck } = game;
  const team = lastTeam(room);
  const order = (deck.order ?? []).filter((other) => other !== id);
  const guessed = { ...deck.guessed, [team]: [...(deck.guessed?.[team] ?? []), id] };
  const cards = room.lastTurn!.cards ?? [];
  const changed = withoutUndo({
    ...game,
    deck: { ...deck, order, guessed },
    room: {
      ...changePoints(room, 1),
      turn: { ...room.turn, cardsLeft: order.length },
    },
  });
  const isShown = cards.some((card) => card.id === id);
  const listed = markCard(isShown ? changed : withCards(changed, [...cards, { id, title, scored: true }]), id, true);
  return order.length === 0 ? closeRound(listed, random) : listed;
}

/** Takes a point back and returns the card to the deck. If the round was over, it goes on with just this card. */
export function removePoint(game: Game, cardId: string): Game {
  const open = isRoundOver(game.room) ? reopenRound(game) : game;
  const { room, deck } = open;
  const team = lastTeam(room);
  const order = [...(deck.order ?? []), cardId];
  const guessed = { ...deck.guessed, [team]: (deck.guessed?.[team] ?? []).filter((id) => id !== cardId) };
  const changed = withoutUndo({
    ...open,
    deck: { ...deck, order, guessed },
    room: { ...changePoints(room, -1), turn: { ...room.turn, cardsLeft: order.length } },
  });
  return markCard(changed, cardId, false);
}

/** Back to the moment after the round's last turn, with the other team up next. */
function reopenRound(game: Game): Game {
  const { room } = game;
  const { finished, ...deck } = game.deck;
  const reopened: GameRoom = {
    ...room,
    screen: "between_turns",
    round: lastTurnRound(room),
    roundStarter: finished!.roundStarter,
    lastRoundCards: null,
  };
  return {
    ...game,
    deck: { ...deck, order: [], guessed: finished!.guessed },
    room: upNextAfter(reopened, lastTeam(room)),
  };
}

/** After a round, the room already shows the next one. */
export function lastTurnRound(room: GameRoom): number {
  return room.screen === "between_rounds" ? room.round - 1 : room.round;
}

function isRoundOver(room: GameRoom): boolean {
  return room.screen === "between_rounds" || room.screen === "results";
}

function lastTeam(room: GameRoom): Team {
  return room.players[room.lastTurn!.clueGiver]!.team;
}

/** For a round that's still open, or was just reopened. */
function changePoints(room: GameRoom, change: 1 | -1): GameRoom {
  const team = lastTeam(room);
  const lastTurn = room.lastTurn!;
  return {
    ...room,
    scores: room.scores.map((score, i) =>
      i === room.round - 1 ? { ...score, [team]: score[team] + change } : score,
    ),
    lastTurn: { ...lastTurn, points: lastTurn.points + change },
  };
}

function withCards(game: Game, cards: NonNullable<GameRoom["lastTurn"]>["cards"]): Game {
  return { ...game, room: { ...game.room, lastTurn: { ...game.room.lastTurn!, cards } } };
}

function markCard(game: Game, cardId: string, scored: boolean): Game {
  const cards = game.room.lastTurn!.cards ?? [];
  return withCards(game, cards.map((card) => (card.id === cardId ? { ...card, scored } : card)));
}
