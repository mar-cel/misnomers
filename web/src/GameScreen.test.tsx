// @vitest-environment jsdom
import { defaultSettings, type Game, type GameSettings, type PlayerId, requestToJoin, startGame } from "@misnomers/shared";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { lobby, newGame, noShuffle, unwrap } from "../../shared/src/testGame";
import { createFakeGame, type FakeGame } from "./fakeGameService";
import { GameScreen } from "./GameScreen";
import type { GameService } from "./gameService";
import { HELP_INTRO } from "./helpText";
import { CONNECTION_ERROR } from "./roomService";

// Teams: A is p1, p2 and B is p3, p4. p3 is up first. Turns last 60 seconds.
let game: FakeGame;

beforeEach(() => {
  vi.useFakeTimers();
  // jsdom doesn't draw pop-ups, so this only marks them open.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function open(playerId: PlayerId, start: Game = newGame()): GameService {
  game = createFakeGame(start);
  const service = game.phone(playerId);
  render(<GameScreen service={service} onLeave={async () => {}} />);
  return service;
}

/** Taps, then lets the request finish. */
async function tap(name: string | RegExp) {
  await act(async () => void fireEvent.click(screen.getByRole("button", { name })));
}

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const myTeam = () => screen.getByRole("img", { name: "Your team" }).parentElement!.textContent;
const teamCard = (name: string) => screen.getByRole("region", { name }).textContent;
const lastTurn = () => screen.getByRole("heading", { name: /\+\d/ }).querySelector("span")!.textContent;
const isDisabled = (name: string | RegExp) =>
  screen.getByRole<HTMLButtonElement>("button", { name }).disabled;

it("shows the card only to the clue giver", async () => {
  open("p3");
  await tap("Start my turn");
  expect(screen.getByRole("heading", { name: "card 1" })).toBeTruthy();
  cleanup();

  render(<GameScreen service={game.phone("p1")} onLeave={async () => {}} />);
  expect(screen.queryByText("card 1")).toBeNull();
  expect(screen.queryByRole("button", { name: "Got it" })).toBeNull();
  expect([teamCard("Team A"), teamCard("Team B")]).toEqual(["Team A0", "Team B0Don't help your opponentsPlayer 3Player 4"]);
});

it("lets only the next clue giver start", () => {
  open("p1");
  expect(screen.getByText("Waiting for Player 3.")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Start my turn" })).toBeNull();
});

it("scores a Got it and shows the next card, locking both buttons for a second", async () => {
  open("p3");
  await tap("Start my turn");
  await tap("Got it");
  expect(screen.getByText("card 2")).toBeTruthy();
  expect(screen.getByLabelText("1 scored")).toBeTruthy();
  expect([isDisabled("Got it"), isDisabled("Skip")]).toEqual([true, true]);
  await wait(1000);
  expect([isDisabled("Got it"), isDisabled("Skip")]).toEqual([false, false]);
});

it("skips a card without scoring", async () => {
  open("p3");
  await tap("Start my turn");
  await tap("Skip");
  expect(screen.getByText("card 2")).toBeTruthy();
  expect(screen.getByLabelText("0 scored")).toBeTruthy();
  expect(screen.getByLabelText("1 skipped")).toBeTruthy();
});

it("shows the cards left out of all the cards between turns", async () => {
  open("p3", newGame(4));
  await tap("Start my turn");
  await tap("Got it");
  await wait(60_000);
  expect(screen.getByLabelText("3 of 4 cards left").textContent).toBe("3/4");
});

it("counts down, then moves on by itself", async () => {
  open("p1");
  await act(() => game.phone("p3").startTurn());
  expect(screen.getByRole("timer").textContent).toBe("1:00");
  await wait(18_000);
  expect(screen.getByRole("timer").textContent).toBe("0:42");
  await wait(42_000);
  expect(screen.getByRole("button", { name: "Start my turn" })).toBeTruthy();
  expect(lastTurn()).toBe("Player 3 +0");
});

it("marks the clock for the last 10 seconds", async () => {
  open("p3");
  await tap("Start my turn");
  await wait(49_000);
  expect(screen.getByRole("timer").classList.contains("urgent")).toBe(false);
  await wait(1000);
  expect(screen.getByRole("timer").classList.contains("urgent")).toBe(true);
});

it("keeps reporting that time is up until a report gets through", async () => {
  const service = open("p1");
  const endTurn = vi.spyOn(service, "endTurn").mockRejectedValueOnce(new Error("offline"));
  await act(() => game.phone("p3").startTurn());
  await wait(60_000);
  expect(screen.getByRole("timer").textContent).toBe("0:00");
  await wait(1000);
  expect(endTurn).toHaveBeenCalledTimes(2);
  expect(screen.getByRole("button", { name: "Start my turn" })).toBeTruthy();
});

it("says it's the last card instead of skipping it", async () => {
  open("p3", newGame(1));
  await tap("Start my turn");
  await tap("Skip");
  expect(screen.getByRole("status").textContent).toBe("This is the last card");
  expect(game.current().room.turn.step).toBe(0);
  expect(isDisabled("Got it")).toBe(false);
  await wait(2500);
  expect(screen.getByRole("status").textContent).toBe("");
});

it("shows everyone else each tap, and names only a guessed card", async () => {
  open("p1");
  const giver = game.phone("p3");
  const toast = () => {
    const status = screen.getByRole("status");
    const icon = status.querySelector("[role=img]")?.getAttribute("aria-label");
    return [icon, status.querySelector("strong")?.textContent];
  };
  await act(() => giver.startTurn());
  expect(toast()).toEqual([undefined, undefined]);
  await act(() => giver.skipCard(0));
  expect(toast()).toEqual(["Skipped", undefined]);
  await act(() => giver.gotIt(1));
  expect(toast()).toEqual(["Got it", "card 2"]);
  await wait(4900);
  expect(toast()).toEqual(["Got it", "card 2"]);
  await wait(100);
  expect(toast()).toEqual([undefined, undefined]);
  await act(() => giver.undoTap(2));
  expect(toast()).toEqual(["Undone", undefined]);
  await wait(3000);
  expect(toast()).toEqual([undefined, undefined]);
});

it("asks before skipping a missing player", async () => {
  open("p1");
  await tap("Player 3 not here?");
  expect(screen.getByText(/Player 4 will instead go next for Team B/)).toBeTruthy();
  await tap("Proceed");
  expect(screen.getByText("Waiting for Player 4.")).toBeTruthy();
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("closes the pop-up when someone else skips the player first", async () => {
  open("p1");
  await tap("Player 3 not here?");
  await act(() => game.phone("p2").skipPlayer("p3"));
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("plays every round through to the results", async () => {
  open("p3", newGame(1));
  await tap("Start my turn");
  await tap("Got it");
  expect(screen.getByText("Round 2 of 3")).toBeTruthy();
  expect([teamCard("Team A"), teamCard("Team B")]).toEqual(["Team A0Player 1Player 2", "Team B11card 1"]);
  expect(screen.getByRole("heading", { name: "One word" })).toBeTruthy();

  for (let round = 2; round <= 3; round++) {
    const { turn } = game.current().room;
    const giver = game.phone(turn.clueGiver);
    await act(() => giver.startTurn());
    await act(() => giver.gotIt(turn.step));
  }
  expect(screen.getByRole("heading", { name: "You won!" })).toBeTruthy();
  expect([teamCard("Team A"), teamCard("Team B")]).toEqual(["Team A1Player 1, Player 2 ", "Team B2You (Player 3), Player 4 1card 1"]);
  expect(screen.getByRole("img", { name: "Won" }).closest("section")!.dataset.team).toBe("B");
});

it("opens a team's guessed cards, one per line", async () => {
  open("p1", newGame(2));
  const giver = game.phone("p3");
  await act(() => giver.startTurn());
  await act(() => giver.gotIt(0));
  await act(() => giver.gotIt(1));
  const cards = () => [...screen.getByRole("region", { name: "Team B" }).querySelectorAll("li")].map((row) => row.textContent);
  expect(cards()).toEqual([]);
  await tap("2 guessed");
  expect(cards()).toEqual(["card 1", "card 2"]);
  await tap("2 guessed");
  expect(cards()).toEqual([]);
});

it("lists each team's players on the results, most points first", async () => {
  const start = newGame(1, { round: 3 });
  open("p4", { ...start, room: { ...start.room, points: { p1: 0, p2: 0, p3: 1, p4: 2 } } });
  await act(() => game.phone("p3").startTurn());
  await act(() => game.phone("p3").gotIt(0));
  const names = (team: string) => within(screen.getByRole("region", { name: team })).getByRole("button", { name: /Player|You/ });
  const crowns = (team: string) => within(names(team)).queryAllByRole("img", { name: "Most points" }).length;
  expect([names("Team A").textContent!.trim(), names("Team B").textContent!.trim()]).toEqual(["Player 1, Player 2", "Player 3, You (Player 4)"]);
  expect([crowns("Team A"), crowns("Team B")]).toEqual([0, 2]); // Nobody has a point, and a tie.
  await act(async () => names("Team B").click());
  expect(names("Team B").textContent!.trim()).toBe("2 Player 3 2 You (Player 4)");
});

it("holds the result while a vote is open, and shows the card to vote on", async () => {
  const scrolled = vi.fn();
  Element.prototype.scrollIntoView = scrolled;
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  open("p1", newGame(1, { round: 3 }));
  await act(() => game.phone("p3").startTurn());
  await act(() => game.phone("p3").gotIt(0));
  expect(screen.getByRole("heading", { name: "You lost" })).toBeTruthy();
  await act(() => game.phone("p2").vetoCard("c1"));
  expect(screen.getByRole("heading", { name: "Loss pending..." })).toBeTruthy();
  expect(screen.queryByRole("img", { name: "Won" })).toBeNull();
  expect(screen.queryByRole("button", { name: /Play again|Leave room/ })).toBeNull();
  await tap("Vote");
  expect(scrolled.mock.contexts[0]).toBe(screen.getByRole("list", { name: "Scored" }).querySelector("li"));
  await tap("Thumbs up: card 1");
  expect(screen.queryByRole("button", { name: "Vote" })).toBeNull();
  expect(screen.getByText("Waiting for 2 people to vote")).toBeTruthy();
  await act(() => game.phone("p3").castVote("c1", "keep"));
  expect(screen.getByText("Waiting for 1 person to vote")).toBeTruthy();
  await wait(20_000);
  expect(screen.getByRole("heading", { name: "You lost" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Leave room" })).toBeTruthy();
});

it("drops confetti for the winners and slime for the losers, but not before the votes are in", async () => {
  const effect = () => document.querySelector(".effect")?.classList[1];
  open("p4", newGame(1, { round: 3 }));
  await act(() => game.phone("p3").startTurn());
  await act(() => game.phone("p3").gotIt(0));
  expect(effect()).toBe("confetti");
  await act(() => game.phone("p1").vetoCard("c1"));
  expect(effect()).toBeUndefined();
  await wait(20_000); // one vote isn't enough
  expect(effect()).toBe("confetti");
  cleanup();
  render(<GameScreen service={game.phone("p1")} onLeave={async () => {}} />);
  expect(effect()).toBe("slime");
});

it("still shows the results after a whole team has left", async () => {
  open("p1", newGame(1, { round: 3 }));
  const giver = game.phone("p3");
  await act(() => giver.startTurn());
  await act(() => giver.gotIt(0));
  await act(() => game.phone("p4").removePlayer("p4"));
  await act(() => giver.removePlayer("p3"));
  expect(teamCard("Team B")).toContain("1");
  expect(isDisabled("Leave room")).toBe(false);
});

it("says when a tap can't connect, then lets you try again", async () => {
  const service = open("p3");
  vi.spyOn(service, "startTurn").mockRejectedValueOnce(new Error("offline"));
  await tap("Start my turn");
  expect(screen.getByRole("alert").textContent).toBe(CONNECTION_ERROR);
  await tap("Start my turn");
  expect(screen.getByText("card 1")).toBeTruthy();
});

it("shows a custom round's name and rule", async () => {
  const start = newGame();
  start.room.settings = { ...start.room.settings, rounds: [{ name: "Humming", rule: "Hum a tune. No words." }] };
  open("p3", start);
  await tap("Start my turn");
  expect(screen.getByText("Humming:").parentElement!.textContent).toBe("Humming: Hum a tune. No words.");
});

it("starts help with this round's clue rule while the timer keeps running", async () => {
  open("p3");
  await tap("Start my turn");
  await tap("Help");
  expect(screen.getAllByText("Say anything:")).toHaveLength(2); // the turn screen and the panel
  expect(screen.getAllByText(/Just not the title/)).toHaveLength(2);
  expect(screen.getByText(HELP_INTRO[0]!)).toBeTruthy();
  await wait(10_000);
  expect(screen.getByRole("dialog")).toBeTruthy();
  expect(screen.getByRole("timer", { hidden: true }).textContent).toBe("0:50");
});

it("shows your team, and who's guessing, on every screen of a turn", async () => {
  open("p1");
  expect(myTeam()).toBe("Team A");
  expect([teamCard("Team A"), teamCard("Team B")]).toEqual(["Team AYou (Player 1), Player 2", "Team BPlayer 3Player 4"]);
  await act(() => game.phone("p3").startTurn());
  expect(myTeam()).toBe("Team A");
  expect(teamCard("Team B")).toContain("Player 4");
  cleanup();

  render(<GameScreen service={game.phone("p4")} onLeave={async () => {}} />);
  expect(myTeam()).toBe("Team B");
  expect([teamCard("Team B"), teamCard("Team A")]).toEqual(["Team B0Player 3You (Player 4)", "Team A0"]);
  await wait(60_000);
  expect(screen.getByRole("img", { name: "Teammates" }).parentElement!.textContent).toBe("Player 2");
  expect(myTeam()).toBe("Team B");
  expect([teamCard("Team B"), teamCard("Team A")]).toEqual(["Team B0", "Team A0Player 1Player 2"]); // both closed
});

it("doesn't offer to remove someone when their team would be too small", async () => {
  open("p1");
  await tap("Player 3 not here?");
  expect(screen.getByText("You can't remove them, because each team needs 2 people.")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Remove Player 3 from the game" })).toBeNull();
});

it("removes a missing clue giver, and the next one is up", async () => {
  const cards = [{ title: "card 1" }];
  const settings = defaultSettings(10);
  open("p1", unwrap(startGame(lobby(6), cards, settings, noShuffle)));
  await tap("Player 4 not here?");
  await tap("Remove Player 4 from the game");
  expect(screen.getByText("Remove Player 4?")).toBeTruthy();
  await tap("Remove");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByText("Waiting for Player 5.")).toBeTruthy();
  expect(screen.queryByText("Player 4")).toBeNull();
});

it("lets one teammate at a time name the team, and shows the name everywhere", async () => {
  open("p1");
  await act(() => game.phone("p2").editTeamName(true));
  expect(isDisabled("Player 2 is typing")).toBe(true);
  await wait(60_000); // Player 2 locked their phone
  expect(isDisabled(/^Your team.*Team A$/)).toBe(false);

  await tap(/^Your team.*Team A$/);
  const type = (text: string) =>
    fireEvent.change(screen.getByLabelText("Team name"), { target: { value: text } });
  await tap("Cancel");
  expect(screen.queryByRole("dialog")).toBeNull();
  await tap(/^Your team.*Team A$/);
  type("Team B");
  await tap("Save");
  expect(screen.getByRole("alert").textContent).toBe("The other team has that name.");
  type("Frogs");
  await tap("Save");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(myTeam()).toBe("Frogs");

  await act(() => game.phone("p3").startTurn());
  await tap(/Frogs/); // also during a turn
  type("Newts");
  await tap("Save");
  expect(myTeam()).toBe("Newts");
  await wait(60_000);
  await act(() => game.phone("p1").endTurn());
  await act(() => game.phone("p2").editTeamName(true));
  expect(isDisabled("Player 2 is typing")).toBe(true);
  await act(() => game.phone("p2").nameTeam("Toads"));
  expect(isDisabled(/Toads/)).toBe(false);
});

it("changes the team's icon, and its name too if nobody typed one", async () => {
  const names = { teamNames: { A: "Jellyfish", B: "Starfish" }, teamAnimals: { A: "jellyfish", B: "starfish" } } as const;
  open("p1", newGame(3, names));
  const icon = (name: string) => screen.getByRole<HTMLInputElement>("radio", { name });
  await tap(/^Your team.*Jellyfish$/);
  expect(icon("Jellyfish").checked).toBe(true);
  expect(icon("Starfish").disabled).toBe(true);
  fireEvent.click(icon("Fireflies"));
  await tap("Save");
  expect(screen.getByRole("button", { name: /^Your team.*Fireflies$/ })).toBeTruthy();

  await tap(/^Your team.*Fireflies$/);
  fireEvent.change(screen.getByLabelText("Team name"), { target: { value: "Frogs" } });
  fireEvent.click(icon("Koala Bears"));
  await act(() => game.phone("p3").nameTeam("Starfish", "koala_bear"));
  await tap("Save");
  expect(screen.getByRole("alert").textContent).toBe("The other team just took that icon.");
  fireEvent.click(icon("Bald Eagles"));
  await tap("Save");
  expect(screen.getByRole("button", { name: /^Your team.*Frogs$/ })).toBeTruthy();
});

it.each(["p1", "p2", "p3", "p4"])("vibrates once on every phone when the turn ends (%s)", async (id) => {
  const vibrate = vi.fn();
  navigator.vibrate = vibrate; // jsdom has none
  open(id);
  const giver = game.phone("p3");
  await act(() => giver.startTurn());
  await act(() => giver.gotIt(0));
  expect(vibrate).not.toHaveBeenCalled();
  await wait(60_000);
  expect(screen.getByText("Round 1")).toBeTruthy();
  expect(vibrate).toHaveBeenCalledTimes(1);

  // The last card ends the turn too.
  await act(() => game.phone(game.current().room.turn.clueGiver).startTurn());
  while (game.current().room.screen === "turn") {
    const { clueGiver, step } = game.current().room.turn;
    await act(() => game.phone(clueGiver).gotIt(step));
  }
  expect(vibrate).toHaveBeenCalledTimes(2);
});

it("takes back a tap, and tells everyone else", async () => {
  open("p3", newGame(2));
  expect(screen.queryByRole("button", { name: /Undo/ })).toBeNull();
  await tap("Start my turn");
  expect(isDisabled("Undo")).toBe(true);
  await tap("Got it");
  await tap("Undo Got it"); // no need to wait a second
  expect([isDisabled("Got it"), isDisabled("Skip")]).toEqual([false, false]);
  expect(screen.getByRole("heading", { name: "card 1" })).toBeTruthy();
  expect(screen.getByLabelText("0 scored")).toBeTruthy();
  expect(isDisabled("Undo")).toBe(true);
  cleanup();

  render(<GameScreen service={game.phone("p1")} onLeave={async () => {}} />);
  const giver = game.phone("p3");
  const step = () => game.current().room.turn.step;
  await act(() => giver.skipCard(step()));
  await act(() => giver.undoTap(step()));
  expect(screen.getByRole("img", { name: "Undone" })).toBeTruthy();
});

it.each([1, 3])("has no undo after round %i, because a vote can take the point back", async (round) => {
  open("p3", newGame(1, { round }));
  await tap("Start my turn");
  await tap("Got it");
  expect(screen.getByRole("button", { name: "Thumbs down: card 1" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: /Undo/ })).toBeNull();
});

it("lets the clue giver undo a last card that ended the round when vetoes are off", async () => {
  const { settings } = newGame().room;
  open("p3", newGame(1, { settings: { ...settings, vetoes: false } }));
  await tap("Start my turn");
  await tap("Got it");
  expect(screen.getByText("Round 2 of 3")).toBeTruthy();
  await tap("Undo last Got it");
  expect(screen.getByRole("heading", { name: "card 1" })).toBeTruthy();
  await tap("Got it");
  cleanup();
  render(<GameScreen service={game.phone("p1")} onLeave={async () => {}} />);
  expect(screen.queryByRole("button", { name: /Undo/ })).toBeNull();
});

it("shuffles the teams until the first turn starts", async () => {
  open("p2");
  await tap("Shuffle teams");
  const { players } = game.current().room;
  expect(players.p1!.team).not.toBe(players.p2!.team);
  await act(() => game.phone(game.current().room.turn.clueGiver).startTurn());
  expect(screen.queryByRole("button", { name: "Shuffle teams" })).toBeNull();
});

it("lets the last clue giver ask for a vote on a skipped card, and hides the others", async () => {
  open("p3");
  await tap("Start my turn");
  await tap("Got it");
  await wait(1000);
  await tap("Skip");
  await wait(60_000);
  const titles = (name: string) =>
    [...screen.getByRole("list", { name }).querySelectorAll("li")].map((row) => row.textContent);
  expect([titles("Scored"), titles("Skipped")]).toEqual([["card 1"], ["card 2", "card 3"]]);
  expect(screen.queryByRole("button", { name: "Got it: card 2" })).toBeNull();
  await tap("Thumbs up: card 2");
  expect(screen.getByText("Waiting for 3 people to vote")).toBeTruthy();
  await tap("Thumbs up: card 2"); // cancels it
  expect(screen.getByText("Waiting for Player 1.")).toBeTruthy();
  await tap("Thumbs up: card 2");
  expect(titles("Skipped")).toEqual(["card 2", "card 3"]);
  cleanup();

  render(<GameScreen service={game.phone("p1")} onLeave={async () => {}} />);
  expect(titles("Skipped")).toEqual(["card 2"]);
  await tap("Thumbs down: card 2");
  await act(() => game.phone("p2").castVote("c2", "keep"));
  await act(() => game.phone("p4").castVote("c2", "keep"));
  expect(lastTurn()).toBe("Player 3 +2");
  expect(titles("Scored")).toEqual(["card 1", "card 2"]);
  expect(screen.getByRole("img", { name: "Voted in" })).toBeTruthy();
  expect(screen.queryByRole("list", { name: "Skipped" })).toBeNull();
});

it("vetoes a card during the turn, then everyone votes in the list before the game goes on", async () => {
  open("p1");
  const giver = game.phone("p3");
  await act(() => giver.startTurn());
  expect(screen.queryByRole("button", { name: /Thumbs/ })).toBeNull();
  await act(() => giver.gotIt(0));
  await tap("Thumbs down: card 1");
  const isChosen = (name: string) => screen.getByRole("button", { name }).getAttribute("aria-pressed");
  expect(isChosen("Thumbs down: card 1")).toBe("true");
  await tap("Thumbs down: card 1"); // cancels it
  expect(isChosen("Thumbs down: card 1")).toBe("false");
  await tap("Thumbs down: card 1");
  await act(() => giver.gotIt(1));
  await wait(60_000);
  expect([isChosen("Thumbs down: card 1"), isChosen("Thumbs up: card 1")]).toEqual(["true", "false"]);
  expect(screen.getByText("Waiting for 3 people to vote")).toBeTruthy();
  expect(screen.getByRole("timer").textContent).toBe("0:20");
  expect(screen.queryByRole("button", { name: "Start my turn" })).toBeNull();

  // A second card can be vetoed while the first one is open.
  expect(isChosen("Thumbs down: card 2")).toBeNull();
  await tap("Thumbs down: card 2");
  expect(isChosen("Thumbs down: card 2")).toBe("true");
  await tap("Thumbs down: card 2");
  expect(isChosen("Thumbs down: card 2")).toBeNull();
  await tap("Thumbs down: card 2");
  for (const id of ["p2", "p3", "p4"]) {
    await act(() => game.phone(id).castVote("c1", "veto"));
    await act(() => game.phone(id).castVote("c2", "keep"));
  }
  const result = (title: string) =>
    screen.getByText(title).closest("li")!.querySelector("[role=img]")!.getAttribute("aria-label");
  expect([result("card 1"), result("card 2")]).toEqual(["Voted out", "Voted in"]);
  expect(lastTurn()).toBe("Player 3 +1");
  expect(screen.getByRole("button", { name: "Start my turn" })).toBeTruthy();
});

it("lets the clue giver veto their own card after the turn", async () => {
  open("p3");
  await tap("Start my turn");
  await tap("Got it");
  expect(screen.queryByRole("button", { name: /Thumbs/ })).toBeNull();
  await wait(60_000);
  await tap("Thumbs down: card 1");
  expect(screen.getByText("Waiting for 3 people to vote")).toBeTruthy();
  await tap("Thumbs down: card 1"); // cancels it
  expect(screen.getByText("Waiting for Player 1.")).toBeTruthy();
});

it("lets the clue giver vote on a card someone else vetoed", async () => {
  open("p3");
  await tap("Start my turn");
  await tap("Got it");
  await wait(60_000);
  await act(() => game.phone("p1").vetoCard("c1"));
  await tap("Thumbs up: card 1");
  expect(screen.getByText("Waiting for 2 people to vote")).toBeTruthy();
  await wait(20_000); // One against one is a tie.
  expect(screen.getByRole("img", { name: "Voted in" })).toBeTruthy();
});

it.each([["round", 1], ["game", 3]])("vetoes the last card of a %s from the list, and ends the vote when time runs out", async (_name, round) => {
  open("p1", newGame(1, { round }));
  const giver = game.phone("p3");
  await act(() => giver.startTurn());
  await act(() => giver.gotIt(0));
  await tap("Thumbs down: card 1");
  expect(screen.queryByRole("button", { name: "Play again" })).toBeNull();
  expect(screen.getByText("Waiting for 3 people to vote")).toBeTruthy();
  await act(() => game.phone("p2").castVote("c1", "veto"));
  await wait(20_000);
  expect(screen.getByText(`Round ${round}`)).toBeTruthy();
  expect(screen.getByRole("button", { name: "Start my turn" })).toBeTruthy();
  cleanup();

  render(<GameScreen service={giver} onLeave={async () => {}} />);
  expect(screen.queryByRole("button", { name: /Thumbs/ })).toBeNull();
});

it("starts the timer only when someone asks for a vote, however long after the turn", async () => {
  open("p1");
  const giver = game.phone("p3");
  await act(() => giver.startTurn());
  await act(() => giver.gotIt(0));
  await wait(60_000);
  expect(screen.queryByRole("timer")).toBeNull();
  await wait(300_000);
  expect(screen.getByRole("button", { name: "Start my turn" })).toBeTruthy();
  await tap("Thumbs down: card 1");
  expect(screen.getByRole("timer").textContent).toBe("0:20");
  await wait(5000);
  expect(screen.getByRole("timer").textContent).toBe("0:15");
  await tap("Thumbs down: card 1"); // cancels it
  expect(screen.queryByRole("timer")).toBeNull();
  expect(screen.getByRole("button", { name: "Start my turn" })).toBeTruthy();
  await wait(60_000);
  await tap("Thumbs down: card 1");
  expect(screen.getByRole("timer").textContent).toBe("0:20");
});

/** A new game with some settings changed. */
function gameWith(changes: Partial<GameSettings>): Game {
  const start = newGame();
  return { ...start, room: { ...start.room, settings: { ...start.room.settings, ...changes } } };
}

it("counts down the skips when there's a limit", async () => {
  open("p3", gameWith({ skipsPerTurn: 1 }));
  await tap("Start my turn");
  expect(screen.getByText("1 skip left this turn")).toBeTruthy();
  await tap("Skip");
  await wait(1000);
  expect(screen.getByText("No skips left this turn")).toBeTruthy();
  expect([isDisabled("Got it"), isDisabled("Skip")]).toEqual([false, true]);
  await tap("Undo Skip");
  expect(isDisabled("Skip")).toBe(false);
});

it("doesn't flash taps when tap alerts are off", async () => {
  open("p1", gameWith({ tapAlerts: false }));
  const giver = game.phone("p3");
  await act(() => giver.startTurn());
  await act(() => giver.skipCard(0));
  expect(screen.queryByRole("img", { name: "Skipped" })).toBeNull();
});

it("shows guessed cards without a veto when vetoes are off", async () => {
  open("p1", gameWith({ vetoes: false }));
  const giver = game.phone("p3");
  await act(() => giver.startTurn());
  await act(() => giver.gotIt(0));
  expect(screen.getByText("card 1")).toBeTruthy();
  expect(screen.queryByRole("button", { name: /Thumbs/ })).toBeNull();
  await wait(60_000);
  expect(screen.getByText("card 1")).toBeTruthy();
  expect(screen.queryByRole("button", { name: /Thumbs/ })).toBeNull();
  expect(screen.queryByRole("timer")).toBeNull();
});

it("waits with Undo until the last tap has arrived", async () => {
  const service = open("p3");
  await tap("Start my turn");
  await tap("Got it");
  let arrive = () => {};
  vi.spyOn(service, "gotIt").mockReturnValueOnce(new Promise((resolve) => (arrive = resolve)));
  await wait(1000);
  await tap("Got it");
  expect(isDisabled("Undo Got it")).toBe(true);
  await act(async () => arrive());
  expect(isDisabled("Undo Got it")).toBe(false);
});

/** Everyone but the clue giver can answer, on every screen until someone accepts. */
it("shows a request to join to everyone but the clue giver, and hides it after the cross", async () => {
  open("p1");
  await act(() => game.save(requestToJoin(game.current(), "ana", "Ana", 0)));
  const line = () => screen.queryByText("Ana")?.parentElement?.textContent;
  const viewAs = (id: PlayerId) => {
    cleanup();
    render(<GameScreen service={game.phone(id)} onLeave={async () => {}} />);
  };
  expect(line()).toBe("Ana wants to join");
  await act(() => game.phone("p3").startTurn());
  expect(line()).toBe("Ana wants to join");
  await tap("Hide Ana's request");
  expect(line()).toBeUndefined();

  viewAs("p3");
  expect(line()).toBeUndefined(); // giving clues
  viewAs("p4");
  await tap("Let Ana in");
  expect(line()).toBeUndefined();
  await wait(61_000);
  expect(game.current().room.players.ana!.name).toBe("Ana");
});

it("shows the QR code when you tap the logo", async () => {
  open("p1");
  await tap("QR code");
  expect(screen.getByText("Scan to join FROG")).toBeTruthy();
  await tap("Close");
  expect(screen.queryByText("Scan to join FROG")).toBeNull();
});
