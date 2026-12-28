import {
  changeSettings as saveSettings,
  createRoom as newRoom,
  DEFAULT_GROUP_SIZE,
  endTurn as reportTimeUp,
  type Game,
  type GameError,
  type GameResult,
  gotIt as scoreCard,
  joinRoom as addPlayer,
  answerRequest as saveAnswer,
  cancelRequest as dropRequest,
  requestToJoin,
  settleRequests,
  type JoinAnswer,
  type Lobby,
  type NewEvent,
  playAgain as backToLobby,
  type PlayerId,
  recordEvent,
  recordVotes,
  removePlayer as takeOut,
  type RemoveResult,
  type Room,
  skipCard as passCard,
  skipPlayer as passOver,
  startFromLobby,
  startRecord,
  startTurn as beginTurn,
  submitCards as saveCards,
  saveCard as saveOneCard,
  type SaveCardResult,
  addDescription,
  allCards,
  giveAiCardBack,
  MAX_AI_CARDS,
  takeAiCard,
  type WrittenCard,
  isAnimal,
  nameTeam as saveTeamName,
  cancelVeto as dropVeto,
  castVote as saveVote,
  endVote as reportVoteOver,
  editTeamName as holdTeamName,
  claimCard as askForPoint,
  vetoCard as disputeCard,
  shuffleTeams as mixTeams,
  undoTap as takeBackTap,
  deleteCards as dropCards,
  takeSeatBack as giveSeat,
  type Card,
  type CardsRejected,
  isSameTitle,
  MAX_TITLE_LENGTH,
  isTitleLength,
  type SettingsChange,
  type SettingsError,
  withPlayers,
} from "@misnomers/shared";
import { initializeApp } from "firebase-admin/app";
import { getDatabase } from "firebase-admin/database";
import { setGlobalOptions } from "firebase-functions";
import { type CallableRequest, HttpsError, onCall } from "firebase-functions/https";
import { onSchedule } from "firebase-functions/scheduler";
import { AI_SECRETS, describeCard, findNearDuplicates, writeCard as askForCard } from "./ai";
import { randomCode } from "./codes";
import { newGameId, trySaveHistory } from "./history";
import { closeOldRooms, deleteOldGames } from "./oldRooms";

initializeApp();
setGlobalOptions({ maxInstances: 10 }); // Caps the bill if something goes wrong.

const CODE_ATTEMPTS = 20;

const gameRef = (code: string) => getDatabase().ref(`games/${code}`);
const roomRef = (code: string) => gameRef(code).child("room");

/** Marks a room as just used. Every save of a room goes through this, so rooms in use are never closed. */
const active = <T extends Partial<Lobby | Game>>(saved: T): T => ({ ...saved, lastActive: Date.now() });

/** Creates an empty room and returns its code. */
export const createRoom = onCall(async (request): Promise<string> => {
  requirePlayerId(request);
  const groupSize: unknown = request.data?.groupSize ?? DEFAULT_GROUP_SIZE;
  if (typeof groupSize !== "number" || !(groupSize >= 1 && groupSize <= 100)) {
    throw new HttpsError("invalid-argument", "Expected a number of people.");
  }
  const maxTitleLength: unknown = request.data?.maxTitleLength; // Optional. An older page doesn't send it.
  if (maxTitleLength !== undefined && !isTitleLength(maxTitleLength)) {
    throw new HttpsError("invalid-argument", "Expected a number of characters.");
  }
  for (let attempt = 0; attempt < CODE_ATTEMPTS; attempt++) {
    const code = randomCode();
    // Returning undefined cancels, so a code that's in use is never overwritten.
    const { committed } = await gameRef(code).transaction((saved: Lobby | Game | null) =>
      saved === null ? active({ room: newRoom(code, groupSize, maxTitleLength) }) : undefined,
    );
    if (committed) return code;
  }
  throw new HttpsError("resource-exhausted", "No free game code found.");
});

/**
 * Adds the caller to a room, or says why they can't join. With `ask`, a game that has started
 * gets a request that its players can accept. Older pages don't send that.
 */
export const joinRoom = onCall(async (request): Promise<JoinAnswer> => {
  const playerId = requirePlayerId(request);
  const code = requireCode(request);
  const { name, seatKey, ask } = request.data;
  if (typeof name !== "string") throw new HttpsError("invalid-argument", "Expected a name.");
  // Optional, so a page opened before this existed can still join.
  if (seatKey !== undefined && !isSeatKey(seatKey)) throw new HttpsError("invalid-argument", "Expected a key.");

  const now = Date.now();
  let result: JoinAnswer | undefined;
  await gameRef(code).transaction((saved: Lobby | Game | null) => {
    // The first run sees null before the real data loads. Returning null makes it run again.
    if (saved === null) return null;
    const seatKeys = seatKey ? { ...saved.seatKeys, [playerId]: seatKey } : (saved.seatKeys ?? {});
    if (ask === true && saved.room.screen !== "lobby") {
      const asked = requestToJoin({ ...saved, room: withPlayers(saved.room) } as Game, playerId, name, now);
      result = asked;
      return asked.ok ? active({ ...asked.game, seatKeys }) : undefined;
    }
    const joined = addPlayer(withPlayers(saved.room as Room), playerId, name);
    result = joined;
    return joined.ok ? active({ ...saved, room: joined.room, seatKeys } as Lobby) : undefined;
  });
  if (!result) throw new HttpsError("not-found", `No room ${code}.`);
  // The game holds the deck, so never send it back.
  return result.ok ? { ok: true } : result;
});

/** Gives a phone that lost its sign-in its old place back, if the key fits. The room shows whether it did. */
export const takeSeatBack = onCall(async (request): Promise<void> => {
  const playerId = requirePlayerId(request);
  const code = requireCode(request);
  const { seatKey } = request.data;
  if (!isSeatKey(seatKey)) throw new HttpsError("invalid-argument", "Expected a key.");

  await gameRef(code).transaction((saved: Lobby | Game | null) => {
    if (saved === null) return null;
    const moved = giveSeat({ ...saved, room: withPlayers(saved.room) } as Lobby | Game, playerId, seatKey);
    return moved ? active(moved) : undefined;
  });
});

/** Adds or changes one of the caller's cards. */
export const saveCard = onCall({ secrets: AI_SECRETS }, async (request): Promise<SaveCardResult> => {
  const playerId = requirePlayerId(request);
  const code = requireCode(request);
  const { card, oldTitle } = request.data;
  if (!isCardList([card])) throw new HttpsError("invalid-argument", "Expected a card.");
  // Firebase sends a missing field as null.
  if (oldTitle != null && typeof oldTitle !== "string") throw new HttpsError("invalid-argument", "Expected a title.");
  const save = (saved: Lobby) =>
    saveOneCard({ ...saved, room: withPlayers(saved.room) }, playerId, card, oldTitle ?? undefined);

  // Before the transaction, because that can run more than once and AI is slow.
  const before: Lobby | null = (await gameRef(code).get()).val();
  if (before && save(before).ok && (await isNearDuplicate(code, before, playerId, card))) {
    return { ok: false, error: "duplicate" };
  }

  let result: ReturnType<typeof saveOneCard> | undefined;
  await gameRef(code).transaction((saved: Lobby | null) => {
    if (saved === null) return null;
    result = save(saved);
    return result.ok ? active(result.lobby) : undefined;
  });
  if (!result) throw new HttpsError("not-found", `No room ${code}.`);
  // The lobby holds everyone's cards, so never send it back.
  return result.ok ? { ok: true } : result;
});

/** Whether AI says someone else already wrote this card in other words. Saved cards have been checked already. */
async function isNearDuplicate(code: string, { room, myCards = {} }: Lobby, playerId: PlayerId, card: Card): Promise<boolean> {
  const { [playerId]: mine = [], ...others } = myCards;
  const { duplicateCheck, aiHelp } = withPlayers(room).settings;
  if (!duplicateCheck || !aiHelp || mine.some((old) => isSameTitle(old.title, card.title))) return false;
  return (await findNearDuplicates(code, [card], Object.values(others).flat())).length > 0;
}

/** Saves all of the caller's cards and marks them done, together or not at all. For debug mode. */
export const submitCards = onCall({ secrets: AI_SECRETS }, async (request): Promise<{ ok: true } | CardsRejected> => {
  const playerId = requirePlayerId(request);
  const code = requireCode(request);
  const { cards } = request.data;
  if (!isCardList(cards)) throw new HttpsError("invalid-argument", "Expected a list of cards.");

  // Before the transaction, because that can run more than once and AI is slow.
  const duplicates = await askAboutDuplicates(code, playerId, cards);
  if (duplicates.length > 0) return { ok: false, error: "duplicate", duplicates };

  let result: ReturnType<typeof saveCards> | undefined;
  await gameRef(code).transaction((saved: Lobby | null) => {
    if (saved === null) return null;
    result = saveCards({ ...saved, room: withPlayers(saved.room) }, playerId, cards);
    return result.ok ? active(result.lobby) : undefined;
  });
  if (!result) throw new HttpsError("not-found", `No room ${code}.`);
  // The lobby holds everyone's cards, so never send it back.
  return result.ok ? { ok: true } : result;
});

/** Places in the list that AI says someone else already wrote in other words. */
async function askAboutDuplicates(code: string, playerId: PlayerId, cards: Card[]): Promise<number[]> {
  const saved: Lobby | null = (await gameRef(code).get()).val();
  if (!saved) return [];
  // If the rules already say no, there's nothing to ask.
  const room = withPlayers(saved.room);
  const { duplicateCheck, aiHelp } = room.settings;
  if (!duplicateCheck || !aiHelp || !saveCards({ ...saved, room }, playerId, cards).ok) return [];

  const { [playerId]: myCards = [], ...others } = saved.myCards ?? {};
  // Cards that were submitted before have been checked already.
  const isNew = (card: Card) => !myCards.some((old) => isSameTitle(old.title, card.title));
  const places = cards.flatMap((card, i) => (isNew(card) ? [i] : []));
  const found = await findNearDuplicates(code, places.map((i) => cards[i]!), Object.values(others).flat());
  return found.map((i) => places[i]!);
}

/** Writes a description for a card and saves it on that card, or returns null if AI has none. */
export const suggestDescription = onCall({ secrets: AI_SECRETS }, async (request): Promise<string | null> => {
  const playerId = requirePlayerId(request);
  const code = requireCode(request);
  const title: unknown = request.data.title;
  if (typeof title !== "string" || title.trim() === "" || title.length > MAX_TITLE_LENGTH) {
    throw new HttpsError("invalid-argument", "Expected a title.");
  }
  // Only for people writing cards, so nobody else can spend the budget.
  const room: Room | null = (await roomRef(code).get()).val();
  if (room?.screen !== "lobby" || !room.players?.[playerId] || !withPlayers(room).settings.aiHelp) return null;
  const description = await describeCard(code, title.trim());
  if (!description) return null;
  // Saved here, so the card gets it even if the phone has moved on.
  await gameRef(code).transaction((saved: Lobby | null) => {
    if (saved === null) return null;
    return addDescription(saved, playerId, title.trim(), description) ?? undefined;
  });
  return description;
});

/** Has AI write a whole card, or returns null if it can't. The phone saves it, so people can change it first. */
export const writeCard = onCall({ secrets: AI_SECRETS }, async (request): Promise<WrittenCard | null> => {
  const playerId = requirePlayerId(request);
  const code = requireCode(request);
  // Counted before asking, so quick taps can't get more than the limit.
  let lobby: Lobby | null | undefined;
  await gameRef(code).transaction((saved: Lobby | null) => {
    if (saved === null) return null;
    lobby = takeAiCard({ ...saved, room: withPlayers(saved.room) }, playerId);
    return lobby ? active(lobby) : undefined;
  });
  if (!lobby) return null;

  const { room } = lobby;
  const card = await askForCard(code, room.settings.maxTitleLength, allCards(lobby));
  if (card) return { card, left: MAX_AI_CARDS - room.players[playerId]!.aiCards! };
  await gameRef(code).transaction((saved: Lobby | null) =>
    saved === null ? null : (giveAiCardBack({ ...saved, room: withPlayers(saved.room) }, playerId) ?? undefined),
  );
  return null;
});

/** Deletes some of the caller's own cards, before the game starts. */
export const deleteCards = onCall(async (request): Promise<void> => {
  const playerId = requirePlayerId(request);
  const code = requireCode(request);
  const titles: unknown = request.data.titles;
  if (!Array.isArray(titles) || !titles.every((title) => typeof title === "string")) {
    throw new HttpsError("invalid-argument", "Expected a list of titles.");
  }

  let found = false;
  await gameRef(code).transaction((saved: Lobby | null) => {
    if (saved === null) return null;
    found = true;
    const result = dropCards({ ...saved, room: withPlayers(saved.room) }, playerId, titles);
    return result.ok ? active(result.lobby) : undefined;
  });
  if (!found) throw new HttpsError("not-found", `No room ${code}.`);
});

/** Changes only the settings that were sent. */
export const changeSettings = onCall(async (request): Promise<{ ok: true } | { ok: false; error: SettingsError }> => {
  const playerId = requirePlayerId(request);
  const code = requireCode(request);
  const change: SettingsChange = request.data.change ?? {}; // The rule checks every value.

  let result: ReturnType<typeof saveSettings> | undefined;
  await gameRef(code).transaction((saved: Lobby | null) => {
    if (saved === null) return null;
    result = saveSettings({ ...saved, room: withPlayers(saved.room) }, playerId, change);
    return result.ok ? active(result.lobby) : undefined;
  });
  if (!result) throw new HttpsError("not-found", `No room ${code}.`);
  return result.ok ? { ok: true } : result;
});

/** Turns the lobby into a game. */
export const startGame = onCall((request) => {
  const shortTurns = request.data?.shortTurns === true;
  const withoutIds: unknown = request.data?.withoutIds ?? [];
  if (!Array.isArray(withoutIds) || !withoutIds.every((id) => typeof id === "string")) {
    throw new HttpsError("invalid-argument", "Expected a list of players.");
  }
  const isDebug = shortTurns || request.data?.debug === true;
  const gameId = newGameId();
  return play(request, (saved, playerId, now) => {
    const result = startFromLobby(saved as Lobby, playerId, Math.random, { shortTurns, withoutIds });
    if (!result.ok || isDebug) return result; // Debug games stay out of the history.
    return { ok: true, game: startRecord(result.game, saved as Lobby, gameId, now) };
  });
});

export const startTurn = onCall((request) =>
  play(request, (saved, playerId, now) => beginTurn(saved as Game, playerId, now), { type: "start_turn" }),
);

export const gotIt = onCall((request) => {
  const step = requireStep(request);
  return play(
    request,
    (saved, playerId, now) => scoreCard(saved as Game, playerId, step, now, Math.random),
    { type: "got_it" },
  );
});

export const skipCard = onCall((request) => {
  const step = requireStep(request);
  return play(request, (saved, playerId, now) => passCard(saved as Game, playerId, step, now), { type: "skip" });
});

/** Takes back the caller's last Got it or Skip. */
export const undoTap = onCall((request) => {
  const step = requireStep(request);
  return play(request, (saved, playerId, now) => takeBackTap(saved as Game, playerId, step, now), { type: "undo" });
});

/** Asks for a vote on a card the caller skipped in their last turn. */
export const setScored = onCall((request) => {
  const cardId = requireCardId(request);
  return play(request, (saved, playerId, now) => askForPoint(saved as Game, playerId, cardId, now));
});

/** Asks for a vote on a card that was just guessed. */
export const vetoCard = onCall((request) => {
  const cardId = requireCardId(request);
  return play(request, (saved, playerId, now) => disputeCard(saved as Game, playerId, cardId, now));
});

/** Calls off a vote the caller asked for, as long as nobody else has voted on that card. */
export const cancelVeto = onCall((request) => {
  const cardId = requireCardId(request);
  return play(request, (saved, playerId) => dropVeto(saved as Game, playerId, cardId, Math.random));
});

export const castVote = onCall((request) => {
  const cardId = requireCardId(request);
  const { vote } = request.data;
  if (vote !== "keep" && vote !== "veto") throw new HttpsError("invalid-argument", "Expected a vote.");
  return play(request, (saved, playerId, now) => saveVote(saved as Game, playerId, cardId, vote, now, Math.random));
});

export const endVote = onCall((request) =>
  play(request, (saved, playerId, now) => reportVoteOver(saved as Game, playerId, now, Math.random)),
);

export const endTurn = onCall((request) =>
  play(request, (saved, playerId, now) => reportTimeUp(saved as Game, playerId, now), { type: "end_turn" }),
);

/** New random teams, until the first turn starts. */
export const shuffleTeams = onCall((request) =>
  play(request, (saved, playerId) => mixTeams(saved as Game, playerId, Math.random)),
);

/** Keeps teammates out while the caller types a name, or lets them back in. */
export const editTeamName = onCall((request) => {
  const { editing } = request.data ?? {};
  if (typeof editing !== "boolean") throw new HttpsError("invalid-argument", "Expected true or false.");
  return play(request, (saved, playerId, now) => holdTeamName(saved as Game, playerId, editing, now));
});

/** Names the caller's team, unless a teammate is typing. */
export const nameTeam = onCall((request) => {
  const { name, animal } = request.data ?? {};
  if (typeof name !== "string") throw new HttpsError("invalid-argument", "Expected a name.");
  if (animal != null && !isAnimal(animal)) throw new HttpsError("invalid-argument", "Expected an animal.");
  return play(request, (saved, playerId, now) => saveTeamName(saved as Game, playerId, name, now, animal ?? undefined));
});

export const skipPlayer = onCall((request) => {
  const { missingId } = request.data ?? {};
  if (typeof missingId !== "string") throw new HttpsError("invalid-argument", "Expected a player.");
  return play(request, (saved, playerId) => passOver(saved as Game, playerId, missingId), { type: "skip_player" });
});

/** Lets someone join a game that has started, or hides their request on the caller's phone. */
export const answerRequest = onCall((request) => {
  const { requesterId, accept } = request.data ?? {};
  if (typeof requesterId !== "string") throw new HttpsError("invalid-argument", "Expected a player.");
  if (typeof accept !== "boolean") throw new HttpsError("invalid-argument", "Expected true or false.");
  return play(request, (saved, playerId) => saveAnswer(saved as Game, playerId, requesterId, accept));
});

/** Takes back the caller's own request to join. */
export const cancelRequest = onCall((request) =>
  play(request, (saved, playerId) => dropRequest(saved as Game, playerId)),
);

/** Takes a finished game back to the lobby for another one. */
export const playAgain = onCall(async (request): Promise<TapResult> => {
  const playerId = requirePlayerId(request);
  const code = requireCode(request);

  let result: ReturnType<typeof backToLobby> | undefined;
  let finished: Game | undefined;
  await gameRef(code).transaction((saved: Game | null) => {
    if (saved === null) return null;
    finished = saved;
    result = backToLobby({ ...saved, room: withPlayers(saved.room) }, playerId);
    return result.ok ? active(result.lobby) : undefined;
  });
  if (!result) throw new HttpsError("not-found", `No room ${code}.`);
  if (result.ok) await trySaveHistory(finished!); // The room no longer has it.
  return result.ok ? { ok: true } : result;
});

/** Takes someone out of the lobby or the game. */
export const removePlayer = onCall(async (request): Promise<TapResult> => {
  const playerId = requirePlayerId(request);
  const code = requireCode(request);
  const { removedId } = request.data;
  if (typeof removedId !== "string") throw new HttpsError("invalid-argument", "Expected a player.");

  const now = Date.now();
  let result: RemoveResult | undefined;
  await gameRef(code).transaction((saved: Lobby | Game | null) => {
    if (saved === null) return null;
    result = takeOut({ ...saved, room: withPlayers(saved.room) } as Lobby | Game, playerId, removedId);
    if (!result.ok) return undefined;
    // A lobby has no record, so it stays as it is.
    const event = { type: "remove_player" as const, player: removedId };
    return active(settleRequests(recordEvent(saved as Game, result.saved as Game, event, now), now, Math.random));
  });
  if (!result) throw new HttpsError("not-found", `No room ${code}.`);
  return result.ok ? { ok: true } : result;
});

/** Frees the codes of rooms nobody uses anymore. Like a periodic WorkManager job, but on the server. */
export const cleanUpRooms = onSchedule("every 1 hours", async () => {
  await closeOldRooms(Date.now());
  await deleteOldGames(Date.now());
});

type TapResult = { ok: true } | { ok: false; error: GameError };

/**
 * Loads the game, applies one rule and saves the result, all as one transaction.
 * Every rule checks the screen first, so a lobby or a game is safe to pass to any of them.
 * Pass an event for everything that belongs in the game's history.
 */
async function play(
  request: CallableRequest,
  rule: (saved: Lobby | Game, playerId: PlayerId, now: number) => GameResult,
  event?: NewEvent,
): Promise<TapResult> {
  const playerId = requirePlayerId(request);
  const code = requireCode(request);
  const now = Date.now(); // When the tap arrived, so a slow save can't make it late.

  let result: GameResult | undefined;
  await gameRef(code).transaction((saved: Lobby | Game | null) => {
    if (saved === null) return null;
    result = rule({ ...saved, room: withPlayers(saved.room) } as Lobby | Game, playerId, now);
    if (!result.ok) return undefined;
    const recorded = event ? recordEvent(saved as Game, result.game, event, now) : result.game;
    // Whichever tap ends a vote, its result belongs in the history too.
    const voted = recordVotes(saved as Game, recorded, now);
    // Whatever ends the turn or the vote also lets accepted people in.
    result = { ok: true, game: settleRequests(voted, now, Math.random) };
    return active(result.game);
  });
  if (!result) throw new HttpsError("not-found", `No room ${code}.`);
  // During a turn every tap would be too often, and the end of the turn saves them all.
  if (result.ok && result.game.room.screen !== "turn") await trySaveHistory(result.game);
  // The game holds the deck, so never send it back.
  return result.ok ? { ok: true } : result;
}

function requireStep(request: CallableRequest): number {
  const step: unknown = request.data?.step;
  if (typeof step !== "number") throw new HttpsError("invalid-argument", "Expected a step.");
  return step;
}

/** Becomes a key in the database, so check it strictly. */
function requireCardId(request: CallableRequest): string {
  const cardId: unknown = request.data?.cardId;
  if (typeof cardId !== "string" || !/^c\d+$/.test(cardId)) {
    throw new HttpsError("invalid-argument", "Expected a card.");
  }
  return cardId;
}

/** Made by the phone: 16 random bytes in hex. */
function isSeatKey(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{32}$/.test(value);
}

function isCardList(value: unknown): value is Card[] {
  return (
    Array.isArray(value) &&
    value.every(
      (entry) =>
        typeof entry?.title === "string" &&
        (entry.description === undefined || typeof entry.description === "string"),
    )
  );
}

/** The code becomes part of a database path, so check it strictly. */
function requireCode(request: CallableRequest): string {
  const code: unknown = request.data?.code;
  if (typeof code !== "string" || !/^[A-Z]{4}$/.test(code)) {
    throw new HttpsError("invalid-argument", "Expected a 4-letter code.");
  }
  return code;
}

/** The ID comes from the verified sign-in token, never from the request data. */
function requirePlayerId(request: CallableRequest): string {
  if (!request.auth) throw new HttpsError("unauthenticated", "Sign in first.");
  return request.auth.uid;
}
