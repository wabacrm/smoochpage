import {useEffect,useRef,useState} from 'react'
import type {Feedback} from './Khat'
import {Padlock,Photo,Postmark,Stamp,Wax} from './Art'
import type {KhatData} from './model'

function Keypad({data,feel,close,unlock}:{data:KhatData,feel:Feedback,close:()=>void,unlock:()=>void}){
  const ref=useRef<HTMLDialogElement>(null)
  const [digits,set]=useState('')
  const [misses,miss]=useState(0)
  const full=digits.length===4
  const good=full&&digits===data.pin
  useEffect(()=>{ref.current?.showModal()},[])
  useEffect(()=>{
    if(!good)return
    const timer=setTimeout(unlock,820)
    return ()=>clearTimeout(timer)
  },[good,unlock])
  function press(k:string){
    if(good)return
    const next=k==='×'?'':k==='⌫'?digits.slice(0,-1):(full?'':digits)+k
    set(next)
    const done=next.length===4
    if(done&&next!==data.pin)miss(misses+1)
    feel(done?next===data.pin?'lock':'stamp':'key',done?'stamp':'key')
  }
  return <dialog className="paper keypad" aria-label="Unlock your khat" ref={ref} onCancel={close} onKeyDown={e=>{
    if(/^[0-9]$/.test(e.key))press(e.key)
    if(e.key==='Backspace')press('⌫')
  }}>
    <button className="dismiss" aria-label="Close keypad" onClick={close}>×</button>
    <Padlock open={good}/>
    <h2>{good?'Khul gaya!':full?'Ek aur try?':'This khat is sealed'}</h2>
    <p>{good?'Go on, open it ♡':misses>=6?'Six tries! Okay, you’ve earned a peek.':'Four digits open it. The tag has a clue.'}</p>
    <div className="clue"><svg viewBox="0 0 70 60" aria-hidden="true"><path d="M62 47Q30 60 16 34T8 4M62 47Q36 40 26 22T22 2" fill="none" stroke="#7d2434" strokeWidth="3.4" strokeLinecap="round"/></svg>{data.clue||'Ask whoever sent this ♡'}</div>
    <div key={misses} className={'digits '+(good?'correct':misses?'wrong':'')} aria-live="polite">{[0,1,2,3].map(i=><b key={i} className={digits[i]?'on':''}>{digits[i]||''}</b>)}</div>
    <div className="numbers">{[...'123456789×0⌫'].map(k=><button key={k} aria-label={k==='×'?'Clear':k==='⌫'?'Delete':k} onClick={()=>press(k)}>{k}</button>)}</div>
    {misses>=6&&!good&&<button className="peek" onClick={()=>{set(data.pin);feel('lock','stamp')}}>Peek at the code</button>}
  </dialog>
}
export function Envelope({data,feel,open,say}:{data:KhatData,feel:Feedback,open:()=>void,say:(hint:string)=>void}){
  const [back,flip]=useState(false)
  const [pin,show]=useState(false)
  const [cracked,crack]=useState(false)
  useEffect(()=>{
    if(!cracked)return
    const timers=[setTimeout(()=>feel('paper'),560),setTimeout(()=>feel('whoosh'),1080),setTimeout(open,1900)]
    return ()=>timers.forEach(clearTimeout)
  },[cracked,feel,open])
  function unlock(){show(false);crack(true);feel('wax','wax');say('Yay, it’s open!')}
  const small=data.to.length>15||data.from.length>18
  return <div className={'delivery '+(cracked?'crack':'')}>
    <h1>{data.title}</h1><p>I want to tell you something ♡</p>
    <button className={'mail '+(back?'reverse':'')} disabled={cracked} aria-label={back?'Break the seal':'Turn envelope over'} onClick={()=>{
      if(!back){flip(true);feel('paper');say(data.lock?'It’s sealed with a code':'Go on, crack it')}
      else if(data.lock){show(true);feel('key')}
      else unlock()
    }}>
      <div className="front paper" aria-hidden={back}>
        <div className="sender"><small>FROM</small><strong>{data.from}</strong><em>somewhere in {data.year-1}</em></div>
        <Photo src={data.photos[0]} label="you ♡"/>
        <div className="handle">HANDLE WITH<br/>LOVE ♡</div>
        <div className="stamps"><Stamp kind="moon"/><Stamp kind="heart"/></div>
        <Postmark year={data.year-1}/>
        <div className={'address '+(small?'long':'')}><small>TO,</small><strong>{data.to}</strong>
          <span>for my {data.relation==='Myself'?'own heart':data.relation==='Someone Else'?'favourite human':data.relation==='Lover / Partner'?'jaan':data.relation.toLowerCase()}</span>
          <span>c/o the best part of {data.year-1}</span>
          <div className="pincode">PIN {[...String(data.year)].map((n,i)=><b key={i}>{n}</b>)}</div></div>
        <div className="air">✈ BY AIR MAIL<i>par avion</i></div>
      </div>
      <div className="back paper" aria-hidden={!back}><div className="liner"/><div className="slip"><i/><i/><i/></div><div className="pocket"/><div className="flap"><i/><b/></div><div className="satin"/><div className="seal"><i><Wax/></i><i><Wax/></i>{cracked&&Array.from({length:9},(_,i)=><u key={i} style={{rotate:i*40+'deg'}}/>)}</div>{data.lock&&<Padlock open={cracked}/>}</div>
    </button>
    <p className="nudge">{cracked?'Aaram se…':back?data.lock?'It’s locked with a code. Tap the seal':'Tap to crack the seal':'tap to turn it over ↻'}</p>
    {pin&&<Keypad data={data} feel={feel} close={()=>show(false)} unlock={unlock}/>}
  </div>
}
