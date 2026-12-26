// @vitest-environment jsdom
import { WORDS_PER_PLAYER } from "@misnomers/shared";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it } from "vitest";
import { App } from "./App";
import { createFakeRoomService } from "./fakeRoomService";
import { CONNECTION_ERROR, type RoomService } from "./roomService";

let service: RoomService;

beforeEach(() => {
  service = createFakeRoomService();
  render(<App service={service} />);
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

async function openWordsScreen() {
  await openNameScreen();
  type("Your name", "Marcel");
  tap("Continue");
  await screen.findByLabelText("Word 1");
}

function addWords(count: number) {
  for (let i = 1; i <= count; i++) {
    type(`Word ${i}`, `my word ${i}`);
    tap("Add word");
  }
}

const submitButton = () => screen.getByRole<HTMLButtonElement>("button", { name: "Submit" });

it("joins by code, writes words and shows who is done", async () => {
  await openWordsScreen();
  addWords(WORDS_PER_PLAYER);
  tap("Submit");
  expect(await screen.findByText("Marcel (you)")).toBeTruthy();
  expect(screen.getByText("Done (2)")).toBeTruthy();
  expect(screen.getByText("Still writing (1)")).toBeTruthy();
  expect(screen.getByText("Waiting for 1 person to finish.")).toBeTruthy();
});

it("needs every word before you can submit", async () => {
  await openWordsScreen();
  tap("Add word");
  expect((await screen.findByRole("alert")).textContent).toBe("Enter a word.");
  addWords(WORDS_PER_PLAYER - 1);
  expect(submitButton().disabled).toBe(true);
  expect(screen.getByText("Add 1 more word to submit.")).toBeTruthy();
});

it("edits a submitted word", async () => {
  await openWordsScreen();
  addWords(WORDS_PER_PLAYER);
  tap("Submit");
  await screen.findByText("Marcel (you)");
  tap("Edit my words");
  await screen.findByText("my word 2");
  tap("Edit my word 2");
  expect(submitButton().disabled).toBe(true);
  type("Word 2", "Hot yoga");
  type("Description (optional)", "Sweaty");
  tap("Save word");
  tap("Submit");
  await screen.findByText("Marcel (you)");
  expect((await service.myWords("FROG"))[1]).toEqual({ word: "Hot yoga", description: "Sweaty" });
});

it("keeps your words when submitting fails", async () => {
  await openWordsScreen();
  addWords(WORDS_PER_PLAYER);
  service.submitWords = () => Promise.reject(new Error("offline"));
  tap("Submit");
  expect((await screen.findByRole("alert")).textContent).toBe(CONNECTION_ERROR);
  expect(screen.getByText("my word 1")).toBeTruthy();
  expect(submitButton().disabled).toBe(false);
});

it("creates a room", async () => {
  tap("Create a new game");
  await screen.findByLabelText("Your name");
  type("Your name", "Marcel");
  tap("Continue");
  expect(await screen.findByLabelText("Word 1")).toBeTruthy();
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
  expect(await screen.findByLabelText("Word 1")).toBeTruthy();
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
  expect(await screen.findByLabelText("Word 1")).toBeTruthy();
});
