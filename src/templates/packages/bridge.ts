/**
 * Host side of the smoochpage-template/3.0 protocol.
 *
 * Imported template packages are untrusted code. They run in an iframe that is sandboxed twice
 * (iframe `sandbox="allow-scripts allow-forms"` and a CSP `sandbox allow-scripts allow-forms` header; no
 * allow-same-origin, popups or top navigation, and CSP form-action 'none'), so their
 * documents always have an opaque origin ("null"). The host accepts a message only when all of:
 *   - it comes from the exact iframe window it created (event.source),
 *   - the sender origin is opaque ("null"),
 *   - it is a plain object with the expected protocol, template id and an allowed type for the mode,
 *   - payload/file sizes and identifiers are within limits.
 * Everything a package sends is advisory; the server validates drafts, uploads and publishing again.
 */

export const TEMPLATE_PROTOCOL = 'smoochpage-template/3.0';
export const MAX_PAYLOAD_BYTES = 256 * 1024;
export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
export const UPLOAD_MIMES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export type PackageMode = 'builder' | 'preview' | 'recipient';

export type InboundMessage =
  | { type: 'ready'; mode?: string }
  | { type: 'draft'; payload: Record<string, unknown> }
  | { type: 'publish-request'; payload: Record<string, unknown> }
  | { type: 'media-upload-request'; requestId: string; file: Blob; field?: string }
  | { type: 'media-delete-request'; requestId: string; url: string }
  | { type: 'audio-prefs'; prefs: { music: boolean; sfx: boolean; volume: number } };

const MODE_TYPES: Record<PackageMode, ReadonlySet<string>> = {
  builder: new Set(['ready', 'draft', 'publish-request', 'media-upload-request', 'media-delete-request', 'audio-prefs']),
  preview: new Set(['ready', 'audio-prefs']),
  recipient: new Set(['ready', 'audio-prefs']),
};

const REQUEST_ID = /^[A-Za-z0-9_-]{1,64}$/;
const MEDIA_URL = /^\/uploads\/tplmedia\/[a-f0-9]{16}\/tm_[a-f0-9]{16}\.(webp|jpg|png)$/;

export function isPlainObject(v: unknown): v is Record<string, unknown> {
  if (v === null || typeof v !== 'object' || Array.isArray(v)) return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}

function payloadWithinLimit(v: unknown): v is Record<string, unknown> {
  if (!isPlainObject(v)) return false;
  try {
    return new TextEncoder().encode(JSON.stringify(v)).length <= MAX_PAYLOAD_BYTES;
  } catch {
    return false;
  }
}

export interface ValidationContext {
  frameWindow: Window | null | undefined;
  templateId: string;
  mode: PackageMode;
}

/** Returns a typed message or null when the event must be ignored. Never throws. */
export function validateInbound(
  event: Pick<MessageEvent, 'source' | 'origin' | 'data'>,
  ctx: ValidationContext
): InboundMessage | null {
  if (!ctx.frameWindow || event.source !== ctx.frameWindow) return null;
  if (event.origin !== 'null') return null;
  const d = event.data as unknown;
  if (!isPlainObject(d)) return null;
  if (d.protocol !== TEMPLATE_PROTOCOL || d.templateId !== ctx.templateId) return null;
  const type = d.type;
  if (typeof type !== 'string' || !MODE_TYPES[ctx.mode].has(type)) return null;

  switch (type) {
    case 'ready':
      return { type, mode: typeof d.mode === 'string' ? d.mode.slice(0, 16) : undefined };
    case 'draft':
    case 'publish-request':
      return payloadWithinLimit(d.payload) ? { type, payload: d.payload } : null;
    case 'media-upload-request': {
      const file = d.file;
      if (typeof d.requestId !== 'string' || !REQUEST_ID.test(d.requestId)) return null;
      if (typeof Blob === 'undefined' || !(file instanceof Blob)) return null;
      if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) return null;
      if (!(UPLOAD_MIMES as readonly string[]).includes(file.type)) return null;
      const field = typeof d.field === 'string' && /^[A-Za-z0-9_.-]{1,80}$/.test(d.field) ? d.field : undefined;
      return { type, requestId: d.requestId, file, field };
    }
    case 'media-delete-request':
      if (typeof d.requestId !== 'string' || !REQUEST_ID.test(d.requestId)) return null;
      if (typeof d.url !== 'string' || !MEDIA_URL.test(d.url)) return null;
      return { type, requestId: d.requestId, url: d.url };
    case 'audio-prefs': {
      const p = d.prefs;
      if (!isPlainObject(p)) return null;
      const volume = typeof p.volume === 'number' && Number.isFinite(p.volume) ? Math.min(1, Math.max(0, p.volume)) : 1;
      return { type, prefs: { music: p.music !== false, sfx: p.sfx !== false, volume } };
    }
  }
  return null;
}

/** Message envelope sent to the package. Targets "*" because a sandboxed document has an opaque origin. */
export function hostMessage(templateId: string, type: string, data: Record<string, unknown> = {}) {
  return { protocol: TEMPLATE_PROTOCOL, templateId, type, ...data };
}

/** Simple sliding-window limiter for package requests (uploads, publish attempts). */
export function createRateLimiter(max: number, windowMs: number) {
  const hits: number[] = [];
  return (now = Date.now()): boolean => {
    while (hits.length && now - hits[0] > windowMs) hits.shift();
    if (hits.length >= max) return false;
    hits.push(now);
    return true;
  };
}

/** Builds a runtime URL for the entrypoint with the mode query parameter. */
export function runtimeUrl(entry: string, mode: PackageMode): string {
  const base = typeof window !== 'undefined' ? window.location.origin : 'https://smoochpage.store';
  const u = new URL(entry, base);
  if (!u.pathname.startsWith('/api/template-files.php/')) {
    throw new Error('Unexpected template runtime path');
  }
  u.searchParams.set('mode', mode);
  return u.toString();
}
