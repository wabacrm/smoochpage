import React, { useEffect, useMemo, useRef, useState } from 'react';
import { sound } from '../../utils/sound';
import type { TemplateManifest } from '../types';
import { MIDNIGHTBDAY_DEFAULT_DATA, type MidnightBdayData } from './manifest';
import './midnightbday.css';

interface Props {
  manifest: TemplateManifest;
  data: Partial<MidnightBdayData>;
  mode: 'preview' | 'published';
  cardId?: string;
  onShare?: () => void;
}

const BALLOON_COLORS = ['#F472B6', '#FACC15', '#A78BFA', '#34D399', '#FB7185'];

export const MidnightBdayExperience: React.FC<Props> = ({ data, mode, onShare }) => {
  const merged: MidnightBdayData = useMemo(
    () => ({
      ...MIDNIGHTBDAY_DEFAULT_DATA,
      ...data,
      wishes:
        Array.isArray(data.wishes) && data.wishes.length > 0
          ? data.wishes
          : MIDNIGHTBDAY_DEFAULT_DATA.wishes,
      memories:
        Array.isArray(data.memories) && data.memories.length > 0
          ? data.memories
          : MIDNIGHTBDAY_DEFAULT_DATA.memories,
    }),
    [data]
  );

  // 0: Bow & Arrow, 1: Heart Tree, 2: Cake, 3: 5 Balloons, 4: Memory Polaroid, 5: Lined Letter, 6: Kittens Video, 7: Finale
  const [scene, setScene] = useState(0);
  const [pullDist, setPullDist] = useState(0);
  const [arrowShot, setArrowShot] = useState(false);
  const [candlesLit, setCandlesLit] = useState(true);
  const [popped, setPopped] = useState<number[]>([]);
  const [memIdx, setMemIdx] = useState(0);
  const [muted, setMuted] = useState(merged.musicTrack === 'silent');
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    sound.setMuted(muted);
    return () => sound.stopAmbient();
  }, [muted]);

  const shootArrow = () => {
    if (arrowShot) return;
    setArrowShot(true);
    setPullDist(0);
    sound.playCelebration();
    setTimeout(() => {
      setScene(1);
      setArrowShot(false);
    }, 550);
  };

  const balloons = merged.wishes.slice(0, 5);
  const isLightIntro = scene <= 1;

  return (
    <div
      className={`mbd-root ${isLightIntro ? 'mbd-intro-bg' : 'mbd-night-bg'}`}
      data-testid="midnightbday-experience"
    >
      <div className="mbd-topbar">
        <span style={{ fontSize: 12, fontWeight: 700, opacity: 0.85 }}>
          {mode === 'preview' ? 'Sample · Midnight Birthday Bash' : `For ${merged.recipientName}`}
        </span>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            className="mbd-pill-btn"
            style={{ borderColor: isLightIntro ? 'rgba(122,35,66,0.25)' : undefined }}
            onClick={() => setMuted((m) => !m)}
          >
            {muted ? '🔇' : '🔊'}
          </button>
          {onShare && (
            <button
              type="button"
              className="mbd-pill-btn"
              style={{ borderColor: isLightIntro ? 'rgba(122,35,66,0.25)' : undefined }}
              onClick={onShare}
            >
              Share
            </button>
          )}
        </div>
      </div>

      {/* SCENE 0: Bow & Arrow Intro */}
      {scene === 0 && (
        <div className="mbd-stage">
          <div style={{ fontStyle: 'italic', fontSize: 16, marginBottom: 14, opacity: 0.85 }}>
            a little something, for you
          </div>
          <svg
            viewBox="0 0 100 92"
            className="mbd-glow-heart"
            style={{
              transform: arrowShot ? 'scale(1.22)' : undefined,
              transition: 'transform 0.3s ease',
            }}
          >
            <defs>
              <radialGradient id="mbdHeartGrad" cx="35%" cy="30%" r="70%">
                <stop offset="0%" stopColor="#FF9EBB" />
                <stop offset="55%" stopColor="#EC4899" />
                <stop offset="100%" stopColor="#9D174D" />
              </radialGradient>
            </defs>
            <path
              d="M50 86 C20 64 4 44 4 26 C4 12 15 4 28 4 C38 4 46 10 50 18 C54 10 62 4 72 4 C85 4 96 12 96 26 C96 44 80 64 50 86 Z"
              fill="url(#mbdHeartGrad)"
            />
            <ellipse cx="28" cy="22" rx="9" ry="5" fill="#FFFFFF" opacity="0.55" transform="rotate(-25 28 22)" />
          </svg>

          <div
            className="mbd-bow-area"
            onPointerDown={(e) => {
              dragStartRef.current = { x: e.clientX, y: e.clientY };
            }}
            onPointerMove={(e) => {
              if (!dragStartRef.current) return;
              const dx = e.clientX - dragStartRef.current.x;
              const dy = e.clientY - dragStartRef.current.y;
              setPullDist(Math.min(36, Math.hypot(dx, dy)));
            }}
            onPointerUp={() => {
              dragStartRef.current = null;
              shootArrow();
            }}
            onClick={shootArrow}
            role="button"
            tabIndex={0}
            aria-label="Pull and release bow"
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') shootArrow();
            }}
          >
            <svg viewBox="0 0 140 120" style={{ width: 160, height: 130, overflow: 'visible' }}>
              <path
                d="M28 22 Q98 16 112 92"
                fill="none"
                stroke="#6B2D18"
                strokeWidth="5"
                strokeLinecap="round"
              />
              <line
                x1="28"
                y1="22"
                x2={64 - pullDist * 0.6}
                y2={56 + pullDist * 0.6}
                stroke="#8D493A"
                strokeWidth="2"
              />
              <line
                x1="112"
                y1="92"
                x2={64 - pullDist * 0.6}
                y2={56 + pullDist * 0.6}
                stroke="#8D493A"
                strokeWidth="2"
              />
              <g
                style={{
                  transform: arrowShot
                    ? 'translate(40px, -110px)'
                    : `translate(${-pullDist * 0.5}px, ${pullDist * 0.5}px)`,
                  transition: arrowShot ? 'transform 0.45s cubic-bezier(0.2, 0.9, 0.3, 1)' : 'none',
                }}
              >
                <line x1="48" y1="74" x2="96" y2="26" stroke="#78350F" strokeWidth="3.5" />
                <polygon points="96,26 86,28 94,36" fill="#F43F5E" />
                <polygon points="48,74 42,66 52,70" fill="#EC4899" />
              </g>
            </svg>
          </div>

          <button
            type="button"
            className="mbd-coral-cta"
            onClick={shootArrow}
            style={{ letterSpacing: '0.12em', fontSize: 12, padding: '10px 22px' }}
          >
            PULL &amp; RELEASE 💘
          </button>
        </div>
      )}

      {/* SCENE 1: Heart-Blooming Tree */}
      {scene === 1 && (
        <div className="mbd-stage">
          <svg viewBox="0 0 220 200" style={{ width: 220, height: 200, marginBottom: 8 }}>
            <path d="M110 195 L110 95" stroke="#5C2D38" strokeWidth="10" strokeLinecap="round" />
            <path d="M110 120 Q80 85 55 55" fill="none" stroke="#5C2D38" strokeWidth="6" strokeLinecap="round" />
            <path d="M110 112 Q140 80 168 50" fill="none" stroke="#5C2D38" strokeWidth="6" strokeLinecap="round" />
            <path d="M110 98 Q95 62 85 38" fill="none" stroke="#5C2D38" strokeWidth="4" strokeLinecap="round" />
            <path d="M110 98 Q128 62 142 38" fill="none" stroke="#5C2D38" strokeWidth="4" strokeLinecap="round" />
            {[
              [88, 70, '#F472B6'],
              [125, 65, '#FB7185'],
              [108, 48, '#FBBF24'],
              [66, 52, '#EC4899'],
              [154, 48, '#F43F5E'],
              [108, 86, '#F472B6'],
              [136, 84, '#FB923C'],
            ].map(([cx, cy, col], i) => (
              <circle key={i} cx={Number(cx)} cy={Number(cy)} r="13" fill={String(col)} opacity="0.88" />
            ))}
          </svg>
          <div style={{ fontStyle: 'italic', fontSize: 13, opacity: 0.8 }}>
            it&apos;s officially your day
          </div>
          <h1 style={{ fontSize: 30, fontWeight: 900, margin: '4px 0 16px', color: '#BE185D' }}>
            Happy Birthday, {merged.recipientName}
          </h1>
          <button
            type="button"
            className="mbd-coral-cta"
            onClick={() => {
              setScene(2);
              sound.playTap();
            }}
          >
            Enter the Midnight Bash ✨
          </button>
        </div>
      )}

      {/* SCENE 2: Cake Scene */}
      {scene === 2 && (
        <div className="mbd-stage">
          <h2 style={{ fontSize: 22, fontWeight: 800, margin: '0 0 6px' }}>
            First things first 🎂
          </h2>
          <p style={{ fontSize: 13, opacity: 0.78, margin: '0 0 12px' }}>
            {candlesLit ? merged.cakeWishPrompt : 'Wish locked in! ✨'}
          </p>
          <div className="mbd-cake-wrap">
            <div style={{ display: 'flex', gap: 18, marginBottom: -4, zIndex: 2 }}>
              {[0, 1, 2].map((i) => (
                <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  {candlesLit && (
                    <div
                      style={{
                        width: 10,
                        height: 14,
                        borderRadius: '50% 50% 45% 45%',
                        background: 'radial-gradient(#FEF08A, #F97316)',
                        boxShadow: '0 0 12px #FACC15',
                        marginBottom: 2,
                      }}
                    />
                  )}
                  <div style={{ width: 8, height: 26, borderRadius: 4, background: '#FFFBEB' }} />
                </div>
              ))}
            </div>
            <div className="mbd-cake-tier">
              <div className="mbd-cake-icing" />
            </div>
            <div className="mbd-cake-plate" />
          </div>
          <div style={{ fontSize: 12.5, opacity: 0.75, marginBottom: 16 }}>
            {candlesLit ? 'Baking something sweet...' : 'Candles blown! Ready for the balloons'}
          </div>
          <button
            type="button"
            className="mbd-coral-cta"
            onClick={() => {
              if (candlesLit) {
                setCandlesLit(false);
                sound.playCelebration();
              } else {
                setScene(3);
                sound.playTap();
              }
            }}
          >
            {candlesLit ? '💨 Blow the candles' : 'Pop the balloons 🎈 ›'}
          </button>
        </div>
      )}

      {/* SCENE 3: 5 Floating Balloons */}
      {scene === 3 && (
        <div className="mbd-stage">
          <h2 style={{ fontSize: 22, fontWeight: 800, margin: '0 0 6px' }}>
            Pop the balloons 🎈
          </h2>
          <p style={{ fontSize: 12.5, opacity: 0.8, margin: '0 0 10px' }}>
            {balloons.length} balloons. Each one holds a reason you&apos;re loved. Pop them all ({popped.length}/{balloons.length})
          </p>
          <div className="mbd-balloons-grid">
            {balloons.map((reason, idx) => {
              const isPopped = popped.includes(idx);
              return isPopped ? (
                <div
                  key={idx}
                  style={{
                    background: 'rgba(255,255,255,0.12)',
                    border: '1px solid rgba(255,255,255,0.22)',
                    borderRadius: 12,
                    padding: '8px 12px',
                    fontSize: 12.5,
                    fontWeight: 600,
                    maxWidth: 260,
                  }}
                >
                  ✨ {reason}
                </div>
              ) : (
                <button
                  key={idx}
                  type="button"
                  className="mbd-balloon-btn"
                  aria-label={`Pop balloon ${idx + 1}`}
                  style={{
                    background: BALLOON_COLORS[idx % BALLOON_COLORS.length],
                    animationDelay: `${idx * 0.25}s`,
                  }}
                  onClick={() => {
                    setPopped((p) => [...p, idx]);
                    sound.playTap();
                  }}
                />
              );
            })}
          </div>
          <button
            type="button"
            className="mbd-coral-cta"
            onClick={() => {
              setScene(4);
              sound.playTap();
            }}
          >
            Walk down memory lane 📸
          </button>
        </div>
      )}

      {/* SCENE 4: Memory Lane Polaroid */}
      {scene === 4 && (
        <div className="mbd-stage">
          <h2 style={{ fontSize: 22, fontWeight: 800, margin: '0 0 4px' }}>
            A walk down memory lane
          </h2>
          <div style={{ fontSize: 12.5, opacity: 0.78, marginBottom: 10 }}>
            a moment worth keeping 📸
          </div>
          <div style={{ display: 'flex', gap: 14, justifyContent: 'center', marginBottom: 4 }}>
            {[0, 1, 2, 3, 4].map((b) => (
              <span
                key={b}
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  background: '#FDE68A',
                  boxShadow: '0 0 12px #FACC15',
                }}
              />
            ))}
          </div>
          <div className="mbd-polaroid">
            <img
              src={merged.memories[memIdx]?.photoUrl || MIDNIGHTBDAY_DEFAULT_DATA.memories[0].photoUrl}
              alt={merged.memories[memIdx]?.caption || 'Memory'}
            />
            <div style={{ marginTop: 10, fontSize: 13.5, fontWeight: 700 }}>
              {merged.memories[memIdx]?.caption}
            </div>
            {merged.memories.length > 1 && (
              <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginTop: 8 }}>
                <button
                  type="button"
                  className="mbd-pill-btn"
                  style={{ color: '#2B102F', borderColor: '#CBD5E1' }}
                  onClick={() => setMemIdx((i) => (i - 1 + merged.memories.length) % merged.memories.length)}
                >
                  ‹
                </button>
                <span style={{ fontSize: 11, alignSelf: 'center' }}>
                  {memIdx + 1} / {merged.memories.length}
                </span>
                <button
                  type="button"
                  className="mbd-pill-btn"
                  style={{ color: '#2B102F', borderColor: '#CBD5E1' }}
                  onClick={() => setMemIdx((i) => (i + 1) % merged.memories.length)}
                >
                  ›
                </button>
              </div>
            )}
          </div>
          <button
            type="button"
            className="mbd-coral-cta"
            onClick={() => {
              setScene(5);
              sound.playTap();
            }}
          >
            Keep going ✨
          </button>
        </div>
      )}

      {/* SCENE 5: Lined Stationery Letter */}
      {scene === 5 && (
        <div className="mbd-stage">
          <div className="mbd-letter-paper">
            <div style={{ fontWeight: 800, fontSize: 16, marginBottom: 6 }}>
              Dear {merged.recipientName},
            </div>
            <p style={{ margin: '0 0 12px' }}>{merged.letterBody}</p>
            <div style={{ textAlign: 'right', fontStyle: 'italic', fontWeight: 700 }}>
              With all my love,
              <br />— {merged.senderName}
            </div>
            <div
              style={{
                position: 'absolute',
                right: 14,
                bottom: 12,
                width: 26,
                height: 26,
                borderRadius: '50%',
                background: '#F59E0B',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 13,
              }}
            >
              💗
            </div>
          </div>
          <button
            type="button"
            className="mbd-coral-cta"
            onClick={() => {
              setScene(6);
              sound.playCelebration();
            }}
          >
            Continue
          </button>
        </div>
      )}

      {/* SCENE 6: Kittens Party Video Reel */}
      {scene === 6 && (
        <div className="mbd-stage">
          <div className="mbd-video-card">
            <video
              src="/assets/midnightbday/kittens-party.mp4"
              autoPlay
              loop
              playsInline
              muted={muted}
              style={{ width: '100%', display: 'block', maxHeight: 380, objectFit: 'cover' }}
            />
          </div>
          <button
            type="button"
            onClick={() => {
              setScene(7);
              sound.playCelebration();
            }}
            style={{
              marginTop: 14,
              background: 'transparent',
              border: 'none',
              color: '#FDE68A',
              fontSize: 13,
              fontWeight: 700,
              cursor: 'pointer',
              textDecoration: 'underline',
            }}
          >
            Skip →
          </button>
        </div>
      )}

      {/* SCENE 7: Cat Mascot & Fireworks Finale */}
      {scene === 7 && (
        <div className="mbd-stage">
          <h1 style={{ fontSize: 30, fontWeight: 900, margin: 0, lineHeight: 1.05, letterSpacing: '0.03em' }}>
            HAPPY
            <br />
            BIRTHDAY
          </h1>
          <div style={{ fontSize: 28, fontWeight: 900, fontStyle: 'italic', color: '#F59E0B', margin: '4px 0 10px' }}>
            {merged.recipientName}!
          </div>
          <img
            src="/assets/midnightbday/hero-cat.png"
            alt="Birthday cat with flowers"
            className="mbd-cat-mascot"
          />
          <p style={{ fontSize: 13, opacity: 0.85, margin: '10px 0 16px' }}>
            Made with love, just for you — <strong style={{ color: '#FBBF24' }}>{merged.senderName}</strong> 💛
          </p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
            {onShare ? (
              <button type="button" className="mbd-coral-cta" onClick={onShare}>
                Send it to {merged.recipientName} 🎁
              </button>
            ) : (
              <button
                type="button"
                className="mbd-coral-cta"
                onClick={() => {
                  setScene(0);
                  setCandlesLit(true);
                  setPopped([]);
                }}
              >
                Replay Surprise ↺
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
