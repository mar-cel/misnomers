import {
  createRoom as newRoom,
  joinRoom as addPlayer,
  type JoinResult,
  type Lobby,
  type Room,
  submitCards as saveCards,
  type Card,
  type CardsError,
  withPlayers,
} from "@misnomers/shared";
import { initializeApp } from "firebase-admin/app";
import { getDatabase } from "firebase-admin/database";
import { setGlobalOptions } from "firebase-functions";
import { type CallableRequest, HttpsError, onCall } from "firebase-functions/https";
import { randomCode } from "./codes";

initializeApp();
setGlobalOptions({ maxInstances: 10 }); // Caps the bill if something goes wrong.

const CODE_ATTEMPTS = 20;

const gameRef = (code: string) => getDatabase().ref(`games/${code}`);
const roomRef = (code: string) => gameRef(code).child("room");

/** Creates an empty room and returns its code. */
export const createRoom = onCall(async (request): Promise<string> => {
  requirePlayerId(request);
  for (let attempt = 0; attempt < CODE_ATTEMPTS; attempt++) {
    const code = randomCode();
    // Returning undefined cancels, so a code that's in use is never overwritten.
    const { committed } = await roomRef(code).transaction((saved: Room | null) =>
      saved === null ? newRoom(code) : undefined,
    );
    if (committed) return code;
  }
  throw new HttpsError("resource-exhausted", "No free game code found.");
});

/** Adds the caller to a room, or says why they can't join. */
export const joinRoom = onCall(async (request): Promise<JoinResult> => {
  const playerId = requirePlayerId(request);
  const code = requireCode(request);
  const { name } = request.data;
  if (typeof name !== "string") throw new HttpsError("invalid-argument", "Expected a name.");

  let result: JoinResult | undefined;
  await roomRef(code).transaction((saved: Room | null) => {
    // The first run sees null before the real data loads. Returning null makes it run again.
    if (saved === null) return null;
    result = addPlayer(withPlayers(saved), playerId, name);
    return result.ok ? result.room : undefined;
  });
  if (!result) throw new HttpsError("not-found", `No room ${code}.`);
  return result;
});

/** Saves the caller's cards and marks them done, together or not at all. */
export const submitCards = onCall(async (request): Promise<{ ok: true } | { ok: false; error: CardsError }> => {
  const playerId = requirePlayerId(request);
  const code = requireCode(request);
  const { cards } = request.data;
  if (!isCardList(cards)) throw new HttpsError("invalid-argument", "Expected a list of cards.");

  let result: ReturnType<typeof saveCards> | undefined;
  await gameRef(code).transaction((saved: Lobby | null) => {
    if (saved === null) return null;
    result = saveCards({ ...saved, room: withPlayers(saved.room) }, playerId, cards);
    return result.ok ? result.lobby : undefined;
  });
  if (!result) throw new HttpsError("not-found", `No room ${code}.`);
  // The lobby holds everyone's cards, so never send it back.
  return result.ok ? { ok: true } : result;
});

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
