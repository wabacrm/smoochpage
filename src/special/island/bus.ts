import {useEffect,useRef,type MutableRefObject} from 'react'
import {Vector3,type Camera} from 'three'
import {act,type Actor,type Mood,type Pose} from '../Couple'
import type {Cue} from '../../utils/sfx'
import type {Burst} from './kit'
import {facing,locationFor} from './activities'

// The bridge between touch controls and whatever game is running in the world.
export type Bus={
  press:MutableRefObject<()=>void>,hold:MutableRefObject<boolean>,steer:MutableRefObject<number>
  point:MutableRefObject<{x:number,y:number,used:boolean}>
  them:MutableRefObject<Actor>,you:MutableRefObject<Actor>
  sun:MutableRefObject<number>,dusk:MutableRefObject<number>,rain:MutableRefObject<number>,glow:MutableRefObject<number>,jump:MutableRefObject<boolean>,lift:MutableRefObject<number>,turn:MutableRefObject<number>
  confetti:MutableRefObject<Burst|null>,hearts:MutableRefObject<Burst|null>
  say:(text:string)=>void,label:(text:string)=>void,win:(text:string)=>void,meet:(text:string)=>void,cue:(name:Cue,heat?:number)=>void
  later:(fn:()=>void,ms:number)=>void
}
export function pair(bus:Bus,pose:Pose,mood:Mood,other=pose,face=mood){act(bus.them.current,pose,mood);act(bus.you.current,other,face)}
export function useGame(on:boolean,bus:Bus,press:()=>void,start?:()=>void){
  const latest=useRef({press,start})
  useEffect(()=>{latest.current={press,start}})
  useEffect(()=>{
    if(!on)return
    const go=()=>latest.current.press()
    bus.press.current=go
    latest.current.start?.()
    return ()=>{if(bus.press.current===go)bus.press.current=()=>{}}
  },[on,bus])
}
const ray=new Vector3()
// Where the finger points on an upright plane in front of a stop. Before the first touch the aim wanders by itself.
export function aim(bus:Bus,camera:Camera,stop:number,depth:number,time:number,idle:[number,number]):[number,number]{
  const p=bus.point.current
  if(!p.used)return [Math.sin(time*1.25)*idle[0],idle[1]]
  ray.set(p.x,p.y,.5).unproject(camera).sub(camera.position)
  const [x,z]=locationFor(stop),s=Math.sin(facing(stop)),c=Math.cos(facing(stop)),dx=camera.position.x-x,dz=camera.position.z-z
  const k=(depth-dx*s-dz*c)/(ray.x*s+ray.z*c)
  return [dx*c-dz*s+(ray.x*c-ray.z*s)*k+Math.sin(time*2.3)*.07,camera.position.y+ray.y*k+Math.cos(time*1.9)*.05]
}
