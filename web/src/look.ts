// Light or dark, saved on this phone only. "phone" follows the phone's setting, like MODE_NIGHT_FOLLOW_SYSTEM.
export type Look = "phone" | "light" | "dark";

const KEY = "look";
const DARK_PHONE = "(prefers-color-scheme: dark)";

let current: Look = "phone"; // also works where storage is refused

export function getLook(): Look {
  try {
    const saved = localStorage.getItem(KEY);
    current = saved === "light" || saved === "dark" ? saved : "phone";
  } catch {
    // Some private windows refuse storage.
  }
  return current;
}

export function setLook(look: Look) {
  current = look;
  try {
    if (look === "phone") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, look);
  } catch {
    // It still applies until the page is closed.
  }
  applyLook();
}

/** Call once when the page opens. Later changes to the phone's setting apply right away. */
export function startLook() {
  applyLook();
  // Safari before 14 has no addEventListener here. It picks up the change on the next visit.
  matchMedia(DARK_PHONE).addEventListener?.("change", applyLook);
}

/** index.html does the same before the first paint, so a dark page never flashes white. */
function applyLook() {
  const look = getLook();
  const isDark = look === "dark" || (look === "phone" && matchMedia(DARK_PHONE).matches);
  const page = document.documentElement;
  page.dataset.look = isDark ? "dark" : "light";
  // Colors the browser's own bar, like the status bar color.
  const color = getComputedStyle(page).getPropertyValue("--page").trim();
  if (color) document.querySelector('meta[name="theme-color"]')?.setAttribute("content", color);
}
