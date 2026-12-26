import { useEffect } from "react";

/** Like FLAG_KEEP_SCREEN_ON. Old browsers and low battery modes can refuse, and the game still works. */
export function useKeepScreenOn(isOn: boolean) {
  useEffect(() => {
    // Missing in old browsers, and on plain http:// addresses such as the local one.
    if (!isOn || !("wakeLock" in navigator)) return;
    let stopped = false;
    let lock: WakeLockSentinel | undefined;

    async function request() {
      if (document.visibilityState !== "visible") return;
      try {
        const granted = await navigator.wakeLock.request("screen");
        // The turn can end while we wait for the answer.
        if (stopped) void granted.release();
        else lock = granted;
      } catch {
        // Refused, so the phone locks as usual.
      }
    }

    void request();
    // The browser drops the lock when you switch apps, so ask again on return.
    document.addEventListener("visibilitychange", request);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", request);
      void lock?.release();
    };
  }, [isOn]);
}
