import {useEffect,useMemo,useRef,useState,type MutableRefObject,type ReactNode,type RefObject} from 'react'
import {useFrame,useThree} from '@react-three/fiber'
import {Color,CylinderGeometry,InstancedMesh,MeshStandardMaterial,Object3D,SphereGeometry,Vector3,type DirectionalLight,type Fog,type Group,type HemisphereLight,type OrthographicCamera,type PerspectiveCamera} from 'three'
import {act,Doll,type Actor} from '../Couple'
import type {Gift} from '../gifts'
import {activities,carnival,facing,guests,locationFor,reach,spot} from './activities'
import type {Bus} from './bus'
import {Cake} from './Cake'
import {Claw,Darts,Ducks,FortuneWheel,GuestBox,invited,Pinata,Prizes,Rain,Rings} from './Games'
import {Bits,Many,paint,Prop,Sign,veil,type Part,type V3} from './kit'
import {Arch,CatPal,Floaties,Garland,Land,Plane,Rainbow} from './Land'
import {AirBalloon,Bench,Bonfire,Cannon,Easel,Ferris,Finale,Magic,Mirror,Parked,PhotoPost,Picnic,Present,Skywatch} from './Moments'
import {Trip,type Drive,type Lens} from './Trip'

export type Control={x:number,z:number,dx:number,dz:number,keys:Set<string>,angle:number,tilt:number,zoom:number,heading:number,moving:boolean,stuck:number}
export type Shot={spread:number,z:number,y?:number,front?:boolean,w:number,h:number,look:number,depth?:number,rise?:number}
const booth:Shot={spread:1.5,z:2.1,w:3.4,h:4.5,look:1.95}
// Where the pair stand and what the lens must fit, for every stop.
export const shots:Record<number,Shot>={
  0:{spread:.47,z:0,front:true,w:4.6,h:4.9,look:1.75,rise:.16},1:{spread:1.35,z:.35,front:true,w:4.1,h:3.9,look:1.15,rise:.26},2:booth,3:{spread:1.3,z:1.45,w:3.6,h:4,look:1.75},4:{...booth,h:4.1,look:1.75},
  5:{spread:2.15,z:1.1,front:true,w:4.7,h:4.6,look:1.6,rise:.26},6:booth,7:booth,8:{spread:1.45,z:1.7,front:true,w:3.7,h:4.4,look:1.95},9:booth,10:{spread:.5,z:0,w:3.3,h:4,look:1.1,rise:.12},11:{spread:1.45,z:1.9,front:true,w:4,h:4.6,look:1.8},
  12:{spread:1.5,z:.9,front:true,w:4,h:4.3,look:1.75},13:{spread:1.15,z:.9,front:true,w:3.4,h:3.6,look:1.6},14:{spread:.52,z:.95,y:.22,front:true,w:3.2,h:3.9,look:1.6,rise:.08},15:{spread:.44,z:0,y:.2,front:true,w:5.4,h:7.6,look:2.9,rise:.1},16:{spread:1.45,z:.9,front:true,w:4.1,h:4.6,look:1.9},
  17:{spread:.55,z:.4,front:true,w:4.2,h:5,look:1.9,rise:-.06},18:{spread:.62,z:.05,y:.12,front:true,w:3.3,h:3,look:.95,rise:.3},19:{spread:.5,z:-1.3,y:.22,front:true,w:3.7,h:3.7,look:1.15,rise:.2,depth:-.5},20:{spread:1.12,z:.08,y:.13,front:true,w:3.6,h:3.2,look:1.1,rise:.16},21:{spread:.4,z:0,y:.6,front:true,w:5,h:4.8,look:1.5,depth:-1,rise:.17},22:{spread:.47,z:0,front:true,w:3.6,h:4,look:1.45,rise:.14}
}
const photoShot:Shot={spread:.52,z:2.3,front:true,w:3.6,h:3.9,look:1.55,rise:.1}
const size:Record<number,number>={5:2.6,10:1.7,11:2,15:1.8}
// The guests wait in three different places, so that stop moves along with the search.
const siteOf=(i:number,met:number):[number,number]=>i===1?guests[Math.min(met,2)]:locationFor(i)
const inRing=(x:number,z:number)=>Math.hypot(x-carnival[0],z-carnival[1])<6.4
const ringed=(i:number)=>[2,3,4,6,7,8,9,10,11].includes(i)
const start:[number,number]=[0,20.6],crate=16.2,flight=9.2

function Plaza({met,teddy,name,party}:{met:number,teddy:boolean,name:string,party:boolean}){
  const bob=useRef<Group>(null)
  useFrame(({clock})=>bob.current?.children.forEach((o,i)=>{o.position.y=.12+Math.abs(Math.sin(clock.elapsedTime*(party?5:3.2)+i*1.3))*(party?.26:.1)}))
  return <group><group position-z={-2.7}><Garland name={name}/></group>
    <Prop parts={[-1,1].flatMap(s=>[['box',[s*3.1,.4,-2.2],[.7,.56,.64],s>0?'#5fc6e8':'#a874e6'],['box',[s*3.1,.4,-2.19],[.13,.58,.65],'#ffc34a'],['box',[s*3.1,.7,-2.2],[.78,.1,.72],s>0?'#5fc6e8':'#a874e6'],['box',[s*2.5,.32,-2.7],[.5,.42,.5],s>0?'#f2749c':'#ffc83d'],['box',[s*2.5,.32,-2.69],[.1,.43,.51],'#fff3e8']] as Part[])}/>
    <group ref={bob}>{[[-3.1,-.5],[3.1,-.5],[-3.7,.95],[3.7,.95]].map(([x,z],i)=>(i<3?i<met:teddy)?<group key={i} position={[x,.12,z]} rotation-y={-x*.13}><Prop parts={invited[i]}/></group>:null)}</group></group>
}
// Everything that was squeezed into the parcel: a cloud of balloons, and the banner they carry up.
function Release({name,go}:{name:string,go:boolean}){
  const t=useRef(0),banner=useRef<Group>(null)
  const {balls,strings,list}=useMemo(()=>{
    const n=74,tones=['#f0506e','#ffb03a','#58c9a8','#a874e6','#6fb2f0','#ff9dbd','#fff0e2'].map(c=>new Color(c)),b=new InstancedMesh(new SphereGeometry(1,16,12),new MeshStandardMaterial({roughness:.35}),n),q=new InstancedMesh(new CylinderGeometry(.012,.012,1,4),new MeshStandardMaterial({color:'#fff'}),n)
    b.frustumCulled=q.frustumCulled=false;b.visible=q.visible=false
    const list=Array.from({length:n},(_,i)=>{b.setColorAt(i,tones[i%7]);const a=i*2.4,r=Math.sqrt(i/n);return {a,r:r*1.05,out:.5+r*4.4,v:2.1+(i*37%10)*.24,wait:.55+(i*53%10)*.07,s:.27+(i*29%10)*.014}})
    return {balls:b,strings:q,list}
  },[])
  useEffect(()=>()=>{for(const m of [balls,strings]){m.geometry.dispose();(m.material as MeshStandardMaterial).dispose();m.dispose()}},[balls,strings])
  useFrame((_,delta)=>{const dt=Math.min(delta,.05);t.current=go?t.current+dt:0;const n=t.current;balls.visible=strings.visible=n>.4
    if(balls.visible){list.forEach((o,i)=>{const q=Math.max(0,n-o.wait),k=1-Math.exp(-q*.75),r=o.r+o.out*k,w=Math.sin(n*1.3+i)*.16,s=Math.min(1,q*4);tool.position.set(Math.sin(o.a)*r+w,.7+o.v*q*(.55+.45*k)*1.25,crate+Math.cos(o.a)*r);tool.rotation.set(0,0,w*.6);tool.scale.set(o.s*s,o.s*1.2*s,o.s*s);tool.updateMatrix();balls.setMatrixAt(i,tool.matrix);tool.position.y-=(o.s*1.2+.45)*s;tool.scale.set(1,.9*s,1);tool.updateMatrix();strings.setMatrixAt(i,tool.matrix)});balls.instanceMatrix.needsUpdate=strings.instanceMatrix.needsUpdate=true}
    if(banner.current){const q=Math.max(0,n-1.1);banner.current.visible=q>0;banner.current.position.set(Math.sin(n*.9)*.12,-1.6+q*1.75+q*q*.18,crate+.2);banner.current.rotation.z=Math.sin(n*1.1)*.02}})
  const bunches=useMemo(()=>[-1,1].flatMap(s=>Array.from({length:7},(_,i)=>({p:[s*3.2+Math.sin(i*2.4)*.4,1.15+Math.cos(i*2.4)*.42+(i>4?.35:0),Math.sin(i*3.1)*.3] as V3}))),[])
  return <><primitive object={balls}/><primitive object={strings}/><group ref={banner} visible={false}><Many parts={[['ball',[0,0,0],[.34,.41,.34],'#fff']]} at={bunches} cast={false} tints={['#ff8fb0','#ffc83d','#5fd0c3','#a874e6','#f0506e']}/>
    <Prop cast={false} parts={[['can',[-2.9,.35,0],[.018,1,.018],'#fff'],['can',[2.9,.35,0],[.018,1,.018],'#fff']]}/><Sign text={'HAPPY BIRTHDAY, '+name.toUpperCase()+'!'} at={[0,-.3,0]} size={[5.9,.95]} color="#ee5f93" ink="#fff" font="700 58px Fredoka"/></group></>
}
const tool=new Object3D()
// The big parcel at the start of the path. Hold to pull, then it unfolds around the two of you.
export function Parcel({bus,pull,done}:{bus:Bus,pull:MutableRefObject<number>,done:()=>void}){
  const lid=useRef<Group>(null),walls=useRef<(Group|null)[]>([]),sash=useRef<Group>(null),lock=useRef<Group>(null),tail=useRef<Group>(null),s=useRef({t:-1,tick:0,out:false})
  const floral=useMemo(()=>paint(256,256,c=>{c.fillStyle='#f56a98';c.fillRect(0,0,256,256);for(let i=0;i<18;i++){c.fillStyle=i%2?'#ff8fb4':'#ea4f83';c.font='34px serif';c.fillText('♥',(i*71)%256,(i*47)%256+20)}}),[])
  useEffect(()=>()=>floral.dispose(),[floral])
  useFrame(({clock},delta)=>{
    const dt=Math.min(delta,.05),m=s.current
    if(m.t<0){
      pull.current=Math.max(0,Math.min(1,pull.current+(bus.hold.current?dt*.55:-dt*.08)))
      const k=Math.floor(pull.current*12);if(k>m.tick)bus.cue('heat',pull.current);m.tick=k
      if(pull.current>=.985){pull.current=1;m.t=0;bus.label('open');bus.cue('lock');bus.later(()=>bus.cue('burst'),420);bus.later(()=>{bus.confetti.current?.fire([0,2.4,crate],3.4,6.4);bus.cue('chime')},620);act(bus.them.current,'cheer','shock');act(bus.you.current,'cheer','laugh')}
    }else{m.t+=dt;if(m.t>1.5&&m.t<9&&!m.out){m.out=true;done()}}
    const p=pull.current,o=Math.max(0,m.t),e=(a:number,b:number)=>{const q=Math.max(0,Math.min(1,(o-a)/b));return q*q*(3-2*q)}
    if(sash.current){sash.current.scale.y=1-e(.25,.35);sash.current.position.y=2.6*e(.25,.35)}
    if(lock.current){lock.current.position.y=1.35-e(.05,.6)*1.6;lock.current.rotation.z=Math.sin(clock.elapsedTime*(4+p*26))*(.03+p*.12)+e(.05,.4)*1.2;lock.current.children[1].position.y=.24+Math.min(1,o*8)*.12}
    if(tail.current){tail.current.scale.x=1+p*.9;tail.current.rotation.z=-.5-p*.25;tail.current.visible=o<.4}
    if(lid.current){const f=e(.4,1.6);lid.current.position.set(f*3.6,2.66+Math.sin(f*Math.PI*.62)*4.6+(m.t<0?Math.abs(Math.sin(clock.elapsedTime*22))*p*.03:0),-f*4);lid.current.rotation.set(f*1.6,f*2.2,f*2.7);lid.current.visible=f<1}
    walls.current.forEach((w,i)=>{if(w){const f=e(.75+i*.06,.9);w.rotation.x=f*1.545+Math.sin(f*Math.PI)*.05}})
  })
  return <group position={[0,0,crate]}>
    {[0,1,2,3].map(i=><group key={i} rotation-y={i*Math.PI/2}><group ref={o=>{walls.current[i]=o}} position={[0,.02,1.4]}><mesh position-y={1.3} castShadow><boxGeometry args={[2.8,2.6,.08]}/><meshStandardMaterial map={floral} roughness={.7}/></mesh><Prop parts={[['box',[0,1.3,0],[.42,2.62,.12],'#ffcb3d']]}/></group></group>)}
    <group ref={sash} position-z={1.47}><Prop parts={[['box',[0,1.35,0],[2.86,.36,.07],'#ffd75e']]}/></group>
    <group ref={tail} position={[1.2,1.32,1.55]} rotation-z={-.5}><Prop parts={[['box',[.42,0,0],[.9,.22,.05],'#ffd75e'],['ball',[.95,0,.03],[.13,.13,.1],'#ff9a56']]}/></group>
    <group ref={lock} position={[0,1.35,1.62]}><Prop rough={.28} parts={[['heart',[0,-.02,-.06],[.34,.32,.42],'#f0a92e'],['ball',[0,.05,.14],[.05,.05,.03],'#8a4a20'],['box',[0,-.05,.14],[.04,.13,.04],'#8a4a20']]}/><group position-y={.24}><Prop rough={.28} parts={[['ring',[0,0,0],[.17,.045,1],'#ffd75e',[0,0,0],Math.PI]]}/></group></group>
    <group ref={lid} position-y={2.66}><Prop parts={[['box',[0,.18,0],[3.06,.42,3.06],'#ee4f86'],['box',[0,.19,0],[.44,.44,3.08],'#ffcb3d'],['box',[0,.19,0],[3.08,.44,.44],'#ffcb3d'],['ball',[-.55,.75,0],[.62,.36,.24],'#ffd75e',[0,0,.45]],['ball',[.55,.75,0],[.62,.36,.24],'#ffd75e',[0,0,-.45]],['ball',[0,.6,.03],[.22,.24,.26],'#f5b52c']]}/></group>
  </group>
}
// Every landmark reports in, so whatever stands between the lens and the current game can step aside.
const stands=new Set<Group>()
function Place({i=-1,at,turn,wide=1.6,children}:{i?:number,at?:[number,number],turn?:number,wide?:number,children:ReactNode}){
  const g=useRef<Group>(null),[x,z]=at??locationFor(i)
  useEffect(()=>{const o=g.current!;Object.assign(o.userData,{stop:i,wide});stands.add(o);return ()=>{stands.delete(o)}},[i,wide])
  return <group ref={g} position={[x,0,z]} rotation-y={turn??(i<0?0:facing(i))}>{children}</group>
}

export type WorldProps={data:Gift,bus:Bus,control:RefObject<Control>,pull:MutableRefObject<number>,shoot:MutableRefObject<(close?:number)=>string>,phase:'box'|'fly'|'island',landed:()=>void,met:number,active:number,on:boolean,done:number[],target:number,arrive:(i:number)=>void,near:(i:number)=>void,opened:()=>void,round:number,trip:{stop:number,tossed:boolean,opened:boolean},tripStop:()=>void,tripPass:(i:number)=>void,wheel:Drive,test:boolean,won:boolean,ready:()=>void,rich:boolean,still:boolean}
const v=new Vector3(),w=new Vector3(),ax=new Vector3(),ay=new Vector3()
const solid=(i:number,met:number)=>i===1?met<3:![0,22].includes(i)
export default function World({data,bus,control,pull,shoot,phase,active,on,done,target,arrive,near,opened,landed,met,round,trip,tripStop,tripPass,wheel,test,won,ready,rich,still}:WorldProps){
  const [built,build]=useState(0),count=22
  const {gl,scene,camera,size:view}=useThree()
  const key=useRef<DirectionalLight>(null),hemi=useRef<HemisphereLight>(null)
  const sun=useRef(.8),dusk=useRef(0),fly=useRef(0),wide=useRef(false),fogs=useMemo(()=>[new Color('#f3b7c6'),new Color('#1a1440')],[]),look=useRef(new Vector3(0,1.4,20)),jump=useRef(true),close=useRef(-1),lens=useRef<Lens>({at:new Vector3(0,4,30),look:new Vector3()}),cat=useRef({x:1.5,z:19,yaw:Math.PI,sit:false,on:false}),half=useRef(0),settled=useRef(-1),frame=useRef(false)
  shoot.current=(close=1)=>{
    const lensOn=camera as PerspectiveCamera,W=view.width,H=view.height
    if(close>1)lensOn.setViewOffset(W,H,(W-W/close)/2,(H-H/close)/2-H*.12,W/close,H/close)
    gl.render(scene,camera)
    if(close>1)lensOn.clearViewOffset()
    const from=gl.domElement,side=Math.min(from.width,from.height),out=document.createElement('canvas');out.width=out.height=960
    out.getContext('2d')!.drawImage(from,(from.width-side)/2,(from.height-side)/2-(from.height>from.width?from.height*.035:0),side,side,0,0,960,960)
    return out.toDataURL('image/jpeg',.92)
  }
  useEffect(()=>{jump.current=true},[test])
  // Build a few stops at a time so the page stays responsive, then compile every shader before the first frame.
  useEffect(()=>{
    let alive=true
    if(built<count){const id=window.setTimeout(()=>build(built+2),16);return ()=>clearTimeout(id)}
    gl.compileAsync(scene,camera).catch(()=>{}).then(()=>{if(!alive)return;gl.shadowMap.needsUpdate=true;gl.render(scene,camera);ready()})
    return ()=>{alive=false}
  },[built,gl,scene,camera,ready])
  useEffect(()=>{gl.shadowMap.autoUpdate=false},[gl])
  const blocks=useMemo(()=>activities.map((_,i)=>i).filter(i=>i!==21||data.road),[data.road])
  useFrame(({clock},delta)=>{
    if((frame.current=!frame.current))gl.shadowMap.needsUpdate=true
    const dt=Math.min(delta,.05),c=control.current,them=bus.them.current,you=bus.you.current,cam=camera as PerspectiveCamera,aspect=view.width/view.height,narrow=aspect<.8,tan=Math.tan(cam.fov*Math.PI/360)
    const group=active===5&&round>=4,shot=group?photoShot:shots[active],kitten=done.includes(11)
    if(bus.jump.current){jump.current=true;bus.jump.current=false}
    let k=1-Math.exp(-dt*(jump.current?1000:3.4))
    sun.current+=(bus.sun.current-sun.current)*Math.min(1,dt*2);dusk.current+=(bus.dusk.current-dusk.current)*Math.min(1,dt*.9)
    const night=dusk.current,rain=bus.rain.current
    if(key.current&&hemi.current){key.current.intensity=(2.05+sun.current*.75)*(1-night*.72)*(1-rain*.6);hemi.current.intensity=(1.2+sun.current*.25)*(1-night*.3)*(1-rain*.15);key.current.color.setRGB(1-night*.42,.86-night*.28,.68+night*.32)}
    if(scene.fog)(scene.fog as Fog).color.copy(fogs[0]).lerp(fogs[1],night)
    if(!on)settled.current=-1
    let fx=0,fz=0,flying=false
    if(active<0){
      const lock=phase!=='island'
      stands.forEach(o=>{o.visible=!lock||phase==='fly'&&fly.current>2.4||o.userData.stop!==-2})
      let jx=c.dx+Number(c.keys.has('d'))-Number(c.keys.has('a')),jz=c.dz+Number(c.keys.has('s'))-Number(c.keys.has('w')),guided=false
      if(lock){jx=jz=0;c.x=start[0];c.z=start[1];c.heading=Math.PI}
      if(target>=0&&!lock){
        const [sx,sz]=siteOf(target,met),f=facing(target),far0=target===21?3.2:target===19?-2.7:2.3,gx=sx+Math.sin(f)*far0,gz=sz+Math.cos(f)*far0
        // the carnival has one gate, on the plaza side
        const here=inRing(c.x,c.z),there=ringed(target),wx=here!==there?0:gx,wz=here!==there?there?-7.3:-5.9:gz
        let dx=wx-c.x,dz=wz-c.z;const far=Math.hypot(dx,dz)||1
        c.stuck+=dt
        if(here===there&&far<.4||c.stuck>16){c.stuck=0;arrive(target)}
        dx/=far;dz/=far
        // walk around whatever stands in the way
        for(const i of blocks){const [x,z]=siteOf(i,met),ox=x-c.x,oz=z-c.z,o=Math.hypot(ox,oz),r=(size[i]??1.45)+1.1,ahead=(ox*dx+oz*dz);if(i===target||!solid(i,met)||o>r||ahead<0)continue;const side=Math.sign(dx*oz-dz*ox)||1,push=(1-o/r)*3.4;dx+=side*(oz/o)*push;dz-=side*(ox/o)*push}
        const m=Math.hypot(dx,dz)||1;fx=dx/m;fz=dz/m;guided=true
      }else{c.stuck=0;const m=Math.max(1,Math.hypot(jx,jz));if(Math.hypot(jx,jz)>.12){const s=Math.sin(c.angle),q=Math.cos(c.angle);fx=(jx*q+jz*s)/m;fz=(-jx*s+jz*q)/m;c.angle-=jx/m*dt*.85}}
      const speed=Math.hypot(fx,fz);c.moving=speed>.05
      if(c.moving){
        const rate=(guided?5.4:4.4)*dt;c.x+=fx*rate;c.z+=fz*rate
        for(const i of blocks){if(!solid(i,met))continue;const [x,z]=siteOf(i,met),r=size[i]??1.35,ox=c.x-x,oz=c.z-z,o=Math.hypot(ox,oz);if(o<r&&o>.01){c.x=x+ox/o*r;c.z=z+oz/o*r}}
        const out=Math.hypot(c.x,c.z);if(out>reach){c.x*=reach/out;c.z*=reach/out}
        const h=Math.atan2(fx,fz),d=Math.atan2(Math.sin(h-c.heading),Math.cos(h-c.heading));c.heading+=d*Math.min(1,dt*9)
        if(guided){const back=c.heading+Math.PI,b=Math.atan2(Math.sin(back-c.angle),Math.cos(back-c.angle));c.angle+=b*Math.min(1,dt*1.7)}
        half.current+=dt;if(half.current>.29){half.current=0;bus.cue('step')}
      }
      const rx=Math.cos(c.heading),rz=-Math.sin(c.heading),pose=c.moving?'walk':'hold',ground=Math.hypot(c.x,c.z)<5.4?.11:inRing(c.x,c.z)?.09:0
      ;([[them,1],[you,-1]] as [Actor,number][]).forEach(([a,s])=>{const q=1-Math.exp(-dt*(c.moving?16:9));const gap=phase==='box'&&pull.current<1?.9:.47;a.x+=(c.x+rx*gap*s-a.x)*q;a.z+=(c.z+rz*gap*s-a.z)*q;a.y+=(ground-a.y)*q;a.yaw=c.heading;a.stretch=0;if(phase==='island'||pull.current<1)if(a.pose!==pose)act(a,pose,'happy')})
      Object.assign(cat.current,{x:c.x+rx*1.25+Math.sin(c.heading)*-.35,z:c.z+rz*1.25+Math.cos(c.heading)*-.35,yaw:c.heading,sit:false,on:kitten&&!lock})
      const zoom=(lock?7.6:c.zoom)*(narrow?1.3:1),angle=lock?-.42+c.angle:c.angle,tilt=lock?.24:c.tilt
      const ry=Math.sin(tilt)*zoom,rr=Math.cos(tilt)*zoom
      w.set(c.x,lock?1.9:1.3,lock?c.z-1.6:c.z);v.set(c.x+Math.sin(angle)*rr,w.y+ry,c.z+Math.cos(angle)*rr)
      k=1-Math.exp(-dt*(jump.current?1000:c.moving?6:4.5))
      veil.cut.value=lock?0:zoom-1.6
      if(phase==='fly'){
        // up with the balloons, out over the clouds, and back down behind the two of you
        flying=true;fly.current+=dt;const t=fly.current,e=(a:number,b:number)=>{const q=Math.max(0,Math.min(1,(t-a)/(b-a)));return q*q*(3-2*q)},up=e(.2,2.4),away=e(2.3,4.9),down=e(6.2,flight),turn=.5+t*.09,r=(narrow?92:60)
        w.y+=up*6.4*(1-away);v.y+=up*.4
        ax.set(Math.sin(turn)*r,r*.52,Math.cos(turn)*r);ay.set(0,-1.5,-1)
        v.lerp(ax,away);w.lerp(ay,away)
        if(down>0){ax.set(c.x+Math.sin(c.angle)*Math.cos(c.tilt)*c.zoom,1.3+Math.sin(c.tilt)*c.zoom,c.z+Math.cos(c.angle)*Math.cos(c.tilt)*c.zoom);ay.set(c.x,1.3,c.z);v.lerp(ax,down);w.lerp(ay,down)}
        k=1-Math.exp(-dt*6);if(t>flight){fly.current=0;landed()}
      }else fly.current=0
      if(!lock){let best=-1,far=1.5;for(const i of blocks){if(i===1&&met>2)continue;const [x,z]=siteOf(i,met),d=Math.hypot(c.x-x,c.z-z)-(size[i]??1.35);if(d<far){far=d;best=i}}if(best!==close.current){close.current=best;near(best)}}
    }else if(shot){
      if(close.current!==-1){close.current=-1;near(-1)}
      const road=active===21,site:[number,number]=road?[0,0]:siteOf(active,met),f=road?0:facing(active),floor=active===5?.11:ringed(active)?.09:0
      const at=(x:number,z:number)=>road?[x,0,z] as V3:spot(active,x,0,z,site)
      const spread=narrow&&!shot.front?Math.min(1.02,shot.spread):narrow&&active===5?Math.min(1.95,shot.spread):shot.spread
      const back=at(0,2.3);c.x=back[0];c.z=back[2];c.heading=f;c.moving=false
      const own=[0,10,15,19,20,21,22].includes(active)
      if(!on||!own){
        // step into place, then hand the pair over to the game
        ;([[them,1],[you,-1]] as [Actor,number][]).forEach(([a,s])=>{const g=at(spread*s,shot.z),gx=g[0],gz=g[2],q=1-Math.exp(-dt*7);const far=Math.hypot(gx-a.x,gz-a.z);if(settled.current!==active||group)a.yaw=far>.5?Math.atan2(gx-a.x,gz-a.z):f+(shot.front?-s*(active===5&&round<4?.85:active===14?.08:active===1?.55:.35):Math.PI+s*.34);if(!on&&far>.5&&a.pose!=='walk')act(a,'walk','happy');a.x+=(gx-a.x)*q;a.z+=(gz-a.z)*q;a.y+=((shot.y??floor)-a.y)*q})
        const g=at(spread,shot.z);if(on&&Math.hypot(g[0]-them.x,g[2]-them.z)<.06&&!group)settled.current=active
      }
      const ride=active===10||active===15,follow=ride&&on,base=follow?[(them.x+you.x)/2,0,(them.z+you.z)/2]:road?[narrow?.5:1,0,0]:at(0,0),my=follow?Math.min(them.y,you.y)-(active===15?.2:-.07):0
      const need=Math.max(shot.h/2/tan,shot.w/2/tan/aspect)*(narrow?1:1.2)+(active===22?-Math.min(0,bus.lift.current)*2.6:active===19?Math.max(0,bus.lift.current)*2:0),rise=(shot.rise??.2)+(still?0:active===10?bus.turn.current*.05:0)+(active===22?-Math.min(0,bus.lift.current)*.09:0)
      const turn=f+(still&&!own?0:bus.turn.current)+(road?.42:test?Math.sin(clock.elapsedTime*.35)*.3:0)+c.angle*(ride||active===5?1:0)
      const low=won?(narrow?.05:.02)*need:narrow?.035*need:0,deep=follow?0:shot.depth??.2
      w.set(base[0]+Math.sin(f)*deep,shot.look+my-low+Math.max(0,bus.lift.current)+Math.min(0,bus.lift.current)*.55,base[2]+Math.cos(f)*deep);v.set(w.x+Math.sin(turn)*need*Math.cos(rise),Math.max(.45,w.y+Math.sin(rise)*need-Math.max(0,bus.lift.current)*.55),w.z+Math.cos(turn)*need*Math.cos(rise))
      if(road){v.copy(lens.current.at);w.copy(lens.current.look);k=1-Math.exp(-dt*(on&&!jump.current?6:1000))}
      const sn=Math.sin(turn),cs=Math.cos(turn)
      stands.forEach(o=>{const ox=o.position.x-base[0],oz=o.position.z-base[2],dz=ox*sn+oz*cs,dx=Math.abs(ox*cs-oz*sn),far=need+1.5;o.visible=o.userData.stop===active||dz<1.2||dz>far||dx>o.userData.wide+1+shot.w*.5*(1-dz/far)||follow&&my>2})
      if(follow)k=1-Math.exp(-dt*7)
      else if(on&&[19,22].includes(active))k=1-Math.exp(-dt*5)
      veil.cut.value=road?1.4:ride?need-1.6:active===22?need-1.5:Math.max(0,need-shot.z-1.7)
      const p=at(narrow?shot.front?spread+.1:.12:spread+.72,shot.z+(shot.front?.5:.5))
      Object.assign(cat.current,{x:p[0],z:p[2],yaw:f+(shot.front?-.4:Math.PI),sit:true,on:kitten&&!ride&&!road&&active!==22})
      if(group){const q=at(1.3,2.55);Object.assign(cat.current,{x:q[0],z:q[2],yaw:f-.25})}if(active===14){const q=at(1.12,1.75);Object.assign(cat.current,{x:q[0],z:q[2],yaw:f-.3})}
    }
    cam.position.lerp(v,k);look.current.lerp(w,k);cam.lookAt(look.current);jump.current=false
    if(key.current){
      const f=look.current,high=flying&&fly.current>2.2&&fly.current<8.2,box=key.current.shadow.camera as OrthographicCamera
      if(high!==wide.current){wide.current=high;const b=high?27:10;Object.assign(box,{left:-b,right:b,top:b,bottom:-b,far:high?70:36});box.updateProjectionMatrix()}
      const q=high?3:1;key.current.position.set(f.x-7.4*q,(high?0:Math.min(f.y,3))+8.6*q,f.z+7*q);key.current.target.position.set(f.x,0,f.z);key.current.target.updateMatrixWorld()}
  })
  const g=(i:number)=>({on:on&&active===i,data,bus,done:done.includes(i)})
  const away=active===21,frames:[number,number,number][]=[[-3.1,14.7,.5],[-10.9,11.4,.75],[12.9,8.4,-.85],[-14.8,-1.2,1.2],[13.2,-3,-1],[-9.8,-10.8,.7],[10,-10.6,-.7]]
  const party=done.includes(5)||active===5&&round>0
  return <>
    <hemisphereLight ref={hemi} args={['#fff1ea','#a884dc',1.4]}/>
    <directionalLight ref={key} intensity={2.6} color="#ffdba8" castShadow shadow-mapSize={rich?[2048,2048]:[1024,1024]} shadow-bias={-.0006} shadow-normalBias={.05} shadow-radius={4}><orthographicCamera attach="shadow-camera" args={[-10,10,10,-10,1,36]}/></directionalLight>
    <directionalLight position={[6,5,-9]} intensity={.55} color="#ffb0dc"/>
    <fog attach="fog" args={['#f3b7c6',46,215]}/>
    <Land rich={rich} sun={sun} dusk={dusk} rain={bus.rain} glow={bus.glow} away={away}/>
    {active!==17&&<Plane text={data.banner+' '+data.to}/>}
    {away?<Trip data={data} photos={data.trip.length?data.trip:data.photos.length?data.photos:['','']} stop={trip.stop} tossed={trip.tossed} opened={trip.opened} bus={bus} onStop={tripStop} onPass={tripPass} lens={lens} drive={wheel} control={control} rich={rich}/>:<>
      <Place at={[0,12.2]} i={-2} turn={0} wide={3}><Arch name={data.to}/></Place><group position={[0,0,-4.6]}><Rainbow show={done.includes(0)||active===0&&won}/></group><Place i={5} wide={3.8}><Plaza met={met} teddy={done.includes(2)} name={data.to} party={party}/><group position-y={.1}><Cake data={data} blown={active===5?round>1:done.includes(5)} cut={active===5&&round>2}/></group></Place>
      <Place at={[0,-6.2]} wide={3.4}><Prop parts={[...[-1,1].flatMap(s=>[...Array.from({length:7},(_,i)=>['can',[s*2.5,.25+i*.5,0],[.13,.5,.13],i%2?'#fff0e4':'#ee4f86'] as Part),['ball',[s*2.5,3.65,0],[.24,.24,.24],'#ffc34a']] as Part[]),['box',[0,3.45,0],[4.9,.12,.12],'#ee4f86']]}/><Sign text={data.to+'’s Birthday Carnival'} at={[0,3.95,.08]} size={[4.5,.82]} color="#ee4f86" ink="#fff" font="700 50px Fredoka"/><Sign text="See you at the cake!" at={[0,3.95,-.08]} turn={[0,Math.PI,0]} size={[4.5,.82]} color="#4b35a8" ink="#fff" font="700 50px Fredoka"/></Place>
      {data.photos.slice(1).map((p,i)=><Place key={i} at={[frames[i][0],frames[i][1]]}><PhotoPost src={p} i={i+1} at={[0,0,0]} turn={frames[i][2]} size={.95}/></Place>)}
      {data.road&&<Place i={21} wide={2.4}><Parked/><group position={[1.9,0,-1.7]}><Prop parts={[['can',[0,.8,0],[.06,1.6,.06],'#a35427']]}/><Sign text="Road Trip" at={[0,1.75,.06]} size={[1.7,.55]} color="#ffc34a" ink="#6b2346" font="700 70px Fredoka"/></group></Place>}
      {[
        <Place key={0} i={0} wide={0}><Rain {...g(0)}/></Place>,
        ...guests.map((at,k)=><Place key={'g'+k} i={1} at={at} wide={.9}><GuestBox on={on&&active===1&&met===k} bus={bus} k={k} open={met>k} left={3-k}/></Place>),
        <Place key={2} i={2}><Rings {...g(2)}/></Place>,
        <Place key={3} i={3}><Pinata {...g(3)}/></Place>,
        <Place key={4} i={4}><Claw {...g(4)}/></Place>,
        <Place key={6} i={6}><Darts {...g(6)}/></Place>,
        <Place key={7} i={7}><Ducks {...g(7)}/></Place>,
        <Place key={8} i={8}><FortuneWheel {...g(8)}/></Place>,
        <Place key={9} i={9}><Prizes {...g(9)}/></Place>,
        <Place key={10} i={10} wide={4.5}><Ferris {...g(10)}/></Place>,
        <Place key={11} i={11} wide={2.4}><Magic {...g(11)}/></Place>,
        <Place key={12} i={12}><Present {...g(12)}/></Place>,
        <Place key={13} i={13}><Easel {...g(13)}/></Place>,
        <Place key={14} i={14} wide={2.2}><Mirror {...g(14)}/></Place>,
        <Place key={15} i={15} wide={2.4}><AirBalloon {...g(15)}/></Place>,
        <Place key={16} i={16}><Cannon {...g(16)}/></Place>,
        <Place key={17} i={17}><Skywatch {...g(17)}/></Place>,
        <Place key={18} i={18}><Picnic {...g(18)}/></Place>,
        <Place key={19} i={19}><Bonfire {...g(19)}/></Place>,
        <Place key={20} i={20}><Bench {...g(20)}/></Place>,
        <Place key={22} i={22} wide={0}><Finale {...g(22)}/></Place>
      ].slice(0,built+2)}
      {phase!=='island'&&<><Parcel bus={bus} pull={pull} done={opened}/><Release name={data.to} go={phase==='fly'}/></>}
    </>}
    <Doll data={data} index={0} actor={bus.them} partyHat={party}/><Doll data={data} index={1} actor={bus.you} partyHat={party}/>
    <CatPal goal={cat}/><Floaties them={bus.them} you={bus.you} show={done.includes(9)&&active<0&&phase==='island'}/>
    <Bits api={bus.confetti} count={rich?150:80}/><Bits api={bus.hearts} kind="heart" count={16}/>
  </>
}
