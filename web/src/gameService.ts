import type { Animal, Card, GameRoom, PlayerId, RecapCard, Vote } from "@misnomers/shared";

/**
 * What the turn screens need from the backend, like a repository interface.
 *
 * Taps fail only when they can't reach the backend. A tap the rules turn down
 * (too late, sent twice) resolves normally, because the watched room already
 * shows what happened instead.
 */
export interface GameService {
  /** This phone's player. */
  playerId: PlayerId;
  /** The backend's clock in ms, so a phone with the wrong time still counts down correctly. */
  serverNow(): number;

  /** Calls onChange now and after every change. Returns a function that stops watching. */
  watchGame(onChange: (room: GameRoom) => void): () => void;
  /** Like watchGame, but only the clue giver may call it, and only during their turn. */
  watchCurrentCard(onChange: (card: (Card & { id: string }) | null) => void): () => void;

  /** The cards that didn't score in this player's last turn. Nobody else may see them. */
  watchMissedCards(onChange: (cards: RecapCard[]) => void): () => void;

  startTurn(): Promise<void>;
  gotIt(step: number): Promise<void>;
  skipCard(step: number): Promise<void>;
  /** Takes back the last Got it or Skip, even if it ended the round. */
  undoTap(step: number): Promise<void>;
  /** Asks for a vote on a card this player skipped in their last turn. */
  claimCard(cardId: string): Promise<void>;
  /** Asks everyone to vote on a guessed card, once the turn is over. */
  vetoCard(cardId: string): Promise<void>;
  /** Takes back this player's veto, as long as nobody else has voted on that card. */
  cancelVeto(cardId: string): Promise<void>;
  castVote(cardId: string, vote: Vote): Promise<void>;
  /** Reports that the time to vote is up. Any phone can. */
  endVote(): Promise<void>;
  /** Reports that time is up. Any phone can. */
  endTurn(): Promise<void>;
  /** New random teams, until the first turn starts. */
  shuffleTeams(): Promise<void>;
  /** Keeps teammates out while this player types a name, or lets them back in. */
  editTeamName(editing: boolean): Promise<void>;
  /** Changes the name and icon of this player's team, unless a teammate is typing. */
  nameTeam(name: string, animal?: Animal): Promise<void>;
  /** Passes over a clue giver who isn't there. */
  skipPlayer(missingId: PlayerId): Promise<void>;
  /** Takes someone out of the game, between turns. */
  removePlayer(removedId: PlayerId): Promise<void>;
  /** Lets someone join, or hides their request on this phone. */
  answerRequest(requesterId: PlayerId, accept: boolean): Promise<void>;
  /** After the results: takes everyone back to the lobby to write new cards. */
  playAgain(): Promise<void>;
}
