import {useEffect,useRef,useState} from 'react'
import type {Cue} from '../utils/sfx'
// Types itself out; one tap shows the rest.
export function Letter({to,from,text,sign,close,cue,instant}:{to:string,from:string,text:string,sign:string,close:()=>void,cue:(c:Cue)=>void,instant:boolean}){
  const chars=[...text]
  const [n,set]=useState(instant?chars.length:0),box=useRef<HTMLDivElement>(null)
  const done=n>=chars.length
  useEffect(()=>{
    if(done)return
    const last=chars[n-1]
    const id=window.setTimeout(()=>{set(n+1);if(n%3===0)cue('type')},/[.!?]/.test(last||'')?330:last===','?170:34)
    return ()=>clearTimeout(id)
  })
  useEffect(()=>{if(!done&&box.current)box.current.scrollTop=box.current.scrollHeight},[n,done])
  return <div className="sg-overlay"><article className="sg-card roof-letter" onClick={()=>set(chars.length)}>
    <svg className="bow" viewBox="0 0 80 44" aria-hidden="true"><path d="M40 20Q14-6 6 10T40 24Q66-6 74 10T40 24M38 24L26 42M42 24L54 42" fill="#ff9dba" stroke="#c9436c" strokeWidth="3" strokeLinejoin="round"/><circle cx="40" cy="21" r="6" fill="#ee5f8b" stroke="#c9436c" strokeWidth="2.500"/></svg>
    <div className="lines" ref={box}><h2>Dear {to},</h2><p className="sr-letter">{text}</p><p aria-hidden="true">{chars.slice(0,n).join('')}{!done&&<i className="caret"/>}</p>{done&&<strong>{sign}<br/>{from} ♥</strong>}</div>
    {done?<button className="spring" onClick={e=>{e.stopPropagation();close()}}>Close the letter</button>:<small>Tap to read it all at once</small>}
  </article></div>
}
