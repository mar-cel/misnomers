import { expect, it } from "vitest";
import { CARDS_PER_PLAYER, type Lobby, submitCards } from "./cards";
import { defaultTurnSeconds, startFromLobby } from "./game";
import { lobby, noShuffle, saveAndLoad, unwrap } from "./testGame";
import { startTurn } from "./turn";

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

it("puts everyone's cards in one deck and keeps no copy a player could read", () => {
  const game = unwrap(startFromLobby(lobbyWith(4), "p2", Math.random));
  const titles = Object.values(game.deck.cards).map((card) => card.title);
  expect(new Set(titles).size).toBe(4 * CARDS_PER_PLAYER);
  expect(game.room.screen).toBe("teams");
  expect(game).not.toHaveProperty("myCards");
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
  expect(startFromLobby({ room }, "p2", noShuffle)).toEqual({ ok: false, error: "game_started" });
});

it.each([
  [4, 60],
  [11, 60],
  [12, 45],
])("gives %i players %i-second turns", (players, seconds) => {
  expect(defaultTurnSeconds(players)).toBe(seconds);
});
