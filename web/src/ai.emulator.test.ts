/// <reference types="node" />
import { getApp } from "firebase/app";
import { get, getDatabase, ref } from "firebase/database";
import { createServer, type Server } from "node:http";
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { connectToEmulators } from "./firebaseRoomService";
import type { RoomService } from "./roomService";

// Stands in for Claude. The npm script gives our function this address.
let server: Server;
let answer: unknown;
let nextAnswers: unknown[] = []; // used first, one per question
let questions: string[];
let ana: RoomService;
let ben: RoomService;

beforeAll(async () => {
  server = createServer((request, response) => {
    let body = "";
    request.on("data", (chunk) => (body += chunk));
    request.on("end", () => {
      questions.push(JSON.parse(body).messages[0].content);
      if (nextAnswers.length > 0) answer = nextAnswers.shift();
      response.writeHead(answer ? 200 : 500, { "Content-Type": "application/json" });
      response.end(
        JSON.stringify({
          stop_reason: "end_turn",
          content: [{ type: "text", text: JSON.stringify(answer) }],
          usage: { input_tokens: 100, output_tokens: 20 },
        }),
      );
    });
  });
  await new Promise<void>((resolve) => server.listen(5999, "127.0.0.1", resolve));
  ana = await connectToEmulators("127.0.0.1", "ai-ana");
  ben = await connectToEmulators("127.0.0.1", "ai-ben");
});
afterAll(() => server.close());
beforeEach(() => {
  questions = [];
});

const cards = (...titles: string[]) => titles.map((title) => ({ title }));

async function openRoom(): Promise<string> {
  const code = await ana.createRoom(10);
  await ana.joinRoom(code, "Ana");
  await ben.joinRoom(code, "Ben");
  await ana.changeSettings(code, { cardsPerPlayer: 2 });
  return code;
}

it("describes a card for people in the room only", async () => {
  const code = await ana.createRoom(10);
  await ana.joinRoom(code, "Ana");
  answer = { description: " Red planet " };
  expect(await ana.suggestDescription(code, "Mars")).toBe("Red planet");
  expect(await ben.suggestDescription(code, "Mars")).toBeNull();
  expect(questions).toEqual(["Mars"]);
});

it("saves the description on the card, unless you wrote one yourself", async () => {
  const code = await openRoom();
  answer = { description: "Red planet" };
  expect(await ana.saveCard(code, { title: "Mars" })).toEqual({ ok: true });
  await ana.suggestDescription(code, "Mars");
  await ana.saveCard(code, { title: "Van", description: "Mine" });
  await ana.suggestDescription(code, "Van");
  expect(await ana.myCards(code)).toEqual([{ title: "Mars", description: "Red planet" }, { title: "Van", description: "Mine" }]);
});

it("asks about each new card once, as it's saved", async () => {
  const code = await openRoom();
  await ana.saveCard(code, { title: "New York City" });
  expect(questions).toEqual([]); // nothing to compare with yet
  answer = { matches: [{ newCard: 0, existingCard: 0 }] };
  expect(await ben.saveCard(code, { title: "NYC" })).toEqual({ ok: false, error: "duplicate" });
  answer = { matches: [] };
  expect(await ben.saveCard(code, { title: "Soup" })).toEqual({ ok: true });
  questions = [];
  expect(await ben.saveCard(code, { title: "Soup", description: "Warm" }, "Soup")).toEqual({ ok: true });
  expect(questions).toEqual([]);
});

it("counts what each call really cost, where phones can't see it", async () => {
  const code = await openRoom();
  answer = { description: "Red planet" };
  await ana.suggestDescription(code, "Mars");
  await ana.suggestDescription(code, "Mars");
  const day = new Date().toISOString().slice(0, 10);
  const spent = await fetch(
    `http://127.0.0.1:9000/aiSpending/${day}/games/${code}.json?ns=demo-misnomers-default-rtdb`,
    { headers: { Authorization: "Bearer owner" } }, // the emulator's admin
  );
  expect(await spent.json()).toBe(2 * (100 * 0.1 + 20 * 0.5));
  await expect(get(ref(getDatabase(getApp("ai-ana")), "aiSpending"))).rejects.toThrow(/permission/i);
});

it("gives no description when AI has none, writes too much or fails", async () => {
  const code = await openRoom();
  for (answer of [{ description: "" }, { description: "x".repeat(201) }, undefined]) {
    expect(await ana.suggestDescription(code, "Mars")).toBeNull();
  }
});

it("asks up to twice more when a description uses the title's words, then blacks them out", async () => {
  const code = await openRoom();
  const describe = () => ana.suggestDescription(code, "Synchronized swimming");
  const bad = { description: "A team of swimmers" };
  nextAnswers = [bad, bad, { description: "Matching moves in a pool" }];
  expect(await describe()).toBe("Matching moves in a pool");
  expect(questions).toHaveLength(3);
  nextAnswers = [bad, bad, { description: "They swim in sync" }];
  expect(await describe()).toBe("They <REDACTED> in sync");
  expect(questions).toHaveLength(6);
  nextAnswers = [bad, undefined, undefined]; // AI fails on the way
  expect(await describe()).toBe("A team of <REDACTED>");
});

it("writes a whole card, up to 3 per player, that isn't in the game yet", async () => {
  const code = await openRoom();
  await ana.saveCard(code, { title: "Mars" });
  questions = [];
  answer = {
    cards: [
      { title: "MARS", description: "Red planet" }, // Ana's
      { title: "x".repeat(61), description: "Too long" },
      { title: "Shark tank", description: "Sharks in glass" }, // says the title
      { title: "Hot yoga", description: "Downward dog in a sauna" },
    ],
  };
  const card = { title: "Hot yoga", description: "Downward dog in a sauna" };
  expect(await ben.writeCard(code)).toEqual({ card, left: 2 });
  expect(questions[0]).not.toContain("Mars"); // or AI could repeat someone's card
  expect(await ben.myCards(code)).toEqual([]);

  answer = { cards: [{ title: "Shark tank", description: "Sharks in glass" }] };
  expect(await ben.writeCard(code)).toEqual({ card: { title: "Shark tank", description: "<REDACTED> in glass" }, left: 1 });
  answer = undefined;
  expect(await ben.writeCard(code)).toBeNull(); // and it isn't counted
  answer = { cards: [card] };
  expect(await ben.writeCard(code)).toEqual({ card, left: 0 });
  questions = [];
  expect(await ben.writeCard(code)).toBeNull();
  expect(questions).toEqual([]);
  expect(await ana.writeCard(code)).toEqual({ card, left: 2 });
});

it("never writes more than 3 cards when someone taps quickly", async () => {
  const code = await openRoom();
  answer = { cards: [{ title: "Hot yoga", description: "Downward dog in a sauna" }] };
  const written = await Promise.all(Array.from({ length: 5 }, () => ana.writeCard(code)));
  expect(written.filter(Boolean)).toHaveLength(3);
});

it("rejects a card that means the same as someone else's, and doesn't ask twice about a saved one", async () => {
  const code = await openRoom();
  expect(await ana.submitCards(code, cards("New York City", "Van"))).toEqual({ ok: true });
  expect(questions).toEqual([]); // nothing to compare with yet

  answer = { matches: [{ newCard: 1, existingCard: 0 }, { newCard: 9, existingCard: 0 }] };
  expect(await ben.submitCards(code, cards("Moon", "NYC"))).toEqual({ ok: false, error: "duplicate", duplicates: [1] });
  expect(await ben.myCards(code)).toEqual([]);

  answer = { matches: [] };
  expect(await ben.submitCards(code, cards("Moon", "Soup"))).toEqual({ ok: true });
  questions = [];
  expect(await ben.submitCards(code, cards("Moon", "Soup"))).toEqual({ ok: true });
  expect(questions).toEqual([]);
});

it("never asks AI when the game's setting is off", async () => {
  const code = await openRoom();
  await ana.changeSettings(code, { aiHelp: false });
  answer = { matches: [{ newCard: 1, existingCard: 0 }], description: "Red planet" };
  expect(await ana.suggestDescription(code, "Mars")).toBeNull();
  expect(await ana.writeCard(code)).toBeNull();
  await ana.submitCards(code, cards("New York City", "Van"));
  expect(await ben.submitCards(code, cards("Moon", "NYC"))).toEqual({ ok: true });
  expect(questions).toEqual([]);
});

it("lets cards through when AI fails", async () => {
  const code = await openRoom();
  await ana.submitCards(code, cards("New York City", "Van"));
  answer = undefined;
  expect(await ben.submitCards(code, cards("Moon", "NYC"))).toEqual({ ok: true });
});
