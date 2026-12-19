import { useEffect, useId, useRef, useState, type PointerEvent, type CSSProperties } from 'react';
import { Crosshair, MoveUpRight } from 'lucide-react';
import { sound, triggerHaptic } from '../../creative';

const bow = { x: 98, y: 280 };
const heart = { x: 220, y: 85 };
const center = Math.atan2(heart.y - bow.y, heart.x - bow.x);
const distance = Math.hypot(heart.x - bow.x, heart.y - bow.y);
const idle = { angle: center, draw: 0 };
const inRange = (angle: number) => Math.abs(angle - center) < .22;

export function BirthdayBow({ hit, launch, reduced, name }: {
  hit: () => void; launch: () => void; reduced: boolean; name: string;
}) {
  const gold = useId();
  const board = useRef<SVGSVGElement>(null);
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const [aim, setAim] = useState(idle);
  const [phase, setPhase] = useState<'aim' | 'flight' | 'impact' | 'retry'>('aim');
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const point = (event: PointerEvent) => {
    const matrix = board.current?.getScreenCTM();
    return matrix && new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
  };
  function measure(event: PointerEvent) {
    const origin = start.current;
    if (!origin || origin.id !== event.pointerId) return;
    const p = point(event);
    if (!p) return;
    const x = p.x - origin.x;
    const y = p.y - origin.y;
    // Accept either drawing the string back or dragging the arrow towards the target.
    const sign = x * Math.cos(center) + y * Math.sin(center) < 0 ? -1 : 1;
    const angle = Math.atan2(y * sign, x * sign);
    const delta = Math.atan2(Math.sin(angle - center), Math.cos(angle - center));
    const draw = Math.min(51, Math.hypot(x, y));
    return { angle: draw < 5 ? center : center + Math.max(-.52, Math.min(.52, delta)), draw };
  }
  function shoot(shot: typeof idle) {
    if (phase === 'flight' || phase === 'impact') return;
    start.current = null;
    if (shot.draw < 22) {
      setPhase('retry');
      setAim(idle);
      return;
    }
    const success = inRange(shot.angle);
    if (success) launch();
    sound.playHeartbeat();
    triggerHaptic('tap');
    setAim({ angle: success ? center : shot.angle, draw: 0 });
    setPhase('flight');
    timer.current = window.setTimeout(() => {
      if (!success) {
        setAim(idle);
        setPhase('retry');
        return;
      }
      triggerHaptic('heart');
      sound.playCelebration();
      setPhase('impact');
      timer.current = window.setTimeout(hit, reduced ? 0 : 610);
    }, reduced ? 0 : 330);
  }
  const busy = phase === 'flight' || phase === 'impact';
  const ready = aim.draw >= 22 && inRange(aim.angle);
  const tip = busy ? distance : 78 - aim.draw;
  return <div className="mbd-bow-game">
    <p className="mbd-kicker">A birthday wish for</p>
    <h1 className="mbd-name">{name}</h1>
    <svg ref={board} viewBox="0 0 360 368" className={'mbd-bow-board '+phase} aria-hidden="true"
      onPointerMove={event => {
        const shot = measure(event);
        if (shot) setAim(shot);
      }}
      onPointerUp={event => {
        const shot = measure(event);
        if (shot) shoot(shot);
      }}
      onLostPointerCapture={event => {
        if (start.current?.id === event.pointerId) { start.current = null; setAim(idle); }
      }}>
      <defs>
        <linearGradient id={gold} x2="0" y2="1">
          <stop stopColor="#ffe294"/><stop offset=".27" stopColor="#bd6128"/><stop offset=".5" stopColor="#fff8b4"/>
          <stop offset=".72" stopColor="#ca632b"/><stop offset="1" stopColor="#ffdc8e"/>
        </linearGradient>
      </defs>
      <g transform={`translate(${heart.x} ${heart.y})`}>
        <g className="mbd-target-heart">
          <image href="/assets/midnightbday/heart.svg" x="-128" y="-78" width="256" height="168"/>
        </g>
        {phase === 'impact' && Array.from({length:28},(_,i)=>
          <path key={i} d="M0 7Q-14 -4 -5 -6Q-2 -7 0 -4Q2 -7 5 -6Q14 -4 0 7" fill={['#f34065','#fff','#ffbd42'][i%3]}
            className="mbd-spark" style={{'--x':Math.cos(i*2.4)*(70+i*3)+'px','--y':Math.sin(i*2.4)*(70+i*3)+'px'} as CSSProperties}/>)}
      </g>
      <g transform={`translate(${bow.x} ${bow.y}) rotate(${aim.angle * 180 / Math.PI})`}>
        {!busy && <path d="M58 0H184" stroke={ready?'#b4164c':'#b85064'} strokeDasharray="1 11" strokeWidth={ready?5:3} strokeLinecap="round"/>}
        <path d={`M-14 -85L${-10-aim.draw} 0L-14 85`} fill="none" stroke="#8d4152" strokeWidth="2"/>
        {[1,-1].map(s=><g key={s} transform={`scale(1 ${s})`}>
          <path d="M13 0Q24 35 2 57T-14 85Q-45 64 -11 44Q-1 36 0 0Z" fill={`url(#${gold})`} stroke="#a04c30" strokeWidth="2"/>
          <path d="M9 0Q15 33 -4 51T-17 76" stroke="#fff4b0" strokeWidth="3" fill="none"/>
          <circle cx="-14" cy="85" r="6" fill="#e42b65" stroke="#ffd677" strokeWidth="3"/>
        </g>)}
        <rect x="-1" y="-16" width="18" height="32" rx="5" fill="#9f1745" stroke="#fbd38b" strokeWidth="3"/>
        <g className="mbd-game-arrow" style={{transform:`translateX(${tip}px)`}}>
          <path d="M-88 0H-8" stroke="#88371e" strokeWidth="5"/><path d="M-88 0H-8" stroke="#ffda78" strokeWidth="2"/>
          <path d="M0 0L-22 -10L-18 0L-22 10Z" fill="#f53b64" stroke="#a51241" strokeWidth="1.5"/>
          <path d="M-64 0L-76 -10H-98L-88 0L-98 10H-76Z" fill="#cf1d54" stroke="#ff999d" strokeWidth="2"/>
        </g>
        <rect x="-72" y="-90" width="155" height="180" fill="transparent" className="mbd-bow-grip"
          onPointerDown={event=>{
            if (busy || start.current || event.button !== 0) return;
            const p = point(event);
            if (!p) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            start.current = { x:p.x, y:p.y, id:event.pointerId };
            setPhase('aim');
          }}/>
      </g>
    </svg>
    <div className="mbd-aim-guide" role="status"><MoveUpRight size={18}/>{busy ? 'Wish sent!' : ready ? 'On target! Release now' : phase==='retry' ? 'Try again · drag towards the heart' : 'Drag the bow towards the heart'}</div>
    <button type="button" className="mbd-help" onClick={()=>shoot({angle:center,draw:50})} disabled={busy}><Crosshair size={16}/> Help me aim</button>
  </div>;
}
