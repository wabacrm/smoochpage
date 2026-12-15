import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Heart,
  Play,
  RotateCcw,
  Share2,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { resolveActiveScenes } from '../runtime';
import type { TemplateExperienceProps } from '../types';
import { STARLIGHT_CAKES, type StarlightData } from './manifest';
import './starlight.css';

function playChime(muted: boolean): void {
  if (muted || typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.04, ctx.currentTime + idx * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + idx * 0.08 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.08);
      osc.stop(ctx.currentTime + idx * 0.08 + 0.36);
    });
  } catch {
    // Ignore audio context blocks
  }
}

export const StarlightExperience: React.FC<TemplateExperienceProps<StarlightData>> = ({
  manifest,
  data,
  mode,
  onUnlockCheckout,
  onShare,
  onReplay,
}) => {
  const photos = useMemo(
    () => (Array.isArray(data.photos) ? data.photos.filter((p) => Boolean(p.localPreviewUrl || p.url)) : []),
    [data.photos]
  );

  const activeScenes = useMemo(() => {
    const skip = new Set<string>();
    if (photos.length === 0) {
      skip.add('memory-gallery');
    }
    return resolveActiveScenes(manifest.scenes, skip);
  }, [manifest.scenes, photos.length]);

  const [sceneIdx, setSceneIdx] = useState(0);
  const [muted, setMuted] = useState(true);
  const [bowPull, setBowPull] = useState(0);
  const [bowReleased, setBowReleased] = useState(false);
  const [candleBlown, setCandleBlown] = useState(false);
  const [poppedIndices, setPoppedIndices] = useState<number[]>([]);
  const [sealOpened, setSealOpened] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [videoPlaying, setVideoPlaying] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const dragStartX = useRef<number | null>(null);

  const currentScene = activeScenes[Math.min(sceneIdx, activeScenes.length - 1)] ?? activeScenes[0];
  const recipient = (data.recipientName || 'Star').trim();
  const sender = (data.senderName || 'Someone Special').trim();
  const ageText = data.age ? `${data.age}th ` : '';
  const selectedCake = STARLIGHT_CAKES.find((c) => c.id === data.cake) ?? STARLIGHT_CAKES[1];
  const balloons = useMemo(
    () => (Array.isArray(data.balloons) && data.balloons.length === 5
      ? data.balloons.map((b, i) => (b || '').trim() || `Wish #${i + 1}`)
      : ['Wish #1', 'Wish #2', 'Wish #3', 'Wish #4', 'Wish #5']),
    [data.balloons]
  );

  useEffect(() => {
    if (sceneIdx >= activeScenes.length) {
      setSceneIdx(Math.max(0, activeScenes.length - 1));
    }
  }, [activeScenes.length, sceneIdx]);

  const canAdvance = useMemo(() => {
    if (!currentScene) return false;
    if (currentScene.id === 'cupid-gate') return bowReleased;
    if (currentScene.id === 'balloon-pops') return poppedIndices.length >= 5;
    return true;
  }, [currentScene, bowReleased, poppedIndices.length]);

  const handleReleaseBow = () => {
    setBowPull(100);
    setBowReleased(true);
    playChime(muted);
  };

  const handleReplay = () => {
    setSceneIdx(0);
    setBowPull(0);
    setBowReleased(false);
    setCandleBlown(false);
    setPoppedIndices([]);
    setSealOpened(false);
    setVideoPlaying(false);
    onReplay?.();
  };

  const goNext = () => {
    if (!canAdvance) return;
    setSceneIdx((i) => Math.min(activeScenes.length - 1, i + 1));
  };

  const goPrev = () => {
    setSceneIdx((i) => Math.max(0, i - 1));
  };

  return (
    <div
      className={`sl-stage ${mode === 'published' ? 'sl-stage-fullscreen' : ''}`}
      data-testid="starlight-experience"
      data-mode={mode}
    >
      <div className="sl-stage-top">
        <span className="sl-stage-badge">
          {mode === 'preview' ? 'PREVIEW' : 'KEEPSAKE'} · Scene {sceneIdx + 1}/{activeScenes.length}
        </span>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <button
            type="button"
            className="sl-btn"
            style={{ padding: '6px 10px' }}
            aria-label={muted ? 'Unmute sound' : 'Mute sound'}
            onClick={() => {
              const next = !muted;
              setMuted(next);
              if (!next) playChime(false);
            }}
          >
            {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
          </button>
        </div>
      </div>

      <div className="sl-stage-body">
        {currentScene?.id === 'cupid-gate' && (
          <>
            <p style={{ margin: 0, fontSize: 12, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#fde68a' }}>
              A Starlight Surprise For {recipient}
            </p>
            <h2 className="sl-kinetic-title">Pull Cupid’s Bow to Begin</h2>
            <div
              role="button"
              tabIndex={0}
              aria-label="Pull Cupid's bow to unlock birthday surprise"
              onPointerDown={(e) => {
                dragStartX.current = e.clientX;
              }}
              onPointerMove={(e) => {
                if (dragStartX.current === null || bowReleased) return;
                const delta = Math.max(0, Math.min(100, Math.abs(e.clientX - dragStartX.current)));
                setBowPull(delta);
                if (delta >= 65) {
                  dragStartX.current = null;
                  handleReleaseBow();
                }
              }}
              onPointerUp={() => {
                if (dragStartX.current !== null && !bowReleased) {
                  handleReleaseBow();
                }
                dragStartX.current = null;
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleReleaseBow();
                }
              }}
              style={{
                width: 220,
                padding: 18,
                borderRadius: 20,
                border: '1px dashed rgba(253, 230, 138, 0.45)',
                background: 'rgba(255,255,255,0.06)',
                cursor: 'pointer',
                userSelect: 'none',
              }}
            >
              <svg viewBox="0 0 180 100" width="180" height="100" aria-hidden="true">
                <path d="M 40 12 Q 115 50 40 88" fill="none" stroke="#fde68a" strokeWidth="4" strokeLinecap="round" />
                <line
                  x1="40"
                  y1="12"
                  x2={40 - Math.round(bowPull * 0.2)}
                  y2="50"
                  stroke="#f9a8d4"
                  strokeWidth="2"
                />
                <line
                  x1={40 - Math.round(bowPull * 0.2)}
                  y1="50"
                  x2="40"
                  y2="88"
                  stroke="#f9a8d4"
                  strokeWidth="2"
                />
                <line
                  x1={40 - Math.round(bowPull * 0.2)}
                  y1="50"
                  x2={bowReleased ? 165 : 120}
                  y2="50"
                  stroke="#ffffff"
                  strokeWidth="2.5"
                />
                <polygon points={`${bowReleased ? 168 : 123},50 ${bowReleased ? 156 : 111},44 ${bowReleased ? 156 : 111},56`} fill="#f472b6" />
              </svg>
              <div style={{ fontSize: 12, color: '#fbcfe8', marginTop: 6 }}>
                {bowReleased ? 'Arrow launched! Tap Next to enter ✨' : 'Drag bowstring or tap here'}
              </div>
            </div>
            {!bowReleased && (
              <button type="button" className="sl-btn sl-btn-gold" onClick={handleReleaseBow}>
                Tap to Launch Arrow ✨
              </button>
            )}
          </>
        )}

        {currentScene?.id === 'kinetic-type' && (
          <>
            <p style={{ margin: 0, fontSize: 13, color: '#f9a8d4', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
              Tonight Belongs To You
            </p>
            <h2 className="sl-kinetic-title">
              Happy {ageText}Birthday, {recipient}!
            </h2>
            <p style={{ maxWidth: 360, fontSize: 14, color: '#e2d9f3', lineHeight: 1.6 }}>
              Crafted with starlight and love by <strong>{sender}</strong>.
            </p>
          </>
        )}

        {currentScene?.id === 'heart-tree' && (
          <>
            <h2 className="sl-kinetic-title" style={{ fontSize: 26 }}>Blooming Heart Tree</h2>
            <svg viewBox="0 0 220 200" width="210" height="190" aria-label="Blooming heart tree">
              <path d="M110 185 C110 140 105 118 110 92" stroke="#d4a373" strokeWidth="10" strokeLinecap="round" fill="none" />
              <path d="M110 125 L80 95 M110 115 L142 90" stroke="#d4a373" strokeWidth="6" strokeLinecap="round" fill="none" />
              {[
                [76, 84, '#f472b6'], [110, 62, '#fb7185'], [142, 82, '#fbbf24'],
                [92, 68, '#f9a8d4'], [128, 68, '#f43f5e'], [110, 86, '#fde68a'],
              ].map(([cx, cy, fill], i) => (
                <circle key={i} cx={cx as number} cy={cy as number} r="16" fill={fill as string} opacity="0.88" />
              ))}
            </svg>
            <p style={{ fontSize: 13, color: '#e2d9f3', maxWidth: 340 }}>
              Every bloom carries a wish for your happiest year ahead, {recipient}.
            </p>
          </>
        )}

        {currentScene?.id === 'cake-wish' && (
          <>
            <h2 className="sl-kinetic-title" style={{ fontSize: 26 }}>{selectedCake.name}</h2>
            <svg viewBox="0 0 200 160" width="190" height="150" aria-label={selectedCake.name}>
              <rect x="42" y="88" width="116" height="48" rx="12" fill={selectedCake.sponge} />
              <path d="M42 92 Q62 106 82 92 T122 92 T158 92 L158 86 L42 86 Z" fill={selectedCake.frosting} />
              <rect x="96" y="46" width="8" height="40" rx="3" fill="#fff8f0" />
              {!candleBlown && (
                <ellipse cx="100" cy="36" rx="7" ry="11" fill={selectedCake.accent} />
              )}
            </svg>
            <button
              type="button"
              className="sl-btn sl-btn-gold"
              onClick={() => {
                setCandleBlown(true);
                playChime(muted);
              }}
            >
              {candleBlown ? '✨ Wish Made! ✨' : 'Make a Wish & Blow Candle 🕯️'}
            </button>
          </>
        )}

        {currentScene?.id === 'balloon-pops' && (
          <>
            <h2 className="sl-kinetic-title" style={{ fontSize: 24 }}>
              Pop All 5 Balloons ({poppedIndices.length}/5)
            </h2>
            <div className="sl-balloon-grid">
              {balloons.map((msg, idx) => {
                const popped = poppedIndices.includes(idx);
                return (
                  <button
                    key={idx}
                    type="button"
                    className={`sl-balloon ${popped ? 'is-popped' : ''}`}
                    onClick={() => {
                      if (!popped) {
                        setPoppedIndices((prev) => [...prev, idx]);
                        playChime(muted);
                      }
                    }}
                  >
                    {popped ? msg : `Tap #${idx + 1} 🎈`}
                  </button>
                );
              })}
            </div>
            {poppedIndices.length < 5 && (
              <p style={{ margin: 0, fontSize: 12, color: '#fbcfe8' }}>
                Pop every balloon to unlock the next scene.
              </p>
            )}
          </>
        )}

        {currentScene?.id === 'memory-gallery' && (
          <>
            <h2 className="sl-kinetic-title" style={{ fontSize: 24 }}>Fairy-Light Memory Gallery</h2>
            <div className="sl-gallery-grid">
              {photos.map((p) => (
                <figure key={p.id} className="sl-polaroid" style={{ margin: 0 }}>
                  <img src={p.localPreviewUrl || p.url} alt={p.caption || 'Memory'} />
                  {p.caption && (
                    <figcaption style={{ fontSize: 11, marginTop: 6, color: '#4a3540' }}>{p.caption}</figcaption>
                  )}
                </figure>
              ))}
            </div>
          </>
        )}

        {currentScene?.id === 'wax-letter' && (
          <>
            <h2 className="sl-kinetic-title" style={{ fontSize: 24 }}>Wax-Sealed Personal Letter</h2>
            {!sealOpened ? (
              <button
                type="button"
                className="sl-wax-card"
                style={{ textAlign: 'center', cursor: 'pointer' }}
                onClick={() => {
                  setSealOpened(true);
                  playChime(muted);
                }}
              >
                <div style={{ width: 52, height: 52, borderRadius: '50%', background: '#9f1239', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: 10 }}>
                  <Heart size={22} />
                </div>
                <div style={{ fontWeight: 700, fontSize: 16 }}>A Sealed Letter from {sender}</div>
                <div style={{ fontSize: 12, color: '#6b5b65', marginTop: 4 }}>Tap or press Enter to break the wax seal</div>
              </button>
            ) : (
              <div className="sl-wax-card">
                <div style={{ fontSize: 12, color: '#8e2f43', fontWeight: 700, marginBottom: 8 }}>Dear {recipient},</div>
                <p style={{ margin: 0, fontSize: 14, lineHeight: 1.65, whiteSpace: 'pre-wrap' }}>
                  {data.letter || 'Wishing you the brightest birthday filled with love and starlight.'}
                </p>
                <div style={{ marginTop: 12, fontSize: 13, fontWeight: 700, textAlign: 'right', color: '#8e2f43' }}>
                  — {sender}
                </div>
              </div>
            )}
          </>
        )}

        {currentScene?.id === 'surprise-video' && (
          <>
            <h2 className="sl-kinetic-title" style={{ fontSize: 24 }}>Balloon-Suspended Surprise</h2>
            {!videoError ? (
              <div style={{ width: '100%', maxWidth: 360 }}>
                <video
                  ref={videoRef}
                  src="/assets/starlight/surprise-video.mp4"
                  playsInline
                  muted={muted}
                  controls={videoPlaying}
                  onError={() => setVideoError(true)}
                  style={{ width: '100%', borderRadius: 14, border: '1px solid rgba(255,255,255,0.2)', background: '#160d28' }}
                />
                {!videoPlaying && (
                  <div style={{ marginTop: 10, display: 'flex', gap: 8, justifyContent: 'center' }}>
                    <button
                      type="button"
                      className="sl-btn sl-btn-gold"
                      onClick={() => {
                        setVideoPlaying(true);
                        videoRef.current?.play().catch(() => setVideoError(true));
                      }}
                    >
                      <Play size={14} /> Play Surprise
                    </button>
                    <button type="button" className="sl-btn" onClick={goNext}>Skip</button>
                  </div>
                )}
              </div>
            ) : (
              <div style={{ padding: 20, borderRadius: 16, background: 'rgba(255,255,255,0.08)', maxWidth: 340 }}>
                <Sparkles size={28} color="#fde68a" />
                <p style={{ fontSize: 13, color: '#e2d9f3', margin: '10px 0 0' }}>
                  Floating starlight lanterns carry all our best wishes straight to you, {recipient}!
                </p>
              </div>
            )}
          </>
        )}

        {currentScene?.id === 'grand-finale' && (
          <>
            <Sparkles size={36} color="#fde68a" />
            <h2 className="sl-kinetic-title">Happy Birthday, {recipient}!</h2>
            <p style={{ fontSize: 14, color: '#e2d9f3', maxWidth: 340 }}>
              Forever your keepsake from <strong>{sender}</strong>.
            </p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
              <button type="button" className="sl-btn" onClick={handleReplay}>
                <RotateCcw size={14} /> Replay
              </button>
              {mode === 'published' && onShare && (
                <button type="button" className="sl-btn sl-btn-gold" onClick={onShare}>
                  <Share2 size={14} /> Share
                </button>
              )}
              {mode === 'preview' && onUnlockCheckout && (
                <button type="button" className="sl-btn sl-btn-gold" onClick={onUnlockCheckout}>
                  Publish & Unlock Keepsake ✨
                </button>
              )}
            </div>
          </>
        )}
      </div>

      <div className="sl-stage-nav">
        <button type="button" className="sl-btn" disabled={sceneIdx === 0} onClick={goPrev}>
          <ChevronLeft size={15} /> Back
        </button>
        <button
          type="button"
          className="sl-btn sl-btn-gold"
          disabled={sceneIdx >= activeScenes.length - 1 || !canAdvance}
          onClick={goNext}
        >
          Next <ChevronRight size={15} />
        </button>
      </div>
    </div>
  );
};
