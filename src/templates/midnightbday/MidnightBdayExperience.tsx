import React, { lazy, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  CreativeStageBoundary,
  sound,
  triggerHaptic,
  useCreativeCapabilities,
} from '../../creative';
import type { TemplateManifest } from '../types';
import { MIDNIGHTBDAY_DEFAULT_DATA, type MidnightBdayData } from './manifest';
import './midnightbday.css';

const Heart3DStage = lazy(() =>
  import('./MidnightBday3D').then((m) => ({ default: m.Heart3DStage }))
);
const Cake3DStage = lazy(() =>
  import('./MidnightBday3D').then((m) => ({ default: m.Cake3DStage }))
);

interface Props {
  manifest: TemplateManifest;
  data: Partial<MidnightBdayData>;
  mode: 'preview' | 'published';
  cardId?: string;
  onShare?: () => void;
}

import { BirthdayTree, Countdown, PromiseWheel, WishBalloons } from './BirthdayMoments';

const Heart2DFallback: React.FC<{ hit: boolean }> = ({ hit }) => (
  <div style={{ height: 220, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
    <svg
      viewBox="0 0 100 92"
      style={{
        width: 112,
        height: 112,
        filter: 'drop-shadow(0 0 24px rgba(236, 72, 153, 0.5))',
        transform: hit ? 'scale(1.2)' : 'scale(1)',
        transition: 'transform 0.3s ease',
      }}
    >
      <defs>
        <radialGradient id="mbdHeart2D" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FF9EBB" />
          <stop offset="55%" stopColor="#EC4899" />
          <stop offset="100%" stopColor="#9D174D" />
        </radialGradient>
      </defs>
      <path
        d="M50 86 C20 64 4 44 4 26 C4 12 15 4 28 4 C38 4 46 10 50 18 C54 10 62 4 72 4 C85 4 96 12 96 26 C96 44 80 64 50 86 Z"
        fill="url(#mbdHeart2D)"
      />
    </svg>
  </div>
);

const Cake2DFallback: React.FC<{ candlesLit: boolean }> = ({ candlesLit }) => (
  <div style={{ height: 260, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
    <svg viewBox="0 0 220 180" style={{ width: 220, height: 180 }}>
      <ellipse cx="110" cy="158" rx="88" ry="10" fill="#FFFFFF" opacity="0.9" />
      <rect x="44" y="96" width="132" height="58" rx="12" fill="#F472B6" />
      <rect x="42" y="94" width="136" height="18" rx="9" fill="#FFF8F4" />
      <rect x="66" y="56" width="88" height="42" rx="10" fill="#EC4899" />
      <rect x="64" y="54" width="92" height="14" rx="7" fill="#FFF8F4" />
      {[84, 110, 136].map((x) => (
        <g key={x}>
          <rect x={x - 3} y="28" width="6" height="26" rx="3" fill="#FEF3C7" />
          {candlesLit && <circle cx={x} cy="21" r="6" fill="#FACC15" />}
        </g>
      ))}
    </svg>
  </div>
);

const StarfieldFireworksCanvas: React.FC<{ fireworks: boolean; reducedMotion: boolean }> = ({
  fireworks,
  reducedMotion,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (reducedMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const resize = () => {
      canvas.width = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const stars = Array.from({ length: 48 }).map(() => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.8 + Math.random() * 1.8,
      p: Math.random() * Math.PI * 2,
    }));

    const sparks: { x: number; y: number; vx: number; vy: number; life: number; color: string }[] = [];
    let tick = 0;

    let target: {x:number;y:number} | null = null;
    const lightSky = (e: MouseEvent) => {
      if (!fireworks || (e.target instanceof Element && e.target.closest('button'))) return;
      const box=canvas.getBoundingClientRect();
      target={x:e.clientX-box.left,y:e.clientY-box.top};
      triggerHaptic('pop');
    };
    const root = canvas.parentElement;
    root?.addEventListener('click',lightSky);
    const frame = () => {
      tick++;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      for (const s of stars) {
        const alpha = 0.35 + 0.55 * Math.sin(tick * 0.03 + s.p);
        ctx.fillStyle = `rgba(255, 245, 230, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (fireworks && (target || tick % 48 === 0)) {
        const cx = target?.x ?? (0.2 + Math.random() * 0.6) * w;
        const cy = target?.y ?? (0.15 + Math.random() * 0.4) * h;
        target=null;
        const palette = ['#F472B6', '#FACC15', '#34D399', '#FB923C', '#A78BFA'];
        const col = palette[Math.floor(Math.random() * palette.length)];
        for (let i = 0; i < 20; i++) {
          const ang = (i / 20) * Math.PI * 2;
          const spd = 1.4 + Math.random() * 2.4;
          sparks.push({ x: cx, y: cy, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, life: 1, color: col });
        }
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.vy += 0.035;
        sp.life -= 0.018;
        if (sp.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = sp.life;
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => {
      root?.removeEventListener('click',lightSky);
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [fireworks, reducedMotion]);

  if (reducedMotion) return null;
  return <canvas ref={canvasRef} className="mbd-stars-canvas" aria-hidden="true" />;
};

export const MidnightBdayExperience: React.FC<Props> = ({ data, mode, onShare }) => {
  const caps = useCreativeCapabilities();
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

  const [scene, setScene] = useState(0);
  const [pullDist, setPullDist] = useState(0);
  const [arrowShot, setArrowShot] = useState(false);
  const [candlesLit, setCandlesLit] = useState(true);
  const [cakeSliced, setCakeSliced] = useState(false);
  const [promise, setPromise] = useState('');
  const swipe = useRef<{x:number; y:number} | null>(null);
  const arrowTimer = useRef<number | undefined>(undefined);
  useEffect(()=>()=>clearTimeout(arrowTimer.current),[]);
  const finishCountdown = React.useCallback(()=>{ sound.playCelebration(); setScene(2); },[]);
  const openParty = () => { triggerHaptic('celebrate'); setDoorsOpen(true); sound.playFlip(); };

  const [memIdx, setMemIdx] = useState(0);
  const [tilt, setTilt] = useState({ x: 0, y: -1.5 });
  const [envelopeOpen, setEnvelopeOpen] = useState(false);
  const [doorsOpen, setDoorsOpen] = useState(false);
  const [muted, setMuted] = useState(merged.musicTrack === 'silent');
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    sound.setMuted(muted);
    const visibility = () => {
      if (document.hidden) sound.stopAmbient();
      else if (!muted && merged.musicTrack !== 'silent' && scene > 0) sound.startAmbient(merged.musicTrack);
    };
    document.addEventListener('visibilitychange',visibility);
    return () => document.removeEventListener('visibilitychange',visibility);
  }, [muted, merged.musicTrack, scene]);
  useEffect(()=>()=>{sound.stopAmbient(); sound.setMuted(false);},[]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    stage.tabIndex = -1;
    if (scene > 0 || stage.parentElement?.contains(document.activeElement)) {
      stage.focus({preventScroll: true});
      const frame = stage.parentElement?.parentElement;
      if (frame && frame.scrollHeight > frame.clientHeight) frame.scrollTop = 0;
      else if (stage.parentElement?.getBoundingClientRect().top && mode==='published') window.scrollTo(0,0);
    }
    if (caps.reducedMotion) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        stageRef.current,
        { opacity: 0, y: 18, scale: 0.985 },
        { opacity: 1, y: 0, scale: 1, duration: 0.55, ease: 'power3.out' }
      );
    }, stageRef);
    return () => ctx.revert();
  }, [scene, caps.reducedMotion, mode]);

  const ensureAudioStarted = () => {
    if (!muted && merged.musicTrack !== 'silent' && !sound.isAmbientPlaying()) {
      sound.startAmbient(merged.musicTrack);
    }
  };

  const shootArrow = () => {
    if (arrowShot) return;
    ensureAudioStarted();
    triggerHaptic('heart');
    setArrowShot(true);
    setPullDist(0);
    sound.playHeartbeat();
    arrowTimer.current = window.setTimeout(() => {
      setScene(caps.reducedMotion ? 2 : 1);
      setArrowShot(false);
    }, caps.reducedMotion ? 0 : 520);
  };

  const prizes = (merged.prizes || []).filter(p=>p.trim());
  const moveMemory = (step:number) => {
    triggerHaptic('tap');
    setMemIdx(i=>(i+step+merged.memories.length)%merged.memories.length);
    sound.playFlip();
  };
  const isLightIntro = scene <= 2;

  return (
    <div
      className={`mbd-root ${isLightIntro ? 'mbd-intro-bg' : 'mbd-night-bg'}`}
      data-testid="midnightbday-experience" data-scene={scene} data-theme={merged.theme} data-haptics="custom"
    >
      {!isLightIntro && (
        <StarfieldFireworksCanvas fireworks={scene === 9} reducedMotion={caps.reducedMotion} />
      )}

      <div className="mbd-topbar">
        <span style={{ fontSize: 12.5, fontWeight: 700, opacity: 0.85 }}>
          {mode === 'preview' ? 'Sample · Midnight Birthday Bash' : `For ${merged.recipientName}`}
        </span>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            className="mbd-pill-btn"
            style={{ borderColor: isLightIntro ? 'rgba(122,35,66,0.25)' : undefined }}
            onClick={() => {
              const next = !muted;
              sound.setMuted(next);
              setMuted(next);
              if (!next && merged.musicTrack !== 'silent') sound.startAmbient(merged.musicTrack);
            }}
          >
            {muted ? '🔇 Muted' : '🔊 Music'}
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

      <div className="mbd-progress" aria-hidden="true">
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((idx) => (
          <span
            key={idx}
            className={`mbd-dot ${scene === idx ? 'active' : ''}`}
            style={{
              background:
                scene === idx
                  ? '#FF6B6B'
                  : isLightIntro
                    ? 'rgba(122,35,66,0.22)'
                    : 'rgba(255,255,255,0.25)',
            }}
          />
        ))}
      </div>

      {/* SCENE 0: 3D Heart + Interactive Elastic Bow */}
      {scene === 0 && (
        <div ref={stageRef} className="mbd-stage">
          <div style={{ fontStyle: 'italic', fontSize: 17, marginBottom: 4, opacity: 0.88 }}>
            a little something, for you
          </div>
          <CreativeStageBoundary fallback={<Heart2DFallback hit={arrowShot} />}>
            {caps.reducedMotion ? <Heart2DFallback hit={false}/> : <Heart3DStage hit={arrowShot} dpr={caps.dpr} />}
          </CreativeStageBoundary>

          <div
            className="mbd-bow-area"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              dragStartRef.current = { x: e.clientX, y: e.clientY };
            }}
            onPointerMove={(e) => {
              if (!dragStartRef.current) return;
              const dx = e.clientX - dragStartRef.current.x;
              const dy = e.clientY - dragStartRef.current.y;
              setPullDist(Math.min(38, Math.hypot(dx, dy)));
            }}
            onPointerCancel={()=>{ dragStartRef.current=null; setPullDist(0); }}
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
            <svg viewBox="0 0 140 120" style={{ width: 165, height: 132, overflow: 'visible' }}>
              <path d="M28 22 Q98 16 112 92" fill="none" stroke="#6B2D18" strokeWidth="5" strokeLinecap="round" />
              <line x1="28" y1="22" x2={64 - pullDist * 0.6} y2={56 + pullDist * 0.6} stroke="#8D493A" strokeWidth="2.2" />
              <line x1="112" y1="92" x2={64 - pullDist * 0.6} y2={56 + pullDist * 0.6} stroke="#8D493A" strokeWidth="2.2" />
              <g
                style={{
                  transform: arrowShot
                    ? 'translate(48px, -135px)'
                    : `translate(${-pullDist * 0.55}px, ${pullDist * 0.55}px)`,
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
            style={{ letterSpacing: '0.12em', fontSize: 12, padding: '11px 24px' }}
          >
            PULL &amp; RELEASE
          </button>
        </div>
      )}

      {/* SCENE 2: Balloon-Tree Birthday Reveal */}
      {scene === 1 && <div className="mbd-stage" ref={stageRef}>
        <Countdown line={merged.alarmSubtitle} finish={finishCountdown}/>
      </div>}
      {scene === 2 && (
        <div ref={stageRef} className="mbd-stage">
          <BirthdayTree initial={Array.from(merged.recipientName.trim())[0]?.toUpperCase() || '♥'} />
          <div style={{ fontStyle: 'italic', fontSize: 14, opacity: 0.8 }}>
            it&apos;s officially your day{merged.age ? ` · chapter ${merged.age}` : ''}
          </div>
          <h1 className="mbd-serif-hero" style={{ color: '#BE185D', marginBottom: 6 }}>
            Happy Birthday, {merged.recipientName}
          </h1>
          <div style={{ fontSize: 13.5, opacity: 0.78, marginBottom: 18 }}>
            Crafted with love by <strong>{merged.senderName}</strong>
          </div>
          <button
            type="button"
            className="mbd-coral-cta"
            onClick={() => {
              ensureAudioStarted();
              triggerHaptic('tap');
              setScene(3);
              sound.playTap();
            }}
          >
            Enter the Midnight Bash
          </button>
        </div>
      )}

      {/* SCENE 3: Cinematic 3D Birthday Cake */}
      {scene === 3 && (
        <div ref={stageRef} className="mbd-stage">
          <h2 className="mbd-serif-hero" style={{ marginBottom: 4 }}>
            Make a wish, {merged.recipientName}
          </h2>
          <p style={{ fontSize: 13.5, opacity: 0.8, margin: '0 0 8px' }}>
            {candlesLit
              ? merged.cakeWishPrompt
              : cakeSliced
                ? 'Slice served — make your wish come true!'
                : 'Candles out! Now cut a celebratory slice'}
          </p>
          <CreativeStageBoundary fallback={<Cake2DFallback candlesLit={candlesLit} />}>
            {caps.reducedMotion ? <Cake2DFallback candlesLit={candlesLit}/> : <Cake3DStage candlesLit={candlesLit} sliced={cakeSliced} dpr={caps.dpr} />}
          </CreativeStageBoundary>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap', marginTop: 10 }}>
            {candlesLit ? (
              <button
                type="button"
                className="mbd-coral-cta"
                onClick={() => {
                  triggerHaptic('celebrate');
                  setCandlesLit(false);
                  sound.playCelebration();
                }}
              >
                Blow the candles
              </button>
            ) : !cakeSliced ? (
              <button
                type="button"
                className="mbd-coral-cta"
                onClick={() => {
                  triggerHaptic('celebrate');
                  setCakeSliced(true);
                  sound.playCelebration();
                }}
              >
                Cut a slice
              </button>
            ) : (
              <button
                type="button"
                className="mbd-coral-cta"
                onClick={() => {
                  triggerHaptic('tap');
                  setScene(4);
                  sound.playTap();
                }}
              >
                Pop the balloons
              </button>
            )}
          </div>
        </div>
      )}

      {scene === 4 && (
        <div ref={stageRef} className="mbd-stage">
          <WishBalloons wishes={merged.wishes.filter(w=>w.trim())} next={()=>{ setScene(5); sound.playFlip(); }} />
        </div>
      )}

      {/* SCENE 5: Memory Lane Polaroid with Fairy Lights & Parallax */}
      {scene === 5 && (
        <div ref={stageRef} className="mbd-stage">
          <h2 className="mbd-serif-hero" style={{ marginBottom: 4 }}>
            A walk down memory lane
          </h2>
          <div style={{ fontSize: 13, opacity: 0.78, marginBottom: 8 }}>
            a moment worth keeping
          </div>
          <svg viewBox="0 0 320 34" style={{ width: '100%', maxWidth: 320, height: 34 }} aria-hidden="true">
            <path d="M8 6 Q160 28 312 6" fill="none" stroke="rgba(253,230,138,0.45)" strokeWidth="1.8" />
            {[36, 96, 160, 224, 284].map((x, idx) => (
              <circle key={x} cx={x} cy={idx === 2 ? 17 : idx === 1 || idx === 3 ? 14 : 9} r="4.5" fill="#FDE68A" />
            ))}
          </svg>
          <div
            className="mbd-polaroid"
            onTouchStart={e=>{swipe.current={x:e.touches[0].clientX,y:e.touches[0].clientY};}}
            onTouchEnd={e=>{
              if (!swipe.current) return;
              const dx=e.changedTouches[0].clientX-swipe.current.x;
              const dy=e.changedTouches[0].clientY-swipe.current.y;
              if(Math.abs(dx)>42 && Math.abs(dx)>Math.abs(dy)) moveMemory(dx<0?1:-1);
              swipe.current=null;
            }}
            style={{ transform: `perspective(800px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)` }}
            onPointerMove={(e) => {
              if (caps.reducedMotion || e.pointerType !== "mouse") return;
              const r = e.currentTarget.getBoundingClientRect();
              const nx = ((e.clientX - r.left) / r.width - 0.5) * 10;
              const ny = ((e.clientY - r.top) / r.height - 0.5) * -10;
              setTilt({ x: ny, y: nx });
            }}
            onPointerLeave={() => setTilt({ x: 0, y: -1.5 })}
          >
            <img
              key={memIdx}
              src={merged.memories[memIdx]?.photoUrl || MIDNIGHTBDAY_DEFAULT_DATA.memories[0].photoUrl}
              alt={merged.memories[memIdx]?.caption || 'Memory'}
            />
            <div style={{ marginTop: 12, fontSize: 14, fontWeight: 700, fontFamily: 'Georgia, serif' }}>
              {merged.memories[memIdx]?.caption}
            </div>
            {merged.memories.length > 1 && (
              <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginTop: 10 }}>
                <button
                  type="button"
                  className="mbd-pill-btn"
                  style={{ color: '#2B102F', borderColor: '#CBD5E1' }}
                  onClick={() => {
                    moveMemory(-1);
                  }}
                >
                  Prev
                </button>
                <span style={{ fontSize: 12, alignSelf: 'center', fontWeight: 700 }}>
                  {memIdx + 1} / {merged.memories.length}
                </span>
                <button
                  type="button"
                  className="mbd-pill-btn"
                  style={{ color: '#2B102F', borderColor: '#CBD5E1' }}
                  onClick={() => {
                    moveMemory(+1);
                  }}
                >
                  Next
                </button>
              </div>
            )}
          </div>
          <button
            type="button"
            className="mbd-coral-cta"
            onClick={() => {
              triggerHaptic('tap');
              setScene(6);
              sound.playTap();
            }}
          >
            Keep going
          </button>
        </div>
      )}

      {/* SCENE 6: Animated Wax-Sealed Envelope & Personal Letter */}
      {scene === 6 && (
        <div ref={stageRef} className="mbd-stage">
          {!envelopeOpen ? (
            <button type="button" className="mbd-env-shell" onClick={() => {
              triggerHaptic('heart');
              setEnvelopeOpen(true);
              sound.playWaxBreak();
            }}>
              <div style={{ fontSize: 11, letterSpacing: '0.2em', textTransform: 'uppercase', fontWeight: 800, opacity: 0.75 }}>
                Sealed For {merged.recipientName}
              </div>
              <h2 style={{ fontFamily: 'Georgia, serif', fontSize: 24, margin: '10px 0 18px' }}>
                {merged.letterTitle}
              </h2>
              <div
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: '50%',
                  background: '#BE123C',
                  color: '#FFF1F2',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 22,
                  boxShadow: '0 8px 20px rgba(190, 18, 60, 0.45)',
                }}
              >
                ♥
              </div>
              <div style={{ marginTop: 16, fontSize: 13, fontWeight: 700 }}>Tap to break wax seal</div>
            </button>
          ) : (
            <>
              <div className="mbd-letter-paper" style={{ maxHeight: '55dvh', overflowY: 'auto' }}>
                <div style={{ fontWeight: 800, fontSize: 17, marginBottom: 6 }}>
                  Dear {merged.recipientName},
                </div>
                <p style={{ margin: '0 0 14px', whiteSpace: 'pre-wrap' }}>{merged.letterBody}</p>
                <div style={{ textAlign: 'right', fontStyle: 'italic', fontWeight: 700 }}>
                  With all my love,
                  <br />— {merged.senderName}
                </div>
              </div>
              <button
                type="button"
                className="mbd-coral-cta"
                onClick={() => {
                  triggerHaptic('tap');
                  setScene(prizes.length ? 7 : 8);
                  sound.playFlip();
                }}
              >
                Continue
              </button>
            </>
          )}
        </div>
      )}

      {/* SCENE 8: Double-Door Opening Surprise with Interactive Brass Handle & Kitten Reveal */}
      {scene === 7 && <div className="mbd-stage" ref={stageRef}>
        <PromiseWheel prizes={prizes} reduced={caps.reducedMotion} next={gift=>{setPromise(gift); setScene(8);}}/>
      </div>}
      {scene === 8 && (
        <div ref={stageRef} className="mbd-stage">
          <p className="mbd-kicker">Someone stayed up for you</p>
          <div className="mbd-doors-wrap">
            {doorsOpen ? (
              <video src="/assets/midnightbday/kittens-party.mp4" autoPlay={!caps.reducedMotion}
                controls playsInline muted={muted} poster="/assets/midnightbday/hero-cat.png"
                aria-label="A kitten birthday party" style={{ width:'100%',height:'100%',objectFit:'contain' }}/>
            ) : null}
            {['left','right'].map(side=><div key={side} aria-hidden="true"
              className={`mbd-door-panel mbd-door-${side} ${doorsOpen?'open':''}`}>✦</div>)}
            {!doorsOpen && <button type="button" aria-label="Reveal the party" className="mbd-handle" onClick={openParty}>♥</button>}
          </div>
          {!doorsOpen ? (
            <button className="mbd-coral-cta" type="button" onClick={openParty}>Open the door</button>
          ) : (
            <button className="mbd-coral-cta" type="button" onClick={() => {
              triggerHaptic('celebrate');
              setScene(9);
              sound.playCelebration();
            }}>
              Grand Finale →
            </button>
          )}
        </div>
      )}

      {/* SCENE 9: Grand Finale with Canvas Fireworks, Cat Mascot, Replay & Sharing */}
      {scene === 9 && (
        <div ref={stageRef} className="mbd-stage">
          <h1 style={{ fontSize: 'clamp(30px, 5vw, 44px)', fontWeight: 900, margin: 0, lineHeight: 1.05, letterSpacing: '0.03em' }}>
            HAPPY
            <br />
            BIRTHDAY
          </h1>
          <div style={{ fontSize: 'clamp(28px, 4.5vw, 40px)', fontWeight: 900, fontStyle: 'italic', color: '#F59E0B', margin: '4px 0 12px' }}>
            {merged.recipientName}!
          </div>
          <img
            src="/assets/midnightbday/hero-cat.png"
            alt="Birthday cat with flowers"
            className="mbd-cat-mascot"
          />
          <p style={{ fontSize: 14, opacity: 0.9, margin: '12px 0 18px' }}>
            {promise && <strong className="mbd-receipt">From {merged.senderName} · {promise}</strong>}
            {merged.finaleNote || `Made with love, just for you — ${merged.senderName}`}
          </p>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
            {onShare && (
              <button type="button" className="mbd-coral-cta" onClick={onShare}>
                Share this gift
              </button>
            )}
            <button
              type="button"
              className="mbd-pill-btn"
              style={{ padding: '12px 22px', fontSize: 13.5 }}
              onClick={() => {
                triggerHaptic('tap');
                setScene(0);
                setCandlesLit(true);
                setCakeSliced(false);
                setPromise('');
                setMemIdx(0);
                setEnvelopeOpen(false);
                setDoorsOpen(false);
              }}
            >
              Replay Surprise
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
