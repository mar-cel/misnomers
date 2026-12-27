import { describe, expect, it } from "vitest";
import { type Lobby, submitCards } from "./cards";
import { battingOrder, type Game, startFromLobby } from "./game";
import { startRecord } from "./history";
import { answerRequest, cancelRequest, DENIED_MS, requestToAnswer, requestToJoin, settleRequests } from "./joinRequest";
import { playAgain } from "./playAgain";
import { removePlayer } from "./removePlayer";
import { takeSeatBack } from "./seat";
import { lobby, newGame, noShuffle, saveAndLoad } from "./testGame";
import { endTurn, gotIt, startTurn } from "./turn";
import { castVote, vetoCard } from "./veto";

type Change = (game: Game) => { ok: true; game: Game } | { ok: false; error: string };

/** Runs each change the way our function does: save, load, then settle. */
function run(start: Game, now: number, ...changes: Change[]): Game {
  return changes.reduce((game, change) => {
    const result = change(saveAndLoad(game));
    if (!result.ok) throw new Error(result.error);
    return settleRequests(result.game, now, noShuffle);
  }, start);
}

const ask = (id = "ana", name = "Ana", now = 0): Change => (game) => requestToJoin(game, id, name, now);
const answer = (playerId: string, accept: boolean, id = "ana"): Change => (game) => answerRequest(game, playerId, id, accept);
const start: Change = (game) => startTurn(game, "p3", 0);
const end: Change = (game) => endTurn(game, "p1", 60_000);
const everyoneDeclines = ["p1", "p2", "p3", "p4"].map((id) => answer(id, false));

// A is p1, p2 and B is p3, p4. p3 is up first.
describe("joining a game that has started", () => {
  it("lets one player accept, between turns", () => {
    const { room } = run(newGame(), 0, ask(), answer("p1", true));
    expect(room.players.ana).toEqual({ name: "Ana", team: "B", order: 2 });
    expect(room.points!.ana).toBe(0);
    expect(room.requests).toBeNull();
    expect(room.turn.clueGiver).toBe("p3");
  });

  it("waits for the turn to end", () => {
    const playing = run(newGame(), 0, ask(), start, answer("p1", true));
    expect(playing.room.players.ana).toBeUndefined();
    expect(requestToAnswer(playing.room, "p2")).toBeUndefined(); // already accepted
    expect(run(playing, 60_000, end).room.players.ana).toBeDefined();
  });

  it("waits for the vote to end, so nobody waits for their vote", () => {
    const voting = run(newGame(), 0, start,
      (game) => gotIt(game, "p3", 0, 0, noShuffle), (game) => vetoCard(game, "p1", "c1", 0), end, ask(), answer("p1", true));
    expect(voting.room.players.ana).toBeUndefined();
    const votes = ["p2", "p3", "p4"].map((id): Change => (game) => castVote(game, id, "c1", "keep", 60_000, noShuffle));
    expect(run(voting, 60_000, ...votes).room.players.ana).toBeDefined();
  });

  it("puts them on the smaller team, or else the one that's behind", () => {
    const behind = newGame(3, { scores: [{ A: 1, B: 2 }] });
    const one = run(behind, 0, ask(), answer("p1", true));
    expect(one.room.players.ana!.team).toBe("A");
    expect(run(one, 0, ask("ben", "Ben"), answer("p1", true, "ben")).room.players.ben!.team).toBe("B");
  });

  it("gives them a turn after their teammates", () => {
    const { room } = run(newGame(), 60_000, start, ask(), answer("p1", true), end);
    expect(battingOrder(room.players, "B")).toEqual(["p3", "p4", "ana"]);
    expect([room.turn.clueGiver, room.nextUp.B]).toEqual(["p1", 1]);
  });

  it("checks the name against players and other people waiting", () => {
    const game = run(newGame(), 0, ask());
    const error = (name: string) => requestToJoin(game, "ben", name, 0);
    expect(error("player 1")).toEqual({ ok: false, error: "name_taken" });
    expect(error("ana ")).toEqual({ ok: false, error: "name_taken" });
    expect(error(" ")).toEqual({ ok: false, error: "name_required" });
  });

  it("ignores answers from outsiders, and answers that come too late", () => {
    const game = run(newGame(), 0, ask());
    expect(answerRequest(game, "ana", "ana", true)).toEqual({ ok: false, error: "not_in_game" });
    expect(answerRequest(game, "p1", "__proto__", true)).toEqual({ ok: false, error: "stale_tap" });
    const canceled = run(game, 0, (saved) => cancelRequest(saved, "ana"));
    expect(answerRequest(canceled, "p1", "ana", true)).toEqual({ ok: false, error: "stale_tap" });
  });

  it("lets a removed player ask to come back", () => {
    const joined = run(newGame(), 0, ask(), answer("p1", true));
    const removed = removePlayer(joined, "p1", "ana");
    if (!removed.ok) throw new Error(removed.error);
    expect(run(removed.saved as Game, 0, ask(), answer("p1", true)).room.players.ana!.name).toBe("Ana");
  });
});

describe("declining", () => {
  it("hides the request only for that player, and shows the oldest one first", () => {
    const { room } = run(newGame(), 0, ask("ben", "Ben", 2), ask("ana", "Ana", 1), answer("p1", false));
    expect(requestToAnswer(room, "p1")).toEqual({ id: "ben", name: "Ben" });
    expect(requestToAnswer(room, "p2")).toEqual({ id: "ana", name: "Ana" });
  });

  it("makes them wait 5 minutes once everyone declined, even if they cancel", () => {
    const denied = run(newGame(), 1000, ask(), ...everyoneDeclines);
    expect(denied.room.requests!.ana).toEqual({ name: "Ana", askedAt: 0, deniedUntil: 1000 + DENIED_MS });
    expect(cancelRequest(denied, "ana")).toEqual({ ok: false, error: "stale_tap" });
    expect(requestToJoin(denied, "ana", "Ana", 999 + DENIED_MS)).toEqual({ ok: false, error: "asked_too_soon" });

    const again = run(denied, 1000 + DENIED_MS, ask("ana", "Ana", 1000 + DENIED_MS));
    expect(requestToAnswer(again.room, "p1")).toEqual({ id: "ana", name: "Ana" });
  });

  it("closes the request when the only one who hadn't declined is removed", () => {
    const joined = run(newGame(), 0, ask("ben", "Ben"), answer("p1", true, "ben"), ask(), ...everyoneDeclines);
    expect(joined.room.requests!.ana!.deniedUntil).toBeUndefined();
    const removed = removePlayer(joined, "p1", "ben");
    if (!removed.ok) throw new Error(removed.error);
    expect(settleRequests(removed.saved as Game, 0, noShuffle).room.requests!.ana!.deniedUntil).toBe(DENIED_MS);
  });
});

it("takes people who are waiting along to the next game, but not the ones everyone declined", () => {
  const over = newGame(3, { screen: "results" });
  const waiting = run(over, 0, ask(), ...everyoneDeclines, ask("ben", "Ben"), ask("cleo", "Cleo"), answer("p1", true, "cleo"));
  const again = playAgain(waiting, "p1");
  if (!again.ok) throw new Error(again.error);
  expect(Object.keys(again.lobby.room.players)).toEqual(["p1", "p2", "p3", "p4", "ben", "cleo"]);
  expect(again.lobby.room.players.ben).toEqual({ name: "Ben" });
});

it("keeps the request and the answers when a phone gets its place back", () => {
  const asked = run({ ...newGame(), seatKeys: { p1: "key 1" } }, 0, ask(), answer("p1", false));
  const player = takeSeatBack(asked, "new", "key 1")!;
  expect(requestToAnswer(player.room, "new")).toBeUndefined();
  const requester = takeSeatBack({ ...asked, seatKeys: { ana: "key 2" } }, "new", "key 2")!;
  expect(requester.room.requests!.new!.name).toBe("Ana");
});

it("adds them to the game's history", () => {
  const room = lobby(4);
  const full = Object.keys(room.players).reduce((saved: Lobby, id) => {
    const result = submitCards(saved, id, Array.from({ length: 4 }, (_, i) => ({ title: `${id} ${i}` })));
    if (!result.ok) throw new Error(result.error);
    return result.lobby;
  }, { room });
  const started = startFromLobby(full, "p1", noShuffle);
  if (!started.ok) throw new Error(started.error);
  const { record } = run(startRecord(started.game, full, "game", 0), 5, ask(), answer("p1", true));
  expect(record!.numbers.ana).toBe("p5");
  expect(record!.teams.p5).toBe("B");
  expect(record!.events).toEqual([{ at: 5, type: "add_player", round: 1, clueGiver: "p3", player: "p5" }]);
});
