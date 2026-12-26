import { type Card, createRoom, type Lobby } from "@misnomers/shared";
import { initializeApp } from "firebase-admin/app";
import { getDatabase } from "firebase-admin/database";
import { beforeAll, beforeEach, expect, it, vi } from "vitest";
import { CLOSE_AFTER_MS, closeOldRooms } from "./oldRooms";

const NOW = Date.now();
const OLD = NOW - CLOSE_AFTER_MS - 1;
const cards: Card[] = [{ title: "Hot yoga", description: "Yoga in a hot room" }];

const read = async (path: string) => (await getDatabase().ref(path).get()).val();

/** Codes our function never makes, so other tests' rooms aren't touched. */
async function saveRoom(code: string, lastActive?: number) {
  const room = { ...createRoom(code), players: { ana: { name: "Ana", doneWriting: true } } };
  const lobby: Lobby = { room, myCards: { ana: cards }, ...(lastActive && { lastActive }) };
  await getDatabase().ref(`games/${code}`).set(lobby);
  return read(`games/${code}`);
}

beforeAll(() => {
  // Never the live database.
  if (!process.env.FIREBASE_DATABASE_EMULATOR_HOST) throw new Error("Run this with npm run test:emulators.");
  initializeApp({ projectId: "demo-misnomers", databaseURL: process.env.DATABASE_URL });
});
beforeEach(() => getDatabase().ref("oldGames").remove());

it("moves a room after 12 hours, with everything in it", async () => {
  const saved = await saveRoom("QQQA", OLD);
  await closeOldRooms(NOW);
  expect(await read("games/QQQA")).toBeNull();
  expect(await read(`oldGames/QQQA-${OLD}`)).toEqual(saved);
});

it("leaves newer rooms alone", async () => {
  const saved = await saveRoom("QQQB", OLD + 2);
  await closeOldRooms(NOW);
  expect(await read("games/QQQB")).toEqual(saved);
  expect(await read("oldGames")).toBeNull();
});

it("gives rooms without a time 12 hours from now", async () => {
  await saveRoom("QQQC");
  await closeOldRooms(NOW);
  expect(await read("games/QQQC/lastActive")).toBe(NOW);
  await closeOldRooms(NOW + CLOSE_AFTER_MS - 1);
  expect(await read("games/QQQC/room/code")).toBe("QQQC");
});

it("keeps a room that's used while it's being closed", async () => {
  await saveRoom("QQQD", OLD);
  const copy = vi.spyOn(Object.getPrototypeOf(getDatabase().ref("x")), "set").mockImplementationOnce(async () => {
    await getDatabase().ref("games/QQQD/lastActive").transaction(() => NOW); // a tap
  });
  await closeOldRooms(NOW);
  copy.mockRestore();
  expect(await read("games/QQQD/lastActive")).toBe(NOW);
  expect(await read("oldGames")).toBeNull();
});

it("keeps the room if the copy fails, and still closes the others", async () => {
  await saveRoom("QQQE", OLD);
  await saveRoom("QQQF", OLD);
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const copy = vi.spyOn(Object.getPrototypeOf(getDatabase().ref("x")), "set").mockRejectedValueOnce(new Error("no"));
  await closeOldRooms(NOW);
  copy.mockRestore();
  log.mockRestore();
  expect(await read("games/QQQE/room/code")).toBe("QQQE");
  expect(await read("games/QQQF")).toBeNull();
});
