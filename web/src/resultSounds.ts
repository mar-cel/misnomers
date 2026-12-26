const START = 0.5; // after the two beeps at the end of a turn

/** A party popper and four rising notes. Made in code, so there are no sound files. */
export function playConfettiSound(audio: BaseAudioContext) {
  const start = audio.currentTime + START;
  noise(audio, start, 0.15, 2500, 800, 0.5);
  [523, 659, 784, 1047].forEach((pitch, i) => tone(audio, "triangle", start + 0.12 + i * 0.1, i === 3 ? 0.6 : 0.2, pitch, pitch, 0.25));
}

/** A wet splat, then drops that get slower and deeper. */
export function playSlimeSound(audio: BaseAudioContext) {
  const start = audio.currentTime + START;
  noise(audio, start, 0.4, 900, 150, 0.6);
  [0, 0.28, 0.6, 1, 1.5].forEach((delay, i) => tone(audio, "sine", start + 0.2 + delay, 0.22, 190 - i * 18, 420 - i * 55, 0.4));
}

/** Slides from one pitch to the other while it fades out. */
function tone(audio: BaseAudioContext, type: OscillatorType, start: number, seconds: number, from: number, to: number, volume: number) {
  const source = audio.createOscillator();
  source.type = type;
  source.frequency.setValueAtTime(from, start);
  source.frequency.exponentialRampToValueAtTime(to, start + seconds);
  source.connect(fadeOut(audio, start, seconds, volume));
  source.start(start);
  source.stop(start + seconds);
}

/** A hiss that gets duller as it fades out. */
function noise(audio: BaseAudioContext, start: number, seconds: number, from: number, to: number, volume: number) {
  const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * seconds), audio.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  const source = audio.createBufferSource();
  source.buffer = buffer;
  const filter = audio.createBiquadFilter();
  filter.type = "lowpass";
  filter.Q.value = 6;
  filter.frequency.setValueAtTime(from, start);
  filter.frequency.exponentialRampToValueAtTime(to, start + seconds);
  source.connect(filter).connect(fadeOut(audio, start, seconds, volume));
  source.start(start);
}

function fadeOut(audio: BaseAudioContext, start: number, seconds: number, volume: number): GainNode {
  const gain = audio.createGain();
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.01); // no click
  gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
  gain.connect(audio.destination);
  return gain;
}
