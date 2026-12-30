import {MakeYours} from '../MakeYours'
import {useCallback,useEffect,useMemo,useRef,useState} from 'react'
import {Canvas} from '@react-three/fiber'
import {useLocation} from 'react-router-dom'
import {Cake as CakeIcon,ChevronDown,ChevronLeft,ChevronRight,Check,Pause,Play} from 'lucide-react'
import {RecipientPage} from '../../pages/RecipientPage'
import {useCreativeCapabilities} from '../../creative/deviceTier'
import {act,newActor,type Mood,type Pose} from '../Couple'
import {newGift,reveals,type Gift} from '../gifts'
import {Letter} from '../Letter'
import {Keepsake} from '../stage'
import {useStageAudio} from '../useStageAudio'
import {activities,facing,guests,locationFor,nextStop,spot} from './activities'
import type {Bus} from './bus'
import type {Burst} from './kit'
import World,{type Control} from './World'
import './island.css'

export default function IslandRoute(){
  return useLocation().hash?<RecipientPage forcedTemplate="bday"/>:<><Island data={newGift('bday')}/><MakeYours to="/special/create/island" product="birthday-island"/></>
}
const verbs=['Wait for the sun','Open the box','Toss a ring','Whack it','Play the claw','Start the party','Throw a dart','Take a shot','Spin the wheel','Pick a prize','Hop on','Watch the magic show','Open the gift','Piece it together','Take a photo','Take a ride','Pop the confetti','Look up','Have a picnic','Sit by the fire','Sit together','Hop in the car','One last surprise']
const titles=['Bring out the sunshine','Find the party guests','The ring toss','The piñata','The claw machine','The cake party','The balloon darts','The target fun','Spin & win','The prize booth','The Ferris wheel','The magic show','Open your gift','The memory jigsaw','The photo booth','The hot-air balloon','The confetti cannon','Look at the sky','The picnic for two','The bonfire by the sea','The making-up bench','Road trip!','The last surprise']
const nouns:Record<number,string>={0:'the sunshine',1:'a party guest',8:'spin & win',12:'your gift',17:'the sky show',21:'the road trip'},noun=(i:number)=>nouns[i]||titles[i].replace(/^The /,'the ')
const own=[5,13,14,21]
function Puzzle({data,solved:finish,cue}:{data:Gift,solved:()=>void,cue:Bus['cue']}){
  const [order,set]=useState([4,0,2,3,8,1,6,7,5]),[first,select]=useState(-1)
  const placed=order.filter((v,i)=>i===v).length,solved=placed===9
  const drag=useRef(-1),src=data.photos[0]||'/assets/gift-scenes/birthday.webp'
  const swap=(a:number,b:number)=>{
    if(a===b)return select(-1)
    const next=order.slice();next[a]=order[b];next[b]=order[a];set(next);select(-1)
    const right=next.every((v,i)=>v===i);cue(right?'chime':next[a]===a||next[b]===b?'ping':'paper')
  }
  return <><p>{solved?'All in one piece.':<>Tap two pieces to swap them, or drag one. <b>{placed}/9 in place</b></>}</p>
    <div className={'is-puzzle '+(solved?'whole':'')}>{order.map((tile,i)=><button key={tile} data-tile={i} aria-label={`Piece ${tile+1}, in spot ${i+1}`} aria-pressed={first===i} disabled={solved}
      style={{backgroundImage:'url('+src+')',backgroundPosition:tile%3*50+'% '+Math.floor(tile/3)*50+'%'}}
      onPointerDown={e=>{drag.current=i;e.currentTarget.releasePointerCapture?.(e.pointerId)}}
      onPointerUp={()=>{const from=drag.current;drag.current=-1;if(from>=0&&from!==i)swap(from,i)}}
      onClick={()=>{if(first<0){select(i);cue('tick')}else swap(first,i)}}/>)}</div>
    {solved&&<><p className="is-win">{data.puzzle}</p><button className="spring" onClick={finish}>Perfect fit ♡</button></>}</>
}
const poses:[string,Pose,Pose,Mood][]=[['Holding hands','hold','hold','happy'],['Big hearts','hearts','hearts','love'],['Hugging','hug','hug','closed'],['Being silly','filmy','ears','laugh']]
function Cover({data,open,sound}:{data:Gift,open:()=>void,sound:React.ReactNode}){
  return <div className="is-cover">{Array.from({length:14},(_,i)=><i key={i} aria-hidden="true" style={{left:6+i*37%88+'%',top:5+i*29%86+'%',animationDelay:-i*.7+'s',fontSize:12+i%4*6}}>{'♥✦☆♥'[i%4]}</i>)}
    <svg className="is-gift" viewBox="0 0 220 220" aria-hidden="true"><g className="pal"><path d="M136 78C126 44 132 14 144 16S158 46 154 70M166 72C164 40 178 16 188 22S186 56 178 80" fill="#fff" stroke="#8c3a5b" strokeWidth="4"/><path d="M143 62q-3-22 2-34M175 66q0-20 7-32" stroke="#ffb3c8" strokeWidth="6" strokeLinecap="round" fill="none"/><ellipse cx="157" cy="92" rx="31" ry="28" fill="#fff" stroke="#8c3a5b" strokeWidth="4"/><circle cx="146" cy="88" r="3.500" fill="#5c2142"/><circle cx="168" cy="88" r="3.500" fill="#5c2142"/><path d="M153 95q4 5 8 0" stroke="#5c2142" strokeWidth="3" fill="none" strokeLinecap="round"/><ellipse cx="139" cy="96" rx="5" ry="3" fill="#ffb3c8"/><ellipse cx="175" cy="96" rx="5" ry="3" fill="#ffb3c8"/></g>
      <g className="base"><rect x="36" y="124" width="148" height="86" rx="10" fill="#f5604e" stroke="#8c3a5b" strokeWidth="5"/><rect x="96" y="124" width="28" height="86" fill="#fff3d6" stroke="#8c3a5b" strokeWidth="4"/><path d="M41 199h138" stroke="#d2483a" strokeWidth="8" opacity=".5"/></g>
      <g className="lid"><rect x="26" y="96" width="168" height="34" rx="9" fill="#ff9dc0" stroke="#8c3a5b" strokeWidth="5"/><rect x="95" y="96" width="30" height="34" fill="#fff3d6" stroke="#8c3a5b" strokeWidth="4"/><path d="M110 95C78 96 62 76 74 65S106 74 110 95C114 74 134 54 146 65S142 96 110 95Z" fill="#ffcf52" stroke="#8c3a5b" strokeWidth="5" strokeLinejoin="round"/><circle cx="110" cy="92" r="9" fill="#ffb52e" stroke="#8c3a5b" strokeWidth="4"/></g></svg>
    <p className="hand">a birthday surprise for</p><h1>{data.to}</h1><p>from {data.from} ♡</p><button className="spring" onClick={open}>Open your gift</button>{sound}</div>
}
function Stick({move}:{move:(x:number,z:number)=>void}){
  const [k,set]=useState([0,0])
  const drag=(e:React.PointerEvent<HTMLElement>)=>{const r=e.currentTarget.getBoundingClientRect();let x=(e.clientX-r.left-r.width/2)/(r.width/2.5),y=(e.clientY-r.top-r.height/2)/(r.height/2.5);const m=Math.max(1,Math.hypot(x,y));x/=m;y/=m;set([x,y]);move(x,y)}
  const stop=()=>{set([0,0]);move(0,0)}
  useEffect(()=>()=>move(0,0),[move])
  return <div className="is-stick" role="application" aria-label="Walk. Drag this, or use the W, A, S and D keys." onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);drag(e)}} onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))drag(e)}} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}><i style={{transform:`translate(${k[0]*30}px,${k[1]*30}px)`}}/></div>
}
// scene: 0 cover, 1 gift box, 2 island, 3 and up open that activity.
export function Island({data,preview=false,cakeTest=false,scene=0}:{data:Gift,preview?:boolean,cakeTest?:boolean,scene?:number}){
  const {speaker,cue,on:sound,toggle:sing}=useStageAudio('island')
  const caps=useCreativeCapabilities(),still=caps.reducedMotion,flat=!caps.webglSupported
  const first=cakeTest?5:scene>2?scene-3:-1
  const store='smoochpage-island:'+(useLocation().hash||'demo')
  const [phase,enter]=useState<'cover'|'box'|'fly'|'island'>(first>=0||scene===2?'island':scene===1?'box':'cover')
  const [done,mark]=useState<number[]>(()=>{if(preview)return [];try{const v=JSON.parse(sessionStorage.getItem(store)||'[]');return Array.isArray(v)?v.filter(i=>Number.isInteger(i)&&i>=0&&i<23):[]}catch{return []}})
  const [active,open]=useState(first),[on,play]=useState(false),[target,walk]=useState(-1),[close,near]=useState(-1)
  const [menu,toggle]=useState(()=>!preview&&window.innerWidth>=900&&window.innerHeight>=560),[met,greet]=useState(()=>done.includes(1)?3:0),[line,say]=useState(''),[label,name]=useState(''),[won,win]=useState('')
  const [round,step]=useState(0),[photo,snap]=useState(''),[count,tick]=useState(0),[flash,blink]=useState(false),[pose,strike]=useState(0)
  const [stage,raise]=useState(0) // 0 waiting for the cover to paint, 1 building, 2 ready
  const [trip,drive]=useState({stop:0,there:false,tossed:false,opened:false}),[pass,passing]=useState(-1),[wheel,grip]=useState({wheel:false,paused:false}),[fade,veil]=useState(''),[letter,read]=useState(false),[run,again]=useState(0)
  const timers=useRef<number[]>([]),shoot=useRef<(close?:number)=>string>(()=>''),pull=useRef(0),now=useRef({active:-1,won:false}),pinch=useRef(new Map<number,[number,number]>())
  const control=useRef<Control>({x:0,z:phase==='island'?18:20.6,dx:0,dz:0,keys:new Set(),angle:0,tilt:.5,zoom:8.8,heading:Math.PI,moving:false,stuck:0})
  const them=useRef(newActor({x:.9,z:20.6,yaw:Math.PI,pose:'hold'})),you=useRef(newActor({x:-.9,z:20.6,yaw:Math.PI,pose:'hold'}))
  const press=useRef(()=>{}),hold=useRef(false),steer=useRef(0),point=useRef({x:0,y:0,used:false}),sun=useRef(done.includes(0)?1:.8),dusk=useRef(0),rain=useRef(0),glow=useRef(0),jump=useRef(false),lift=useRef(0),turn=useRef(0),confetti=useRef<Burst|null>(null),hearts=useRef<Burst|null>(null)
  const later=useCallback((fn:()=>void,ms:number)=>{const id=window.setTimeout(()=>{timers.current=timers.current.filter(t=>t!==id);fn()},ms);timers.current.push(id)},[])
  const hush=useCallback(()=>{timers.current.forEach(clearTimeout);timers.current=[]},[])
  const [globe,freeze]=useState<string>()
  // Keep the snow-globe picture, so the last Polaroid shows the two of them
  useEffect(()=>{if(active!==22||!won||flat)return;const id=setTimeout(()=>{try{freeze(shoot.current(1.6)||undefined)}catch{/* the drawn card still works */}},900);return()=>clearTimeout(id)},[active,won,flat])
  const finish=useCallback((i:number)=>mark(old=>old.includes(i)?old:[...old,i]),[])
  const meetRef=useRef<(t:string)=>void>(()=>{})
  const bus=useMemo<Bus>(()=>({press,hold,steer,point,them,you,sun,dusk,rain,glow,jump,lift,turn,confetti,hearts,cue,later,say,label:name,meet:text=>meetRef.current(text),win:text=>{
    const i=now.current.active;if(i<0)return
    win(text);say('');name('');cue('chime');finish(i)
    if(![0,10,15,18,19,20,21,22].includes(i)){const f=facing(i);them.current.yaw=f-.3;you.current.yaw=f+.3}
  }}),[cue,later,finish])
  useEffect(()=>{now.current.active=active},[active])
  useEffect(()=>hush,[hush])
  useEffect(()=>{const id=window.setTimeout(()=>raise(1),120);return ()=>clearTimeout(id)},[])
  const ready=useCallback(()=>raise(2),[])
  useEffect(()=>{if(!preview)try{sessionStorage.setItem(store,JSON.stringify(done))}catch{/* private mode keeps it in memory */}},[done,store,preview])
  const total=data.road?23:22,next=nextStop(active<0?done:[...done,active],data.road)
  const arrive=useCallback((i:number)=>{
    hush();walk(-1);toggle(false);open(i);play(false);win('');say('');name('');step(0);snap('');tick(0);strike(0);drive({stop:0,there:false,tossed:false,opened:false});passing(-1);grip({wheel:false,paused:false});if(i===21){veil('Off we go!');later(()=>veil(''),1300)}
    point.current={x:0,y:0,used:false};hold.current=false;steer.current=0;turn.current=lift.current=dusk.current=glow.current=0;control.current.angle=0
  },[hush,later])
  useEffect(()=>{if(active<0||flat||stage<2)return;const id=window.setTimeout(()=>play(true),active===21?60:still?80:820);return ()=>clearTimeout(id)},[active,run,flat,still,stage])
  const leave=useCallback(()=>{
    hush();play(false);open(-1);win('');say('');name('');step(0);snap('');tick(0);read(false);hold.current=false
    steer.current=turn.current=lift.current=dusk.current=rain.current=glow.current=0;act(them.current,'hold','happy');act(you.current,'hold','happy')
    if(active<0)return
    const c=control.current,f=facing(active),p=spot(active,0,0,active===19?-2.8:active===21?3.4:2.4,active===1?guests[Math.min(met,2)]:locationFor(active))
    c.x=p[0];c.z=p[2];c.heading=f+Math.PI;c.angle=f;c.dx=c.dz=0
    if(active===21){veil('Back to the island…');later(()=>veil(''),1400)}
    if(active===21||active===22){jump.current=true;them.current.x=you.current.x=p[0];them.current.z=you.current.z=p[2]}
  },[hush,later,active,met])
  const visit=(i:number)=>{cue('key');if(active>=0)leave();if(window.innerWidth<900)toggle(false);control.current.stuck=0;if(flat||still)arrive(i);else walk(i)}
  useEffect(()=>{meetRef.current=text=>{
    if(met>1){greet(3);bus.win(text);return}
    say(text);name('');cue('chime');later(()=>{greet(met+1);leave()},3200)
  }},[met,bus,cue,later,leave])
  const replay=()=>{hush();mark([]);greet(0);leave();pull.current=0;sun.current=.8;Object.assign(control.current,{x:0,z:20.6,angle:0,heading:Math.PI,zoom:8.8,tilt:.5});jump.current=true;enter('cover')}
  const leaveRef=useRef(leave)
  useEffect(()=>{leaveRef.current=leave;now.current.won=!!won&&active!==22&&!letter})
  useEffect(()=>{
    const c=control.current,map:Record<string,string>={arrowleft:'a',arrowright:'d',arrowup:'w',arrowdown:'s'}
    const key=(e:KeyboardEvent)=>{
      const el=e.target as HTMLElement
      if(/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)||e.metaKey||e.ctrlKey||e.altKey)return
      const k=map[e.key.toLowerCase()]||e.key.toLowerCase(),down=e.type==='keydown'
      if(['a','w','s','d'].includes(k)){if(down){c.keys.add(k);walk(-1);if(now.current.won)leaveRef.current()}else c.keys.delete(k);steer.current=Number(c.keys.has('d'))-Number(c.keys.has('a'));if(e.key.startsWith('Arrow')&&!el.closest('.sg-card,.is-list'))e.preventDefault()}
    }
    const stop=()=>{c.keys.clear();c.dx=c.dz=0;steer.current=0;hold.current=false}
    window.addEventListener('keydown',key);window.addEventListener('keyup',key);window.addEventListener('blur',stop)
    return ()=>{window.removeEventListener('keydown',key);window.removeEventListener('keyup',key);window.removeEventListener('blur',stop)}
  },[])
  const move=useCallback((x:number,z:number)=>{control.current.dx=x;control.current.dz=z;if(x||z){walk(-1);if(now.current.won){leaveRef.current();control.current.dx=x;control.current.dz=z}}},[])

  // Cake party
  const slice=()=>{
    const t=them.current,y=you.current
    if(round===0){act(t,'wish','closed');act(y,'wish','happy');cue('sparkle');say('Close your eyes and think of something lovely…');step(1)}
    else if(round===1){act(t,'blow','neutral');act(y,'cheer','happy');cue('blow');step(2);later(()=>{act(t,'cheer','laugh');confetti.current?.fire([0,3.2,1],2.8,4.4);cue('chime');say(data.wish)},1150)}
    else if(round===2){act(t,'slap','happy');cue('whoosh');step(3);say('The first slice is yours. No arguments.');later(()=>{cue('pop');act(t,'laugh','love')},900);later(()=>act(y,'hearts','love'),1300)}
    else if(cakeTest){act(t,'idle','happy');act(y,'idle','happy');step(0);say('')}
    else{step(4);say('Everybody squeeze in!');act(t,'hold','happy');act(y,'hold','happy')}
  }
  const capture=(caption:string)=>{
    if(count)return
    ;[3,2,1].forEach((n,i)=>later(()=>{tick(n);cue('tick')},i*620))
    later(()=>{tick(0);blink(true);cue('shutter');let shot='';try{shot=shoot.current()}catch{/* the poster below still works */}snap(shot||data.photos[0]||'/assets/gift-scenes/birthday.webp');say(caption);finish(now.current.active)},1880)
    later(()=>blink(false),2150)
  }
  const strikePose=(i:number)=>{strike(i);const [,a,b,m]=poses[i];act(them.current,a,m);act(you.current,b,m);cue('pop')}
  // Road trip
  const pulled=useCallback(()=>drive(v=>({...v,there:true})),[])
  useEffect(()=>{if(active!==21||!on||won)return;say(trip.there?['Seat belts on. Ready?','A tunnel of hearts',trip.tossed?'“'+data.well+'”':'A wishing well! Got a coin?',trip.opened?'':'You made it!'][trip.stop]:pass>=0?(data.trip.length&&data.captions[pass])||'Another one for the album':'On the road together')},[active,on,won,trip,pass,data])
  const road=()=>{
    if(!trip.there)return
    if(trip.stop===2&&!trip.tossed){drive({...trip,tossed:true});cue('whoosh');later(()=>{cue('bubble');cue('sparkle')},950);return}
    if(trip.stop===3){if(trip.opened)return;drive({...trip,opened:true});cue('burst');confetti.current?.fire([them.current.x,2.4,them.current.z],2.6,4);later(()=>{bus.win(reveals[data.reveal]+', just for you. Best co-driver ever.')},2600);return}
    cue('motor');drive({...trip,stop:trip.stop+1,there:false})
  }
  const roadLabel=['Start the journey','Drive through',trip.tossed?'Drive on':'Toss a coin','Open your gift'][trip.stop]
  const orbit={
    onPointerDown:(e:React.PointerEvent)=>{e.currentTarget.setPointerCapture(e.pointerId);pinch.current.set(e.pointerId,[e.clientX,e.clientY]);aimAt(e)},
    onPointerMove:(e:React.PointerEvent)=>{
      const old=pinch.current.get(e.pointerId);if(!old)return
      const c=control.current,all=[...pinch.current.values()]
      if(all.length===2){const o=all.find(p=>p!==old)!,a=Math.hypot(old[0]-o[0],old[1]-o[1]),b=Math.hypot(e.clientX-o[0],e.clientY-o[1]);c.zoom=Math.max(4.6,Math.min(16,c.zoom*(a||1)/(b||1)))}
      else if(active<0||[5,10,15,21].includes(active)){c.angle-=(e.clientX-old[0])*.0075;c.tilt=Math.max(.08,Math.min(.95,c.tilt+(e.clientY-old[1])*.004))}
      pinch.current.set(e.pointerId,[e.clientX,e.clientY]);aimAt(e)
    },
    onPointerUp:(e:React.PointerEvent)=>pinch.current.delete(e.pointerId),onPointerCancel:(e:React.PointerEvent)=>pinch.current.delete(e.pointerId),
    onWheel:(e:React.WheelEvent)=>{const c=control.current;c.zoom=Math.max(4.6,Math.min(16,c.zoom+e.deltaY*.007))}
  }
  function aimAt(e:React.PointerEvent){if(active<0)return;const r=e.currentTarget.getBoundingClientRect();point.current={x:(e.clientX-r.left)/r.width*2-1,y:1-(e.clientY-r.top)/r.height*2,used:true}}
  const hands={onPointerDown:(e:React.PointerEvent<HTMLElement>)=>{e.currentTarget.setPointerCapture(e.pointerId);hold.current=true},onPointerUp:()=>{hold.current=false},onPointerCancel:()=>{hold.current=false},onLostPointerCapture:()=>{hold.current=false},onKeyDown:(e:React.KeyboardEvent)=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();hold.current=true}},onKeyUp:()=>{hold.current=false},onContextMenu:(e:React.MouseEvent)=>e.preventDefault()}
  const cover=phase==='cover',free=phase==='island'&&(active<0||!!won&&active!==22)&&!cakeTest&&!photo&&!letter
  const chip=active>=0?won||line||titles[active]:target>=0?'Walking to '+noun(target)+'…':close>=0?titles[close]:done.length?'Where to next?':'Welcome to your island, '+data.to+'!'
  const nextButton=next<0?null:next
  const actions=(()=>{
    if(active===12&&won&&!photo)return <button className="spring" onClick={()=>{read(true);cue('paper')}}>Read the letter</button>
    if(active<0||won||photo||!on)return null
    if(active===5)return round===4?<button className="spring" disabled={!!count} onClick={()=>capture('Say cake!')}>Take the group photo</button>:<button className="spring" onClick={slice}>{['Make a wish','Blow out the candles','Cut the cake',cakeTest?'Light them again':'Gather everyone'][round]}</button>
    if(active===14)return <><div className="is-poses" role="group" aria-label="Pose">{poses.map(([s],i)=><button key={s} aria-pressed={pose===i} disabled={!!count} onClick={()=>strikePose(i)}>{s}</button>)}</div><button className="spring" disabled={!!count} onClick={()=>capture('Say cheese!')}>Say cheese!</button></>
    if(active===21)return trip.there&&!trip.opened?<button className="spring" onClick={road}>{roadLabel}</button>:null
    if(own.includes(active)||!label)return null
    return <>{active===4&&<div className="is-steer">{[[-1,'Left',<ChevronLeft key="l"/>],[1,'Right',<ChevronRight key="r"/>]].map(([d,s,icon])=><button key={s as string} aria-label={'Move the claw '+(s as string).toLowerCase()} onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);steer.current=d as number;point.current.used=false}} onPointerUp={()=>{steer.current=0}} onLostPointerCapture={()=>{steer.current=0}} onContextMenu={e=>e.preventDefault()}>{icon as React.ReactNode}</button>)}</div>}
      <button className="spring" onClick={()=>press.current()}>{label}</button></>
  })()
  return <section className={'sp-gift sg-stage island '+(cakeTest?'testing':'')} data-haptics="custom" data-active={active} data-on={on||undefined} data-won={!!won||undefined}>
    {!cover&&speaker}
    {!flat&&stage>0&&<div className={'is-map'+(active===22&&won?' globe':'')} {...orbit}><Canvas frameloop={stage<2?'never':'always'} shadows="soft" dpr={caps.dpr} gl={{antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:false}} camera={{position:[0,4,28],fov:40,near:.3,far:300}} aria-hidden="true">
      <color attach="background" args={['#f3b7c6']}/>
      <World data={data} bus={bus} control={control} pull={pull} shoot={shoot} phase={phase==='cover'?'box':phase} met={met} landed={()=>enter('island')} active={active} on={on} done={done} target={target} arrive={arrive} near={near} opened={()=>{name('');enter(still?'island':'fly')}} round={round} trip={trip} tripStop={pulled} tripPass={passing} wheel={wheel} test={cakeTest} won={!!won} ready={ready} rich={caps.tier==='high'} still={still}/>
    </Canvas></div>}
    {!flat&&!cover&&stage<2&&<p className="is-wait" role="status"><i>♥</i>Unfolding your island…</p>}
    {flat&&<div className="is-flat" aria-hidden="true"/>}
    {cover&&<Cover data={data} open={()=>{cue('paper');enter(flat?'island':'box')}} sound={<button className="is-sound" onClick={sing}>{sound?'Sound is on ♪':'Turn your sound on ♪'}</button>}/>}
    {phase==='box'&&label!=='open'&&<div className="is-top"><div className="is-pull"><h2>Your surprise is waiting inside!</h2><button className="spring" {...hands} onClick={()=>{if(pull.current<1)pull.current=Math.min(1,pull.current+.12)}}>Pull the ribbon together</button><small>Press and hold</small></div></div>}
    {(phase==='box'||phase==='fly')&&<button className="is-skip" onClick={()=>{hush();pull.current=0;name('');jump.current=true;enter('island')}}>Skip</button>}
    {phase==='island'&&!photo&&chip&&!letter&&!(active===22&&won)&&<p className="is-chip" role="status" key={chip}>{chip}</p>}
    {free&&<>
      <div className={'is-list '+(menu?'open':'')}><button className="is-toggle" aria-expanded={menu} onClick={()=>{toggle(!menu);cue('tick')}}><span>Things to do <b>{done.filter(i=>i!==21||data.road).length}/{total}</b></span><ChevronDown/></button>
        {menu&&<ul>{activities.map((s,i)=>i===21&&!data.road?null:<li key={s} data-done={done.includes(i)||undefined}>{[0,6,12].includes(i)&&<h3>{i===0?'For the party':i===6?'The carnival':'Around the island'}</h3>}<button onClick={()=>visit(i)}><i>{done.includes(i)&&<Check/>}</i><span>{s}{i===1&&met>0&&met<3?' '+met+'/3':''}</span>{[2,3,4].includes(i)&&<CakeIcon aria-label="needed for the cake"/>}</button></li>)}</ul>}
        <button className="spring" onClick={()=>target>=0?walk(-1):nextButton===null?visit(22):visit(nextButton)}>{target>=0?'Stop walking':nextButton===null?'See the stars again':'Next: '+noun(nextButton)+' →'}</button>
        {!done.includes(5)&&target<0&&active!==5&&nextButton!==5&&<button className="is-cake" onClick={()=>visit(5)}>{[2,3,4].every(i=>done.includes(i))?'Go to the cake':'Skip to the cake'}</button>}
        {next<0&&<button className="is-cake" onClick={replay}>Start again</button>}</div>
      {!flat&&<Stick move={move}/>}
      {active>=0&&active!==12&&active!==13&&<button className="spring is-do" onClick={()=>{const i=active;arrive(i);again(run+1)}}>Again</button>}
      {active<0&&close>=0&&target<0&&<button className="spring is-do" onClick={()=>{cue('key');arrive(close)}}>{verbs[close]}</button>}
      {!flat&&<small className="is-hint"><span>Joystick or W A S D to walk, drag to look around, pinch or scroll to zoom</span><span>Joystick to walk, drag to look, pinch to zoom</span></small>}
    </>}
    {active>=0&&!cakeTest&&!letter&&!photo&&!won&&<button className="is-leave" onClick={()=>{cue('tick');leave()}}><ChevronLeft/>Island</button>}
    {active===21&&on&&!won&&<><div className="is-drive"><button aria-pressed={wheel.wheel} onClick={()=>{cue('tick');grip({wheel:!wheel.wheel,paused:false})}}>{wheel.wheel?'Drive for me':'Take the wheel'}</button>{!wheel.wheel&&<button aria-label={wheel.paused?'Keep driving':'Pause the car'} onClick={()=>grip({...wheel,paused:!wheel.paused})}>{wheel.paused?<Play/>:<Pause/>}</button>}</div>{wheel.wheel&&!trip.there&&<Stick move={move}/>}</>}
    {fade&&<div className="is-fade" key={fade}>{fade}</div>}
    {actions&&!letter&&<div className="is-actions">{actions}</div>}
    {count>0&&<b className="is-count" key={count}>{count}</b>}{flash&&<div className="is-flash"/>}
    {active===13&&on&&!won&&<div className="sg-overlay"><div className="sg-card is-memory"><h2>A memory in pieces</h2><Puzzle key={run} data={data} cue={cue} solved={()=>bus.win(data.puzzle)}/><button className="is-later" onClick={leave}>Maybe later</button></div></div>}
    {photo&&<div className="sg-overlay"><div className="sg-card is-print"><h2>{active===5?'Say cake!':'Say cheese!'}</h2><figure className="sg-snap"><img src={photo} alt={data.to+' and '+data.from+' on the island'}/><figcaption>Happy birthday, {data.to}!</figcaption></figure><Keepsake data={data} photo={photo} preview={preview}/><button className="spring" onClick={()=>{leave();if(next>=0&&!preview)visit(next)}}>{next<0||preview?'Back to the party':'Next: '+noun(next)+' →'}</button><button onClick={()=>{snap('');say('');if(active===5)step(4)}}>Take another</button></div></div>}
    {letter&&<Letter to={data.to} from={data.from} text={data.letter} sign="Happy birthday," cue={cue} instant={still} close={()=>{read(false);cue('chime');if(!won)bus.win(data.wish);confetti.current?.fire(spot(12,0,2.4),2.6,4)}}/>}
    {active===22&&won&&<div className="is-globe"><svg viewBox="0 0 300 120" aria-hidden="true"><path d="M52 12Q150 46 248 12L268 92Q150 128 32 92Z" fill="#b8652f" stroke="#7d3c1c" strokeWidth="5" strokeLinejoin="round"/><path d="M46 38Q150 72 254 38" stroke="#dc9355" strokeWidth="7" fill="none" strokeLinecap="round"/><rect x="88" y="58" width="124" height="36" rx="10" fill="#ffe2a0" stroke="#7d3c1c" strokeWidth="4"/><text x="150" y="83" textAnchor="middle" fontSize="22" textLength={data.to.length>11?108:undefined} lengthAdjust="spacingAndGlyphs">{data.to}</text></svg>
      <h2>{won}</h2><p>Happy birthday, {data.to} · love, {data.from}</p><Keepsake data={data} photo={globe} preview={preview}/><div><button className="spring" onClick={leave}>Back to the island</button><button onClick={replay}>Replay</button>{!preview&&<a href="/special/create/island">Make one for someone ♡</a>}</div></div>}
    {flat&&active>=0&&!won&&!letter&&![13].includes(active)&&<div className="sg-overlay"><div className="sg-card"><h2>{titles[active]}</h2><p>{active===5?data.wish:active===4?'“'+data.plush+'”':active===17?data.banner+' '+data.to:active===21?[data.arch,...data.captions.filter(Boolean),data.well].join(' · '):'A little moment for '+data.to+' and '+data.from+'.'}</p><button className="spring" onClick={()=>active===12?read(true):active===1?meetRef.current('A guest found! Off to wait by the cake.'):bus.win(active===5?'Happy birthday, '+data.to+'!':active===22?'You’re my whole world.':'One more happy memory.')}>{active===12?'Read your letter':active===1?'Open the box':'Lovely ♡'}</button></div></div>}
    <small className="sg-brand">smoochpage.store</small>
  </section>
}
