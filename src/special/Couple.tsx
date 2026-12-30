import {useEffect,useMemo,useRef,type ReactNode,type RefObject} from 'react'
import {useFrame} from '@react-three/fiber'
import {CanvasTexture,CapsuleGeometry,LatheGeometry,RepeatWrapping,SphereGeometry,SRGBColorSpace,Vector2,type Group,type Mesh,type MeshStandardMaterial,type Sprite} from 'three'
import {colors,skins,type Gift} from './gifts'
import {badgeTexture,faceTexture,type Badge,type Mood} from './face'
import {backHair,bun,fringe,parted,shortHair,tint,tousled} from './hair'
export type {Mood} from './face'

type Point=[number,number,number]
const ball=new SphereGeometry(1,24,18)
export function Oval({at,size,color,tilt=0,cast=false}:{at:Point,size:Point,color:string,tilt?:number,cast?:boolean}){
  return <mesh geometry={ball} position={at} scale={size} rotation-z={tilt} castShadow={cast}><meshStandardMaterial color={color} roughness={.75}/></mesh>
}

export type Pose='idle'|'cross'|'walk'|'run'|'storm'|'plead'|'sit'|'sitcross'|'eat'|'ears'|'hearts'|'thumka'|'shimmy'|'twirl'|'filmy'|'offer'|'kneel'|'pull'|'pulled'|'slap'|'slapped'|'rub'|'laugh'|'throw'|'catch'|'cry'|'cheer'|'hug'|'hold'|'wave'|'point'|'aim'|'wish'|'blow'|'ride'
// A plain mutable actor. Scenes tween it with GSAP; the doll follows it every frame.
export type Actor={x:number,y:number,z:number,yaw:number,pose:Pose,mood:Mood,stretch:number,look:number,nod:number,since:number,kick:number}
export function newActor(values:Partial<Actor>={}):Actor{
  return {x:0,y:0,z:0,yaw:0,pose:'idle',mood:'happy',stretch:0,look:0,nod:0,since:0,kick:0,...values}
}
export function act(a:Actor,pose:Pose,mood?:Mood){a.pose=pose;a.since=0;if(mood)a.mood=mood}

type Arm={fwd:number,out:number,el:number,inn:number}
type Leg={fwd:number,out:number,knee:number}
type Joints={hipY:number,hipX:number,hipZ:number,turn:number,bend:number,lean:number,twist:number,headX:number,headY:number,headZ:number,L:Arm,R:Arm,l:Leg,r:Leg,stretch:number}
const arm=(fwd=0,out=.16,el=.18,inn=0):Arm=>({fwd,out,el,inn})
const leg=(fwd=0,out=.03,knee=0):Leg=>({fwd,out,knee})
const both=(...v:Parameters<typeof arm>)=>({L:arm(...v),R:arm(...v)})
const ease=(t:number)=>t<0?0:t>1?1:t*t*(3-2*t)

function solve(pose:Pose,t:number,s:number,index:number):Joints{
  const {sin,abs,cos}=Math
  const j:Joints={hipY:sin(t*2.4)*.009,hipX:0,hipZ:0,turn:0,bend:0,lean:0,twist:0,headX:0,headY:0,headZ:sin(t*1.3+index)*.035,...both(.03,.17+sin(t*2.4)*.03,.2),l:leg(),r:leg(),stretch:1+sin(t*2.4)*.012}
  const step=(rate:number,swing:number,hop:number)=>{
    const p=sin(t*rate)
    j.l=leg(p*swing,.02,p<0?-p*.9:.1);j.r=leg(-p*swing,.02,p>0?p*.9:.1)
    j.hipY=abs(cos(t*rate))*hop;j.hipZ=p*.05;j.twist=-p*.1
    return p
  }
  const crossed=()=>{j.L=arm(.62,.1,.35,1.45);j.R=arm(.74,.06,.5,1.4)}
  const seated=()=>{j.hipY=-.085;j.l=leg(1.42,.06,1.35+sin(t*2.2)*.12);j.r=leg(1.42,.06,1.35-sin(t*2.2)*.12)}
  switch(pose){
    case 'cross':crossed();j.hipY=sin(t*5)*.008;j.lean=.04;j.headY=index?.2:-.2;break
    case 'storm':step(8,.62,.045);crossed();j.headY=.28;j.bend=.08;break
    case 'walk':{const p=step(7,.52,.035);j.L=arm(-p*.5,.14,.3);j.R=arm(p*.5,.14,.3);break}
    case 'run':{const p=step(12.5,.95,.075);j.L=arm(-p*1.1,.16,1.25);j.R=arm(p*1.1,.16,1.25);j.bend=.26;j.headX=-.14;break}
    case 'plead':j.L=arm(.95,.02,1.05,.62);j.R=arm(.95,.02,1.05,.62);j.L.fwd+=sin(t*6)*.07;j.R.fwd+=sin(t*6)*.07;j.bend=.15;j.headX=-.12;j.headZ=.13+sin(t*2)*.04;j.l=leg(.05,0,.12);j.r=leg(.05,0,.12);j.hipY=-.012+abs(sin(t*3))*.012;break
    case 'sit':seated();j.L=arm(.75,.02,.55,.45);j.R=arm(.75,.02,.55,.45);break
    case 'sitcross':seated();crossed();j.headY=.3;j.headX=-.05;break
    case 'eat':{seated();const c=ease((sin(t*5)+1)/2);j.L=arm(.95,0,.9,.5);j.R=arm(.95+c*.65,.1,1.15+c*.85,.5);j.headX=.08+sin(t*15)*.03;break}
    case 'ears':{const d=s<.3?ease(s/.3):s<.42?1:s<.8?1-ease((s-.42)/.38)*1.06:0;j.hipY=-.24*d;j.l=leg(1.15*d,.42*d,1.95*d);j.r=leg(1.15*d,.42*d,1.95*d);j.L=arm(.38,1.75,.1,-1.5);j.R=arm(.38,1.75,.1,-1.5);j.bend=.1*d;j.headX=.1*d;break}
    case 'hearts':{const p=ease(s/.3);j.L=arm(1.05*p,.15,1.1-p*.5,.55-p*.3);j.R=arm(1.05*p,.15,1.1-p*.5,.55-p*.3);j.headZ=sin(t*4)*.08;break}
    case 'thumka':{const p=sin(t*8.5);j.hipX=p*.085;j.hipZ=-p*.24;j.lean=p*.26;j.headZ=-p*.16;j.hipY=-.03+abs(p)*.035;j.l=leg(.1,.12,p>0?.42:.05);j.r=leg(.1,.12,p<0?.42:.05);j.L=arm(.15,.85,.2,2.05);j.R=arm(.3,2.65+p*.12,.3,-.2);j.headY=p*.18;break}
    case 'shimmy':{const p=sin(t*17);j.twist=p*.32;j.L=arm(.2+p*.18,1.35,.35,-.35);j.R=arm(.2-p*.18,1.35,.35,-.35);j.hipY=-.05+sin(t*8.5)*.016;j.l=leg(.32,.12,.5);j.r=leg(.32,.12,.5);j.bend=-.1;j.headZ=sin(t*4)*.09;break}
    case 'twirl':j.turn=ease(s/1.15)*Math.PI*4;j.hipY=.04*sin(Math.min(1,s/1.15)*Math.PI);j.L=arm(0,1.62,.1,-.2);j.R=arm(0,2.7,.1,.25);j.r=leg(.5,.1,1.15);j.headX=-.1;break
    case 'filmy':{const p=ease(s/.55);j.L=arm(-.16,.2+1.32*p,.12,-.2);j.R=arm(-.16,.2+1.32*p,.12,-.2);j.bend=-.2*p;j.headX=-.14*p;j.headZ=.17*p;j.lean=-.08*p+sin(t*2.2)*.035;j.l=leg(.06,.17,.05);j.r=leg(-.1,.17,.16);break}
    case 'kneel':j.L=arm(1.3,.02,.3,.24);j.R=arm(1.3,.02,.3,.24);j.bend=.06;j.headX=-.16;j.hipY=-.33;j.l=leg(1.5,.02,1.5);j.r=leg(-.05,.06,1.5);break
    case 'offer':j.L=arm(1.18,.02,.42,.24);j.R=arm(1.18,.02,.42,.24);j.bend=.1;j.headX=-.05;break
    case 'pull':j.L=arm(1.5,.1,.1,.1);j.R=arm(1.5,.1,.1,.1);j.bend=.13;j.hipY=.012*sin(t*13);break
    case 'pulled':{const p=sin(t*15);j.L=arm(.1+p*.35,1.15+p*.18,.6);j.R=arm(.1-p*.35,1.15-p*.18,.6);j.hipY=abs(p)*.018;j.l=leg(p*.16,.12,.14);j.r=leg(-p*.16,.12,.14);break}
    case 'slap':{const w=ease(s/.18),h=ease((s-.2)/.1);j.R=arm(-.55*w*(1-h)+1.5*h,1.35*w-.95*h,.5-.35*h,.15*h);j.L=arm(.1,.45,.5);j.twist=-.55*w+1.3*h;j.lean=.06*h;j.l=leg(.32*h,.1,.12);break}
    case 'slapped':{const h=ease((s-.02)/.09),r=ease((s-.42)/.45),k=h*(1-r);j.lean=.42*k;j.hipX=-.03*k;j.headZ=.5*k+.12;j.headY=-.75*k;j.hipY=.05*sin(Math.min(1,s/.35)*Math.PI);j.l=leg(-.5*k,.16*h,.3*k);j.r=leg(.3*k,.12,.2);j.R=arm(.45,1.55*h,.4,-1.25*h);j.L=arm(.6,.2+.9*k,.9);break}
    case 'rub':j.R=arm(.45,1.5,.4,-1.2+sin(t*9)*.1);j.L=arm(.2,.3,.5);j.headZ=.15;j.bend=.13;break
    case 'laugh':{const p=abs(sin(t*11));j.L=arm(.75,.05,.4,1.3);j.R=arm(.75,.05,.4,1.3);j.bend=.2+p*.09;j.headX=-.22+p*.1;j.hipY=p*.018;break}
    case 'throw':{const w=ease(s/.32),h=ease((s-.36)/.14);j.R=arm(-.3*w+2.3*w*(1-h)+1.35*h*1.1,.32,1.5*w*(1-h)+.1,0);j.L=arm(.5*w,.5,.3);j.bend=-.15*w+.42*h;j.twist=-.5*w+.95*h;j.l=leg(.45*h,.05,.2*h);break}
    case 'catch':j.L=arm(2,.28,.4,.25);j.R=arm(2,.28,.4,.25);j.headX=-.17;j.hipY=.02+abs(sin(t*6))*.025;break
    case 'cry':{const p=sin(t*17);j.L=arm(1.05,.22,1.6,.62+p*.06);j.R=arm(1.05,.22,1.6,.62-p*.06);j.bend=.2;j.headX=.12;j.hipX=sin(t*45)*.005;j.l=leg(.06,0,.1);j.r=leg(.06,0,.1);break}
    case 'cheer':{const p=abs(sin(t*7));j.hipY=p*.17;j.L=arm(.1,2.55-p*.2,.15,-.15);j.R=arm(.1,2.55-p*.2,.15,-.15);j.l=leg(-.25*p,.14,.5*p);j.r=leg(-.25*p,.14,.5*p);j.headX=-.1;break}
    case 'hug':j.L=arm(1.2+index*.18,.34,.35,.72);j.R=arm(1.2+index*.18,.34,.35,.72);j.lean=sin(t*2.2)*.045*(index?1:-1);j.bend=.13;j.headZ=index?.17:-.17;j.headX=.04;break
    case 'hold':break
    case 'wave':j.R=arm(.1,2.5,.15,-.35+sin(t*11)*.4);j.headZ=.1;j.hipY=abs(sin(t*5.5))*.02;break
    case 'point':j.R=arm(2.1,.1,.05);j.headX=-.27;break
    case 'aim':j.R=arm(1.5,.05,.75+sin(t*3)*.12);j.L=arm(.4,.3,.6);j.twist=-.22;break
    case 'wish':j.L=arm(1.05,0,1.2,.66);j.R=arm(1.05,0,1.2,.66);j.headX=.14;break
    case 'blow':j.bend=.3;j.headX=-.17;j.L=arm(-.4,.3,.3);j.R=arm(-.4,.3,.3);break
    case 'ride':seated();j.L=arm(.9,.2,.3,.2);j.R=arm(.9,.2,.3,.2);break
  }
  return j
}
const fabrics=new Map<string,CanvasTexture>()
function fabric(kind:'stripe'|'dots'|'denim'){
  const known=fabrics.get(kind)
  if(known)return known
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128
  const c=canvas.getContext('2d')!
  c.fillStyle='#fff';c.fillRect(0,0,128,128)
  if(kind==='stripe'){c.fillStyle='#c9c4cc';for(let y=0;y<128;y+=32)c.fillRect(0,y,128,13)}
  if(kind==='dots'){c.fillStyle='#ffe9ee';c.fillRect(0,0,128,128);c.fillStyle='#d8bcc7';for(let i=0;i<4;i++)for(let k=0;k<4;k++){c.beginPath();c.arc(k*32+(i%2)*16+8,i*32+16,5,0,7);c.fill()}}
  if(kind==='denim'){for(let i=0;i<1500;i++){c.fillStyle=i%2?'#0000000b':'#ffffff';c.fillRect(i*37%128,i*i%128,2,7)}}
  const t=new CanvasTexture(canvas);t.wrapS=t.wrapT=RepeatWrapping;t.repeat.set(kind==='denim'?1:3,kind==='stripe'?2:2);t.colorSpace=SRGBColorSpace
  fabrics.set(kind,t);return t
}
const stripes=new Map<string,CanvasTexture>()
// Fine jersey stripes, or a tiny printed flower, in the chosen shirt colour.
function knit(tone:string,print:boolean){
  const key=tone+print,known=stripes.get(key);if(known)return known
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;const c=canvas.getContext('2d')!
  c.fillStyle=print?tone:'#f1ebe6';c.fillRect(0,0,128,128)
  if(print){c.fillStyle='#ffe3dc';for(let i=0;i<4;i++)for(let k=0;k<4;k++)for(let q=0;q<3;q++){c.globalAlpha=.75;c.beginPath();c.arc(k*32+i%2*16+8+Math.sin(q*2.1)*3.4,i*32+16+Math.cos(q*2.1)*3.4,2.1,0,7);c.fill()}}
  else{c.fillStyle=tone;for(let y=0;y<128;y+=16)c.fillRect(0,y,128,10)}
  const t=new CanvasTexture(canvas);t.wrapS=t.wrapT=RepeatWrapping;t.repeat.set(print?3:1,print?2:1.6);t.colorSpace=SRGBColorSpace;t.anisotropy=4;stripes.set(key,t);return t
}
const lathe=(points:number[][])=>new LatheGeometry(points.map(([x,y])=>new Vector2(x,y)),28)
const parts={
  tee:lathe([[0,-.02],[.225,-.02],[.24,.01],[.232,.12],[.215,.25],[.18,.345],[.115,.4],[0,.42]]),
  frill:lathe([[0,-.03],[.285,-.055],[.29,-.035],[.215,.09],[.2,.22],[.18,.33],[.12,.39],[0,.42]]),
  collar:lathe([[.115,.375],[.172,.352],[.178,.362],[.118,.42],[.115,.375]]),
  hips:lathe([[0,-.13],[.12,-.13],[.215,-.08],[.235,.02],[.2,.06],[0,.06]]),
  upper:new CapsuleGeometry(.07,.12,5,14),fore:new CapsuleGeometry(.054,.13,5,14),
  thigh:new CapsuleGeometry(.098,.1,5,16),shin:new CapsuleGeometry(.063,.14,5,14),
  short:lathe([[0,.07],[.095,.06],[.118,0],[.128,-.15],[.118,-.155],[0,-.12]]),
  flare:lathe([[0,.08],[.085,.07],[.1,0],[.118,-.12],[.142,-.215],[.13,-.22],[0,-.18]]),
  face:new SphereGeometry(1,40,30,Math.PI/2-1.02,2.04,.86,1.42),
  cami:lathe([[0,-.05],[.2,-.05],[.205,-.02],[.178,.1],[.176,.2],[.182,.285],[.17,.3],[0,.3]]),neck:lathe([[0,.27],[.165,.27],[.17,.3],[.13,.375],[.08,.41],[0,.42]]),
  pipe:lathe([[0,.1],[.1,.09],[.117,.02],[.121,-.1],[.123,-.24],[.115,-.29],[0,-.3]]),wide:lathe([[0,.05],[.09,.045],[.108,.01],[.124,-.08],[.146,-.25],[.155,-.285],[.138,-.29],[0,-.25]]),baggy:lathe([[0,.09],[.105,.08],[.128,0],[.15,-.185],[.138,-.19],[0,-.15]]),
  hat:lathe([[.27,0],[.285,.012],[.27,.03],[.02,.53],[0,.54]])
}
type Look={mood?:string,pose?:string,stretch?:number}
export function Doll({data,index,actor,pose='idle',mood='happy',stretch=0,front,hand,badge,shadow=true,partyHat=false}:{data:Gift,index:number,actor?:RefObject<Actor>,front?:ReactNode,hand?:ReactNode,badge?:Badge|'',shadow?:boolean,partyHat?:boolean}&Look){
  const [hair,top,bottom,skin,ownHat,pendant]=data.looks[index]
  const hat=partyHat?1:ownHat
  const own=useRef(newActor())
  const root=useRef<Group>(null),turn=useRef<Group>(null),hips=useRef<Group>(null),chest=useRef<Group>(null),head=useRef<Group>(null),sway=useRef<Group>(null)
  const arms=useRef<(Group|null)[]>([]),elbows=useRef<(Group|null)[]>([]),legs=useRef<(Group|null)[]>([]),knees=useRef<(Group|null)[]>([])
  const face=useRef<Mesh>(null),blob=useRef<Mesh>(null),tears=useRef<Group>(null),mark=useRef<Sprite>(null)
  const now=useRef<Joints|null>(null),motion=useRef({squash:1,speed:0,swing:0,spin:0,yaw:0,x:0,blink:2+index,seed:index*1.7})
  const neo=data.kind==='bday'&&!data.classic,L=neo?1.42:1,rise=neo?.17:0
  const long=[index===0,index===1,true,false][data.pair]
  const tone=skins[skin],dark=colors[hair],shirt=colors[top],cloth=neo&&long?tint(colors[bottom],-.17):colors[bottom]
  const browns=useMemo(()=>tint(dark,-.06),[dark])
  useEffect(()=>{if(!actor){const a=own.current;a.mood=mood as Mood;a.stretch=stretch;if(a.pose!==pose)act(a,pose as Pose)}},[actor,pose,mood,stretch])
  useFrame(({clock},delta)=>{
    const a=actor?.current??own.current,m=motion.current,dt=Math.min(delta,.05)
    if(!root.current||!hips.current||!chest.current||!head.current)return
    const t=clock.elapsedTime+m.seed
    a.since+=dt
    const goal=solve(a.pose,t,a.since,index)
    // hands linked towards the partner
    if(a.pose==='hold'||a.pose==='walk'&&data.kind==='bday'){const inner=index?'L':'R';goal[inner]=arm(.12,.62,.15)}
    const j=now.current??=structuredClone(goal)
    const quick=['slap','slapped','throw','ears','shimmy','run'].includes(a.pose)?26:13
    const k=1-Math.exp(-quick*dt)
    for(const key of Object.keys(goal) as (keyof Joints)[]){
      const g=goal[key]
      if(typeof g==='number'){if(key==='turn')j.turn=g;else (j[key] as number)+=(g-(j[key] as number))*k}
      else for(const sub of Object.keys(g) as (keyof typeof g)[])(j[key] as unknown as Record<string,number>)[sub]+=(g[sub]-(j[key] as unknown as Record<string,number>)[sub])*k
    }
    if(a.kick){m.speed+=a.kick;a.kick=0}
    m.speed+=((1-m.squash)*210-m.speed*13)*dt;m.squash+=m.speed*dt
    const s=Math.max(.6,Math.min(1.35,m.squash))*j.stretch
    let dy=a.yaw-m.yaw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));m.yaw+=dy*(1-Math.exp(-9*dt))
    root.current.position.set(a.x,a.y,a.z)
    root.current.rotation.y=m.yaw+j.turn
    turn.current!.scale.set(1/Math.sqrt(s),s,1/Math.sqrt(s))
    hips.current.position.set(j.hipX,.47+rise*(['sit','sitcross','eat','ride'].includes(a.pose)?0:1)+j.hipY,0);hips.current.rotation.z=j.hipZ
    chest.current.rotation.set(j.bend,j.twist,j.lean-j.hipZ)
    head.current.rotation.set(j.headX+a.nod,j.headY+a.look,j.headZ)
    const pull=a.stretch
    head.current.scale.set((1+pull*.5)*(data.classic?1.06:1),1-pull*.17,1-pull*.06)
    for(const [i,p,q] of [[0,j.L,-1],[1,j.R,1]] as const){
      arms.current[i]?.rotation.set(-p.fwd,0,-q*-1*p.out)
      elbows.current[i]?.rotation.set(-p.el,0,q*-1*p.inn)
      const l=i?j.r:j.l
      legs.current[i]?.rotation.set(-l.fwd,0,q*l.out)
      knees.current[i]?.rotation.set(l.knee,0,-q*l.out*.7)
    }
    // hair follows a beat late
    const push=(m.x-a.x)*14+j.lean*-.8+Math.sin(t*1.9)*.03
    m.x=a.x
    m.spin+=((push-m.swing)*95-m.spin*8)*dt;m.swing+=m.spin*dt
    if(sway.current)sway.current.rotation.set(-j.headX*.5-j.bend*.3,0,Math.max(-.5,Math.min(.5,m.swing)))
    if(blob.current){const up=a.y+Math.max(0,j.hipY);blob.current.position.y=.012-a.y;blob.current.scale.setScalar(1/(1+up*1.6))}
    m.blink-=dt
    if(m.blink<-.13)m.blink=2.3+Math.random()*2.6
    if(face.current)(face.current.material as MeshStandardMaterial).map=faceTexture(a.mood,m.blink<0,long,data.classic,browns,neo)
    if(tears.current){
      tears.current.visible=a.mood==='cry'
      tears.current.children.forEach((o,i)=>{const p=(t*1.5+i*.17)%1;o.position.set((i%2?1:-1)*(.19+p*.17),-.06-p*p*.42+p*.13,.43+p*.12);o.scale.setScalar(.032*(1-p*.4))})
    }
    if(mark.current){mark.current.scale.setScalar((badge==='zzz'?.2:.25)*(1+Math.sin(t*7)*.12));mark.current.position.y=1.93-.17*Number(!badge)+Math.sin(t*3)*.02}
  })
  const skinMat=<meshStandardMaterial color={tone} roughness={.62} emissive={tone} emissiveIntensity={.07}/>
  return <group ref={root} scale={neo?long?.95:1.04:1}>
    <mesh ref={blob} rotation-x={-Math.PI/2}><circleGeometry args={[.36,28]}/><meshBasicMaterial color="#2c0f28" transparent opacity={shadow?.3:0} depthWrite={false}/></mesh>
    <group ref={turn}><group ref={hips} position-y={.47}>
      <mesh geometry={parts.hips} castShadow><meshStandardMaterial color={cloth} map={fabric('denim')} roughness={.9}/></mesh>
      {[-1,1].map((s,i)=><group key={s} ref={o=>{legs.current[i]=o}} position={[s*.108,-.05,0]}>
        <mesh geometry={neo?long?parts.pipe:parts.baggy:long?parts.thigh:parts.short} position-y={long&&!neo?-.075:-.02} scale={[1,neo&&!long?1.15:1,1]} castShadow><meshStandardMaterial color={cloth} map={fabric('denim')} roughness={.9}/></mesh>
        {!long&&<mesh geometry={parts.shin} position-y={-.13*L} scale={[1,.7*L,1]}>{skinMat}</mesh>}
        <group ref={o=>{knees.current[i]=o}} position-y={-.185*L}>
          {long?<mesh geometry={neo?parts.wide:parts.flare} position-y={-.005} castShadow><meshStandardMaterial color={cloth} map={fabric('denim')} roughness={.9}/></mesh>:<>
            <mesh geometry={parts.shin} position-y={-.075*L} scale={[1,L,1]} castShadow>{skinMat}</mesh>
            <mesh position-y={-.135*L} scale={[1,neo?1.9:1,1]}><cylinderGeometry args={[.07,.072,.075,16]}/><meshStandardMaterial color="#fffaf0"/></mesh>
            <mesh position-y={neo?-.147:-.118}><cylinderGeometry args={[.0725,.0725,.014,16]}/><meshStandardMaterial color={shirt}/></mesh>{neo&&<mesh position-y={-.174}><cylinderGeometry args={[.0725,.0725,.012,16]}/><meshStandardMaterial color={shirt}/></mesh>}</>}
          <group position-y={-rise*.52}><Oval at={[0,-.172,.035]} size={[.096,.068,.142]} color="#fff6ea" cast/>
          <Oval at={[0,-.2,.036]} size={[.103,.032,.152]} color={neo?'#e9ddd6':long?shirt:'#4a2f3c'}/>
          <Oval at={[0,-.128,.075]} size={[.05,.02,.045]} color={neo?'#e9ddd6':shirt}/></group>
        </group>
      </group>)}
      <group ref={chest} position-y={.03}>
        {neo?<><mesh geometry={long?parts.cami:parts.tee} castShadow><meshStandardMaterial map={knit(shirt,long)} roughness={.95}/></mesh>{long&&<><mesh geometry={parts.neck}>{skinMat}</mesh>{[-1,1].map(s=><group key={s}><mesh position={[s*.115,.335,.075]} rotation={[-.75,0,s*.1]}><capsuleGeometry args={[.011,.13,3,6]}/><meshStandardMaterial color={shirt}/></mesh>{[-1,1].map(q=><Oval key={q} at={[s*.125+q*.03,.385,.03]} size={[.035,.017,.014]} color={shirt} tilt={q*.4}/>)}</group>)}</>}</>:<mesh geometry={long?parts.frill:parts.tee} castShadow><meshStandardMaterial color={shirt} map={fabric(long?'dots':'stripe')} roughness={.88}/></mesh>}
        {!long&&<><mesh geometry={parts.collar}><meshStandardMaterial color={tint(shirt,-.14)} roughness={.9}/></mesh>{[0,1].map(i=><Oval key={i} at={[0,.31-i*.06,.183+i*.022]} size={[.013,.013,.008]} color="#fff8e8"/>)}
          {[-1,1].map(s=><mesh key={s} position={[s*.022,-.055,.237]} rotation-z={s*.18}><capsuleGeometry args={[.007,.07,3,6]}/><meshStandardMaterial color="#fff8e8"/></mesh>)}</>}
        {!!pendant&&<group position={[0,.25,.21]}><Oval at={[0,0,0]} size={[.028,.034,.018]} color="#2f1829"/><Oval at={[0,.036,.004]} size={[.017,.016,.013]} color="#2f1829"/>{[-1,1].flatMap(s=>[-.5,0,.5].map(r=><mesh key={s+'/'+r} position={[s*.038,.006+r*.03,0]} rotation-z={s*(1.2+r)}><capsuleGeometry args={[.004,.045,2,5]}/><meshStandardMaterial color="#2f1829"/></mesh>))}<mesh position-y={.09}><torusGeometry args={[.09,.005,5,22,Math.PI]}/><meshStandardMaterial color="#e6b95c" metalness={.5} roughness={.3}/></mesh></group>}
        {[-1,1].map((s,i)=><group key={s} ref={o=>{arms.current[i]=o}} position={[s*.195,.335,0]}>
          {neo&&long?<mesh geometry={parts.upper} position-y={-.07} scale={[.82,1,.82]} castShadow>{skinMat}</mesh>:neo?<><mesh geometry={parts.upper} position-y={-.045} scale={[1.22,.8,1.22]} castShadow><meshStandardMaterial map={knit(shirt,false)} roughness={.95}/></mesh><mesh position-y={-.118}><cylinderGeometry args={[.088,.09,.03,16]}/><meshStandardMaterial color={shirt} roughness={.95}/></mesh></>:<mesh geometry={parts.upper} position-y={-.07} castShadow><meshStandardMaterial color={shirt} map={fabric(long?'dots':'stripe')} roughness={.88}/></mesh>}
          {long&&!neo&&<Oval at={[0,-.005,0]} size={[.092,.075,.092]} color={shirt}/>}
          <group ref={o=>{elbows.current[i]=o}} position-y={-.155}>
            <mesh geometry={parts.fore} position-y={-.055} castShadow>{skinMat}</mesh>
            <mesh geometry={ball} position-y={-.165} scale={[.066,.072,.058]} castShadow>{skinMat}</mesh>
            <mesh geometry={ball} position={[-s*.05,-.145,.028]} scale={[.024,.038,.024]} rotation-z={s*.6}>{skinMat}</mesh>
            {long&&i===0&&<mesh position-y={-.105} rotation-x={Math.PI/2}><torusGeometry args={[.058,.01,6,20]}/><meshStandardMaterial color="#f0c25e" metalness={.4} roughness={.35}/></mesh>}
            {i===1&&hand&&<group position={[0,-.2,.03]}>{hand}</group>}
          </group>
        </group>)}
        {front&&<group position={[0,.13,.42]}>{front}</group>}
        <mesh position-y={.42}><cylinderGeometry args={[.07,.08,.1,14]}/>{skinMat}</mesh>
        <group ref={head} position-y={.43}>
          <group position-y={neo?.375:.44} scale={neo?.86:1}>
            <mesh geometry={ball} scale={[.5,.465,.45]} castShadow>{skinMat}</mesh>
            <mesh ref={face} geometry={parts.face} scale={[.505,.47,.456]} renderOrder={2}><meshStandardMaterial map={faceTexture('happy',false,long,data.classic,browns,neo)} transparent roughness={.6} polygonOffset polygonOffsetFactor={-2} depthWrite={false} emissive="#fff" emissiveIntensity={0}/></mesh>
            {[-1,1].map(s=><group key={s}><mesh geometry={ball} position={[s*.49,-.05,0]} scale={[.068,.1,.075]}>{skinMat}</mesh><Oval at={[s*.525,-.05,.03]} size={[.03,.055,.036]} color={tint(tone,-.07)}/></group>)}
            <Oval at={[0,-.085,.455]} size={[.022,.016,.014]} color={tint(tone,-.045)}/>
            <mesh geometry={neo?long?parted():tousled():long?fringe():shortHair()} castShadow><meshStandardMaterial color={dark} vertexColors roughness={neo?.92:.52}/></mesh>
            {neo&&long&&<group ref={sway}>{[-1,1].map(s=><group key={s} position={[s*.46,-.24,-.1]} scale={[s,1,1]}><mesh geometry={bun()} castShadow><meshStandardMaterial color={dark} vertexColors roughness={.92} side={2}/></mesh>{[-1,1].map(q=><Oval key={q} at={[.01+q*.05,.12,.1]} size={[.062,.034,.022]} color="#b3262f" tilt={q*.45}/>)}{[-1,1].map(q=><Oval key={q} at={[.02+q*.035,.03,.115]} size={[.016,.09,.012]} color="#a11f2a" tilt={q*.28}/>)}</group>)}</group>}
            {long&&!neo&&<group ref={sway} position-y={.05}><mesh geometry={backHair()} castShadow><meshStandardMaterial color={dark} vertexColors roughness={.52}/></mesh></group>}
            {hat===4&&[-1,1].map(s=><group key={s}><mesh position={[s*.185,-.015,.45]} rotation-y={s*.35}><torusGeometry args={[.115,.013,8,30]}/><meshStandardMaterial color="#5b2436" roughness={.3}/></mesh><mesh position={[s*.4,0,.27]} rotation={[Math.PI/2,0,s*-.55]}><capsuleGeometry args={[.009,.28,3,6]}/><meshStandardMaterial color="#5b2436"/></mesh></group>)}
            {hat===4&&<mesh position={[0,0,.475]} rotation-z={Math.PI/2}><capsuleGeometry args={[.01,.09,3,6]}/><meshStandardMaterial color="#5b2436"/></mesh>}
            {hat===1&&<group position={[.05,.44,.04]} rotation-z={-.13}><mesh geometry={parts.hat} castShadow><meshStandardMaterial color="#ff8ea7" roughness={.8}/></mesh>{[.13,.26,.39].map((y,i)=><mesh key={y} position-y={y} rotation-x={Math.PI/2}><torusGeometry args={[.262-y*.49,.019,8,28]}/><meshStandardMaterial color={['#ffe07a','#9edcf0','#fff3da'][i]}/></mesh>)}{Array.from({length:5},(_,i)=><Oval key={i} at={[Math.sin(i*1.26)*.045,.55+Math.cos(i*2)*.02,Math.cos(i*1.26)*.045]} size={[.055,.055,.055]} color="#ffe07a"/>)}</group>}
            {hat===2&&<group position={[0,.2,.02]} rotation-x={-.08}><mesh castShadow scale={[.585,.44,.56]}><sphereGeometry args={[1,28,12,0,Math.PI*2,0,Math.PI/2]}/><meshStandardMaterial color={shirt} roughness={.85}/></mesh><mesh position={[0,.02,.56]} scale={[.34,.03,.25]} geometry={ball}><meshStandardMaterial color={tint(shirt,-.1)}/></mesh><Oval at={[0,.44,0]} size={[.04,.03,.04]} color="#fff4de"/></group>}
            {hat===3&&[-1,1].map(s=><group key={s} position={[s*.3,.45,.03]} rotation-z={-s*.36}><mesh castShadow scale={[1,1,.55]}><coneGeometry args={[.15,.29,22]}/><meshStandardMaterial color={dark}/></mesh><mesh position={[0,-.02,.055]} scale={[.62,.68,.4]}><coneGeometry args={[.15,.29,18]}/><meshStandardMaterial color="#ffb0bd"/></mesh></group>)}
            {hat===5&&<group position={long?[.31,.31,.3]:[0,.48,.18]} rotation={[.1,.5,-.35]} scale={long?.8:.75}>{[-1,1].map(s=><Oval key={s} at={[s*.125,0,0]} size={[.13,.085,.055]} color="#f4476c" tilt={s*.38} cast/>)}<Oval at={[0,0,.025]} size={[.045,.05,.05]} color="#d62c54"/>{[-1,1].map(s=><Oval key={s} at={[s*.07,-.12,0]} size={[.04,.09,.02]} color="#e23c60" tilt={s*.5}/>)}</group>}
            {hat===6&&<group position={[0,.46,.02]} rotation-x={-.08}><mesh><cylinderGeometry args={[.24,.22,.1,26,1,true]}/><meshStandardMaterial color="#ffc93f" metalness={.45} roughness={.3} side={2}/></mesh>{Array.from({length:7},(_,i)=><group key={i} position={[Math.sin(i*.9)*.235,.1,Math.cos(i*.9)*.235]}><mesh><coneGeometry args={[.06,.15,10]}/><meshStandardMaterial color="#ffc93f" metalness={.45} roughness={.3}/></mesh><Oval at={[0,.09,0]} size={[.024,.024,.024]} color={i%2?'#ff5a80':'#7bd8e8'}/></group>)}</group>}
            {hat===7&&<group position={[.33,.25,.33]} rotation={[-.35,.72,0]}>{Array.from({length:5},(_,i)=><group key={i} rotation-z={i*1.2566}><mesh geometry={ball} position-y={.088} scale={[.058,.075,.02]}><meshStandardMaterial color="#fff3f6" roughness={.8}/></mesh><Oval at={[0,.05,.012]} size={[.025,.045,.013]} color="#f7a3b9"/></group>)}<Oval at={[0,0,.022]} size={[.028,.028,.018]} color="#d8375c"/></group>}
            <group ref={tears} visible={false}>{Array.from({length:12},(_,i)=><mesh key={i} geometry={ball}><meshStandardMaterial color="#8ee0ff" emissive="#4fb9ee" emissiveIntensity={.35} roughness={.1}/></mesh>)}</group>
          </group>
        </group>
      </group>
    </group>
    </group>
    {badge&&<sprite ref={mark} position={[.36,1.9,.1]}><spriteMaterial map={badgeTexture(badge)} transparent depthTest={false}/></sprite>}
  </group>
}
