import { useEffect, useState } from "react";
import type { GameService } from "./gameService";

/** Counts down from the saved start time, and reports when time is up. */
export function useSecondsLeft(
  service: GameService,
  startedAt: number | null | undefined,
  seconds: number,
  report: "endTurn" | "endVote" | null,
): number {
  function calculate() {
    const endsAt = (startedAt ?? service.serverNow()) + seconds * 1000;
    const left = Math.ceil((endsAt - service.serverNow()) / 1000);
    return Math.min(Math.max(left, 0), seconds);
  }

  const [secondsLeft, setSecondsLeft] = useState(calculate);

  useEffect(() => {
    // Checks often, so the number changes close to the real second.
    const timer = setInterval(() => setSecondsLeft(calculate()), 200);
    return () => clearInterval(timer);
  }, [service, startedAt, seconds]);

  const isTimeUp = secondsLeft === 0;
  useEffect(() => {
    if (!isTimeUp || !report) return;
    // Repeats until the screen changes, in case a report is lost or a moment early.
    const send = () => void service[report]().catch(() => {});
    send();
    const timer = setInterval(send, 1000);
    return () => clearInterval(timer);
  }, [service, isTimeUp, report]);

  return secondsLeft;
}
