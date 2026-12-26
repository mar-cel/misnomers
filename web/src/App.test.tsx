// @vitest-environment jsdom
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

it("joins a room by code and shows everyone in it", async () => {
  await openNameScreen();
  type("Your name", "Marcel");
  tap("Continue");
  expect(await screen.findByText("Marcel (you)")).toBeTruthy();
  expect(screen.getByText("Gus")).toBeTruthy();
  expect(screen.getByText("Hana")).toBeTruthy();
});

it("creates a room with only you in it", async () => {
  tap("Create a new game");
  await screen.findByLabelText("Your name");
  type("Your name", "Marcel");
  tap("Continue");
  expect(await screen.findByText("In the room (1)")).toBeTruthy();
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
  expect(await screen.findByText("Gustav (you)")).toBeTruthy();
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
  expect(await screen.findByText("Marcel (you)")).toBeTruthy();
});
