import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Cloud, Gift, RotateCcw, Share2, Sun, Volume2, VolumeX } from 'lucide-react';
import { triggerHaptic } from '../../creative/haptics';
import { sound } from '../../utils/sound';
import type { TemplateExperienceProps } from '../types';
import {
  MISSIONMANANA_DEFAULT_DATA,
  MISSIONMANANA_THEMES,
  type MissionMananaData,
} from './manifest';
import './missionmanana.css';

type Stage = 'door' | 'clouds' | 'coupon' | 'uthak' | 'promises' | 'verdict' | 'outcome';
type Verdict = 'forgiven' | 'space' | null;

export const MissionMananaExperience: React.FC<TemplateExperienceProps> = ({
  data: rawData,
  mode = 'preview',
  onShare,
  onReplay,
}) => {
  const isDemo = mode !== 'published';
  const raw = (rawData || {}) as Partial<MissionMananaData>;
  const themeObj = MISSIONMANANA_THEMES[raw.theme || 'plum'] ?? MISSIONMANANA_THEMES.plum;

  const recipient = (raw.recipientName ?? (isDemo ? MISSIONMANANA_DEFAULT_DATA.recipientName : '')).trim();
  const sender = (raw.senderName ?? (isDemo ? MISSIONMANANA_DEFAULT_DATA.senderName : '')).trim();
  const doorSign = (raw.doorSign ?? (isDemo ? MISSIONMANANA_DEFAULT_DATA.doorSign : 'Sorry')).trim();
  const mistakeLine = (raw.mistakeLine ?? (isDemo ? MISSIONMANANA_DEFAULT_DATA.mistakeLine : '')).trim();
  const couponTitle = (raw.couponTitle ?? (isDemo ? MISSIONMANANA_DEFAULT_DATA.couponTitle : '')).trim();
  const couponNote = (raw.couponNote ?? (isDemo ? MISSIONMANANA_DEFAULT_DATA.couponNote : '')).trim();
  const maafiLetter = (raw.maafiLetter ?? (isDemo ? MISSIONMANANA_DEFAULT_DATA.maafiLetter : '')).trim();

  const promises = useMemo(() => {
    if (Array.isArray(raw.promises) && raw.promises.length > 0) {
      return raw.promises.map((p) => String(p || '').trim()).filter(Boolean);
    }
    return isDemo ? MISSIONMANANA_DEFAULT_DATA.promises : [];
  }, [raw.promises, isDemo]);

  const hasMusic = raw.musicTrack !== 'silent';
  const [muted, setMuted] = useState(!hasMusic);

  const [stage, setStage] = useState<Stage>('door');
  const [knocks, setKnocks] = useState(0);
  const [clearedClouds, setClearedClouds] = useState<number[]>([]);
  const [squats, setSquats] = useState(0);
  const [openedPromises, setOpenedPromises] = useState<number[]>([]);
  const [verdict, setVerdict] = useState<Verdict>(null);
  const [announcement, setAnnouncement] = useState('');

  const cloudDragRef = useRef<{ pointerId: number | null; idx: number | null; startX: number; dx: number }>({
    pointerId: null,
    idx: null,
    startX: 0,
    dx: 0,
  });

  useEffect(() => {
    sound.setMuted(muted);
    return () => sound.stopAmbient();
  }, [muted]);

  const handleKnock = () => {
    setKnocks((prev) => {
      const next = Math.min(3, prev + 1);
      if (!muted) sound.playTap();
      triggerHaptic(next === 3 ? 'pop' : 'tap');
      setAnnouncement(next === 3 ? 'Door unlocked. You can read the apology now.' : `Knock ${next} of 3.`);
      return next;
    });
  };

  const clearCloud = (idx: number) => {
    setClearedClouds((prev) => {
      if (prev.includes(idx)) return prev;
      const next = [...prev, idx];
      if (!muted) sound.playFlip();
      triggerHaptic('tap');
      if (next.length === 3) {
        setAnnouncement('Clouds cleared. Acknowledgment visible.');
      }
      return next;
    });
  };

  const resetAll = () => {
    sound.stopAmbient();
    setStage('door');
    setKnocks(0);
    setClearedClouds([]);
    setSquats(0);
    setOpenedPromises([]);
    setVerdict(null);
    onReplay?.();
  };

  const lastPromise = promises.length > 0 ? promises[promises.length - 1] : '';
  const cloudOpacity = Math.min(1, 0.22 + clearedClouds.length * 0.26);

  return (
    <div
      className="mm-root"
      style={{
        backgroundColor: themeObj.bg,
        color: themeObj.isDark ? '#F8FAFC' : '#1E1B4B',
      }}
      data-testid="missionmanana-experience"
    >
      <div className="mm-sr-only" aria-live="polite">{announcement}</div>

      <div className="mm-topbar">
        {hasMusic && (
          <button
            type="button"
            className="mm-icon-btn"
            aria-label={muted ? 'Unmute sounds' : 'Mute sounds'}
            onClick={() => setMuted((m) => !m)}
          >
            {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
        )}
      </div>

      <div className={`mm-stage ${mode === 'preview' ? 'is-preview' : ''}`}>
        {stage === 'door' && (
          <div style={{ textAlign: 'center', maxWidth: 360 }} data-testid="mm-door-stage">
            <div className="mm-door-wrap">
              <button
                type="button"
                className={`mm-door-btn ${knocks >= 1 ? `is-knock-${knocks}` : ''}`}
                data-testid="mm-door-btn"
                aria-label={`Knock on door (${knocks} of 3)`}
                onClick={handleKnock}
              >
                <div
                  style={{
                    background: '#FFF',
                    color: '#9F1239',
                    borderRadius: 10,
                    padding: '8px 10px',
                    fontSize: 12,
                    fontWeight: 800,
                    lineHeight: 1.3,
                    border: '2px solid #F43F5E',
                    maxWidth: '100%',
                    overflowWrap: 'anywhere',
                  }}
                >
                  {doorSign}
                </div>
                <span className="mm-door-latch" aria-hidden="true" />
              </button>
              <div
                className="mm-door-light"
                style={{ opacity: knocks / 3, transform: `scaleX(${0.4 + knocks * 0.25})` }}
                aria-hidden="true"
              />
            </div>

            <h1 className="mm-heading" style={{ fontSize: 30, color: 'inherit' }}>
              {recipient ? `${recipient}, may I talk for a minute?` : 'May I talk for a minute?'}
            </h1>
            {mistakeLine && (
              <p style={{ fontSize: 14, opacity: 0.88, lineHeight: 1.5, margin: '6px auto 14px', overflowWrap: 'anywhere' }}>
                {mistakeLine}
              </p>
            )}

            <div className="mm-controls">
              {knocks < 3 ? (
                <button type="button" className="mm-btn" onClick={handleKnock}>
                  Knock ({knocks}/3)
                </button>
              ) : (
                <button
                  type="button"
                  className="mm-btn"
                  data-testid="mm-enter-btn"
                  onClick={() => setStage('clouds')}
                >
                  Open gently →
                </button>
              )}
            </div>

            <div style={{ marginTop: 6 }}>
              <button
                type="button"
                className="mm-link-btn"
                data-testid="mm-skip-to-letter"
                onClick={() => setStage('promises')}
              >
                Read the apology directly
              </button>
            </div>
          </div>
        )}

        {stage === 'clouds' && (
          <div className="mm-card" data-testid="mm-clouds-stage">
            <h2 className="mm-heading">Clear the air</h2>
            <p style={{ fontSize: 13, color: '#475569', margin: 0 }}>
              Swipe or tap the clouds aside to read the acknowledgment.
            </p>

            <div className="mm-cloud-area">
              <div className="mm-ack-text" style={{ opacity: cloudOpacity }}>
                {mistakeLine || (sender ? `I hear you, and I am genuinely sorry. — ${sender}` : 'I hear you, and I am genuinely sorry.')}
              </div>

              <div className="mm-cloud-row">
                {['The silence', 'The hurt', 'My mistake'].map((label, idx) => {
                  const isCleared = clearedClouds.includes(idx);
                  return (
                    <button
                      key={idx}
                      type="button"
                      data-haptics="custom"
                      data-testid={`mm-cloud-${idx}`}
                      className={`mm-cloud-btn ${isCleared ? 'is-cleared' : ''}`}
                      onPointerDown={(e) => {
                        cloudDragRef.current = { pointerId: e.pointerId, idx, startX: e.clientX, dx: 0 };
                      }}
                      onPointerMove={(e) => {
                        if (cloudDragRef.current.pointerId !== e.pointerId || cloudDragRef.current.idx !== idx) return;
                        cloudDragRef.current.dx = e.clientX - cloudDragRef.current.startX;
                        if (Math.abs(cloudDragRef.current.dx) >= 34) {
                          cloudDragRef.current.pointerId = null;
                          clearCloud(idx);
                        }
                      }}
                      onPointerUp={() => { cloudDragRef.current.pointerId = null; }}
                      onClick={() => clearCloud(idx)}
                    >
                      {isCleared ? <Sun size={14} /> : <Cloud size={14} />}
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mm-controls">
              <button
                type="button"
                className="mm-btn"
                data-testid="mm-to-promises"
                onClick={() => setStage('promises')}
              >
                Read the apology →
              </button>
              {couponTitle && (
                <button
                  type="button"
                  className="mm-btn is-ghost"
                  data-testid="mm-to-coupon"
                  onClick={() => setStage('coupon')}
                >
                  Optional detour
                </button>
              )}
            </div>
          </div>
        )}

        {stage === 'coupon' && (
          <div className="mm-card" data-testid="mm-coupon-stage">
            <Gift size={26} color="#BE185D" style={{ marginBottom: 6 }} />
            <h2 className="mm-heading">Peace-Offering Coupon (Optional)</h2>
            <div style={{ border: '2px dashed #be185d', background: '#fff5f8', borderRadius: 14, padding: 16, margin: '12px 0 16px' }}>
              <div style={{ fontSize: 18, fontWeight: 800, color: '#1e1b4b', overflowWrap: 'anywhere' }}>
                {couponTitle}
              </div>
              {couponNote && (
                <div style={{ fontSize: 13, color: '#475569', marginTop: 6, overflowWrap: 'anywhere' }}>
                  {couponNote}
                </div>
              )}
            </div>
            <div className="mm-controls">
              <button type="button" className="mm-btn is-ghost" onClick={() => setStage('uthak')}>
                Playful sorry challenge
              </button>
              <button type="button" className="mm-btn" onClick={() => setStage('promises')}>
                Read the letter →
              </button>
            </div>
          </div>
        )}

        {stage === 'uthak' && (
          <div className="mm-card" data-testid="mm-uthak-stage">
            <h2 className="mm-heading">3 Earnest Sorry Taps (Optional)</h2>
            <p style={{ fontSize: 13.5, color: '#475569', margin: '0 0 14px' }}>
              {sender ? `${sender} owes you 3 sincere sorry taps (${squats}/3).` : `${squats}/3 completed.`}
            </p>
            <div className="mm-controls">
              <button
                type="button"
                className="mm-btn is-ghost"
                data-testid="mm-squat-btn"
                onClick={() => {
                  setSquats((s) => Math.min(3, s + 1));
                  if (!muted) sound.playTap();
                }}
              >
                Tap ({squats}/3)
              </button>
              <button type="button" className="mm-btn" onClick={() => setStage('promises')}>
                Read the letter →
              </button>
            </div>
          </div>
        )}

        {stage === 'promises' && (
          <div className="mm-card" data-testid="mm-promises-stage">
            {promises.length > 0 && (
              <>
                <h2 className="mm-heading">Paper Promises</h2>
                <p style={{ fontSize: 12.5, color: '#475569', margin: '0 0 8px' }}>
                  Tap any strip to unfold it.
                </p>
                <div className="mm-promise-list">
                  {promises.map((pText, idx) => {
                    const isOpen = openedPromises.includes(idx);
                    return (
                      <button
                        key={idx}
                        type="button"
                        data-testid={`mm-promise-${idx}`}
                        className={`mm-promise-card ${isOpen ? 'is-open' : ''}`}
                        onClick={() => {
                          setOpenedPromises((prev) => (prev.includes(idx) ? prev : [...prev, idx]));
                          if (!muted) sound.playFlip();
                          triggerHaptic('tap');
                        }}
                      >
                        {isOpen ? pText : `Promise ${idx + 1} · Tap to unfold`}
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            <div className="mm-letter-box" data-testid="mm-letter-box">
              {lastPromise && openedPromises.includes(promises.length - 1) && (
                <div className="mm-bookmark">Bookmark: {lastPromise.slice(0, 48)}{lastPromise.length > 48 ? '…' : ''}</div>
              )}
              <div style={{ fontSize: 11.5, fontWeight: 800, color: '#9f1239', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 6 }}>
                Apology Letter {sender ? `· From ${sender}` : ''}
              </div>
              <p style={{ fontSize: 15, lineHeight: 1.7, color: '#1e293b', margin: 0, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                {maafiLetter || 'I am truly sorry and wanted to own my mistake clearly.'}
              </p>
            </div>

            <div className="mm-controls">
              <button
                type="button"
                className="mm-btn"
                data-testid="mm-to-verdict"
                onClick={() => setStage('verdict')}
              >
                When you’re ready →
              </button>
            </div>
          </div>
        )}

        {stage === 'verdict' && (
          <div className="mm-card" data-testid="mm-verdict-stage">
            <h2 className="mm-heading">No pressure — it’s completely your call</h2>
            <p style={{ fontSize: 13.5, color: '#475569', margin: '0 0 18px', lineHeight: 1.55 }}>
              Take whatever time you need. Your response is private on this screen.
            </p>
            <div className="mm-controls">
              <button
                type="button"
                className="mm-btn"
                data-testid="mm-forgive-btn"
                onClick={() => {
                  setVerdict('forgiven');
                  if (!muted) sound.playFlip();
                  triggerHaptic('pop');
                  setStage('outcome');
                }}
              >
                I forgive you
              </button>
              <button
                type="button"
                className="mm-btn is-ghost"
                data-testid="mm-space-btn"
                onClick={() => {
                  setVerdict('space');
                  if (!muted) sound.playTap();
                  triggerHaptic('tap');
                  setStage('outcome');
                }}
              >
                I need a little time
              </button>
            </div>
          </div>
        )}

        {stage === 'outcome' && (
          <div className="mm-card" data-testid="mm-outcome-stage" data-verdict={verdict || ''}>
            <h2 className="mm-heading">
              {verdict === 'forgiven'
                ? 'Thank you for hearing me out'
                : 'Take all the time you need'}
            </h2>
            <p style={{ fontSize: 14.5, lineHeight: 1.65, color: '#334155', margin: '0 0 18px' }}>
              {verdict === 'forgiven'
                ? (sender ? `${sender} appreciates you listening. No rush on anything else.` : 'Thank you for listening.')
                : 'That is completely okay. Nothing has been sent or implied — this letter stays here if you ever want to revisit it.'}
            </p>
            <div className="mm-controls">
              <button type="button" className="mm-btn is-ghost" onClick={() => setStage('promises')}>
                Reread letter
              </button>
              <button type="button" className="mm-btn" data-testid="mm-replay" onClick={resetAll}>
                <RotateCcw size={14} /> Replay
              </button>
              {onShare && (
                <button type="button" className="mm-btn is-ghost" onClick={onShare}>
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
