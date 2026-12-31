import {useEffect,useState} from 'react'
import {Link,useLocation} from 'react-router-dom'
import {fetchCardFromServer} from '../../utils/codec'
import {prices} from '../prices'
import {newStory,type Story as Data} from './model'
import {scenes,Story} from './Story'
import '../all.css'
const sample=newStory()
/** With #c=… it is somebody's gift. Without it, the free demo, and ?at=5 opens that at the sixth stop. */
export default function NewYear(){
  const {hash,search}=useLocation(),id=new URLSearchParams(hash.slice(1)).get('c'),[got,set]=useState<{id:string,data?:Data}>()
  useEffect(()=>{
    if(!id)return
    let live=true
    void fetchCardFromServer(id,'nystory').then(card=>{
      if(!live)return
      set({id,data:card?.nystory})
      if(card?.nystory)void fetch('/api/account.php?action=record_visit',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({card_id:id,event_type:'visit'})}).catch(()=>{})
    }).catch(()=>{if(live)set({id})})
    return()=>{live=false}
  },[id])
  if(!id)return <><Story data={sample} demo start={Math.min(scenes.length-1,Math.max(0,Math.floor(Number(new URLSearchParams(search).get('at')))||0))}/><Link className="ny-make" to="/special/create/new-year">Make one · ₹{prices['new-year-story']}</Link></>
  if(got?.id!==id)return <main className="sp-gift ny wait"><p role="status">Hanging the lights…</p></main>
  if(!got.data)return <main className="sp-gift ny wait"><h1>This gift isn’t here</h1><p>Check the link, or ask whoever sent it to send it again.</p><Link className="ny-chip big" to="/special">See all gifts</Link></main>
  return <Story key={id} data={got.data}/>
}
