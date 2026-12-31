import {useEffect,useRef,useState,type CSSProperties} from 'react'
import {Phone,PhoneOff,Search as Glass,SendHorizontal,X} from 'lucide-react'
import {Face,Scene,cover,loadImage,spot,track,useLater,useOnScreen,useSeen,useSky,useStage,type SceneProps} from './kit'

/** Five swipes. The other person has already answered. */
export function YouOrMe({next,last}:SceneProps){
  const {d,feel}=useStage(),[i,go]=useState(0),[picked,pick]=useState<number>(),[hits,score]=useState(0),later=useLater(),[drag,pull]=useState(0),done=i>=d.quiz.length
  const answer=(who:number)=>{
    if(picked!==undefined||done)return
    const same=Number(d.quiz[i][1])===who;pick(who);pull(0);feel('whoosh','tap')
    later(520,()=>{feel(same?'chime':'boing',same?'celebrate':'stamp');if(same)score(h=>h+1)});later(1900,()=>{go(n=>n+1);pick(undefined)})
  }
  const swipe=(e:React.PointerEvent)=>{if(picked!==undefined)return;const x=e.clientX;let dx=0;track(e,m=>{dx=m.clientX-x;pull(dx)},()=>{pull(0);if(Math.abs(dx)>70)answer(dx<0?0:1)})}
  const truth=done?0:Number(d.quiz[i][1])
  return <Scene id="quiz" title={<>You or <em>me?</em></>} mood={done?'happy':'smug'} tone="t-orange" done={done} next="Now ask the internet" onNext={next} last={last} pill={`${d.quiz.length-i} to go`}
    say={done?(hits>=d.quiz.length-1?'That is suspicious. Did you cheat?':'Close enough. Nobody check the maths.'):`${d.from} has already answered. Do you agree?`}>
    {done?<div className="ny-score"><strong>{hits}/{d.quiz.length}</strong><p>You two agree on that many</p></div>:<>
      <div className="ny-deck"><i/><i/><div key={i} className="ny-swipe" data-pick={picked} style={{'--dx':drag+'px','--r':drag/14+'deg'} as CSSProperties} onPointerDown={swipe}>
        <small>Who is more likely to</small><p>{d.quiz[i][0]}</p>{picked!==undefined&&<b className={'ny-stamp '+(truth===picked?'yes':'no')}>{d.from} said {truth?'me':'you'}</b>}</div></div>
      <div className="ny-two"><button type="button" disabled={picked!==undefined} onClick={()=>answer(0)}><Face name={d.to.slice(0,1)}/>Me</button><button type="button" disabled={picked!==undefined} onClick={()=>answer(1)}><Face name={d.from.slice(0,1)}/>{d.from}</button></div></>}
  </Scene>
}
/** The internet has been asking about them too. */
export function Search({next,last}:SceneProps){
  const {d,feel}=useStage(),[seen,see]=useState<number[]>([]),[open,show]=useState(-1),[typed,type]=useState(''),later=useLater(),busy=useRef(false),lead=`why is ${d.to.toLowerCase()} `
  const write=(text:string,then?:()=>void)=>{busy.current=true;[...text].forEach((_,i)=>later(i*32,()=>{type(text.slice(0,i+1));if(i%2===0)feel('type','tick')}));later(text.length*32+160,()=>{busy.current=false;then?.()})}
  const box=useSeen(()=>write(lead)),done=seen.length>=d.asks.length
  const ask=(i:number)=>{if(busy.current)return;show(-1);write(lead+d.asks[i][0],()=>{show(i);feel('pop','pop');see(s=>s.includes(i)?s:[...s,i])})}
  return <Scene id="search" side="r" light title={<>People also <em>ask</em></>} mood={done?'love':'look'} say={done?'Case closed. The internet agrees with me.':'I looked you up. For research.'} tone="t-lilac" done={done} pill={`${d.asks.length-seen.length} questions left`} next="Something is hiding" onNext={next} last={last}>
    <div className="ny-search" ref={box}><div className="ny-field"><Glass size={19}/><span>{typed}<i/></span><X size={18}/></div>
      <ul>{d.asks.map(([q],i)=><li key={i}><button type="button" data-seen={seen.includes(i)||undefined} onClick={()=>ask(i)}><Glass size={16}/><span>{lead}<b>{q}</b></span></button></li>)}</ul>
      {open>=0&&<div key={open} className="ny-result"><small>About 1 result (it is always the same person)</small><b>{d.asks[open][0][0].toUpperCase()+d.asks[open][0].slice(1)}?</b><p>{d.asks[open][1]}</p></div>}
      {done&&<p className="ny-mean">Did you mean: <b>{d.from}’s favourite person</b></p>}</div>
  </Scene>
}
type Dust={x:number,y:number,hx:number,hy:number,vx:number,vy:number,hue:string,on:boolean}
/** Thousands of sparks. Rub them and somebody shows up. */
export function Blow({next,last}:SceneProps){
  const {shots,feel,d,calm}=useStage(),[box,seen]=useOnScreen<HTMLCanvasElement>(),[step,go]=useState(0),dust=useRef<Dust[]>([]),mode=useRef(0),later=useLater()
  const pair=useRef([shots[1%shots.length].src,shots[Math.min(shots.length-1,3)].src]),W=360,H=440
  const load=async(src:string,form:boolean)=>{
    const img=await loadImage(src),c=document.createElement('canvas'),cw=72,ch=88;c.width=cw;c.height=ch;const g=c.getContext('2d',{willReadFrequently:true})!;cover(g,img,0,0,cw,ch)
    const px=g.getImageData(0,0,cw,ch).data;dust.current=Array.from({length:cw*ch},(_,i)=>({hx:i%cw*5,hy:Math.floor(i/cw)*5,x:Math.random()*W,y:Math.random()*H,vx:0,vy:0,hue:`rgb(${px[i*4]},${px[i*4+1]},${px[i*4+2]})`,on:form}))
  }
  const finish=()=>{if(mode.current)return;mode.current=1;dust.current.forEach(p=>p.on=true);feel('sparkle','celebrate');later(900,()=>go(1))}
  const end=useRef(finish);useEffect(()=>{end.current=finish})
  useEffect(()=>{
    let f=0;const c=box.current!.getContext('2d')!;box.current!.width=W;box.current!.height=H;void load(pair.current[0],false).catch(()=>{})
    let t=0;const tick=()=>{
      f=requestAnimationFrame(tick);if(!seen.on)return;t+=.016;c.fillStyle='#0b0418';c.fillRect(0,0,W,H);let on=0
      for(const p of dust.current){
        if(mode.current===2){p.vx+=.09+Math.random()*.22;p.vy+=(Math.random()-.56)*.4;p.x+=p.vx;p.y+=p.vy}
        else if(p.on){on++;p.x+=(p.hx-p.x)*.13;p.y+=(p.hy-p.y)*.13}
        else{p.x+=Math.sin(t+p.hy)*.25;p.y+=Math.cos(t*1.2+p.hx)*.25}
        c.fillStyle=p.hue;const s=p.on&&mode.current!==2?5.2:2.3;c.fillRect(p.x,p.y,s,s)
      }
      if(!mode.current&&dust.current.length&&on>dust.current.length*.5)end.current()
    };f=requestAnimationFrame(tick);return()=>cancelAnimationFrame(f)
  },[box,seen])
  const rub=(e:React.PointerEvent)=>{
    if(step===1){mode.current=2;feel('blow','rattle');go(2);later(calm?200:1300,()=>void load(pair.current[1],true).then(()=>{mode.current=3;later(1000,()=>{go(3);feel('chime','celebrate')})}).catch(()=>go(3)));return}
    if(mode.current)return
    let n=0;const at=(m:{clientX:number,clientY:number})=>{const [x,y]=spot(m,box.current!);for(const p of dust.current)if(!p.on&&Math.hypot(p.hx-x*W,p.hy-y*H)<58)p.on=true;if(n++%5===0)feel('heat','heat')}
    at(e);track(e,at)
  }
  return <Scene id="blow" title={step===0?<>Somebody is <em>in here</em></>:step<3?<>Now <em>blow</em></>:<>There <em>you are</em></>} mood={step===3?'love':'look'} tone="t-void" done={step===3} next="Is there a prize?" onNext={next} last={last} help={step===0?finish:undefined}
    say={step===0?'6,336 sparks and one face. Rub them.':step===1?'Found you. Tap to blow it away.':step===2?'Wait for it…':`This is the one ${d.from} looks at the most.`} pill={step===0?'Keep rubbing':step===1?'Tap the photo':'Shh'}>
    <canvas ref={box} className="ny-dust" role="img" aria-label="Sparks that form a photo" onPointerDown={rub}/>
  </Scene>
}
/** Three envelopes. The owl opens the first one for itself. */
export function Awards({next,last}:SceneProps){
  const {d,feel,calm,shots}=useStage(),[open,set]=useState<number[]>([]),[owl,steal]=useState(false),later=useLater(),[canvas,sky]=useSky(calm),done=open.length===3&&!owl
  const crack=(i:number)=>{
    if(open.includes(i)||owl)return
    feel('wax','wax');const first=!open.length;set([...open,i]);later(420,()=>{feel('fanfare','celebrate');sky.now?.confetti(.5,.5,60)})
    if(first){steal(true);later(3000,()=>{steal(false);feel('boing','slap')})}
  }
  return <Scene id="awards" side="r" title={<>The 2026 <em>awards</em></>} mood={owl?'shock':done?'smug':'sit'} tone="t-red" done={done} pill={`${3-open.length} envelopes left`} next="Music, please" onNext={next} last={last}
    say={owl?'ME? I did not even prepare a speech!':open.length===1?'Oh. I read it upside down. It is you.':done?'You won everything. Very fair voting.':'Break a seal. The jury was one person.'}>
    <canvas ref={canvas} className="ny-sky" aria-hidden="true"/>
    <div className="ny-awards">{d.awards.map((a,i)=>open.includes(i)?<div key={i} className="ny-award"><img src="/assets/new-year/trophy.webp" alt=""/><p>{a}<b key={String(owl&&open[0]===i)}>{owl&&open[0]===i?'The owl':d.to}</b></p>{!(owl&&open[0]===i)&&<Face name="" src={shots[(i+1)%shots.length].src} size={52}/>}</div>
      :<button type="button" key={i} aria-label={'Open envelope '+(i+1)} onClick={()=>crack(i)}><img src="/assets/new-year/envelope.webp" alt=""/></button>)}</div>
  </Scene>
}
/** Needle on the record, and the year has a soundtrack. */
export function Vinyl({next,last}:SceneProps){
  const {d,shots,feel,tune}=useStage(),[on,play]=useState(false),[at,go]=useState(0),[flip,turn]=useState(false),[box,seen]=useOnScreen<HTMLDivElement>(),disc=useRef<HTMLDivElement>(null),s=useRef({a:0,v:0,held:false}),[arm,lift]=useState(-24),songs=shots.slice(0,6)
  useEffect(()=>{let f=0,prev=performance.now();const tick=(t:number)=>{f=requestAnimationFrame(tick);const dt=Math.min(.04,(t-prev)/1000);prev=t;if(!seen.on)return;const p=s.current;if(!p.held){p.v+=((on?190:0)-p.v)*dt*3;p.a+=p.v*dt}if(disc.current)disc.current.style.transform=`rotate(${p.a}deg)`};f=requestAnimationFrame(tick);return()=>cancelAnimationFrame(f)},[on,seen])
  const drop=()=>{if(on)return;play(true);lift(6);feel('scratch','stamp');tune('harp')}
  const scratch=(e:React.PointerEvent)=>{
    const b=disc.current!.getBoundingClientRect(),cx=b.left+b.width/2,cy=b.top+b.height/2,ang=(m:{clientX:number,clientY:number})=>Math.atan2(m.clientY-cy,m.clientX-cx)*57.3;let a=ang(e),sum=0;s.current.held=true
    track(e,m=>{const n=ang(m);let q=n-a;if(q>180)q-=360;if(q<-180)q+=360;a=n;s.current.a+=q;sum+=Math.abs(q);if(sum>32){sum=0;feel('scratch','heat')}},()=>{s.current.held=false})
  }
  const needle=(e:React.PointerEvent)=>{e.stopPropagation();if(on)return;const x=e.clientX;let v=-24,moved=false;track(e,m=>{moved=true;v=Math.max(-24,Math.min(10,-24-(m.clientX-x)*.28));lift(v)},()=>{if(v>-10||!moved)drop();else lift(-24)})}
  const song=songs[at]
  return <Scene id="vinyl" title={<>2026, <em>on vinyl</em></>} mood={on?'happy':'sit'} tone="t-green" done={on} next="Now something louder" onNext={next} last={last} pill="Drag the needle over" help={drop}
    say={flip?'Side B is empty. That is 2027.':on?'Now scratch it. Carefully. That is your whole year.':'Put the needle down. I cannot reach.'}>
    <div className="ny-deckbox" ref={box}><div className="ny-disc" ref={disc} onPointerDown={scratch} role="img" aria-label="Vinyl record"><img src={flip?'/assets/new-year/smiley.webp':song.src} alt="" draggable={false}/><i/></div>
      <button type="button" className="ny-needle" aria-label="Put the needle down" style={{transform:`rotate(${arm}deg)`}} onPointerDown={needle} onKeyDown={e=>{if(e.key==='Enter'||e.key===' ')drop()}}><i/></button></div>
    {on&&<div className="ny-songs"><p><b>{flip?'Side B, track 1':song.title}</b>{flip?'Not recorded yet':`${d.to} and ${d.from}`}</p>{!flip&&<ol>{songs.map((x,i)=><li key={i}><button type="button" aria-pressed={i===at} onClick={()=>{go(i);s.current.v=900;feel('scratch','tap')}}>{x.title}</button></li>)}</ol>}
      <button type="button" className="ny-link" onClick={()=>{turn(!flip);s.current.v=1400;feel('whoosh','slap')}}>{flip?'Back to side A':'Flip it over'}</button></div>}
  </Scene>
}
const bangs=['Dhoom!','Phoot!','Thaa!','Phat!','Dhadaam!','Phatak!']
/** Light one. Only one. */
export function Crackers({next,last}:SceneProps){
  const {d,feel,calm,tune}=useStage(),[lit,light]=useState(-1),[gone,blast]=useState<number[]>([]),later=useLater(),[canvas,sky]=useSky(calm),done=gone.length>=6
  const start=(i:number)=>{
    if(lit>=0)return
    light(i);tune('party');feel('fizz','rattle');later(500,()=>feel('fizz'));const order=[i,...[0,1,2,3,4,5].filter(x=>x!==i)]
    order.forEach((n,k)=>later(1150+(k?750:0)+k*330,()=>{blast(g=>[...g,n]);feel('cracker','boom');const x=.2+n%3*.3,y=.35+Math.floor(n/3)*.35;sky.now?.pop(x,y,50,n);sky.now?.burst(x,y,k%4,.7);if(k===5){later(300,()=>{sky.now?.confetti(.5,.5,120);feel('fanfare','celebrate')})}}))
  }
  return <Scene id="crackers" side="r" light title={done?<>These stay <em>in 2026</em></>:<>Just <em>one</em></>} mood={lit>=0?'shock':'sit'} tone="t-yellow" done={done} pill={lit>=0?'Cover your ears':'Light one'} next="What was that?" onNext={next} last={last}
    say={done?'I said ONE.':lit>=0?'NO NO NO NO NO':'Pick one bad habit to leave behind. Just one, please. I have small ears.'}>
    <canvas ref={canvas} className="ny-sky" aria-hidden="true"/>
    <div className="ny-crackers">{d.habits.map((h,i)=>gone.includes(i)?<p key={i} className="ny-bang"><b>{bangs[i]}</b><s>{h}</s></p>:<button type="button" key={i} data-lit={lit===i||gone.length>0||undefined} onClick={()=>start(i)}><img src="/assets/new-year/cracker.webp" alt=""/><i/><span>{h}</span></button>)}</div>
  </Scene>
}
/** Nine pieces, seven of them wrong. Swap by dragging or with two taps. */
export function Puzzle({next,last}:SceneProps){
  const {shots,feel,calm}=useStage(),[order,set]=useState([3,0,2,7,4,1,8,5,6]),[held,hold]=useState(-1),[move,drag]=useState([0,0]),[canvas,sky]=useSky(calm),wrong=order.filter((n,i)=>n!==i).length,done=!wrong,shot=shots[shots.length-1],later=useLater()
  const swap=(a:number,b:number)=>{const n=[...order];[n[a],n[b]]=[n[b],n[a]];set(n);hold(-1);drag([0,0]);feel('slap','slap');if(n.every((x,i)=>x===i)){sky.now?.confetti(.5,.5,90);later(150,()=>feel('fanfare','celebrate'))}else if(n[b]===b||n[a]===a)later(90,()=>feel('ping','tap'))}
  const grab=(e:React.PointerEvent,i:number)=>{
    if(done)return
    const x=e.clientX,y=e.clientY,el=e.currentTarget as HTMLElement,b=el.getBoundingClientRect();let far=false,at=[x,y];const earlier=held
    hold(i);feel('tick','tick')
    track(e,m=>{at=[m.clientX,m.clientY];if(Math.hypot(at[0]-x,at[1]-y)>9)far=true;if(far)drag([at[0]-x,at[1]-y])},()=>{
      drag([0,0])
      if(far){const c=i%3+Math.round((at[0]-b.left-b.width/2)/b.width),r=Math.floor(i/3)+Math.round((at[1]-b.top-b.height/2)/b.height),to=r*3+c;if(c>=0&&c<3&&r>=0&&r<3&&to!==i)swap(i,to);else hold(-1)}
      else if(earlier>=0&&earlier!==i)swap(earlier,i)
      else if(earlier===i)hold(-1)
    })
  }
  const solve=()=>{const n=[...order];let k=0;for(let i=0;i<9;i++)if(n[i]!==i){const j=n.indexOf(i);[n[i],n[j]]=[n[j],n[i]];const now=[...n];later(k++*260,()=>{set(now);feel('slap','slap')})}later(k*260+60,()=>{sky.now?.confetti(.5,.5,90);feel('fanfare','celebrate')})}
  return <Scene id="puzzle" light title={<>Oh no. <em>Oops.</em></>} mood={done?'happy':'shock'} tone="t-lav" done={done} pill={`${wrong} pieces in the wrong place`} next="Lights off, please" onNext={next} last={last} help={solve} say={done?'Good as new. We never speak of this.':'I sneezed. On your photo. Fix it before anyone sees.'}>
    <canvas ref={canvas} className="ny-sky" aria-hidden="true"/>
    <div className="ny-frame"><div className={'ny-grid'+(done?' whole':'')}>{order.map((n,i)=><button type="button" key={n} aria-label={`Piece ${n+1}, place ${i+1}`} aria-pressed={held===i} className={n===i?'right':''} onPointerDown={e=>grab(e,i)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();if(held>=0&&held!==i)swap(held,i);else hold(i)}}}
      style={{backgroundImage:`url("${shot.src}")`,backgroundPosition:`${n%3*50}% ${Math.floor(n/3)*50}%`,left:i%3*33.333+'%',top:Math.floor(i/3)*33.333+'%','--mx':(held===i?move[0]:0)+'px','--my':(held===i?move[1]:0)+'px'} as CSSProperties}/>)}</div><p>{done?shot.title:'Drag a piece, or touch two'}</p></div>
  </Scene>
}
/** The name, written with a sparkler. Then it is their turn. */
export function Light({next,last}:SceneProps){
  const {d,feel,keep}=useStage(),[step,go]=useState(0),box=useRef<HTMLCanvasElement>(null),[drawn,draw]=useState(false),run=useRef(0),S=640
  const dot=(c:CanvasRenderingContext2D,x:number,y:number,hue:number,big=1)=>{c.globalCompositeOperation='lighter';const g=c.createRadialGradient(x,y,0,x,y,15*big),k=hue?'255,40,130':'255,140,20';g.addColorStop(0,`rgba(${k},.3)`);g.addColorStop(1,`rgba(${k},0)`);c.fillStyle=g;c.fillRect(x-15*big,y-15*big,30*big,30*big);c.fillStyle=hue?'#ffd3e6':'#fff1b8';c.beginPath();c.arc(x+(Math.random()-.5)*2,y+(Math.random()-.5)*2,(1.5+Math.random()*1.6)*big,0,6.3);c.fill();if(Math.random()<.35){const a=Math.random()*6.3,r=8+Math.random()*26;c.strokeStyle=`rgba(${hue?'255,150,200':'255,214,120'},.55)`;c.lineWidth=1;c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r);c.stroke()}}
  const night=()=>{const c=box.current!.getContext('2d')!;c.globalCompositeOperation='source-over';const g=c.createLinearGradient(0,0,0,S);g.addColorStop(0,'#0a0618');g.addColorStop(1,'#3b1652');c.fillStyle=g;c.fillRect(0,0,S,S);return c}
  useEffect(()=>{box.current!.width=box.current!.height=S;night();const r=run;return()=>cancelAnimationFrame(r.current)},[])
  const write=async()=>{
    if(step)return
    go(1);feel('fire','rattle');const word=d.to.toUpperCase(),font=(n:number)=>`700 ${n}px Caveat, cursive`;try{await document.fonts.load(font(100),word)}catch{/* the fallback hand is fine */}
    const o=document.createElement('canvas');o.width=o.height=S;const q=o.getContext('2d',{willReadFrequently:true})!;let n=230;q.font=font(n);const w=q.measureText(word).width;if(w>S*.86)n*=S*.86/w
    q.font=font(n);q.textAlign='center';q.textBaseline='middle';q.fillStyle='#fff';q.fillText(word,S/2,S*.32)
    const px=q.getImageData(0,0,S,S).data,pts:number[][]=[];for(let x=0;x<S;x+=4){const col=[];for(let y=0;y<S*.6;y+=4)if(px[(y*S+x)*4+3]>120)col.push([x,y]);if(Math.floor(x/4)%2)col.reverse();pts.push(...col)}
    for(let i=0;i<150;i++){const a=i/150*Math.PI*2;pts.push([S/2+16*Math.sin(a)**3*4.4,S*.63-(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))*4.4])}
    const c=box.current!.getContext('2d')!,per=Math.max(2,pts.length/170);let i=0,k=0
    const tick=()=>{for(let e=i+per;i<e&&i<pts.length;i++){const [x,y]=pts[Math.floor(i)];dot(c,x,y,0,n>120?.85:.6)}if(k++%9===0)feel('fizz','heat');if(i<pts.length)run.current=requestAnimationFrame(tick);else{go(2);feel('chime','celebrate')}};run.current=requestAnimationFrame(tick)
  }
  const doodle=(e:React.PointerEvent)=>{
    if(step!==2)return
    draw(true);const c=box.current!.getContext('2d')!;let [x,y]=spot(e,box.current!),n=0
    const to=(m:{clientX:number,clientY:number})=>{const [a,b]=spot(m,box.current!),len=Math.max(1,Math.hypot(a-x,b-y)*S/4);for(let i=0;i<len;i++)dot(c,(x+(a-x)*i/len)*S,(y+(b-y)*i/len)*S,1);x=a;y=b;if(n++%6===0)feel('fizz','heat')};to(e);track(e,to)
  }
  const snap=()=>{keep.light=box.current!.toDataURL('image/jpeg',.86);go(3);feel('shutter','stamp')}
  const again=()=>{const r=run.current;cancelAnimationFrame(r);night();draw(false);go(0);keep.light=undefined;feel('paper','tap')}
  return <Scene id="light" side="r" title={step===3?<>Got <em>it</em></>:<>Written <em>in light</em></>} mood={step===3?'happy':step===2?'wave':'sit'} tone="t-night" done={step===3} next="Two questions for you" onNext={next} last={last} pill={step===2?'Draw on the dark':'Hold still'} help={step===2?snap:undefined} helpText="Skip this one"
    say={step===0?`${d.from} left you a message. It needs a light.`:step===1?'Ooh. Do not blink.':step===2?'Your turn. Draw back with a finger. A heart counts.':'You two, in one picture. It will be waiting at the end.'}>
    <div className={'ny-frame lit'+(step===3?' flash':'')}><canvas ref={box} role="img" aria-label={d.to+' written with a sparkler'} onPointerDown={doodle}/>{step===0&&<button type="button" className="ny-chip big" onClick={()=>void write()}>Light it</button>}
      <p>{step===2?drawn?<><button type="button" className="ny-chip" onClick={snap}>Take the picture</button><button type="button" className="ny-link" onClick={again}>Start again</button></>:'Draw anywhere':`${d.from} and ${d.to}, 2026`}</p></div>
  </Scene>
}
/** Two questions, and real answers back. */
export function Chat({next,last}:SceneProps){
  const {d,feel,keep}=useStage(),[at,go]=useState(0),[lines,say]=useState<{me:boolean,text:string}[]>([]),[typing,think]=useState(false),[own,write]=useState(''),later=useLater(),done=at>=d.questions.length&&!typing,list=useRef<HTMLDivElement>(null)
  const ask=(i:number)=>{if(i>=d.questions.length)return;think(true);later(900,()=>{think(false);say(l=>[...l,{me:false,text:d.questions[i][0]}]);feel('pop','pop')})}
  const box=useSeen(()=>ask(0)),waiting=!typing&&at<d.questions.length&&lines.length>0&&!lines[lines.length-1].me
  const answer=(text:string)=>{const t=text.trim();if(!t||!waiting)return;write('');keep.answers.push(t);say(l=>[...l,{me:true,text:t}]);feel('whoosh','tap');think(true);const i=at;later(1500,()=>{say(l=>[...l,{me:false,text:d.questions[i][1]}]);feel('pop','pop');think(false);go(i+1);if(i+1<d.questions.length)later(900,()=>ask(i+1))})}
  useEffect(()=>{list.current?.scrollTo({top:9999,behavior:'smooth'})},[lines,typing])
  return <Scene id="chat" title={<>Ask me? <em>No, you.</em></>} mood={done?'love':'smug'} tone="t-pink" done={done} pill={`${d.questions.length-at} to answer`} next="Your phone is ringing" onNext={next} last={last} say={done?'I read everything. I am telling everyone.':'Answer honestly. I am only the owl.'}>
    <div className="ny-chat" ref={box}><header><Face name={d.from.slice(0,1)}/><b>{d.from}</b></header><div ref={list} className="ny-lines" aria-live="polite">{lines.map((l,i)=><p key={i} className={l.me?'me':''}>{l.text}</p>)}{typing&&<p className="dots" aria-label="Typing"><i/><i/><i/></p>}</div>
      {waiting&&<div className="ny-chips">{['You already know','Not telling','Ask me at midnight'].map(t=><button type="button" className="ny-chip" key={t} onClick={()=>answer(t)}>{t}</button>)}</div>}
      <form onSubmit={e=>{e.preventDefault();answer(own)}}><input aria-label="Your answer" placeholder="Say it in your words" maxLength={90} value={own} disabled={!waiting} onChange={e=>write(e.target.value)}/><button aria-label="Send" disabled={!waiting||!own.trim()}><SendHorizontal size={19}/></button></form></div>
  </Scene>
}
/** A video call from someone very familiar, one year ahead. */
export function Call({next,last}:SceneProps){
  const {d,shots,feel}=useStage(),[step,go]=useState(0),[time,tick]=useState(0),[no,refuse]=useState(0),state=useRef(0),shot=shots[Math.min(2,shots.length-1)]
  const lines=['Hi. It is you, but in December 2027.','Good news: we made it. We even slept a little.','Buy the shoes. Skip the bangs. Call home more.',`And ${d.from} is still here. Obviously.`,'Okay, my battery is…']
  const ring=()=>{let n=0;const t=setInterval(()=>{if(state.current||n++>5)clearInterval(t);else feel('ring','ring')},1500);feel('ring','ring');timer.current=t}
  const timer=useRef<ReturnType<typeof setInterval>>(undefined),box=useSeen(ring)
  useEffect(()=>()=>clearInterval(timer.current),[])
  useEffect(()=>{if(step!==1)return;const t=setInterval(()=>tick(s=>s+1),1000);return()=>clearInterval(t)},[step])
  const over=useRef(()=>{});useEffect(()=>{over.current=()=>{go(2);feel('lock','stamp')}})
  useEffect(()=>{if(step===1&&time>=14)over.current()},[step,time])
  const pick=()=>{state.current=1;clearInterval(timer.current);go(1);feel('chime','tap')}
  return <Scene id="call" side="r" title={<>Who is <em>this?</em></>} mood={step===2?'shock':'look'} tone="t-navy" done={step===2} pill={step?'0:'+String(time).padStart(2,'0'):'Ringing'} next="New year, new you?" onNext={next} last={last} help={step===1?()=>over.current():undefined} helpText="Hang up" say={step===2?'Was that… you? You looked good.':step?'Shh. I want to hear this.':no?'You cannot decline yourself.':'It says it is you. That cannot be right.'}>
    <div ref={box} className={'ny-call s'+step} style={{'--no':no} as CSSProperties}><img src={shot.src} alt=""/><div className="ny-callin"><Face name={d.to.slice(0,1)} src={shot.src} size={step?0:112}/><b>{d.to}</b><small>{step===0?'calling from December 2027':step===1?'0:'+String(time).padStart(2,'0'):'Call ended 0:14'}</small></div>
      {step===1&&<p key={Math.floor(time/3)} className="ny-caption" aria-live="polite">{lines[Math.min(4,Math.floor(time/3))]}</p>}
      {step===0&&<div className="ny-pickup"><button type="button" className="no" aria-label="Decline" onClick={()=>{refuse(no+1);feel('boing','slap')}}><PhoneOff/></button><button type="button" className="yes" aria-label="Answer" onClick={pick}><Phone/></button></div>}</div>
  </Scene>
}
