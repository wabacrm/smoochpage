import React, { useRef, useState } from 'react';

export function BirthdayBow({ hit, launch, reduced }: { hit: () => void; launch: () => void; reduced: boolean }) {
  const svg = useRef<SVGSVGElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const [pull, setPull] = useState(0);
  const [phase, setPhase] = useState<'aim' | 'flight' | 'impact'>('aim');
  const timer = useRef<number | undefined>(undefined);
  React.useEffect(() => () => window.clearTimeout(timer.current), []);
  const point = (e: React.PointerEvent) => {
    const matrix = svg.current?.getScreenCTM();
    return matrix ? new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse()) : null;
  };
  const fire = () => {
    if (phase !== 'aim') return;
    launch();
    setPhase('flight');
    timer.current = window.setTimeout(() => {
      setPhase('impact');
      timer.current = window.setTimeout(hit, reduced ? 0 : 850);
    }, reduced ? 0 : 520);
  };
  return <div className="mbd-bow-game">
    <p className="mbd-bow-instruction">Pull the bow back and release toward the heart</p>
    <svg ref={svg} viewBox="0 0 360 290" className={`mbd-bow-board ${phase} ${reduced ? 'still' : ''}`}
      role="img" aria-label="Aim the bow at the birthday heart"
      onPointerMove={e => {
        const p = point(e);
        if (!start.current || !p) return;
        // Pull opposite the line from the bow to the target.
        setPull(Math.max(0, Math.min(64, ((start.current.x - p.x) * 0.78 + (p.y - start.current.y) * 0.62))));
      }}
      onPointerUp={() => { if (start.current && pull >= 24) fire(); else setPull(0); start.current = null; }}
      onPointerCancel={() => { start.current = null; setPull(0); }}>
      <defs>
        <radialGradient id="bow-heart-light" cx="30%" cy="20%" r="85%"><stop stopColor="#ffbed1"/><stop offset=".5" stopColor="#ee4485"/><stop offset="1" stopColor="#a70e50"/></radialGradient>
      </defs>
      <g className="mbd-target-heart" transform="translate(255 83)">
        <path d="M0 35 C-12 22 -48 0 -43 -23 C-39 -44 -12 -46 0 -25 C12 -46 39 -44 43 -23 C48 0 12 22 0 35Z" fill="url(#bow-heart-light)" />
      </g>
      <g transform="translate(76 207) rotate(-38)">
        <path d="M-12 -49 Q36 0 -12 49" fill="none" stroke="#9b502c" strokeWidth="7" strokeLinecap="round"/>
        <path d={`M-12 -49 L${-12-pull} 0 L-12 49`} fill="none" stroke="#774334" strokeWidth="2.5"/>
      </g>
      <g className="mbd-game-arrow" style={{ transform: `translate(${-pull * .78}px, ${pull * .62}px)` }}>
        <path d="M54 226 L119 174" stroke="#8b4b2c" strokeWidth="4" strokeLinecap="round"/>
        <path d="M119 174 L104 176 L113 186Z" fill="#db245d"/>
        <path d="M54 226 L45 215 L60 220Z" fill="#e6598b"/>
      </g>
      <g className="mbd-bow-grip" onPointerDown={e => {
        if (phase !== 'aim') return;
        start.current = point(e);
        e.currentTarget.setPointerCapture(e.pointerId);
      }}><circle cx="76" cy="207" r="54" fill="transparent" /></g>
      <g className="mbd-impact-particles" transform="translate(255 83)">
        {Array.from({length: 18}, (_, i) => <circle key={i} r={i % 2 ? 3 : 5} fill={i % 2 ? '#f9b83d' : '#ed4385'} style={{ '--dx': `${Math.cos(i * Math.PI / 9) * 74}px`, '--dy': `${Math.sin(i * Math.PI / 9) * 74}px` } as React.CSSProperties} />)}
      </g>
    </svg>
    <button type="button" className="mbd-coral-cta mbd-bow-accessible" onClick={fire} disabled={phase !== 'aim'}>Aim &amp; release</button>
  </div>;
}
