import { describe, expect, it } from "vitest";
import { createRoom, joinRoom, MAX_NAME_LENGTH, type Room, withPlayers } from "./room";

function join(room: Room, id: string, name: string): Room {
  const result = joinRoom(room, id, name);
  if (!result.ok) throw new Error(result.error);
  return result.room;
}

describe("joinRoom", () => {
  it("lets two players see each other", () => {
    let room = createRoom("FROG");
    room = join(room, "p1", "Marcel");
    room = join(room, "p2", "Fay");
    expect(room.players).toEqual({ p1: { name: "Marcel" }, p2: { name: "Fay" } });
  });

  it("trims spaces around the name", () => {
    expect(join(createRoom("FROG"), "p1", "  Marcel ").players.p1?.name).toBe("Marcel");
  });

  it("does not add the same player twice", () => {
    let room = join(createRoom("FROG"), "p1", "Marcel");
    room = join(room, "p1", "Marcel P");
    expect(room.players).toEqual({ p1: { name: "Marcel P" } });
  });

  it("does not change the original room", () => {
    const room = createRoom("FROG");
    join(room, "p1", "Marcel");
    expect(room.players).toEqual({});
  });

  it("rejects a blank name", () => {
    expect(joinRoom(createRoom("FROG"), "p1", "   ")).toEqual({ ok: false, error: "name_required" });
  });

  it("allows the longest name and rejects one letter more", () => {
    const longest = "a".repeat(MAX_NAME_LENGTH);
    expect(joinRoom(createRoom("FROG"), "p1", longest).ok).toBe(true);
    expect(joinRoom(createRoom("FROG"), "p1", longest + "a")).toEqual({ ok: false, error: "name_too_long" });
  });

  it.each([
    ["the same name", "Gus"],
    ["different capitals", "gUS"],
    ["surrounding spaces", "  Gus "],
  ])("rejects a name another player has: %s", (_case, name) => {
    const room = join(createRoom("FROG"), "p1", "Gus");
    expect(joinRoom(room, "p2", name)).toEqual({ ok: false, error: "name_taken" });
  });

  it("lets a player rejoin with their own name", () => {
    const room = join(createRoom("FROG"), "p1", "Gus");
    expect(join(room, "p1", "Gus").players).toEqual({ p1: { name: "Gus" } });
  });

  it("lets a player change only the capitals in their name", () => {
    const room = join(createRoom("FROG"), "p1", "gus");
    expect(join(room, "p1", "Gus").players).toEqual({ p1: { name: "Gus" } });
  });

  it("lets someone join a room the database returned without players", () => {
    const room = { code: "FROG", screen: "lobby" } as Room;
    expect(join(room, "p1", "Gus").players).toEqual({ p1: { name: "Gus" } });
  });

  it("rejects joining after the game has started", () => {
    const room: Room = { ...createRoom("FROG"), screen: "teams" };
    expect(joinRoom(room, "p1", "Marcel")).toEqual({ ok: false, error: "game_started" });
  });
});

describe("withPlayers", () => {
  it("fills in players when the database left them out", () => {
    expect(withPlayers({ code: "FROG", screen: "lobby" } as Room)).toEqual(createRoom("FROG"));
  });

  it("keeps the players a room has", () => {
    const room = join(createRoom("FROG"), "p1", "Gus");
    expect(withPlayers(room)).toEqual(room);
  });
});
