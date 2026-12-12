// Tiny WebAudio synth: every sound is an oscillator, no audio files.
// The context is created on the first user gesture, as browsers require.
let ctx = null;
let muted = false;

export function wakeAudio() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === "suspended") ctx.resume();
}

export function toggleMute() { muted = !muted; return muted; }
export const isMuted = () => muted;

function tone(freq, dur, type = "sine", gain = 0.12, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  step: () => tone(180 + Math.random() * 40, 0.07, "triangle", 0.045),
  bump: () => tone(90, 0.1, "square", 0.05, 60),
  gem: () => { tone(880, 0.12, "sine", 0.1); tone(1320, 0.18, "sine", 0.08, null, 0.07); },
  key: () => { tone(660, 0.1, "triangle", 0.11); tone(990, 0.16, "triangle", 0.1, null, 0.08); },
  door: () => tone(140, 0.35, "sawtooth", 0.07, 70),
  flask: () => tone(420, 0.25, "sine", 0.1, 760),
  trap: () => tone(520, 0.22, "square", 0.09, 130),
  crumb: () => tone(740, 0.06, "triangle", 0.06),
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.32, "triangle", 0.11, null, i * 0.13)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, "sine", 0.1, null, i * 0.18)),
};
