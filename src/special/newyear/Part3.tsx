import {useEffect,useRef,useState,type CSSProperties} from 'react'
import {Camera,ChevronLeft,ChevronRight,Music,RotateCw} from 'lucide-react'
import {monthArt,months} from './model'
import {Cover,Face,Owl,Scene,cover,loadImage,spot,track,useLater,useOnScreen,useSky,useStage,type SceneProps} from './kit'
import {drawBall,skin} from './Ball'

/** A very ambitious list, corrected by someone who knows better. */
export function Vows({next,last}:SceneProps){
  const {d,feel}=useStage(),[fixed,fix]=useState<number[]>([]),later=useLater(),done=fixed.length>=d.vows.length
  const go=(i:number)=>{if(fixed.includes(i))return;const last=!d.vows[i][1];feel('paper','tap');later(260,()=>feel(last?'stamp':'type',last?'stamp':'tick'));fix([...fixed,i])}
  return <Scene id="vows" light title={<>New year, <em>new you</em></>} mood={done?'smug':'sit'} tone="t-cream" done={done} pill={`${d.vows.length-fixed.length} to be realistic about`} next="Free in 2027?" onNext={next} last={last} say={done?'Much better. These you can actually do.':`You wrote a list. ${d.from} has notes. Tap each one.`}>
    <div className="ny-list"><h3>{d.to}’s big plans</h3>{d.vows.map(([a,b],i)=><button type="button" key={i} data-on={fixed.includes(i)||undefined} aria-label={a+(fixed.includes(i)?', now: '+(b||'permanent'):'')} onClick={()=>go(i)}><i/><span>{b&&fixed.includes(i)?<s>{a}</s>:a}{fixed.includes(i)&&(b?<b>{b}</b>:<b className="ny-stamp yes">Permanent</b>)}</span></button>)}</div>
  </Scene>
}
/** Twelve taps and the year is taken. */
export function Calendar({next,last}:SceneProps){
  const {d,shots,feel,calm}=useStage(),[set,book]=useState<number[]>([]),[photo,show]=useState(false),later=useLater(),[canvas,sky]=useSky(calm)
  const finish=()=>later(900,()=>{show(true);feel('fanfare','celebrate');sky.now?.confetti(.5,.5,90)})
  const tap=(i:number)=>{if(set.includes(i))return;const n=[...set,i];book(n);feel('stamp','stamp');if(n.length===12)finish()}
  const all=()=>{const left=months.map((_,i)=>i).filter(i=>!set.includes(i));left.forEach((i,k)=>later(k*130,()=>{book(s=>s.includes(i)?s:[...s,i]);feel('stamp','tick')}));later(left.length*130,finish)}
  const src=shots[shots.length>4?4:0].src
  return <Scene id="calendar" side="r" light title={<>Free in <em>2027?</em></>} mood={photo?'love':'wave'} tone="t-mint" done={photo} pill={`${12-set.length} months still free`} next="And a little extra" onNext={next} last={last} help={all} helpText="Book them all" say={photo?'You are fully booked. I checked twice.':'Tap a month. Any month. They are all taken anyway.'}>
    <canvas ref={canvas} className="ny-sky" aria-hidden="true"/>
    <div className={'ny-months12'+(photo?' whole':'')}>{months.map((m,i)=><button type="button" key={m} data-on={set.includes(i)||undefined} onClick={()=>tap(i)} style={{'--p':`url("${src}")`,'--x':i%3*50+'%','--y':Math.floor(i/3)*33.333+'%','--i':i} as CSSProperties}><small>{m.slice(0,3)}</small><span>{monthArt[i]}</span>{set.includes(i)&&<p><b>Booked</b>{d.plans[i]}</p>}<i/></button>)}</div>
  </Scene>
}
const wedge=['#ff4d6d','#ffd23f','#2ec4a6','#ff8a3d','#7b5cff','#ff8fc2']
/** Round and round, and then everything at once. */
export function Wheel({next,last}:SceneProps){
  const {d,feel,calm}=useStage(),[turn,set]=useState(0),[won,win]=useState(-1),[all,give]=useState(false),spinning=useRef(false),later=useLater(),[canvas,sky]=useSky(calm),n=6
  const spin=()=>{
    if(spinning.current||won>=0)return
    spinning.current=true;const pick=Math.floor(Math.random()*n),to=turn+360*5+(360-(turn%360))-(pick*60+30);set(to);feel('whoosh','rattle')
    for(let i=0,t=0;i<30;i++){t+=30+i*i*.42;later(t,()=>feel('tick','tick'))}
    later(calm?100:4100,()=>{win(pick);feel('chime','celebrate');later(2300,()=>{give(true);feel('fanfare','boom');sky.now?.confetti(.5,.4,120)})})
  }
  return <Scene id="wheel" title={<>Spin for what <em>you are owed</em></>} mood={all?'happy':won>=0?'smug':'sit'} tone="t-rays" done={all} pill="Spin it" next="Get that in writing" onNext={next} last={last} help={spin}
    say={all?'Fine. Have all of them. I am a very weak owl.':won>=0?'That one is yours. Hmm. Wait.':'One spin. One prize. Those are the rules.'}>
    <canvas ref={canvas} className="ny-sky" aria-hidden="true"/>
    {all?<ul className="ny-coupons">{d.coupons.map((c,i)=><li key={i} style={{'--h':wedge[i],'--i':i} as CSSProperties}><small>Good for</small>{c}<b>No expiry</b></li>)}</ul>
    :<div className="ny-wheel"><i className="tip"/><div style={{transform:`rotate(${turn}deg)`}}>{d.coupons.map((c,i)=><span key={i} style={{transform:`rotate(${i*60+30}deg)`}}><b data-won={won===i||undefined}>{c}</b></span>)}</div><button type="button" onClick={spin} aria-label="Spin the wheel">Spin</button></div>}
    {won>=0&&!all&&<p className="ny-won" role="status">{d.coupons[won]}</p>}
  </Scene>
}
/** Sign with a thumb. */
export function Paper({next,last}:SceneProps){
  const {d,feel}=useStage(),[ink,press]=useState(0),timer=useRef<ReturnType<typeof setInterval>>(undefined),done=ink>=1
  const stop=()=>{clearInterval(timer.current);press(v=>v>=1?1:0)}
  const down=()=>{if(done)return;clearInterval(timer.current);let v=0;timer.current=setInterval(()=>{v+=.045;press(Math.min(1,v));feel('heat','heat');if(v>=1){clearInterval(timer.current);feel('stamp','slap');setTimeout(()=>feel('fanfare','celebrate'),260)}},55)}
  useEffect(()=>()=>clearInterval(timer.current),[])
  return <Scene id="paper" side="r" title={<>Paper<em>work</em></>} mood={done?'happy':'smug'} tone="t-ink" done={done} pill="Hold your thumb down" next="One last photo" onNext={next} last={last} say={done?'Legally binding. In owl law.':'I am a witness. Read it, then press your thumb.'}>
    <div className="ny-contract"><small>Agreement</small><h3>One Year Only</h3><p>between <b>{d.from}</b> and <b>{d.to}</b><br/>Price: ₹0</p><ol>{d.promises.map((p,i)=><li key={i}>{p}</li>)}</ol>
      <div><p className="sig">{d.from}<small>already signed</small></p><button type="button" className="ny-thumb" style={{'--k':ink} as CSSProperties} aria-label="Press and hold to sign" onPointerDown={down} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onContextMenu={e=>e.preventDefault()} onKeyDown={e=>{if((e.key==='Enter'||e.key===' ')&&!e.repeat){e.preventDefault();down()}}} onKeyUp={stop}><svg viewBox="0 0 60 74" aria-hidden="true">{[6,11,16,21,26].map(r=><path key={r} d={`M${30-r} ${40+r*.9}V${36-r*.2}a${r} ${r*1.15} 0 0 1 ${r*2} 0v${r*.7}`}/>)}</svg></button></div>
      <footer>Small print: the owner of this thumb owes {d.from} one very long hug.</footer>{done&&<b className="ny-stamp yes deal">Deal!</b>}</div>
  </Scene>
}
/** A photo that turns out to be made of words. */
export function Words({next,last}:SceneProps){
  const {d,shots,feel}=useStage(),box=useRef<HTMLCanvasElement>(null),[zoom,set]=useState(1),[done,end]=useState(false),src=useRef(shots[Math.floor(shots.length/2)].src),text=useRef(d.secret.trim()+' · '),near=useRef(10)
  useEffect(()=>{
    let live=true
    void loadImage(src.current).then(img=>{
      if(!live||!box.current)return
      const W=1080,H=1320,cols=108,rows=94,cw=W/cols,ch=H/rows,s=document.createElement('canvas');s.width=cols;s.height=rows;const q=s.getContext('2d',{willReadFrequently:true})!;cover(q,img,0,0,cols,rows)
      const px=q.getImageData(0,0,cols,rows).data,c=box.current.getContext('2d')!,say=[...text.current];box.current.width=W;box.current.height=H;c.fillStyle='#0a0713';c.fillRect(0,0,W,H);c.textAlign='center';c.textBaseline='middle';c.font=`800 ${ch*1.12}px "Courier New",monospace`
      for(let i=0;i<cols*rows;i++){const r=px[i*4],g=px[i*4+1],b=px[i*4+2],k=1.25;c.globalAlpha=.42;c.fillStyle=`rgb(${r},${g},${b})`;c.fillRect(i%cols*cw,Math.floor(i/cols)*ch,cw+.5,ch+.5);c.globalAlpha=1;c.fillStyle=`rgb(${Math.min(255,r*k+18)},${Math.min(255,g*k+18)},${Math.min(255,b*k+18)})`;c.fillText(say[(i+Math.floor(i/cols)*7)%say.length],(i%cols+.5)*cw,(Math.floor(i/cols)+.5)*ch)}
    }).catch(()=>end(true));return()=>{live=false}
  },[])
  const to=(v:number)=>{set(v);const b=Math.floor(v*14);if(b!==near.current){near.current=b;feel('tick','tick')}if(v<.06&&!done){end(true);feel('chime','celebrate')}}
  return <Scene id="words" title={<>This one <em>did not load</em></>} mood={done?'love':'look'} tone="t-coal" done={done} pill="Slide to step back" next="One thing on real paper" onNext={next} last={last} help={()=>to(0)} say={done?<>Every letter of it says “{d.secret}”.</>:'It is only words. Maybe we are standing too close.'}>
    <div className="ny-words"><canvas ref={box} role="img" aria-label={'A photo made of the words '+d.secret} style={{transform:`scale(${1+zoom**1.6*8})`}}/></div>
    <label className="ny-zoom">Closer<input type="range" aria-label="Step back" min={0} max={1} step={.01} value={1-zoom} onChange={e=>to(1-Number(e.target.value))}/>Further</label>
  </Scene>
}
/** One cracker that will not burn, because it is a letter. */
export function LetterRoll({next,last}:SceneProps){
  const {d,feel,tune}=useStage(),[out,set]=useState(0),done=out>=1,was=useRef(0)
  const open=()=>{set(1);feel('paper','wax');tune('harp');setTimeout(()=>feel('chime','celebrate'),400)}
  const pull=(e:React.PointerEvent)=>{const y=e.clientY;let v=0,far=0;track(e,m=>{v=Math.max(0,Math.min(1,(y-m.clientY)/190));far=Math.max(far,Math.abs(m.clientY-y));set(v>=1?.99:v);if(Math.abs(v-was.current)>.09){was.current=v;feel('paper','heat')}},()=>{if(v>.55||far<8)open();else set(0)})}
  return <Scene id="letter" title={done?<>For <em>keeps</em></>:<>This one <em>will not burn</em></>} mood={done?'love':'look'} tone="t-rose" done={done} pill="Pull the paper up" next="One old rule before midnight" onNext={next} last={last} help={open} say={done?'I am not crying. It is the smoke.':'I checked. There is no powder in it. There is paper.'}>
    {done?<article className="ny-letter-paper"><p className="hi">Dear {d.to},</p>{d.letter.split(/\n{2,}/).map((p,i)=><p key={i}>{p}</p>)}<p className="bye">{d.from}</p></article>
    :<button type="button" className="ny-roll" aria-label="Pull the letter out" style={{'--k':out} as CSSProperties} onPointerDown={pull} onKeyDown={e=>{if(e.key==='Enter'||e.key===' ')open()}}><i><b>{d.to}</b></i><img src="/assets/new-year/cracker.webp" alt="" draggable={false}/></button>}
  </Scene>
}
const bunch=[[18,0],[40,-3],[62,0],[84,3],[7,22],[29,21],[51,20],[73,22],[19,43],[41,42],[63,44],[41,65]]
/** Twelve grapes, twelve bells, twelve wishes. */
export function Grapes({next,last}:SceneProps){
  const {d,feel}=useStage(),[ate,eat]=useState<number[]>([]),[left,tick]=useState(12),[on,start]=useState(false),done=ate.length>=12,over=useRef(false)
  useEffect(()=>{over.current=done})
  useEffect(()=>{if(!on)return;const t=setInterval(()=>{if(over.current){clearInterval(t);return}tick(n=>{if(n>0)feel('clock','tick');return Math.max(0,n-1)})},1000);return()=>clearInterval(t)},[on,feel])
  const bite=(i:number)=>{if(ate.includes(i))return;start(true);eat([...ate,i]);feel('bubble','pop');if(ate.length===11)setTimeout(()=>feel('fanfare','celebrate'),200)}
  return <Scene id="grapes" side="r" title={<>Twelve <em>grapes</em></>} mood={done?'happy':on?'shock':'sit'} tone="t-grape" done={done} pill={!on?'Tap a grape to start':left?`${left} seconds, ${12-ate.length} grapes`:`Extra time, ${12-ate.length} to go`} next="Ten minutes to go" onNext={next} last={last} say={done?left?`With ${left} seconds to spare. Chew, please.`:'The clock was fast. I am allowing it.':on?'Faster! One for every bell!':'Twelve grapes in twelve seconds. A wish in each one. It is the law in Spain.'}>
    <div className="ny-grapes"><img className="leaf" src="/assets/new-year/leaf.webp" alt=""/>{bunch.map(([x,y],i)=><button type="button" key={i} disabled={ate.includes(i)} aria-label={'Eat grape '+(i+1)} style={{left:x+'%',top:y+14+'%','--i':i} as CSSProperties} onClick={()=>bite(i)}>{ate.includes(i)?<b>{d.grapes[i]}</b>:<img src="/assets/new-year/grape.webp" alt=""/>}</button>)}</div>
  </Scene>
}
const flood=['#ff3f6c','#ffb52e','#5b3df5','#12a884','#ff7a2f','#2f7df6','#e63fa5','#f7d02c','#7a35d9','#ff4a4a']
/** Pull the ball, count from ten, and the year turns over. */
export function Midnight({next,last}:SceneProps){
  const {d,shots,feel,calm,tune}=useStage(),[step,go]=useState(0),[n,count]=useState(10),[drop,pull]=useState(0),later=useLater(),[canvas,sky]=useSky(calm),[ball,seen]=useOnScreen<HTMLCanvasElement>(),srcs=useRef(shots.map(s=>s.src)),began=useRef(false)
  useEffect(()=>{let f=0,art:HTMLCanvasElement|null=null,live=true;const c=ball.current!.getContext('2d')!;ball.current!.width=ball.current!.height=300;void skin(srcs.current).then(s=>{if(live)art=s});const tick=(t:number)=>{f=requestAnimationFrame(tick);if(seen.on)drawBall(c,art,300,t/1500)};f=requestAnimationFrame(tick);return()=>{live=false;cancelAnimationFrame(f)}},[ball,seen])
  const start=()=>{
    if(began.current)return
    began.current=true;pull(1);tune('party');feel('rise','rattle')
    later(700,()=>{go(1);feel('clock','stamp')});for(let i=1;i<10;i++)later(700+i*1000,()=>{count(10-i);feel('clock','stamp');if(i>6)feel('rise')})
    later(10700,()=>{go(2);feel('boom','boom');feel('fanfare');sky.now?.confetti(.5,.4,140);later(300,()=>sky.now?.spell(d.to,.58,11));for(let i=0;i<16;i++)later(500+i*480,()=>{sky.now?.burst(.1+Math.random()*.8,.08+Math.random()*.42);if(i%2===0)feel('boom',i%4?'pop':'boom')});sky.now?.rise(12);later(2600,()=>go(3))})
  }
  const grab=(e:React.PointerEvent)=>{const y=e.clientY;let v=0,far=0;feel('tick','tick');track(e,m=>{far=Math.max(far,Math.abs(m.clientY-y));v=Math.max(0,Math.min(1,(m.clientY-y)/170));pull(v);if(Math.floor(v*12)%3===0)feel('heat','heat')},()=>{if(v>.45||far<8)start();else pull(0)})}
  return <section className="ny-scene ny-midnight" id="ny-midnight" data-step={step} data-done={step===3||undefined} onClick={e=>{if(step<2||(e.target as Element).closest('button'))return;const [x,y]=spot(e,e.currentTarget);sky.now?.burst(x,y);feel('boom','boom')}}>
    <i className="ny-stars" aria-hidden="true"/><div className="ny-street big" aria-hidden="true"/><canvas ref={canvas} className="ny-sky" aria-hidden="true"/>
    {step<2?<><h2>So close to <em>midnight</em></h2><div className="ny-says"><Owl mood="look"/><p>I found a new place to sleep. It is round and shiny. Do not pull it down.</p></div></>
      :<h2 className="ny-happy" role="status">Happy New Year <span>202<b className="flip"><i>6</i><i>7</i></b></span></h2>}
    <div className="ny-pole" style={{'--k':drop} as CSSProperties}><i/><div><Owl className={step>1?'perch fly':'perch'} mood={step>1?'shock':'sleep'}/><button type="button" className="pull" aria-label="Pull the ball down" disabled={step>0} onPointerDown={grab} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();start()}}}><canvas ref={ball}/></button></div></div>
    {step===0&&<span className="ny-pill">Pull the ball down</span>}
    {step>=2&&<div className="ny-says low"><Owl mood="happy"/><p>{step===3?`It is your year now, ${d.to}. Tap the sky.`:'NOT AGAIN!'}</p></div>}
    {step===3&&<button type="button" className="ny-next" onClick={()=>{feel('whoosh','tap');next()}}>Who did all this?</button>}
    {step===1&&<Cover label="Countdown" className="ny-count"><div key={n} style={{'--h':flood[n-1]} as CSSProperties} aria-live="assertive"><b style={{'--p':`url("${shots[n%shots.length].src}")`} as CSSProperties}>{n}</b></div></Cover>}
    {last&&<div className="ny-tail"/>}
  </section>
}
/** Write on a lantern, light it, and watch it go. */
export function Lantern({next,last}:SceneProps){
  const {d,shots,feel,demo,tune}=useStage(),[words,write]=useState(''),[gone,fly]=useState(false),[done,end]=useState(false),[note,say]=useState(''),later=useLater()
  const go=()=>{if(!words.trim()||gone)return;fly(true);tune('harp');feel('fire','rattle');later(700,()=>feel('whoosh','celebrate'));later(4200,()=>{end(true);feel('sparkle')})}
  const send=async()=>{const text=words.trim();feel('tick','tap');try{if(navigator.share)await navigator.share({text});else{await navigator.clipboard.writeText(text);say('Copied. Paste it to '+d.from+'.')}}catch(e){if((e as Error).name!=='AbortError')say('Press and hold the words to copy them.')}}
  return <Scene id="lantern" title={<>All of this was made <em>by {d.from}</em></>} mood={done?'love':'wave'} tone="t-dawn" done={done} pill={gone?'Up it goes':'Write a few words'} next="One photo before you go" onNext={next} last={last}
    say={done?`It only flies in here. You can send the words to ${d.from} for real.`:gone?'Look up.':`Say something back to ${d.from}. Lanterns listen.`}>
    {gone&&<div className="ny-fleet" aria-hidden="true">{shots.slice(0,6).map((s,i)=><i key={i} style={{'--i':i} as CSSProperties}><img src={s.src} alt=""/></i>)}</div>}
    <div className={'ny-lantern'+(gone?' up':'')}><textarea aria-label="Your words" rows={3} maxLength={90} placeholder="Write here" value={words} readOnly={gone} onChange={e=>{write(e.target.value);feel('type','tick')}}/></div>
    {!gone?<><div className="ny-chips">{['Same time next year?','I kept every bit of this.','Come here. Hug. Now.'].map(t=><button type="button" key={t} className="ny-chip" onClick={()=>{write(t);feel('pop','pop')}}>{t}</button>)}</div><button type="button" className="ny-chip big" disabled={!words.trim()} onClick={go}>Light it and let go</button></>
    :done&&<div className="ny-sendback"><p>“{words.trim()}”</p>{!demo&&<button type="button" className="ny-chip" onClick={()=>void send()}>Send it to {d.from}</button>}<small role="status">{note}</small></div>}
  </Scene>
}
/** The first photo of the new year, to keep. */
export function Morning({last}:SceneProps){
  const {d,shots,feel,keep,restart,demo,tune}=useStage(),[i,go]=useState(0),[out,shoot]=useState(false),[dev,shake]=useState(0),[back,flip]=useState(false),[note,say]=useState(''),later=useLater(),ready=dev>=1,s=shots[i]
  const snap=()=>{if(out)return;tune('harp');feel('shutter','stamp');later(250,()=>{shoot(true);feel('motor','rattle')})}
  const rub=(e:React.PointerEvent)=>{if(ready)return;let x=e.clientX,y=e.clientY,k=dev;const el=e.currentTarget as HTMLElement;track(e,m=>{const m2=Math.hypot(m.clientX-x,m.clientY-y);x=m.clientX;y=m.clientY;const b=k;k=Math.min(1,k+m2/1100);el.style.setProperty('--w',(m2>4?(Math.random()-.5)*10:0)+'deg');if(Math.floor(k*14)!==Math.floor(b*14))feel('paper','heat');shake(k);if(k>=1&&b<1)feel('chime','celebrate')},()=>{el.style.setProperty('--w','0deg');if(k-dev<.02){shake(Math.min(1,dev+.26));feel('paper','tap')}})}
  const save=async()=>{
    feel('shutter','tap')
    try{
      const c=document.createElement('canvas'),g=c.getContext('2d')!;c.width=1000;c.height=1220;g.fillStyle='#fffdf6';g.fillRect(0,0,1000,1220);const src=back&&keep.light?keep.light:s.src;cover(g,await loadImage(src),60,60,880,880)
      try{await document.fonts.load('700 80px Caveat')}catch{/* the fallback hand is fine */}
      g.fillStyle='#2b1732';g.textAlign='center';g.font='700 84px Caveat, cursive';g.fillText(`${d.from} + ${d.to}`,500,1052,880);g.font='500 46px Caveat, cursive';g.fillText('1 January 2027',500,1128)
      const url=URL.createObjectURL(await new Promise<Blob>((ok,no)=>c.toBlob(b=>b?ok(b):no(Error()),'image/jpeg',.93))),a=document.createElement('a');a.href=url;a.download='first-photo-of-2027.jpg';a.click();setTimeout(()=>URL.revokeObjectURL(url),4000);say('Saved to your photos or downloads.')
    }catch{say('That did not save. Take a screenshot instead.')}
  }
  return <Scene id="morning" side="r" light title={<>Morning, <em>2027</em></>} mood={ready?'happy':'wave'} tone="t-peach" done={false} pill={!out?'Pick a photo, press the red button':!ready?'Shake it':undefined} next="" onNext={()=>{}} last={last} say={ready?'Perfect. Nobody blinked. Keep it.':out?'Shake it! That is how they work. Probably.':'One photo to start the year. Say paneer.'}>
    {!out?<div className="ny-camera"><div className="lens"><img key={i} src={s.src} alt={s.title}/></div><button type="button" className="shot" aria-label="Take the photo" onClick={snap}><Camera/></button><i className="slot"/></div>
      :<div className={'ny-print'+(back?' back':'')} onPointerDown={rub} style={{'--dev':dev} as CSSProperties}><div><figure><img src={s.src} alt={s.title} draggable={false}/><figcaption>{d.from} + {d.to}<small>1 January 2027</small></figcaption></figure><figure className="rear">{keep.light?<img src={keep.light} alt="Your drawing in light" draggable={false}/>:<p>{s.line}</p>}<figcaption>{keep.answers[0]?`“${keep.answers[0]}”`:s.title}<small>{keep.likes?`You liked ${keep.likes} of ${shots.length}`:'1 January 2027'}</small></figcaption></figure></div></div>}
    {!out&&<div className="ny-two small"><button type="button" aria-label="Previous photo" onClick={()=>{go((i+shots.length-1)%shots.length);feel('tick','tick')}}><ChevronLeft/></button><button type="button" aria-label="Next photo" onClick={()=>{go((i+1)%shots.length);feel('tick','tick')}}><ChevronRight/></button></div>}
    {out&&!ready&&<button type="button" className="ny-link" onClick={()=>{shake(1);feel('chime','celebrate')}}>Do it for me</button>}
    {ready&&<div className="ny-end"><div><button type="button" className="ny-chip big" onClick={()=>void save()}>Keep this side</button><button type="button" className="ny-link" onClick={()=>{flip(!back);feel('whoosh','slap')}}><RotateCw size={15}/> Turn it over</button></div><small role="status">{note}</small>
      <p className="ny-lastline">{d.last}</p><p className="ny-tune"><Music size={15}/> <b>Auld Lang Syne</b> on a harp</p>
      <a className="ny-next" href="/special/create/new-year">{demo?'Make one for someone':'Make one for someone too'}</a><button type="button" className="ny-link" onClick={restart}>Start the year again</button><Owl mood="sleep"/><Face name="♡" size={34}/></div>}
  </Scene>
}
