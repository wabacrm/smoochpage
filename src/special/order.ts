import {useCallback,useEffect,useRef,useState} from 'react'
import {loadRazorpayScript} from '../utils/payment'
import {trackConfirmedPurchase} from '../utils/analytics'
import type {Product} from './prices'

/** What this browser remembers about a gift it has saved online. The server decides whether it is paid. */
export type Saved={id:string,token:string,amount:number,stamp:string,email?:string,url?:string,emailed?:boolean,versions?:string[]}
type Status={status:'draft'|'paid'|'refunded',amount:number|null,url?:string,email?:string,email_sent?:boolean,to?:string,from?:string,versions?:string[]}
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
export function useOrder(key:Product){
  const [saved,put]=useState(()=>recall(key)),now=useRef(saved)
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
      else if(r.status==='paid')keep({...now.current,url:r.url,email:r.email,emailed:r.email_sent,versions:r.versions})
      return r
    }catch(e){if((e as CheckoutError).code==='gift_not_found'&&now.current?.id===s.id)keep(null);return null}
  },[keep])
  const latest=useCallback(()=>now.current,[])
  useEffect(()=>{void check()},[check])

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
    const next={id:r.id,token:r.token,amount:r.amount,stamp,email:old?.email}
    keep(next);return next
  }
  /** Opens Razorpay. Resolves true once the gift is live, false if the maker closed the window. */
  async function pay(s:Saved,email:string,name:string,coupon=''):Promise<boolean>{
    const [ready,o]=await Promise.all([loadRazorpayScript(),call<{order_id:string,amount:number,currency:string,key_id:string,label:string,email:string}>('create_order',{id:s.id,token:s.token,email,agreed:true,coupon})])
      .catch(async e=>{if((e as CheckoutError).code==='gift_live'){await check();if(now.current?.url)return [true,null] as const}throw e})
    if(!o)return true
    const Checkout=(window as unknown as {Razorpay?:Razorpay}).Razorpay
    if(!ready||!Checkout)throw new CheckoutError('The payment window couldn’t open. Check your connection and try again.')
    keep({...s,email:o.email})
    return new Promise((done,fail)=>{
      let paid=false
      new Checkout({
        key:o.key_id,amount:o.amount,currency:o.currency,order_id:o.order_id,name:'SmoochPage',description:o.label,
        prefill:{email:o.email,name},readonly:{email:true},theme:{color:'#c8385a'},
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
  return {saved,keep,latest,check,save,pay}
}
export type Order=ReturnType<typeof useOrder>
