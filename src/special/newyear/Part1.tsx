import {useEffect,useRef,useState,type CSSProperties} from 'react'
import {Heart,X} from 'lucide-react'
import {monthArt,months,type Shot} from './model'
import {Cover,Face,Owl,Scene,spot,track,useLater,useOnScreen,useSeen,useSky,useStage,type SceneProps} from './kit'
import {drawBall,skin} from './Ball'

const hues=['#ff4d6d','#ff9f1c','#ffd23f','#2ec4a6','#4d8dff','#a45cff','#ff6fb5']
function Letters({text,from,poke}:{text:string,from:number,poke:(e:React.MouseEvent,i:number)=>void}){
  const [hit,set]=useState<Record<number,number>>({})
  return <span className="ny-word" aria-label={text}>{[...text].map((c,i)=><button type="button" key={i+'-'+(hit[i]||0)} aria-label={c} className={'ny-letter'+(hit[i]?' again':'')} style={{'--h':hues[(from+i+(hit[i]||0)*3)%hues.length],'--i':from+i} as CSSProperties} onClick={e=>{set({...hit,[i]:(hit[i]||0)+1});poke(e,from+i)}}>{c}</button>)}</span>
}
/** Fireworks over the lane. Every letter bounces, every touch goes off. */
export function Opening({next,last}:SceneProps){
  const {d,feel,calm}=useStage(),[canvas,sky]=useSky(calm),[box,seen]=useOnScreen<HTMLElement>(),n=useRef(0)
  useEffect(()=>{
    sky.now?.rise(9)
    const show=()=>{if(seen.on&&!document.hidden){sky.now?.burst(.12+Math.random()*.76,.1+Math.random()*.3);if(n.current++%3===0)sky.now?.rise(2)}}
    const first=setTimeout(show,1300),t=setInterval(show,calm?6000:1900);return()=>{clearTimeout(first);clearInterval(t)}
  },[sky,seen,calm])
  const poke=(e:React.MouseEvent,i:number)=>{e.stopPropagation();const [x,y]=spot(e,box.current!);sky.now?.pop(x,y,20,i);feel('bubble','pop')}
  return <section ref={box} id="ny-opening" className="ny-scene ny-opening" onClick={e=>{if((e.target as Element).closest('button'))return;const [x,y]=spot(e,e.currentTarget);sky.now?.burst(x,y);sky.now?.rise(1);feel('boom','boom')}}>
    <i className="ny-stars" aria-hidden="true"/><div className="ny-street" aria-hidden="true"/><div className="ny-water" aria-hidden="true"/>
    <canvas ref={canvas} aria-hidden="true"/>
    <div className="ny-title"><p>{d.from} made this for</p><h1>{d.to}</h1>
      <Letters text="Happy" from={0} poke={poke}/><Letters text="New Year" from={5} poke={poke}/><Letters text="2027" from={13} poke={poke}/>
    </div>
    <div className="ny-says"><Owl mood="wave"/><p>Touch anything. I dare you.</p></div>
    <button type="button" className="ny-next" onClick={()=>{feel('whoosh','tap');next()}}>Wait, 2026 is still here</button>
    {last&&<div className="ny-tail"/>}
  </section>
}

/** Photo stories, the way everyone already knows how to use them. */
export function Stories({shots,start,close}:{shots:Shot[],start:number,close:()=>void}){
  const {feel,d}=useStage(),[i,go]=useState(start),[loved,love]=useState<number[]>([]),s=shots[i]
  const step=(by:number)=>{const n=i+by;if(n>=shots.length||n<0)close();else{go(n);feel('tick','tick')}}
  const later=useRef(step);useEffect(()=>{later.current=step})
  useEffect(()=>{const t=setTimeout(()=>later.current(1),5200);return()=>clearTimeout(t)},[i])
  const liked=loved.includes(i)
  return <Cover label={'Photo from '+months[s.month]} close={close} className="ny-stories">
    <img key={i} src={s.src} alt={s.title}/>
    <div className="ny-bars">{shots.map((_,j)=><i key={j} data-s={j<i?'was':j===i?'now':'next'}/>)}</div>
    <header><Face name={d.from.slice(0,1)}/><p><b>{d.from}</b>{months[s.month]} 2026</p><button type="button" aria-label="Close" onClick={()=>{feel('tick','tap');close()}}><X/></button></header>
    <button type="button" className="ny-prev" aria-label="Previous photo" onClick={()=>step(-1)}/><button type="button" className="ny-fwd" aria-label="Next photo" onClick={()=>step(1)}/>
    <footer><p><b>{s.title}</b>{s.line}</p><button type="button" aria-label="Love this" aria-pressed={liked} onClick={()=>{love(liked?loved.filter(x=>x!==i):[...loved,i]);feel('bubble','heart')}}><Heart fill={liked?'currentColor':'none'}/></button></footer>
  </Cover>
}

const shards=[[50,0,100,0,74,38],[100,0,100,45,74,38],[100,45,100,100,62,70],[100,100,40,100,62,70],[40,100,0,100,30,62],[0,100,0,48,30,62],[0,48,0,0,34,30],[0,0,50,0,34,30],[34,30,74,38,30,62],[74,38,62,70,30,62],[50,0,74,38,34,30],[74,38,100,45,62,70]]
/** The mirror ball hangs by the numbers. It is only a matter of time. */
export function Smash({next,last}:SceneProps){
  const stage=useStage(),{d,shots,feel,calm}=stage,[canvas,sky]=useSky(calm),[broken,smash]=useState(false),[story,open]=useState(-1)
  const [box,seen]=useOnScreen<HTMLDivElement>(),arm=useRef<HTMLDivElement>(null),ball=useRef<HTMLCanvasElement>(null),six=useRef<HTMLSpanElement>(null),later=useLater(),pic=(i:number)=>shots[i%shots.length]
  const p=useRef({a:-.12,v:0,held:false,done:false})
  const crash=()=>{
    if(p.current.done)return
    p.current.done=true;smash(true);feel('smash','boom');later(260,()=>feel('fanfare','celebrate'));sky.now?.confetti(.78,.45,90)
    for(let i=0;i<5;i++)later(500+i*420,()=>{sky.now?.burst(.15+i*.17,.16+(i%2)*.14,i%4);feel('boom')})
  }
  const hit=useRef(crash);useEffect(()=>{hit.current=crash})
  const photos=useRef(shots.map(s=>s.src))
  useEffect(()=>{
    let frame=0,art:HTMLCanvasElement|null=null,last=performance.now(),live=true
    void skin(photos.current).then(s=>{if(live)art=s})
    const c=ball.current!.getContext('2d')!;ball.current!.width=ball.current!.height=260
    const tick=(now:number)=>{
      frame=requestAnimationFrame(tick);const dt=Math.min(.03,(now-last)/1000);last=now;if(!seen.on)return
      const s=p.current;if(!s.held){s.v+=(-7.5*Math.sin(s.a)-.32*s.v)*dt;s.a+=s.v*dt}
      if(arm.current)arm.current.style.transform=`rotate(${-s.a}rad)`
      drawBall(c,art,260,now/2600+s.a*2)
      if(!s.done&&s.a>.2&&ball.current&&six.current){const b=ball.current.getBoundingClientRect(),n=six.current.getBoundingClientRect();if(b.right>n.left+n.width*.34){if(!s.held)s.v*=-.35;hit.current()}}
    }
    frame=requestAnimationFrame(tick);return()=>{live=false;cancelAnimationFrame(frame)}
  },[seen])
  const grab=(e:React.PointerEvent)=>{
    const s=p.current,b=box.current!.getBoundingClientRect(),h=arm.current!.offsetHeight;s.held=true;feel('tick','tick');let lastA=s.a,lastT=e.timeStamp
    track(e,m=>{const a=Math.atan2(m.clientX-(b.left+b.width*.4),Math.max(h*.5,m.clientY-b.top));const dt=Math.max(.008,(m.timeStamp-lastT)/1000);s.v=s.v*.5+Math.max(-9,Math.min(9,(a-lastA)/dt))*.5;lastA=a;lastT=m.timeStamp;s.a=Math.max(-1.1,Math.min(1.1,a))},()=>{s.held=false;feel('whoosh','tap')})
  }
  const digit=(c:string,i:number)=><span key={i} className="ny-digit" style={{'--p':`url("${pic(i).src}")`,'--i':i} as CSSProperties}>{c}</span>
  return <section className="ny-scene ny-smash" id="ny-smash" data-done={broken||undefined}>
    <i className="ny-stars" aria-hidden="true"/><i className="ny-moon" aria-hidden="true"/><div className="ny-street big" aria-hidden="true"/>
    <canvas ref={canvas} className="ny-sky" aria-hidden="true"/>
    <h2 className="sr">{broken?'Happy 2027':'2026 is still here'}</h2>
    <div className="ny-numbers" ref={box}>
      <div className="ny-year" aria-hidden="true">{digit('2',0)}{digit('0',1)}{digit('2',2)}
        <span className="ny-slot">{!broken?<span ref={six} className="ny-digit" style={{'--p':`url("${pic(3).src}")`,'--i':3} as CSSProperties}>6</span>:<><span className="ny-digit seven">7</span>{shards.map((s,i)=><i key={i} className="ny-shard" style={{'--p':`url("${pic(3).src}")`,clipPath:`polygon(${s[0]}% ${s[1]}%,${s[2]}% ${s[3]}%,${s[4]}% ${s[5]}%)`,'--x':((s[0]+s[2]+s[4])/3-50)*7+'%','--y':((s[1]+s[3]+s[5])/3-70)*5+'%','--r':(i%2?1:-1)*(140+i*30)+'deg'} as CSSProperties}/>)}</>}
          <Owl className="perch" mood={broken?'shock':'sleep'}/></span></div>
      <div className="ny-arm" ref={arm}><i/><button type="button" aria-label="Push the mirror ball" onPointerDown={grab} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();p.current.v+=3.4;feel('whoosh','tap')}}}><canvas ref={ball}/></button></div>
    </div>
    {broken?<><p className="ny-bubble" role="status">I WAS SLEEPING THERE.</p><h3>Happy 2027, {d.to}</h3>
      <div className="ny-circles">{shots.slice(0,6).map((s,i)=><button type="button" key={i} style={{'--i':i} as CSSProperties} aria-label={'Open '+s.title} onClick={()=>{open(i);feel('pop','pop')}}><img src={s.src} alt=""/></button>)}</div>
      <button type="button" className="ny-next" onClick={()=>{feel('whoosh','tap');next()}}>Spin our 2026</button>
      <button type="button" className="ny-link" onClick={()=>{feel('whoosh','tap');stage.midnight()}}>Go straight to midnight</button></>
    :<><p className="ny-note"><b>{d.to},</b> do not touch the ball.<i>{d.from}</i></p><span className="ny-pill">Pull it back and let go</span><button type="button" className="ny-link" onClick={()=>{p.current.a=-1;p.current.v=0;feel('whoosh','tap');later(1500,()=>hit.current())}}>Do it for me</button></>}
    {story>=0&&<Stories shots={shots} start={story} close={()=>open(-1)}/>}
    {last&&<div className="ny-tail"/>}
  </section>
}

function Count({to,run}:{to:number,run:boolean}){
  const [n,set]=useState(0),{feel,calm}=useStage(),tick=useRef(feel);useEffect(()=>{tick.current=feel})
  useEffect(()=>{if(!run)return;let f=0,shown=-1;const t0=performance.now(),go=(t:number)=>{const k=calm?1:Math.min(1,(t-t0)/1100),v=Math.round(to*(1-(1-k)**3));set(v);const b=Math.floor(k*12);if(b!==shown){shown=b;tick.current('tick','tick')}if(k<1)f=requestAnimationFrame(go)};f=requestAnimationFrame(go);return()=>cancelAnimationFrame(f)},[to,run,calm])
  return <>{n.toLocaleString('en-IN')}</>
}
const number=(s:string)=>Number(s.replace(/[^\d]/g,''))||0
/** Everybody got a wrapped. This one counts the wrong things on purpose. */
export function Wrapped({next,last}:SceneProps){
  const {d,shots,feel}=useStage(),[step,go]=useState(0),[runaway,run]=useState(78),[box,seen]=useOnScreen<HTMLCanvasElement>(),later=useLater(),spin=useRef({v:.55,a:0,open:0,going:false})
  const cards=[['365','days of 2026. You got through every one.'],...d.stats.map(([label,n])=>[n,label])],wild=step===cards.length+1,over=step>cards.length+1
  const srcs=useRef(shots.map(s=>s.src))
  useEffect(()=>{
    if(step)return
    let f=0,art:HTMLCanvasElement|null=null,live=true,prev=performance.now();const el=box.current!,c=el.getContext('2d')!;el.width=el.height=620
    void skin(srcs.current).then(s=>{if(live)art=s})
    const tick=(t:number)=>{f=requestAnimationFrame(tick);const dt=Math.min(.03,(t-prev)/1000);prev=t;if(!seen.on)return;const s=spin.current;s.v+=(.55-s.v)*dt*1.3;s.a+=s.v*dt;if(s.going)s.open+=dt*2.6;drawBall(c,art,620,s.a,s.open)}
    f=requestAnimationFrame(tick);return()=>{live=false;cancelAnimationFrame(f)}
  },[step,box,seen])
  useEffect(()=>{
    if(!wild)return
    let n=78,k=0;const t=setInterval(()=>{k++;n=Math.floor(n*1.33+7);run(n);if(k%3===0)feel('tick','tick');if(k===28)feel('rise','rattle');if(k>=58){clearInterval(t);go(s=>s+1);feel('smash','boom')}},75);return()=>clearInterval(t)
  },[wild,feel])
  const burst=()=>{if(spin.current.going)return;spin.current.going=true;feel('burst','celebrate');later(420,()=>go(1))}
  const pull=(e:React.PointerEvent)=>{let x=e.clientX,far=0;track(e,m=>{const dx=m.clientX-x;x=m.clientX;far+=Math.abs(dx);spin.current.v=Math.max(-9,Math.min(9,dx*.55));if(far%40<Math.abs(dx))feel('tick','tick')},()=>{if(far<8)burst()})}
  const card=cards[Math.min(step,cards.length)-1]
  return <Scene id="wrapped" title={<>Your 2026, <em>wrapped</em></>} mood={over?'shock':wild?'look':'sit'} tone="t-dusk" done={over} last={last} onNext={next} next="Print the damage"
    say={over?'It exploded. What did you DO?':wild?'Why is it not stopping?':step?'Tap for the next one.':'Everybody got a wrapped this year. Yours is inside the ball. Tap it.'}
    pill={wild?'Stand back':step?`${step} of ${cards.length+1}`:'Spin it, then tap'} help={!step?burst:undefined}>
    {!step?<button type="button" className="ny-ball" aria-label="Open the mirror ball" onPointerDown={pull} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();burst()}}}><canvas ref={box}/></button>
    :<button type="button" key={wild||over?'wild':step} className={'ny-card c'+Math.min(step,cards.length+1)%5+(over?' bang':'')} disabled={wild||over} onClick={()=>{go(step+1);feel('pop','pop')}}>
      <span className="ny-bars">{[...cards,0].map((_,i)=><i key={i} data-s={i<step-1?'was':i===step-1?'now':'next'}/>)}</span>
      <span className="ny-who"><Face name={d.to.slice(0,1)}/>your.2026<small>with {d.from}</small></span>
      {wild||over?<><strong className="run">{over?[...'?!?'].map((c,i)=><b key={i}>{c}</b>):runaway.toLocaleString('en-IN')}</strong><span>{over?'I lost count.':`times ${d.from} thought of you`}</span></>
        :<><strong><Count to={number(card[0])} run/></strong><span>{card[1]}</span></>}
      <img src={shots[step%shots.length].src} alt=""/>
      {over&&Array.from({length:14},(_,i)=><u key={i} style={{'--a':i*26+'deg','--d':60+i%4*22+'cqmin'} as CSSProperties}>{(i*7+3)%10}</u>)}
    </button>}
  </Scene>
}
/** The machine gives up, but not before it prints the bill. */
export function Bill({next,last}:SceneProps){
  const {d,shots,feel}=useStage(),[n,set]=useState(0),later=useLater()
  const rows=[['days, all of them','365'],...d.stats,[`times ${d.from} thought of you`,'ERROR']]
  const print=()=>{if(n)return;for(let i=0;i<=rows.length+1;i++)later(i*430,()=>{set(i+1);feel(i>rows.length?'stamp':'type',i>rows.length?'stamp':'tick')})}
  const box=useSeen(print),done=n>rows.length+1
  return <Scene id="bill" side="r" title={<>The machine is <em>dead</em></>} mood={done?'happy':'look'} say={done?'It printed the bill first. Good machine.':'Wait. Something is coming out of it.'} tone="t-dusk b" done={done} pill="Printing…" next="Show me the whole year" onNext={next} last={last}>
    <div className="ny-printer" ref={box}><i className="ny-mouth" aria-hidden="true"/><div className="ny-bill" style={{'--n':Math.min(1,n/(rows.length+2))} as CSSProperties}>
      <Face name={d.to.slice(0,1)} src={shots[0].src} size={62}/><h3>2026</h3><p>One year, used by {d.to}</p>
      <ul>{rows.map(([label,v],i)=><li key={i} data-on={n>i+1||undefined}>{label}<b className={v==='ERROR'?'bad':''}>{v}</b></li>)}</ul>
      <p className="ny-total" data-on={done||undefined}>Total: worth it</p></div></div>
  </Scene>
}

const looks=['post','polaroid','chat','ticket'] as const
function Memory({s,i,liked,like}:{s:Shot,i:number,liked:boolean,like:()=>void}){
  const {d,feel}=useStage(),look=looks[i%4],[beat,pump]=useState(0),was=useRef(0)
  const love=()=>{pump(b=>b+1);feel('bubble','heart');if(!liked)like()}
  return <article className={'ny-memory '+look}>
    {look==='post'&&<header><Face name={d.from.slice(0,1)} size={34}/><b>{d.from.toLowerCase()}</b><small>{months[s.month]}</small></header>}
    {look==='chat'&&<header><Face name={d.from.slice(0,1)} size={34}/><b>{d.from}</b><small>online</small></header>}
    <div className="ny-pic" onClick={e=>{if(e.timeStamp-was.current<360)love();was.current=e.timeStamp}}><img src={s.src} alt={s.title} loading="lazy" draggable={false}/>{beat>0&&<Heart key={beat} className="ny-bump" fill="currentColor"/>}</div>
    <div className="ny-under"><button type="button" aria-pressed={liked} aria-label={'Like '+s.title} onClick={love}><Heart fill={liked?'currentColor':'none'}/></button><p><b>{s.title}</b>{s.line}</p></div>
  </article>
}
const empty=['Nobody saved anything. We do not talk about it.','No photos. The phone was full.','No evidence was found. Suspicious.','You two were busy. Or asleep.','Lost to the group chat.']
/** The whole year, one month at a time, each in its own colour. */
export function Months({next,last}:SceneProps){
  const {d,shots,keep,feel}=useStage(),[liked,set]=useState<number[]>([])
  return <section className="ny-scene ny-months" id="ny-months" data-done>
    <div className="ny-month head"><h2>Twelve months <em>of you</em></h2><div className="ny-says"><Owl mood="love"/><p>Double tap the ones you like. {d.from} is counting.</p></div></div>
    {months.map((m,i)=>{const mine=shots.map((s,j)=>({s,j})).filter(x=>x.s.month===i);return <div key={m} className={'ny-month m'+i+(mine.length?'':' none')}>
      <h3 style={{'--len':m.length} as CSSProperties}>{m}</h3><span className="ny-pill">{monthArt[i]} {mine.length?mine.length+(mine.length>1?' memories':' memory'):'0 memories'}</span>
      {mine.length?mine.map(({s,j})=><Memory key={j} s={s} i={j} liked={liked.includes(j)} like={()=>{const all=[...liked,j];set(all);keep.likes=all.length}}/>):<p>{empty[i%empty.length]}</p>}
    </div>})}
    <div className="ny-month end"><h3>2026</h3><p>You liked {liked.length} of {shots.length}. {d.from} liked all of them.</p><button type="button" className="ny-next" onClick={()=>{feel('whoosh','tap');next()}}>You or me?</button></div>
    {last&&<div className="ny-tail"/>}
  </section>
}
