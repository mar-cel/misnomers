let audio: AudioContext | undefined;

/** Call from a tap. Browsers block sound until the user has tapped something. */
export function unlockSound() {
  if (typeof AudioContext === "undefined") return; // Not in tests.
  audio ??= new AudioContext();
  void audio.resume();
}

/** Two short beeps. Silent if this phone never called unlockSound. */
export function playTimeUp() {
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
