import { expect, it } from "vitest";
import { type Lobby, submitCards } from "./cards";
import { type Game, startFromLobby } from "./game";
import { playAgain } from "./playAgain";
import { removePlayer } from "./removePlayer";
import { takeSeatBack } from "./seat";
import { lobby, noShuffle, saveAndLoad, unwrap } from "./testGame";
import { endTurn, startTurn } from "./turn";

const cardsOf = (id: string) => Array.from({ length: 4 }, (_, i) => ({ title: `${id} card ${i}` }));
const seatKeys = { p1: "key 1", p2: "key 2", p3: "key 3", p4: "key 4" };

function fullLobby(): Lobby {
  let saved: Lobby = { room: lobby(4), seatKeys };
  for (const id of Object.keys(seatKeys)) {
    const result = submitCards(saved, id, cardsOf(id));
    if (!result.ok) throw new Error(result.error);
    saved = result.lobby;
  }
  return saved;
}

/** A is p1, p2 and B is p3, p4. p3 is up first. */
const started = (): Game => unwrap(startFromLobby(fullLobby(), "p1", noShuffle));

it("gives back the place in the lobby, with the name and the cards", () => {
  const saved = takeSeatBack(fullLobby(), "new", "key 2")!;
  expect(saved.room.players.new).toEqual({ name: "Player 2", doneWriting: true });
  expect(saved.room.players.p2).toBeUndefined();
  expect(saved.myCards!.new).toEqual(cardsOf("p2"));
  expect(saved.seatKeys).toEqual({ p1: "key 1", new: "key 2", p3: "key 3", p4: "key 4" });
});

it("lets the clue giver carry on in the middle of their turn", () => {
  const playing = unwrap(startTurn(started(), "p3", 0));
  const { room } = takeSeatBack(playing, "new", "key 3")!;
  expect(room.turn.clueGiver).toBe("new");
  expect(room.players.new).toMatchObject({ name: "Player 3", team: "B", order: 0 });
});

it("still works after saving, a turn and Play again", () => {
  const game = saveAndLoad(unwrap(endTurn(unwrap(startTurn(started(), "p3", 0)), "p3", 60_000)));
  const back = takeSeatBack(game, "new", "key 3")!;
  expect(back.room.lastTurn!.clueGiver).toBe("new");

  const again = playAgain({ ...back, room: { ...back.room, screen: "results" } }, "new");
  if (!again.ok) throw new Error(again.error);
  const twice = takeSeatBack(again.lobby, "newer", "key 3")!;
  expect(twice.room.players.newer!.name).toBe("Player 3");
  expect(twice.pastCards![0]!.newer).toEqual(cardsOf("p3"));
});

it("refuses a wrong key, and someone who already has a place", () => {
  expect(takeSeatBack(started(), "new", "Player 3")).toBeNull();
  expect(takeSeatBack(started(), "p1", "key 3")).toBeNull();
  expect(takeSeatBack({ room: lobby(4) }, "new", "key 3")).toBeNull();
});

it("doesn't let a removed player back in with their key", () => {
  const removed = removePlayer(fullLobby(), "p1", "p2");
  if (!removed.ok) throw new Error(removed.error);
  expect(takeSeatBack(removed.saved, "new", "key 2")).toBeNull();
});
