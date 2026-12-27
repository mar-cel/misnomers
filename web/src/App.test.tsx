// @vitest-environment jsdom
import type { GameRoom, Room } from "@misnomers/shared";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { newGame } from "../../shared/src/testGame";
import { App } from "./App";
import { createFakeGame } from "./fakeGameService";
import { createFakeRoomService } from "./fakeRoomService";
import type { GameService } from "./gameService";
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
  await screen.findByLabelText("Title");
}

/** Opens the form first, unless it's open already, as it is for the first card. */
function typeNewCard(title: string) {
  if (!screen.queryByLabelText("Title")) tap("Add a card");
  type("Title", title);
}

/** Each card is saved before the next one. */
async function addCards(count: number) {
  for (let i = 1; i <= count; i++) {
    typeNewCard(`my card ${i}`);
    await save("Create card");
  }
}

const countShown = (text: string) => screen.findByRole("img", { name: text });
const createButton = () => screen.getByRole<HTMLButtonElement>("button", { name: "Create card" });

/** Everyone in the lobby, from top to bottom. */
const playerRows = () =>
  screen.getAllByRole("listitem").map((row) => `${row.querySelector("[role=img]")!.getAttribute("aria-label")}: ${row.textContent}`);

it("joins by code, writes cards and shows who is done", async () => {
  await openCardsScreen();
  await addCards(CARDS_PER_PLAYER);
  expect(screen.queryByRole("button", { name: "Create card" })).toBeNull();
  tap("Back");
  expect(playerRows()).toEqual(["Done: Marcel", "Still writing: Hana", "Done: Gus"]);
  expect(screen.getByText("Waiting for Hana.")).toBeTruthy();
});

it("saves every card right away, and lets you go back before you have enough", async () => {
  await openCardsScreen();
  await save("Create card");
  expect(screen.getByRole("alert").textContent).toBe("Write something on this card.");
  await addCards(2);
  expect(await service.myCards("FROG")).toHaveLength(2);
  typeNewCard("half a card");
  tap("Back");
  expect(playerRows()[0]).toBe("Still writing: Marcel");
  expect(screen.queryByText(/^Waiting for/)).toBeNull();
  tap("Write my cards");
  expect(await countShown("2 of 4")).toBeTruthy();
  expect(screen.getByLabelText<HTMLInputElement>("Title").value).toBe("half a card");
});

it("opens the form with the plus, and closes it after a card, on Cancel, and once you have enough", async () => {
  await openCardsScreen();
  const isOpen = () => screen.queryByLabelText("Description") !== null;
  const canAdd = () => screen.queryByRole("button", { name: "Add a card" }) !== null;
  expect([isOpen(), canAdd()]).toEqual([true, false]);
  expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull(); // nothing to go back to
  await addCards(1);
  expect([isOpen(), canAdd()]).toEqual([false, true]);
  tap("Add a card");
  expect(document.activeElement).toBe(screen.getByLabelText("Title"));
  type("Title", "never mind");
  tap("Cancel");
  expect([isOpen(), canAdd()]).toEqual([false, true]);
  tap("Add a card");
  expect(screen.getByLabelText<HTMLTextAreaElement>("Title").value).toBe("");

  tap("Edit my card 1"); // in place of that card
  expect(screen.getAllByRole("listitem")[0]!.contains(screen.getByLabelText("Title"))).toBe(true);
  expect(canAdd()).toBe(false);
  tap("Cancel");
  expect(screen.getByText("my card 1")).toBeTruthy();
  for (const number of [2, 3, 4]) {
    typeNewCard(`card ${number}`);
    await save("Create card");
  }
  expect([isOpen(), canAdd()]).toEqual([false, false]);
});

it("edits a saved card", async () => {
  await writeCards();
  tap("Edit my cards");
  await screen.findByText("my card 2");
  tap("Edit my card 2");
  type("Title", "Hot yoga");
  type("Description", "Sweaty");
  await save("Save card");
  expect((await service.myCards("FROG"))[1]).toEqual({ title: "Hot yoga", description: "Sweaty" });
});

it("keeps what you typed when saving fails, so you can try again", async () => {
  await openCardsScreen();
  const { saveCard } = service;
  service.saveCard = () => Promise.reject(new Error("offline"));
  type("Title", "Hot yoga");
  await save("Create card");
  expect(screen.getByRole("alert").textContent).toBe(CONNECTION_ERROR);
  expect(screen.queryAllByRole("listitem")).toEqual([]);
  expect(screen.getByLabelText<HTMLTextAreaElement>("Title").value).toBe("Hot yoga");
  service.saveCard = saveCard;
  await save("Create card");
  expect(screen.getByText("Hot yoga")).toBeTruthy();
});

it("creates a room", async () => {
  tap("Create a new game");
  tap("Lower: People");
  expect(screen.getByText("5 cards each, 60-second turns.")).toBeTruthy();
  tap("Create game");
  await screen.findByLabelText("Your name");
  type("Your name", "Marcel");
  tap("Continue");
  expect(await screen.findByLabelText("Title")).toBeTruthy();
  expect(await countShown("0 of 5")).toBeTruthy();
  tap("Back");
  expect(screen.getByText("MOON")).toBeTruthy();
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
  expect(await screen.findByLabelText("Title")).toBeTruthy();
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
  expect(await screen.findByLabelText("Title")).toBeTruthy();
});

/** Writes enough cards, then goes to the lobby. */
async function writeCards() {
  await openCardsScreen();
  await addCards(CARDS_PER_PLAYER);
  tap("Back");
  await screen.findByText("Marcel");
}

it("starts the game for everyone after you confirm", async () => {
  open({ p1: done("Gus"), p2: done("Hana"), p3: done("Ana") });
  await writeCards();
  tap("Start game");
  expect(screen.getByText("Start with 4 players?")).toBeTruthy();
  expect(screen.queryByRole("img", { name: "Your team" })).toBeNull();
  tap("Start");
  expect(await screen.findByRole("img", { name: "Your team" })).toBeTruthy();
});

it("needs 4 players to start", async () => {
  open({ p1: done("Gus"), p2: done("Hana") });
  await writeCards();
  expect(screen.getByText("Waiting for 1 more person.")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Start game" })).toBeNull();
});

it("moves you into the game if it starts while you're editing your cards", async () => {
  open({ p1: done("Gus"), p2: done("Hana"), p3: done("Ana") });
  await writeCards();
  tap("Edit my cards");
  await screen.findByText("my card 2");
  await act(() => service.startGame("FROG"));
  expect(screen.getByRole("img", { name: "Your team" })).toBeTruthy();
});

it("comes back to the same place after a refresh", async () => {
  open({ p1: done("Gus"), p2: done("Hana"), p3: done("Ana") });
  await writeCards();
  refresh();
  expect(await screen.findByText("Marcel")).toBeTruthy();
  await act(() => service.startGame("FROG"));
  refresh();
  expect(await screen.findByRole("img", { name: "Your team" })).toBeTruthy();
});

it("skips the name screen when you type the code of a game you're in", async () => {
  await writeCards();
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
  screen.getAllByRole("listitem").map((item) => item.querySelector("strong")!.textContent);

/** Picks from a list, and waits for the change to be saved. */
const pick = (label: string, value: string) =>
  act(async () => void fireEvent.change(screen.getByLabelText(label), { target: { value } }));

/** Like tap, but waits for the change to be saved. */
const save = (button: string) => act(async () => tap(button));

it("changes the turn length and rounds for everyone", async () => {
  await writeCards();
  expect(screen.getByRole("button", { name: "Settings: 4 cards each, 60-second turns, 3 rounds" })).toBeTruthy();
  tap(/^Settings:/);
  await pick("Turn length", "65");
  await save("Move up round 3, Charades");
  await save("Remove round 1, Say anything");
  expect(roundNames()).toEqual(["Charades", "One word"]);
  tap("Add a round");
  await act(async () => void fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /^Charades/ })));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(roundNames()).toEqual(["Charades", "One word", "Charades"]);
  expect(screen.getByText("Charades, One word, Charades")).toBeTruthy(); // while it's closed
  await act(() => service.changeSettings("FROG", { cardsPerPlayer: 3 })); // someone else's change
  tap("Back");
  expect(screen.getByRole("button", { name: "Settings: 3 cards each, 65-second turns, 3 rounds" })).toBeTruthy();
});

it("adds a custom round, and edits it", async () => {
  await writeCards();
  tap(/^Settings:/);
  tap("Add a round");
  tap(/^Custom/);
  await save("Add round");
  expect(screen.getAllByRole("alert").map((alert) => alert.textContent)).toEqual(["Type a name first.", "Type a rule first."]);
  type("Name", "Humming ");
  type("Clue rule", "Hum a tune. No words.");
  await save("Add round");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(roundNames().at(-1)).toBe("Humming");
  expect(screen.getAllByRole("button", { name: /^Edit round/ })).toHaveLength(1); // only custom ones

  tap("Edit round 4, Humming");
  expect(screen.getByLabelText<HTMLTextAreaElement>("Clue rule").value).toBe("Hum a tune. No words.");
  type("Name", "Whistling");
  await act(() => service.changeSettings("FROG", { rounds: ["charades", { name: "Humming", rule: "Hum a tune. No words." }, "one_word"] }));
  await save("Save"); // someone else moved it
  expect(roundNames()).toEqual(["Charades", "Whistling", "One word"]);
});

it("asks before raising the card count, then has you add the missing card", async () => {
  await writeCards();
  tap(/^Settings:/);
  await pick("Cards per person", "5");
  expect(screen.getByText("Change to 5 cards each?")).toBeTruthy();
  await save("Use 5");
  expect(screen.queryByRole("dialog")).toBeNull();
  tap("Back");
  tap("Write my cards");
  expect(await countShown("4 of 5")).toBeTruthy();
  typeNewCard("one more");
  await save("Create card");
  expect(await service.myCards("FROG")).toHaveLength(5);
});

it("keeps your cards and marks you done when the card count goes down", async () => {
  await openCardsScreen();
  await addCards(3);
  await act(() => service.changeSettings("FROG", { cardsPerPlayer: 2 }));
  expect(screen.getByText(/^Everyone now writes/, { selector: "[role=status]" }).textContent).toContain("Everyone now writes 2 cards");
  expect(screen.getByText("my card 3")).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Extra cards (1)" })).toBeTruthy();
  tap("Back");
  expect(playerRows()).toContain("Done: Marcel");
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
  await writeCards();
  expect(screen.getByText(/^Only 4 people instead of 10\./)).toBeTruthy();
  tap("Use 10 cards");
  expect(screen.getByText("All 4 people will need to write 6 more cards before the game can start.")).toBeTruthy();
  await act(async () => void fireEvent.click(screen.getAllByRole("button", { name: "Use 10" }).at(-1)!));
  expect(playerRows()[0]).toBe("Still writing: Marcel");
  tap("Write my cards");
  expect(await countShown("4 of 10")).toBeTruthy();
});

it("stops suggesting when you keep the current count", async () => {
  open({ p1: done("Gus"), p2: done("Hana"), p3: done("Ana") });
  await writeCards();
  tap("Keep 4 cards");
  expect(screen.queryByText(/^Only 4 people instead of 10\./)).toBeNull();
  expect(screen.getByRole("button", { name: "Start game" })).toBeTruthy();
});

it("copies a link to the room, or shows it where copying isn't allowed", async () => {
  await writeCards();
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
  await writeCards();
  tap("QR code");
  expect(screen.getByText("Scan to join FROG")).toBeTruthy();
  expect(screen.getByTitle(`QR code for ${location.origin}/#FROG`)).toBeTruthy();
  tap("Close");
  expect(screen.queryByText("Scan to join FROG")).toBeNull();
});

it("copies the link from the QR code pop-up", async () => {
  await writeCards();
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
  await writeCards();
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
  await writeCards();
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
  expect(await screen.findByLabelText("Title")).toBeTruthy();
  expect(await countShown("0 of 4")).toBeTruthy();
  await addCards(4);
  tap("Back");
  expect(screen.getByText("Waiting for 3 people.")).toBeTruthy();
});

it("removes someone from the lobby after you confirm", async () => {
  await writeCards();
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
  await writeCards();
  await act(() => service.removePlayer("FROG", service.playerId));
  expect(screen.getByText("You're not in this game anymore")).toBeTruthy();
  tap("Join again");
  expect(await screen.findByLabelText("Your name")).toBeTruthy();
});

it("keeps a half-written card after a refresh, but not for the next game", async () => {
  open({ p1: done("Gus"), p2: done("Hana"), p3: done("Ana") });
  await openCardsScreen();
  await addCards(4);
  tap("Edit my card 2");
  type("Title", "half a card");
  refresh();
  await screen.findByText("Marcel");
  tap("Edit my cards");
  expect((await screen.findByLabelText<HTMLInputElement>("Title")).value).toBe("half a card");
  await act(() => service.startGame("FROG"));
  expect(localStorage).toHaveLength(0);
});

const TAKEN = "Someone already wrote this one.";

it("turns the button off while someone else has this card, until you change it", async () => {
  await openCardsScreen();
  const { saveCard } = service;
  service.saveCard = async () => ({ ok: false, error: "duplicate" });
  type("Title", "Hot yoga");
  expect(createButton().disabled).toBe(false);
  await save("Create card");
  expect(screen.getByText(TAKEN)).toBeTruthy();
  expect(createButton().disabled).toBe(true);
  expect(await service.myCards("FROG")).toEqual([]);

  type("Title", "Cold yoga");
  expect(screen.queryByText(TAKEN)).toBeNull();
  expect(createButton().disabled).toBe(false);
  await save("Create card");
  expect(createButton().disabled).toBe(true);
  await act(() => service.changeSettings("FROG", { duplicateCheck: false }));
  expect(screen.queryByText(TAKEN)).toBeNull();
  service.saveCard = saveCard;
  await save("Create card");
  expect(await service.myCards("FROG")).toEqual([{ title: "Cold yoga" }]);
});

it("fills in a missing description, but never one you wrote or cleared", async () => {
  service.hasAi = true;
  service.suggestDescription = async (_code, title) => `About ${title}`;
  await openCardsScreen();
  expect(screen.getByPlaceholderText("Help others who don't know what this is, otherwise AI will try")).toBeTruthy();
  type("Title", "Van");
  type("Description", "Mine");
  await save("Create card");
  typeNewCard("Moon");
  await save("Create card");
  expect(await screen.findByText("About Moon")).toBeTruthy();
  expect(screen.getByText("Mine")).toBeTruthy();

  tap("Edit Moon");
  type("Title", "Mars");
  await save("Save card");
  expect(await screen.findByText("About Mars")).toBeTruthy(); // the old one no longer fits
  tap("Edit Mars");
  type("Description", "");
  await save("Save card");
  expect(screen.queryByText("About Mars")).toBeNull();
});

it("lets AI fill in an empty card, up to 3 times", async () => {
  const sparkles = () => screen.queryByRole<HTMLButtonElement>("button", { name: "Write a card with AI" });
  const write = () => act(async () => tap("Write a card with AI"));
  let left = 3;
  service.hasAi = true;
  service.suggestDescription = async (_code, title) => `About ${title}`;
  service.writeCard = async () => ({ card: { title: "Shark tank", description: "Investors who bite" }, left: --left });
  await openCardsScreen();
  type("Description", "Mine");
  expect(sparkles()).toBeNull(); // so it can't replace what you typed
  type("Description", "");
  await write();
  expect(screen.getByText("2 AI cards left for you this game")).toBeTruthy();
  expect(screen.getByLabelText<HTMLTextAreaElement>("Title").value).toBe("Shark tank");
  expect(sparkles()).toBeNull();
  expect(await service.myCards("FROG")).toEqual([]); // until you save it
  type("Title", "Fish tank");
  await save("Create card");
  expect(await screen.findByText("About Fish tank")).toBeTruthy(); // the old one no longer fits

  tap("Edit Fish tank");
  expect(sparkles()).toBeNull();
  tap("Cancel");
  tap("Add a card");
  await write();
  expect(screen.getByText("1 AI card left for you this game")).toBeTruthy();
  await save("Create card");
  expect(await screen.findByText("Investors who bite")).toBeTruthy();
  tap("Add a card");
  await write();
  expect(screen.getByText("No AI cards left for you this game")).toBeTruthy();
  tap("Cancel");
  tap("Add a card");
  expect(sparkles()!.disabled).toBe(true);
});

it("says so when AI can't write a card, and remembers how many you used", async () => {
  open({ me: { name: "Marcel", aiCards: 2 }, p1: done("Gus") });
  service.hasAi = true;
  service.writeCard = async () => null;
  type("Game code", "frog");
  tap("Join game");
  await screen.findByLabelText("Title");
  await act(async () => tap("Write a card with AI"));
  expect(screen.getByRole("alert").textContent).toMatch(/^AI couldn't write a card/);

  await act(async () => void (await service.changeSettings("FROG", { aiHelp: false })));
  expect(screen.queryByRole("button", { name: "Write a card with AI" })).toBeNull();
  await act(async () => void (await service.changeSettings("FROG", { aiHelp: true })));
  service.writeCard = async () => ({ card: { title: "Van" }, left: 0 });
  await act(async () => tap("Write a card with AI"));
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.getByText("No AI cards left for you this game")).toBeTruthy();
});

it("shows AI help as off and locked while AI is off for the whole app", async () => {
  service.hasAi = false;
  await writeCards();
  tap(/^Settings:/);
  const toggle = screen.getByLabelText<HTMLInputElement>("AI help");
  expect(toggle.checked).toBe(false);
  expect(toggle.disabled).toBe(true);
  expect(screen.getByText("AI is currently off for all games.").className).toBe("error");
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
  expect(screen.queryByRole("button", { name: /\bAI\b/ })).toBeNull();
  await addCards(1);
  expect(service.suggestDescription).not.toHaveBeenCalled();
});

it("doesn't wait for descriptions, and keeps the card when AI fails", async () => {
  let finish = (_text: string) => {};
  service.hasAi = true;
  service.suggestDescription = (_code, title) =>
    title === "my card 1" ? new Promise((resolve) => (finish = resolve)) : Promise.reject(new Error("offline"));
  await openCardsScreen();
  await addCards(2);
  expect(screen.getAllByText("Writing a description…")).toHaveLength(1);
  await act(async () => finish("Late"));
  expect(screen.getByText("Late")).toBeTruthy();
  expect(screen.getByText("my card 2")).toBeTruthy();
});

it("counts past half of the limit, and turns red at the limit", async () => {
  await openNameScreen();
  const name = screen.getByLabelText<HTMLInputElement>("Your name");
  const box = () => {
    const { counted, full } = name.parentElement!.dataset;
    return { counted, full };
  };
  expect(name.maxLength).toBe(20);
  type("Your name", "a".repeat(10));
  expect(screen.queryByText("10/20")).toBeNull();
  type("Your name", "a".repeat(11));
  expect(screen.getByText("11/20")).toBeTruthy();
  expect(box()).toEqual({ counted: "true", full: "false" });
  type("Your name", "a".repeat(20));
  expect(screen.getByText("20/20")).toBeTruthy();
  expect(box()).toEqual({ counted: "true", full: "true" });
  expect(name.getAttribute("aria-invalid")).toBe("false"); // 20 is still fine

  tap("Continue");
  const description = await screen.findByLabelText<HTMLTextAreaElement>("Description");
  expect([description.tagName, description.maxLength]).toEqual(["TEXTAREA", 200]);
  type("Description", "a".repeat(101));
  expect(screen.getByText("101/200")).toBeTruthy();
});

it("submits a card title with Enter, but starts a new line in a description", async () => {
  await openCardsScreen();
  type("Title", "Hot\nyoga"); // pasted
  type("Description", "Sweaty\nand slow");
  const enter = (label: string) => act(async () => fireEvent.keyDown(screen.getByLabelText(label), { key: "Enter" }));
  expect(await enter("Description")).toBe(true); // not stopped
  expect(await service.myCards("FROG")).toEqual([]);
  await enter("Title");
  expect(await service.myCards("FROG")).toEqual([{ title: "Hot yoga", description: "Sweaty\nand slow" }]);
});

it("doesn't let you add the same card twice", async () => {
  await openCardsScreen();
  await addCards(1);
  typeNewCard("My Card 1 ");
  await save("Create card");
  expect(screen.getByText("You already wrote this one.")).toBeTruthy();
  expect(await countShown("1 of 4")).toBeTruthy();
});

const titles = () => screen.getAllByRole("listitem").map((item) => item.querySelector("strong")!.textContent);

it("keeps extra cards after the count goes down, and moves one up when you delete a card", async () => {
  await writeCards();
  await act(async () => service.changeSettings("FROG", { cardsPerPlayer: 3 }));
  for (let visit = 1; visit <= 2; visit++) {
    tap("Edit my cards");
    expect(await screen.findByRole("heading", { name: "Extra cards (1)" })).toBeTruthy();
    expect(titles()).toHaveLength(4);
    tap("Back");
  }

  tap("Edit my cards");
  tap(`Delete ${(await screen.findAllByRole("listitem"))[0]!.querySelector("strong")!.textContent}`);
  expect(screen.getByText("You still have enough cards.")).toBeTruthy();
  await save("Delete");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(titles()).toHaveLength(3);
  expect(await service.myCards("FROG")).toHaveLength(3);
  expect(((await service.findRoom("FROG")) as Room).players.me!.doneWriting).toBe(true);
});

it("needs a new card after you delete one you can't spare", async () => {
  await writeCards();
  tap("Edit my cards");
  tap(`Delete ${(await screen.findAllByRole("listitem"))[1]!.querySelector("strong")!.textContent}`);
  await save("Delete");
  expect(await service.myCards("FROG")).toHaveLength(3);
  expect(((await service.findRoom("FROG")) as Room).players.me!.doneWriting).toBe(false);
  expect(screen.queryByText(/Everyone now writes/)).toBeNull();

  typeNewCard("a replacement");
  await save("Create card");
  tap("Back");
  expect(playerRows()).toContain("Done: Marcel");
});

it("lets you leave from the lobby, and join again as a new player", async () => {
  await writeCards();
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
  await writeCards();
  vi.spyOn(service, "removePlayer").mockRejectedValueOnce(new Error("offline"));
  tap("Leave this game");
  await save("Leave");
  expect(screen.getByRole("alert").textContent).toBe(CONNECTION_ERROR);
  expect(screen.getByText("Marcel")).toBeTruthy();
});

it("starts without people who are still writing, once four are done", async () => {
  open({ p1: done("Gus"), p2: done("Ana"), p3: { name: "Hana" }, p4: { name: "Zoe" } });
  await writeCards();
  expect(screen.queryByRole("button", { name: /Start without/ })).toBeNull(); // three are done
  cleanup();

  open({ p1: done("Gus"), p2: done("Ana"), p3: done("Fay"), p4: { name: "Hana" }, p5: { name: "Zoe" } });
  await writeCards();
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
  await writeCards();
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
  await pick("Time to vote", "30");
  for (const name of ["Vetoes", "Tap alerts", "Cards after each round", "Duplicate check", "AI help"]) {
    expect(isOn(name)).toBe(true);
    await act(async () => fireEvent.click(screen.getByLabelText(name)));
    expect(isOn(name)).toBe(false);
  }
  expect(screen.queryByLabelText("Time to vote")).toBeNull(); // nothing to vote on
  expect(await service.findRoom("FROG")).toMatchObject({ settings: { vetoes: false, vetoSeconds: 30, skipsPerTurn: null } });
});

it("lights up only the setting that changed", async () => {
  await writeCards();
  tap(/^Settings:/);
  await act(() => service.changeSettings("FROG", { turnSeconds: 45 }));
  const lit = [...document.querySelectorAll(".changed")].map((row) => row.querySelector("label, summary")!.textContent);
  expect(lit).toEqual(["Turn length"]);
});

it("sets the longest card title when creating a game", async () => {
  tap("Create a new game");
  tap("Raise: Longest card title");
  await save("Create game");
  await screen.findByLabelText("Your name");
  type("Your name", "Marcel");
  tap("Continue");
  expect((await screen.findByLabelText<HTMLInputElement>("Title")).maxLength).toBe(70);
});

// Joining a game that has started. Teams: A is p1, p2 and B is p3, p4. p3 is up first.

let phoneOf: (id: string) => GameService;

function openStarted(changes?: Parameters<typeof newGame>[1]) {
  cleanup();
  const fake = createFakeRoomService(undefined, newGame(3, changes));
  service = fake;
  phoneOf = (id) => fake.phone("FROG", id);
  render(<App service={service} />);
}

async function askToJoin() {
  await openNameScreen();
  await screen.findByText("The game is currently in progress."); // Once the room has loaded.
  type("Your name", "Ana");
  tap("Request to join");
  await screen.findByText("Waiting for someone to let you in");
}

/** Another phone's answer to this phone's request. */
const answerAs = (id: string, accept: boolean) => act(() => phoneOf(id).answerRequest(service.playerId, accept));

it("asks to join a game in progress, and joins once someone accepts", async () => {
  openStarted();
  await askToJoin();
  refresh();
  await screen.findByText("Waiting for someone to let you in");
  await answerAs("p1", true);
  expect(await screen.findByText("Waiting for Player 3.")).toBeTruthy();
  expect(screen.getByText(/, You \(Ana\)$/)).toBeTruthy(); // last on a random team
});

it("goes back to the start after canceling the request", async () => {
  openStarted();
  await askToJoin();
  tap("Cancel");
  await screen.findByLabelText("Game code");
  expect((await service.findRoom("FROG"))!).toMatchObject({ requests: null });
});

it("keeps someone out after everyone declined, until the others play again", async () => {
  openStarted();
  await askToJoin();
  for (const id of ["p1", "p2", "p3", "p4"]) await answerAs(id, false);
  expect(screen.getByText("Nobody let you in")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
  tap("Back to start");
  type("Game code", "frog");
  tap("Join game");
  expect(await screen.findByText("Nobody let you in")).toBeTruthy();
});

it("offers to wait for the next game once this one is over", async () => {
  openStarted({ screen: "results" });
  await openNameScreen();
  type("Your name", "Ana");
  fireEvent.click(await screen.findByRole("button", { name: "Wait to join" }));
  expect(await screen.findByText("This game is over")).toBeTruthy();
});
