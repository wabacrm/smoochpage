// Host bridge for the SmoochPage Template SDK protocol 3.0 (package 1.0.1+).
// The package never calls payment, order, auth, storage or publish APIs. It only exchanges typed messages
// with its parent frame; the host validates everything it receives and performs saving, uploads and publishing.

import { sanitizePayload, type Payload } from './journey';

export type Mode = 'builder' | 'preview' | 'recipient';
export const PROTOCOL = 'smoochpage-template/3.0';
export const TEMPLATE_ID = 'lights-on-birthday';

export function currentMode(): Mode {
  const m = new URLSearchParams(location.search).get('mode');
  return m === 'builder' || m === 'recipient' ? m : 'preview';
}

/**
 * The host page origin. The runtime is served with a CSP frame-ancestors policy, so only SmoochPage can frame it;
 * the origin is taken from the (strict-origin) referrer so messages are only ever addressed to that page.
 */
function parentOrigin(): string | null {
  if (window.parent === window) return null;
  try {
    const ref = document.referrer ? new URL(document.referrer).origin : null;
    return ref && /^https?:\/\/[a-z0-9.:-]+$/i.test(ref) ? ref : null;
  } catch {
    return null;
  }
}

export const isHosted = (): boolean => parentOrigin() !== null;

export function postToHost(type: string, data: Record<string, unknown> = {}) {
  const origin = parentOrigin();
  if (!origin) return;
  window.parent.postMessage({ protocol: PROTOCOL, templateId: TEMPLATE_ID, type, ...data }, origin);
}

type HostMessage = { type: string } & Record<string, unknown>;
type Listener = (msg: HostMessage) => void;
const listeners = new Set<Listener>();
let listening = false;

function ensureListening() {
  if (listening) return;
  listening = true;
  window.addEventListener('message', (e: MessageEvent) => {
    const origin = parentOrigin();
    if (!origin || e.origin !== origin || e.source !== window.parent) return;
    const d = e.data as HostMessage & { protocol?: string; templateId?: string };
    if (!d || typeof d !== 'object' || d.protocol !== PROTOCOL || d.templateId !== TEMPLATE_ID || typeof d.type !== 'string') return;
    listeners.forEach((l) => l(d));
  });
}

export function onHostMessage(fn: Listener): () => void {
  ensureListening();
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function waitFor<T>(match: (m: HostMessage) => T | undefined, timeoutMs: number): Promise<T | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      off();
      resolve(null);
    }, timeoutMs);
    const off = onHostMessage((m) => {
      const v = match(m);
      if (v === undefined) return;
      clearTimeout(timer);
      off();
      resolve(v);
    });
  });
}

export interface HostInit {
  payload: Payload | null;
  rawPayload: unknown;
}

/** Announces readiness and waits for the host's init. Returns null when not hosted or the host does not answer. */
export async function connectToHost(timeoutMs = 3000): Promise<HostInit | null> {
  if (!isHosted()) return null;
  const p = waitFor<HostInit>((m) => {
    if (m.type !== 'init' && m.type !== 'payload') return undefined;
    const raw = m.payload;
    return { rawPayload: raw, payload: raw && typeof raw === 'object' ? sanitizePayload(raw) : null };
  }, timeoutMs);
  postToHost('ready', { mode: currentMode() });
  return p;
}

let seq = 0;
const nextRequestId = () => `r${Date.now().toString(36)}${(seq++).toString(36)}`;

/** Asks the host to store a customer photo. The host validates, re-encodes and returns a host media URL. */
export async function uploadViaHost(file: File): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const requestId = nextRequestId();
  const result = waitFor<{ ok: boolean; url?: string; error?: string }>(
    (m) => (m.type === 'media-upload-result' && m.requestId === requestId ? { ok: m.ok === true, url: typeof m.url === 'string' ? m.url : undefined, error: typeof m.error === 'string' ? m.error : undefined } : undefined),
    60000
  );
  postToHost('media-upload-request', { requestId, file, field: 'photos' });
  const r = await result;
  if (r && r.ok && r.url) return { ok: true, url: r.url };
  return { ok: false, error: r?.error || 'Upload timed out. Please try again.' };
}

export function deleteViaHost(url: string) {
  postToHost('media-delete-request', { requestId: nextRequestId(), url });
}

/** Sends the finished payload to the host, which handles checkout, ownership and the share link. */
export async function requestPublish(payload: Payload): Promise<{ ok: boolean; error?: string; code?: string }> {
  const result = waitFor<{ ok: boolean; error?: string; code?: string }>(
    (m) => (m.type === 'publish-result' ? { ok: m.ok === true, error: typeof m.error === 'string' ? m.error : undefined, code: typeof m.code === 'string' ? m.code : undefined } : undefined),
    120000
  );
  postToHost('publish-request', { payload });
  return (await result) ?? { ok: false, error: 'SmoochPage did not respond. Please try again.' };
}

export async function loadDemoPayload(): Promise<Payload> {
  try {
    const res = await fetch('demo/demo-payload.json', { cache: 'no-store' });
    if (res.ok) return sanitizePayload(await res.json());
  } catch {
    /* fall through */
  }
  return sanitizePayload({});
}
