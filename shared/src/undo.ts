import { changeScore, type Game, type GameResult, type GameRoom } from "./game";
import type { PlayerId } from "./room";
import { checkTap } from "./turn";
import { withoutCard } from "./veto";

/** What the clue giver's last tap needs to be undone. Only our function sees it, because it names a card. */
export interface Undo {
  cardId: string;
  /** Only if that Got it ended the round: what the end of the round replaced. */
  roundEnd?: {
    room: RoundEndRoom;
    guessed?: Game["deck"]["guessed"];
    tappedAt: number;
  };
}

const ROUND_END_FIELDS = ["round", "roundStarter", "nextUp", "turn", "lastTurn", "scores", "points", "lastRoundCards"] as const;
type RoundEndRoom = Pick<GameRoom, (typeof ROUND_END_FIELDS)[number]>;

/** The database drops empty fields, so they're filled in with null, both when saving and restoring. */
function pickRoundEnd(room: RoundEndRoom): RoundEndRoom {
  return Object.fromEntries(ROUND_END_FIELDS.map((field) => [field, room[field] ?? null])) as unknown as RoundEndRoom;
}

/** Call before the last Got it of a round is counted. */
export function undoRoundEnd(before: Game, now: number): Undo {
  const { room, deck, currentCard } = before;
  return {
    cardId: currentCard!.id,
    roundEnd: { room: pickRoundEnd(room), ...(deck.guessed && { guessed: deck.guessed }), tappedAt: now },
  };
}

/** Whether the clue giver's last tap can still be taken back. After a round, a vote does that instead, unless vetoes are off. */
export function canUndo(room: GameRoom, playerId: PlayerId): boolean {
  const { lastTap, clueGiver } = room.turn;
  if (room.screen === "turn") return playerId === clueGiver && (lastTap === "got_it" || lastTap === "skip");
  const isRoundOver = room.screen === "between_rounds" || room.screen === "results";
  return isRoundOver && !room.settings.vetoes && lastTap === "got_it" && playerId === room.lastTurn?.clueGiver;
}

/** Takes back the last Got it or Skip and shows that card again. Only one tap back. */
export function undoTap(game: Game, playerId: PlayerId, step: number, now: number): GameResult {
  const { room, undo } = game;
  if (room.screen === "turn") {
    const error = checkTap(game, playerId, step, now);
    if (error) return { ok: false, error };
  }
  if (!undo || !canUndo(room, playerId) || step !== room.turn.step) return { ok: false, error: "stale_tap" };
  return { ok: true, game: undo.roundEnd ? reopenRound(game, undo, now) : takeBack(game, undo) };
}

function takeBack(game: Game, { cardId }: Undo): Game {
  const { room, deck, currentCard } = game;
  // After a skip the card is at the bottom of the deck. After a Got it, it isn't in there.
  const order = [currentCard!.id, ...(deck.order ?? [])].filter((id) => id !== cardId);
  const step = room.turn.step + 1;
  const turn = { ...room.turn, step, cardsLeft: order.length + 1, lastTap: "undo" as const, lastCard: null };
  const back = { ...game, undo: null, currentCard: { id: cardId, ...deck.cards[cardId]! } };
  if (room.turn.lastTap === "skip") {
    const skipped = (deck.skipped ?? []).slice(0, -1);
    const skips = Math.max(0, (turn.skips ?? 0) - 1);
    return { ...back, deck: { ...deck, order, skipped }, room: { ...room, turn: { ...turn, skips } } };
  }

  const { team } = room.players[room.turn.clueGiver]!;
  return {
    ...back,
    deck: { ...deck, order, guessed: { ...deck.guessed, [team]: deck.guessed![team]!.slice(0, -1) } },
    room: {
      ...room,
      ...changeScore(room, room.turn.clueGiver, -1),
      turn: { ...turn, points: turn.points - 1 },
      vetoes: withoutCard(room.vetoes, cardId),
    },
  };
}

/** Back to the turn that ended the round, with the time that was left when the clue giver tapped. */
function reopenRound(game: Game, { cardId, roundEnd }: Undo, now: number): Game {
  const { room: saved, guessed, tappedAt } = roundEnd!;
  const startedAt = now - (tappedAt - saved.turn.startedAt!);
  const step = game.room.turn.step + 1;
  return {
    ...game,
    undo: null,
    recap: null,
    currentCard: { id: cardId, ...game.deck.cards[cardId]! },
    deck: { cards: game.deck.cards, order: [], skipped: game.deck.skipped ?? null, ...(guessed && { guessed }) },
    room: {
      ...game.room,
      ...pickRoundEnd(saved),
      screen: "turn",
      turn: { ...saved.turn, startedAt, step, lastTap: "undo", lastCard: null },
    },
  };
}

/** Once the game moves on, or someone's place changes, the round can't be reopened. */
export function withoutUndo<G extends Game>(game: G): G {
  return { ...game, undo: null, room: { ...game.room, turn: { ...game.room.turn, lastTap: null, lastCard: null } } };
}
