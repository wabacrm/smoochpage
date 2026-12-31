import {createContext,useCallback,useContext,useEffect,useRef,useState,type CSSProperties,type ReactNode} from 'react'
import {createPortal} from 'react-dom'
import {ArrowDown} from 'lucide-react'
import type {Cue} from '../../utils/sfx'
import type {haptic} from '../../utils/haptics'
import type {Shot,Story} from './model'
import {Sky} from './Sky'

export type Buzz=Parameters<typeof haptic>[0]
export type Mood='happy'|'wave'|'sit'|'look'|'sleep'|'shock'|'smug'|'love'
export type Stage={d:Story,shots:Shot[],feel:(cue:Cue,buzz?:Buzz)=>void,calm:boolean,keep:Kept,preview:boolean,demo:boolean,restart:()=>void,midnight:()=>void,tune:(t:'party'|'harp')=>void,layer:HTMLElement|null}
/** Things made along the way that turn up again at the end. */
export type Kept={light?:string,answers:string[],likes:number}
export const StageContext=createContext<Stage|null>(null)
export const useStage=()=>useContext(StageContext)!

export function Owl({mood='sit',onClick,className='',style}:{mood?:Mood,onClick?:()=>void,className?:string,style?:CSSProperties}){
  const {feel}=useStage(),[hop,set]=useState(0)
  return <button type="button" className={'ny-owl '+className} style={style} aria-label="The owl" onClick={()=>{set(hop+1);feel('giggle','pop');onClick?.()}}><img key={mood+hop} src={'/assets/new-year/owl-'+mood+'.webp'} alt="" width="288" height="360" draggable={false}/></button>
}
export type SceneProps={next:()=>void,last:boolean}
type Shell={id:string,title:ReactNode,say:ReactNode,mood?:Mood,tone:string,done:boolean,pill?:ReactNode,next:string,onNext:()=>void,last:boolean,side?:'l'|'r',children:ReactNode,help?:()=>void,helpText?:string,light?:boolean}
/** One stop on the way to midnight: a string of lights, a title, the owl, a game, and the way on. */
export function Scene({id,title,say,mood='sit',tone,done,pill,next,onNext,last,side='l',children,help,helpText='Do it for me',light}:Shell){
  const {feel}=useStage(),[late,set]=useState(false)
  useEffect(()=>{if(!help||done)return;const t=setTimeout(()=>set(true),9000);return()=>clearTimeout(t)},[help,done])
  const right=side==='r'
  return <section className={'ny-scene '+tone+(light?' on-light':'')} id={'ny-'+id} data-done={done||undefined}>
    <svg className={'ny-string '+side} viewBox="0 0 100 400" preserveAspectRatio="none" aria-hidden="true"><path d={right?'M50 0C52 16 99 14 98 60C96 130 100 210 97 320C96 382 52 372 50 400':'M50 0C48 16 1 14 2 60C4 130 0 210 3 320C4 382 48 372 50 400'}/></svg><i className="ny-spark" aria-hidden="true"/>
    <h2>{title}</h2>
    <div className="ny-says"><Owl mood={mood}/><p key={String(typeof say==='string'?say:mood)} role="status">{say}</p></div>
    <div className="ny-play">{children}</div>
    <div className="ny-on">{done?<button type="button" className="ny-next" onClick={()=>{feel('whoosh','tap');onNext()}}>{next}<i><ArrowDown size={17} strokeWidth={3}/></i></button>:<>
      {pill&&<span className="ny-pill">{pill}</span>}{help&&late&&<button type="button" className="ny-link" onClick={()=>{feel('pop','pop');help()}}>{helpText}</button>}</>}</div>
    {last&&<div className="ny-tail"/>}
  </section>
}
/** Runs a callback once the element is on screen. */
export function useSeen(run:()=>void,ready=true){
  const box=useRef<HTMLDivElement>(null),fn=useRef(run),fired=useRef(false)
  useEffect(()=>{fn.current=run})
  useEffect(()=>{if(!ready||!box.current||fired.current)return;const o=new IntersectionObserver(e=>{if(e.some(x=>x.isIntersecting)&&!fired.current){fired.current=true;o.disconnect();fn.current()}},{threshold:.35});o.observe(box.current);return()=>o.disconnect()},[ready])
  return box
}
/** Timers that are cleared when a scene goes away. */
export function useLater(){
  const ids=useRef(new Set<ReturnType<typeof setTimeout>>())
  useEffect(()=>{const all=ids.current;return()=>{all.forEach(clearTimeout);all.clear()}},[])
  return useCallback((ms:number,job:()=>void)=>{const t=setTimeout(()=>{ids.current.delete(t);job()},ms);ids.current.add(t);return t},[])
}
export function useSky(calm:boolean){
  const canvas=useRef<HTMLCanvasElement>(null),[sky]=useState<{now:Sky|null}>(()=>({now:null}))
  useEffect(()=>{const s=new Sky(canvas.current!,calm);sky.now=s;return()=>{s.close();sky.now=null}},[calm,sky])
  return [canvas,sky] as const
}
/** Where a pointer is inside an element, from 0 to 1. */
export function spot(e:{clientX:number,clientY:number},el:Element){const b=el.getBoundingClientRect();return [(e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height] as const}
export const loadImage=(src:string)=>new Promise<HTMLImageElement>((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=src})
/** Fills a box with a picture, the way object-fit: cover does. */
export function cover(c:CanvasRenderingContext2D,i:HTMLImageElement,x:number,y:number,w:number,h:number){const k=Math.max(w/i.naturalWidth,h/i.naturalHeight),sw=w/k,sh=h/k;c.drawImage(i,(i.naturalWidth-sw)/2,(i.naturalHeight-sh)*.36,sw,sh,x,y,w,h)}
export function Face({name,src,size=44}:{name:string,src?:string,size?:number}){return <span className="ny-face" style={{width:size,height:size,fontSize:size*.5}}>{src?<img src={src} alt=""/>:name}</span>}
/** Whether an element is on screen, for loops that should rest when nobody is looking. */
export function useOnScreen<T extends Element>(){
  const box=useRef<T>(null),[state]=useState(()=>({on:false}))
  useEffect(()=>{const o=new IntersectionObserver(e=>{state.on=e[e.length-1].isIntersecting});o.observe(box.current!);return()=>o.disconnect()},[state])
  return [box,state] as const
}
/** Follows one finger until it lifts. */
export function track(e:{pointerId:number,currentTarget:EventTarget},move:(e:PointerEvent)=>void,up?:()=>void){
  const el=e.currentTarget as Element
  try{el.setPointerCapture(e.pointerId)}catch{/* the finger has already gone */}
  const on=(m:Event)=>move(m as PointerEvent),off=()=>{el.removeEventListener('pointermove',on);el.removeEventListener('pointerup',off);el.removeEventListener('pointercancel',off);up?.()}
  el.addEventListener('pointermove',on);el.addEventListener('pointerup',off);el.addEventListener('pointercancel',off)
}
/** Covers the whole gift, for stories and the countdown. */
export function Cover({label,close,children,className=''}:{label:string,close?:()=>void,children:ReactNode,className?:string}){
  const {layer}=useStage(),box=useRef<HTMLDivElement>(null)
  useEffect(()=>{const before=document.activeElement as HTMLElement|null;box.current?.focus({preventScroll:true});return()=>before?.focus?.({preventScroll:true})},[])
  return layer&&createPortal(<div ref={box} className={'ny-cover '+className} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} onKeyDown={e=>{if(e.key==='Escape')close?.()}}>{children}</div>,layer)
}
