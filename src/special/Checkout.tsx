import {useEffect,useRef,useState} from 'react'
import {useAuth} from '../lib/auth'
import type {Applied} from './Coupon'
import {inApp,later,news,phoneOf} from './handoff'
import {Elsewhere} from './Elsewhere'
import {rupees,type Order} from './order'
import {Sent} from './Sent'
const good=(s:string)=>/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.trim())
/** The last step of every creator: save online, check it, pay once, get the link. */
/** `away` means the gift was made in another browser. */
/** `coupon` is a code that has been applied, `waiting` means one that is still waiting for Apply. */
export function Checkout({order,stamp,price,to,from,body,missing,coupon,waiting,away}:{order:Order,stamp:string,price:number,to:string,from:string,body:()=>object,missing:()=>string,coupon?:Applied|null,waiting?:boolean,away?:boolean}){
  const {user}=useAuth(),{saved,returned}=order,paidAlready=returned==='done'||returned==='review'
  const [terms,agree]=useState(false),[sure,check]=useState(!!returned),[typed,type]=useState<string>(),[dialled,dial]=useState<string>()
  const [busy,wait]=useState(''),[note,say]=useState(returned?news[returned]:'')
  const email=typed??saved?.email??user?.email??'',phone=dialled??saved?.phone??'',changed=!!saved&&saved.stamp!==stamp
  // Someone back from Razorpay's page shouldn't have to scroll to learn how it went.
  const top=useRef<HTMLDivElement>(null),told=useRef<HTMLParagraphElement>(null)
  useEffect(()=>{if(returned&&order.settled)(told.current??top.current)?.scrollIntoView({block:'center'})},[returned,order.settled])
  async function run(label:string,job:()=>Promise<unknown>){
    if(busy)return
    wait(label);say('')
    try{await job()}catch(e){say((e as Error).message)}finally{wait('')}
  }
  const save=()=>{const gap=missing();if(gap)return say(gap);void run('Saving…',async()=>{await order.save(body(),stamp);check(false)})}
  const pay=()=>{if(!good(email))return say('Check your email address. We send the gift’s link there.');const call=phoneOf(phone);if(call===null)return say('Check your phone number, or leave it empty.');if(waiting)return say('Press Apply to use your coupon code, or clear the box.');void run('Opening payment…',async()=>{if(!await order.pay(saved!,email.trim(),from,{coupon:coupon?.code,phone:call}))say(later)})}
  if(saved?.url)return <div className="pay" ref={top}>
    <Sent url={saved.url} to={to}/>
    <p>{saved.emailed?<>We’ve emailed this link to <b>{saved.email}</b> too.</>:'Copy the link somewhere safe. Our email to you hasn’t gone out yet.'}</p>
    <p>{changed?'You’ve made changes since. The gift above stays as you paid for it, and these changes can become a new gift.':'It’s live, so it can’t be changed now.'}</p>
    {changed&&<button onClick={()=>{order.keep(null);say('')}}>Start a new gift with these changes</button>}
  </div>
  if(!order.settled)return <div className="pay"><p role="status">Checking your payment…</p></div>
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
      <label>Your phone number<input type="tel" autoComplete="tel" inputMode="tel" maxLength={20} placeholder="98765 43210" value={phone} onChange={e=>{dial(e.target.value);say('')}}/><small className="under">Optional. It fills in Razorpay’s form for you.</small></label>
      <label className="sure"><input type="checkbox" checked={sure} onChange={()=>check(!sure)}/> <b>Check everything first.</b> Once your gift is live it <b>can’t be changed</b>: no edits to names, photos or words. I’ve checked it in the preview.</label>
      <button className="spring" disabled={!sure||!!busy||paidAlready} onClick={pay}>{busy||`Pay ₹${rupees(coupon?.amount??saved.amount)} & make it live`}</button>
      {inApp(navigator.userAgent)&&!paidAlready&&<Elsewhere saved={saved} coupon={coupon?.code}/>}
    </>}
    <p role="status" ref={told}>{note}</p>
    <small>{saved?'One payment makes this one gift live.':`₹${coupon?rupees(coupon.amount):price} when you’re ready to send it. Making and previewing is free.`}{!away&&' Your draft is kept on this device too.'}</small>
  </div>
}
