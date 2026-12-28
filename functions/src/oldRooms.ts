import type { Game, Lobby } from "@misnomers/shared";
import { getDatabase } from "firebase-admin/database";
import { saveHistory } from "./history";

export const CLOSE_AFTER_MS = 12 * 60 * 60 * 1000;
export const DELETE_AFTER_MS = 90 * 24 * 60 * 60 * 1000; // counted from closing

/**
 * Closes rooms nobody has used for 12 hours, so their codes can be used again.
 * Each room moves to oldGames, which phones can't read, and stays there for 90 days.
 */
export async function closeOldRooms(now: number): Promise<void> {
  const cutoff = now - CLOSE_AFTER_MS;
  // Rooms without a time sort first, so they're included.
  const found = await getDatabase().ref("games").orderByChild("lastActive").endAt(cutoff).get();
  const rooms: Record<string, Lobby | Game> = found.val() ?? {};

  for (const [code, saved] of Object.entries(rooms)) {
    try {
      if (saved.lastActive === undefined) await startClock(code, now);
      else await moveRoom(code, saved, saved.lastActive);
    } catch (error) {
      console.error(`Couldn't close ${code}, trying again next time`, error);
    }
  }
}

/** Rooms from before we kept a time get their 12 hours from now. */
async function startClock(code: string, now: number) {
  await getDatabase().ref(`games/${code}/lastActive`).transaction((time: number | null) => time ?? now);
}

async function moveRoom(code: string, saved: Lobby | Game, lastActive: number) {
  await saveHistory(saved); // Includes the taps of a turn that never ended.
  // The time makes the key unique, and the same again if this has to be retried.
  const copy = getDatabase().ref(`oldGames/${code}-${lastActive}`);
  await copy.set(saved);

  // Deletes only what was copied. A tap since then changed the time, and the room stays.
  const { committed } = await getDatabase()
    .ref(`games/${code}`)
    .transaction((current: Lobby | Game | null) =>
      current === null || current.lastActive === lastActive ? null : undefined,
    );
  if (committed) console.log(`Closed ${code}`);
  else await copy.remove();
}

/** Deletes closed rooms after 90 days, with their names and cards. The history has neither, so it stays. */
export async function deleteOldGames(now: number): Promise<void> {
  const oldGames = getDatabase().ref("oldGames");
  const cutoff = now - CLOSE_AFTER_MS - DELETE_AFTER_MS;
  // Starting at 0 leaves out anything without a time.
  const found = await oldGames.orderByChild("lastActive").startAt(0).endAt(cutoff).get();
  const keys = Object.keys(found.val() ?? {});
  if (keys.length === 0) return;
  await oldGames.update(Object.fromEntries(keys.map((key) => [key, null])));
  console.log(`Deleted ${keys.length} closed rooms after 90 days`);
}
