import {useState} from 'react'
import {useAuth} from '../lib/auth'
import type {Applied} from './Coupon'
import {rupees,type Order} from './order'
import {Sent} from './Sent'
const good=(s:string)=>/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.trim())
/** The last step of every creator: save online, check it, pay once, get the link. */
/** `coupon` is a code that has been applied, `waiting` means one that is still waiting for Apply. */
export function Checkout({order,stamp,price,to,from,body,missing,coupon,waiting}:{order:Order,stamp:string,price:number,to:string,from:string,body:()=>object,missing:()=>string,coupon?:Applied|null,waiting?:boolean}){
  const {user}=useAuth(),{saved}=order
  const [terms,agree]=useState(false),[sure,check]=useState(false),[typed,type]=useState<string>()
  const [busy,wait]=useState(''),[note,say]=useState('')
  const email=typed??saved?.email??user?.email??'',changed=!!saved&&saved.stamp!==stamp
  async function run(label:string,job:()=>Promise<unknown>){
    if(busy)return
    wait(label);say('')
    try{await job()}catch(e){say((e as Error).message)}finally{wait('')}
  }
  const save=()=>{const gap=missing();if(gap)return say(gap);void run('Saving…',async()=>{await order.save(body(),stamp);check(false)})}
  const pay=()=>{if(!good(email))return say('Check your email address. We send the gift’s link there.');if(waiting)return say('Press Apply to use your coupon code, or clear the box.');void run('Opening payment…',async()=>{if(!await order.pay(saved!,email.trim(),from,coupon?.code))say('Not paid yet. Your gift is saved, so you can pay whenever you’re ready.')})}
  if(saved?.url)return <div className="pay">
    <Sent url={saved.url} to={to}/>
    <p>{saved.emailed?<>We’ve emailed this link to <b>{saved.email}</b> too.</>:'Copy the link somewhere safe. Our email to you hasn’t gone out yet.'}</p>
    <p>{changed?'You’ve made changes since. The gift above stays as you paid for it, and these changes can become a new gift.':'It’s live, so it can’t be changed now.'}</p>
    {changed&&<button onClick={()=>{order.keep(null);say('')}}>Start a new gift with these changes</button>}
  </div>
  const agreement=<label><input type="checkbox" checked={terms} onChange={()=>agree(!terms)}/> I agree to the <a href="/terms" target="_blank" rel="noreferrer">Terms</a> and <a href="/privacy-policy" target="_blank" rel="noreferrer">Privacy policy</a>, and I can share these photos.</label>
  return <div className="pay">
    {!saved?<>
      <p>Happy with it? Save online to upload your photos and give the gift its own page.</p>{agreement}
      <button className="spring" disabled={!terms||!!busy} onClick={save}>{busy||'Save online'}</button>
    </>:changed?<>
      <p>You have changes. Save them before you pay or share.</p>
      <button className="spring" disabled={!!busy} onClick={save}>{busy||'Save changes'}</button>
    </>:<>
      <p><b>Saved online ♡</b> Pay once to make it live and get the link to send.</p>
      <label>Your email<input type="email" autoComplete="email" inputMode="email" maxLength={190} placeholder="you@example.com" value={email} onChange={e=>{type(e.target.value);say('')}}/><small className="under">We send the gift’s link here.</small></label>
      <label className="sure"><input type="checkbox" checked={sure} onChange={()=>check(!sure)}/> <b>Check everything first.</b> Once your gift is live it <b>can’t be changed</b>: no edits to names, photos or words. I’ve checked it in the preview.</label>
      <button className="spring" disabled={!sure||!!busy} onClick={pay}>{busy||`Pay ₹${rupees(coupon?.amount??saved.amount)} & make it live`}</button>
    </>}
    <p role="status">{note}</p>
    <small>{saved?'One payment makes this one gift live.':`₹${coupon?rupees(coupon.amount):price} when you’re ready to send it. Making and previewing is free.`} Your draft is kept on this device too.</small>
  </div>
}
