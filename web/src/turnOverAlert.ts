import { useEffect } from "react";

let audio: AudioContext | undefined;

/** Browsers block sound until the user has tapped something, so any tap in the app turns it on. */
export function useSoundUnlock() {
  useEffect(() => {
    document.addEventListener("click", unlockSound, { capture: true });
    return () => document.removeEventListener("click", unlockSound, { capture: true });
  }, []);
}

function unlockSound() {
  if (typeof AudioContext === "undefined") return; // Not in tests.
  audio ??= new AudioContext();
  // iPhones pause it when you switch apps, so every tap asks again.
  if (audio.state !== "running") void audio.resume();
}

/** Undefined while sound is off. A sound started then would wait and play on a later tap. */
export function readyAudio(): AudioContext | undefined {
  return audio?.state === "running" ? audio : undefined;
}

/** Two short beeps and buzzes. iPhones can't vibrate from a website, and stay silent in silent mode. */
export function alertTurnOver() {
  navigator.vibrate?.([300, 100, 300]);
  const audio = readyAudio();
  if (!audio) return;
  for (const delay of [0, 0.25]) {
    const beep = audio.createOscillator();
    const volume = audio.createGain();
    beep.frequency.value = 660;
    volume.gain.value = 0.3;
    beep.connect(volume).connect(audio.destination);
    beep.start(audio.currentTime + delay);
    beep.stop(audio.currentTime + delay + 0.18);
  }
}
