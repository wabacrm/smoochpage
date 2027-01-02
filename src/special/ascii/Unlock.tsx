import {useState} from 'react'
import {useAuth} from '../../lib/auth'
import {phoneOf} from '../handoff'
/** Making and previewing is free. This pays for one artwork, then the save buttons take its place. */
export function Unlock({ready,again,what,price,email:known,phone:dialled,note:news='',hold,buy}:{ready:boolean,again:boolean,what:string,price:number,email?:string,phone?:string,note?:string,hold?:boolean,buy:(email:string,phone:string)=>Promise<boolean>}){
  const {user}=useAuth(),[typed,type]=useState<string>(),[sure,agree]=useState(false),[busy,wait]=useState(false),[said,say]=useState<string>(),[number,dial]=useState(dialled??''),note=said??news
  const email=typed??known??user?.email??''
  async function pay(){
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()))return say('Check your email address. We send your link there.')
    const phone=phoneOf(number);if(phone===null)return say('Check your phone number, or leave it empty.')
    wait(true);say('')
    try{if(!await buy(email.trim(),phone))say('Not paid yet. Your artwork is still here whenever you’re ready.')}catch(e){say((e as Error).message)}finally{wait(false)}
  }
  if(!ready)return <p className="as-price"><b>₹{price}</b> to save yours. Trying it with your own {what} is free.</p>
  return <div className="as-pay">
    <p>{again&&'This is a new artwork, so it needs its own payment. '}Happy with it? Pay once to take the NOT PAID stamp off, then save the video and the picture in every shape and style.</p>
    <label>Your email<input type="email" autoComplete="email" inputMode="email" maxLength={190} placeholder="you@example.com" value={email} onChange={e=>{type(e.target.value);say('')}}/></label>
    <label>Your phone number (optional)<input type="tel" autoComplete="tel" inputMode="tel" maxLength={20} placeholder="98765 43210" value={number} onChange={e=>{dial(e.target.value);say('')}}/></label>
    <label className="tick"><input type="checkbox" checked={sure} onChange={()=>agree(!sure)}/><span>I’ve checked the {what} and names. This payment covers this artwork and one change to it. I agree to the <a href="/terms" target="_blank" rel="noreferrer">Terms</a> and <a href="/privacy-policy" target="_blank" rel="noreferrer">Privacy policy</a>.</span></label>
    <button className="spring" disabled={!sure||busy||hold} onClick={()=>void pay()}>{busy?'Opening payment…':`Pay ₹${price} & save it`}</button>
    <p role="status">{note}</p>
  </div>
}
