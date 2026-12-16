import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  createRateLimiter,
  hostMessage,
  runtimeUrl,
  validateInbound,
  type PackageMode,
} from './bridge';

export interface UploadResult {
  ok: boolean;
  url?: string;
  error?: string;
}
export interface PublishResult {
  ok: boolean;
  url?: string;
  error?: string;
  code?: string;
}

interface PackageFrameProps {
  entry: string;
  templateId: string;
  mode: PackageMode;
  title: string;
  /** Payload for preview/recipient, or the saved draft for builder mode. null = package uses its own demo data. */
  payload?: Record<string, unknown> | null;
  onDraft?: (payload: Record<string, unknown>) => Promise<boolean>;
  onPublish?: (payload: Record<string, unknown>) => Promise<PublishResult>;
  onUpload?: (file: Blob, field?: string) => Promise<UploadResult>;
  onDeleteMedia?: (url: string) => Promise<void>;
  onReady?: () => void;
  className?: string;
  style?: React.CSSProperties;
}

const AUDIO_PREFS_KEY = 'smooch_tpl_audio_prefs';

function readAudioPrefs(): Record<string, unknown> | null {
  try {
    const raw = sessionStorage.getItem(AUDIO_PREFS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/**
 * Isolated host frame for an imported template package. The package can only talk to the host through
 * validated protocol messages; saving, uploads, payment and publishing are performed by the host.
 */
export const PackageFrame: React.FC<PackageFrameProps> = ({
  entry,
  templateId,
  mode,
  title,
  payload = null,
  onDraft,
  onPublish,
  onUpload,
  onDeleteMedia,
  onReady,
  className,
  style,
}) => {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [loaded, setLoaded] = useState(false);
  const src = useMemo(() => {
    try {
      return runtimeUrl(entry, mode);
    } catch {
      return null;
    }
  }, [entry, mode]);

  // Latest props for the message handler without re-binding the listener.
  const latest = useRef({ payload, onDraft, onPublish, onUpload, onDeleteMedia, onReady });
  latest.current = { payload, onDraft, onPublish, onUpload, onDeleteMedia, onReady };

  useEffect(() => {
    const uploadLimiter = createRateLimiter(12, 60_000);
    const publishLimiter = createRateLimiter(5, 60_000);
    let draftInFlight = false;
    let pendingDraft: Record<string, unknown> | null = null;
    let publishing = false;

    const post = (type: string, data: Record<string, unknown> = {}) => {
      frameRef.current?.contentWindow?.postMessage(hostMessage(templateId, type, data), '*');
    };

    const flushDraft = async () => {
      const save = latest.current.onDraft;
      if (draftInFlight || !pendingDraft || !save) return;
      draftInFlight = true;
      const next = pendingDraft;
      pendingDraft = null;
      let ok = false;
      try {
        ok = await save(next);
      } catch {
        ok = false;
      }
      draftInFlight = false;
      post('draft-saved', { ok, savedAt: Date.now() });
      if (pendingDraft) void flushDraft();
    };

    const onMessage = (event: MessageEvent) => {
      const msg = validateInbound(event, { frameWindow: frameRef.current?.contentWindow, templateId, mode });
      if (!msg) return;
      switch (msg.type) {
        case 'ready': {
          const p = latest.current.payload;
          post('init', { mode, payload: p, hosted: true, audioPrefs: readAudioPrefs() });
          // Protocol 3.0 packages built before "init" listen for "payload" in recipient/preview mode.
          if (p && mode !== 'builder') post('payload', { payload: p });
          latest.current.onReady?.();
          break;
        }
        case 'draft':
          pendingDraft = msg.payload;
          void flushDraft();
          break;
        case 'media-upload-request': {
          const upload = latest.current.onUpload;
          if (!upload || !uploadLimiter()) {
            post('media-upload-result', { requestId: msg.requestId, ok: false, error: 'Too many uploads. Please wait a moment.' });
            break;
          }
          // Copy the bytes into a host-owned Blob: blobs created in the opaque-origin frame cannot be streamed
          // directly as a fetch body from the host page.
          void msg.file
            .arrayBuffer()
            .then((buf) => upload(new Blob([buf], { type: msg.file.type }), msg.field))
            .then((r) => post('media-upload-result', { requestId: msg.requestId, ok: r.ok, url: r.ok ? r.url : undefined, error: r.ok ? undefined : r.error }))
            .catch(() => post('media-upload-result', { requestId: msg.requestId, ok: false, error: 'Upload failed. Please try again.' }));
          break;
        }
        case 'media-delete-request': {
          const del = latest.current.onDeleteMedia;
          void (del ? del(msg.url) : Promise.resolve())
            .catch(() => undefined)
            .then(() => post('media-delete-result', { requestId: msg.requestId, ok: true }));
          break;
        }
        case 'publish-request': {
          const publish = latest.current.onPublish;
          if (!publish || publishing || !publishLimiter()) break;
          publishing = true;
          void publish(msg.payload)
            .then((r) => post('publish-result', { ok: r.ok, url: r.url, error: r.error, code: r.code }))
            .catch(() => post('publish-result', { ok: false, error: 'Could not publish. Please try again.' }))
            .finally(() => {
              publishing = false;
            });
          break;
        }
        case 'audio-prefs':
          try {
            sessionStorage.setItem(AUDIO_PREFS_KEY, JSON.stringify(msg.prefs));
          } catch {
            /* storage unavailable */
          }
          break;
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [templateId, mode]);

  if (!src) {
    return (
      <div className={className} style={style} role="alert">
        This experience could not be loaded.
      </div>
    );
  }

  return (
    <div className={className} style={{ position: 'relative', ...style }} data-testid={`package-frame-${mode}`}>
      {!loaded && <div className="m-skeleton" style={{ position: 'absolute', inset: 0, borderRadius: 'inherit' }} aria-hidden="true" />}
      <iframe
        ref={frameRef}
        src={src}
        title={title}
        sandbox="allow-scripts allow-forms"
        allow="autoplay; camera 'none'; microphone 'none'; geolocation 'none'; payment 'none'; usb 'none'; clipboard-read 'none'"
        referrerPolicy="strict-origin-when-cross-origin"
        loading={mode === 'preview' ? 'lazy' : 'eager'}
        onLoad={() => setLoaded(true)}
        style={{ width: '100%', height: '100%', border: 'none', display: 'block', borderRadius: 'inherit', background: '#0b0710' }}
      />
    </div>
  );
};
