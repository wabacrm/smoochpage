// Original SVG artwork drawn for this template. No third-party illustrations.
import type { CSSProperties } from 'react';

export function GiftBox({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 240 240" className={`gift ${open ? 'is-open' : ''}`} role="img" aria-label="A wrapped birthday gift">
      <defs>
        <linearGradient id="gBox" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--c-accent)" />
          <stop offset="1" stopColor="var(--c-accent-deep)" />
        </linearGradient>
        <linearGradient id="gRib" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffe7a3" />
          <stop offset="1" stopColor="#f2bd4f" />
        </linearGradient>
      </defs>
      <ellipse cx="120" cy="222" rx="78" ry="10" fill="rgba(80,30,60,.12)" />
      <g className="gift-body">
        <rect x="44" y="110" width="152" height="108" rx="14" fill="url(#gBox)" />
        <rect x="108" y="110" width="24" height="108" fill="url(#gRib)" />
        <circle cx="70" cy="150" r="5" fill="rgba(255,255,255,.45)" />
        <circle cx="168" cy="186" r="6" fill="rgba(255,255,255,.35)" />
        <circle cx="80" cy="196" r="4" fill="rgba(255,255,255,.4)" />
      </g>
      <g className="gift-lid">
        <rect x="34" y="84" width="172" height="34" rx="10" fill="url(#gBox)" />
        <rect x="106" y="84" width="28" height="34" fill="url(#gRib)" />
        <path d="M120 84 C 92 40, 56 58, 80 82 Z" fill="url(#gRib)" />
        <path d="M120 84 C 148 40, 184 58, 160 82 Z" fill="url(#gRib)" />
        <circle cx="120" cy="82" r="9" fill="#f2bd4f" />
      </g>
    </svg>
  );
}

export function Bulb({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 80 200" className={`bulb ${on ? 'is-on' : ''}`} aria-hidden="true">
      <line x1="40" y1="0" x2="40" y2="110" stroke="#2b2238" strokeWidth="2" />
      <rect x="31" y="108" width="18" height="16" rx="3" fill="#4a3d5c" />
      <path d="M40 124 c-18 0 -24 18 -24 30 c0 16 12 26 24 26 c12 0 24 -10 24 -26 c0 -12 -6 -30 -24 -30z" className="bulb-glass" />
      <path d="M34 156 q6 -10 12 0" stroke={on ? '#fff3c4' : '#6c5f80'} strokeWidth="2" fill="none" />
    </svg>
  );
}

const BUNTING_COLORS = ['#f6a5c0', '#ffd479', '#b9a7f5', '#9fdcc8', '#ffb38a'];
export function Bunting() {
  const flags = Array.from({ length: 11 }, (_, i) => i);
  return (
    <svg viewBox="0 0 400 90" className="bunting" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 10 Q200 60 400 10" stroke="#c98aa6" strokeWidth="2" fill="none" />
      {flags.map((i) => {
        const x = 18 + i * 34;
        const t = x / 400;
        const y = 10 + 4 * 50 * t * (1 - t) - 2;
        return (
          <path
            key={i}
            className="flag"
            style={{ '--d': `${i * 70}ms` } as CSSProperties}
            d={`M${x - 13} ${y} L${x + 13} ${y} L${x} ${y + 34} Z`}
            fill={BUNTING_COLORS[i % BUNTING_COLORS.length]}
          />
        );
      })}
    </svg>
  );
}

export function Balloon({ color, style }: { color: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 60 130" className="balloon" style={style} aria-hidden="true">
      <path d="M30 4 C 8 4 4 30 6 44 C 9 62 22 74 30 76 C 38 74 51 62 54 44 C 56 30 52 4 30 4 Z" fill={color} />
      <path d="M26 76 l4 6 l4 -6 z" fill={color} />
      <path d="M30 82 q -8 14 0 26 q 8 12 0 22" stroke="rgba(90,60,80,.45)" strokeWidth="1.4" fill="none" />
      <ellipse cx="20" cy="24" rx="5" ry="9" fill="rgba(255,255,255,.45)" transform="rotate(-20 20 24)" />
    </svg>
  );
}

export function Moon() {
  return (
    <svg viewBox="0 0 120 120" className="moon" aria-hidden="true">
      <path d="M78 14 A 48 48 0 1 0 104 86 A 40 40 0 1 1 78 14 Z" fill="#ffe8a8" />
      <circle cx="56" cy="70" r="3" fill="#e9c97a" />
      <circle cx="44" cy="52" r="4" fill="#e9c97a" />
    </svg>
  );
}

export function Sparkle({ style, className = '' }: { style?: CSSProperties; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`sparkle ${className}`} style={style} aria-hidden="true">
      <path d="M12 0 C13 8 16 11 24 12 C16 13 13 16 12 24 C11 16 8 13 0 12 C8 11 11 8 12 0Z" fill="currentColor" />
    </svg>
  );
}

/** Three-tier cake. `cut` splits the halves apart; `lit` controls each candle flame. */
export function Cake({ cut, lit, onCandle }: { cut: boolean; lit: boolean[]; onCandle?: (i: number) => void }) {
  const candleX = [96, 120, 144];
  const half = (side: 'l' | 'r') => (
    <g className={`cake-half cake-half-${side}`} clipPath={`url(#clip-${side})`}>
      <ellipse cx="120" cy="246" rx="104" ry="14" fill="#fff" stroke="#f0dfe6" />
      <rect x="36" y="186" width="168" height="58" rx="12" fill="var(--c-cake-1)" />
      <path d="M36 196 q14 16 28 0 q14 16 28 0 q14 16 28 0 q14 16 28 0 q14 16 28 0 q14 16 28 0 v-10 h-168z" fill="var(--c-icing)" />
      <rect x="56" y="134" width="128" height="54" rx="10" fill="#fff8f1" />
      <path d="M56 144 q10 12 21 0 q10 12 21 0 q10 12 21 0 q10 12 22 0 q10 12 21 0 q10 12 22 0 v-10 h-128z" fill="var(--c-cake-2)" />
      <rect x="76" y="96" width="88" height="40" rx="8" fill="var(--c-cake-3)" />
      <path d="M76 104 q8 9 15 0 q7 9 14 0 q7 9 15 0 q7 9 14 0 q7 9 15 0 q7 9 15 0 v-8 h-88z" fill="#fff" />
      {[70, 104, 140, 172].map((x) => (
        <circle key={x} cx={x} cy={220} r="4" fill="#fff" opacity=".8" />
      ))}
      <circle cx="96" cy="160" r="3" fill="var(--c-accent)" />
      <circle cx="144" cy="164" r="3" fill="var(--c-accent)" />
    </g>
  );
  return (
    <svg viewBox="0 0 240 270" className={`cake ${cut ? 'is-cut' : ''}`} role="img" aria-label={cut ? 'A birthday cake, cut in half' : 'A three-tier birthday cake with candles'}>
      <defs>
        <clipPath id="clip-l"><rect x="0" y="0" width="120" height="270" /></clipPath>
        <clipPath id="clip-r"><rect x="120" y="0" width="120" height="270" /></clipPath>
      </defs>
      {half('l')}
      {half('r')}
      {cut && <rect x="117" y="96" width="6" height="150" fill="#fff6ef" className="cake-slice-line" />}
      {candleX.map((x, i) => (
        <g key={x} className={`candle ${cut ? (x < 120 ? 'cake-half-l' : x > 120 ? 'cake-half-r' : '') : ''}`}>
          <rect x={x - 4} y={66} width="8" height="32" rx="3" fill={['#9fdcc8', '#ffd479', '#b9a7f5'][i]} />
          <path d={`M${x - 4} 74 l8 -6 M${x - 4} 84 l8 -6 M${x - 4} 94 l8 -6`} stroke="#fff" strokeWidth="2" />
          <line x1={x} y1={66} x2={x} y2={60} stroke="#5b4a3f" strokeWidth="1.5" />
          {lit[i] ? (
            <g
              className="flame"
              role={onCandle ? 'button' : undefined}
              tabIndex={onCandle ? 0 : undefined}
              aria-label={onCandle ? `Blow out candle ${i + 1}` : undefined}
              onClick={onCandle ? () => onCandle(i) : undefined}
              onKeyDown={onCandle ? (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onCandle(i)) : undefined}
            >
              <circle cx={x} cy={50} r="16" fill="rgba(255,210,120,.28)" className="flame-glow" />
              <path d={`M${x} 38 C ${x + 7} 48, ${x + 6} 58, ${x} 60 C ${x - 6} 58, ${x - 7} 48, ${x} 38 Z`} fill="#ffb53d" />
              <path d={`M${x} 46 C ${x + 3} 52, ${x + 3} 57, ${x} 58 C ${x - 3} 57, ${x - 3} 52, ${x} 46 Z`} fill="#fff3c4" />
              {onCandle && <rect x={x - 16} y={30} width="32" height="38" fill="transparent" />}
            </g>
          ) : (
            <path className="smoke" d={`M${x} 58 q -6 -10 0 -18 q 6 -8 0 -18`} stroke="rgba(120,110,130,.5)" strokeWidth="2.5" fill="none" />
          )}
        </g>
      ))}
    </svg>
  );
}

export function ShootingStar() {
  return (
    <svg viewBox="0 0 200 80" className="shooting-star" aria-hidden="true">
      <defs>
        <linearGradient id="tail" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="rgba(255,230,160,0)" />
          <stop offset="1" stopColor="rgba(255,230,160,.9)" />
        </linearGradient>
      </defs>
      <path d="M10 70 L170 18" stroke="url(#tail)" strokeWidth="4" strokeLinecap="round" />
      <path d="M176 6 C177 13 180 16 187 17 C180 18 177 21 176 28 C175 21 172 18 165 17 C172 16 175 13 176 6Z" fill="#ffe7a3" />
    </svg>
  );
}
