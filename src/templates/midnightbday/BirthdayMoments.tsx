import { useEffect, useId, useState } from 'react';
import { ArrowRight, Clover, Gift, Heart, MoonStar, RotateCw, Sparkles, Star } from 'lucide-react';
import type { MidnightBdayData } from './manifest';
import { sound, triggerHaptic } from '../../creative';

const charms = [Heart, Star, MoonStar, Gift, Clover, Sparkles];
const petals = ['#a82248', '#dc3658', '#f47787', '#ffabc0', '#ffcf9e', '#f54a6e'];
// A repeatable heart silhouette. Grow from the trunk outwards, so re-renders
// (including a live edit) never move the flowers around.
const canopy = Array.from({ length: 25 * 23 }, (_, i) => {
  const x = (i % 25 - 12 + Math.sin(i * 74) * .36) / 10;
  const y = (11 - Math.floor(i / 25) + Math.cos(i * 41) * .37) / 10 + .13;
  return { x, y, i };
}).filter(({ x, y }) => (x*x + y*y - 1)**3 <= x*x*y**3);

export function BirthdayTree({ initial }: { initial: string }) {
  const id = useId();
  return <svg className="mbd-tree" viewBox="0 0 340 300" aria-hidden="true">
    <defs>
      <path id={id} d="M0 9C-19 -4 -7 -13 0 -6C7 -13 19 -4 0 9Z"/>
      <linearGradient id={id+'bark'}><stop stopColor="#542231"/><stop offset="1" stopColor="#b75754"/></linearGradient>
    </defs>
    <ellipse cx="170" cy="280" rx="90" ry="7" fill="#bf3351" opacity=".12"/>
    <path className="mbd-trunk" fill={'url(#'+id+'bark)'} d="M132 280Q167 277 162 206Q160 173 98 130Q148 155 164 181L158 94L177 180Q193 145 249 123Q181 168 179 212Q171 276 207 280Z"/>
    {[-1,1].flatMap(side=>[0,1,2,3].map(i=><path key={side*(i+1)} className="mbd-branch"
      d={`M170 ${211-i*16}Q${170+side*(18+i*12)} ${155-i*11} ${170+side*(110-i*22)} ${120-i*29}`}
      stroke="#9c4943" strokeWidth={5-i*.7} fill="none" pathLength={1}/>))}
    {canopy.map(({x,y,i})=><g key={i} transform={`translate(${170+x*114} ${129-y*91}) rotate(${Math.sin(i*63)*43})`}>
      <use href={'#'+id} fill={petals[(i*13+Math.floor(i/7))%6]} style={{animationDelay: (1.6+y*.72+Math.abs(x)*.23)+'s',scale: String(.72+(i%8)/12)}}/>
    </g>)}
    <circle cx="170" cy="120" r="31" fill="#fff7ed" stroke="#d79e52" strokeWidth="3"/>
    <text x="170" y="131" textAnchor="middle" fontSize="32" fontWeight="800" fill="#ad2946">{initial}</text>
    {[44,65,274,300,110,230].map((x,i)=><use key={x} href={'#'+id} x={x} y={240+i%3*16} fill={petals[i]} style={{animationDelay: '1.7s'}}/>)}
  </svg>;
}

export function BirthdayLetter({data, reduced}: {data:MidnightBdayData; reduced:boolean}) {
  const letters = Array.from(data.letterBody);
  const [length, setLength] = useState(0);
  const complete = reduced || length >= letters.length;
  useEffect(()=>{
    if (complete) return;
    const timer = setInterval(()=>setLength(n=>n+Math.max(1,Math.ceil(letters.length/220))),36);
    return ()=>clearInterval(timer);
  },[complete,letters.length]);
  return <div className="mbd-letter-paper">
    <strong>Dear {data.recipientName},</strong>
    <p style={{whiteSpace:'pre-wrap'}} aria-label={data.letterBody}>
      <span aria-hidden="true">{complete ? data.letterBody : letters.slice(0,length).join('')}</span>
    </p>
    {complete ? <div style={{textAlign:'right',fontStyle:'italic'}}>With all my love,<br/>{data.senderName}</div>
      : <button type="button" className="mbd-help" onClick={()=>setLength(letters.length)}>Show full letter</button>}
  </div>;
}

export function WishBalloons({ wishes, next }: { wishes: string[]; next: () => void }) {
  const [opened, setOpened] = useState<number[]>([]);
  const [active,setActive] = useState(-1);
  return <>
    <p className="mbd-kicker">{opened.length} of {wishes.length} opened</p>
    <h2 className="mbd-serif-hero">A sky full of wishes</h2>
    <div className="mbd-balloons-grid">
      {wishes.map((_, i) => {
        const seen = opened.includes(i);
        const Charm = charms[i%charms.length];
        return <div key={i} className="mbd-balloon-wrap" style={{animationDelay: -i*.63+'s'}}>
          <button type="button" className={seen ? 'mbd-token' : 'mbd-balloon-btn'}
            style={{backgroundColor: ['#ea4671','#ffae43','#ad8cff','#29beab','#ff806f','#539be8'][i%6]}}
            aria-label={seen ? 'Read wish '+(i+1) : 'Pop balloon '+(i+1)} aria-pressed={active===i}
            onClick={()=>{
              triggerHaptic(seen?'tap':'pop');
              if (!seen) { setOpened([...opened,i]); sound.playCelebration(); }
              setActive(i);
            }}><Charm size={seen ? 20 : 24} fill={seen?'none':'#fff7'}/>
            {seen && <span className="mbd-pop" aria-hidden="true"/>}</button>
          {!seen && <svg width="16" height="32" aria-hidden="true"><path d="M8 0Q2 8 9 16T8 31" fill="none" stroke="currentColor"/></svg>}
        </div>;
      })}
    </div>
    <div className="mbd-wish" aria-live="polite">
      <div key={active}>{active < 0 ? 'Pop a balloon to find a wish I tucked inside.' : wishes[active]}</div>
    </div>
    <button className="mbd-coral-cta" type="button" onClick={next}>Walk down memory lane <ArrowRight size={17}/></button>
  </>;
}

export function PromiseWheel({prizes, reduced, next}: {prizes: string[]; reduced: boolean; next: (gift: string)=>void}) {
  const [pick,setPick] = useState<number>();
  const [done,setDone] = useState(false);
  const arc = 360/prizes.length;
  useEffect(()=>{
    if (pick===undefined) return;
    const timer = window.setTimeout(()=>{
      setDone(true);
      triggerHaptic('celebrate');
      sound.playCelebration();
    }, reduced ? 0 : 2400);
    return ()=>clearTimeout(timer);
  },[pick,reduced]);
  return <>
    <p className="mbd-kicker">A birthday IOU</p>
    <h2 className="mbd-serif-hero">One promise to keep</h2>
    <div className="mbd-wheel-box" aria-hidden="true">
      <div className="mbd-wheel" style={{
        background: 'conic-gradient('+prizes.map((_,i)=>['#902541','#ffd399','#c8385a','#ffe6be'][i%4]+' '+i*arc+'deg '+(i+1)*arc+'deg').join(',')+')',
        transform: 'rotate('+(pick===undefined ? 0 : 1440-(pick+.5)*arc)+'deg)'
      }}>
        {prizes.map((_,i)=><b key={i} style={{transform:'rotate('+(i+.5)*arc+'deg)',color:i%2?'#73213c':'white'}}>{i+1}</b>)}
        <span><Gift size="52%"/></span>
      </div>
    </div>
    <p aria-live="polite" className="mbd-promise">{done && pick!==undefined ? prizes[pick] : 'Whatever you land on, it’s on me.'}</p>
    <button type="button" className="mbd-coral-cta" disabled={pick!==undefined&&!done} onClick={()=>{
      if(done && pick!==undefined) next(prizes[pick]);
      else { triggerHaptic('tap'); sound.playFlip(); setPick(Math.floor(Math.random()*prizes.length)); }
    }}>{done ? <Gift size={18}/> : <RotateCw size={18}/>}{done?'One last surprise':pick===undefined?'Spin the wheel':'Spinning…'}</button>
  </>;
}
