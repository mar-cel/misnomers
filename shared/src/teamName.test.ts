import { expect, it } from "vitest";
import type { Game } from "./game";
import { playAgain } from "./playAgain";
import { removePlayer } from "./removePlayer";
import { nameTeam, teamName, teamNamer } from "./teamName";
import { newGame, unwrap } from "./testGame";

// A is p1, p2 and B is p3, p4. The last one in each team names it.

it("lets only the picked person name their own team", () => {
  const start = newGame();
  expect([teamNamer(start.room, "A"), teamNamer(start.room, "B")]).toEqual(["p2", "p4"]);
  expect(nameTeam(start, "p1", "Frogs")).toEqual({ ok: false, error: "not_your_turn" });

  const { room } = unwrap(nameTeam(start, "p2", " Frogs "));
  expect(teamName(room, "A")).toBe("Frogs");
  expect(teamName(room, "B")).toBe("Team B");
});

it.each([
  ["  ", "name_required"],
  ["a".repeat(21), "name_too_long"],
  ["frögs", "name_taken"],
  ["team a", "name_taken"],
])("rejects %j", (name, error) => {
  const named = unwrap(nameTeam(newGame(), "p2", "Frogs"));
  expect(nameTeam(named, "p4", name)).toEqual({ ok: false, error });
});

it("can't be done during a turn", () => {
  expect(nameTeam(newGame(3, { screen: "turn" }), "p2", "Frogs")).toEqual({ ok: false, error: "wrong_screen" });
});

it("passes to a teammate when the picked person leaves, and keeps the name for the next game", () => {
  const start = newGame();
  start.room.players.p5 = { name: "Player 5", team: "A", order: 2 };
  expect(teamNamer(start.room, "A")).toBe("p5");
  const removed = removePlayer(start, "p1", "p5");
  if (!removed.ok) throw new Error(removed.error);
  const named = unwrap(nameTeam(removed.saved as Game, "p2", "Frogs"));

  const again = playAgain({ ...named, room: { ...named.room, screen: "results" } }, "p1");
  expect(again.ok && again.lobby.room.teamNames).toEqual({ A: "Frogs" });
});
