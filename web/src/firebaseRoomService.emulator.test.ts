import type { GameRoom, Room, Round } from "@misnomers/shared";
import { getApp } from "firebase/app";
import { get, getDatabase, ref, set } from "firebase/database";
import { beforeAll, expect, it, vi } from "vitest";
import { connectToEmulators } from "./firebaseRoomService";
import type { RoomService } from "./roomService";

// Two apps in one process act as two phones, each with its own sign-in.
let ana: RoomService;
let ben: RoomService;

beforeAll(async () => {
  ana = await connectToEmulators("127.0.0.1", "ana");
  ben = await connectToEmulators("127.0.0.1", "ben");
});

function names(room: Room | GameRoom | undefined) {
  return Object.values(room?.players ?? {}).map((player) => player.name).sort();
}

it("shows both players' names on both phones", async () => {
  const code = await ana.createRoom(10);
  let anaSees: Room | GameRoom | undefined;
  let benSees: Room | GameRoom | undefined;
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
  const code = await ana.createRoom(10);
  const results = await Promise.all([ana.joinRoom(code, "Gus"), ben.joinRoom(code, "gus")]);
  expect(results.filter((result) => result.ok)).toHaveLength(1);
  expect(results).toContainEqual({ ok: false, error: "name_taken" });
});

it("knows which rooms exist", async () => {
  const code = await ana.createRoom(10);
  expect((await ben.findRoom(code))?.code).toBe(code);
  expect(await ben.findRoom("ZZZZ")).toBeNull();
  await expect(ben.joinRoom("ZZZZ", "Ben")).rejects.toThrow("No room ZZZZ");
});

it("rejects codes that aren't four letters", async () => {
  await expect(ben.joinRoom("A/B", "Ben")).rejects.toThrow("Expected a 4-letter code");
});

it("marks a player done for everyone, but shows their cards only to them", async () => {
  const code = await ana.createRoom(10);
  await ana.joinRoom(code, "Ana");
  await ben.joinRoom(code, "Ben");
  const cards = ["Hot yoga", "Van", "Moon", "Soup"].map((title) => ({ title, description: `About ${title}` }));
  expect(await ana.submitCards(code, cards)).toEqual({ ok: true });

  let benSees: Room | GameRoom | undefined;
  const stop = ben.watchRoom(code, (room) => (benSees = room));
  await vi.waitFor(() => expect(benSees?.players[ana.playerId]?.doneWriting).toBe(true));
  expect(benSees?.players[ben.playerId]?.doneWriting).toBeUndefined();
  stop();

  expect(await ana.myCards(code)).toEqual(cards);
  expect(await ben.myCards(code)).toEqual([]);
  const anasCards = ref(getDatabase(getApp("ben")), `games/${code}/myCards/${ana.playerId}`);
  await expect(get(anasCards)).rejects.toThrow(/permission/i);
});

it("keeps both players' cards when they submit at once", async () => {
  const code = await ana.createRoom(10);
  await ana.joinRoom(code, "Ana");
  await ben.joinRoom(code, "Ben");
  const cards = (name: string) => [1, 2, 3, 4].map((i) => ({ title: `${name} ${i}` }));
  await Promise.all([ana.submitCards(code, cards("Ana")), ben.submitCards(code, cards("Ben"))]);
  expect(await ana.myCards(code)).toEqual(cards("Ana"));
  expect(await ben.myCards(code)).toEqual(cards("Ben"));
});

it("doesn't let a phone write to a room or list all games", async () => {
  const code = await ana.createRoom(10);
  const database = getDatabase(getApp("ana"));
  await expect(set(ref(database, `games/${code}/room/players/x`), { name: "X" })).rejects.toThrow(/permission/i);
  await expect(get(ref(database, "games"))).rejects.toThrow(/permission/i);
  await expect(get(ref(database, `games/${code}`))).rejects.toThrow(/permission/i);
});

it("keeps both changes when two people change settings at once", async () => {
  const rounds: Round[] = ["charades", { name: "Humming", rule: "Hum a tune. No words." }];
  const code = await ana.createRoom(6);
  await ana.joinRoom(code, "Ana");
  await ben.joinRoom(code, "Ben");
  await Promise.all([
    ana.changeSettings(code, { cardsPerPlayer: 3 }),
    ben.changeSettings(code, { turnSeconds: 45, rounds }),
  ]);
  const settings = { cardsPerPlayer: 3, turnSeconds: 45, rounds, vetoSeconds: 20 };
  expect(await ana.findRoom(code)).toMatchObject({ groupSize: 6, settings });

  await ana.changeSettings(code, { cardsPerPlayer: 99 });
  expect(await ana.findRoom(code)).toMatchObject({ settings });
});

it("notes when a room was last used, and tells phones when it's gone", async () => {
  const code = await ana.createRoom(10);
  const start = Date.now();
  await ana.joinRoom(code, "Ana");
  // Reads and writes as an admin, which skips the rules. Only the emulator accepts this.
  const url = `http://127.0.0.1:9000/games/${code}`;
  const admin = { headers: { Authorization: "Bearer owner" } };
  const query = "?ns=demo-misnomers-default-rtdb";
  const lastActive = await (await fetch(`${url}/lastActive.json${query}`, admin)).json();
  expect(lastActive).toBeGreaterThanOrEqual(start);

  const onClosed = vi.fn();
  const onRoom = vi.fn();
  const stop = ana.watchRoom(code, onRoom, onClosed);
  await vi.waitFor(() => expect(onRoom).toHaveBeenCalled());
  expect(onClosed).not.toHaveBeenCalled();
  await fetch(`${url}.json${query}`, { ...admin, method: "DELETE" });
  await vi.waitFor(() => expect(onClosed).toHaveBeenCalled());
  stop();
});

it("keeps closed rooms secret", async () => {
  await expect(get(ref(getDatabase(getApp("ana")), "oldGames"))).rejects.toThrow(/permission/i);
});

it("saves the advanced settings, and fixes the title length at creation", async () => {
  const code = await ana.createRoom(10, 80);
  await ana.joinRoom(code, "Ana");
  await ana.changeSettings(code, { skipsPerTurn: 2, tapAlerts: false, duplicateCheck: false });
  const settings = { skipsPerTurn: 2, tapAlerts: false, duplicateCheck: false, maxTitleLength: 80, vetoSeconds: 20 };
  expect(await ana.findRoom(code)).toMatchObject({ settings });

  // The database can't store null, so this checks that no limit comes back as null.
  await ana.changeSettings(code, { skipsPerTurn: null });
  expect(await ana.findRoom(code)).toMatchObject({ settings: { ...settings, skipsPerTurn: null } });
});

it("refuses a title length out of range", async () => {
  await expect(ana.createRoom(10, 500)).rejects.toThrow("Expected a number of characters.");
});
