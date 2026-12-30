import {MakeYours} from '../MakeYours'
import { useCallback, useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Volume2, VolumeX } from 'lucide-react'
import { fetchCardFromServer } from '../../utils/codec'
import { createSound } from '../../utils/sfx'
import { haptic } from '../../utils/haptics'
import { Scene, Mascot, type Mood } from './Art'
import { Envelope } from './Envelope'
import { Pages } from './Pages'
import { defaults, type KhatData } from './model'
import '../tokens.css'
import './khat.css'

export type Feedback = (sound:Parameters<ReturnType<typeof createSound>['play']>[0], vibration?:Parameters<typeof haptic>[0], heat?:number)=>void
const previewPages = ['Envelope','Letter','Letter continued','Photos','Chits & ink','Wishes','Memory','Promise','Last note']
const hints=['A khat for you!','Keep reading…','Aur bhi hai!','Tap a photo!','There are secrets in here','Make a wish ✦','My favourite bit','Pakka?','One last thing…']
const moods:Mood[]=['smile','smile','wink','wow','wink','sleepy','love','smile','wow']
export function Reader({data,preview=false}:{data:KhatData,preview?:boolean}){
  const [sound]=useState(()=>createSound())
  const [on,toggle]=useState(false)
  const [page,turn]=useState(0)
  useEffect(()=>()=>sound.close(),[sound])
  const [reaction,react]=useState<{hint:string,mood:Mood}>()
  // Stable identities keep the envelope and lemon-ink timers from restarting mid-gesture.
  const feel=useCallback<Feedback>((cue,vibration,heat)=>{sound.play(cue,heat);haptic(vibration)},[sound])
  const say=useCallback((hint:string,mood:Mood='wow')=>react({hint,mood}),[])
  const go=useCallback((n:number)=>{turn(n);react(undefined)},[])
  const open=useCallback(()=>go(1),[go])
  return <section className="sp-gift khat" data-haptics="custom" onPointerMove={event=>{
    if (event.pointerType !== 'mouse') return
    const bounds=event.currentTarget.getBoundingClientRect()
    event.currentTarget.style.setProperty('--drift', ((event.clientX-bounds.left)/bounds.width-.5)*16+'px')
  }}>
    <Scene blanket={data.blanket}/>
    {preview && <select className="preview-pages" aria-label="Preview page" value={page}
      onChange={e=>{go(Number(e.target.value));feel('paper')}}>
      {previewPages.map((name,i)=><option key={name} value={i}>{i ? i+' · ' : ''}{name}</option>)}
    </select>}
    {!on && !page && <button className="music-hint" onClick={()=>toggle(sound.toggle())}>Turn your sound on ♪</button>}
    <button className="speaker" aria-label={on?'Mute sounds':'Enable sounds'} aria-pressed={on} onClick={()=>toggle(sound.toggle())}>{on?<Volume2/>:<VolumeX/>}</button>
    {page===0?<Envelope data={data} feel={feel} open={open} say={say}/>:<Pages data={data} feel={feel} page={page} turn={go} preview={preview} say={say}/>}
    <Mascot key={page} hint={reaction?.hint||hints[page]} mood={reaction?.mood||moods[page]} pet={()=>feel('pop','pop')}/>
    <small className="postbrand">smoochpage.store</small>
  </section>
}
export default function Khat(){
  const id=new URLSearchParams(useLocation().hash.slice(1)).get('c')
  const [result,set]=useState<{id:string,data?:KhatData}>()
  useEffect(()=>{
    if(!id)return
    let active=true
    void fetchCardFromServer(id,'thanks').then(card=>{
      if (!active) return
      set({id,data:card?.thanks})
      if (card?.thanks) {
        void fetch('/api/account.php?action=record_visit', {
          method:'POST', headers:{'Content-Type':'application/json'},
          body:JSON.stringify({card_id:id,event_type:'visit'})
        }).catch(()=>{})
      }
    })
    return ()=>{active=false}
  },[id])
  if(id && (result?.id!==id || !result.data)) return <main className="sp-gift khat">{result?.id===id?'Couldn’t open this khat. Check the link and try again.':'Collecting your post…'}</main>
  return <><Reader key={id} data={id?result!.data!:defaults}/>{!id&&<MakeYours to="/special/create/thank-you" product="thank-you-khat"/>}</>
}
