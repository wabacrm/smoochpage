import { stage } from './funnel';
import LZString from 'lz-string';
import { ApiError, apiRequest } from '../lib/api';
import type {
  CardPayload,
  CardTheme,
  CouplePhotoPalette,
  LanguageMode,
  TemplateKey,
} from '../types/card';

const VALID_TEMPLATES: TemplateKey[] = [
  'sorry',
  'miss',
  'thanks',
  'nystory',
  'bday',
  'love',
  'cheer',
  'loveos',
  'bestie',
  'membook',
  'diwali',
  'dinner',
  'starlight',
  'boardexam',
  'openwhen',
  'photopuzzle',
  'midnightbday',
  'bdaycountdown',
  'missionmanana',
  'bestieworld',
  'dilsefm',
  'littleworld',
  'ourlittleworld',
  'supposedtobehere',
  'makeyourown',
  'oursong',
  'nightoflights',
  'dilsebook',
  'museum3d',
  'christmas3d',
  'newyear3d',
  'dreamybday',
  'album3d',
  'myhero',
];

const VALID_THEMES: CardTheme[] = ['parchment', 'blush', 'midnight', 'matcha', 'indian', 'photo'];
const VALID_LANGS: LanguageMode[] = ['hinglish', 'english'];
const VALID_GIFT_TYPES = ['rose', 'mithai', 'diya', 'teddy', 'jhumka', 'chai'];
const VALID_SONG_HOSTS = new Set([
  'open.spotify.com',
  'spotify.link',
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
]);

export function isSafeHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(value);
}

export function sanitizePalette(pal: unknown): CouplePhotoPalette | undefined {
  if (!pal || typeof pal !== 'object') return undefined;
  const obj = pal as Record<string, unknown>;
  const keys: (keyof CouplePhotoPalette)[] = ['bg', 'card', 'ink', 'mute', 'wine', 'line'];
  const clean = {} as CouplePhotoPalette;
  for (const key of keys) {
    if (!isSafeHexColor(obj[key])) {
      return undefined;
    }
    clean[key] = obj[key] as string;
  }
  return clean;
}

export function isSafeSongUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 300) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' && VALID_SONG_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

function isSafeIsoDate(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function isSafeImageDataUrl(url?: string): boolean {
  if (!url) return false;
  return /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(url);
}

function sanitizeStringArray(value: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .slice(0, maxItems)
    .map((v) => v.trim().slice(0, maxLen));
}

function sanitizePayload(parsed: CardPayload, fallbackTemplate: TemplateKey): CardPayload {
  const safeKey = VALID_TEMPLATES.includes(parsed.k) ? parsed.k : fallbackTemplate;
  const safeTheme = parsed.th && VALID_THEMES.includes(parsed.th) ? parsed.th : 'parchment';
  const safeLang = parsed.lg && VALID_LANGS.includes(parsed.lg) ? parsed.lg : 'hinglish';
  const safePhoto = isSafeImageDataUrl(parsed.p) ? parsed.p : undefined;
  const safePal = sanitizePalette(parsed.pal);
  const safeMemories = Array.isArray(parsed.mem)
    ? parsed.mem
        .filter((m) => m && isSafeImageDataUrl(m.img))
        .slice(0, 8)
        .map((m) => ({ img: m.img, caption: String(m.caption || '').slice(0, 80) }))
    : undefined;

  const clean: CardPayload = {
    k: safeKey,
    t: String(parsed.t || 'Boo Boo').slice(0, 30),
    f: String(parsed.f || 'Buggu').slice(0, 30),
    m: String(parsed.m || '').slice(0, 400),
    s: parsed.s === 'g' ? 'g' : 'b',
    i: String(parsed.i || '').slice(0, 16),
    th: safeTheme,
    lg: safeLang,
    mu: parsed.mu !== false,
  };

  if (parsed.oc) clean.oc = String(parsed.oc).slice(0, 48);
  if (parsed.pq) clean.pq = String(parsed.pq).slice(0, 80);
  if (safePal) clean.pal = safePal;
  if (safePhoto) clean.p = safePhoto;
  if (safeMemories && safeMemories.length > 0) clean.mem = safeMemories;
  if (isSafeIsoDate(parsed.ts)) clean.ts = parsed.ts;
  if (Array.isArray(parsed.cd)) {
    const safeCd = parsed.cd
      .filter((c) => c && typeof c.label === 'string' && c.label.trim() && isSafeIsoDate(c.date))
      .slice(0, 6)
      .map((c) => ({ label: c.label.trim().slice(0, 60), date: c.date }));
    if (safeCd.length > 0) clean.cd = safeCd;
  }
  if (Array.isArray(parsed.gf)) {
    const safeGf = parsed.gf
      .filter((g) => g && VALID_GIFT_TYPES.includes(g.type))
      .slice(0, 8)
      .map((g) => ({ type: g.type, note: String(g.note || '').slice(0, 160) }));
    if (safeGf.length > 0) clean.gf = safeGf;
  }
  if (parsed.pr && typeof parsed.pr === 'object') {
    clean.pr = {
      enabled: Boolean(parsed.pr.enabled),
      message: String(parsed.pr.message || '').slice(0, 200),
    };
  }
  if (parsed.ll && typeof parsed.ll === 'object') {
    const traits = sanitizeStringArray(parsed.ll.traits, 10, 60);
    const outfits = sanitizeStringArray(parsed.ll.outfits, 10, 60);
    const habits = sanitizeStringArray(parsed.ll.habits, 10, 60);
    if (traits.length || outfits.length || habits.length) {
      clean.ll = { traits, outfits, habits };
    }
  }
  if (Array.isArray(parsed.pm)) {
    const safePm = parsed.pm
      .filter((p) => p && typeof p.text === 'string' && p.text.trim())
      .slice(0, 8)
      .map((p) => ({
        text: p.text.trim().slice(0, 160),
        ...(isSafeIsoDate(p.targetDate) ? { targetDate: p.targetDate } : {}),
      }));
    if (safePm.length > 0) clean.pm = safePm;
  }
  if (typeof parsed.po === 'string' && parsed.po.trim()) clean.po = parsed.po.slice(0, 1200);
  if (typeof parsed.pp === 'string' && parsed.pp.trim()) clean.pp = parsed.pp.slice(0, 200);
  if (parsed.rep && typeof parsed.rep === 'object') {
    const thoughts = String(parsed.rep.thoughts || '').slice(0, 500);
    const betterAnswer = String(parsed.rep.betterAnswer || '').slice(0, 500);
    if (thoughts || betterAnswer) {
      clean.rep = {
        thoughts,
        betterAnswer,
        updatedAt: typeof parsed.rep.updatedAt === 'number' ? parsed.rep.updatedAt : 0,
      };
    }
  }
  if (typeof parsed.pb === 'boolean') clean.pb = parsed.pb;
  if (isSafeSongUrl(parsed.song)) clean.song = parsed.song;

  // Never propagate plaintext creator email (`ue`) or plaintext passcode (`pc`)
  // through sanitized recipient payloads (keep legacy `pc` only if decoding old `#m=` link)
  if (typeof parsed.pc === 'string' && parsed.pc.trim()) {
    clean.pc = parsed.pc.trim().slice(0, 32);
  }

  return clean;
}

export function generateShortId(): string {
  return Math.random().toString(36).slice(2, 8);
}

/**
 * Encodes a payload into a URL-safe hash fragment.
 * Always strips sensitive creator email (`ue`) and plaintext passcode (`pc`)
 * so newly generated share/preview URLs never leak private credentials or email.
 */
export function encodePayload(payload: CardPayload): string {
  const safe = sanitizePayload(payload, payload.k);
  const compact: Record<string, unknown> = { ...safe };
  delete compact.pc;
  delete compact.ue;
  if (compact.th === 'parchment') delete compact.th;
  if (compact.lg === 'hinglish') delete compact.lg;
  if (compact.mu === true) delete compact.mu;
  if (!compact.oc) delete compact.oc;
  const json = JSON.stringify(compact);
  return LZString.compressToEncodedURIComponent(json);
}

export function extractCardIdFromHash(hash: string): string | null {
  const clean = hash.replace(/^#/, '');
  const match = clean.match(/^c=([a-z0-9]{5,12})$/);
  return match ? match[1] : null;
}

// Only restore the structured fields returned by card.php after server validation.
// Legacy URL payloads continue through the narrower hash sanitizer.
function serverCard(raw: CardPayload, fallback: TemplateKey, locked = false): CardPayload {
  const clean = sanitizePayload(raw, fallback);
  delete clean.pc;
  // Only the server-validated block matching the current native route is eligible.
  // Do not restore arbitrary extra properties or extend legacy hash decoding.
  if (!locked && raw.k === fallback && Object.hasOwn(raw, fallback)) {
    const block = (raw as unknown as Record<string, unknown>)[fallback];
    if (block && typeof block === 'object' && !Array.isArray(block)) {
      Object.assign(clean, { [fallback]: block });
    }
  }
  return clean;
}

export async function fetchCardFromServer(
  id: string,
  fallbackTemplate: TemplateKey = 'sorry'
): Promise<(CardPayload & { locked?: boolean }) | null> {
  try {
    const res = await fetch(`/api/card.php?id=${encodeURIComponent(id)}`, {
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const raw = (await res.json()) as CardPayload | { locked?: boolean; card?: CardPayload };
    if (raw && 'card' in raw && raw.card && raw.card.k) {
      return {
        ...serverCard(raw.card, fallbackTemplate, Boolean(raw.locked)),
        locked: Boolean(raw.locked),
      };
    }
    const parsed = raw as CardPayload;
    if (parsed && parsed.k) {
      return serverCard(parsed, fallbackTemplate);
    }
    return null;
  } catch {
    return null;
  }
}

export type UnlockCardResult =
  | { ok: true; card: CardPayload }
  | { ok: false; error: string; status: number };

export async function unlockCardOnServer(
  id: string,
  passcode: string,
  fallbackTemplate: TemplateKey = 'sorry'
): Promise<UnlockCardResult> {
  try {
    const res = await fetch('/api/card.php?action=unlock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, passcode }),
    });
    const data = (await res.json().catch(() => null)) as
      | { unlocked?: boolean; card?: CardPayload; error?: string }
      | null;

    if (res.ok && data?.unlocked && data.card && data.card.k) {
      return {
        ok: true,
        card: serverCard(data.card, fallbackTemplate),
      };
    }

    return {
      ok: false,
      status: res.status,
      error: data?.error || (res.status === 401 ? 'Incorrect passcode' : 'Unable to unlock card'),
    };
  } catch {
    return {
      ok: false,
      status: 0,
      error: 'Network error. Please check your connection and try again.',
    };
  }
}

export type SmartShareResult =
  | { ok: true; url: string; id?: string; source: 'server' | 'hash' }
  | { ok: false; code: 'no_credits' | 'unauthorized' | 'server_error'; status: number; error: string };

export type SaveCardOptions = {
  origin?: string;
  editCardId?: string;
};

export async function saveCardAndBuildShareUrl(
  payload: CardPayload,
  originOrOptions?: string | SaveCardOptions
): Promise<SmartShareResult> {
  const defaultOrigin =
    typeof window !== 'undefined' ? window.location.origin : 'https://smoochpage.store';
  let origin = defaultOrigin;
  let editCardId: string | undefined;

  if (typeof originOrOptions === 'string' && originOrOptions.trim() !== '') {
    const trimmed = originOrOptions.trim();
    if (/^https?:\/\//i.test(trimmed)) {
      origin = trimmed.replace(/\/+$/, '');
    } else {
      // Backward compatibility for builders passing `editCardId || undefined` as the 2nd arg
      editCardId = trimmed;
    }
  } else if (originOrOptions && typeof originOrOptions === 'object') {
    if (originOrOptions.origin && /^https?:\/\//i.test(originOrOptions.origin.trim())) {
      origin = originOrOptions.origin.trim().replace(/\/+$/, '');
    }
    if (originOrOptions.editCardId && originOrOptions.editCardId.trim()) {
      editCardId = originOrOptions.editCardId.trim();
    }
  }

  const isUpdate = Boolean(editCardId && /^[a-z0-9]{5,12}$/i.test(editCardId));
  const requestBody: CardPayload = isUpdate ? { ...payload, i: editCardId!.toLowerCase() } : payload;
  const endpoint = isUpdate
    ? `/api/card.php?action=update&id=${encodeURIComponent(editCardId!.toLowerCase())}`
    : '/api/card.php';

  try {
    const data = await apiRequest<{ id?: string; ok?: boolean }>(endpoint, {
      method: isUpdate ? 'PUT' : 'POST',
      auth: true,
      timeoutMs: 45000,
      body: requestBody,
    });
    if (data.ok && data.id) {
      if (!isUpdate) stage('published');
      return {
        ok: true,
        url: `${origin}/${payload.k}/#c=${data.id}`,
        id: data.id,
        source: 'server',
      };
    }
    return {
      ok: false,
      code: 'server_error',
      status: 500,
      error: 'Server did not return a valid card ID.',
    };
  } catch (err) {
    if (err instanceof ApiError) {
      if (err.status === 402 || err.code === 'no_credits' || err.code === 'template_purchase_required') {
        return {
          ok: false,
          code: 'no_credits',
          status: 402,
          error: err.message || 'Please purchase this template to publish your card.',
        };
      }
      if (err.status === 401) {
        return {
          ok: false,
          code: 'unauthorized',
          status: 401,
          error: err.message || 'Please sign in to publish your gift.',
        };
      }
      const isLocalDev =
        typeof window !== 'undefined' &&
        (window.location.hostname === 'localhost' ||
          window.location.hostname === '127.0.0.1' ||
          window.location.hostname === '[::1]');
      // Allow hash fallback ONLY in local Vite dev when PHP backend is absent
      if (isLocalDev && err.status === 404 && err.code === 'api_error') {
        return {
          ok: true,
          url: buildShareUrl(payload, origin),
          source: 'hash',
        };
      }
      return {
        ok: false,
        code: 'server_error',
        status: err.status,
        error: err.message || 'Failed to save card on server.',
      };
    }

    // Network/offline fallback only in local dev (never silently fake publish on live error)
    const isLocalDev =
      typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1' ||
        window.location.hostname === '[::1]');
    if (isLocalDev) {
      return {
        ok: true,
        url: buildShareUrl(payload, origin),
        source: 'hash',
      };
    }

    return {
      ok: false,
      code: 'server_error',
      status: 0,
      error: 'Network error while saving your card. Please try again.',
    };
  }
}

/**
 * Explicitly builds a privacy-safe fragment-only partner reply link without
 * calling `/api/card.php` or consuming any signed-in recipient's credit/entitlement.
 * `encodePayload()` strips `pc` and `ue`.
 */
export function buildPartnerReplyUrl(
  basePayload: CardPayload,
  reply: NonNullable<CardPayload['rep']>,
  origin = typeof window !== 'undefined' ? window.location.origin : 'https://smoochpage.store'
): string {
  const safeBase: CardPayload = {
    ...basePayload,
    i: generateShortId(),
    rep: reply,
  };
  delete safeBase.pc;
  delete safeBase.ue;
  return buildShareUrl(safeBase, origin);
}

export function decodePayload(hashOrParam: string, fallbackTemplate: TemplateKey = 'sorry'): CardPayload {
  const safeFallback = VALID_TEMPLATES.includes(fallbackTemplate) ? fallbackTemplate : 'sorry';
  const raw = hashOrParam.replace(/^#/, '').replace(/^m=/, '');
  if (!raw) {
    return {
      k: safeFallback,
      t: 'Boo Boo',
      f: 'Buggu',
      m: 'Tumhare bina sab adhoora lagta hai. Ek chhota sa surprise hai tumhare liye 💌',
      s: 'b',
      i: 'demo',
      th: 'parchment',
      lg: 'hinglish',
      mu: true,
    };
  }

  try {
    const decompressed = LZString.decompressFromEncodedURIComponent(raw);
    if (decompressed) {
      const parsed = JSON.parse(decompressed) as CardPayload;
      if (parsed && parsed.k) return sanitizePayload(parsed, safeFallback);
    }
  } catch {
    // Fallback to base64 JSON if link used plain base64
  }

  try {
    const base64 = raw.replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(escape(atob(base64)));
    const parsed = JSON.parse(json) as CardPayload;
    if (parsed && parsed.k) return sanitizePayload(parsed, safeFallback);
  } catch {
    // Ignore malformed hash
  }

  return {
    k: safeFallback,
    t: 'Boo Boo',
    f: 'Buggu',
    m: 'Ek pyara sa message tumhare liye 💌',
    s: 'b',
    i: 'fallback',
    th: 'parchment',
    lg: 'hinglish',
    mu: true,
  };
}

export function buildShareUrl(
  payload: CardPayload,
  origin = typeof window !== 'undefined' ? window.location.origin : 'https://smoochpage.store'
): string {
  const encoded = encodePayload(payload);
  return `${origin}/${payload.k}/#m=${encoded}`;
}

/**
 * Compresses an uploaded image client-side into a compact JPEG data URL
 * so it can live directly inside the shareable URL without a backend.
 */
export function compressImageToDataUrl(
  file: File,
  maxDim = 220,
  quality = 0.58
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;
        if (width > height) {
          if (width > maxDim) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          }
        } else {
          if (height > maxDim) {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}
