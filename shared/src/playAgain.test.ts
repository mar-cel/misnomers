import { expect, it } from "vitest";
import { ANIMAL_NAMES } from "./animals";
import { type Lobby, submitCards } from "./cards";
import { type Game, startFromLobby } from "./game";
import { playAgain } from "./playAgain";
import { removeFromLobby } from "./removePlayer";
import { joinRoom } from "./room";
import { shuffleTeams } from "./teams";
import { newGame, noShuffle, saveAndLoad, unwrap } from "./testGame";

const CARDS = Array.from({ length: 4 }, (_, i) => ({ title: `old ${i + 1}` }));

/** Teams: A is p1, p2 and B is p3, p4. */
function finished(): Game {
  return { ...newGame(3, { screen: "results" }), myCards: { p1: CARDS } };
}

function again(game = finished()): Lobby {
  const result = playAgain(game, "p1");
  if (!result.ok) throw new Error(result.error);
  return result.lobby;
}

function join(lobby: Lobby, id: string): Lobby {
  const result = joinRoom(lobby.room, id, id);
  if (!result.ok) throw new Error(result.error);
  return { ...lobby, room: result.room };
}

function start(lobby: Lobby, random = noShuffle): Game {
  for (const id of Object.keys(lobby.room.players)) {
    const result = submitCards(lobby, id, CARDS.map((_, i) => ({ title: `${id} new ${i}` })));
    if (!result.ok) throw new Error(result.error);
    lobby = result.lobby;
  }
  return unwrap(startFromLobby(lobby, "p1", random));
}

const teams = (game: Game) =>
  Object.fromEntries(Object.entries(game.room.players).map(([id, { team }]) => [id, team]));

it("goes back to the lobby with the same people, and everyone writing", () => {
  const { room, myCards } = again();
  expect(room).toMatchObject({ code: "FROG", screen: "lobby", settings: finished().room.settings });
  expect(Object.keys(room.players)).toEqual(["p1", "p2", "p3", "p4"]);
  expect(Object.values(room.players).some((player) => player.doneWriting)).toBe(false);
  expect(myCards).toBeUndefined();
});

it("keeps the teams, their names and icons, until someone shuffles", () => {
  const looks = { teamNames: { A: "Frogs", B: "Starfish" }, teamAnimals: { A: "jellyfish", B: "starfish" } } as const;
  const last = finished();
  for (let i = 0; i < 50; i++) {
    const game = start(again({ ...last, room: { ...last.room, ...looks } }), Math.random);
    expect(teams(game)).toEqual({ p1: "A", p2: "A", p3: "B", p4: "B" });
    expect(game.room).toMatchObject(looks);
    expect(teams(unwrap(shuffleTeams(game, "p1", Math.random)))).not.toEqual(teams(game));
  }
});

it("names teams from before they had names", () => {
  const { teamNames, teamAnimals } = start(again()).room;
  expect(teamNames).toEqual({ A: ANIMAL_NAMES[teamAnimals!.A], B: ANIMAL_NAMES[teamAnimals!.B] });
});

it("puts new people on the smaller team", () => {
  const lobby = removeFromLobby(again(), "p4");
  for (let i = 0; i < 50; i++) {
    expect(teams(start(join(lobby, "p5"), Math.random))).toEqual({ p1: "A", p2: "A", p3: "B", p5: "B" });
  }
});

it("evens out the teams when a whole team leaves", () => {
  const lobby = ["p3", "p4"].reduce(removeFromLobby, join(join(again(), "p5"), "p6"));
  lobby.room.players.p5!.team = "A";
  lobby.room.players.p6!.team = "A";
  for (let i = 0; i < 50; i++) {
    expect(Object.values(teams(start(lobby, Math.random))).sort()).toEqual(["A", "A", "B", "B"]);
  }
});

it("starts clean: no points, new cards only", () => {
  const game = start(again());
  expect(game.room.scores.every(({ A, B }) => A + B === 0)).toBe(true);
  expect(game.room.turn.cardsLeft).toBe(16);
  expect(Object.values(game.deck.cards).some(({ title }) => title.startsWith("old"))).toBe(false);
});

it("keeps the teams even when new people join, and the smaller team starts", () => {
  const five = start(join(again(), "p5"), Math.random);
  expect(Object.values(teams(five)).filter((team) => team === "A")).toHaveLength(3);
  expect(five.room.roundStarter).toBe("B");
});

it("keeps every game's cards, also after saving", () => {
  const second = saveAndLoad(finish(start(again())));
  const { pastCards } = again(second);
  expect(pastCards).toHaveLength(2);
  expect(pastCards![0]!.p1).toEqual(CARDS);
  expect(pastCards![1]!.p1![0]!.title).toBe("p1 new 0");
});

it("only works from the results, for someone who played", () => {
  expect(playAgain(newGame(), "p1")).toEqual({ ok: false, error: "wrong_screen" });
  expect(playAgain(again() as unknown as Game, "p1")).toEqual({ ok: false, error: "wrong_screen" });
  expect(playAgain(finished(), "stranger")).toEqual({ ok: false, error: "not_in_game" });
});

function finish(game: Game): Game {
  return { ...game, room: { ...game.room, screen: "results" } };
}
