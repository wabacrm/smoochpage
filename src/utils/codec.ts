import LZString from 'lz-string';
import type { CardPayload, TemplateKey } from '../types/card';

const VALID_TEMPLATES: TemplateKey[] = ['sorry', 'miss', 'thanks', 'bday', 'love', 'cheer'];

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
  const json = JSON.stringify(payload);
  return LZString.compressToEncodedURIComponent(json);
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
