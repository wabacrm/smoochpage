import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Moon, Pause, Play, RotateCcw, Share2, Volume2, VolumeX } from 'lucide-react';
import { triggerHaptic } from '../../creative/haptics';
import { sound } from '../../utils/sound';
import type { TemplateExperienceProps } from '../types';
import {
  OURLITTLEWORLD_DEFAULT_DATA,
  OURLITTLEWORLD_THEMES,
  type OurLittleWorldData,
} from './manifest';
import './ourlittleworld.css';

type TapeView = 'moments' | 'chat' | 'sideB';

export const OurLittleWorldExperience: React.FC<TemplateExperienceProps> = ({
  data: rawData,
  mode = 'preview',
  onShare,
  onReplay,
}) => {
  const isDemo = mode !== 'published';
  const raw = (rawData || {}) as Partial<OurLittleWorldData>;
  const themeObj = OURLITTLEWORLD_THEMES[raw.theme || 'original'] ?? OURLITTLEWORLD_THEMES.original;

  const recipient = (raw.recipientName ?? (isDemo ? OURLITTLEWORLD_DEFAULT_DATA.recipientName : '')).trim();
  const sender = (raw.senderName ?? (isDemo ? OURLITTLEWORLD_DEFAULT_DATA.senderName : '')).trim();
  const openingLine = (raw.openingLine ?? (isDemo ? OURLITTLEWORLD_DEFAULT_DATA.openingLine : '')).trim();
  const cassetteTitle = (raw.cassetteTitle ?? (isDemo ? OURLITTLEWORLD_DEFAULT_DATA.cassetteTitle : 'Side A')).trim();
  const cassetteNote = (raw.cassetteNote ?? (isDemo ? OURLITTLEWORLD_DEFAULT_DATA.cassetteNote : '')).trim();
  const secretNote = (raw.secretNote ?? (isDemo ? OURLITTLEWORLD_DEFAULT_DATA.secretNote : '')).trim();
  const afterHoursNote = (raw.afterHoursNote ?? (isDemo ? OURLITTLEWORLD_DEFAULT_DATA.afterHoursNote : '')).trim();

  // Preserve exact sender order — never reorder or parse dates into fake durations
  const moments = useMemo(() => {
    if (Array.isArray(raw.moments) && raw.moments.length > 0) return raw.moments;
    return isDemo ? OURLITTLEWORLD_DEFAULT_DATA.moments : [];
  }, [raw.moments, isDemo]);

  const chats = useMemo(() => {
    if (Array.isArray(raw.chats) && raw.chats.length > 0) {
      return raw.chats.filter((c) => c && c.text?.trim());
    }
    return isDemo ? OURLITTLEWORLD_DEFAULT_DATA.chats : [];
  }, [raw.chats, isDemo]);

  const hasMusic = raw.musicTrack !== 'silent';
  const [muted, setMuted] = useState(!hasMusic);
  const [entered, setEntered] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [view, setView] = useState<TapeView>(moments.length > 0 ? 'moments' : chats.length > 0 ? 'chat' : 'sideB');
  const [momentIdx, setMomentIdx] = useState(0);
  const [notePulled, setNotePulled] = useState(false);
  const [shownChats, setShownChats] = useState(1);
  const [tapeFlipped, setTapeFlipped] = useState(false);
  const [reelAngle, setReelAngle] = useState(0);
  const [announcement, setAnnouncement] = useState('');

  const reelDragRef = useRef<{ pointerId: number | null; startX: number; moved: number }>({
    pointerId: null,
    startX: 0,
    moved: 0,
  });

  useEffect(() => {
    sound.setMuted(muted);
    return () => sound.stopAmbient();
  }, [muted]);

  const startTape = () => {
    if (!entered) {
      setEntered(true);
      setPlaying(hasMusic && !muted);
      if (!muted) sound.playFlip();
      triggerHaptic('pop');
      setAnnouncement('Tape started.');
    }
  };

  const resetAll = () => {
    sound.stopAmbient();
    setEntered(false);
    setPlaying(false);
    setView(moments.length > 0 ? 'moments' : chats.length > 0 ? 'chat' : 'sideB');
    setMomentIdx(0);
    setNotePulled(false);
    setShownChats(1);
    setTapeFlipped(false);
    setReelAngle(0);
    onReplay?.();
  };

  const currentMoment = moments[momentIdx];
  const tapeProgress =
    moments.length > 1
      ? Math.round(((momentIdx + 1) / moments.length) * 100)
      : entered
        ? 100
        : 10;

  return (
    <div
      className="olw-root"
      style={{
        background: themeObj.bg,
        ['--olw-accent' as string]: themeObj.accent,
      }}
      data-testid="ourlittleworld-experience"
    >
      <div className="olw-sr-only" aria-live="polite">{announcement}</div>

      <div className="olw-topbar">
        {hasMusic && (
          <button
            type="button"
            className="olw-icon-btn"
            aria-label={muted ? 'Unmute sounds' : 'Mute sounds'}
            onClick={() => setMuted((m) => !m)}
          >
            {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
        )}
      </div>

      <div className={`olw-stage ${mode === 'preview' ? 'is-preview' : ''}`}>
        {!entered ? (
          <div className="olw-card" style={{ maxWidth: 380, textAlign: 'center' }} data-testid="olw-gate">
            <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.16em', textTransform: 'uppercase', color: themeObj.accent }}>
              {sender && recipient ? `${sender} & ${recipient}` : 'Cassette Tape'}
            </div>
            <h1 className="olw-heading" style={{ fontSize: 30, marginTop: 6 }}>
              {openingLine || 'Press play to rewind our moments.'}
            </h1>

            <div className="olw-cassette">
              <div className="olw-cassette-label">
                <div className="olw-cassette-title">{cassetteTitle}</div>
                {cassetteNote && <div className="olw-cassette-sub">{cassetteNote}</div>}
              </div>
              <div className="olw-reel-window">
                <button
                  type="button"
                  data-haptics="custom"
                  data-testid="olw-reel-left"
                  aria-label="Drag or tap reel to wind tape and start"
                  className={`olw-reel ${playing ? 'is-spinning' : ''}`}
                  style={{ transform: `rotate(${reelAngle}deg)` }}
                  onPointerDown={(e) => {
                    reelDragRef.current = { pointerId: e.pointerId, startX: e.clientX, moved: 0 };
                    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ }
                  }}
                  onPointerMove={(e) => {
                    if (reelDragRef.current.pointerId !== e.pointerId) return;
                    const dx = e.clientX - reelDragRef.current.startX;
                    reelDragRef.current.moved = dx;
                    setReelAngle(dx * 2.2);
                  }}
                  onPointerUp={(e) => {
                    if (reelDragRef.current.pointerId !== e.pointerId) return;
                    const dist = Math.abs(reelDragRef.current.moved);
                    reelDragRef.current.pointerId = null;
                    if (dist >= 36) startTape();
                  }}
                  onPointerCancel={() => {
                    reelDragRef.current.pointerId = null;
                  }}
                  onClick={startTape}
                />
                <div className="olw-ribbon">
                  <div className="olw-ribbon-fill" style={{ width: `${Math.min(100, Math.abs(reelAngle) * 0.6)}%` }} />
                </div>
                <button
                  type="button"
                  data-testid="olw-reel-right"
                  aria-label="Wind right reel to start"
                  className={`olw-reel ${playing ? 'is-spinning' : ''}`}
                  style={{ transform: `rotate(${reelAngle}deg)` }}
                  onClick={startTape}
                />
              </div>
            </div>

            <button
              type="button"
              className="olw-btn"
              data-testid="olw-enter-btn"
              onClick={startTape}
            >
              <Play size={14} /> Play tape
            </button>
          </div>
        ) : (
          <div className="olw-card" data-testid="olw-universe">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase', color: themeObj.accent }}>
                {tapeFlipped ? 'Side B · Hidden Note' : cassetteTitle}
              </div>
              <button
                type="button"
                className="olw-btn is-ghost"
                style={{ minHeight: 36, padding: '6px 12px', fontSize: 11.5 }}
                onClick={() => setPlaying((p) => !p)}
              >
                {playing ? <Pause size={12} /> : <Play size={12} />} {playing ? 'Pause' : 'Play'}
              </button>
            </div>

            <div className="olw-ribbon" style={{ background: '#f1e4e8', marginBottom: 12 }}>
              <div className="olw-ribbon-fill" style={{ width: `${tapeProgress}%` }} />
            </div>

            <div className="olw-tabs">
              {moments.length > 0 && (
                <button
                  type="button"
                  className={`olw-btn ${view === 'moments' ? '' : 'is-ghost'}`}
                  data-testid="olw-room-moments"
                  onClick={() => { setView('moments'); setTapeFlipped(false); }}
                >
                  Moments ({moments.length})
                </button>
              )}
              {chats.length > 0 && (
                <button
                  type="button"
                  className={`olw-btn ${view === 'chat' ? '' : 'is-ghost'}`}
                  data-testid="olw-room-chat"
                  onClick={() => { setView('chat'); setTapeFlipped(false); }}
                >
                  Texts
                </button>
              )}
              {(secretNote || afterHoursNote) && (
                <button
                  type="button"
                  className={`olw-btn ${view === 'sideB' ? '' : 'is-ghost'}`}
                  data-testid="olw-room-sideb"
                  onClick={() => { setView('sideB'); setTapeFlipped(true); }}
                >
                  Flip to Side B
                </button>
              )}
            </div>

            {view === 'moments' && currentMoment && (
              <div data-testid="olw-moments-panel">
                <div className="olw-dots">
                  {moments.map((m, idx) => (
                    <button
                      key={m.id || idx}
                      type="button"
                      className={`olw-dot ${idx === momentIdx ? 'is-active' : ''}`}
                      data-testid={`olw-moment-dot-${idx}`}
                      onClick={() => {
                        setMomentIdx(idx);
                        setNotePulled(false);
                        if (!muted) sound.playTap();
                      }}
                    >
                      {idx + 1}
                    </button>
                  ))}
                </div>

                <div className="olw-moment-card">
                  {currentMoment.photoUrl && (
                    <div className="olw-moment-photo-wrap">
                      <img src={currentMoment.photoUrl} alt={currentMoment.caption || 'Memory'} />
                    </div>
                  )}
                  <div className="olw-moment-meta">
                    {currentMoment.date && (
                      <div style={{ fontSize: 11, fontWeight: 800, color: themeObj.accent, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                        {currentMoment.date}
                      </div>
                    )}
                    <div style={{ fontSize: 16, fontWeight: 700, marginTop: 4, overflowWrap: 'anywhere' }}>
                      {currentMoment.caption}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="olw-tab-btn"
                    data-testid="olw-pull-tab"
                    onClick={() => {
                      setNotePulled((p) => !p);
                      if (!muted) sound.playFlip();
                      triggerHaptic('tap');
                    }}
                  >
                    <span>{notePulled ? 'Liner note' : 'Pull tab for liner note'}</span>
                    <span>{notePulled ? 'Hide' : 'Open ↓'}</span>
                  </button>
                  {notePulled && (
                    <div style={{ padding: '12px 14px', fontSize: 13.5, lineHeight: 1.55, color: '#334155', background: '#fff' }}>
                      {cassetteNote || currentMoment.caption || 'Saved on this tape.'}
                    </div>
                  )}
                </div>

                <div className="olw-controls">
                  {momentIdx > 0 && (
                    <button
                      type="button"
                      className="olw-btn is-ghost"
                      onClick={() => { setMomentIdx((i) => i - 1); setNotePulled(false); }}
                    >
                      ← Rewind
                    </button>
                  )}
                  {momentIdx + 1 < moments.length && (
                    <button
                      type="button"
                      className="olw-btn"
                      data-testid="olw-next-moment"
                      onClick={() => { setMomentIdx((i) => i + 1); setNotePulled(false); }}
                    >
                      Next moment →
                    </button>
                  )}
                </div>
              </div>
            )}

            {view === 'chat' && (
              <div data-testid="olw-chat-panel">
                <div className="olw-chat-list">
                  {chats.slice(0, shownChats).map((c, idx) => (
                    <div key={idx} className={`olw-chat-bubble ${c.who === 'me' ? 'is-me' : 'is-you'}`}>
                      <div style={{ fontSize: 10, fontWeight: 800, opacity: 0.72, marginBottom: 2 }}>
                        {c.who === 'me' ? (sender || 'Me') : (recipient || 'You')}
                      </div>
                      {c.text}
                    </div>
                  ))}
                </div>
                <div className="olw-controls">
                  {shownChats < chats.length && (
                    <>
                      <button
                        type="button"
                        className="olw-btn"
                        data-testid="olw-next-chat"
                        onClick={() => setShownChats((n) => Math.min(chats.length, n + 1))}
                      >
                        Reveal next text ({shownChats}/{chats.length})
                      </button>
                      <button
                        type="button"
                        className="olw-btn is-ghost"
                        data-testid="olw-show-all-chats"
                        onClick={() => setShownChats(chats.length)}
                      >
                        Show all
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}

            {view === 'sideB' && (
              <div data-testid="olw-sideb-panel">
                {secretNote && (
                  <div style={{ background: '#fff5f8', border: '1px solid #f2dce2', borderRadius: 14, padding: 16, textAlign: 'left' }}>
                    <div style={{ fontSize: 11, fontWeight: 800, color: themeObj.accent, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 6 }}>
                      Secret Note {sender ? `· From ${sender}` : ''}
                    </div>
                    <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.65, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                      {secretNote}
                    </p>
                  </div>
                )}

                {afterHoursNote && (
                  <div className="olw-side-b-card">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, fontWeight: 800, color: '#fde68a', marginBottom: 8 }}>
                      <Moon size={14} /> AFTER HOURS
                    </div>
                    <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.65, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                      {afterHoursNote}
                    </p>
                  </div>
                )}
              </div>
            )}

            <div className="olw-controls" style={{ marginTop: 14 }}>
              <button type="button" className="olw-btn is-ghost" data-testid="olw-replay" onClick={resetAll}>
                <RotateCcw size={14} /> Replay
              </button>
              {onShare && (
                <button type="button" className="olw-btn is-ghost" onClick={onShare}>
                  <Share2 size={14} /> Share
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
