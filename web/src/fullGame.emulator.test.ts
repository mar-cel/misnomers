import {
  type Card, type GameHistory, type GameRoom, type PlayerId, type RecapCard, type Room, totalScores,
} from "@misnomers/shared";
import { deleteApp, getApp, initializeApp } from "firebase/app";
import { getAuth, signOut } from "firebase/auth";
import { get, getDatabase, ref } from "firebase/database";
import { beforeAll, beforeEach, expect, it, vi } from "vitest";
import { connectToEmulators } from "./firebaseRoomService";
import type { GameService } from "./gameService";
import type { RoomService } from "./roomService";

const CARDS_PER_PLAYER = 4; // for the default group size

const NAMES = ["Ana", "Ben", "Cleo", "Dev"];

const newCards = (prefix: string) =>
  Array.from({ length: CARDS_PER_PLAYER }, (_, n) => ({ title: `${prefix} ${n + 1}` }));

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
      await phone.submitCards(code, newCards(NAMES[i]!));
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

/** Reads as an admin, because no phone can. */
async function readAsAdmin(path: string) {
  const url = `http://127.0.0.1:9000/${path}.json?ns=demo-misnomers-default-rtdb`;
  return (await fetch(url, { headers: { Authorization: "Bearer owner" } })).json();
}

async function writeAsAdmin(path: string, value: unknown) {
  const url = `http://127.0.0.1:9000/${path}.json?ns=demo-misnomers-default-rtdb`;
  await fetch(url, { method: "PUT", headers: { Authorization: "Bearer owner" }, body: JSON.stringify(value) });
}

it("plays a whole game, with every card guessed once in every round, then plays again", async () => {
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

  // Everyone can read which team guessed what in the last round.
  const { A: cardsA = [], B: cardsB = [] } = room.lastRoundCards!;
  expect([...cardsA, ...cardsB].sort()).toEqual(guessed.slice(2 * cardCount).sort());

  // Each player can still read back their own cards.
  expect((await phones[0]!.myCards(code)).map((card) => card.title)).toEqual(["Ana 1", "Ana 2", "Ana 3", "Ana 4"]);

  const { A, B } = totalScores(room);
  expect(A + B).toBe(3 * cardCount);
  for (let round = 0; round < 3; round++) {
    expect(new Set(guessed.slice(round * cardCount, (round + 1) * cardCount)).size).toBe(cardCount);
  }

  const { id } = await readAsAdmin(`games/${code}/record`);

  // Play again, with everyone tapping it at once. It's the same test because getting here is slow.
  await Promise.all(phones.map((phone) => phone.openGame(code).playAgain()));
  const lobby = (await phones[0]!.findRoom(code)) as Room;
  expect(lobby.screen).toBe("lobby");
  expect(await phones[0]!.myCards(code)).toEqual([]);
  await expect(readAs(phones[0]!.playerId, "pastCards")).rejects.toThrow(/permission/i);
  expect(await phones[0]!.submitCards(code, newCards("again"))).toEqual({ ok: true });
  await Promise.all(phones.slice(1).map((phone) => phone.submitCards(code, newCards(`again ${phone.playerId}`))));
  await phones[0]!.startGame(code);
  const second = await readRoom();
  expect(second.screen).toBe("teams");
  expect(totalScores(second)).toEqual({ A: 0, B: 0 });
  const teammates = ({ players }: GameRoom) =>
    phones.slice(1).map((phone) => players[phone.playerId]!.team === players[phones[0]!.playerId]!.team);
  expect(teammates(second)).toEqual(teammates(room));
  expect([second.teamNames, second.teamAnimals]).toEqual([room.teamNames, room.teamAnimals]);

  // The first game is still in the history, without names or titles, and phones can't read it.
  const saved: GameHistory = await readAsAdmin(`history/${id}`);
  expect(saved.scores).toEqual(room.scores);
  expect(saved.finishedAt).toBeGreaterThan(saved.startedAt);
  expect(saved.events.filter(({ type }) => type === "got_it")).toHaveLength(3 * cardCount);
  for (const secret of ["Ana", ...phones.map((phone) => phone.playerId)]) {
    expect(JSON.stringify(saved)).not.toContain(secret);
  }
  const { record } = await readAsAdmin(`games/${code}`);
  expect(await readAsAdmin(`history/${record.id}`)).toMatchObject({ previousId: id });
  await expect(readAs(phones[0]!.playerId, "record")).rejects.toThrow(/permission/i);
  await expect(get(ref(getDatabase(getApp(NAMES[0]!)), `history/${id}`))).rejects.toThrow(/permission/i);
});

it("lets one teammate at a time name the team, when everyone taps it together", async () => {
  await phones[0]!.startGame(code);
  const ids = Object.keys((await readRoom()).players);
  const everyone = (tap: (id: PlayerId) => Promise<void>) => Promise.all(ids.map(tap));
  await everyone((id) => gameOf(id).editTeamName(true));
  const { naming, players, teamNames } = await readRoom();
  const typing = [naming!.A!.playerId, naming!.B!.playerId];
  expect(typing.map((id) => players[id]!.team)).toEqual(["A", "B"]);

  await everyone((id) => (typing.includes(id) ? Promise.resolve() : gameOf(id).nameTeam("too late")));
  expect((await readRoom()).teamNames).toEqual(teamNames);
  await Promise.all(typing.map((id) => gameOf(id).nameTeam(`by ${players[id]!.name}`)));
  const room = await readRoom();
  expect(room.teamNames).toEqual({ A: `by ${players[typing[0]!]!.name}`, B: `by ${players[typing[1]!]!.name}` });
  expect(room.naming).toBeUndefined();
});

it("shuffles the teams, also when two people tap it with Start", async () => {
  await phones[0]!.startGame(code);
  const { turn } = await readRoom();
  await Promise.all([
    gameOf(phones[0]!.playerId).shuffleTeams(),
    gameOf(phones[1]!.playerId).shuffleTeams(),
    gameOf(turn.clueGiver).startTurn(),
  ]);
  const room = await readRoom();
  const teams = Object.values(room.players).map(({ team }) => team);
  expect(teams.filter((team) => team === "A")).toHaveLength(2);
  const { team, order } = room.players[room.turn.clueGiver]!;
  expect([team, order]).toEqual([room.roundStarter, 0]);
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

it("takes back the clue giver's last tap, and with vetoes off even the one that ended the round", async () => {
  await phones[0]!.changeSettings(code, { vetoes: false });
  await phones[0]!.startGame(code);
  let room = await readRoom();
  const { clueGiver } = room.turn;
  const giver = gameOf(clueGiver);
  const other = phones.find((phone) => phone.playerId !== clueGiver)!.openGame(code);
  await giver.startTurn();
  const cardNow = async () => (await readAs(clueGiver, "currentCard")).val().title;

  for (const tap of ["gotIt", "skipCard"] as const) {
    const card = await cardNow();
    const { step } = (await readRoom()).turn;
    await giver[tap](step);
    expect((await readRoom()).turn.lastCard?.title).toBe(tap === "gotIt" ? card : undefined);
    await Promise.all([other.undoTap(step + 1), giver.undoTap(step + 1), giver.undoTap(step + 1)]);
    room = await readRoom();
    expect(room.turn).toMatchObject({ step: step + 2, points: 0, cardsLeft: 16 });
    expect(await cardNow()).toBe(card);
  }

  let last = "";
  for (; room.screen === "turn"; room = await readRoom()) {
    last = await cardNow();
    await giver.gotIt(room.turn.step);
  }
  expect(room.screen).toBe("between_rounds");
  await expect(readAs(clueGiver, "undo")).rejects.toThrow(/permission/i);
  await giver.undoTap(room.turn.step);
  room = await readRoom();
  expect(room).toMatchObject({ screen: "turn", round: 1, turn: { clueGiver, points: 15, cardsLeft: 1 } });
  expect(room.lastRoundCards).toBeUndefined();
  expect(await cardNow()).toBe(last);
});

it("shows skipped cards to the clue giver only, until they ask for a vote on one", async () => {
  await phones[0]!.startGame(code);
  let room = await readRoom();
  const { clueGiver } = room.turn;
  const giver = gameOf(clueGiver);
  const other = phones.find((phone) => phone.playerId !== clueGiver)!;
  await giver.startTurn();
  await giver.skipCard((await readRoom()).turn.step);
  // As if the turn started long ago, so nobody has to wait.
  await writeAsAdmin(`games/${code}/room/turn/startedAt`, 1);
  await giver.endTurn();
  await expect(readAs(other.playerId, "recap")).rejects.toThrow(/permission/i);
  const missed: RecapCard[] = (await readAs(clueGiver, "recap/cards")).val();
  expect(missed).toHaveLength(2); // the skipped one and the one on screen

  const { id } = missed[0]!;
  await Promise.all([other.openGame(code).claimCard(id), giver.claimCard(id), giver.claimCard(id)]);
  room = await readRoom();
  expect(room.lastTurn!.cards).toMatchObject([{ id, scored: false, skipped: true }]);
  expect(room.vetoes![id]!.votes).toEqual({ [clueGiver]: "keep" });
  await Promise.all(phones.filter((phone) => phone.playerId !== clueGiver).map((phone) => phone.openGame(code).castVote(id, "keep")));
  room = await readRoom();
  expect(room).toMatchObject({ screen: "between_turns", lastTurn: { points: 1, cards: [{ id, scored: true, vote: "keep" }] }, turn: { cardsLeft: 15 } });

  // The point is in the history once, no matter how many people voted.
  const { events } = await readAsAdmin(`games/${code}/record`);
  expect(events.map(({ type }: { type: string }) => type)).toEqual(["start_turn", "skip", "end_turn", "score_card"]);
});

it("ends a vote once, when everyone votes at the same moment", async () => {
  await phones[0]!.startGame(code);
  const { clueGiver, step } = (await readRoom()).turn;
  await gameOf(clueGiver).startTurn();
  await gameOf(clueGiver).gotIt(step);
  const others = phones.filter((phone) => phone.playerId !== clueGiver).map((phone) => phone.openGame(code));
  const { id } = (await readRoom()).turn.lastCard!;
  await Promise.all([...others, gameOf(clueGiver)].map((game) => game.vetoCard(id)));
  let room = await readRoom();
  expect(Object.keys(room.vetoes![id]!.votes).sort()).toEqual(others.map(({ playerId }) => playerId).sort());

  for (; room.screen === "turn"; room = await readRoom()) await gameOf(clueGiver).gotIt(room.turn.step);
  expect(room.lastTurn!.endedAt).toBeGreaterThan(0);
  await gameOf(room.turn.clueGiver).startTurn();
  expect((await readRoom()).screen).toBe("between_rounds");

  await Promise.all([...others, gameOf(clueGiver)].map((game) => game.castVote(id, "veto")));
  room = await readRoom();
  expect(room).toMatchObject({ screen: "between_turns", round: 1, lastTurn: { points: 15 }, turn: { cardsLeft: 1 } });
  expect(room.vetoes).toBeUndefined();
  const { events } = await readAsAdmin(`games/${code}/record`);
  expect(events.at(-1)).toMatchObject({ type: "veto", card: id, round: 1 });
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

it("removes a player from the lobby, who can come back on another phone with the same name", async () => {
  await phones[0]!.removePlayer(code, phones[3]!.playerId);
  let room = (await phones[0]!.findRoom(code)) as Room;
  expect(Object.keys(room.players)).toHaveLength(3);
  expect(await phones[3]!.myCards(code)).toEqual([]);

  const newPhone = await connectToEmulators("127.0.0.1", `new-${code}`);
  expect((await newPhone.joinRoom(code, NAMES[3]!)).ok).toBe(true);
  await newPhone.submitCards(code, newCards("new phone"));
  await phones[3]!.removePlayer(code, phones[0]!.playerId); // No longer in the room, so this does nothing.

  await newPhone.startGame(code);
  room = (await phones[0]!.findRoom(code)) as Room;
  expect(room.screen).toBe("teams");
  expect(Object.keys(room.players)).toHaveLength(4);

  // Two against two is the smallest game, so nobody can be removed now.
  await phones[0]!.openGame(code).removePlayer(phones[1]!.playerId);
  expect(Object.keys((await readRoom()).players)).toHaveLength(4);
});

it("lets someone leave after the game, so Play again doesn't wait for them", async () => {
  await phones[0]!.startGame(code);
  await writeAsAdmin(`games/${code}/room/screen`, "results"); // Playing to the end is slow.
  const leaver = phones[3]!;
  await phones[0]!.openGame(code).removePlayer(leaver.playerId); // Only they can do this now.
  expect(Object.keys((await readRoom()).players)).toHaveLength(4);
  await leaver.removePlayer(code, leaver.playerId);
  expect(Object.keys((await readRoom()).players)).toHaveLength(3);

  await phones[0]!.openGame(code).playAgain();
  expect(Object.keys((await phones[0]!.findRoom(code))!.players)).toHaveLength(3);
  expect((await leaver.joinRoom(code, NAMES[3]!)).ok).toBe(true);
});

it("starts without someone who never submits", async () => {
  const slow = await connectToEmulators("127.0.0.1", `slow-${code}`);
  await slow.joinRoom(code, "Slow");
  await phones[0]!.startGame(code);
  expect((await phones[0]!.findRoom(code))!.screen).toBe("lobby");

  await Promise.all(phones.map((phone) => phone.startGame(code, { withoutIds: [slow.playerId] })));
  const room = await readRoom();
  expect(room.screen).toBe("teams");
  expect(Object.keys(room.players)).toHaveLength(4);
  expect(room.turn.cardsLeft).toBe(NAMES.length * CARDS_PER_PLAYER);
});

it("puts a lost sign-in back, and keeps watching the room", async () => {
  const phone = phones[1]!;
  let cardsPerPlayer: number | undefined;
  const stop = phone.watchRoom(code, (room) => (cardsPerPlayer = room.settings.cardsPerPlayer));
  await vi.waitFor(() => expect(cardsPerPlayer).toBe(CARDS_PER_PLAYER));

  await signOut(getAuth(getApp(NAMES[1]!))); // The same as the browser dropping it.
  await vi.waitFor(() => expect(getAuth(getApp(NAMES[1]!)).currentUser?.uid).toBe(phone.playerId));
  await phones[0]!.changeSettings(code, { cardsPerPlayer: 3 });
  await vi.waitFor(() => expect(cardsPerPlayer).toBe(3), 5000);
  expect(await phone.submitCards(code, newCards("back").slice(0, 3))).toEqual({ ok: true });
  stop();
});

it("gives a phone that lost its sign-in and reloaded its old place back", async () => {
  const storage = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  });
  const before = await connectToEmulators("127.0.0.1");
  expect((await before.joinRoom(code, "Zoe")).ok).toBe(true);
  expect(await before.submitCards(code, newCards("Zoe"))).toEqual({ ok: true });
  await phones[0]!.startGame(code);
  const { team } = (await readRoom()).players[before.playerId]!;

  // Someone else can't use the name, and nobody can read the keys.
  const stranger = await connectToEmulators("127.0.0.1", `stranger-${code}`);
  expect((await stranger.joinRoom(code, "Zoe")).ok).toBe(false);
  await expect(readAs(phones[0]!.playerId, "seatKeys")).rejects.toThrow(/permission/i);

  await deleteApp(getApp());
  const reloaded = initializeApp({ apiKey: "demo" });
  await signOut(getAuth(reloaded)); // Clears the saved sign-in while our page is closed.
  await deleteApp(reloaded);
  const after = await connectToEmulators("127.0.0.1");
  expect(after.playerId).not.toBe(before.playerId);
  const room = (await after.findRoom(code)) as GameRoom;
  expect(room.players[after.playerId]).toMatchObject({ name: "Zoe", team });
  expect(room.players[before.playerId]).toBeUndefined();
  expect(await after.myCards(code)).toHaveLength(CARDS_PER_PLAYER);
  await deleteApp(getApp());
  vi.unstubAllGlobals();
});

it("lets only one of two people submit the same card, even at the same moment", async () => {
  const same = (prefix: string) => [{ title: "Hot Yoga" }, ...newCards(prefix).slice(1)];
  const results = await Promise.all([
    phones[0]!.submitCards(code, same("first")),
    phones[1]!.submitCards(code, same("second").map((card, i) => (i === 0 ? { title: " hot  yogá " } : card))),
  ]);
  expect(results).toContainEqual({ ok: true });
  expect(results).toContainEqual({ ok: false, error: "duplicate", duplicates: [0] });
});

it("saves one card at a time, and gives a card to only one of two people", async () => {
  const [ana, ben] = phones as [RoomService, RoomService];
  await ana.deleteCards(code, ["Ana 1"]);
  await ben.deleteCards(code, ["Ben 1"]);
  const isDone = async (phone: RoomService) => ((await phone.findRoom(code)) as Room).players[phone.playerId]!.doneWriting;
  expect([await isDone(ana), await isDone(ben)]).toEqual([false, false]);

  const results = await Promise.all([ana.saveCard(code, { title: "Hot Yoga" }), ben.saveCard(code, { title: "hot yogá" })]);
  expect(results).toContainEqual({ ok: true });
  expect(results).toContainEqual({ ok: false, error: "duplicate" });
  expect([await isDone(ana), await isDone(ben)].sort()).toEqual([false, true]);

  expect(await ana.saveCard(code, { title: "Cold yoga" }, "Ana 2")).toEqual({ ok: true });
  expect((await ana.myCards(code))[0]).toEqual({ title: "Cold yoga" });
});

it("keeps extra cards out of the game, and deletes only your own", async () => {
  const [ana, ben] = phones as [RoomService, RoomService];
  await ana.changeSettings(code, { cardsPerPlayer: 3 });
  await ana.deleteCards(code, ["Ana 1", "Ben 1"]);
  expect((await ana.myCards(code)).map(({ title }) => title)).toEqual(["Ana 2", "Ana 3", "Ana 4"]);
  expect(await ben.myCards(code)).toHaveLength(4);

  await ana.deleteCards(code, ["Ana 2"]);
  await ana.startGame(code);
  expect((await ana.findRoom(code))!.screen).toBe("lobby"); // Ana is a card short

  await ana.submitCards(code, [{ title: "Ana 3" }, { title: "Ana 4" }, { title: "Ana 5" }]);
  await ana.startGame(code);
  const room = await readRoom();
  expect(room.screen).toBe("teams");
  expect(room.turn.cardsLeft).toBe(3 * NAMES.length);
});

it("lets someone join a running game once one player accepts, after the turn", async () => {
  await phones[0]!.startGame(code);
  const late = await connectToEmulators("127.0.0.1", `asking-${code}`);
  const id = late.playerId;
  expect(await late.joinRoom(code, "ana", true)).toEqual({ ok: false, error: "name_taken" });
  expect(await late.joinRoom(code, "Late", true)).toEqual({ ok: true });
  const { clueGiver } = (await readRoom()).turn;
  await gameOf(clueGiver).startTurn();
  await gameOf(clueGiver).answerRequest(id, false);
  await gameOf(phones.find(({ playerId }) => playerId !== clueGiver)!.playerId).answerRequest(id, true);
  expect((await readRoom()).requests![id]).toMatchObject({ accepted: true, declinedBy: { [clueGiver]: true } });
  expect((await readRoom()).players[id]).toBeUndefined();

  await writeAsAdmin(`games/${code}/room/turn/startedAt`, 1); // so time is up
  await gameOf(clueGiver).endTurn();
  const room = await readRoom();
  expect(room.players[id]!.name).toBe("Late");
  expect(room.requests).toBeUndefined();
});

it("keeps someone out of this game after everyone declined, and lets them cancel before that", async () => {
  await phones[0]!.startGame(code);
  const late = await connectToEmulators("127.0.0.1", `declined-${code}`);
  await late.joinRoom(code, "Late", true);
  await late.cancelRequest(code);
  expect((await readRoom()).requests).toBeUndefined();

  await late.joinRoom(code, "Late", true);
  await Promise.all(phones.map((phone) => phone.openGame(code).answerRequest(late.playerId, false)));
  expect((await readRoom()).requests![late.playerId]!.denied).toBe(true);
  expect(await late.joinRoom(code, "Late", true)).toEqual({ ok: false, error: "denied" });
});

it("rejects cards and new players once the game has started", async () => {
  await phones[0]!.startGame(code);
  const late = await connectToEmulators("127.0.0.1", `late-${code}`);
  expect(await late.joinRoom(code, "Late")).toEqual({ ok: false, error: "game_started" });
  const cards = Array.from({ length: CARDS_PER_PLAYER }, () => ({ title: "late" }));
  expect(await phones[0]!.submitCards(code, cards)).toEqual({ ok: false, error: "game_started" });
});

it.each(["request", "answer"])("still opens the team name when the connection loses the %s", async (lost) => {
  await phones[0]!.startGame(code);
  const { playerId } = phones[0]!;
  const realFetch = globalThis.fetch;
  let losses = 0;
  const fetch = vi.spyOn(globalThis, "fetch").mockImplementation(async (url, options) => {
    if (!String(url).endsWith("/editTeamName") || losses > 0) return realFetch(url, options);
    losses++;
    if (lost === "answer") await realFetch(url, options);
    throw new TypeError("fetch failed");
  });
  try {
    await gameOf(playerId).editTeamName(true);
  } finally {
    fetch.mockRestore();
  }
  expect(losses).toBe(1);
  const { naming, players } = await readRoom();
  expect(naming![players[playerId]!.team]!.playerId).toBe(playerId);
});
