import type { GameRoom } from "@misnomers/shared";
import { useEffect, useState } from "react";
import type { GameService } from "./gameService";

/** Counts down from the saved start time, and reports when time is up. */
export function useSecondsLeft(service: GameService, room: GameRoom): number {
  const { startedAt } = room.turn;
  const { turnSeconds } = room.settings;

  function calculate() {
    const endsAt = (startedAt ?? service.serverNow()) + turnSeconds * 1000;
    const seconds = Math.ceil((endsAt - service.serverNow()) / 1000);
    return Math.min(Math.max(seconds, 0), turnSeconds);
  }

  const [secondsLeft, setSecondsLeft] = useState(calculate);

  useEffect(() => {
    // Checks often, so the number changes close to the real second.
    const timer = setInterval(() => setSecondsLeft(calculate()), 200);
    return () => clearInterval(timer);
  }, [service, startedAt, turnSeconds]);

  const isTimeUp = secondsLeft === 0;
  useEffect(() => {
    if (!isTimeUp) return;
    // Repeats until the screen changes, in case a report is lost or a moment early.
    const report = () => void service.endTurn().catch(() => {});
    report();
    const timer = setInterval(report, 1000);
    return () => clearInterval(timer);
  }, [service, isTimeUp]);

  return secondsLeft;
}
