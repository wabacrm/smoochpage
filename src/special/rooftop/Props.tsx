import {useEffect,useRef,useState} from 'react'
import {Cat,Wax} from '../khat/Art'
import type {Cue} from '../../utils/sfx'
import type {Food} from './Scene'

const glyphs:Record<string,string[]>={
  S:['01111','10000','10000','01110','00001','00001','11110'],
  O:['01110','10001','10001','10001','10001','10001','01110'],
  R:['11110','10001','10001','11110','10100','10010','10001'],
  Y:['10001','10001','01010','00100','00100','00100','00100']
}
export function Bulbs({lit}:{lit:number}){
  return <svg className="bulbs" viewBox="-6 -6 360 84" aria-label={lit>4?'Sorry, spelled out in lights':undefined} role={lit>4?'img':undefined} aria-hidden={lit>4?undefined:true}>
    {[...'SORRY'].map((letter,i)=><g key={i} className={i<lit?'on':''}>{glyphs[letter].flatMap((row,y)=>[...row].map((bit,x)=>bit==='1'&&<g key={x+'/'+y} style={{animationDelay:(x*3+y*5+i)%9*.23+'s'}}><circle className="halo" cx={i*73+x*13} cy={y*12} r="9"/><circle cx={i*73+x*13} cy={y*12} r="4.1"/></g>))}</g>)}
  </svg>
}
export function Garland({photos,onPick,seen}:{photos:(string|null)[]|null,onPick:(i:number)=>void,seen:number}){
  const y=(x:number)=>4*x*(1-x)
  return <div className="garland">
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0Q50 200 100 0"/></svg>
    {Array.from({length:15},(_,i)=>{const x=(i+.5)/15;return <i key={i} style={{left:x*100+'%',top:y(x)*100+'%',animationDelay:-i*.61+'s'}}/>})}
    {photos?.map((src,i)=>{const x=(i+1)/(photos.length+1)*.76+.12;return <button key={i} className={i<seen?'seen':''} style={{left:x*100+'%',top:y(x)*100+'%',animationDelay:i*.14+'s'}} aria-label={'Look at memory '+(i+1)} onClick={()=>onPick(i)}><b/>
      <Memory src={src} i={i}/></button>})}
  </div>
}
const scenes=[['#ffd1dc','#f58ca8'],['#c8e6ff','#79a8e0'],['#ffe6b0','#f2ab58'],['#dccdf7','#9f83d3']]
const notes=['The day we met','Our longest call','That one trip','Us, being silly']
export function Memory({src,i,big=false}:{src:string|null,i:number,big?:boolean}){
  return <span className={'memory '+(big?'big':'')}>{src?<img src={src} alt={'Memory '+(i+1)}/>:<span className="drawn" style={{background:`linear-gradient(${scenes[i%4].join()})`}}><Cat mood={(['love','smile','wink','wow'] as const)[i%4]} coat={(['ginger','cream','grey','ginger'] as const)[i%4]} heart={i%2===0}/></span>}{big&&<em>{src?'Remember this one?':notes[i%4]}</em>}</span>
}
export function Joystick({move}:{move:(x:number,z:number)=>void}){
  const [k,set]=useState([0,0]),box=useRef<HTMLDivElement>(null)
  const drag=(e:React.PointerEvent)=>{
    const r=box.current!.getBoundingClientRect()
    let x=(e.clientX-r.left-r.width/2)/(r.width/2.6),y=(e.clientY-r.top-r.height/2)/(r.height/2.6)
    const m=Math.max(1,Math.hypot(x,y));x/=m;y/=m
    set([x,y]);move(x,y)
  }
  const stop=()=>{set([0,0]);move(0,0)}
  useEffect(()=>()=>move(0,0),[move])
  return <div ref={box} className="joystick" role="application" aria-label="Walk away. Drag, or use the arrow keys." onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);drag(e)}} onPointerMove={e=>{if(e.buttons)drag(e)}} onPointerUp={stop} onPointerCancel={stop}>
    <s>⌃</s><s>›</s><s>⌄</s><s>‹</s><i style={{transform:`translate(${k[0]*34}px,${k[1]*34}px)`}}><Cat mood="cry" heart={false}/></i></div>
}
export function Door({to,from,opening,open,sound}:{to:string,from:string,opening:boolean,open:()=>void,sound:React.ReactNode}){
  return <div className={'knock '+(opening?'opening':'')}>
    <div className="rain" aria-hidden="true">{Array.from({length:26},(_,i)=><i key={i} style={{left:i*41%100+'%',animationDelay:-(i*37%100)/71+'s',animationDuration:.75+i%4*.13+'s'}}/>)}</div>
    <div className="sky-clouds" aria-hidden="true">{[0,1,2].map(i=><Cloud key={i}/>)}<u/></div>
    <div className="doorway">
      <div className="grump"><Cloud face/>{[0,1,2,3,4].map(i=><i key={i} style={{left:26+i*12+'%',animationDelay:-i*.27+'s'}}/>)}</div>
      <div className="glow"/>
      <svg className="frame" viewBox="0 0 200 300" aria-hidden="true"><path d="M0 300V28Q0 0 28 0H172Q200 0 200 28V300H180V34Q180 20 166 20H34Q20 20 20 34V300Z" fill="#7b3d2c"/><path d="M6 300V30Q6 6 30 6H170Q194 6 194 30V300" fill="none" stroke="#a65d3f" strokeWidth="3"/></svg>
      <div className="leaf"><svg viewBox="0 0 160 280" aria-hidden="true">
        <defs><linearGradient id="roof-wood" x2="0" y2="1"><stop stopColor="#c97b4b"/><stop offset="1" stopColor="#9c5234"/></linearGradient></defs>
        <rect width="160" height="280" rx="14" fill="url(#roof-wood)"/>
        {[18,41,66,93,117,140].map((x,i)=><path key={x} d={`M${x} 0q${i%2?4:-4} 60 0 130t0 150`} stroke="#7e3d28" strokeWidth="1.4" fill="none" opacity=".4"/>)}
        <rect x="16" y="18" width="128" height="104" rx="13" fill="#b96a40" stroke="#80402a" strokeWidth="4"/><rect x="16" y="142" width="128" height="122" rx="13" fill="#b96a40" stroke="#80402a" strokeWidth="4"/>
        <g className="face" stroke="#4a1f22" strokeWidth="7" strokeLinecap="round" fill="none"><path d="M38 52L66 64M122 52L94 64"/><path d="M62 104Q80 88 98 104"/><circle cx="56" cy="76" r="5.500" fill="#4a1f22"/><circle cx="104" cy="76" r="5.500" fill="#4a1f22"/></g>
        <path d="M117 28l5 7 8-3-3 8 7 5-8 2 0 8-6-6-7 4 2-8-7-5 8-2z" fill="#ef4460" opacity=".9"/>
        <circle cx="137" cy="150" r="9" fill="#f5c45c" stroke="#8c5421" strokeWidth="3"/><circle cx="134" cy="147" r="2.500" fill="#fff3c4"/></svg>
        <span className="hanger"><b/>DO<br/>NOT<br/>DISTURB</span></div>
      <span className="slip">sorry ♡</span>
      <span className="thud" aria-hidden="true"><b>knock</b><b>knock</b><b>knock</b></span>
    </div>
    <small>⚡ Gussa zone ⚡</small><p>Someone is knocking on your door…</p><h1>{to}</h1><p>{from} is outside, saying sorry.</p>
    <button className="spring" disabled={opening} onClick={open}>Fine, open the door</button>{sound}
  </div>
}
function Cloud({face=false}:{face?:boolean}){
  return <svg className="cloud" viewBox="0 0 120 66" aria-hidden="true"><path d="M30 62C6 62 4 34 26 32 26 8 58 2 68 20 88 10 104 26 98 38 118 40 116 62 98 62Z" fill={face?'#9d98c4':'#4c4272'}/>{face&&<><path d="M30 60C16 60 10 50 14 43Q30 56 60 54T110 48Q112 60 98 62Z" fill="#7f79ab"/><g stroke="#3b2f5c" strokeWidth="4" strokeLinecap="round" fill="none"><path d="M42 32L52 37M78 32L68 37M53 51Q60 45 67 51"/><path d="M48 41v2M72 41v2"/></g></>}</svg>
}
export function FoodIcon({food}:{food:Food}){
  return <svg className="food-icon" viewBox="0 0 48 34" aria-hidden="true"><ellipse cx="24" cy="27" rx="22" ry="6" fill="#fff" stroke="#d8a3a8" strokeWidth="1.500"/>
    {food==='golgappe'&&[[13,20],[24,16],[35,20],[19,23],[29,23]].map(([x,y],i)=><g key={i}><circle cx={x} cy={y} r="7" fill="#e9ab52" stroke="#b5752c"/><ellipse cx={x} cy={y-4} rx="3.500" ry="2" fill="#628d38"/></g>)}
    {food==='momos'&&[[12,21],[36,21],[24,18],[18,24],[30,24]].map(([x,y],i)=><g key={i}><path d={`M${x-8} ${y+3}Q${x-7} ${y-6} ${x} ${y-9}Q${x+7} ${y-6} ${x+8} ${y+3}Z`} fill="#fdf1dc" stroke="#c9a77c"/><path d={`M${x} ${y-9}v5M${x-3} ${y-6}l1 4M${x+3} ${y-6}l-1 4`} stroke="#c9a77c"/></g>)}
    {food==='pasta'&&<><path d="M8 25Q10 9 24 9T40 25Z" fill="#f6cd6a" stroke="#c9912f"/><path d="M12 22q6-8 12 0t12 0M14 16q5-6 10 0t10 0" stroke="#d99f3c" fill="none" strokeWidth="2"/><ellipse cx="24" cy="10" rx="8" ry="4.500" fill="#d3422c"/><path d="M22 8q4-5 7-2q-2 4-7 2" fill="#4e9b47"/></>}
    {food==='icecream'&&<><path d="M13 18h22l-5 10H18Z" fill="#8bd3e2" stroke="#4da0b4"/><circle cx="17" cy="14" r="6.500" fill="#ff9ab8"/><circle cx="31" cy="14" r="6.500" fill="#fff0c9" stroke="#ecd59b"/><circle cx="24" cy="9" r="6.500" fill="#8b5538"/><circle cx="24" cy="2.500" r="2.500" fill="#e22c45"/></>}
  </svg>
}
export function Thief(){
  return <div className="thief" aria-hidden="true"><svg viewBox="0 0 150 84"><g className="run"><path className="tail" d="M28 40Q6 34 12 12" fill="none" stroke="#ea8f3f" strokeWidth="9" strokeLinecap="round"/>
    {[40,52,86,98].map((x,i)=><path key={x} className={'leg l'+i%2} d={`M${x} 50v20`} stroke={i%2?'#d97b2e':'#ef9a4a'} strokeWidth="9" strokeLinecap="round"/>)}
    <rect x="26" y="28" width="86" height="32" rx="16" fill="#ef9a4a"/><path d="M48 28v12M62 28v14M76 28v12" stroke="#c96b22" strokeWidth="5" strokeLinecap="round"/><path d="M36 58Q70 66 104 56" stroke="#fff0dc" strokeWidth="6" fill="none" strokeLinecap="round"/>
    <path d="M94 22L97 4 110 14Q116 12 122 14L134 4 138 24Q142 46 116 48 92 46 94 22Z" fill="#ef9a4a"/><path d="M99 13l2-3 5 5zM132 13l-2-3-4 5z" fill="#ffb9a4"/><circle cx="108" cy="27" r="3.500" fill="#3a2036"/><circle cx="125" cy="27" r="3.500" fill="#3a2036"/><path d="M104 20l7 3M129 20l-7 3" stroke="#3a2036" strokeWidth="2.500" strokeLinecap="round"/><path d="M116 32l-3 3h6z" fill="#d9606a"/></g></svg><b>No</b></div>
}
export function Neon(){
  return <div className="neon" aria-hidden="true"><svg viewBox="0 0 200 180"><path pathLength="1" d="M100 168C22 116 10 74 26 42C42 12 86 14 100 52C114 14 158 12 174 42C190 74 178 116 100 168"/><path pathLength="1" className="core" d="M100 168C22 116 10 74 26 42C42 12 86 14 100 52C114 14 158 12 174 42C190 74 178 116 100 168"/></svg>
    {Array.from({length:12},(_,i)=><i key={i} style={{left:i*47%100+'%',animationDelay:-i*.43+'s',fontSize:15+i%4*6}}>♥</i>)}</div>
}
export function Envelope({to,done,cue}:{to:string,done:()=>void,cue:(c:Cue)=>void}){
  const [open,set]=useState(false),timer=useRef(0)
  useEffect(()=>()=>clearTimeout(timer.current),[])
  return <div className="sg-overlay"><div className="post"><button className={'roof-envelope '+(open?'open':'')} aria-label={'A letter for '+to+'. Break the seal.'} disabled={open} onClick={()=>{set(true);cue('wax');timer.current=window.setTimeout(()=>cue('paper'),480);window.setTimeout(done,1750)}}>
    <span className="back"/><span className="sheet"><i/><i/><i/></span><span className="pocket"><b>For {to} ♡</b></span><span className="flap"/><span className="seal"><Wax/></span></button>
    <p>{open?'…':'A letter, sealed with love. Tap the seal.'}</p></div></div>
}
