import {useMemo,useRef,useLayoutEffect,useSyncExternalStore,type ReactNode} from 'react'
import {useFrame} from '@react-three/fiber'
import {BufferAttribute,CanvasTexture,Color,ConeGeometry,CylinderGeometry,DoubleSide,ExtrudeGeometry,InstancedMesh,Matrix4,Object3D,PlaneGeometry,Shape,SphereGeometry,SRGBColorSpace,TorusGeometry,BufferGeometry,type Group} from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

export type V3=[number,number,number]
// shape, position, size, colour, rotation, and one shape-specific extra
export type Part=[kind:'box'|'can'|'ball'|'cone'|'ring'|'heart'|'star'|'leaf',at:V3,size:V3,color:string,turn?:V3,extra?:number]
export const heartShape=()=>{const s=new Shape();s.moveTo(0,-.9);s.bezierCurveTo(-1.6,.2,-1.15,1.2,-.5,1.1);s.bezierCurveTo(-.15,1.05,0,.75,0,.55);s.bezierCurveTo(0,.75,.15,1.05,.5,1.1);s.bezierCurveTo(1.15,1.2,1.6,.2,0,-.9);return s}
const starShape=()=>{const s=new Shape();for(let i=0;i<=10;i++){const a=i*Math.PI/5,r=i%2?.45:1;s[i?'lineTo':'moveTo'](Math.sin(a)*r,Math.cos(a)*r)}return s}
// A folded palm frond: x is its width, y its length, z how far the tip droops.
function frond(w:number,l:number,droop:number,tooth=.22){
  const n=7,pos:number[]=[],idx:number[]=[]
  for(let i=0;i<=n;i++){const u=i/n,b=w*Math.sin(Math.PI*Math.min(1,.14+u*.86))**.75*(i%2?1:1-tooth),y=.34*l*Math.sin(u*1.9)*.55-droop*u*u,z=u*l*(1-.12*u);pos.push(-b,y-b*.42,z,0,y,z,b,y-b*.42,z);if(i<n){const k=i*3;idx.push(k,k+3,k+1,k+1,k+3,k+4,k+1,k+4,k+2,k+2,k+4,k+5)}}
  const g=new BufferGeometry();g.setAttribute('position',new BufferAttribute(new Float32Array(pos),3));g.setIndex(idx);const flat=g.toNonIndexed();flat.computeVertexNormals();flat.setAttribute('uv',new BufferAttribute(new Float32Array(flat.attributes.position.count*2),2));return flat
}
const puff={depth:.3,bevelEnabled:true,bevelSize:.12,bevelThickness:.14,bevelSegments:3,curveSegments:10}
// Anything closer to the lens than "cut" and in the middle of the view dissolves, so nothing ever hides the couple.
export const veil={cut:{value:0}}
export function clear(shader:{uniforms:Record<string,{value:unknown}>,vertexShader:string,fragmentShader:string}){
  shader.uniforms.cut=veil.cut
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 seen;').replace('#include <project_vertex>','#include <project_vertex>\nseen=-mvPosition.xyz;')
  shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n#ifdef USE_COLOR\ntotalEmissiveRadiance*=vec3(vColor);\n#endif').replace('#include <common>','#include <common>\nuniform float cut;varying vec3 seen;').replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
  {float d=seen.z,r=length(seen.xy);if(d<cut){float open=(1.-smoothstep(.9,1.5,r/(.35+d*.22)))*smoothstep(0.,.7,cut-d);open=max(open,1.-smoothstep(1.,2.2,d));if(fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))<open)discard;}}`)
}
const helper=new Object3D()
function solid([kind,at,size,color,turn=[0,0,0],extra]:Part,coarse=false){
  const [x,y,z]=size,big=Math.max(x,y,z)*(coarse?.45:1)
  // detail follows size: a bead does not need the mesh of a balloon
  const [u,v]=big<.05?[6,4]:big<.1?[8,6]:big<.22?[11,8]:big<.5?[15,11]:[22,15]
  let g:BufferGeometry=kind==='box'?new RoundedBoxGeometry(x,y,z,big<.35?1:2,Math.min(x,y,z)*.22):kind==='can'?new CylinderGeometry(extra??x,x,y,x<.06?8:x<.2?12:x<.6?18:30):kind==='ball'?new SphereGeometry(1,u,v):kind==='cone'?new ConeGeometry(x,y,extra??(x<.12?9:18)):kind==='leaf'?frond(x,y,z):kind==='ring'?new TorusGeometry(x,y,y<.03?5:7,x<.3?18:x<1.5?30:56,extra??Math.PI*2):new ExtrudeGeometry(kind==='heart'?heartShape():starShape(),puff)
  helper.position.set(...at);helper.rotation.set(...turn);helper.scale.set(1,1,1)
  if(kind==='ball'||kind==='heart'||kind==='star')helper.scale.set(x,y,z)
  if(kind==='can'&&z&&z!==x)helper.scale.z=z/x
  helper.updateMatrix()
  if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i))
  g.applyMatrix4(helper.matrix);g.deleteAttribute('uv')
  const c=new Color(color),n=g.attributes.position.count,colors=new Float32Array(n*3)
  for(let i=0;i<n;i++){const k=kind==='leaf'&&i%12<6?.72:1;colors.set([c.r*k,c.g*k,c.b*k],i*3)}
  g.setAttribute('color',new BufferAttribute(colors,3))
  return g
}
export function fuse(parts:Part[],coarse=false){
  const all=parts.map(p=>solid(p,coarse)),out=mergeGeometries(all)
  all.forEach(g=>g.dispose())
  return out
}
// One draw call per prop, however many pieces it is built from.
export function Prop({parts,glow=0,rough=.72,cast=true,children,...rest}:{parts:Part[],glow?:number,rough?:number,cast?:boolean,children?:ReactNode,position?:V3,rotation?:V3,scale?:number}){
  const key=JSON.stringify(parts)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const shape=useMemo(()=>fuse(parts),[key])
  useLayoutEffect(()=>()=>shape.dispose(),[shape])
  return <mesh geometry={shape} castShadow={cast} receiveShadow {...rest}><meshStandardMaterial onBeforeCompile={clear} vertexColors roughness={rough} emissive="#ffffff" emissiveIntensity={glow}/>{children}</mesh>
}
export function Many({parts,at,glow=0,cast=true,tints,both=false}:{both?:boolean,parts:Part[],at:{p:V3,s?:number|V3,r?:V3}[],glow?:number,cast?:boolean,tints?:string[]}){
  const key=JSON.stringify([parts,at,tints])
  const mesh=useMemo(()=>{
    const shape=fuse(parts,at.length>12),m=new InstancedMesh(shape,undefined,at.length)
    at.forEach(({p,s=1,r=[0,0,0]},i)=>{helper.position.set(...p);helper.rotation.set(...r);if(typeof s==='number')helper.scale.setScalar(s);else helper.scale.set(...s);helper.updateMatrix();m.setMatrixAt(i,helper.matrix);if(tints)m.setColorAt(i,new Color(tints[i%tints.length]))})
    m.computeBoundingSphere();return m
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[key])
  useLayoutEffect(()=>()=>{mesh.geometry.dispose();mesh.dispose()},[mesh])
  return <primitive object={mesh} castShadow={cast} receiveShadow><meshStandardMaterial onBeforeCompile={clear} side={both?DoubleSide:0} attach="material" vertexColors roughness={.72} emissive="#ffffff" emissiveIntensity={glow}/></primitive>
}
export function paint(w:number,h:number,draw:(c:CanvasRenderingContext2D)=>void){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h
  draw(canvas.getContext('2d')!)
  const t=new CanvasTexture(canvas);t.colorSpace=SRGBColorSpace;t.anisotropy=4
  return t
}
// Canvas text never waits for web fonts, so signs repaint once they arrive.
let ready=false,asking=false
// load() resolves with nothing until the font stylesheet itself has arrived, so ask again until it has.
function ask(tries:number){
  Promise.all(['600 62px Fredoka','700 60px Caveat'].map(f=>document.fonts.load(f))).catch(()=>[[]]).then(got=>{
    if(got.every(g=>g.length)){ready=true;waiting.forEach(f=>f())}
    else if(tries<40)window.setTimeout(ask,250,tries+1)
    else asking=false
  })
}
const waiting=new Set<()=>void>()
function fonts(tell:()=>void){
  waiting.add(tell)
  if(!asking&&!ready){asking=true;ask(0)}
  return ()=>{waiting.delete(tell)}
}
export function usePaint(w:number,h:number,draw:(c:CanvasRenderingContext2D)=>void,deps:unknown[]){
  const lettered=useSyncExternalStore(fonts,()=>ready)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const t=useMemo(()=>paint(w,h,draw),[...deps,lettered])
  useLayoutEffect(()=>()=>t.dispose(),[t])
  return t
}
const plane=new PlaneGeometry(1,1)
export function Sign({text,at,size,color='#fff6e2',ink='#a8375d',turn=[0,0,0],font='600 62px Fredoka'}:{text:string,at:V3,size:[number,number],color?:string,ink?:string,turn?:V3,font?:string}){
  const h=Math.round(512*size[1]/size[0])
  const map=usePaint(512,h,c=>{
    if(color){c.fillStyle=color;c.beginPath();c.roundRect(4,4,504,h-8,Math.min(30,h/3));c.fill();c.strokeStyle=ink;c.globalAlpha=.35;c.lineWidth=6;c.stroke();c.globalAlpha=1}
    c.fillStyle=ink;c.font=font;c.textAlign='center';c.textBaseline='middle';c.fillText(text,256,h/2+3,470)
  },[text,color,ink,h,font])
  return <mesh geometry={plane} position={at} rotation={turn} scale={[size[0],size[1],1]}><meshStandardMaterial onBeforeCompile={clear} map={map} transparent alphaTest={.05} roughness={.8} emissive="#fff" emissiveMap={map} emissiveIntensity={.25}/></mesh>
}
// A reusable handful of tumbling pieces: candy, confetti, hearts, embers.
export type Burst={fire:(at:V3,force?:number,up?:number)=>void}
export function Bits({api,kind='confetti',count=70}:{api:React.MutableRefObject<Burst|null>,kind?:'confetti'|'candy'|'heart'|'spark',count?:number}){
  const mesh=useMemo(()=>{
    const shape=fuse([kind==='confetti'?['box',[0,0,0],[.09,.13,.015],'#fff']:kind==='candy'?['ball',[0,0,0],[.075,.06,.06],'#fff']:kind==='heart'?['heart',[0,0,0],[.13,.13,.13],'#fff']:['ball',[0,0,0],[.03,.03,.03],'#fff']])
    const m=new InstancedMesh(shape,undefined,count),tones=kind==='heart'?['#ff4f83','#ff8fb0']:kind==='spark'?['#fff3b0','#ffc34d']:['#ff5a83','#ffc93f','#55d0c4','#a884e6','#ff9a56','#fff']
    for(let i=0;i<count;i++){m.setColorAt(i,new Color(tones[i%tones.length]));m.setMatrixAt(i,new Matrix4().makeScale(0,0,0))}
    m.frustumCulled=false;return m
  },[kind,count])
  const list=useRef(Array.from({length:count},()=>({x:0,y:0,z:0,a:0,b:0,c:0,r:0,life:0})))
  useLayoutEffect(()=>{
    const all=list.current
    api.current={fire(at,force=2.4,up=3.6){all.forEach(o=>{const t=Math.random()*7;const f=Math.random()*force;Object.assign(o,{x:at[0],y:at[1],z:at[2],a:Math.sin(t)*f,b:up*(.4+Math.random()*.8),c:Math.cos(t)*f,r:Math.random()*6,life:2.6+Math.random()*1.6})})}}
    return ()=>{api.current=null;mesh.geometry.dispose();mesh.dispose()}
  },[api,mesh])
  useFrame((_,delta)=>{
    const dt=Math.min(delta,.05);let live=false
    list.current.forEach((o,i)=>{
      if(o.life<=0)return
      live=true;o.life-=dt
      if(kind==='heart'||kind==='spark'){o.b+=(.55-o.b)*dt*2;o.a*=1-dt*1.5;o.c*=1-dt*1.5}
      else{o.b-=(kind==='candy'?9:3.4)*dt;if(kind==='confetti'){o.b=Math.max(-1.1,o.b);o.a+=Math.sin(o.life*7+i)*dt*1.4}}
      o.x+=o.a*dt;o.y+=o.b*dt;o.z+=o.c*dt
      if(o.y<.04&&kind!=='heart'){o.y=.04;o.b*=-.35;o.a*=.6;o.c*=.6}
      helper.position.set(o.x,o.y,o.z);helper.rotation.set(kind==='heart'?0:o.life*5+i,kind==='heart'?Math.sin(o.life*2+i)*.6:o.life*3,o.r)
      if(kind==='heart')helper.rotation.z=0
      helper.scale.setScalar(o.life<=0?0:Math.min(1,o.life*2));helper.updateMatrix();mesh.setMatrixAt(i,helper.matrix)
    })
    mesh.visible=live;if(live)mesh.instanceMatrix.needsUpdate=true
  })
  return <primitive object={mesh}><meshStandardMaterial attach="material" side={DoubleSide} emissive="#fff" emissiveIntensity={.12}/></primitive>
}
export function Spin({speed=.5,axis='y',children,...rest}:{speed?:number,axis?:'x'|'y'|'z',children:ReactNode,position?:V3}){
  const g=useRef<Group>(null)
  useFrame((_,dt)=>{if(g.current)g.current.rotation[axis]+=dt*speed})
  return <group ref={g} {...rest}>{children}</group>
}

// Bold white lettering with a berry outline, floating in the air.
export function Title({text,at,width,turn=0,face=false}:{text:string,at:V3,width:number,turn?:number,face?:boolean}){
  const g=useRef<Group>(null)
  const map=usePaint(1024,200,c=>{c.font='italic 700 112px Fredoka, sans-serif';c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';c.lineWidth=30;c.strokeStyle='#a81e5f';c.strokeText(text,512,104,960);c.fillStyle='#fff';c.fillText(text,512,100,960)},[text])
  useFrame(({camera})=>{if(face&&g.current)g.current.rotation.y=Math.atan2(camera.position.x-at[0],camera.position.z-at[2])})
  return <group ref={g} position={at} rotation-y={turn}>{(face?[0]:[0,Math.PI]).map(r=><mesh key={r} geometry={plane} rotation-y={r} position-z={r?-.01:.01} scale={[width,width*200/1024,1]}><meshBasicMaterial onBeforeCompile={clear} map={map} transparent alphaTest={.1} toneMapped={false}/></mesh>)}</group>
}
