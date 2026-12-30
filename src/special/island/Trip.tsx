import {useEffect,useMemo,useRef,type RefObject} from 'react'
import {useFrame,useThree} from '@react-three/fiber'
import {CatmullRomCurve3,PlaneGeometry,Vector3,type Group,type MeshStandardMaterial} from 'three'
import {act} from '../Couple'
import type {Gift} from '../gifts'
import type {Bus} from './bus'
import {lawn,random} from './ground'
import {Bits,Many,paint,Prop,Sign,Spin,Title,type Burst,type Part,type V3} from './kit'
import {useBlades} from './Land'
import {catCar,PhotoPost,tyre} from './Moments'

export type Lens={at:Vector3,look:Vector3}
export type Drive={wheel:boolean,paused:boolean}
type Steering={dx:number,dz:number,angle:number,tilt:number,keys:Set<string>}
const ease=(t:number)=>t<0?0:t>1?1:t*t*(3-2*t),span=128
const road=new CatmullRomCurve3(Array.from({length:19},(_,i)=>{const a=-.35+i/18*5.35,r=35+6.5*Math.sin(a*2.6+.4)+2.5*Math.sin(a*5);return new Vector3(Math.sin(a)*r,0,Math.cos(a)*r)}),false,'centripetal')
road.arcLengthDivisions=600
const length=road.getLength(),trail=road.getSpacedPoints(220),end=.965
const rim=(a:number)=>56+1.6*Math.sin(a*3+1)+1.1*Math.sin(a*7)
const off=(x:number,z:number)=>{let d=99;for(const p of trail)d=Math.min(d,Math.hypot(p.x-x,p.z-z));return d}
const p=new Vector3(),d=new Vector3(),q=new Vector3(),ahead=new Vector3()
// A point beside the road: how far along, how far to the right, and the way the road runs there.
function beside(u:number,side:number,y=0){const o=road.getPointAt(u),t=road.getTangentAt(u);return {at:[o.x-t.z*side,y,o.z+t.x*side] as V3,yaw:Math.atan2(t.x,t.z)}}
function mask(){return paint(1024,1024,c=>{const k=1024/span,X=(v:number)=>(v+span/2)*k
  c.fillStyle='#000';c.fillRect(0,0,1024,1024);c.globalCompositeOperation='lighter'
  for(const g of [.6,.2,-.2,-.6]){c.fillStyle='rgba(0,255,0,.25)';c.beginPath();for(let i=0;i<=160;i++){const t=i/160*Math.PI*2,r=rim(t)-2+g;c.lineTo(X(Math.sin(t)*r),X(Math.cos(t)*r))}c.fill()}
  c.lineCap='round';c.lineJoin='round';for(const w of [5.6,5.1,4.6,4.1]){c.strokeStyle='#420000';c.lineWidth=w*k;c.beginPath();trail.forEach((o,i)=>c[i?'lineTo':'moveTo'](X(o.x),X(o.z)));c.stroke()}
})}
const round:Part[]=[['can',[0,.75,0],[.15,1.5,.15],'#8a4722'],['ball',[0,2.3,0],[1.05,1.15,1.05],'#4fae3f'],['ball',[.45,2.75,.2],[.55,.5,.55],'#63c14c']]
const pine:Part[]=[['can',[0,.4,0],[.14,.8,.14],'#8a4722'],['cone',[0,1.25,0],[1.15,1.3,1.15],'#2f9a4c',[0,0,0],7],['cone',[0,2.05,0],[.9,1.15,.9],'#38a955',[0,0,0],7],['cone',[0,2.8,0],[.62,1,.62],'#46b960',[0,0,0],7]]
const house:Part[]=[['box',[0,.85,0],[2.3,1.7,1.9],'#fff'],['cone',[0,2.25,0],[2.05,1.2,2.05],'#e0403a',[0,Math.PI/4,0],4],['box',[0,.55,.96],[.5,1.1,.06],'#7d3c1c'],['box',[-.72,1.02,.96],[.42,.42,.06],'#bfeaf5'],['box',[.72,1.02,.96],[.42,.42,.06],'#bfeaf5']]
const lamp:Part[]=[['can',[0,1.35,0],[.055,2.7,.055],'#3a3358'],['ball',[0,2.8,0],[.23,.23,.23],'#ffc23d']]
const hill:Part[]=[['ball',[0,-.6,0],[6.5,2.9,4.6],'#86d14d'],['ball',[4,-.6,1],[4,2,3.4],'#79c645']]
const hoop:Part[]=[...Array.from({length:15},(_,i)=>{const a=i/14*Math.PI;return ['box',[Math.cos(a)*3.15,Math.sin(a)*4.5,0],[.52,1.06,.5],i%2?'#f58ab0':'#e8356f',[0,0,Math.atan2(Math.cos(a)*4.5,-Math.sin(a)*3.15)-Math.PI/2]] as Part}),['heart',[0,5.55,-.1],[1.05,1.05,.75],'#ea2f3f']]
const cluster:Part[]=[['can',[0,1.3,0],[.012,2.6,.012],'#fff'],['ball',[0,2.95,0],[.33,.39,.33],'#ffb03a'],['ball',[.36,2.68,.1],[.3,.36,.3],'#2fb8a4'],['ball',[-.33,2.66,.06],[.3,.36,.3],'#ee3f76']]

// Stops: 0 the gate, 1 the tunnel of hearts, 2 the wishing well, 3 the pink circle with the gift. Photos go by in between.
export function Trip({data,photos,stop,bus,tossed,opened,onStop,onPass,lens,drive,control,rich}:{data:Gift,photos:string[],stop:number,bus:Bus,tossed:boolean,opened:boolean,onStop:()=>void,onPass:(i:number)=>void,lens:RefObject<Lens>,drive:Drive,control:RefObject<Steering>,rich:boolean}){
  const car=useRef<Group>(null),body=useRef<Group>(null),wheels=useRef<(Group|null)[]>([]),coin=useRef<Group>(null),lid=useRef<Group>(null),prize=useRef<Group>(null),fizz=useRef<Burst|null>(null),{size}=useThree(),narrow=size.width/size.height<.8
  const n=Math.max(1,photos.length),half=Math.ceil(n/2)
  // even spacing along the road for every photo, the tunnel and the well
  const plan=useMemo(()=>{const at=(i:number)=>.115+i/(n+1)*.76,list=Array.from({length:n},(_,i)=>at(i<half?i:i+1));return {photos:list,stops:[.03,at(half)-.03,at(n+1)-.012,end-.028],tunnel:at(half),well:at(n+1)}},[n,half])
  const s=useRef({u:.004,v:0,there:-1,coin:0,open:0,puff:0,sound:0,side:0,pass:-1,angle:0,tick:1})
  const turf=useMemo(()=>lawn(mask(),[-span/2,-span/2,span,span],true),[])
  const land=useMemo(()=>{const g=new PlaneGeometry(span,span,90,90);g.rotateX(-Math.PI/2);const a=g.attributes.position;for(let i=0;i<a.count;i++){const x=a.getX(i),z=a.getZ(i),k=rim(Math.atan2(x,z))-Math.hypot(x,z);a.setY(i,k<0?-3:-1.7*Math.pow(Math.max(0,1-k/3),3))}g.computeVertexNormals();return g},[])
  useEffect(()=>()=>{turf.dispose();land.dispose()},[turf,land])
  const spread=useMemo(()=>{const rnd=random(71),grass:V3[]=[],trees:V3[]=[],blooms:V3[]=[]
    for(let i=0;grass.length<(rich?9000:3400)&&i<40000;i++){const o=trail[Math.floor(rnd()*trail.length)],a=rnd()*7,r=2.9+rnd()*rnd()*13,x=o.x+Math.sin(a)*r,z=o.z+Math.cos(a)*r;if(Math.hypot(x,z)<53&&off(x,z)>2.75)grass.push([x,0,z])}
    const spots=[...plan.photos.map(u=>beside(u,-4.6).at),beside(plan.well,-5.5).at,beside(end,4.6).at]
    for(let i=0;trees.length<74&&i<900;i++){const a=rnd()*7,r=Math.sqrt(rnd())*52,x=Math.sin(a)*r,z=Math.cos(a)*r;if(off(x,z)>5.4&&spots.every(o=>Math.hypot(o[0]-x,o[2]-z)>6)&&trees.every(o=>Math.hypot(o[0]-x,o[2]-z)>3.4))trees.push([x,0,z])}
    for(let i=0;blooms.length<150&&i<900;i++){const o=trail[Math.floor(rnd()*trail.length)],a=rnd()*7,r=3+rnd()*7,x=o.x+Math.sin(a)*r,z=o.z+Math.cos(a)*r;if(off(x,z)>2.9)blooms.push([x,.06,z])}
    return {grass,trees,blooms}},[plan,rich])
  const blades=useBlades(spread.grass)
  const dashes=useMemo(()=>Array.from({length:Math.floor(length/4)},(_,i)=>{const b=beside((i+.5)/Math.floor(length/4),0,.03);return {p:b.at,r:[0,b.yaw,0] as V3}}),[])
  const lamps=useMemo(()=>Array.from({length:15},(_,i)=>beside(.05+i*.062,i%2?3.5:-3.5)).map(b=>({p:b.at})),[])
  useFrame(({clock},delta)=>{
    const dt=Math.min(delta,.05),m=s.current,t=clock.elapsedTime,c=control.current,goal=plan.stops[stop],far=(goal-m.u)*length
    const push=Math.max(-1,Math.min(1,-c.dz+Number(c.keys.has('w'))-Number(c.keys.has('s')))),lean=Math.max(-1,Math.min(1,c.dx+Number(c.keys.has('d'))-Number(c.keys.has('a'))))
    const top=drive.paused?0:drive.wheel?Math.max(0,push)*10.5:7.4,want=Math.min(top,Math.sqrt(Math.max(0,far)*2*3.4))
    m.v+=(want-m.v)*Math.min(1,dt*(want<m.v?9:1.9));m.u=Math.min(goal,m.u+m.v*dt/length)
    m.side+=((drive.wheel?Math.max(-1.25,Math.min(1.25,m.side+lean*dt*3*Math.min(1,m.v/3))):0)-m.side)*Math.min(1,dt*(drive.wheel?20:1.5))
    if(far<.07&&m.there!==stop){m.there=stop;m.v=0;onStop();act(bus.them.current,'sit')}
    let near=-1;plan.photos.forEach((u,i)=>{const g=(u-m.u)*length;if(g<15&&g>-1.5)near=i});if(near!==m.pass){m.pass=near;onPass(near)}
    m.sound-=dt;if(m.v>2&&m.sound<0){m.sound=.62;bus.cue('motor')}
    m.puff-=dt;if(m.v>1&&m.puff<0){m.puff=.5;fizz.current?.fire([-2.2,.4,.4],.4,.5)}
    road.getPointAt(m.u,p);road.getTangentAt(m.u,d);const yaw=Math.atan2(d.x,d.z);p.x-=d.z*m.side;p.z+=d.x*m.side
    const bump=Math.sin(t*11)*.018*Math.min(1,m.v/3),turn=yaw-Math.PI/2
    if(car.current){car.current.position.copy(p);car.current.rotation.y=turn}
    if(body.current){body.current.position.y=bump;body.current.rotation.z=Math.max(-.04,Math.min(.05,(want-m.v)*.012))}
    wheels.current.forEach(o=>{if(o)o.rotation.z-=m.v*dt/.38})
    const cs=Math.cos(turn),sn=Math.sin(turn),them=bus.them.current,you=bus.you.current,seat=(z:number)=>({x:p.x-.42*cs+z*sn,y:.64+bump,z:p.z+.42*sn+z*cs}),stopped=m.v<1
    Object.assign(them,seat(.36),{yaw:yaw+(stopped?-.5:-.12),mood:m.v>3?'laugh':'love'});Object.assign(you,seat(-.36),{yaw:yaw+(stopped?.5:.06),mood:'happy'})
    if(you.pose!==(stopped?'sit':'ride'))act(you,stopped?'sit':'ride');if(them.pose!=='sit')act(them,'sit')
    // chase camera, swinging towards the well and the gift when we get there
    m.angle+=((stop===3&&far<9?-.42:stop===2&&far<7?.5:m.there===1&&stop===1?.32:0)-m.angle)*Math.min(1,dt*1.3)
    const a=yaw+Math.PI+m.angle+c.angle,r=narrow?10.5:8.2,tilt=.32+(c.tilt-.5)*.6,l=lens.current
    l.at.set(p.x+Math.sin(a)*r*Math.cos(tilt),1.1+Math.max(.05,Math.sin(tilt))*r,p.z+Math.cos(a)*r*Math.cos(tilt));q.set(p.x+d.x*3.2,1.75,p.z+d.z*3.2);const view=stop===3&&far<9?beside(end,5.4,1.7).at:stop===2&&far<7?beside(plan.well,-5,2.1).at:stop===0?beside(plan.stops[0]+.034,0,3.6).at:null
    m.tick+=(Number(!!view)-m.tick)*Math.min(1,dt*1.3);if(view)ahead.set(...view);if(m.tick>.01){q.lerp(ahead,m.tick*(narrow&&stop===2?.95:.6));if(stop===3)l.at.y+=m.tick*.8}l.look.copy(q)
    if(coin.current){m.coin=tossed?m.coin+dt:0;const k=Math.min(1,m.coin/.95),w=beside(plan.well,-5).at;coin.current.visible=tossed&&k<1;coin.current.position.set(p.x+(w[0]-p.x)*k,1.9+Math.sin(k*Math.PI)*1.7-k*.9,p.z+(w[2]-p.z)*k);coin.current.rotation.x=m.coin*14}
    m.open=opened?m.open+dt:0;const o=ease(m.open/.8)
    if(lid.current){lid.current.position.set(o*1.2,1.32+Math.sin(o*Math.PI)*.9-o*1.1,0);lid.current.rotation.z=-o*2}
    if(prize.current){prize.current.visible=opened;prize.current.position.y=.5+ease((m.open-.3)/1.1)*1.35+Math.sin(t*2)*.05;prize.current.scale.setScalar(.4+ease((m.open-.3)/1)*.95)}
  })
  const gate=beside(plan.stops[0]+.034,0),well=beside(plan.well,-5),pad=beside(end,5.4)
  return <group>
    <mesh geometry={land} receiveShadow><primitive object={turf as MeshStandardMaterial} attach="material"/></mesh><primitive object={blades}/>
    <Many parts={[['box',[0,0,0],[.17,.03,1.5],'#ffc23d']]} at={dashes} cast={false}/>
    <Many parts={round} at={spread.trees.filter((_,i)=>i%2===0).map((o,i)=>({p:o,s:.95+i%4*.22,r:[0,i,0] as V3}))}/><Many parts={pine} at={spread.trees.filter((_,i)=>i%2===1&&i%9!==1).map((o,i)=>({p:o,s:.95+i%3*.24,r:[0,i,0] as V3}))}/>
    <Many parts={house} at={spread.trees.filter((_,i)=>i%9===1&&i%2===1).map((o,i)=>({p:o,s:1.25,r:[0,i*2.1,0] as V3}))} tints={['#f58ab0','#ffc861','#5fc6c0','#b99af0']}/>
    <Many parts={lamp} at={lamps}/><Many parts={[['ball',[0,0,0],[.13,.09,.13],'#fff']]} at={spread.blooms.map((o,i)=>({p:o,s:.8+i%4*.25}))} cast={false} tints={['#ff5f8a','#ffc24d','#fff0f4','#ff8f4f','#c6a0f2']}/>
    <Many parts={hill} at={[[-2,-47,.2],[30,-43,1],[-44,-24,2],[44,-22,.4],[-8,6,1.1]].map(([x,z,r])=>({p:[x,0,z] as V3,r:[0,r,0] as V3}))} cast={false}/>
    <group position={gate.at} rotation-y={gate.yaw+Math.PI}><Prop parts={[...[-1,1].flatMap(k=>[['box',[k*3,2.1,0],[.5,4.2,.5],'#f58ab0'],['ball',[k*3,4.65,0],[.42,.42,.42],'#ffb52e']] as Part[]),['box',[0,4.3,0],[6.4,.42,.5],'#f58ab0']]}/><Sign text={data.to+' & '+data.from} at={[0,3.5,.05]} size={[5.2,.98]} color="#fff0e2" ink="#c2255c" font="700 74px Fredoka"/><Title text={data.arch||'A road trip for '+data.to} at={[0,5.75,0]} width={5.4}/></group>
    {plan.photos.map((u,i)=>{const b=beside(u,i%2?4.5:-4.5),text=data.trip.length?data.captions[i]:'';return <group key={i} position={b.at} rotation-y={b.yaw+Math.PI+(i%2?-.42:.42)}><PhotoPost src={photos[i]} i={i} at={[0,0,0]} size={1.5}/>{text&&<Title text={text} at={[0,.98,.5]} width={3.4}/>}</group>})}
    {[-2,-1,0,1,2].map(k=>{const b=beside(plan.tunnel+k*2.5/length,0);return <group key={k} position={b.at} rotation-y={b.yaw}><Prop parts={hoop}/></group>})}
    <group position={well.at} rotation-y={well.yaw+Math.PI+.5}><Prop parts={[...Array.from({length:14},(_,i)=>['box',[Math.sin(i*.449)*1.05,.5,Math.cos(i*.449)*1.05],[.5,1,.22],i%2?'#a35427':'#8a4722',[0,i*.449,0]] as Part),['ring',[0,1.02,0],[1.06,.11,1],'#c9743a',[Math.PI/2,0,0]],['can',[0,.82,0],[.95,.05,.95],'#39bcd0'],['can',[-1.02,1.8,0],[.08,1.8,.08],'#8a4722'],['can',[1.02,1.8,0],[.08,1.8,.08],'#8a4722'],['cone',[0,3.05,0],[1.75,1,1.5],'#e0403a',[0,Math.PI/4,0],4],['can',[0,2.45,0],[.05,2,.05],'#c9743a',[0,0,Math.PI/2]]]}/><Title text={'Make a wish, '+data.to+'!'} at={[0,4.15,0]} width={4}/></group>
    <group ref={coin} visible={false}><Prop glow={.35} parts={[['can',[0,0,0],[.17,.05,.17],'#ffc23d']]}/></group>
    <group position={pad.at} rotation-y={pad.yaw+Math.PI-.95}><mesh position-y={.09} receiveShadow><cylinderGeometry args={[4,4.15,.18,48]}/><meshStandardMaterial color="#f6d9b0"/></mesh><mesh position-y={.12} receiveShadow><cylinderGeometry args={[3.6,3.6,.18,48]}/><meshStandardMaterial color="#f27ba4"/></mesh>
      <Many parts={cluster} at={Array.from({length:8},(_,i)=>({p:[Math.sin(i/7*Math.PI-Math.PI/2)*4.3,0,-Math.cos(i/7*Math.PI-Math.PI/2)*4.3] as V3,s:1+i%3*.14}))}/>
      <group position-y={.2} scale={1.25}><Prop parts={[['box',[0,.66,0],[1.35,1.3,1.2],'#e8323f'],['box',[0,.66,.01],[.24,1.31,1.21],'#ffc34a'],['box',[0,.66,0],[1.36,1.31,.24],'#ffc34a']]}/><group ref={lid} position-y={1.32}><Prop parts={[['box',[0,.08,0],[1.5,.24,1.35],'#d3202f'],['box',[0,.09,0],[.26,.25,1.36],'#ffc34a'],['ball',[-.24,.33,0],[.26,.16,.12],'#ffc34a',[0,0,.4]],['ball',[.24,.33,0],[.26,.16,.12],'#ffc34a',[0,0,-.4]]]}/></group>
        <group ref={prize} visible={false}><Spin speed={.7}>{data.reveal===1?<Prop parts={[['can',[0,.12,0],[.62,.05,.62],'#fffaf2'],['can',[0,.38,0],[.48,.48,.48],'#ff9db8'],['ring',[0,.62,0],[.47,.05,1],'#fff4e2',[Math.PI/2,0,0]],...[0,1,2,3,4].map(i=>['ball',[Math.sin(i*1.257)*.3,.7,Math.cos(i*1.257)*.3],[.08,.1,.08],'#ee3350'] as Part)]}/>:data.reveal===2?<Prop glow={.08} parts={[['box',[0,.2,0],[.72,.34,.6],'#b52a58'],['box',[0,.58,-.31],[.72,.6,.1],'#c93768',[-.25,0,0]],['box',[0,.38,0],[.6,.06,.48],'#fff3e2'],['ring',[0,.62,0],[.2,.035,1],'#ffcb3d'],['ball',[0,.87,0],[.1,.1,.1],'#e6f8ff']]}/>:<Prop glow={.1} parts={[['heart',[0,.55,-.05],[.5,.5,.45],'#ff4f83'],['star',[.6,.85,0],[.15,.15,.15],'#ffcb3d'],['star',[-.6,.4,0],[.12,.12,.12],'#ffcb3d']]}/>}</Spin></group></group></group>
    <group ref={car}><group ref={body}><Prop parts={catCar}/>{[[1.15,.38,.86],[1.15,.38,-.86],[-1.15,.38,.86],[-1.15,.38,-.86]].map((o,i)=><group key={i} position={o as V3} ref={g=>{wheels.current[i]=g}}><Prop parts={tyre}/></group>)}
      <Many parts={[['can',[0,-.6,0],[.007,1.2,.007],'#fff'],['ball',[0,.24,0],[.27,.32,.27],'#fff']]} at={[{p:[-1.6,2.5,.62],r:[.2,0,.2]},{p:[-1.7,2.85,0],r:[0,0,.2]},{p:[-1.6,2.45,-.62],r:[-.2,0,.25]}]} tints={['#ffb03a','#a87ae6','#ff7fa8']}/></group><Bits api={fizz} kind="heart" count={5}/></group>
  </group>
}
