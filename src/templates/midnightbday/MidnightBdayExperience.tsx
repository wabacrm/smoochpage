import React, { useEffect, useRef, useState } from 'react';
import { Cake, Flame, Gift, RotateCcw, Sparkles } from 'lucide-react';
import type { TemplateExperienceProps } from '../types';
import {
  MIDNIGHTBDAY_DEFAULT_DATA,
  MIDNIGHTBDAY_THEMES,
  type MidnightBdayData,
} from './manifest';
import './midnightbday.css';

type Stage = 'alarm' | 'balloons' | 'cake' | 'memories' | 'wheel' | 'finale';

const BALLOON_COLORS = ['#F43F5E', '#8B5CF6', '#EC4899', '#0EA5E9', '#F59E0B', '#10B981'];
const WHEEL_COLORS = ['#F43F5E', '#6366F1', '#EC4899', '#10B981', '#F59E0B', '#0EA5E9'];

interface FireworkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

export const MidnightBdayExperience: React.FC<TemplateExperienceProps> = ({
  data: rawData,
  mode = 'preview',
  onReplay,
}) => {
  const data = {
    ...MIDNIGHTBDAY_DEFAULT_DATA,
    ...(rawData as Partial<MidnightBdayData>),
  };

  const themeObj = MIDNIGHTBDAY_THEMES[data.theme] ?? MIDNIGHTBDAY_THEMES.midnight;
  const recipient = data.recipientName || 'Riya';
  const sender = data.senderName || 'Aarav';
  const wishes =
    Array.isArray(data.wishes) && data.wishes.length >= 3
      ? data.wishes
      : MIDNIGHTBDAY_DEFAULT_DATA.wishes;
  const memories =
    Array.isArray(data.memories) && data.memories.length > 0
      ? data.memories
      : MIDNIGHTBDAY_DEFAULT_DATA.memories;
  const prizes =
    Array.isArray(data.prizes) && data.prizes.length >= 4
      ? data.prizes
      : MIDNIGHTBDAY_DEFAULT_DATA.prizes;

  const [stage, setStage] = useState<Stage>('alarm');
  const [secondsLeft, setSecondsLeft] = useState<number>(3);
  const [ringing, setRinging] = useState<boolean>(false);
  const [popped, setPopped] = useState<number[]>([]);
  const [candlesLit, setCandlesLit] = useState<boolean[]>([true, true, true]);
  const [cakeBaked, setCakeBaked] = useState<boolean>(false);
  const [developed, setDeveloped] = useState<number[]>([]);
  const [wheelAngle, setWheelAngle] = useState<number>(0);
  const [spinning, setSpinning] = useState<boolean>(false);
  const [wonPrize, setWonPrize] = useState<string | null>(null);
  const [burstCount, setBurstCount] = useState<number>(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<FireworkParticle[]>([]);

  const handleClockTap = () => {
    if (ringing) return;
    if (secondsLeft > 1) {
      setSecondsLeft((s) => s - 1);
      return;
    }
    setSecondsLeft(0);
    setRinging(true);
  };

  const popBalloon = (idx: number) => {
    setPopped((prev) => (prev.includes(idx) ? prev : [...prev, idx]));
  };

  const toggleCandle = (idx: number) => {
    setCandlesLit((prev) => {
      const next = [...prev];
      next[idx] = !next[idx];
      return next;
    });
  };

  const blowAllCandles = () => {
    setCandlesLit([false, false, false]);
    setCakeBaked(true);
  };

  const spinWheel = () => {
    if (spinning) return;
    setSpinning(true);
    const slice = 360 / prizes.length;
    const chosenIndex = Math.floor(Math.random() * prizes.length);
    const targetOffset = 360 - (chosenIndex * slice + slice / 2);
    const nextAngle = wheelAngle + 360 * 4 + (targetOffset - (wheelAngle % 360));
    setWheelAngle(nextAngle);
    window.setTimeout(() => {
      setSpinning(false);
      setWonPrize(prizes[chosenIndex]);
    }, 1800);
  };

  const launchFireworkAt = (x: number, y: number) => {
    const color = WHEEL_COLORS[particlesRef.current.length % WHEEL_COLORS.length];
    for (let i = 0; i < 24; i++) {
      const ang = (Math.PI * 2 * i) / 24;
      const spd = 1.8 + Math.random() * 3.2;
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 1,
        color,
      });
    }
    setBurstCount((c) => c + 1);
  };

  useEffect(() => {
    if (stage !== 'finale') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    // Seed an opening firework burst
    for (let i = 0; i < 22; i++) {
      const ang = (Math.PI * 2 * i) / 22;
      particlesRef.current.push({
        x: canvas.width * 0.5,
        y: canvas.height * 0.3,
        vx: Math.cos(ang) * 2.8,
        vy: Math.sin(ang) * 2.8,
        life: 1,
        color: WHEEL_COLORS[i % WHEEL_COLORS.length],
      });
    }

    let raf = 0;
    const tick = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const next: FireworkParticle[] = [];
      for (const p of particlesRef.current) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.04;
        p.life -= 0.018;
        if (p.life > 0) {
          ctx.globalAlpha = Math.max(0, p.life);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
          ctx.fill();
          next.push(p);
        }
      }
      ctx.globalAlpha = 1;
      particlesRef.current = next;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [stage]);

  const resetAll = () => {
    setStage('alarm');
    setSecondsLeft(3);
    setRinging(false);
    setPopped([]);
    setCandlesLit([true, true, true]);
    setCakeBaked(false);
    setDeveloped([]);
    setWonPrize(null);
    setBurstCount(0);
    onReplay?.();
  };

  const formattedClock =
    secondsLeft === 0
      ? '12:00:00'
      : `11:59:${String(60 - secondsLeft).padStart(2, '0')}`;

  return (
    <div
      className={`mb-root ${themeObj.isDark ? '' : 'is-light'}`}
      style={{
        backgroundColor: themeObj.bg,
        color: themeObj.isDark ? '#F8FAFC' : '#1E1B4B',
      }}
      data-testid="midnightbday-experience"
    >
      {stage === 'finale' && (
        <canvas
          ref={canvasRef}
          className="mb-fireworks-canvas"
          data-testid="mb-fireworks-canvas"
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            launchFireworkAt(e.clientX - rect.left, e.clientY - rect.top);
          }}
        />
      )}

      <div className={`mb-stage ${mode === 'preview' ? 'is-preview' : ''}`}>
        {stage === 'alarm' && (
          <div style={{ textAlign: 'center' }} data-testid="mb-alarm-stage">
            <div style={{ fontSize: 12, fontWeight: 700, opacity: 0.78, marginBottom: 14 }}>
              {recipient}, {data.alarmSubtitle || MIDNIGHTBDAY_DEFAULT_DATA.alarmSubtitle}
            </div>

            <button
              type="button"
              className={`mb-clock-btn ${ringing ? 'is-ringing' : ''}`}
              data-testid="mb-clock-btn"
              onClick={handleClockTap}
              aria-label="Tap midnight alarm clock"
            >
              <svg width="190" height="190" viewBox="0 0 200 200" aria-hidden="true">
                <circle cx="52" cy="48" r="22" fill="#FBBF24" />
                <circle cx="148" cy="48" r="22" fill="#FBBF24" />
                <circle cx="100" cy="108" r="72" fill="#F43F5E" />
                <circle cx="100" cy="108" r="56" fill="#FFFDF8" />
                <text x="100" y="68" textAnchor="middle" fontSize="14" fontWeight="800" fill="#1E1B4B">12</text>
                <text x="142" y="113" textAnchor="middle" fontSize="14" fontWeight="800" fill="#1E1B4B">3</text>
                <text x="100" y="156" textAnchor="middle" fontSize="14" fontWeight="800" fill="#1E1B4B">6</text>
                <text x="58" y="113" textAnchor="middle" fontSize="14" fontWeight="800" fill="#1E1B4B">9</text>
                <line x1="100" y1="108" x2="100" y2="72" stroke="#1E1B4B" strokeWidth="5" strokeLinecap="round" />
                <line
                  x1="100"
                  y1="108"
                  x2={100 - secondsLeft * 6}
                  y2="64"
                  stroke="#F43F5E"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                <circle cx="100" cy="108" r="5" fill="#F43F5E" />
              </svg>
            </button>

            <h1 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 32, margin: '8px 0 4px' }}>
              {ringing ? `Happy Birthday, ${recipient}!` : `Just ${secondsLeft} seconds to go`}
            </h1>

            <div>
              <span className="mb-time-pill">{formattedClock}</span>
            </div>

            {!ringing ? (
              <p style={{ fontSize: 13, opacity: 0.78, marginTop: 12 }}>
                Tap the clock to make it midnight
              </p>
            ) : (
              <div style={{ marginTop: 18 }}>
                <button
                  type="button"
                  className="mb-btn"
                  data-testid="mb-start-party"
                  onClick={() => setStage('balloons')}
                >
                  <Sparkles size={16} />
                  <span>Start the party →</span>
                </button>
              </div>
            )}
          </div>
        )}

        {stage === 'balloons' && (
          <div className="mb-card" data-testid="mb-balloons-stage">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 26, margin: 0 }}>
                Every balloon holds a wish
              </h2>
              <span style={{ fontSize: 12, fontWeight: 800, color: '#E11D48' }}>
                {popped.length}/{wishes.length}
              </span>
            </div>
            <p style={{ fontSize: 13, color: '#64748B', margin: '4px 0 0' }}>
              Tap the floating balloons to pop and read your midnight wishes.
            </p>

            <div className="mb-balloon-grid">
              {wishes.map((wish, idx) => {
                const isPopped = popped.includes(idx);
                return (
                  <button
                    key={idx}
                    type="button"
                    data-testid={`mb-balloon-${idx}`}
                    className={`mb-balloon ${isPopped ? 'is-popped' : ''}`}
                    style={{ background: BALLOON_COLORS[idx % BALLOON_COLORS.length] }}
                    onClick={() => popBalloon(idx)}
                  >
                    {isPopped ? wish : `Pop #${idx + 1}`}
                  </button>
                );
              })}
            </div>

            <div style={{ textAlign: 'center' }}>
              <button
                type="button"
                className="mb-btn"
                data-testid="mb-to-cake"
                onClick={() => setStage('cake')}
              >
                <Cake size={16} />
                <span>Now, the cake →</span>
              </button>
            </div>
          </div>
        )}

        {stage === 'cake' && (
          <div className="mb-card" style={{ textAlign: 'center' }} data-testid="mb-cake-stage">
            <h2 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 28, margin: '0 0 6px' }}>
              {cakeBaked ? 'Wish locked in the stars!' : 'First, make a birthday wish'}
            </h2>
            <p style={{ fontSize: 13.5, color: '#475569', margin: '0 0 18px' }}>
              {data.cakeWishPrompt || MIDNIGHTBDAY_DEFAULT_DATA.cakeWishPrompt}
            </p>

            <div style={{ display: 'flex', justifyContent: 'center', gap: 18, marginBottom: 6 }}>
              {candlesLit.map((lit, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => toggleCandle(idx)}
                  aria-label={`Candle ${idx + 1}`}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                  }}
                >
                  <Flame
                    size={22}
                    color={lit ? '#F59E0B' : '#CBD5E1'}
                    fill={lit ? '#FBBF24' : 'none'}
                  />
                  <span style={{ width: 10, height: 28, background: '#FDA4AF', borderRadius: 4 }} />
                </button>
              ))}
            </div>

            <div
              style={{
                width: 210,
                height: 74,
                margin: '0 auto 18px',
                borderRadius: '18px 18px 10px 10px',
                background: 'linear-gradient(180deg, #FB7185 0%, #E11D48 100%)',
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 800,
                fontSize: 15,
                boxShadow: '0 10px 24px rgba(225, 29, 72, 0.28)',
              }}
            >
              {data.age ? `Happy ${data.age}th!` : `For ${recipient}`}
            </div>

            {!cakeBaked ? (
              <button
                type="button"
                className="mb-btn"
                data-testid="mb-blow-candles"
                onClick={blowAllCandles}
              >
                Blow out candles ✨
              </button>
            ) : (
              <button
                type="button"
                className="mb-btn"
                data-testid="mb-to-memories"
                onClick={() => setStage('memories')}
              >
                Yes, I did →
              </button>
            )}
          </div>
        )}

        {stage === 'memories' && (
          <div className="mb-card" data-testid="mb-memories-stage">
            <h2 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 26, margin: '0 0 4px' }}>
              A few memories
            </h2>
            <p style={{ fontSize: 12.5, color: '#64748B', margin: '0 0 8px' }}>
              Tap each Polaroid to develop it.
            </p>

            <div className="mb-polaroid-grid">
              {memories.map((mem, idx) => {
                const isDev = developed.includes(idx);
                return (
                  <button
                    key={mem.id || idx}
                    type="button"
                    data-testid={`mb-polaroid-${idx}`}
                    className="mb-polaroid"
                    onClick={() => setDeveloped((p) => (p.includes(idx) ? p : [...p, idx]))}
                  >
                    <div className={`mb-polaroid-img ${isDev ? '' : 'is-undeveloped'}`}>
                      <img src={mem.photoUrl} alt={mem.caption} />
                    </div>
                    <div style={{ fontSize: 11.5, fontWeight: 700, color: '#1E1B4B', marginTop: 6 }}>
                      {isDev ? mem.caption : 'Tap to develop'}
                    </div>
                  </button>
                );
              })}
            </div>

            <div
              style={{
                background: '#FFF1F2',
                borderRadius: 14,
                padding: 14,
                margin: '12px 0 16px',
                textAlign: 'left',
              }}
            >
              <div style={{ fontWeight: 800, fontSize: 14, color: '#9F1239', marginBottom: 6 }}>
                {data.letterTitle || MIDNIGHTBDAY_DEFAULT_DATA.letterTitle}
              </div>
              <p style={{ fontSize: 13.5, lineHeight: 1.55, color: '#334155', margin: 0, whiteSpace: 'pre-wrap' }}>
                {data.letterBody || MIDNIGHTBDAY_DEFAULT_DATA.letterBody}
              </p>
            </div>

            <div style={{ textAlign: 'center' }}>
              <button
                type="button"
                className="mb-btn"
                data-testid="mb-to-wheel"
                onClick={() => setStage('wheel')}
              >
                <Gift size={16} />
                <span>Spin the birthday wheel →</span>
              </button>
            </div>
          </div>
        )}

        {stage === 'wheel' && (
          <div className="mb-card" style={{ textAlign: 'center' }} data-testid="mb-wheel-stage">
            <h2 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 26, margin: '0 0 4px' }}>
              Birthday Prize Wheel
            </h2>
            <p style={{ fontSize: 13, color: '#64748B', margin: '0 0 8px' }}>
              Spin to claim your birthday treat from {sender}!
            </p>

            <div className="mb-wheel-wrap">
              <div className="mb-wheel-pointer" />
              <div
                style={{
                  width: '100%',
                  height: '100%',
                  borderRadius: '50%',
                  border: '6px solid #1E1B4B',
                  boxSizing: 'border-box',
                  background: `conic-gradient(${prizes
                    .map((_, i) => {
                      const start = (i * 360) / prizes.length;
                      const end = ((i + 1) * 360) / prizes.length;
                      return `${WHEEL_COLORS[i % WHEEL_COLORS.length]} ${start}deg ${end}deg`;
                    })
                    .join(', ')})`,
                  transform: `rotate(${wheelAngle}deg)`,
                  transition: 'transform 1.8s cubic-bezier(0.17, 0.67, 0.12, 0.99)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <div
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: '50%',
                    background: '#fff',
                    border: '3px solid #1E1B4B',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 800,
                    fontSize: 12,
                  }}
                >
                  WIN
                </div>
              </div>
            </div>

            {wonPrize && (
              <div
                data-testid="mb-won-prize"
                style={{
                  padding: '10px 14px',
                  borderRadius: 12,
                  background: '#FEF3C7',
                  color: '#92400E',
                  fontWeight: 800,
                  fontSize: 14,
                  marginBottom: 14,
                }}
              >
                You won: {wonPrize} 🎉
              </div>
            )}

            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="mb-btn"
                data-testid="mb-spin-wheel"
                disabled={spinning}
                onClick={spinWheel}
              >
                {spinning ? 'Spinning...' : wonPrize ? 'One more spin' : 'Spin'}
              </button>
              <button
                type="button"
                className="mb-btn is-ghost"
                data-testid="mb-to-finale"
                onClick={() => setStage('finale')}
              >
                One last surprise →
              </button>
            </div>
          </div>
        )}

        {stage === 'finale' && (
          <div
            className="mb-card"
            style={{ textAlign: 'center', position: 'relative', zIndex: 3 }}
            data-testid="mb-finale-stage"
          >
            <div style={{ fontSize: 11.5, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.12em', color: '#E11D48' }}>
              Tap the sky · {burstCount + 1} fireworks lit
            </div>
            <h2 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 30, margin: '6px 0 8px' }}>
              Happy Birthday, {recipient}!
            </h2>
            <p style={{ fontSize: 14, lineHeight: 1.6, color: '#334155', margin: '0 0 16px' }}>
              {data.finaleNote || MIDNIGHTBDAY_DEFAULT_DATA.finaleNote}
            </p>
            <div style={{ fontWeight: 700, fontSize: 13.5, color: '#1E1B4B', marginBottom: 16 }}>
              With love, {sender}
            </div>
            <button
              type="button"
              className="mb-btn is-ghost"
              data-testid="mb-replay"
              onClick={resetAll}
            >
              <RotateCcw size={15} />
              <span>Watch it again</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
