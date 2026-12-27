import { useEffect, useState } from "react";

const TOAST_MS = 3000;

/** Uses the address the game was opened on, so it also works on another domain. */
export const roomLink = (code: string) => `${location.origin}/#${code}`;

/** Copies a link. `copies` is above 0 while the toast shows, and `failed` is true where copying isn't allowed. */
export function useCopyLink(url: string) {
  const [copies, setCopies] = useState(0);
  const [failed, setFailed] = useState(false);

  // Another tap keeps the toast up longer.
  useEffect(() => {
    if (copies === 0) return;
    const timer = setTimeout(() => setCopies(0), TOAST_MS);
    return () => clearTimeout(timer);
  }, [copies]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopies((count) => count + 1);
      setFailed(false);
    } catch {
      setCopies(0);
      setFailed(true);
    }
  }

  return { copies, failed, copy };
}
