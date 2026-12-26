// The key to this phone's place in a room, in case the browser drops the sign-in.
// It's kept twice, because we don't know what else the browser drops along with it:
// in storage, and in this tab's history entry, which survives a reload.

const storageKey = (code: string) => `seat-${code}`;

/** A long random secret. (randomUUID isn't available on the local network address.) */
export function newSeatKey(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function saveSeat(code: string, seatKey: string) {
  try {
    localStorage.setItem(storageKey(code), seatKey);
  } catch {
    // Some private windows refuse storage.
  }
  globalThis.history?.replaceState({ code, seatKey }, "");
}

export function findSeat(code: string): string | undefined {
  try {
    const stored = localStorage.getItem(storageKey(code));
    if (stored) return stored;
  } catch {
    // Try the history entry.
  }
  const state = globalThis.history?.state;
  return state?.code === code ? state.seatKey : undefined;
}
