/** The card someone is typing. Saved cards come from the server. */
export interface Draft {
  title: string;
  description: string;
  oldTitle?: string; // of the card they're editing
}

const key = (code: string) => `typing-${code}`;

// Like SharedPreferences, it survives a refresh. Some private windows refuse it, so every call may fail.

export function loadDraft(code: string): Draft | undefined {
  try {
    return JSON.parse(localStorage.getItem(key(code)) ?? "null") ?? undefined;
  } catch {
    return undefined;
  }
}

export function saveDraft(code: string, draft: Draft) {
  if (!draft.title && !draft.description) return clearDraft(code);
  try {
    localStorage.setItem(key(code), JSON.stringify(draft));
  } catch {
    // The text is still on the screen.
  }
}

export function clearDraft(code: string) {
  try {
    localStorage.removeItem(key(code));
  } catch {
    // Nothing was saved either.
  }
}
