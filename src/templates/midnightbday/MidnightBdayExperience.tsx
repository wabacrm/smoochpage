import React, { lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight, CakeSlice, ChevronLeft, ChevronRight, Gift, Heart, KeyRound,
  MoonStar, RotateCcw, Share2, Sparkles, Stars, Volume2, VolumeX, Wind,
} from 'lucide-react';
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

import { BirthdayLetter, BirthdayTree, PromiseWheel, WishBalloons } from './BirthdayMoments';
import { BirthdayBow } from './BirthdayBow';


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
  const [candlesLit, setCandlesLit] = useState(true);
  const [cakeSliced, setCakeSliced] = useState(false);
  const [promise, setPromise] = useState('');
  const swipe = useRef<{x:number; y:number} | null>(null);
  useEffect(() => {
    if (scene !== 1) return;
    const timer = window.setTimeout(() => setScene(2), 1500);
    return () => window.clearTimeout(timer);
  }, [scene]);
  const movie = useRef<HTMLVideoElement>(null);
  const music = useRef<HTMLAudioElement>(null);
  const [moviePlaying, setMoviePlaying] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const cakeDrag = useRef<number | null>(null);
  function celebrateCake() {
    if (cakeSliced) return;
    triggerHaptic('celebrate');
    sound.playCelebration();
    if (candlesLit) setCandlesLit(false);
    else setCakeSliced(true);
  }
  const openParty = () => {
    if (!caps.reducedMotion) void movie.current?.play().catch(() => {});
    triggerHaptic('celebrate');
    setDoorsOpen(true);
    sound.playFlip();
  };

  const [memIdx, setMemIdx] = useState(0);
  const [tilt, setTilt] = useState({ x: 0, y: -1.5 });
  const [envelopeOpen, setEnvelopeOpen] = useState(false);
  const [doorsOpen, setDoorsOpen] = useState(false);
  const [muted, setMuted] = useState(merged.musicTrack === 'silent');
  const stageRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const element = music.current;
    return () => element?.pause();
  }, [merged.musicTrack]);

  const playSong = () => {
    const audio = music.current;
    if (!audio || !audio.paused || document.hidden) return;
    void audio.play().catch(error => {
      if (error.name !== 'AbortError' && audio.isConnected) setMuted(true);
    });
  };

  useEffect(() => {
    sound.setMuted(muted);
    const audio = music.current;
    const visibility = () => {
      if (scene === 0 && audio) audio.currentTime = 0;
      if (document.hidden || muted || scene === 0 || (scene === 8 && moviePlaying)) {
        audio?.pause();
        sound.stopAmbient();
      } else if (merged.musicTrack === 'blue') {
        sound.stopAmbient();
        playSong();
      } else if (merged.musicTrack !== 'silent') {
        sound.startAmbient(merged.musicTrack);
      } else sound.stopAmbient();
    };
    visibility();
    document.addEventListener('visibilitychange',visibility);
    return () => document.removeEventListener('visibilitychange',visibility);
  }, [muted, merged.musicTrack, scene, moviePlaying]);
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
      {merged.musicTrack === 'blue' && (
        <audio ref={music} loop preload="none" src="/assets/midnightbday/blue.mp3" />
      )}
      {isLightIntro && <div className="mbd-sky" aria-hidden="true">
        {Array.from({length:22},(_,i)=><Stars key={i} size={10+i%4*5} style={{left:(i*41%97)+'%',top:(3+i*29%94)+'%',animationDelay:-i*.27+'s'}}/>)}
      </div>}
      {!isLightIntro && (
        <StarfieldFireworksCanvas fireworks={scene === 9} reducedMotion={caps.reducedMotion} />
      )}

      <div className="mbd-topbar">
        <span className="mbd-brand"><MoonStar size={19}/>{mode === 'preview' ? 'Midnight Bash · Preview' : 'Midnight Bash'}</span>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            className="mbd-pill-btn"
            style={{ borderColor: isLightIntro ? 'rgba(122,35,66,0.25)' : undefined }}
            onClick={() => {
              const next = !muted;
              sound.setMuted(next);
              setMuted(next);
              if (!next && scene > 0 && !(scene === 8 && moviePlaying)) playSong();
            }}
          >
            {muted ? <VolumeX size={18}/> : <Volume2 size={18}/>} {muted ? 'Muted' : 'Sound'}
          </button>
          {onShare && (
            <button
              type="button"
              className="mbd-pill-btn"
              style={{ borderColor: isLightIntro ? 'rgba(122,35,66,0.25)' : undefined }}
              onClick={onShare}
            >
              <Share2 size={17}/> Share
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

      {/* SCENE 0: Wish arrow */}
      {scene === 0 && <div ref={stageRef} className="mbd-stage">
        <BirthdayBow reduced={caps.reducedMotion} name={merged.recipientName}
          launch={() => {
            // Start within the user gesture. The track has a 940ms lead-in for flight + burst.
            if (!muted) playSong();
          }} hit={() => setScene(1)} />
      </div>}


      {/* SCENE 2: Balloon-Tree Birthday Reveal */}
      {scene === 1 && <div className="mbd-stage" ref={stageRef}>
        <div className="mbd-birthday-flash" role="status"><strong>Happy Birthday, {merged.recipientName}!</strong></div>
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
            {merged.alarmSubtitle && merged.alarmSubtitle !== "Don't fall asleep yet... just 3 seconds to go!" && <div>{merged.alarmSubtitle}</div>}
            Crafted with love by <strong>{merged.senderName}</strong>
          </div>
          <button
            type="button"
            className="mbd-coral-cta"
            onClick={() => {
              triggerHaptic('tap');
              setScene(3);
              sound.playTap();
            }}
          >
            <Gift size={19}/> Enter the Midnight Bash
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
                : 'Swipe down the cake to cut a slice'}
          </p>
          <div className="mbd-cake" onPointerDown={e=>{
            if (cakeSliced || !e.isPrimary) return;
            cakeDrag.current = e.clientY;
            e.currentTarget.setPointerCapture(e.pointerId);
          }} onPointerCancel={()=>{cakeDrag.current=null;}} onPointerUp={e=>{
            if (e.isPrimary && cakeDrag.current!==null && (candlesLit || e.clientY-cakeDrag.current>38)) celebrateCake();
            cakeDrag.current=null;
          }}>
            <CreativeStageBoundary fallback={<Cake2DFallback candlesLit={candlesLit} />}>
              {caps.reducedMotion ? <Cake2DFallback candlesLit={candlesLit}/> : <Cake3DStage candlesLit={candlesLit} sliced={cakeSliced} dpr={caps.dpr} />}
            </CreativeStageBoundary>
          </div>
          <div>
            {!cakeSliced ? (
              <button type="button" className="mbd-coral-cta" onClick={celebrateCake}>
                {candlesLit ? <><Wind size={19}/> Blow the candles</> : <><CakeSlice size={19}/> Cut a slice</>}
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
                Pop the balloons <ArrowRight size={17}/>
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
                  <ChevronLeft size={17}/> Prev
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
                  Next <ChevronRight size={17}/>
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
            Open my letter <ArrowRight size={17}/>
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
                <Heart fill="currentColor" size={24}/>
              </div>
              <div style={{ marginTop: 16, fontSize: 13, fontWeight: 700 }}>Tap to break wax seal</div>
            </button>
          ) : (
            <>
              <BirthdayLetter data={merged} reduced={caps.reducedMotion}/>
              <button
                type="button"
                className="mbd-coral-cta"
                onClick={() => {
                  triggerHaptic('tap');
                  setScene(prizes.length ? 7 : 8);
                  sound.playFlip();
                }}
              >
                Continue <ArrowRight size={17}/>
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
            {videoError && doorsOpen ? <p>The party clip couldn’t load. Your finale is ready!</p> :
              <video ref={movie} src="/assets/midnightbday/kittens-party.mp4"
                controls={doorsOpen} playsInline muted={muted} preload="auto" tabIndex={doorsOpen?0:-1}
                onPlay={()=>setMoviePlaying(true)} onPause={()=>setMoviePlaying(false)}
                onEnded={()=>setMoviePlaying(false)}
                onError={()=>{setMoviePlaying(false);setVideoError(true);}} aria-label="A kitten birthday party" />}
            {['left','right'].map(side=><div key={side} aria-hidden="true"
              className={`mbd-door-panel mbd-door-${side} ${doorsOpen?'open':''}`}><Stars size={30}/></div>)}
            {!doorsOpen && <button type="button" aria-label="Reveal the party" className="mbd-handle" onClick={openParty}><KeyRound size={24}/></button>}
          </div>
          {!doorsOpen ? (
            <button className="mbd-coral-cta" type="button" onClick={openParty}>Open the door</button>
          ) : (
            <button className="mbd-coral-cta" type="button" onClick={() => {
              triggerHaptic('celebrate');
              setScene(9);
              sound.playCelebration();
            }}>
              Grand Finale <Sparkles size={18}/>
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
          <div style={{ fontSize: 'clamp(28px, 4.5vw, 40px)', fontWeight: 900, fontStyle: 'italic', color: merged.theme === 'cream' ? '#aa244a' : '#ffc885', margin: '4px 0 12px' }}>
            {merged.recipientName}!
          </div>
          <img
            src="/assets/midnightbday/birthday-kitten.svg"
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
                <Share2 size={17}/> Share this gift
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
                setVideoError(false);
                setMoviePlaying(false);
              }}
            >
              <RotateCcw size={17}/> Replay Surprise
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
