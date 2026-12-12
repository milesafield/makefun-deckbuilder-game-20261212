// Tiny WebAudio synth: every sound is generated, no audio files.
// The context is created lazily on the first user gesture.
let ctx = null;
let muted = false;
function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}
function tone(freq, dur, type = "sine", vol = 0.16, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}
function noise(dur, vol = 0.12, delay = 0) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const gain = ac.createGain();
  gain.gain.value = vol;
  const filter = ac.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 1600;
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start(t0);
}
export const sfx = {
  click: () => tone(660, 0.07, "triangle", 0.1),
  card: () => { noise(0.12, 0.07); tone(520, 0.1, "triangle", 0.09, 780); },
  hit: () => { noise(0.16, 0.18); tone(160, 0.18, "square", 0.1, 70); },
  block: () => tone(240, 0.16, "triangle", 0.14, 180),
  hurt: () => tone(300, 0.22, "sawtooth", 0.1, 130),
  poison: () => tone(900, 0.25, "sine", 0.08, 300),
  coin: () => { tone(1180, 0.09, "square", 0.07); tone(1560, 0.14, "square", 0.07, null, 0.07); },
  heal: () => { tone(523, 0.16, "sine", 0.1); tone(784, 0.22, "sine", 0.1, null, 0.1); },
  power: () => { tone(392, 0.14, "triangle", 0.12); tone(587, 0.14, "triangle", 0.12, null, 0.1); tone(880, 0.24, "triangle", 0.12, null, 0.2); },
  turn: () => tone(440, 0.1, "triangle", 0.08, 330),
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.26, "triangle", 0.13, null, i * 0.13)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.32, "triangle", 0.12, null, i * 0.16)),
  boss: () => { tone(98, 0.5, "sawtooth", 0.14); tone(147, 0.5, "sawtooth", 0.1, null, 0.05); },
};
export function toggleMute() {
  muted = !muted;
  return muted;
}
export function isMuted() { return muted; }
