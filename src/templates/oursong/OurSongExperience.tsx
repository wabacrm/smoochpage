import React, { useEffect, useState } from 'react';
import { Heart, Pause, Play, RotateCcw, SkipBack, SkipForward } from 'lucide-react';
import type { TemplateExperienceProps } from '../types';
import {
  OURSONG_DEFAULT_DATA,
  OURSONG_THEMES,
  type OurSongData,
} from './manifest';
import './oursong.css';

export const OurSongExperience: React.FC<TemplateExperienceProps> = ({
  data: rawData,
  mode = 'preview',
  onReplay,
}) => {
  const data = {
    ...OURSONG_DEFAULT_DATA,
    ...(rawData as Partial<OurSongData>),
  };

  const themeObj = OURSONG_THEMES[data.theme] ?? OURSONG_THEMES.plum;
  const recipient = data.recipientName || 'Aanya';
  const sender = data.senderName || 'Aarav';
  const frames =
    Array.isArray(data.frames) && data.frames.length >= 2
      ? data.frames
      : OURSONG_DEFAULT_DATA.frames;

  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setIdx((prev) => (prev + 1) % frames.length);
    }, 3200);
    return () => window.clearInterval(id);
  }, [playing, frames.length]);

  const current = frames[idx] ?? frames[0];
  const progressPct = Math.round(((idx + 1) / frames.length) * 100);

  const resetAll = () => {
    setIdx(0);
    setPlaying(false);
    onReplay?.();
  };

  return (
    <div
      className="os-root"
      style={{ background: themeObj.bg }}
      data-testid="oursong-experience"
    >
      <div className={`os-stage ${mode === 'preview' ? 'is-preview' : ''}`}>
        <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.2em', color: '#FDA4AF', marginBottom: 14 }}>
          NOW PLAYING
        </div>

        <div className={`os-vinyl ${playing ? 'is-spinning' : ''}`} data-testid="os-vinyl">
          <div className="os-vinyl-label">
            <img src={current.photoUrl} alt={current.caption || 'Memory'} />
          </div>
        </div>

        <h1 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 28, margin: '0 0 4px' }}>
          {data.songTitle || OURSONG_DEFAULT_DATA.songTitle}
        </h1>
        <div style={{ fontSize: 16, fontWeight: 700, color: themeObj.accent, marginBottom: 6 }}>
          {recipient}
        </div>
        <p style={{ fontSize: 13.5, opacity: 0.85, margin: '0 0 4px', minHeight: 20 }} data-testid="os-caption">
          {current.caption}
        </p>

        <div className="os-progress-track">
          <div className="os-progress-fill" style={{ width: `${progressPct}%`, background: themeObj.accent }} />
        </div>

        <div className="os-controls">
          <button
            type="button"
            className="os-icon-btn"
            data-testid="os-prev"
            aria-label="Previous photo frame"
            onClick={() => setIdx((i) => (i - 1 + frames.length) % frames.length)}
          >
            <SkipBack size={18} />
          </button>

          <button
            type="button"
            className="os-play-btn"
            data-testid="os-play"
            aria-label={playing ? 'Pause story reel' : 'Play story reel'}
            onClick={() => setPlaying((p) => !p)}
          >
            {playing ? <Pause size={22} /> : <Play size={22} />}
          </button>

          <button
            type="button"
            className="os-icon-btn"
            data-testid="os-next"
            aria-label="Next photo frame"
            onClick={() => setIdx((i) => (i + 1) % frames.length)}
          >
            <SkipForward size={18} />
          </button>
        </div>

        <div
          style={{
            marginTop: 22,
            background: 'rgba(255, 255, 255, 0.08)',
            border: '1px solid rgba(255, 255, 255, 0.14)',
            borderRadius: 16,
            padding: '14px 16px',
            width: '100%',
            boxSizing: 'border-box',
          }}
        >
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, fontWeight: 700, color: '#FDA4AF', marginBottom: 4 }}>
            <Heart size={13} fill="#FDA4AF" /> Dedicated by {sender}
          </div>
          <p style={{ fontSize: 13.5, lineHeight: 1.55, margin: 0, opacity: 0.92 }}>
            {data.dedicationNote || OURSONG_DEFAULT_DATA.dedicationNote}
          </p>
        </div>

        <button
          type="button"
          data-testid="os-replay"
          onClick={resetAll}
          style={{
            marginTop: 14,
            background: 'transparent',
            border: 'none',
            color: 'rgba(255,255,255,0.72)',
            fontSize: 12.5,
            fontWeight: 700,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
          }}
        >
          <RotateCcw size={13} /> Restart reel
        </button>
      </div>
    </div>
  );
};
