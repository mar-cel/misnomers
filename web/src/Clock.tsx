const URGENT_SECONDS = 10;

export function Clock({ secondsLeft }: { secondsLeft: number }) {
  const minutes = Math.floor(secondsLeft / 60);
  const seconds = String(secondsLeft % 60).padStart(2, "0");
  const className = secondsLeft <= URGENT_SECONDS ? "clock urgent" : "clock";
  return <div role="timer" className={className}>{minutes}:{seconds}</div>;
}
