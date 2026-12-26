import type { Card } from "@misnomers/shared";

/** What someone has typed but not submitted yet, including the card still in the form. */
export interface Draft {
  cards: Card[];
  title: string;
  description: string;
  editing?: number;
}

const key = (code: string) => `draft-${code}`;

// Like SharedPreferences, it survives a refresh. Some private windows refuse it, so every call may fail.

export function loadDraft(code: string): Draft | undefined {
  try {
    return JSON.parse(localStorage.getItem(key(code)) ?? "null") ?? undefined;
  } catch {
    return undefined;
  }
}

export function saveDraft(code: string, draft: Draft) {
  try {
    localStorage.setItem(key(code), JSON.stringify(draft));
  } catch {
    // The cards are still on the screen.
  }
}

export function clearDraft(code: string) {
  try {
    localStorage.removeItem(key(code));
  } catch {
    // Nothing was saved either.
  }
}
