import {useEffect,useRef,useState} from 'react'
import {Canvas,useFrame} from '@react-three/fiber'
import type {Group} from 'three'
import {act,Doll,newActor,type Actor} from './Couple'
import type {Gift} from './gifts'
import {Cat} from './khat/Art'
import {useCreativeCapabilities} from '../creative/deviceTier'
import './dresser.css'

// A little turntable: drag to spin them round, tap one to dress them.
function Stand({data,index,chosen,spin}:{data:Gift,index:number,chosen:boolean,spin:React.RefObject<number>}){
  const actor=useRef<Actor>(newActor({x:index?.62:-.62,yaw:index?-.16:.16}))
  const ring=useRef<Group>(null),old=useRef('')
  const row=data.looks[index].join()
  useEffect(()=>{
    if(!old.current){old.current=row;return}
    if(old.current===row)return
    old.current=row
    const a=actor.current
    act(a,'cheer','laugh');a.kick=2
    const id=window.setTimeout(()=>act(a,'idle','happy'),750)
    return ()=>clearTimeout(id)
  },[row])
  useEffect(()=>{if(chosen){const a=actor.current;act(a,'wave','happy');a.kick=1.5;const id=window.setTimeout(()=>act(a,'idle','happy'),1100);return ()=>clearTimeout(id)}},[chosen])
  useFrame(({clock},dt)=>{
    const a=actor.current
    a.yaw=(index?-.16:.16)+(chosen?spin.current:0);a.y=.09
    if(ring.current)ring.current.scale.setScalar(1+Math.sin(clock.elapsedTime*3)*.02)
    if(Math.abs(spin.current)>Math.PI*2)spin.current%=Math.PI*2
    void dt
  })
  return <group>
    <mesh position={[index?.62:-.62,.045,0]} receiveShadow castShadow><cylinderGeometry args={[.56,.6,.09,48]}/><meshStandardMaterial color={chosen?'#ff9dba':'#fff2e2'} roughness={.6}/></mesh>
    <group ref={ring} position={[index?.62:-.62,.092,0]} rotation-x={-Math.PI/2} visible={chosen}><mesh><ringGeometry args={[.47,.5,48]}/><meshBasicMaterial color="#fff"/></mesh></group>
    <Doll data={data} index={index} actor={actor}/>
  </group>
}
export default function Dresser({data,person,pick}:{data:Gift,person:number,pick:(i:number)=>void}){
  const caps=useCreativeCapabilities()
  const spin=useRef(0),grab=useRef<{x:number,from:number,far:number}|null>(null)
  const [tip,hide]=useState(true)
  useEffect(()=>{spin.current=0},[person])
  return <section className={'sp-gift sg-stage dresser '+data.kind}>
    <div className="names">{[data.to,data.from].map((name,i)=><button key={i} aria-pressed={person===i} onClick={()=>pick(i)}>{name||(i?'You':'Them')}</button>)}</div>
    <div className="turntable" role="group" aria-label="Drag to turn the character" onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);grab.current={x:e.clientX,from:spin.current,far:0}}}
      onPointerMove={e=>{const g=grab.current;if(!g)return;const dx=e.clientX-g.x;g.far=Math.max(g.far,Math.abs(dx));spin.current=g.from+dx*.013;if(g.far>12)hide(false)}}
      onPointerUp={e=>{const g=grab.current;grab.current=null;if(g&&g.far<7){const r=e.currentTarget.getBoundingClientRect();pick(e.clientX>r.left+r.width/2?1:0)}}} onPointerCancel={()=>{grab.current=null}}>
      {caps.webglSupported?<Canvas shadows="soft" dpr={caps.dpr} camera={{position:[0,1.5,8],fov:27}} onCreated={({camera})=>camera.lookAt(0,.98,0)} gl={{alpha:true}}>
        <Fit/><hemisphereLight args={['#fff2f5','#ffb48f',1.5]}/>
        <directionalLight position={[2.5,5,4.5]} intensity={2.2} color="#fff0dc" castShadow shadow-normalBias={.03} shadow-mapSize={[1024,1024]}/><directionalLight position={[-4,3,-3]} intensity={1.4} color="#b9c4ff"/>
        <mesh rotation-x={-Math.PI/2} receiveShadow><planeGeometry args={[14,9]}/><shadowMaterial color="#6b2346" opacity={.2}/></mesh>
        {[0,1].map(i=><Stand key={i} index={i} data={data} chosen={person===i} spin={spin}/>)}
      </Canvas>:<div className="flat"><Cat/><Cat mood="wink"/></div>}
    </div>
    <p>{tip?'Drag to turn · tap to switch':'Looking good!'}</p>
  </section>
}
function Fit(){
  useFrame(({camera,size})=>{const d=Math.max(5.6,6.2/(size.width/size.height)*.98);if(Math.abs(camera.position.z-d)>.01){camera.position.set(0,1.05+d*.07,d);camera.lookAt(0,.98,0)}})
  return null
}
