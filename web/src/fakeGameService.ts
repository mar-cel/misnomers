import {
  answerRequest,
  cancelVeto,
  castVote,
  claimCard,
  endTurn,
  endVote,
  type Game,
  gotIt,
  nameTeam,
  editTeamName,
  settleRequests,
  shuffleTeams,
  type PlayerId,
  removePlayer,
  skipPlayer,
  skipCard,
  startTurn,
  undoTap,
  vetoCard,
} from "@misnomers/shared";
import type { GameService } from "./gameService";

export interface FakeGame {
  /** The service as one player's phone would see it. All phones share the same game. */
  phone(playerId: PlayerId): GameService;
  current(): Game;
  /** Saves a change made outside the game screens, such as someone asking to join. */
  save(result: { ok: true; game: Game } | { ok: false }): Promise<void>;
}

/** For tests and the demo page. Runs the real rules in memory, in place of our function. */
export function createFakeGame(game: Game): FakeGame {
  const watchers = new Set<() => void>();

  async function save(result: Parameters<FakeGame["save"]>[0]) {
    if (!result.ok) return;
    game = settleRequests(result.game, Date.now(), Math.random);
    watchers.forEach((notify) => notify());
  }

  function watch(notify: () => void) {
    watchers.add(notify);
    notify();
    return () => void watchers.delete(notify);
  }

  return {
    current: () => game,
    save,
    phone: (playerId) => ({
      playerId,
      serverNow: () => Date.now(),

      watchGame: (onChange) => watch(() => onChange(game.room)),
      watchCurrentCard: (onChange) =>
        watch(() => onChange(playerId === game.room.turn.clueGiver ? game.currentCard : null)),
      watchMissedCards: (onChange) =>
        watch(() => onChange(playerId === game.recap?.playerId ? (game.recap.cards ?? []) : [])),

      startTurn: () => save(startTurn(game, playerId, Date.now())),
      gotIt: (step) => save(gotIt(game, playerId, step, Date.now(), Math.random)),
      skipCard: (step) => save(skipCard(game, playerId, step, Date.now())),
      undoTap: (step) => save(undoTap(game, playerId, step, Date.now())),
      claimCard: (cardId) => save(claimCard(game, playerId, cardId, Date.now())),
      vetoCard: (cardId) => save(vetoCard(game, playerId, cardId, Date.now())),
      cancelVeto: (cardId) => save(cancelVeto(game, playerId, cardId, Math.random)),
      castVote: (cardId, vote) => save(castVote(game, playerId, cardId, vote, Date.now(), Math.random)),
      endVote: () => save(endVote(game, playerId, Date.now(), Math.random)),
      endTurn: () => save(endTurn(game, playerId, Date.now())),
      shuffleTeams: () => save(shuffleTeams(game, playerId, Math.random)),
      editTeamName: (editing) => save(editTeamName(game, playerId, editing, Date.now())),
      nameTeam: (name, animal) => save(nameTeam(game, playerId, name, Date.now(), animal)),
      skipPlayer: (missingId) => save(skipPlayer(game, playerId, missingId)),
      removePlayer: async (removedId) => {
        const result = removePlayer(game, playerId, removedId);
        await save(result.ok ? { ok: true, game: result.saved as Game } : result);
      },
      answerRequest: (requesterId, accept) => save(answerRequest(game, playerId, requesterId, accept)),
      playAgain: async () => {}, // The fake room service does this, because it has the lobby.
    }),
  };
}
