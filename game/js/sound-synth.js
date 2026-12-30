// sound-synth.js — every sound is synthesised with WebAudio: slide rumble,
// granite clack, brush swish, hog-line buzz and the end-of-end chime.

let audioCtx = null;
let muted = false;
let rumbleNodes = null;

export function setMuted(value) { muted = value; if (muted) stopSlideRumble(); }
export function isMuted() { return muted; }

function ensureContext() {
  if (muted) return null;
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function noiseBuffer(ctx, seconds) {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

export function playStoneClack(strength) {
  const ctx = ensureContext();
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(1900 + strength * 900, t);
  osc.frequency.exponentialRampToValueAtTime(700, t + 0.09);
  gain.gain.setValueAtTime(0.05 + strength * 0.22, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t); osc.stop(t + 0.16);
}

export function startSlideRumble() {
  const ctx = ensureContext();
  if (!ctx || rumbleNodes) return;
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(ctx, 2);
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 420;
  const gain = ctx.createGain(); gain.gain.value = 0.0;
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start();
  rumbleNodes = { source, gain, filter };
}

export function setSlideRumbleLevel(speed, sweeping) {
  if (!rumbleNodes || !audioCtx) return;
  const level = Math.min(0.11, speed * 0.016) + (sweeping ? 0.035 : 0);
  rumbleNodes.gain.gain.setTargetAtTime(level, audioCtx.currentTime, 0.08);
  rumbleNodes.filter.frequency.setTargetAtTime(sweeping ? 1500 : 420, audioCtx.currentTime, 0.08);
}

export function stopSlideRumble() {
  if (!rumbleNodes) return;
  try { rumbleNodes.source.stop(); } catch (e) { /* already stopped */ }
  rumbleNodes = null;
}

export function playBrushSwish() {
  const ctx = ensureContext();
  if (!ctx) return;
  const t = ctx.currentTime;
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(ctx, 0.22);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass'; filter.frequency.value = 2600; filter.Q.value = 0.8;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.06, t + 0.05);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(t);
}

export function playHogBuzz() {
  const ctx = ensureContext();
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'square'; osc.frequency.value = 165;
  gain.gain.setValueAtTime(0.05, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t); osc.stop(t + 0.36);
}

export function playScoreChime(points) {
  const ctx = ensureContext();
  if (!ctx) return;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  for (let i = 0; i < Math.min(notes.length, 1 + points); i++) {
    const t = ctx.currentTime + i * 0.13;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine'; osc.frequency.value = notes[i];
    gain.gain.setValueAtTime(0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t); osc.stop(t + 0.52);
  }
}
