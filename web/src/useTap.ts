import { useState } from "react";
import { CONNECTION_ERROR } from "./roomService";

/** Runs a tap's request and tracks it, like isLoading and error in a ViewModel. */
export function useTap() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function send(request: () => Promise<void>) {
    setBusy(true);
    setError(undefined);
    try {
      await request();
    } catch {
      setError(CONNECTION_ERROR);
    }
    setBusy(false);
  }

  return { busy, error, send };
}
