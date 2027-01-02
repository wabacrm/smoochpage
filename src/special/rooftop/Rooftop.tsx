import {useCallback,useEffect,useRef,useState} from 'react'
import gsap from 'gsap'
import {act,newActor,type Actor} from '../Couple'
import {Cat} from '../khat/Art'
import {Keepsake} from '../stage'
import {useStageAudio} from '../useStageAudio'
import type {Gift} from '../gifts'
import {useCreativeCapabilities} from '../../creative/deviceTier'
import {anger} from './phases'
import Scene,{seat,type Carry,type Food,type Shared} from './Scene'
import {Bulbs,Door,Envelope,FoodIcon,Garland,Joystick,Memory,Neon,Thief} from './Props'
import {Letter} from '../Letter'
import '../all.css'

const chase=['Suno toh!','Sorry na baba!','Ek baar baat toh karo…','Please?','Gussa mat karo na…','Maan jao na…']
const squats=['Sorry!','Galti ho gayi!','Kaan pakad liye!','Maaf kar do na?','Last one, promise!']
const dance=['Thumka!','Shoulder shimmy!','Twirl!','The filmy pose!']
const moves=['thumka','shimmy','twirl','filmy'] as const
const thanks=['Sach mein?!','Thank you, thank you!','Promise, never again!','I’m listening, pakka.','Love you 3000 ♡']
const refuse=['No','Pakka?','Soch lo…','Dil toot gaya','Ek aur baar?']
const foods:[Food,string][]=[['golgappe','Golgappe'],['momos','Momos'],['pasta','Pasta'],['icecream','Ice cream']]
const spots=[[0,0],[79,20],[21,30],[79,84],[21,88]]

const starts=[-1,0,1,4,5,7,9,10,11,13]

export default function Rooftop({data,preview=false,scene=0}:{data:Gift,preview?:boolean,scene?:number}){
  const {speaker,cue,on,toggle,start}=useStageAudio('terrace')
  const caps=useCreativeCapabilities()
  const calm=caps.reducedMotion
  const [step,go]=useState(starts[scene]),[n,count]=useState(0),[busy,lock]=useState(false)
  const [door,open]=useState(false),[ready,mounted]=useState(false),[free,release]=useState(false),[sittable,tire]=useState(false)
  const [caption,tell]=useState(''),[bubble,speak]=useState(''),[quote,cite]=useState<{who:string,text:string}|null>(null)
  const [lit,light]=useState(0),[hearts,float]=useState<number[]>([]),[burst,boom]=useState(0)
  const [carry,bring]=useState<Carry>(''),[held,hold]=useState<Carry>(''),[plates,leave]=useState<Carry[]>([])
  const [promise,read]=useState(-1),[flying,fly]=useState(false),[photo,zoom]=useState(-1),[seen,look]=useState(0),[slid,slide]=useState(0),[snap,tug]=useState(false)
  const [no,deny]=useState(0),[stolen,steal]=useState(false),[flood,rise]=useState(0),[snapshot,shot]=useState('')
  const [hugging,embrace]=useState(false),[near,approach]=useState(false),[toast,note]=useState('')
  const root=useRef<HTMLElement>(null),token=useRef(0),grabbing=useRef<{x:number,w:number}|null>(null)
  const them=useRef<Actor>(newActor({x:-4,mood:'angry',pose:'storm'})),you=useRef<Actor>(newActor({x:-5,mood:'sad',pose:'run'}))
  const cam=useRef({x:0,y:0,zoom:1,shake:0}),flight=useRef({on:false,x:0,y:0,z:0,yaw:0,pitch:0,roll:0}),joy=useRef({x:0,z:0,free:false,edge:2,far:0})
  const tags=useRef<{stage:HTMLElement|null,art:HTMLElement|null,bubble:HTMLElement|null,grab:HTMLElement|null,plane:HTMLElement|null}>({stage:null,art:null,bubble:null,grab:null,plane:null})
  const shoot=useRef<()=>HTMLCanvasElement|null>(()=>null)
  const [shared]=useState<Shared>(()=>({them,you,cam,tags,flight,joy,shoot}))
  const {to,from}=data
  const gussa=anger(step,n)
  const pictures:(string|null)[]=data.photos.length?data.photos:[null,null,null,null]

  // Every scripted beat owns a token. Starting another beat, or leaving, silently ends the old one.
  type Kit={wait:(ms:number)=>Promise<void>,walk:(a:Actor,x:number,z:number,pose?:'walk'|'run'|'storm',pace?:number)=>Promise<void>,move:(target:object,vars:gsap.TweenVars)=>Promise<void>}
  const play=useCallback((beat:(kit:Kit)=>Promise<void>)=>{
    const id=++token.current
    const alive=(fn:()=>void)=>()=>{if(id===token.current)fn()}
    lock(true)
    const kit:Kit={
      wait:ms=>new Promise(done=>{window.setTimeout(alive(done),calm?ms*.7:ms)}),
      move:(target,vars)=>new Promise(done=>{gsap.to(target,{...vars,overwrite:'auto',onComplete:alive(done)})}),
      walk:(a,x,z,pose='walk',pace=pose==='run'?3.3:1.5)=>new Promise(done=>{
        const dx=x-a.x,dz=z-a.z,far=Math.hypot(dx,dz)
        if(far<.03){done();return}
        act(a,pose);a.yaw=Math.atan2(dx,dz)
        gsap.to(a,{x,z,duration:far/pace,ease:far>1?'sine.inOut':'none',overwrite:'auto',onComplete:alive(done)})
      })
    }
    void beat(kit).then(alive(()=>lock(false)))
  },[calm])
  const push=(zoom:number,x=0,y=0,duration=1.1)=>gsap.to(cam.current,{zoom:calm?1:zoom,x,y,duration,ease:'power2.inOut',overwrite:'auto'})
  const face=(a:Actor,other:Actor,much=1)=>{a.yaw=Math.sign(other.x-a.x)*much}
  const sit=(a:Actor)=>{Object.assign(a,seat);a.yaw=-.22;act(a,'sitcross')}

  // Put everyone exactly where a step begins. The creator preview and replays can start anywhere.
  const stage=useCallback((at:number)=>{
    const t=them.current,y=you.current
    gsap.killTweensOf([t,y,cam.current,flight.current])
    Object.assign(cam.current,{x:0,y:0,zoom:1,shake:0});flight.current.on=false;joy.current.free=false
    Object.assign(t,newActor({mood:anger(at,0)>65?'angry':anger(at,0)>30?'neutral':'happy'}));Object.assign(y,newActor({mood:'sad'}))
    release(false);tire(false);approach(at===8);speak('');cite(null);float([]);boom(0);bring('');hold('');read(-1);fly(false);zoom(-1);look(0);slide(0);embrace(false);steal(false);deny(0);rise(0);shot('')
    light(at>1?5:0);leave(at>6?['momos','chai']:[])
    if(at<1){Object.assign(t,{x:-4,z:.1,pose:'storm'});Object.assign(y,{x:-5.2,z:.1,pose:'run'});return}
    if(at===7||at===8){Object.assign(t,{x:.56,z:.42,yaw:-1.1,pose:'idle'});Object.assign(y,{x:-.5,z:.42,yaw:.15,pose:'idle'});return}
    if(at===10){Object.assign(t,{x:.32,z:.35,yaw:-.5,pose:'point',mood:'happy'});Object.assign(y,{x:-.62,z:.3,yaw:.55,pose:'idle',mood:'happy'});return}
    if(at>=13){Object.assign(t,{x:.3,z:.4,yaw:-1.25,pose:'hug',mood:'love'});Object.assign(y,{x:-.3,z:.4,yaw:1.25,pose:'hug',mood:'closed'});embrace(true);return}
    sit(t);if(at>8)t.pose='sit'
    Object.assign(y,{x:-.36,z:.3,yaw:at===11?.75:.42,pose:'plead'})
  },[])

  function advance(next=step+1){go(next);count(0);cite(null)}
  const chaseScene=useCallback(()=>play(async({wait,walk})=>{
    const t=them.current,y=you.current
    tell(`${to} is upset with ${from}…`)
    const edge=Math.min(joy.current.edge,1.6)
    Object.assign(t,{x:-edge-1.2,z:.1});Object.assign(y,{x:-edge-2.2,z:.15})
    act(t,'storm','angry')
    const lead=walk(t,.35,.15,'storm',1.25)
    await wait(700);speak(chase[0]);act(y,'run','sad')
    await Promise.all([lead,walk(y,-.62,.18,'run',1.55)])
    act(t,'cross','angry');act(y,'plead','sad');face(y,t);t.yaw=.8
    await wait(500);tell(`You’re angry with ${from}. Walk away!`)
    joy.current.free=true;joy.current.far=0;release(true)
  }),[play,to,from])
  useEffect(()=>{const s=starts[scene];go(s);count(0);open(false);stage(s);tell('');lock(false)},[scene,stage])
  // Scenes that begin on their own once their step arrives.
  useEffect(()=>{
    if(!ready)return
    if(step===0)chaseScene()
    if(step===1)tell(`Hmph. ${to} sat down. Still angry. Let ${from} try…`)
    if(step===2)tell(`${from} has more than pretty lights.`)
    if(step===3)tell(`${from} has something to say.`)
    if(step===4)tell(`Drastic times. ${from} will dance.`)
    if(step===5)tell(`What’s your favourite? ${from} will get it, right now.`)
    if(step===6)tell('Garam chai in a kulhad, and gulab jamun.')
    if(step===7)tell(`Muh meetha ho gaya. Now pull ${from}’s cheeks!`)
    if(step===8)tell('Forgiving comes later. Ek badla baaki hai!')
    if(step===9)tell(`${from} folded a few promises for you. Catch them!`)
    if(step===10)tell('Remember these?')
    if(step===11){tell('');push(1.12,.1)}
    if(step===12)tell('Tap to forgive, all the way to 100%.')
    if(step===13)play(async({wait})=>{
      tell('');push(1.16,0,.02,1.6);await wait(calm?300:1900)
      if(!snapshot)take();await wait(900)
    })
    if(step===16){tell('');push(1.1,0,0)}
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[step,ready,chaseScene])
  useEffect(()=>{
    if(!free)return
    let i=1
    const talk=window.setInterval(()=>speak(chase[i++%chase.length]),2300)
    const rest=window.setTimeout(()=>{tire(true);tell('Still angry… but tired. Sit down when you like.')},3600)
    const keys=new Set<string>()
    const steer=(e:KeyboardEvent)=>{
      const k=e.key.toLowerCase()
      if(!['arrowleft','arrowright','arrowup','arrowdown','w','a','s','d'].includes(k)||(e.target as HTMLElement).matches?.('input,textarea,select'))return
      e.preventDefault()
      if(e.type==='keydown')keys.add(k);else keys.delete(k)
      const held=(a:string,b:string)=>Number(keys.has(a)||keys.has(b))
      joy.current.x=held('arrowright','d')-held('arrowleft','a');joy.current.z=held('arrowdown','s')-held('arrowup','w')
    }
    const drop=()=>{keys.clear();joy.current.x=joy.current.z=0}
    window.addEventListener('keydown',steer);window.addEventListener('keyup',steer);window.addEventListener('blur',drop)
    const pace=window.setInterval(()=>{if(Math.hypot(joy.current.x,joy.current.z)>.12)cue('step')},370)
    return ()=>{clearInterval(talk);clearInterval(pace);clearTimeout(rest);window.removeEventListener('keydown',steer);window.removeEventListener('keyup',steer);window.removeEventListener('blur',drop)}
  },[free,cue])
  useEffect(()=>{const c=cam.current,t=them.current,y=you.current,f=flight.current;return ()=>{token.current++;gsap.killTweensOf([c,t,y,f])}},[])
  const steerBy=useCallback((x:number,z:number)=>{joy.current.x=x;joy.current.z=z},[])

  function knock(){
    if(!preview)start()
    open(true);cue('knock')
    window.setTimeout(()=>cue('creak'),620)
    window.setTimeout(()=>advance(0),calm?700:1750)
  }
  const huff=()=>play(async({wait,walk,move})=>{
    joy.current.free=false;release(false);tire(false);speak('')
    const t=them.current,y=you.current
    const follow=wait(250).then(()=>walk(y,-.36,.3,'walk',1.8)).then(()=>{act(y,'plead','sad');y.yaw=.42})
    await walk(t,seat.x,.55,'storm',2)
    t.yaw=-.22;act(t,'cross','angry');await wait(260)
    cue('whoosh');await move(t,{x:seat.x,z:seat.z,y:.42,duration:.2,ease:'power2.out'})
    act(t,'sitcross','angry');await move(t,{y:seat.y,duration:.17,ease:'power2.in'})
    t.kick=-3;cue('stamp');await follow;advance(1)
  })
  const lights=()=>play(async({wait})=>{
    const t=them.current,y=you.current
    act(y,'point','happy');y.yaw=.1;tell(`${from} lit up the sky for you…`);push(1,0,.12)
    for(let i=1;i<=5;i++){light(i);cue('sparkle');await wait(430);if(i===3){t.mood='shock';t.nod=-.3}}
    cue('chime');await wait(1000)
    t.mood='angry';t.nod=0;t.yaw=.25;push(1);cite({who:to,text:'Hmph. Pretty lights won’t fix this.'});act(y,'plead','sad');y.yaw=.42
    await wait(1300);t.yaw=-.22;advance()
  })
  const squat=()=>play(async({wait})=>{
    const y=you.current
    act(y,'ears','sad');y.yaw=.3;cite({who:from,text:squats[n]});tell(`Kaan pakad ke uthak-baithak · ${n+1} of 5`)
    cue('boing');await wait(520);y.kick=2;cue('step');await wait(500)
    if(n<4){count(n+1);return}
    count(5);them.current.look=-.2;await wait(850);them.current.look=0;act(y,'plead','sad');y.yaw=.42;advance()
  })
  const send=()=>play(async({wait})=>{
    act(you.current,'hearts','love');cite(null)
    for(const i of [0,1,2,3]){float(old=>[...old,i]);cue('bubble');await wait(260)}
    tell('Tap the hearts to pop them')
  })
  const pop=(i:number)=>{
    if(busy)return
    float(old=>old.filter(v=>v!==i));cue('burst')
    cite({who:from,text:i<3?data.lines[i]:'Sorry, sorry, sorry!'})
    const t=them.current;t.kick=1.2
    if(n<3){count(n+1);return}
    play(async({wait})=>{count(4);t.look=-.25;await wait(1500);t.look=0;act(you.current,'idle','happy');advance()})
  }
  const boogie=()=>play(async({wait})=>{
    const t=them.current,y=you.current
    act(y,moves[n],n===3?'love':n===2?'closed':'laugh');y.yaw=n===2?0:.12;cue(n===2?'whoosh':'bubble');tell(dance[n]+(n<3?' Ek aur?':''));push(1.08,-.1)
    const beat=window.setInterval(()=>cue('step'),370)
    await wait(600)
    if(n){t.mood='laugh';act(t,'laugh');Object.assign(t,{pose:'sit'});cue('giggle')}
    await wait(n===2?900:1250);clearInterval(beat)
    if(n<3){count(n+1);return}
    count(4);tell(`${to} is trying very hard not to laugh…`);await wait(1300)
    t.mood='neutral';act(t,'sitcross');act(y,'idle','happy');y.yaw=.42;push(1);advance()
  })
  const deliver=(what:Exclude<Carry,''>,name:string)=>play(async({wait,walk})=>{
    const t=them.current,y=you.current,chai=what==='chai'
    tell(chai?`Garam chai, just for ${to}…`:`${from} ran to get ${name}!`);cue('whoosh')
    const run=window.setInterval(()=>cue('step'),190)
    if(chai){await walk(y,.15,1.05,'run');await walk(y,joy.current.edge-.1,.75,'run');act(y,'offer','happy');y.yaw=2.3;cue('bubble');await wait(420);bring('chai');await wait(300);await walk(y,.1,1.1,'walk',2.1)}
    else{await walk(y,-joy.current.edge-1.4,.35,'run');clearInterval(run);t.look=-.3;await wait(900);t.look=0;bring(what);act(y,'offer','happy')}
    clearInterval(run)
    const near=walk(y,-.14,.38,'walk',chai?1.9:2.4);y.pose='offer';y.nod=0
    const bob=window.setInterval(()=>cue('step'),260);await near;clearInterval(bob)
    act(y,'offer','happy');y.yaw=.95;t.yaw=-.75;t.mood='shock';cue('ping');cite({who:from,text:chai?'Extra adrak. Just how you like it.':`${name}, garam garam!`.replace('Ice cream, garam garam!','Ice cream, before it melts!')});await wait(850)
    bring('');hold(what);act(t,'eat','happy');cue('bubble');act(y,'wish','happy');await wait(chai?2300:2100)
    hold('');leave(old=>[...old.filter(v=>v!==what).slice(-1),what]);cue('tick');t.yaw=-.22;act(t,'sit',chai?'happy':'neutral');act(y,'idle','happy');y.yaw=.42;count(1)
    cite({who:to,text:chai?'Okay. That was unfairly good.':'Hmm. Tasty. Still upset, though.'});await wait(1300);advance()
  })
  const stand=()=>play(async({wait,walk,move})=>{
    const t=them.current,y=you.current
    if(t.y>.05){act(t,'idle');await move(t,{z:.42,y:.2,duration:.18});await move(t,{y:0,duration:.15,ease:'power2.in'});t.kick=-3;cue('step')}
    await Promise.all([walk(t,.56,.42,'walk'),walk(y,-.5,.42,'walk')])
    t.yaw=-1.1;act(t,'pull','happy');act(y,'idle','shy');y.yaw=.12;push(1.3,-.1,.16);await wait(300);approach(true);tell(caps.webglSupported?`Drag ${from}’s cheeks sideways`:`Give ${from}’s cheeks a good pull`)
  })
  const stretched=()=>play(async({wait,move})=>{
    const y=you.current
    act(y,'pulled','dizzy');y.stretch=1;cue('boing');count(n+1)
    cite({who:from,text:['Arreyy, slowly!','Itna bhi mat kheencho!','Aaaah, okay, okay!'][n]})
    await wait(420);cue('giggle');them.current.mood='laugh'
    await move(y,{stretch:0,duration:.75,ease:'elastic.out(1.2,.28)'});act(y,'rub','shy');await wait(550)
    if(n<2){tell(['Ha! 1 of 3. Pull again!','2 of 3. Ek aur baar!'][n]);act(y,'idle','shy');them.current.mood='happy';return}
    tell('Gaal laal ho gaya!');await wait(900);advance()
  })
  const tugAuto=()=>play(async({move})=>{act(you.current,'pulled','dizzy');await move(you.current,{stretch:1,duration:.45,ease:'power2.in'});stretched()})
  const thapaak=()=>play(async({wait,walk})=>{
    const t=them.current,y=you.current
    push(1.24,0,.14,.4);await Promise.all([walk(t,.5,.42,'walk'),walk(y,-.5,.42,'walk')])
    t.yaw=-1.3;y.yaw=1.25;act(y,'idle','closed');act(t,'slap','angry');await wait(235)
    act(y,'slapped','dizzy');cue('slap');boom(n+1);count(n+1)
    if(!calm){cam.current.shake=.05;gsap.to(cam.current,{shake:0,duration:.4,overwrite:false})}
    await wait(650);act(t,'laugh','laugh');cue('giggle');await wait(350);boom(0);act(y,'rub','sad')
    cite({who:n===2?to:from,text:['Haan, that one was fair.','Ouch! Ek aur?','Okay, okay. I’m laughing now!'][n]});await wait(650)
    if(n<2){act(t,'idle','happy');return}
    await wait(1100);push(1);await walk(t,seat.x,.5,'walk');t.yaw=-.22;await wait(150)
    Object.assign(t,seat);act(t,'sit','happy');t.kick=-3;void walk(y,-.62,.3).then(()=>{act(y,'idle','happy');y.yaw=.6});await wait(500);advance()
  })
  const throwPlane=()=>play(async({wait})=>{
    const t=them.current,y=you.current,f=flight.current
    cite(null);act(y,'throw','happy');y.yaw=.9;await wait(400);cue('whoosh')
    const e=Math.min(joy.current.edge,1.8),path=[[-.35,1.15,.55],[e*.7,2.25,.2],[e,2.6,-.9],[0,2.75,-1.2],[-e,2.2,-.2],[-.5,1.9,.95],[.62,1.28,.62]]
    Object.assign(f,{on:true});fly(true);act(t,'catch','shock');caught.current=false
    await new Promise<void>(done=>{
      const p={t:0},n3=path.length-1
      const at=(u:number,k:number)=>{const i=Math.min(n3-1,Math.floor(u*n3)),q=u*n3-i,g=(j:number)=>path[Math.max(0,Math.min(n3,j))][k];const a=g(i-1),b=g(i),c=g(i+1),d=g(i+2);return .5*(2*b+(c-a)*q+(2*a-5*b+4*c-d)*q*q+(3*b-a-3*c+d)*q*q*q)}
      const tw=gsap.to(p,{t:1,duration:calm?1.2:3.1,ease:'sine.inOut',onUpdate:()=>{
        const x=at(p.t,0),v=at(p.t,1),z=at(p.t,2),dx=x-f.x,dy=v-f.y,dz=z-f.z
        if(p.t>.01&&Math.hypot(dx,dz)>.0005){f.yaw=Math.atan2(dx,dz);f.pitch=-Math.atan2(dy,Math.hypot(dx,dz));f.roll=Math.sin(p.t*9)*.4}
        Object.assign(f,{x,y:v,z});t.look=Math.max(-.6,Math.min(.6,(x-t.x)*.3));t.nod=-.2
        if(caught.current){tw.kill();done()}
      },onComplete:done})
    })
    f.on=false;fly(false);t.look=t.nod=0;act(t,'sit','happy');cue('paper');act(y,'idle','happy');y.yaw=.6;read(n)
  })
  const caught=useRef(false)
  function noted(){
    read(-1);cue('pop')
    if(n<2){count(n+1);return}
    play(async({wait,walk,move})=>{
      const t=them.current,y=you.current
      count(3);tell(`${to} is smiling now… one more thing.`);await wait(900)
      act(t,'idle','happy');await move(t,{z:.45,y:.2,duration:.18});await move(t,{y:0,duration:.15});cue('step')
      await Promise.all([walk(t,.32,.35),walk(y,-.62,.3)]);act(t,'point','happy');t.yaw=-.5;act(y,'idle','happy');y.yaw=.55;advance()
    })
  }
  function remember(i:number){zoom(i);look(v=>Math.max(v,i+1));cue('paper')}
  function angrier(v:number){slide(v);const t=them.current;t.mood=v>60?'angry':v>25?'neutral':'happy';if(t.pose!=='cross')act(t,'cross')}
  function letGo(){
    if(slid<12||snap){slide(0);return}
    play(async({wait})=>{
      const t=them.current,y=you.current,box={v:slid}
      tug(true);act(y,'plead','sad');face(y,t,.9);tell(n?`It keeps going back to zero. ${from} has one question…`:'Itna gussa?! Look at those puppy eyes…');cue('bubble')
      await wait(500);cue('boing')
      await new Promise<void>(done=>{gsap.to(box,{v:0,duration:.8,ease:'bounce.out',onUpdate:()=>slide(box.v),onComplete:done})})
      act(t,'laugh','laugh');cue('giggle');tug(false);count(Math.min(2,n+1));await wait(700);act(t,'idle','happy')
    })
  }
  const ask=()=>play(async({wait,walk,move})=>{
    const t=them.current,y=you.current
    look(9);tell('');await walk(t,seat.x,.5);t.yaw=-.22;cue('whoosh');await move(t,{x:seat.x,z:seat.z,y:.35,duration:.18});act(t,'sit','happy');await move(t,{y:seat.y,duration:.14});t.kick=-2
    await walk(y,-.2,.38);act(y,'plead','sad');y.yaw=.9;await wait(200);advance()
  })
  function refuseHim(){
    const next=no+1,t=them.current,y=you.current
    deny(next);rise(next*20);act(y,'cry','cry');cue('bubble');t.mood=next>3?'shock':'neutral'
    tell([`${from} is about to cry…`,'Bas karo, the terrace will flood!','Save the chappals!','Glub glub…',''][next-1])
    if(next===5)play(async({wait})=>{steal(true);cue('giggle');await wait(calm?600:2300);tell('The cat ran off with “No”. Only one answer left…')})
  }
  const yes=()=>play(async({wait})=>{
    const t=them.current,y=you.current
    cue('chime');rise(0);steal(false);act(y,'cheer','shock');act(t,'sit','happy');tell('Haan?!');push(1);await wait(1300);act(y,'wish','happy');y.yaw=.7;advance()
  })
  const forgive=()=>play(async({wait,walk,move})=>{
    const t=them.current,y=you.current
    count(n+1);act(y,'cheer','laugh');y.yaw=.35;speak(thanks[n]);cue(n===4?'chime':'pop');t.mood=n>2?'love':'happy';t.kick=1
    await wait(n===4?900:560)
    if(n<4)return
    tell('');act(t,'idle','love');await move(t,{z:.45,y:.22,duration:.18});await move(t,{y:0,duration:.14});speak('');cue('step')
    await Promise.all([walk(t,.3,.4),walk(y,-.3,.4)]);t.yaw=-1.25;y.yaw=1.25;act(t,'hug','love');act(y,'hug','closed');t.kick=y.kick=-2.5;cue('sparkle');embrace(true);advance()
  })
  // The keepsake is the stage itself: painted terrace, lit SORRY, and the two of them.
  function take(){
    const el=root.current,art=tags.current.art as HTMLImageElement|null,gl=shoot.current()
    if(!el||!art?.naturalWidth||!gl)return
    try{
      const box=el.getBoundingClientRect(),place=art.getBoundingClientRect(),side=950
      const w=Math.min(box.width,box.height*.7),x=(box.width-w)/2,y=Math.max(0,box.height*(box.width<box.height?.72:.86)-w),k=side/w
      const out=document.createElement('canvas');out.width=out.height=side
      const c=out.getContext('2d')!
      const scale=Math.max(place.width/art.naturalWidth,place.height/art.naturalHeight),[px,py]=getComputedStyle(art).objectPosition.split(' ').map(v=>parseFloat(v)/100)
      const iw=art.naturalWidth*scale,ih=art.naturalHeight*scale
      c.drawImage(art,(place.left-box.left+(place.width-iw)*px-x)*k,(place.top-box.top+(place.height-ih)*py-y)*k,iw*k,ih*k)
      c.drawImage(gl,-x*k,-y*k,box.width*k,box.height*k)
      c.strokeStyle='#fff';c.lineWidth=13;c.lineCap='round';c.shadowColor='#ff5f95';c.shadowBlur=45
      c.translate(side/2-75,side*.035);c.scale(.75,.75)
      const line=new Path2D('M100 168C22 116 10 74 26 42C42 12 86 14 100 52C114 14 158 12 174 42C190 74 178 116 100 168');c.stroke(line);c.stroke(line)
      shot(out.toDataURL('image/jpeg',.9))
    }catch{/* the drawn fallback in the Polaroid still works */}
  }
  async function share(){
    try{if(navigator.share)await navigator.share({url:location.href,title:'Maan jao na?'});else{await navigator.clipboard.writeText(location.href);note('Link copied!')}}
    catch(e){if((e as Error).name!=='AbortError')note('Copy this page’s address to share it.')}
  }
  const forgiving=step>=12,value=step>12?100:step===12?n*20:step===10&&slid?Math.round(slid):gussa
  const badge=step<0||hugging?'':step===4&&n>0||step>=9&&!slid?'':value>50&&!forgiving?'vein':''
  const main=(label:string,run:()=>void)=><button className="spring" disabled={busy} onClick={run}>{label}</button>
  return <section className={'sp-gift sg-stage rooftop at-'+step} data-haptics="custom" ref={root}>
    <div className="roof-world">
      <img ref={el=>{tags.current.art=el}} className="roof-art" src="/assets/gift-scenes/terrace.webp" alt=""/>
      <div className="roof-tint"/><span className="roof-moon" aria-hidden="true"/>
      <Garland photos={step===10||step===11?pictures:null} onPick={i=>{if(step===10&&!busy)remember(i)}} seen={seen}/>
      <Bulbs lit={lit}/>
      {hugging&&<Neon/>}
      <div className="roof-actors">{caps.webglSupported?<Scene s={shared} data={data} badge={badge} youBadge={step===11&&no?'drop':''} front={carry} held={held} plate={plates} dpr={caps.dpr} paused={step<0&&!door} onReady={()=>mounted(true)}/>:<Flat ready={()=>mounted(true)} sad={no>0}/>}</div>
      <div className="sg-fireflies" aria-hidden="true">{Array.from({length:14},(_,i)=><i key={i} style={{left:i*37%99+'%',top:i*i*7%62+22+'%',animationDelay:-i*.53+'s'}}/>)}</div>
      <div className={'flood '+(flood?'up':'')} style={{height:flood*.42+'%'}} aria-hidden="true"><svg viewBox="0 0 400 20" preserveAspectRatio="none"><path d="M0 12Q25 0 50 12T100 12T150 12T200 12T250 12T300 12T350 12T400 12V20H0Z"/></svg>{['smile','cry','wow'].map((m,i)=><span key={m} style={{left:12+i*34+'%',animationDelay:-i*.6+'s'}}><Cat mood={m as 'smile'} coat={(['grey','cream','ginger'] as const)[i]} heart={false}/></span>)}</div>
      {burst>0&&<div className="thapaak" key={burst} aria-hidden="true"><svg viewBox="0 0 300 220"><path d="M150 4L174 52 232 14 226 74 294 72 246 112 296 156 226 152 230 210 172 168 142 218 120 166 58 206 72 148 4 152 54 110 8 68 74 72 66 16 124 54Z" fill="#ffd83d" stroke="#d92b2b" strokeWidth="7" strokeLinejoin="round"/><text x="150" y="128" textAnchor="middle">THAPAAK!</text></svg></div>}
    </div>
    <div className="pin" ref={el=>{tags.current.bubble=el}}>{bubble&&!hugging&&<span className="roof-bubble" key={bubble}>{bubble}</span>}</div>
    <div className="pin" ref={el=>{tags.current.grab=el}}>{step===7&&!busy&&near&&<div className="cheeks" aria-hidden="true"
      onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);grabbing.current={x:e.clientX,w:e.currentTarget.clientWidth};act(you.current,'pulled','dizzy')}}
      onPointerMove={e=>{const g=grabbing.current;if(!g)return;const v=Math.min(1,Math.abs(e.clientX-g.x)/(g.w*.55));you.current.stretch=v;if(v>=1){grabbing.current=null;stretched()}}}
      onPointerUp={()=>{if(!grabbing.current)return;grabbing.current=null;gsap.to(you.current,{stretch:0,duration:.6,ease:'elastic.out(1,.3)'});act(you.current,'idle','shy')}} onPointerCancel={()=>{grabbing.current=null;you.current.stretch=0}}><b>⟵</b><b>⟶</b></div>}</div>
    <div className="pin" ref={el=>{tags.current.plane=el}}>{flying&&<button className="grab-plane" aria-label="Catch the paper plane" onClick={()=>{caught.current=true}}/>}</div>
    {speaker}
    {step>=0&&<div className={'anger '+(forgiving?'good':value>60?'':value>30?'warm':'good')} role="status"><strong>{forgiving?'Forgiveness-meter':'Gussa-meter'}<b>{step>12?'100% maaf!':value+'%'}</b></strong><div><i style={{width:value+'%'}}/></div></div>}
    {hearts.map(i=><button key={i} className={'float-heart h'+i} aria-label="Pop the sorry heart" onClick={()=>pop(i)}><svg viewBox="0 0 80 72"><path d="M40 69C4 43-2 24 8 10C18-2 36 2 40 18C44 2 62-2 72 10C82 24 76 43 40 69" fill="#ff4b74" stroke="#fff" strokeWidth="3"/><path d="M15 21Q17 11 26 11" stroke="#ffc2cf" strokeWidth="5" strokeLinecap="round" fill="none"/><text x="40" y="38" textAnchor="middle">sorry</text></svg></button>)}
    {step>=0&&step<13&&<div className="sg-actions">
      <div className="said">{quote&&step<11&&<blockquote key={quote.text}><small>{quote.who} says</small>“{quote.text}”</blockquote>}
      {caption&&<p className="caption" role="status" key={caption}>{caption}</p>}</div>
      {step===0&&free&&<><Joystick move={steerBy}/>{sittable&&<button className="chip" onClick={huff}>Sit down (huff!)</button>}</>}
      {step===1&&main('Light up the sky',lights)}
      {step===2&&main(`Kaan pakdo! (${n} / 5)`,squat)}
      {step===3&&!hearts.length&&n===0&&main(`Hear ${from} out`,send)}
      {step===4&&main(`${dance[Math.min(3,n)]} (${n} / 4)`,boogie)}
      {step===5&&foods.map(([id,name])=><button className="chip" key={id} disabled={busy} onClick={()=>deliver(id,name)}><FoodIcon food={id}/>{name}</button>)}
      {step===6&&main('Chai aur gulab jamun',()=>deliver('chai','chai'))}
      {step===7&&(!near?main(`Pull ${from}’s cheeks`,stand):<button className="chip" disabled={busy} onClick={tugAuto}>Pull! ({n} / 3)</button>)}
      {step===8&&main(`THAPAAK! (${n} / 3)`,thapaak)}
      {step===9&&main(`${from} throws a plane (${n} / 3)`,throwPlane)}
      {step===10&&(seen<pictures.length?<button className="chip" disabled={busy} onClick={()=>remember(seen)}>Look at the photos ({seen} / {pictures.length})</button>:n<2?<label className="how-angry">How angry are you still?
        <input type="range" min="0" max="100" value={slid} disabled={busy} aria-valuetext={Math.round(slid)+'% angry'} style={{'--v':slid+'%'} as React.CSSProperties} onChange={e=>angrier(Number(e.target.value))} onPointerUp={letGo} onKeyUp={e=>{if(e.key==='Enter'||e.key===' '||e.key==='Tab')letGo()}} onBlur={()=>{if(!busy)letGo()}}/><span><small>0</small><small>{Math.round(slid)}%</small><small>100</small></span></label>:main(`${from} wants to ask you something`,ask))}
      {step===11&&<div className="question"><small>{from} asks</small><h2>Will you forgive me, {to}?</h2>
        <button className="spring" disabled={busy&&!stolen} style={{fontSize:19+no*3}} onClick={yes}>Yes ♡</button>
        {no<5&&<button className="no" key={no} style={no?{left:spots[no][0]+'%',top:spots[no][1]+'%'}:undefined} onClick={refuseHim}>{refuse[no]}</button>}
        {stolen&&<Thief/>}</div>}
      {step===12&&main(`♥ Forgive (${n*20}%)`,forgive)}
    </div>}
    {step===16&&<div className="sg-actions">{!preview&&<button className="spring" onClick={share}>Share</button>}<button className="chip" onClick={()=>go(14)}>Read the letter again</button><button className="chip" onClick={()=>go(15)}>Our photo</button><button className="chip" onClick={()=>{stage(-1);tell('');open(false);advance(-1)}}>Replay</button>{!preview&&<a href="/special/create/sorry">Make one for someone ♡</a>}<small role="status">{toast}</small></div>}
    {promise>=0&&<div className="sg-overlay"><div className="sg-card promise"><small>A promise</small><p>{data.promises[promise]}</p><em>– {from}</em><button className="chip" autoFocus onClick={noted}>Okay, noted</button></div></div>}
    {photo>=0&&<button className="sg-overlay zoomed" aria-label="Put the photo back" autoFocus onClick={()=>{zoom(-1);cue('pop')}}><Memory src={pictures[photo]} i={photo} big/></button>}
    {step===13&&!busy&&<Envelope to={to} cue={cue} done={()=>go(14)}/>}
    {step===14&&<Letter sign="Sorry again," to={to} from={from} text={data.letter} cue={cue} instant={calm} close={()=>{cue('shutter');go(15)}}/>}
    {step===15&&<div className="sg-overlay"><div className="sg-card moment"><h2>A photo of this moment</h2><figure className="sg-snap"><img src={snapshot||data.photos[0]||'/assets/gift-scenes/terrace.webp'} alt={`${to} and ${from}, hugging on the terrace`}/><figcaption>{to} forgave {from} ♡</figcaption><small>smoochpage.store</small></figure><Keepsake data={data} preview={preview} photo={snapshot}/><button onClick={()=>{cue('pop');go(16)}}>Close</button></div></div>}
    {step<0&&<Door to={to} from={from} opening={door} open={knock} sound={<button className="sound" onClick={toggle}>{on?'Sound is on ♪':'Turn your sound on ♪'}</button>}/>}
    <small className="sg-brand">smoochpage.store</small>
  </section>
}
function Flat({ready,sad}:{ready:()=>void,sad:boolean}){
  useEffect(ready)
  return <div className="roof-fallback"><Cat mood="smile" coat="cream" heart={false}/><Cat mood={sad?'cry':'love'}/></div>
}
