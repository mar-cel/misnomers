// @vitest-environment jsdom
import { CARDS_PER_PLAYER, type Room } from "@misnomers/shared";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it } from "vitest";
import { App } from "./App";
import { createFakeRoomService } from "./fakeRoomService";
import { CONNECTION_ERROR, type RoomService } from "./roomService";

let service: RoomService;

function open(players?: Room["players"]) {
  cleanup();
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

function tap(button: string) {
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
    tap("Add card");
  }
}

const submitButton = () => screen.getByRole<HTMLButtonElement>("button", { name: "Submit" });

it("joins by code, writes cards and shows who is done", async () => {
  await openCardsScreen();
  addCards(CARDS_PER_PLAYER);
  tap("Submit");
  expect(await screen.findByText("Marcel (you)")).toBeTruthy();
  expect(screen.getByText("Done (2)")).toBeTruthy();
  expect(screen.getByText("Still writing (1)")).toBeTruthy();
  expect(screen.getByText("Waiting for 1 person to finish.")).toBeTruthy();
});

it("needs every card before you can submit", async () => {
  await openCardsScreen();
  tap("Add card");
  expect((await screen.findByRole("alert")).textContent).toBe("Write something on this card.");
  addCards(CARDS_PER_PLAYER - 1);
  expect(submitButton().disabled).toBe(true);
  expect(screen.getByText("Add 1 more card to submit.")).toBeTruthy();
});

it("edits a submitted card", async () => {
  await openCardsScreen();
  addCards(CARDS_PER_PLAYER);
  tap("Submit");
  await screen.findByText("Marcel (you)");
  tap("Edit my cards");
  await screen.findByText("my card 2");
  tap("Edit my card 2");
  expect(submitButton().disabled).toBe(true);
  type("Card 2", "Hot yoga");
  type("Description (optional)", "Sweaty");
  tap("Save card");
  tap("Submit");
  await screen.findByText("Marcel (you)");
  expect((await service.myCards("FROG"))[1]).toEqual({ title: "Hot yoga", description: "Sweaty" });
});

it("keeps your cards when submitting fails", async () => {
  await openCardsScreen();
  addCards(CARDS_PER_PLAYER);
  service.submitCards = () => Promise.reject(new Error("offline"));
  tap("Submit");
  expect((await screen.findByRole("alert")).textContent).toBe(CONNECTION_ERROR);
  expect(screen.getByText("my card 1")).toBeTruthy();
  expect(submitButton().disabled).toBe(false);
});

it("creates a room", async () => {
  tap("Create a new game");
  await screen.findByLabelText("Your name");
  type("Your name", "Marcel");
  tap("Continue");
  expect(await screen.findByLabelText("Card 1")).toBeTruthy();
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
  await screen.findByText("Marcel (you)");
}

it("starts the game for everyone after you confirm", async () => {
  open({ p1: done("Gus"), p2: done("Hana"), p3: done("Ana") });
  await submitCards();
  tap("Start game");
  expect(screen.getByText("Start with 4 players?")).toBeTruthy();
  expect(screen.queryByText(/You're on Team/)).toBeNull();
  tap("Start");
  expect(await screen.findByText(/You're on Team/)).toBeTruthy();
});

it("needs 4 players to start", async () => {
  open({ p1: done("Gus"), p2: done("Hana") });
  await submitCards();
  expect(screen.getByText("Everyone here is done. You need 1 more person to start.")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Start game" })).toBeNull();
});

it("moves you into the game if it starts while you're editing your cards", async () => {
  open({ p1: done("Gus"), p2: done("Hana"), p3: done("Ana") });
  await submitCards();
  tap("Edit my cards");
  await screen.findByText("my card 2");
  await act(() => service.startGame("FROG"));
  expect(screen.getByText(/You're on Team/)).toBeTruthy();
});

it("comes back to the same place after a refresh", async () => {
  open({ p1: done("Gus"), p2: done("Hana"), p3: done("Ana") });
  await submitCards();
  refresh();
  expect(await screen.findByText("Marcel (you)")).toBeTruthy();
  await act(() => service.startGame("FROG"));
  refresh();
  expect(await screen.findByText(/You're on Team/)).toBeTruthy();
});

it("skips the name screen when you type the code of a game you're in", async () => {
  await submitCards();
  history.replaceState(null, "", "/");
  refresh();
  type("Game code", "frog");
  tap("Join game");
  expect(await screen.findByText("Marcel (you)")).toBeTruthy();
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
