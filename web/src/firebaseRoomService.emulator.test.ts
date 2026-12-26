import type { Room } from "@misnomers/shared";
import { getApp } from "firebase/app";
import { get, getDatabase, ref, set } from "firebase/database";
import { beforeAll, expect, it, vi } from "vitest";
import { connectToFirebase } from "./firebaseRoomService";
import type { RoomService } from "./roomService";

// Two apps in one process act as two phones, each with its own sign-in.
let ana: RoomService;
let ben: RoomService;

beforeAll(async () => {
  ana = await connectToFirebase("127.0.0.1", "ana");
  ben = await connectToFirebase("127.0.0.1", "ben");
});

function names(room: Room | undefined) {
  return Object.values(room?.players ?? {}).map((player) => player.name).sort();
}

it("shows both players' names on both phones", async () => {
  const code = await ana.createRoom();
  let anaSees: Room | undefined;
  let benSees: Room | undefined;
  const stopAna = ana.watchRoom(code, (room) => (anaSees = room));
  const stopBen = ben.watchRoom(code, (room) => (benSees = room));

  expect((await ana.joinRoom(code, "Ana")).ok).toBe(true);
  expect((await ben.joinRoom(code, "Ben")).ok).toBe(true);

  await vi.waitFor(() => {
    expect(names(anaSees)).toEqual(["Ana", "Ben"]);
    expect(names(benSees)).toEqual(["Ana", "Ben"]);
  });
  expect(anaSees?.players[ben.playerId]?.name).toBe("Ben");
  stopAna();
  stopBen();
});

it("gives a name to only one of two players who send it at once", async () => {
  const code = await ana.createRoom();
  const results = await Promise.all([ana.joinRoom(code, "Gus"), ben.joinRoom(code, "gus")]);
  expect(results.filter((result) => result.ok)).toHaveLength(1);
  expect(results).toContainEqual({ ok: false, error: "name_taken" });
});

it("knows which rooms exist", async () => {
  const code = await ana.createRoom();
  expect(await ben.roomExists(code)).toBe(true);
  expect(await ben.roomExists("ZZZZ")).toBe(false);
  await expect(ben.joinRoom("ZZZZ", "Ben")).rejects.toThrow("No room ZZZZ");
});

it("rejects codes that aren't four letters", async () => {
  await expect(ben.joinRoom("A/B", "Ben")).rejects.toThrow("Expected a 4-letter code");
});

it("marks a player done for everyone, but shows their words only to them", async () => {
  const code = await ana.createRoom();
  await ana.joinRoom(code, "Ana");
  await ben.joinRoom(code, "Ben");
  const words = ["Hot yoga", "Van", "Moon", "Soup"].map((word) => ({ word, description: `About ${word}` }));
  expect(await ana.submitWords(code, words)).toEqual({ ok: true });

  let benSees: Room | undefined;
  const stop = ben.watchRoom(code, (room) => (benSees = room));
  await vi.waitFor(() => expect(benSees?.players[ana.playerId]?.doneWriting).toBe(true));
  expect(benSees?.players[ben.playerId]?.doneWriting).toBeUndefined();
  stop();

  expect(await ana.myWords(code)).toEqual(words);
  expect(await ben.myWords(code)).toEqual([]);
  const anasWords = ref(getDatabase(getApp("ben")), `games/${code}/myWords/${ana.playerId}`);
  await expect(get(anasWords)).rejects.toThrow(/permission/i);
});

it("keeps both players' words when they submit at once", async () => {
  const code = await ana.createRoom();
  await ana.joinRoom(code, "Ana");
  await ben.joinRoom(code, "Ben");
  const words = (name: string) => [1, 2, 3, 4].map((i) => ({ word: `${name} ${i}` }));
  await Promise.all([ana.submitWords(code, words("Ana")), ben.submitWords(code, words("Ben"))]);
  expect(await ana.myWords(code)).toEqual(words("Ana"));
  expect(await ben.myWords(code)).toEqual(words("Ben"));
});

it("doesn't let a phone write to a room or list all games", async () => {
  const code = await ana.createRoom();
  const database = getDatabase(getApp("ana"));
  await expect(set(ref(database, `games/${code}/room/players/x`), { name: "X" })).rejects.toThrow(/permission/i);
  await expect(get(ref(database, "games"))).rejects.toThrow(/permission/i);
  await expect(get(ref(database, `games/${code}`))).rejects.toThrow(/permission/i);
});
