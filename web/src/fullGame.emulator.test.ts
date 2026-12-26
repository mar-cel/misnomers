import { type Card, type GameRoom, type PlayerId, totalScores } from "@misnomers/shared";
import { getApp } from "firebase/app";
import { get, getDatabase, ref } from "firebase/database";
import { beforeAll, beforeEach, expect, it, vi } from "vitest";
import { connectToEmulators } from "./firebaseRoomService";
import type { GameService } from "./gameService";
import type { RoomService } from "./roomService";

const CARDS_PER_PLAYER = 4; // for the default group size

const NAMES = ["Ana", "Ben", "Cleo", "Dev"];

let phones: RoomService[];
let code: string;

beforeAll(async () => {
  phones = await Promise.all(NAMES.map((name) => connectToEmulators("127.0.0.1", name)));
});

/** Everyone joins and submits, so the lobby is ready to start. */
beforeEach(async () => {
  code = await phones[0]!.createRoom(10);
  await Promise.all(
    phones.map(async (phone, i) => {
      await phone.joinRoom(code, NAMES[i]!);
      const cards = Array.from({ length: CARDS_PER_PLAYER }, (_, n) => ({ title: `${NAMES[i]} ${n + 1}` }));
      await phone.submitCards(code, cards);
    }),
  );
});

const readRoom = async () => (await phones[0]!.findRoom(code)) as GameRoom;
const gameOf = (id: PlayerId): GameService =>
  phones.find((phone) => phone.playerId === id)!.openGame(code);

/** Reads straight from the database, as a player who skips our app could. */
const readAs = (id: PlayerId, path: string) => {
  const name = NAMES[phones.findIndex((phone) => phone.playerId === id)]!;
  return get(ref(getDatabase(getApp(name)), `games/${code}/${path}`));
};

it("plays a whole game, with every card guessed once in every round", async () => {
  await phones[1]!.startGame(code);
  const cardCount = NAMES.length * CARDS_PER_PLAYER;
  const guessed: string[] = [];

  let room = await readRoom();
  while (room.screen !== "results") {
    const giver = gameOf(room.turn.clueGiver);
    await giver.startTurn();
    let card: Card | null = null;
    let last: string | undefined;
    const stop = giver.watchCurrentCard((next) => (card = next));
    for (room = await readRoom(); room.screen === "turn"; room = await readRoom()) {
      await vi.waitFor(() => expect(card?.title ?? last).not.toBe(last));
      last = card!.title;
      guessed.push(last);
      await giver.gotIt(room.turn.step);
    }
    stop();
  }

  // Each player can still read back their own cards.
  expect((await phones[0]!.myCards(code)).map((card) => card.title)).toEqual(["Ana 1", "Ana 2", "Ana 3", "Ana 4"]);

  const { A, B } = totalScores(room);
  expect(A + B).toBe(3 * cardCount);
  for (let round = 0; round < 3; round++) {
    expect(new Set(guessed.slice(round * cardCount, (round + 1) * cardCount)).size).toBe(cardCount);
  }
});

it("starts once when everyone taps Start together", async () => {
  await Promise.all(phones.map((phone) => phone.startGame(code)));
  const room = await readRoom();
  expect(room.screen).toBe("teams");
  expect(room.turn.cardsLeft).toBe(NAMES.length * CARDS_PER_PLAYER);
});

it("shows the card to the clue giver only, and the deck to nobody", async () => {
  await phones[0]!.startGame(code);
  const { turn } = await readRoom();
  await gameOf(turn.clueGiver).startTurn();

  expect((await readAs(turn.clueGiver, "currentCard")).val().title).toBeTruthy();
  await expect(readAs(turn.clueGiver, "deck")).rejects.toThrow(/permission/i);
  for (const phone of phones) {
    if (phone.playerId === turn.clueGiver) continue;
    await expect(readAs(phone.playerId, "currentCard")).rejects.toThrow(/permission/i);
  }
});

it("counts a Got it once when it's sent twice, and never from someone else", async () => {
  await phones[0]!.startGame(code);
  const { turn } = await readRoom();
  const giver = gameOf(turn.clueGiver);
  await giver.startTurn();
  const someoneElse = phones.find((phone) => phone.playerId !== turn.clueGiver)!.openGame(code);
  await Promise.all([giver.gotIt(turn.step), giver.gotIt(turn.step), someoneElse.gotIt(turn.step)]);
  expect((await readRoom()).turn.points).toBe(1);
});

it("doesn't end a turn early, and skips a missing player once", async () => {
  await phones[0]!.startGame(code);
  const { turn } = await readRoom();
  await Promise.all(phones.map((phone) => phone.openGame(code).skipPlayer(turn.clueGiver)));
  const next = (await readRoom()).turn.clueGiver;
  expect(next).not.toBe(turn.clueGiver);

  await gameOf(next).startTurn();
  await gameOf(turn.clueGiver).endTurn();
  expect((await readRoom()).screen).toBe("turn");
});

it("rejects cards and new players once the game has started", async () => {
  await phones[0]!.startGame(code);
  const late = await connectToEmulators("127.0.0.1", `late-${code}`);
  expect(await late.joinRoom(code, "Late")).toEqual({ ok: false, error: "game_started" });
  const cards = Array.from({ length: CARDS_PER_PLAYER }, () => ({ title: "late" }));
  expect(await phones[0]!.submitCards(code, cards)).toEqual({ ok: false, error: "game_started" });
});
