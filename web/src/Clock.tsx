const URGENT_SECONDS = 10;

export function Clock({ secondsLeft }: { secondsLeft: number }) {
  const className = secondsLeft <= URGENT_SECONDS ? "clock urgent" : "clock";
  return <div role="timer" className={className}>{clockText(secondsLeft)}</div>;
}

/** Like 1:05. */
export function clockText(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
