// Gesture-unlocked audio engine. Nothing plays until unlock() runs inside a user gesture.
// Music and SFX are independent; every failure falls back to silence without blocking the UI.

/** System audio ships once at the package root (media/audio), next to dist/, as the package contract requires. */
const MEDIA = '../media/audio/';
export const MUSIC = {
  party: { id: 'party-music-box', src: MEDIA + 'music/party-music-box.mp3', volume: 0.42 },
  letter: { id: 'letter-lullaby', src: MEDIA + 'music/letter-lullaby.mp3', volume: 0.36 },
} as const;
export type MusicKey = keyof typeof MUSIC;

export const SFX = {
  giftPop: { src: MEDIA + 'sfx/gift-pop.mp3', volume: 0.5, cooldownMs: 400 },
  switchClick: { src: MEDIA + 'sfx/switch-click.mp3', volume: 0.55, cooldownMs: 300 },
  lightSwell: { src: MEDIA + 'sfx/light-swell.mp3', volume: 0.4, cooldownMs: 800 },
  cakeSlice: { src: MEDIA + 'sfx/cake-slice.mp3', volume: 0.5, cooldownMs: 500 },
  confetti: { src: MEDIA + 'sfx/confetti-pop.mp3', volume: 0.42, cooldownMs: 600 },
  candlePuff: { src: MEDIA + 'sfx/candle-puff.mp3', volume: 0.45, cooldownMs: 120 },
  wishChime: { src: MEDIA + 'sfx/wish-chime.mp3', volume: 0.45, cooldownMs: 900 },
  polaroid: { src: MEDIA + 'sfx/polaroid-flip.mp3', volume: 0.4, cooldownMs: 200 },
} as const;
export type SfxKey = keyof typeof SFX;

/** Music level per scene (multiplied by track volume). 0 = silent/ducked. */
export const SCENE_MUSIC: Record<string, { track: MusicKey; level: number }> = {
  gift: { track: 'party', level: 1 },
  darkroom: { track: 'party', level: 0.25 },
  banner: { track: 'party', level: 1 },
  cake: { track: 'party', level: 1 },
  wish: { track: 'party', level: 0.6 },
  memories: { track: 'party', level: 0.9 },
  letter: { track: 'letter', level: 1 },
  finale: { track: 'party', level: 1 },
};

const MAX_SFX = 3;
const PREF_KEY = 'lob_sound_prefs_v1';

export interface SoundPrefs {
  music: boolean;
  sfx: boolean;
  volume: number; // 0..1 master
}

function loadPrefs(): SoundPrefs {
  try {
    const raw = localStorage.getItem(PREF_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<SoundPrefs>;
      return {
        music: p.music !== false,
        sfx: p.sfx !== false,
        volume: typeof p.volume === 'number' ? Math.min(1, Math.max(0, p.volume)) : 0.7,
      };
    }
  } catch {
    /* storage unavailable */
  }
  return { music: true, sfx: true, volume: 0.7 };
}

type Listener = () => void;

class AudioEngine {
  prefs: SoundPrefs = loadPrefs();
  unlocked = false;
  failed = false;
  private tracks = new Map<MusicKey, HTMLAudioElement>();
  private current: MusicKey | null = null;
  private sceneLevel = 1;
  private lastSfx = new Map<SfxKey, number>();
  private activeSfx = 0;
  private fades = new Map<HTMLAudioElement, number>();
  private listeners = new Set<Listener>();
  private hiddenPaused = false;

  constructor() {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) this.pauseAll(true);
        else if (this.hiddenPaused) this.resume();
      });
    }
  }

  subscribe(fn: Listener) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    this.listeners.forEach((l) => l());
  }

  private save() {
    try {
      localStorage.setItem(PREF_KEY, JSON.stringify(this.prefs));
    } catch {
      /* ignore */
    }
  }

  private track(key: MusicKey): HTMLAudioElement | null {
    if (this.tracks.has(key)) return this.tracks.get(key)!;
    try {
      const a = new Audio(MUSIC[key].src);
      a.loop = true;
      a.preload = 'auto';
      a.volume = 0;
      a.addEventListener('error', () => {
        this.failed = true;
        this.emit();
      });
      this.tracks.set(key, a);
      return a;
    } catch {
      this.failed = true;
      return null;
    }
  }

  /** Must be called synchronously inside a click/tap/keydown handler. */
  unlock(scene: string) {
    if (this.unlocked) return;
    this.unlocked = true;
    const target = SCENE_MUSIC[scene] ?? SCENE_MUSIC.gift;
    // Start (muted level) inside the gesture so mobile browsers allow later volume changes.
    for (const key of Object.keys(MUSIC) as MusicKey[]) {
      const a = this.track(key);
      if (!a) continue;
      if (key === target.track) {
        a.play().catch(() => {
          this.failed = true;
          this.emit();
        });
      }
    }
    this.current = target.track;
    this.sceneLevel = target.level;
    this.applyMusic(900);
    this.emit();
  }

  private targetVolume(key: MusicKey) {
    if (!this.prefs.music || key !== this.current) return 0;
    return MUSIC[key].volume * this.sceneLevel * this.prefs.volume;
  }

  private fadeTo(a: HTMLAudioElement, to: number, ms: number, pauseAtZero: boolean) {
    const prev = this.fades.get(a);
    if (prev) cancelAnimationFrame(prev);
    const from = a.volume;
    const start = performance.now();
    const step = (t: number) => {
      const k = ms <= 0 ? 1 : Math.min(1, (t - start) / ms);
      a.volume = Math.max(0, Math.min(1, from + (to - from) * k));
      if (k < 1) this.fades.set(a, requestAnimationFrame(step));
      else {
        this.fades.delete(a);
        if (pauseAtZero && to === 0) a.pause();
      }
    };
    this.fades.set(a, requestAnimationFrame(step));
  }

  private applyMusic(ms: number) {
    if (!this.unlocked) return;
    for (const [key, a] of this.tracks) {
      const vol = this.targetVolume(key);
      if (vol > 0 && a.paused && !document.hidden) a.play().catch(() => undefined);
      this.fadeTo(a, vol, ms, true);
    }
  }

  enterScene(scene: string) {
    const target = SCENE_MUSIC[scene];
    if (!target) return;
    const changed = target.track !== this.current;
    this.current = target.track;
    this.sceneLevel = target.level;
    this.applyMusic(changed ? 1200 : 700);
  }

  play(key: SfxKey) {
    if (!this.unlocked || !this.prefs.sfx || document.hidden) return;
    const now = performance.now();
    const def = SFX[key];
    if (now - (this.lastSfx.get(key) ?? -1e9) < def.cooldownMs) return;
    if (this.activeSfx >= MAX_SFX) return;
    this.lastSfx.set(key, now);
    try {
      const a = new Audio(def.src);
      a.volume = Math.min(1, def.volume * this.prefs.volume);
      this.activeSfx++;
      const done = () => {
        this.activeSfx = Math.max(0, this.activeSfx - 1);
      };
      a.addEventListener('ended', done, { once: true });
      a.addEventListener('error', done, { once: true });
      a.play().catch(done);
    } catch {
      /* silent fallback */
    }
  }

  setPrefs(patch: Partial<SoundPrefs>) {
    this.prefs = { ...this.prefs, ...patch };
    this.save();
    this.applyMusic(400);
    this.emit();
  }

  pauseAll(fromHidden = false) {
    this.hiddenPaused = fromHidden;
    for (const a of this.tracks.values()) a.pause();
  }

  resume() {
    this.hiddenPaused = false;
    this.applyMusic(600);
  }

  restart() {
    for (const a of this.tracks.values()) a.currentTime = 0;
  }

  dispose() {
    for (const a of this.tracks.values()) {
      a.pause();
      a.src = '';
    }
    this.tracks.clear();
    this.unlocked = false;
    this.current = null;
  }
}

export const audio = new AudioEngine();
