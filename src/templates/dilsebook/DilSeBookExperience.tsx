import React, { useCallback, useEffect, useRef } from 'react';
import { DILSEBOOK_DEFAULT_DATA, type DilSeBookData } from './manifest';
import type { TemplateManifest } from '../types';

interface Props {
  manifest: TemplateManifest;
  data: Partial<DilSeBookData>;
  mode: 'preview' | 'published';
  cardId?: string;
  onShare?: () => void;
}

const SAMPLE_SLOTS = ['cv_photo', 'nw_photo', 'ch_p1', 'cs_p1', 'mp_1', 'bl_photo'];

/**
 * Mounts the original, unmodified Dil Se Book flipbook engine directly in an
 * isolated iframe so textures, typography, sound, and page-turn physics stay
 * 100% faithful to the standalone experience.
 */
export const DilSeBookExperience: React.FC<Props> = ({ data, mode }) => {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const book = { ...DILSEBOOK_DEFAULT_DATA, ...data };
  const src =
    mode === 'published'
      ? '/dil-se-book/books/vol-1.html?mode=recipient'
      : '/dil-se-book/books/vol-1.html?mode=sample';

  const rawPhotos = (book as { photos?: unknown }).photos;
  const pushLive = useCallback(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    const photosMap: Record<string, string> = {};
    const list = Array.isArray(rawPhotos) ? rawPhotos : [];
    list.forEach((url, idx) => {
      const slot = SAMPLE_SLOTS[idx];
      if (slot && typeof url === 'string' && url.trim()) {
        photosMap[slot] = url;
      }
    });
    const texts: Record<string, string> = {};
    if (book.headline?.trim()) texts.nw_head = book.headline.trim();
    if (book.dedicationNote?.trim()) texts.bl_5 = book.dedicationNote.trim();

    try {
      win.postMessage(
        {
          type: 'ks-live',
          payload: {
            to: book.recipientName || 'Aanya',
            from: book.senderName || 'Kabir',
            ks: {
              texts: mode === 'published' ? texts : undefined,
              photos: Object.keys(photosMap).length > 0 ? photosMap : undefined,
            },
            song_url:
              book.musicTrack === 'silent'
                ? ''
                : '/dil-se-book/assets/theme.m4a',
          },
        },
        window.location.origin
      );
    } catch {
      // ignore cross-origin/lifecycle races
    }
  }, [
    book.recipientName,
    book.senderName,
    book.headline,
    book.dedicationNote,
    rawPhotos,
    book.musicTrack,
    mode,
  ]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      if (e.source !== iframeRef.current?.contentWindow) return;
      if (e.data && e.data.type === 'ks-ready') {
        pushLive();
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [pushLive]);

  useEffect(() => {
    pushLive();
  }, [pushLive]);

  return (
    <div
      data-testid="dilsebook-experience"
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        minHeight: mode === 'published' ? '100dvh' : '560px',
        background: '#120a0e',
        overflow: 'hidden',
      }}
    >
      <iframe
        ref={iframeRef}
        src={src}
        title="Dil Se Book — Interactive Flipbook"
        allow="autoplay"
        onLoad={pushLive}
        style={{
          display: 'block',
          width: '100%',
          height: '100%',
          minHeight: mode === 'published' ? '100dvh' : '560px',
          border: 0,
          background: '#120a0e',
        }}
      />
    </div>
  );
};
