import { expect, it } from "vitest";
import { ANIMAL_NAMES, ANIMALS, pickAnimals } from "./animals";
import type { Game, GameResult } from "./game";
import { playAgain } from "./playAgain";
import { removePlayer } from "./removePlayer";
import { editTeamName, MAX_TEAM_NAME_LENGTH, NAMING_MS, nameTeam, teamName, teamNamer } from "./teamName";
import { shuffleTeams } from "./teams";
import { newGame, noShuffle, saveAndLoad, unwrap } from "./testGame";
import { startTurn } from "./turn";

// A is p1, p2 and B is p3, p4.
const NOW = 1_000_000;
const load = (result: GameResult) => saveAndLoad(unwrap(result));
const edit = (game: Game, id: string, now = NOW, editing = true) => editTeamName(game, id, editing, now);

it("lets anyone name their own team", () => {
  for (const id of ["p1", "p2"]) {
    const { room } = load(nameTeam(load(edit(newGame(), id)), id, " Frogs ", NOW));
    expect([teamName(room, "A"), teamName(room, "B")]).toEqual(["Frogs", "Team B"]);
    expect(teamNamer(room, "A", NOW)).toBeNull(); // saving lets the others back in
  }
});

it("keeps teammates out while someone types, but not the other team", () => {
  const typing = load(edit(newGame(), "p1"));
  expect(teamNamer(typing.room, "A", NOW)).toBe("p1");
  expect(edit(typing, "p2")).toEqual({ ok: false, error: "name_in_use" });
  expect(edit(typing, "p2", NOW, false)).toEqual({ ok: false, error: "name_in_use" });
  expect(nameTeam(typing, "p2", "Frogs", NOW)).toEqual({ ok: false, error: "name_in_use" });
  expect(edit(typing, "p3").ok).toBe(true);

  const cancelled = load(edit(typing, "p1", NOW, false));
  expect(edit(cancelled, "p2").ok).toBe(true);
});

it("lets a teammate take over after a minute, and the first one save until then", () => {
  const typing = load(edit(newGame(), "p1"));
  const later = NOW + NAMING_MS;
  expect(edit(typing, "p2", later - 1).ok).toBe(false);
  expect(nameTeam(typing, "p1", "Frogs", later).ok).toBe(true);
  const taken = load(edit(typing, "p2", later));
  expect(nameTeam(taken, "p1", "Frogs", later)).toEqual({ ok: false, error: "name_in_use" });
});

it("lets go when the person leaves, the teams change or a turn starts", () => {
  const start = newGame();
  start.room.players.p5 = { name: "Player 5", team: "A", order: 2 };
  const removed = removePlayer(load(edit(start, "p5")), "p1", "p5");
  if (!removed.ok) throw new Error(removed.error);
  expect(edit(removed.saved as Game, "p1").ok).toBe(true);

  const typing = load(edit(newGame(), "p1"));
  expect(load(shuffleTeams(typing, "p2", noShuffle)).room.naming).toBeUndefined();
  const turn = load(startTurn(typing, "p3", NOW));
  expect(turn.room.naming).toBeUndefined();
  expect(edit(turn, "p2").ok).toBe(true);
});

it("names a team during a turn, but not after the game", () => {
  const turn = load(startTurn(newGame(), "p3", NOW));
  const named = load(nameTeam(load(edit(turn, "p1")), "p1", "Frogs", NOW));
  expect(named.room).toEqual({ ...turn.room, teamNames: { A: "Frogs" } });

  const over = { ...turn, room: { ...turn.room, screen: "results" as const } };
  expect(edit(over, "p1")).toEqual({ ok: false, error: "wrong_screen" });
  expect(nameTeam(over, "p1", "Frogs", NOW)).toEqual({ ok: false, error: "wrong_screen" });
});

it.each([
  ["  ", "name_required"],
  ["a".repeat(21), "name_too_long"],
  ["frögs", "name_taken"],
  ["team a", "name_taken"],
])("rejects %j", (name, error) => {
  const named = unwrap(nameTeam(newGame(), "p2", "Frogs", NOW));
  expect(nameTeam(named, "p4", name, NOW)).toEqual({ ok: false, error });
});

it("keeps the name for the next game", () => {
  const named = unwrap(nameTeam(newGame(), "p2", "Frogs", NOW));
  const again = playAgain({ ...named, room: { ...named.room, screen: "results" } }, "p1");
  expect(again.ok && again.lobby.room.teamNames).toEqual({ A: "Frogs" });
});

it("gives each team another animal, with a name that fits", () => {
  for (let i = 0; i < 100; i++) {
    const { A, B } = pickAnimals(Math.random).teamAnimals;
    expect(A).not.toBe(B);
  }
  expect(ANIMALS).toHaveLength(20);
  for (const name of Object.values(ANIMAL_NAMES)) expect(name.length).toBeLessThanOrEqual(MAX_TEAM_NAME_LENGTH);
});

it("changes the icon, unless the other team has it", () => {
  const start = newGame(3, { teamAnimals: { A: "jellyfish", B: "starfish" } });
  expect(nameTeam(start, "p1", "Frogs", NOW, "starfish")).toEqual({ ok: false, error: "icon_taken" });
  expect(load(nameTeam(start, "p1", "Frogs", NOW, "firefly")).room.teamAnimals).toEqual({ A: "firefly", B: "starfish" });
  expect(load(nameTeam(start, "p1", "Frogs", NOW)).room.teamAnimals).toEqual(start.room.teamAnimals);
  expect(load(nameTeam(newGame(), "p1", "Frogs", NOW, "firefly")).room.teamAnimals).toBeUndefined(); // an older game
});
