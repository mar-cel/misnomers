import { expect, it } from "vitest";
import { ANIMAL_NAMES } from "./animals";
import { battingOrder, type GameRoom } from "./game";
import { nameTeam } from "./teamName";
import { shuffleTeams } from "./teams";
import { newGame, saveAndLoad, unwrap } from "./testGame";
import { skipPlayer, startTurn } from "./turn";

const split = ({ players }: GameRoom) =>
  [battingOrder(players, "A"), battingOrder(players, "B")].map((team) => team.sort().join()).sort().join(" | ");

it("changes the teams every time, and keeps them even", () => {
  let game = newGame();
  for (let i = 0; i < 100; i++) {
    const next = saveAndLoad(unwrap(shuffleTeams(game, "p1", Math.random)));
    expect(split(next.room)).not.toBe(split(game.room));
    const { players, roundStarter, turn } = next.room;
    expect(battingOrder(players, "A")).toHaveLength(2);
    expect(Object.values(players).map(({ order }) => order).sort()).toEqual([0, 0, 1, 1]);
    expect(turn.clueGiver).toBe(battingOrder(players, roundStarter)[0]);
    game = next;
  }
});

it("can give anyone any of the other teams", () => {
  const seen = new Set<string>();
  for (let i = 0; i < 200; i++) seen.add(split(unwrap(shuffleTeams(newGame(), "p1", Math.random)).room));
  expect(seen.size).toBe(2); // Four people can split three ways, and one of those is the old one.
});

it("picks new names and starts over with the turn order, but keeps the cards", () => {
  const named = unwrap(nameTeam(newGame(), "p2", "Frogs", 1000));
  const skipped = unwrap(skipPlayer(named, "p1", "p3"));
  const after = saveAndLoad(unwrap(shuffleTeams(skipped, "p4", Math.random)));
  const { teamNames, teamAnimals } = after.room;
  expect(teamNames).toEqual({ A: ANIMAL_NAMES[teamAnimals!.A], B: ANIMAL_NAMES[teamAnimals!.B] });
  expect(after.room.nextUp).toEqual({ A: 0, B: 0 });
  expect(after.deck).toEqual(named.deck);
});

it("stops working once the first turn starts, and for strangers", () => {
  expect(shuffleTeams(newGame(), "stranger", Math.random)).toEqual({ ok: false, error: "not_in_game" });
  const started = unwrap(startTurn(newGame(), "p3", 1000));
  expect(shuffleTeams(started, "p1", Math.random)).toEqual({ ok: false, error: "wrong_screen" });
});
