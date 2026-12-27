import { type CSSProperties, useEffect, useState } from "react";
import { playConfettiSound, playSlimeSound } from "./resultSounds";
import { readyAudio } from "./turnOverAlert";

const PIECES = 80;

/** For the winners. Falls once, behind the page's cards and texts. */
export function Confetti() {
  const [pieces] = useState(() => Array.from({ length: PIECES }, randomPiece));
  useSound(playConfettiSound);
  return <div className="effect confetti" aria-hidden="true">{pieces.map((style, i) => <i key={i} style={style} />)}</div>;
}

/** Once, when the effect starts. Silent until the first tap, like the beeps. */
function useSound(play: (audio: AudioContext) => void) {
  useEffect(() => {
    const audio = readyAudio();
    if (audio) play(audio);
  }, [play]);
}

function randomPiece(): CSSProperties {
  const between = (low: number, high: number) => low + Math.random() * (high - low);
  return {
    left: `${between(0, 100)}%`,
    animationDelay: `${between(0, 1.2)}s`,
    animationDuration: `${between(2, 3.5)}s`,
    "--drift": `${between(-60, 60)}px`,
    "--turn": `${between(-900, 900)}deg`,
  } as CSSProperties;
}

// How far each drip hangs down, from left to right, in a drawing 200 high.
const BACK_DRIPS = [120, 60, 185, 90, 140, 70, 170, 100];
const FRONT_DRIPS = [70, 150, 50, 110, 40, 130, 60, 90, 45];

/** For the losers. Drips from the top once, behind the page's cards and texts, and goes back up. */
export function Slime() {
  useSound(playSlimeSound);
  return (
    <div className="effect slime" aria-hidden="true">
      <svg viewBox="0 0 400 200" preserveAspectRatio="none"><path d={drips(BACK_DRIPS)} /></svg>
      <svg viewBox="0 0 400 200" preserveAspectRatio="none"><path d={drips(FRONT_DRIPS)} /></svg>
    </div>
  );
}

/** Round-ended drips, with a round gap between each two. */
function drips(lengths: number[]): string {
  const width = 400 / lengths.length;
  const [drip, gap] = [width * 0.6, width * 0.4];
  const top = 26;
  const path = lengths.map((length) =>
    `V${length - drip / 2} a${drip / 2} ${drip / 2} 0 0 0 ${drip} 0 V${top + gap / 2} a${gap / 2} ${gap / 2} 0 0 1 ${gap} 0`,
  );
  return `M0 0 ${path.join(" ")} V0 Z`;
}
