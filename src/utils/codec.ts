import LZString from 'lz-string';
import { ApiError, apiRequest } from '../lib/api';
import type { CardPayload, TemplateKey } from '../types/card';

const VALID_TEMPLATES: TemplateKey[] = [
  'sorry',
  'miss',
  'thanks',
  'bday',
  'love',
  'cheer',
  'loveos',
  'bestie',
  'membook',
  'diwali',
  'dinner',
];

export function isSafeImageDataUrl(url?: string): boolean {
  if (!url) return false;
  return /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(url);
}

function sanitizePayload(parsed: CardPayload, fallbackTemplate: TemplateKey): CardPayload {
  const safeKey = VALID_TEMPLATES.includes(parsed.k) ? parsed.k : fallbackTemplate;
  const safePhoto = isSafeImageDataUrl(parsed.p) ? parsed.p : undefined;
  const safeMemories = Array.isArray(parsed.mem)
    ? parsed.mem
        .filter((m) => m && isSafeImageDataUrl(m.img))
        .map((m) => ({ img: m.img, caption: String(m.caption || '').slice(0, 80) }))
    : undefined;

  return {
    ...parsed,
    k: safeKey,
    t: String(parsed.t || 'Boo Boo').slice(0, 30),
    f: String(parsed.f || 'Buggu').slice(0, 30),
    m: String(parsed.m || '').slice(0, 300),
    s: parsed.s === 'g' ? 'g' : 'b',
    p: safePhoto,
    mem: safeMemories,
  };
}

export function generateShortId(): string {
  return Math.random().toString(36).slice(2, 8);
}

export function encodePayload(payload: CardPayload): string {
  const compact: Record<string, unknown> = { ...payload };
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
        ...sanitizePayload(raw.card, fallbackTemplate),
        locked: Boolean(raw.locked),
      };
    }
    const parsed = raw as CardPayload;
    if (parsed && parsed.k) {
      return sanitizePayload(parsed, fallbackTemplate);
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
        card: sanitizePayload(data.card, fallbackTemplate),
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

export async function saveCardAndBuildShareUrl(
  payload: CardPayload,
  origin = typeof window !== 'undefined' ? window.location.origin : 'https://smoochpage.store'
): Promise<SmartShareResult> {
  try {
    const data = await apiRequest<{ id?: string; ok?: boolean }>('/api/card.php', {
      method: 'POST',
      auth: true,
      body: payload,
    });
    if (data.ok && data.id) {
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
      if (err.status === 402 || err.code === 'no_credits') {
        return {
          ok: false,
          code: 'no_credits',
          status: 402,
          error: err.message || 'Insufficient Pro credits. Please unlock a pass to publish.',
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
      // Allow hash fallback ONLY when PHP backend is absent (local Vite dev 404 HTML)
      if (err.status === 404 && err.code === 'api_error') {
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
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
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

export async function buildSmartShareUrl(
  payload: CardPayload,
  origin = typeof window !== 'undefined' ? window.location.origin : 'https://smoochpage.store'
): Promise<string> {
  const res = await saveCardAndBuildShareUrl(payload, origin);
  if (res.ok) {
    return res.url;
  }
  return buildShareUrl(payload, origin);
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

export function buildShareUrl(payload: CardPayload, origin = window.location.origin): string {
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
