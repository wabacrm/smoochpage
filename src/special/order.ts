import {useCallback,useEffect,useRef,useState} from 'react'
import {loadRazorpayScript} from '../utils/payment'
import {trackConfirmedPurchase} from '../utils/analytics'
import {fullPage,outcomeOf,pageFields} from './handoff'
import type {Product} from './prices'

/** What this browser remembers about a gift it has saved online. The server decides whether it is paid. */
export type Saved={id:string,token:string,amount:number,stamp:string,email?:string,url?:string,emailed?:boolean,versions?:string[]
  phone?:string,coupon?:string,to?:string,from?:string
  /** A payment started on Razorpay's own page, to count once it turns out paid. */
  due?:{order:string,amount:number,label:string}
  /** An earlier paid artwork, put back if this payment doesn't happen. */
  prior?:Saved}
type Extras={coupon?:string,phone?:string,prior?:Saved|null}
type Status={status:'draft'|'paid'|'refunded',product:string,amount:number|null,url?:string,email?:string,email_sent?:boolean,to?:string,from?:string,versions?:string[]}
export class CheckoutError extends Error{code:string;constructor(message:string,code=''){super(message);this.code=code}}

export async function call<T>(action:string,body:object,patience=30000):Promise<T>{
  const stop=new AbortController(),timer=setTimeout(()=>stop.abort(),patience)
  try{
    const r=await fetch('/api/special-checkout.php?action='+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:stop.signal})
    const d=await r.json().catch(()=>null) as (T&{ok?:boolean,error?:string,code?:string})|null
    if(!r.ok||!d||d.ok===false)throw new CheckoutError(d?.error||'Something went wrong. Please try again.',d?.code)
    return d
  }catch(e){throw e instanceof CheckoutError?e:new CheckoutError('We couldn’t reach SmoochPage. Check your connection and try again.','offline')}
  finally{clearTimeout(timer)}
}
/** Rupees as people write them: 99, or 49.50. */
export const rupees=(paise:number)=>paise%100?(paise/100).toFixed(2):String(paise/100)
/** A short fingerprint, only used to notice that a gift has changed since it was saved. */
export function stampOf(value:unknown){
  const s=JSON.stringify(value);let a=0xdeadbeef,b=0x41c6ce57
  for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677)}
  return (a>>>0).toString(36)+(b>>>0).toString(36)+s.length.toString(36)
}
const place=(key:string)=>'smoochpage-order:'+key
function recall(key:string):Saved|null{try{const v=JSON.parse(localStorage.getItem(place(key))||'null');return v&&typeof v.id==='string'&&typeof v.token==='string'?v:null}catch{return null}}

type Razorpay=new(options:Record<string,unknown>)=>{open:()=>void}
/** Leaves for Razorpay's full page. */
function leave(fields:Record<string,string>){
  const form=document.createElement('form');form.method='POST';form.action='https://api.razorpay.com/v1/checkout/embedded';form.hidden=true
  for(const [name,value] of Object.entries(fields)){const i=document.createElement('input');i.type='hidden';i.name=name;i.value=value;form.append(i)}
  document.body.append(form);form.submit();form.remove()
}
/** `handoff` is a gift saved in another browser and paid for in this one. */
export function useOrder(key:Product|'handoff'){
  const [saved,put]=useState(()=>recall(key)),now=useRef(saved)
  /** Set when the maker has just come back from Razorpay's page. `settled` turns true once the server has been asked. */
  const [returned]=useState(()=>outcomeOf(location.search)),[settled,settle]=useState(!returned)
  const keep=useCallback((next:Saved|null)=>{
    now.current=next;put(next)
    try{if(next)localStorage.setItem(place(key),JSON.stringify(next));else localStorage.removeItem(place(key))}catch{/* private browsing: it lasts as long as the page */}
  },[key])
  /** Asks the server, so a payment that finished after the window closed still turns up here. */
  const check=useCallback(async()=>{
    const s=now.current;if(!s)return null
    try{
      const r=await call<Status>('status',{id:s.id,token:s.token})
      if(now.current?.id!==s.id)return null
      if(r.status==='refunded')keep(null)
      else if(r.status==='paid'){
        const {due,prior:_,...rest}=now.current
        keep({...rest,url:r.url,email:r.email,emailed:r.email_sent,versions:r.versions})
        if(due)void trackConfirmedPurchase({transactionId:due.order,value:due.amount/100,currency:'INR',contentName:due.label})
      }
      return r
    }catch(e){if((e as CheckoutError).code==='gift_not_found'&&now.current?.id===s.id)keep(null);return null}
  },[keep])
  const latest=useCallback(()=>now.current,[])
  useEffect(()=>{
    let on=true
    void (async()=>{
      if(returned)history.replaceState(history.state,'',location.pathname+location.hash)
      await check()
      for(let i=0;returned==='done'&&on&&i<4&&now.current&&!now.current.url;i++){await new Promise(r=>setTimeout(r,2000));if(on)await check()}
      if(!on)return
      if(returned&&returned!=='done'&&now.current?.prior)keep(now.current.prior)
      settle(true)
    })()
    return()=>{on=false}
  },[check,keep,returned])

  async function save(body:object,stamp:string):Promise<Saved>{
    const old=now.current&&!now.current.url?now.current:null
    const send=(more:object)=>call<{id:string,token:string,amount:number}>('save',{...body,...more},90000)
    let r
    try{r=await send(old?{id:old.id,token:old.token}:{})}
    catch(e){
      const code=(e as CheckoutError).code
      if(code==='gift_live'){await check();throw e}
      if(!old||code!=='gift_not_found'&&code!=='gift_mismatch')throw e
      r=await send({})
    }
    const next={id:r.id,token:r.token,amount:r.amount,stamp,email:old?.email,phone:old?.phone,due:old?.due}
    keep(next);return next
  }
  /** Opens Razorpay: its pop-up, or its full page inside Instagram's browser on Android. Resolves true once the gift is live, false if the maker closed the window. */
  async function pay(s:Saved,email:string,name:string,{coupon='',phone='',prior}:Extras={}):Promise<boolean>{
    const wholePage=fullPage(navigator.userAgent)
    const [ready,o]=await Promise.all([wholePage||loadRazorpayScript(),call<{order_id:string,amount:number,currency:string,key_id:string,label:string,email:string}>('create_order',{id:s.id,token:s.token,email,agreed:true,coupon})])
      .catch(async e=>{if((e as CheckoutError).code==='gift_live'){await check();if(now.current?.url)return [true,null] as const}throw e})
    if(!o)return true
    if(wholePage){
      keep({...s,email:o.email,phone,coupon,prior:prior??undefined,due:{order:o.order_id,amount:o.amount,label:o.label}})
      return new Promise((done,fail)=>{
        // The page normally goes away here. It is still around if the maker presses Back, or if Razorpay never loads.
        const late=setTimeout(()=>{removeEventListener('pageshow',again);fail(new CheckoutError('The payment page didn’t open. Check your connection and try again.'))},25000)
        function again(e:PageTransitionEvent){if(e.persisted){clearTimeout(late);removeEventListener('pageshow',again);void check().then(r=>done(r?.status==='paid'))}}
        addEventListener('pageshow',again)
        leave(pageFields(o,name,phone,location.origin,location.pathname.replace(/\/+$/,'')))
      })
    }
    const Checkout=(window as unknown as {Razorpay?:Razorpay}).Razorpay
    if(!ready||!Checkout)throw new CheckoutError('The payment window couldn’t open. Check your connection and try again.')
    keep({...s,email:o.email,phone,coupon})
    return new Promise((done,fail)=>{
      let paid=false
      new Checkout({
        key:o.key_id,amount:o.amount,currency:o.currency,order_id:o.order_id,name:'SmoochPage',description:o.label,
        prefill:{email:o.email,name,...(phone?{contact:phone}:{})},readonly:{email:true},theme:{color:'#c8385a'},
        config:{display:{blocks:{upi:{name:'Pay via UPI / QR',instruments:[{method:'upi'}]}},sequence:['block.upi'],preferences:{show_default_blocks:true}}},
        modal:{ondismiss:()=>{if(!paid)void check().then(r=>done(r?.status==='paid'))}},
        handler:async(answer:object)=>{
          paid=true
          try{
            const r=await call<{url:string,email:string,email_sent:boolean}>('verify',answer,45000)
            keep({...now.current!,url:r.url,email:r.email,emailed:r.email_sent})
          }catch(e){
            // The money has gone through. Razorpay tells our server too, so give that a moment before worrying anyone.
            for(let i=0;i<5&&!now.current?.url;i++){await new Promise(r=>setTimeout(r,2500));await check()}
            if(!now.current?.url){fail(new CheckoutError((e as CheckoutError).code==='offline'?'Your payment is still being confirmed. Please don’t pay again. We’ll email the link to '+o.email+', and it will show here too.':(e as Error).message));return}
          }
          void trackConfirmedPurchase({transactionId:o.order_id,value:o.amount/100,currency:'INR',contentName:o.label})
          done(true)
        }
      }).open()
    })
  }
  return {saved,returned,settled,keep,latest,check,save,pay}
}
export type Order=ReturnType<typeof useOrder>
