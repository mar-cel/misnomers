import { expect, it } from "vitest";
import type { Lobby } from "./cards";
import { battingOrder, type Game, type GameRoom, startGame } from "./game";
import { playAgain } from "./playAgain";
import { removePlayer } from "./removePlayer";
import { createRoom, joinRoom } from "./room";
import { defaultSettings } from "./settings";
import { lobby, newGame, noShuffle, saveAndLoad, unwrap } from "./testGame";
import { endTurn, gotIt, skipPlayer, startTurn } from "./turn";
import { vetoCard } from "./veto";

const settings = defaultSettings(10);
const cards = Array.from({ length: 30 }, (_, i) => ({ title: `card ${i}` }));

/** A is p1 to p3 and B is p4 to p6. B starts, so p4 is up first. */
const six = () => unwrap(startGame(lobby(6), cards, settings, noShuffle));

function remove<T extends Lobby | Game>(saved: T, id: string): T {
  const by = Object.keys(saved.room.players).find((other) => other !== id)!;
  const result = removePlayer(saved, by, id);
  if (!result.ok) throw new Error(result.error);
  return result.saved as T;
}

/** Plays one empty turn and returns who gave clues. */
function turn(game: Game): [string, Game] {
  const { clueGiver } = game.room.turn;
  return [clueGiver, unwrap(endTurn(unwrap(startTurn(game, clueGiver, 0)), clueGiver, 60_000))];
}

function clueGivers(game: Game, turns: number): string[] {
  const givers: string[] = [];
  for (let i = 0; i < turns; i++) {
    const [giver, next] = turn(game);
    givers.push(giver);
    game = saveAndLoad(next);
  }
  return givers;
}

it("removes someone from the lobby with their cards, and lets their name be used again", () => {
  const start: Lobby = { room: lobby(4), myCards: { p1: [{ title: "one" }], p2: [{ title: "two" }] } };
  const { room, myCards } = remove(start, "p2");
  expect(Object.keys(room.players)).toEqual(["p1", "p3", "p4"]);
  expect(myCards).toEqual({ p1: [{ title: "one" }] });
  expect(joinRoom(room, "new phone", "Player 2").ok).toBe(true);
});

it("moves on to the next player when the one who's up is removed", () => {
  const game = remove(six(), "p4");
  expect(game.room.turn.clueGiver).toBe("p5");
  expect(clueGivers(game, 6)).toEqual(["p5", "p1", "p6", "p2", "p5", "p3"]);
});

it("keeps the order for everyone else, whoever leaves and whenever", () => {
  for (const removedId of ["p1", "p2", "p3", "p4", "p5", "p6"]) {
    for (let before = 0; before < 8; before++) {
      let game = six();
      for (let i = 0; i < before; i++) game = turn(game)[1];

      // Without the removal, these would be up. Take the removed player out of each team's list.
      const planned = clueGivers(game, 12);
      const plannedOf = (team: string) =>
        planned.filter((id) => game.room.players[id]!.team === team && id !== removedId);
      const actual = clueGivers(remove(saveAndLoad(game), removedId), 8);
      for (const team of ["A", "B"]) {
        const got = actual.filter((id) => game.room.players[id]!.team === team);
        expect(got).toEqual(plannedOf(team).slice(0, got.length));
      }
    }
  }
});

it("keeps the score, and forgets the last turn only if it was theirs", () => {
  let game = unwrap(startTurn(six(), "p4", 0));
  game = unwrap(gotIt(game, "p4", 0, 1, noShuffle));
  game = unwrap(endTurn(game, "p4", 60_000));
  expect(remove(game, "p5").room.lastTurn).toMatchObject({ clueGiver: "p4", points: 1 });
  const { room } = remove(game, "p4");
  expect(room.lastTurn).toBeNull();
  expect(room.scores[0]).toEqual({ A: 0, B: 1 });
});

it("keeps at least two people on each team", () => {
  expect(removePlayer(newGame(), "p1", "p3")).toEqual({ ok: false, error: "team_too_small" });
  const game = remove(six(), "p5");
  expect(removePlayer(game, "p1", "p6")).toEqual({ ok: false, error: "team_too_small" });
  expect(battingOrder(game.room.players, "B")).toEqual(["p4", "p6"]);
});

it("doesn't work during a turn, from outside the room, or twice", () => {
  const playing = unwrap(startTurn(six(), "p4", 0));
  expect(removePlayer(playing, "p1", "p4")).toEqual({ ok: false, error: "wrong_screen" });
  expect(removePlayer(six(), "stranger", "p4")).toEqual({ ok: false, error: "not_in_game" });
  expect(removePlayer(remove(six(), "p4"), "p1", "p4")).toEqual({ ok: false, error: "stale_tap" });
  const empty: Lobby = { room: createRoom("FROG") };
  expect(removePlayer(empty, "p1", "p1")).toEqual({ ok: false, error: "not_in_game" });
});

it("lets people leave the results themselves, even if their team gets too small or empty", () => {
  // p3 gives clues for B and guesses the only card of the last round.
  const last = newGame(1, { round: 3 });
  const over = unwrap(gotIt(unwrap(startTurn(last, "p3", 0)), "p3", 0, 1, noShuffle));
  expect(over.room.screen).toBe("results");
  expect(removePlayer(over, "p1", "p3")).toEqual({ ok: false, error: "wrong_screen" });

  const leave = (game: Game, id: string) => {
    const result = removePlayer(game, id, id);
    if (!result.ok) throw new Error(result.error);
    return saveAndLoad(result.saved as Game);
  };
  let game = leave(over, "p4");
  // A veto would reopen the round for a team of one.
  expect(vetoCard(game, "p1", "c1", 2)).toEqual({ ok: false, error: "stale_tap" });
  for (const id of ["p3", "p2"]) game = leave(game, id);
  expect(game.room.scores).toEqual(over.room.scores);
  const again = playAgain(game, "p1");
  expect(again.ok && Object.keys(again.lobby.room.players)).toEqual(["p1"]);
});

it("can't leave the results during a vote", () => {
  const over = unwrap(gotIt(unwrap(startTurn(newGame(1, { round: 3 }), "p3", 0)), "p3", 0, 1, noShuffle));
  const voting = unwrap(vetoCard({ ...over, room: { ...over.room, lastTurn: { ...over.room.lastTurn!, endedAt: 1 } } }, "p1", "c1", 2));
  expect(removePlayer(voting, "p2", "p2")).toEqual({ ok: false, error: "vote_open" });
});

it("still skips a missing player after a removal", () => {
  const game = remove(six(), "p5");
  const skipped = unwrap(skipPlayer(game, "p1", "p4"));
  expect((skipped.room as GameRoom).turn.clueGiver).toBe("p6");
});
