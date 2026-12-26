import { type GameRoom, leader } from "@misnomers/shared";
import { expect, it } from "vitest";
import { connectToEmulators } from "../firebaseRoomService";
import { playTo } from "./autoPlay";
import { fillRoom, signInPlayers } from "./fillRoom";

const connect = (appName: string) => connectToEmulators("127.0.0.1", appName);

it("fills a real player's room and plays to a tie with 5-second turns", async () => {
  const marcel = await connect("marcel");
  const code = await marcel.createRoom(10);
  await marcel.joinRoom(code, "Marcel");
  const phones = await signInPlayers(connect, 5);
  await fillRoom(phones, code);
  await marcel.submitCards(code, ["a", "b", "c", "d"].map((title) => ({ title })));
  await phones[0]!.startGame(code, { shortTurns: true });

  await playTo("tie", [marcel, ...phones], code);
  const room = (await marcel.findRoom(code)) as GameRoom;
  expect(room.settings.turnSeconds).toBe(5);
  expect(room.settings.aiHelp).toBe(false);
  expect(leader(room)).toBe("tie");

  const url = `http://127.0.0.1:9000/games/${code}/record.json?ns=demo-misnomers-default-rtdb`;
  const record = await fetch(url, { headers: { Authorization: "Bearer owner" } });
  expect(await record.json()).toBeNull(); // Debug games stay out of the history.
});
