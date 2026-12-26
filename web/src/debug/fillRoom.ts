import type { RoomService } from "../roomService";
import { FAKE_NAMES, sampleCards } from "./sampleCards";

export type Connect = (appName: string) => Promise<RoomService>;

/**
 * Each fake player is a real sign-in, so they follow the same rules as everyone else.
 * The browser remembers sign-ins by name, so a refresh gets the same players back.
 */
export function signInPlayers(connect: Connect, count: number): Promise<RoomService[]> {
  return Promise.all(FAKE_NAMES.slice(0, count).map((name) => signIn(connect, `debug-${name}`)));
}

/** Kept for the next game, because Firebase can connect each name only once per page. */
const signedIn = new Map<string, RoomService>();

async function signIn(connect: Connect, appName: string): Promise<RoomService> {
  const phone = signedIn.get(appName) ?? (await connect(appName));
  signedIn.set(appName, phone);
  return phone;
}

/** Everyone joins and submits sample cards. Without a code, it creates the room first. */
export async function fillRoom(phones: RoomService[], existingCode?: string): Promise<string> {
  const code = existingCode ?? (await phones[0]!.createRoom());
  await Promise.all(
    phones.map(async (phone, i) => {
      const joined = await phone.joinRoom(code, FAKE_NAMES[i]!);
      if (!joined.ok) throw new Error(`${FAKE_NAMES[i]} can't join: ${joined.error}`);
      const submitted = await phone.submitCards(code, sampleCards(i));
      if (!submitted.ok) throw new Error(`${FAKE_NAMES[i]} can't submit: ${submitted.error}`);
    }),
  );
  return code;
}
