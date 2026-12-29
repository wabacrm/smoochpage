// Lightweight Web Audio API festive sound synthesizer (zero external audio files needed)

let ctx: AudioContext | null = null;
let bgTimer: number | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

export function playTone(freq: number, dur = 0.16, vol = 0.06, type: OscillatorType = 'sine') {
  const c = getCtx();
  if (!c) return;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, c.currentTime);
  gain.gain.setValueAtTime(vol, c.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start();
  osc.stop(c.currentTime + dur);
}

export function playPop() {
  playTone(520, 0.08, 0.08, 'triangle');
  setTimeout(() => playTone(780, 0.09, 0.05, 'sine'), 30);
}

export function playChime() {
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
    setTimeout(() => playTone(f, 0.35, 0.05, 'sine'), i * 70);
  });
}

export function playBoom() {
  const c = getCtx();
  if (!c) return;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(140, c.currentTime);
  osc.frequency.exponentialRampToValueAtTime(36, c.currentTime + 0.35);
  gain.gain.setValueAtTime(0.09, c.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.38);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start();
  osc.stop(c.currentTime + 0.4);
  setTimeout(() => playTone(980, 0.14, 0.03, 'triangle'), 90);
}

export function playShutter() {
  playTone(880, 0.05, 0.07, 'square');
  setTimeout(() => playTone(320, 0.07, 0.06, 'triangle'), 45);
}

const MELODY = [523.25, 659.25, 783.99, 659.25, 587.33, 739.99, 880.0, 739.99];
let noteIdx = 0;

export function startMusicLoop() {
  stopMusicLoop();
  bgTimer = window.setInterval(() => {
    const f = MELODY[noteIdx % MELODY.length];
    noteIdx += 1;
    playTone(f, 0.55, 0.022, 'sine');
  }, 620);
}

export function stopMusicLoop() {
  if (bgTimer !== null) {
    clearInterval(bgTimer);
    bgTimer = null;
  }
}
