import {useMemo,useRef,type RefObject,type MutableRefObject} from 'react'
import {Canvas,useFrame,useThree} from '@react-three/fiber'
import {RoundedBox} from '@react-three/drei'
import {ExtrudeGeometry,LatheGeometry,Shape,Vector2,Vector3,type DirectionalLight,type Group,type PerspectiveCamera} from 'three'
import {act,Doll,Oval,type Actor} from '../Couple'
import type {Gift} from '../gifts'
import type {Badge} from '../face'

export type Food='momos'|'golgappe'|'pasta'|'icecream'
export type Carry=''|Food|'chai'
export type Cam={x:number,y:number,zoom:number,shake:number}
export type Tags={stage:HTMLElement|null,art:HTMLElement|null,bubble:HTMLElement|null,grab:HTMLElement|null,plane:HTMLElement|null}
export type Flight={on:boolean,x:number,y:number,z:number,yaw:number,pitch:number,roll:number}
export type Shared={them:RefObject<Actor>,you:RefObject<Actor>,cam:RefObject<Cam>,tags:RefObject<Tags>,flight:RefObject<Flight>,joy:RefObject<{x:number,z:number,free:boolean,edge:number,far:number}>,shoot:MutableRefObject<(()=>HTMLCanvasElement|null)>}
export const seat={x:.74,y:.12,z:.03}

const heart=(()=>{const s=new Shape();s.moveTo(0,-.1);s.bezierCurveTo(-.17,.02,-.13,.13,-.055,.12);s.bezierCurveTo(-.02,.115,0,.08,0,.065);s.bezierCurveTo(0,.08,.02,.115,.055,.12);s.bezierCurveTo(.13,.13,.17,.02,0,-.1);return new ExtrudeGeometry(s,{depth:.03,bevelEnabled:true,bevelSize:.008,bevelThickness:.008,bevelSegments:2})})()
function Chair(){
  const pink=<meshStandardMaterial color="#f2517f" roughness={.55}/>,deep=<meshStandardMaterial color="#c92f63" roughness={.6}/>
  return <group position={[seat.x,0,-.06]} rotation-y={-.12}>
    <RoundedBox args={[.72,.1,.6]} radius={.045} position-y={.36} castShadow receiveShadow>{pink}</RoundedBox>
    <RoundedBox args={[.62,.06,.5]} radius={.03} position={[0,.42,.02]} receiveShadow><meshStandardMaterial color="#ff84a5" roughness={.8}/></RoundedBox>
    <RoundedBox args={[.72,.66,.09]} radius={.044} position={[0,.93,-.29]} rotation-x={-.09} castShadow>{pink}</RoundedBox>
    <mesh geometry={heart} position={[0,.96,-.245]} rotation-x={-.09} scale={1.15}>{deep}</mesh>
    {[-1,1].map(s=><group key={s}>
      <mesh position={[s*.29,.52,-.27]} rotation-x={-.05} castShadow><capsuleGeometry args={[.032,.3,4,10]}/>{deep}</mesh>
      <mesh position={[s*.3,.17,.23]} castShadow><cylinderGeometry args={[.036,.027,.34,12]}/>{deep}</mesh>
      <mesh position={[s*.3,.17,-.24]} castShadow><cylinderGeometry args={[.036,.027,.34,12]}/>{deep}</mesh></group>)}
  </group>
}
const plate=new LatheGeometry([[0,0],[.13,0],[.21,.03],[.215,.04],[.13,.014],[0,.012]].map(([x,y])=>new Vector2(x,y)),30)
const kulhad=new LatheGeometry([[0,0],[.042,0],[.05,.05],[.062,.105],[.054,.105],[.045,.02],[0,.02]].map(([x,y])=>new Vector2(x,y)),18)
function Steam(){
  const puffs=useRef<Group>(null)
  useFrame(({clock})=>puffs.current?.children.forEach((o,i)=>{const p=(clock.elapsedTime*.55+i/4)%1;o.position.set(Math.sin(p*5+i)*.035,.12+p*.3,0);o.scale.setScalar(.02+p*.045);((o as unknown as {material:{opacity:number}}).material).opacity=.34*Math.sin(p*Math.PI)}))
  return <group ref={puffs}>{[0,1,2,3].map(i=><mesh key={i}><sphereGeometry args={[1,10,8]}/><meshBasicMaterial color="#fff" transparent depthWrite={false}/></mesh>)}</group>
}
export function Dish({food,empty=false}:{food:Exclude<Carry,''>,empty?:boolean}){
  return <group>
    <mesh geometry={plate} castShadow receiveShadow><meshStandardMaterial color={food==='chai'?'#d69a4d':'#fff6ea'} roughness={.4} metalness={food==='chai'?.35:0}/></mesh>
    {!empty&&<>
      {food==='momos'&&<>{[[0,0],[.1,.02],[-.1,.02],[.05,-.09],[-.05,-.09],[.04,.1],[-.05,.1]].map(([x,z],i)=><group key={i} position={[x,.045,z]} rotation-y={i}><Oval at={[0,0,0]} size={[.05,.04,.05]} color="#fbeed6"/><mesh position-y={.035}><coneGeometry args={[.026,.034,7]}/><meshStandardMaterial color="#f1dcb9" flatShading/></mesh></group>)}<Oval at={[.13,.035,.09]} size={[.035,.02,.035]} color="#e2452f"/></>}
      {food==='golgappe'&&<>{[[0,0],[.1,.03],[-.1,.03],[.05,-.09],[-.06,-.09],[0,.11]].map(([x,z],i)=><group key={i} position={[x,.055,z]}><Oval at={[0,0,0]} size={[.05,.047,.05]} color="#e8a94f"/><Oval at={[0,.036,0]} size={[.029,.016,.029]} color="#5f8a35"/><Oval at={[.008,.05,0]} size={[.01,.01,.01]} color="#c7422f"/></group>)}</>}
      {food==='pasta'&&<>{Array.from({length:16},(_,i)=><mesh key={i} position={[Math.sin(i*2.4)*.055,.035+i%4*.017,Math.cos(i*2.4)*.055]} rotation={[Math.PI/2+Math.sin(i)*.35,i,0]}><torusGeometry args={[.055,.0115,6,16,4.6]}/><meshStandardMaterial color={i%3?'#f7d074':'#eeb74e'}/></mesh>)}<Oval at={[0,.1,0]} size={[.065,.028,.06]} color="#cf3c28"/>{[0,1,2].map(i=><Oval key={i} at={[Math.sin(i*2)*.04,.128,Math.cos(i*2)*.035]} size={[.022,.005,.011]} color="#4b9a45" tilt={i}/>)}</>}
      {food==='icecream'&&<group position-y={.02}><mesh position-y={.05}><cylinderGeometry args={[.1,.06,.09,20]}/><meshStandardMaterial color="#8fd7e4" transparent opacity={.75}/></mesh><Oval at={[-.045,.12,.01]} size={[.062,.06,.06]} color="#ff9ab8"/><Oval at={[.05,.12,.01]} size={[.062,.06,.06]} color="#fff0c9"/><Oval at={[0,.18,0]} size={[.062,.058,.06]} color="#8b5538"/><Oval at={[0,.245,0]} size={[.024,.024,.024]} color="#e22c45"/><mesh position={[.07,.21,-.02]} rotation-z={-.45}><cylinderGeometry args={[.011,.011,.17,8]}/><meshStandardMaterial color="#dda159"/></mesh></group>}
      {food==='chai'&&<>{[-.09,.03].map(x=><group key={x} position={[x,.012,-.03]}><mesh geometry={kulhad} castShadow><meshStandardMaterial color="#b45f36" roughness={.95}/></mesh><mesh position-y={.088} rotation-x={-Math.PI/2}><circleGeometry args={[.052,18]}/><meshStandardMaterial color="#c98a52"/></mesh></group>)}{[[.12,.02],[.1,.1],[.03,.1]].map(([x,z],i)=><Oval key={i} at={[x,.045,z]} size={[.036,.034,.036]} color="#7c3216"/>)}</>}
      {food!=='icecream'&&food!=='golgappe'&&<group position={[0,.05,0]}><Steam/></group>}
    </>}
  </group>
}
function Plane({flight}:{flight:RefObject<Flight>}){
  const root=useRef<Group>(null)
  const shape=useMemo(()=>{const tri=(p:number[][])=>{const s=new Shape();s.moveTo(p[0][0],p[0][1]);s.lineTo(p[1][0],p[1][1]);s.lineTo(p[2][0],p[2][1]);s.closePath();return new ExtrudeGeometry(s,{depth:.006,bevelEnabled:false})};return {wing:tri([[0,.27],[.17,-.17],[0,-.17]]),keel:tri([[0,.27],[.08,-.17],[0,-.17]])}},[])
  useFrame(()=>{const f=flight.current,o=root.current;if(!o||!f)return;o.visible=f.on;o.position.set(f.x,f.y,f.z);o.rotation.set(f.pitch,f.yaw,f.roll,'YXZ')})
  const paper=(c:string)=><meshStandardMaterial color={c} side={2} emissive={c} emissiveIntensity={.18}/>
  return <group ref={root} visible={false}><group rotation-x={Math.PI/2}><mesh geometry={shape.wing} rotation-y={-.16} castShadow>{paper('#fffaf0')}</mesh><mesh geometry={shape.wing} rotation-y={Math.PI+.16} castShadow>{paper('#ffe3ea')}</mesh><mesh geometry={shape.keel} rotation-y={Math.PI/2}>{paper('#f7c9d6')}</mesh></group></group>
}
const v=new Vector3()
function Director({s}:{s:Shared}){
  const {gl,scene,camera,size}=useThree()
  const said=useRef(0),sun=useRef<DirectionalLight>(null)
  s.shoot.current=()=>{try{gl.render(scene,camera);return gl.domElement}catch{return null}}
  useFrame(({clock},delta)=>{
    const dt=Math.min(delta,.05),c=s.cam.current,them=s.them.current,you=s.you.current,joy=s.joy.current,tags=s.tags.current
    const aspect=size.width/size.height,h=Math.max(4.25,3/aspect)
    if(Math.abs(said.current-aspect)>.001){said.current=aspect;joy.edge=Math.min(2.6,h*aspect/2-.45)}
    const cam=camera as PerspectiveCamera,d=h/2/Math.tan(cam.fov*Math.PI/360)/c.zoom
    const wob=c.shake?Math.sin(clock.elapsedTime*70)*c.shake:0
    const look=h*(aspect<.75?.19:.235)/c.zoom+c.y
    cam.position.set(c.x+wob,look+d*.13,d*.99);cam.lookAt(c.x+wob*.6,look,0)
    if(tags.art)tags.art.style.transform=`translate3d(${-c.x*3-wob*30}%,${c.y*5}%,0) scale(${1.02+(c.zoom-1)*.45})`
    if(joy.free){
      const m=Math.hypot(joy.x,joy.z),moving=m>.12
      if(moving){
        const k=1.75*dt/Math.max(1,m)
        const x=them.x+joy.x*k,z=them.z+joy.z*k
        them.x=Math.max(-joy.edge,Math.min(joy.edge,x));them.z=Math.max(-.7,Math.min(1.05,z))
        them.yaw=Math.atan2(joy.x,joy.z);joy.far+=m*k
      }
      const pose=moving?'storm':'cross';if(them.pose!==pose)act(them,pose,'angry')
      // the sender keeps half a step behind, always on the open side
      const side=moving?-Math.sign(joy.x||(you.x<them.x?1:-1)):Math.sign(you.x-them.x||-1)
      const gx=Math.max(-joy.edge-.2,Math.min(joy.edge+.2,them.x+side*.98)),gz=them.z+.02
      const dx=gx-you.x,dz=gz-you.z,far=Math.hypot(dx,dz)
      if(far>.09){const k=Math.min(far,(far>.8?2.7:1.7)*dt);you.x+=dx/far*k;you.z+=dz/far*k;const p=far>.8?'run':'walk';if(you.pose!==p)act(you,p,'sad');you.yaw=Math.atan2(dx,dz)}
      else{if(you.pose!=='plead')act(you,'plead','sad');you.yaw=Math.sign(them.x-you.x)*1.02;if(!moving)them.yaw=Math.sign(them.x-you.x)*.75}
    }
    const pin=(el:HTMLElement|null,x:number,y:number,z:number,margin=0)=>{if(!el)return;v.set(x,y,z).project(cam);const px=(v.x+1)/2*size.width;el.style.transform=`translate3d(${margin?Math.max(margin,Math.min(size.width-margin,px)):px}px,${(1-v.y)/2*size.height}px,0)`}
    pin(tags.bubble,you.x,you.y+1.98,you.z,Math.min(112,size.width*.3));pin(tags.grab,you.x,you.y+1.28,you.z)
    if(tags.plane&&s.flight.current)pin(tags.plane,s.flight.current.x,s.flight.current.y,s.flight.current.z)
  })
  return <>
    <hemisphereLight args={['#c9b6ff','#ff9d6c',1.15]}/><ambientLight intensity={.5} color="#ffdcd0"/>
    <directionalLight ref={sun} position={[2.4,5.2,4.6]} intensity={2.1} color="#ffe2c2" castShadow shadow-mapSize={[1024,1024]} shadow-bias={-.0006} shadow-normalBias={.03} shadow-radius={5}><orthographicCamera attach="shadow-camera" args={[-3.2,3.2,3.2,-2,.5,14]}/></directionalLight>
    <directionalLight position={[-4,3,-3.5]} intensity={1.7} color="#9aa6ff"/><pointLight position={[2.8,.8,-.8]} intensity={5} color="#ff9b45" distance={5}/>
  </>
}
export default function Scene({s,data,badge,youBadge,front,plate:left,held,dpr,onReady,paused}:{s:Shared,data:Gift,badge:Badge|'',youBadge:Badge|'',front:Carry,held:Carry,plate:Carry[],dpr:[number,number],onReady:()=>void,paused:boolean}){
  return <Canvas shadows="soft" dpr={dpr} frameloop={paused?'demand':'always'} gl={{alpha:true,antialias:true,powerPreference:'high-performance'}} camera={{fov:27,near:.5,far:40,position:[0,2,9]}} onCreated={onReady} aria-hidden="true">
    <Director s={s}/>
    <mesh rotation-x={-Math.PI/2} receiveShadow><planeGeometry args={[14,9]}/><shadowMaterial color="#3d0f2c" opacity={.34}/></mesh>
    <Chair/>
    {left.map((f,i)=>f&&<group key={f} position={[seat.x-.28+i*.5,.01,.62+i*.08]} scale={1.05}><Dish food={f} empty/></group>)}
    <Doll data={data} index={0} actor={s.them} badge={badge} front={held&&<group scale={1.05}><Dish food={held}/></group>}/>
    <Doll data={data} index={1} actor={s.you} badge={youBadge} front={front&&<group scale={1.15}><Dish food={front}/></group>}/>
    <Plane flight={s.flight}/>
  </Canvas>
}
