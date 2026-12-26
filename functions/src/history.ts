import { type Game, type GameHistory, type Lobby, toHistory } from "@misnomers/shared";
import { getDatabase } from "firebase-admin/database";
import { logger } from "firebase-functions";

const historyRef = () => getDatabase().ref("history");

/** Made on our side, without asking the database. */
export const newGameId = (): string => historyRef().push().key!;

/**
 * Copies a game's record out of its room, so it survives Play again and the room being deleted.
 * Safe to call at any time, as often as you like. Does nothing for lobbies and games without a record.
 */
export async function saveHistory(saved: Lobby | Game): Promise<void> {
  const history = "deck" in saved ? toHistory(saved) : null;
  if (!history) return;
  await historyRef()
    .child(history.id)
    // Two copies can arrive in the wrong order. Events are only ever added, so more events is newer.
    .transaction((old: GameHistory | null) =>
      (old?.events?.length ?? 0) > history.events.length ? undefined : history,
    );
}

/** During play, the game goes on if this fails. The next copy includes everything again. */
export async function trySaveHistory(saved: Lobby | Game): Promise<void> {
  try {
    await saveHistory(saved);
  } catch (error) {
    logger.error("Couldn't save the game's history", error);
  }
}
