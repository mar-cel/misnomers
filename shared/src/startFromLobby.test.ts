import { expect, it } from "vitest";
import { type Lobby, submitCards } from "./cards";
import { startFromLobby } from "./game";
import { lobby, noShuffle, saveAndLoad, unwrap } from "./testGame";
import { gotIt, startTurn } from "./turn";

const CARDS_PER_PLAYER = 4; // for the default group size

/** A lobby where the first `doneCount` players have submitted. */
function lobbyWith(playerCount: number, doneCount = playerCount): Lobby {
  let result: Lobby = { room: lobby(playerCount) };
  for (let i = 1; i <= doneCount; i++) {
    const cards = Array.from({ length: CARDS_PER_PLAYER }, (_, n) => ({ title: `p${i} card ${n + 1}` }));
    const submitted = submitCards(result, `p${i}`, cards);
    if (!submitted.ok) throw new Error(submitted.error);
    result = submitted.lobby;
  }
  return result;
}

it("puts everyone's cards in one deck", () => {
  const game = unwrap(startFromLobby(lobbyWith(4), "p2", Math.random));
  const titles = Object.values(game.deck.cards).map((card) => card.title);
  expect(new Set(titles).size).toBe(4 * CARDS_PER_PLAYER);
  expect(game.room.screen).toBe("teams");
});

it("still knows who wrote each card once the game is being played", () => {
  const before = lobbyWith(4);
  let game = unwrap(startFromLobby(before, "p1", noShuffle));
  const { clueGiver } = game.room.turn;
  game = unwrap(startTurn(game, clueGiver, 0));
  game = unwrap(gotIt(game, clueGiver, 0, 1, noShuffle));
  expect(game.myCards).toEqual(before.myCards);
});

it("can be saved, loaded and played", () => {
  const game = saveAndLoad(unwrap(startFromLobby(lobbyWith(4), "p1", noShuffle)));
  expect(startTurn(game, game.room.turn.clueGiver, 0).ok).toBe(true);
});

it("waits for everyone to submit", () => {
  expect(startFromLobby(lobbyWith(5, 4), "p1", noShuffle)).toEqual({ ok: false, error: "still_writing" });
});

it("needs 4 players", () => {
  expect(startFromLobby(lobbyWith(3), "p1", noShuffle)).toEqual({ ok: false, error: "too_few_players" });
});

it("can only be started from inside the room", () => {
  expect(startFromLobby(lobbyWith(4), "stranger", noShuffle)).toEqual({ ok: false, error: "not_in_game" });
});

it("starts only once when two people tap Start", () => {
  const { room } = unwrap(startFromLobby(lobbyWith(4), "p1", noShuffle));
  expect(startFromLobby({ room } as unknown as Lobby, "p2", noShuffle)).toEqual({ ok: false, error: "game_started" });
});

it("uses the lobby's settings", () => {
  const before = lobbyWith(4);
  const settings = { ...before.room.settings, cardsPerPlayer: 3, turnSeconds: 45, rounds: ["charades" as const] };
  const game = unwrap(startFromLobby({ ...before, room: { ...before.room, settings } }, "p1", noShuffle));
  expect(game.room.settings).toEqual(settings);
  expect(Object.values(game.deck.cards)).toHaveLength(4 * 3); // everyone's 4th card is left out
});

it("has 5-second turns in debug mode", () => {
  const game = unwrap(startFromLobby(lobbyWith(4), "p1", noShuffle, { shortTurns: true }));
  expect(game.room.settings.turnSeconds).toBe(5);
});
