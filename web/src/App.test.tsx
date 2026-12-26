// @vitest-environment jsdom
import type { GameRoom, Room } from "@misnomers/shared";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { newGame } from "../../shared/src/testGame";
import { App } from "./App";
import { createFakeGame } from "./fakeGameService";
import { createFakeRoomService } from "./fakeRoomService";
import { CONNECTION_ERROR, type RoomService } from "./roomService";

const CARDS_PER_PLAYER = 4; // for the default group size

let service: RoomService;

function open(players?: Room["players"]) {
  cleanup();
  localStorage.clear();
  history.replaceState(null, "", "/");
  service = createFakeRoomService(players);
  render(<App service={service} />);
}

/** Opens the page again at the same address, with the same backend. */
function refresh() {
  cleanup();
  render(<App service={service} />);
}

const done = (name: string) => ({ name, doneWriting: true });

beforeEach(() => {
  // jsdom doesn't draw pop-ups, so this only marks them open.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  open();
});
afterEach(cleanup);

function type(label: string, text: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value: text } });
}

function tap(button: string | RegExp) {
  fireEvent.click(screen.getByRole("button", { name: button }));
}

async function openNameScreen() {
  type("Game code", "frog");
  tap("Join game");
  await screen.findByLabelText("Your name");
}

async function openCardsScreen() {
  await openNameScreen();
  type("Your name", "Marcel");
  tap("Continue");
  await screen.findByLabelText("Card 1");
}

function addCards(count: number) {
  for (let i = 1; i <= count; i++) {
    type(`Card ${i}`, `my card ${i}`);
    tap("Create card");
  }
}

const submitButton = () => screen.queryByRole<HTMLButtonElement>("button", { name: "Submit" });

/** Everyone in the lobby, from top to bottom. */
const playerRows = () =>
  screen.getAllByRole("listitem").map((row) => `${row.querySelector("[role=img]")!.getAttribute("aria-label")}: ${row.textContent}`);

it("joins by code, writes cards and shows who is done", async () => {
  await openCardsScreen();
  addCards(CARDS_PER_PLAYER);
  tap("Submit");
  expect(await screen.findByText("Marcel")).toBeTruthy();
  expect(playerRows()).toEqual(["Done: Marcel", "Still writing: Hana", "Done: Gus"]);
  expect(screen.getByText("Waiting for Hana.")).toBeTruthy();
});

it("needs every card before you can submit", async () => {
  await openCardsScreen();
  tap("Create card");
  expect((await screen.findByRole("alert")).textContent).toBe("Write something on this card.");
  addCards(CARDS_PER_PLAYER - 1);
  expect(submitButton()).toBeNull();
});

it("edits a submitted card", async () => {
  await openCardsScreen();
  addCards(CARDS_PER_PLAYER);
  tap("Submit");
  await screen.findByText("Marcel");
  tap("Edit my cards");
  await screen.findByText("my card 2");
  tap("Edit my card 2");
  expect(submitButton()).toBeNull();
  type("Card 2", "Hot yoga");
  type("Description (optional)", "Sweaty");
  tap("Save card");
  tap("Submit");
  await screen.findByText("Marcel");
  expect((await service.myCards("FROG"))[1]).toEqual({ title: "Hot yoga", description: "Sweaty" });
});

it("keeps your cards when submitting fails", async () => {
  await openCardsScreen();
  addCards(CARDS_PER_PLAYER);
  service.submitCards = () => Promise.reject(new Error("offline"));
  tap("Submit");
  expect((await screen.findByRole("alert")).textContent).toBe(CONNECTION_ERROR);
  expect(screen.getByText("my card 1")).toBeTruthy();
  expect(submitButton()!.disabled).toBe(false);
});

it("creates a room", async () => {
  tap("Create a new game");
  tap("Lower: People");
  expect(screen.getByText("5 cards each, 60-second turns.")).toBeTruthy();
  tap("Create game");
  await screen.findByLabelText("Your name");
  type("Your name", "Marcel");
  tap("Continue");
  expect(await screen.findByLabelText("Card 1")).toBeTruthy();
  expect(screen.getByText("MOON")).toBeTruthy();
  expect(screen.getByText("0 of 5")).toBeTruthy();
});

it("asks for a full code", async () => {
  type("Game code", "fro");
  tap("Join game");
  expect((await screen.findByRole("alert")).textContent).toBe("Enter the 4-letter code.");
});

it("says when no game has that code", async () => {
  type("Game code", "nope");
  tap("Join game");
  expect((await screen.findByRole("alert")).textContent).toContain("no game called NOPE");
});

it("keeps only letters in the code", () => {
  type("Game code", "f-r 0ogs");
  expect(screen.getByLabelText<HTMLInputElement>("Game code").value).toBe("FROG");
});

it("shows a rejected name, then accepts another", async () => {
  await openNameScreen();
  type("Your name", "gus");
  tap("Continue");
  expect((await screen.findByRole("alert")).textContent).toContain("already has that name");
  type("Your name", "Gustav");
  expect(screen.queryByRole("alert")).toBeNull();
  tap("Continue");
  expect(await screen.findByLabelText("Card 1")).toBeTruthy();
});

it("says when it can't connect, then lets you try again", async () => {
  await openNameScreen();
  const { joinRoom } = service;
  service.joinRoom = () => Promise.reject(new Error("offline"));
  type("Your name", "Marcel");
  tap("Continue");
  expect((await screen.findByRole("alert")).textContent).toBe(CONNECTION_ERROR);
  service.joinRoom = joinRoom;
  tap("Continue");
  expect(await screen.findByLabelText("Card 1")).toBeTruthy();
});

async function submitCards() {
  await openCardsScreen();
  addCards(CARDS_PER_PLAYER);
  tap("Submit");
  await screen.findByText("Marcel");
}

it("starts the game for everyone after you confirm", async () => {
  open({ p1: done("Gus"), p2: done("Hana"), p3: done("Ana") });
  await submitCards();
  tap("Start game");
  expect(screen.getByText("Start with 4 players?")).toBeTruthy();
  expect(screen.queryByRole("img", { name: "Your team" })).toBeNull();
  tap("Start");
  expect(await screen.findByRole("img", { name: "Your team" })).toBeTruthy();
});

it("needs 4 players to start", async () => {
  open({ p1: done("Gus"), p2: done("Hana") });
  await submitCards();
  expect(screen.getByText("Waiting for 1 more person.")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Start game" })).toBeNull();
});

it("moves you into the game if it starts while you're editing your cards", async () => {
  open({ p1: done("Gus"), p2: done("Hana"), p3: done("Ana") });
  await submitCards();
  tap("Edit my cards");
  await screen.findByText("my card 2");
  await act(() => service.startGame("FROG"));
  expect(screen.getByRole("img", { name: "Your team" })).toBeTruthy();
});

it("comes back to the same place after a refresh", async () => {
  open({ p1: done("Gus"), p2: done("Hana"), p3: done("Ana") });
  await submitCards();
  refresh();
  expect(await screen.findByText("Marcel")).toBeTruthy();
  await act(() => service.startGame("FROG"));
  refresh();
  expect(await screen.findByRole("img", { name: "Your team" })).toBeTruthy();
});

it("skips the name screen when you type the code of a game you're in", async () => {
  await submitCards();
  history.replaceState(null, "", "/");
  refresh();
  type("Game code", "frog");
  tap("Join game");
  expect(await screen.findByText("Marcel")).toBeTruthy();
});

it("asks for a name when you open a link to a game you're not in", async () => {
  history.replaceState(null, "", "/#frog");
  refresh();
  expect(await screen.findByLabelText("Your name")).toBeTruthy();
});

it("says when a link's game doesn't exist", async () => {
  history.replaceState(null, "", "/#NOPE");
  refresh();
  expect((await screen.findByRole("alert")).textContent).toBe("There's no game called NOPE.");
  tap("Back to start");
  expect(await screen.findByLabelText("Game code")).toBeTruthy();
  expect(location.hash).toBe("");
});

const roundNames = () =>
  screen.getAllByRole("listitem").map((item) => item.querySelector("span")!.textContent);

/** Like tap, but waits for the change to be saved. */
const save = (button: string) => act(async () => tap(button));

it("changes the turn length and rounds for everyone", async () => {
  await submitCards();
  expect(screen.getByRole("button", { name: "Settings: 4 cards each, 60-second turns, 3 rounds" })).toBeTruthy();
  tap(/^Settings:/);
  await save("Raise: Turn length");
  await save("Move up round 3, Charades");
  await save("Remove round 1, Say anything");
  expect(roundNames()).toEqual(["1. Charades", "2. One word"]);
  await act(async () =>
    void fireEvent.change(screen.getByLabelText("Add a round"), { target: { value: "charades" } }),
  );
  expect(roundNames()).toEqual(["1. Charades", "2. One word", "3. Charades"]);
  await act(() => service.changeSettings("FROG", { cardsPerPlayer: 3 })); // someone else's change
  tap("Done");
  expect(screen.getByRole("button", { name: "Settings: 3 cards each, 65-second turns, 3 rounds" })).toBeTruthy();
});

it("asks before raising the card count, then has you add the missing card", async () => {
  await submitCards();
  tap(/^Settings:/);
  tap("Raise: Cards per person");
  expect(screen.getByText("Change to 5 cards each?")).toBeTruthy();
  await save("Use 5");
  expect(screen.queryByRole("dialog")).toBeNull();
  tap("Done");
  expect(await screen.findByText("4 of 5")).toBeTruthy();
  expect(screen.getByText(/^Everyone now writes/, { selector: "[role=status]" }).textContent).toContain("Everyone now writes 5 cards");
  type("Card 5", "one more");
  tap("Create card");
  tap("Submit");
  await screen.findByText("Marcel");
  expect(await service.myCards("FROG")).toHaveLength(5);
});

it("keeps what you're writing when the card count changes", async () => {
  await openCardsScreen();
  addCards(3);
  await act(() => service.changeSettings("FROG", { cardsPerPlayer: 2 }));
  expect(screen.getByText("my card 3")).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Extra cards (1)" })).toBeTruthy();
  tap("Submit");
  await screen.findByText("Marcel");
  expect(await service.myCards("FROG")).toHaveLength(3); // the extra one is kept
});

it("opens help about the current screen, and closes it with a swipe down", async () => {
  await openCardsScreen();
  tap("Help");
  expect(screen.getByText(/Each card is something for people to guess/)).toBeTruthy();
  expect(screen.getByText("Writing good cards")).toBeTruthy();

  const swipe = (from: number, to: number) => {
    const sheet = screen.getByRole("dialog");
    fireEvent.touchStart(sheet, { touches: [{ clientY: from }] });
    fireEvent.touchEnd(sheet, { changedTouches: [{ clientY: to }] });
  };
  swipe(300, 320);
  expect(screen.queryByRole("dialog")).toBeTruthy();
  swipe(300, 400);
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("suggests more cards when fewer people joined than guessed", async () => {
  open({ p1: done("Gus"), p2: done("Hana"), p3: done("Ana") });
  await submitCards();
  expect(screen.getByText(/^Only 4 people instead of 10\./)).toBeTruthy();
  tap("Use 10 cards");
  expect(screen.getByText("All 4 people will need to write 6 more cards before the game can start.")).toBeTruthy();
  await act(async () => void fireEvent.click(screen.getAllByRole("button", { name: "Use 10" }).at(-1)!));
  expect(await screen.findByText("4 of 10")).toBeTruthy();
});

it("stops suggesting when you keep the current count", async () => {
  open({ p1: done("Gus"), p2: done("Hana"), p3: done("Ana") });
  await submitCards();
  tap("Keep 4 cards");
  expect(screen.queryByText(/^Only 4 people instead of 10\./)).toBeNull();
  expect(screen.getByRole("button", { name: "Start game" })).toBeTruthy();
});

it("copies a link to the room, or shows it where copying isn't allowed", async () => {
  await submitCards();
  const url = `${location.origin}/#FROG`;
  const writeText = vi.fn(async () => {});
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  await save("Copy link");
  expect(writeText).toHaveBeenCalledWith(url);
  expect(screen.getByText("Link copied")).toBeTruthy();

  writeText.mockRejectedValueOnce(new Error("not allowed"));
  await save("Copy link");
  expect(screen.getByText(url)).toBeTruthy();
  Reflect.deleteProperty(navigator, "clipboard");
});

it("shows a QR code for the room", async () => {
  await submitCards();
  tap("QR code");
  expect(screen.getByText("Scan to join FROG")).toBeTruthy();
  expect(screen.getByTitle(`QR code for ${location.origin}/#FROG`)).toBeTruthy();
  tap("Close");
  expect(screen.queryByText("Scan to join FROG")).toBeNull();
});

it("copies the link from the QR code pop-up", async () => {
  await submitCards();
  const writeText = vi.fn(async () => {});
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  tap("QR code");
  const popUp = within(screen.getByRole("dialog"));
  const copy = () => act(async () => void fireEvent.click(popUp.getByRole("button", { name: "Copy link" })));
  await copy();
  expect(writeText).toHaveBeenCalledWith(`${location.origin}/#FROG`);
  expect(popUp.getByText("Link copied")).toBeTruthy();

  writeText.mockRejectedValueOnce(new Error("not allowed"));
  await copy();
  expect(popUp.getByText(/^Couldn't copy/)).toBeTruthy();
  Reflect.deleteProperty(navigator, "clipboard");
});

it("leaves the room after a finished game, once you confirm", async () => {
  open({ p1: done("Gus"), p2: done("Hana"), p3: done("Ana") });
  const finished = { ...newGame().room, screen: "results" as const };
  service.openGame = () => ({
    ...createFakeGame(newGame()).phone("p1"),
    watchGame: (onChange) => {
      onChange(finished);
      return () => {};
    },
  });
  await submitCards();
  tap("Start game");
  await act(async () => void fireEvent.click(screen.getAllByRole("button", { name: /^Start/ }).at(-1)!));

  const removePlayer = vi.spyOn(service, "removePlayer").mockResolvedValueOnce();
  tap("Leave room");
  expect(removePlayer).not.toHaveBeenCalled();
  await act(async () => tap("Leave"));
  expect(removePlayer).toHaveBeenCalledWith("FROG", "me");
  expect(screen.getByLabelText("Game code")).toBeTruthy();
  expect(location.hash).toBe("");
  refresh();
  expect(screen.getByLabelText("Game code")).toBeTruthy();
});

it("plays again with the same group, writing new cards", async () => {
  open({ p1: done("Gus"), p2: done("Hana"), p3: done("Ana") });
  await submitCards();
  await act(() => service.startGame("FROG"));
  const phone = service.openGame("FROG");
  let room!: GameRoom;
  phone.watchGame((next) => (room = next));
  Object.assign(room, { screen: "results" }); // The fake has no shortcut to the end.
  refresh();

  await screen.findByText("Game over");
  await act(async () => tap("Play again"));
  expect(screen.getByText("Play again with this group?")).toBeTruthy();
  await act(async () => void fireEvent.click(screen.getAllByRole("button", { name: "Play again" }).at(-1)!));
  expect(await screen.findByLabelText("Card 1")).toBeTruthy();
  expect(screen.getByText("0 of 4")).toBeTruthy();
  addCards(4);
  await save("Submit");
  expect(screen.getByText("Waiting for 3 people.")).toBeTruthy();
});

it("removes someone from the lobby after you confirm", async () => {
  await submitCards();
  expect(screen.getByText("Waiting for Hana.")).toBeTruthy();
  tap("Remove Hana");
  expect(screen.getByText("Remove Hana?")).toBeTruthy();
  await act(async () => tap("Remove"));
  expect(screen.queryByText("Hana")).toBeNull();
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByText("Gus")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Remove Marcel" })).toBeNull();
});

it("tells someone they were removed, and lets them join again", async () => {
  await submitCards();
  await act(() => service.removePlayer("FROG", service.playerId));
  expect(screen.getByText("You're not in this game anymore")).toBeTruthy();
  tap("Join again");
  expect(await screen.findByLabelText("Your name")).toBeTruthy();
});

it("opens settings while you're writing, and keeps your cards", async () => {
  await openCardsScreen();
  addCards(2);
  type("Card 3", "half a card");
  tap(/^Settings:/);
  await save("Lower: Cards per person");
  tap("Done");
  expect(await screen.findByText("2 of 3")).toBeTruthy();
  expect(screen.getByLabelText<HTMLInputElement>("Card 3").value).toBe("half a card");
});

it("keeps unsubmitted cards after a refresh, but not for the next game", async () => {
  await openCardsScreen();
  addCards(3);
  refresh();
  expect(await screen.findByText("3 of 4")).toBeTruthy();
  type("Card 4", "last");
  tap("Create card");
  await save("Submit");
  expect(localStorage).toHaveLength(0);
});

it("marks a card someone else already wrote, until you change it", async () => {
  await openCardsScreen();
  addCards(4);
  const submit = service.submitCards;
  service.submitCards = async () => ({ ok: false, error: "duplicate", duplicates: [1] });
  await save("Submit");
  expect(screen.getByText("Someone already wrote this one.")).toBeTruthy();
  expect(screen.getByRole("alert").textContent).toBe("Change the marked card, then submit again.");

  tap("Edit my card 2");
  type("Card 2", "MY  CARD 2");
  tap("Save card");
  expect(screen.getAllByText("Someone already wrote this one.")).toHaveLength(2); // the list and the form
  type("Card 2", "something new");
  tap("Save card");
  expect(screen.queryByText("Someone already wrote this one.")).toBeNull();
  service.submitCards = submit;
  await save("Submit");
  expect(await screen.findByText("Marcel")).toBeTruthy();
});

it("fills in a missing description, but never one you wrote or cleared", async () => {
  service.hasAi = true;
  service.suggestDescription = async (_code, title) => `About ${title}`;
  await openCardsScreen();
  expect(screen.getByPlaceholderText(/let AI write it/)).toBeTruthy();
  type("Card 1", "Van");
  type("Description (optional)", "Mine");
  tap("Create card");
  type("Card 2", "Moon");
  tap("Create card");
  expect(await screen.findByText("About Moon")).toBeTruthy();
  expect(screen.getByText("Mine")).toBeTruthy();

  tap("Edit Moon");
  type("Card 2", "Mars");
  tap("Save card");
  expect(await screen.findByText("About Mars")).toBeTruthy(); // the old one no longer fits
  tap("Edit Mars");
  type("Description (optional)", "");
  tap("Save card");
  await act(async () => {});
  expect(screen.queryByText("About Mars")).toBeNull();
});

it("shows AI help as off and locked while AI is off for the whole app", async () => {
  service.hasAi = false;
  await submitCards();
  tap(/^Settings:/);
  const toggle = screen.getByLabelText<HTMLInputElement>("AI help");
  expect(toggle.checked).toBe(false);
  expect(toggle.disabled).toBe(true);
  expect(screen.getByText("AI is turned off for all games right now.").className).toBe("error");
});

it.each(["the whole app", "this game"])("doesn't mention or ask AI while it's off for %s", async (scope) => {
  service.hasAi = scope === "this game";
  service.suggestDescription = vi.fn(async () => "From AI");
  await openCardsScreen();
  if (service.hasAi) await act(async () => void (await service.changeSettings("FROG", { aiHelp: false })));
  tap("Help");
  expect(document.body.textContent).not.toMatch(/\bAI\b/);
  tap("Close");
  expect(screen.queryByPlaceholderText(/\bAI\b/)).toBeNull();
  addCards(1);
  expect(service.suggestDescription).not.toHaveBeenCalled();
});

it("waits for descriptions on submit, and submits without them if AI fails", async () => {
  let finish = (_text: string) => {};
  service.hasAi = true;
  service.suggestDescription = (_code, title) =>
    title === "my card 1" ? new Promise((resolve) => (finish = resolve)) : Promise.reject(new Error("offline"));
  await openCardsScreen();
  addCards(4);
  expect(screen.getAllByText("Writing a description…").length).toBeGreaterThan(0);
  tap("Submit");
  finish("Late");
  await screen.findByText("Marcel");
  expect((await service.myCards("FROG")).map((card) => card.description)).toEqual(["Late", undefined, undefined, undefined]);
});

it("doesn't let you add the same card twice", async () => {
  await openCardsScreen();
  addCards(1);
  type("Card 2", "My Card 1 ");
  tap("Create card");
  expect(screen.getByText("You already wrote this one.")).toBeTruthy();
  expect(screen.getByText("1 of 4")).toBeTruthy();
});

const titles = () => screen.getAllByRole("listitem").map((item) => item.querySelector("span")!.firstChild!.textContent);

it("keeps extra cards after the count goes down, and moves one up when you delete a card", async () => {
  await submitCards();
  await act(async () => service.changeSettings("FROG", { cardsPerPlayer: 3 }));
  for (let visit = 1; visit <= 2; visit++) {
    tap("Edit my cards");
    expect(await screen.findByRole("heading", { name: "Extra cards (1)" })).toBeTruthy();
    expect(titles()).toHaveLength(4);
    await save("Submit");
    await screen.findByText("Marcel");
  }

  tap("Edit my cards");
  tap(`Delete ${(await screen.findAllByRole("listitem"))[0]!.querySelector("span")!.firstChild!.textContent}`);
  expect(screen.getByText("You still have enough cards.")).toBeTruthy();
  await save("Delete");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(titles()).toHaveLength(3);
  expect(await service.myCards("FROG")).toHaveLength(3);
  expect(((await service.findRoom("FROG")) as Room).players.me!.doneWriting).toBe(true);
});

it("needs a new card after you delete one you can't spare", async () => {
  await submitCards();
  tap("Edit my cards");
  tap(`Delete ${(await screen.findAllByRole("listitem"))[1]!.querySelector("span")!.firstChild!.textContent}`);
  await save("Delete");
  expect(await service.myCards("FROG")).toHaveLength(3);
  expect(((await service.findRoom("FROG")) as Room).players.me!.doneWriting).toBe(false);
  expect(screen.queryByText(/Everyone now writes/)).toBeNull();

  type("Card 4", "a replacement");
  tap("Create card");
  await save("Submit");
  expect(await screen.findByText("Marcel")).toBeTruthy();
});

it("lets you leave from the lobby, and join again as a new player", async () => {
  await submitCards();
  tap("Leave this game");
  tap("Cancel");
  tap("Leave this game");
  await save("Leave");
  expect(screen.getByRole("button", { name: "Create a new game" })).toBeTruthy();
  expect(location.hash).toBe("");
  expect((await service.findRoom("FROG"))!.players[service.playerId]).toBeUndefined();
  expect(await service.myCards("FROG")).toEqual([]);

  await openNameScreen();
  expect(screen.getByLabelText<HTMLInputElement>("Your name").value).toBe("");
});

it("stays in the lobby when leaving can't connect", async () => {
  await submitCards();
  vi.spyOn(service, "removePlayer").mockRejectedValueOnce(new Error("offline"));
  tap("Leave this game");
  await save("Leave");
  expect(screen.getByRole("alert").textContent).toBe(CONNECTION_ERROR);
  expect(screen.getByText("Marcel")).toBeTruthy();
});

it("starts without people who are still writing, once four are done", async () => {
  open({ p1: done("Gus"), p2: done("Ana"), p3: { name: "Hana" }, p4: { name: "Zoe" } });
  await submitCards();
  expect(screen.queryByRole("button", { name: /Start without/ })).toBeNull(); // three are done
  cleanup();

  open({ p1: done("Gus"), p2: done("Ana"), p3: done("Fay"), p4: { name: "Hana" }, p5: { name: "Zoe" } });
  await submitCards();
  tap("Start without them?");
  expect(screen.getByText(/Still writing: Hana, Zoe\./)).toBeTruthy();
  await act(() => service.removePlayer("FROG", "p5"));
  expect(screen.queryByRole("dialog")).toBeNull(); // the list changed, so ask again

  tap("Start without them?");
  await act(async () => tap("Start"));
  expect(screen.getByRole("img", { name: "Your team" })).toBeTruthy();
  expect(screen.queryByText("Hana")).toBeNull();
});

it("says so when the game was closed", async () => {
  open({ me: done("Ana") });
  let close = () => {};
  const { watchRoom } = service;
  service.watchRoom = (code, onChange, onClosed) => {
    close = onClosed!;
    return watchRoom(code, onChange);
  };
  history.replaceState(null, "", "/#FROG");
  refresh();
  await screen.findByText("Ana");
  act(() => close());
  expect(screen.getByText("This game is closed")).toBeTruthy();
  tap("Back to start");
  expect(screen.getByRole("button", { name: "Join game" })).toBeTruthy();
});

it("changes the advanced settings", async () => {
  await submitCards();
  tap(/^Settings:/);
  const skips = () => screen.getByLabelText<HTMLSelectElement>("Skips per turn");
  const isOn = (name: string) => screen.getByLabelText<HTMLInputElement>(name).checked;
  const change = (value: string) => act(async () => void fireEvent.change(skips(), { target: { value } }));
  expect(skips().closest("details")!.open).toBe(false);
  expect(skips().selectedOptions[0]!.text).toBe("No limit");

  await change("0");
  expect(skips().selectedOptions[0]!.text).toBe("No skips");
  await change("none");
  expect(skips().selectedOptions[0]!.text).toBe("No limit");
  for (const name of ["Tap alerts", "Cards after each round", "Duplicate check", "AI help"]) {
    expect(isOn(name)).toBe(true);
    await act(async () => fireEvent.click(screen.getByLabelText(name)));
    expect(isOn(name)).toBe(false);
  }
});

it("sets the longest card title when creating a game", async () => {
  tap("Create a new game");
  tap("Raise: Longest card title");
  await save("Create game");
  await screen.findByLabelText("Your name");
  type("Your name", "Marcel");
  tap("Continue");
  expect((await screen.findByLabelText<HTMLInputElement>("Card 1")).maxLength).toBe(70);
});
