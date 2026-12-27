import { AI_ON, cancelRequest, changeSettings, createRoom, deleteCards, type Game, type GameRoom, joinRoom, playAgain, type PlayerId, removePlayer, requestToJoin, saveCard, startFromLobby, submitCards, type Lobby, type Room } from "@misnomers/shared";
import { createFakeGame, type FakeGame } from "./fakeGameService";
import type { GameService } from "./gameService";
import type { RoomService } from "./roomService";

const PLAYER_ID = "me";
const CODES = ["MOON", "LAMP", "KITE", "SOUP"];

const GUS_AND_HANA = { p1: { name: "Gus", doneWriting: true }, p2: { name: "Hana" } };

export interface FakeRoomService extends RoomService {
  /** Another player's phone, in a game that has started. */
  phone(code: string, playerId: PlayerId): GameService;
}

/** For tests. Keeps rooms in memory. Starts with room FROG, where Gus is done and Hana is writing, or the given game is on. */
export function createFakeRoomService(players: Room["players"] = GUS_AND_HANA, started?: Game): FakeRoomService {
  const lobbies = new Map<string, Lobby>();
  const games = new Map<string, FakeGame>();
  const watchers = new Map<string, Set<(room: Room | GameRoom) => void>>();

  function save(lobby: Lobby) {
    const { code } = lobby.room;
    lobbies.set(code, lobby);
    watchers.get(code)?.forEach((onChange) => onChange(lobby.room));
  }

  /** Also tells the room's watchers about every change in the game. */
  function open(code: string, game: Game): FakeGame {
    const fake = createFakeGame(game);
    games.set(code, fake);
    fake.phone(PLAYER_ID).watchGame((room) => {
      if (games.get(code) === fake) watchers.get(code)?.forEach((onChange) => onChange(room));
    });
    return fake;
  }

  function find(code: string): Lobby {
    const lobby = lobbies.get(code);
    if (!lobby) throw new Error(`No room ${code}`);
    return lobby;
  }

  const currentRoom = (code: string) =>
    games.get(code)?.current().room ?? lobbies.get(code)?.room ?? null;

  save({ room: { ...createRoom("FROG"), players } });
  if (started) open("FROG", started);

  return {
    playerId: PLAYER_ID,
    hasAi: AI_ON,

    async createRoom(groupSize, maxTitleLength) {
      const code = CODES.find((candidate) => !lobbies.has(candidate));
      if (!code) throw new Error("The fake has run out of codes. Reload the page.");
      save({ room: createRoom(code, groupSize, maxTitleLength) });
      return code;
    },

    async findRoom(code) {
      return currentRoom(code);
    },

    async joinRoom(code, name, ask) {
      const game = games.get(code);
      if (game && ask) {
        const asked = requestToJoin(game.current(), PLAYER_ID, name, Date.now());
        if (asked.ok) await game.save(asked);
        return asked;
      }
      const lobby = find(code);
      const result = joinRoom(lobby.room, PLAYER_ID, name);
      if (result.ok) save({ ...lobby, room: result.room });
      return result;
    },

    async cancelRequest(code) {
      const game = games.get(code)!;
      await game.save(cancelRequest(game.current(), PLAYER_ID));
    },

    async saveCard(code, card, oldTitle) {
      const result = saveCard(find(code), PLAYER_ID, card, oldTitle);
      if (!result.ok) return result;
      save(result.lobby);
      return { ok: true };
    },

    async submitCards(code, cards) {
      const result = submitCards(find(code), PLAYER_ID, cards);
      if (!result.ok) return result;
      save(result.lobby);
      return { ok: true };
    },

    async suggestDescription() {
      return null;
    },

    async writeCard() {
      return null;
    },

    async deleteCards(code, titles) {
      const result = deleteCards(find(code), PLAYER_ID, titles);
      if (result.ok) save(result.lobby);
    },

    async changeSettings(code, change) {
      const result = changeSettings(find(code), PLAYER_ID, change);
      if (result.ok) save(result.lobby);
    },

    async removePlayer(code, removedId) {
      const game = games.get(code);
      if (game) return game.phone(PLAYER_ID).removePlayer(removedId);
      const result = removePlayer(find(code), PLAYER_ID, removedId);
      if (result.ok) save(result.saved as Lobby);
    },

    async myCards(code) {
      return find(code).myCards?.[PLAYER_ID] ?? [];
    },

    watchRoom(code, onChange) {
      const roomWatchers = watchers.get(code) ?? new Set();
      watchers.set(code, roomWatchers.add(onChange));
      const room = currentRoom(code);
      if (room) onChange(room);
      return () => roomWatchers.delete(onChange);
    },

    async startGame(code, options) {
      const result = startFromLobby(find(code), PLAYER_ID, Math.random, options);
      if (!result.ok) return;
      open(code, result.game);
    },

    phone: (code, playerId) => games.get(code)!.phone(playerId),

    openGame: (code) => ({
      ...games.get(code)!.phone(PLAYER_ID),
      async playAgain() {
        const result = playAgain(games.get(code)!.current(), PLAYER_ID);
        if (!result.ok) return;
        games.delete(code);
        save(result.lobby);
      },
    }),
  };
}
