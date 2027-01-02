// Instagram and Facebook open links in a browser of their own, where Razorpay's pop-up may not appear.
// On Android, paying there happens on Razorpay's full page instead. On an iPhone the pop-up has been seen
// working inside Instagram, so it stays. These are the small rules behind that.

/** Instagram's, Facebook's or Messenger's built-in browser. */
export const inApp=(ua:string)=>/Instagram|FBAN|FBAV|FB_IAB/i.test(ua)
/** Where the full page replaces the pop-up. */
export const fullPage=(ua:string)=>inApp(ua)&&/Android/i.test(ua)
/** A phone number the way Razorpay wants it, '' when the box is empty, or null when it can't be right. */
export function phoneOf(typed:string):string|null{
  const s=typed.trim(),digits=s.replace(/\D/g,'')
  if(!s)return ''
  if(/[^\d\s()+.-]/.test(s))return null
  const local=digits.replace(/^(?:0091|91|0)(?=\d{10}$)/,'')
  if(/^[6-9]\d{9}$/.test(local))return '+91'+local
  return s.startsWith('+')&&!digits.startsWith('91')&&/^[1-9]\d{7,14}$/.test(digits)?'+'+digits:null
}

export const outcomes=['done','failed','cancelled','review','unsure'] as const
export type Outcome=typeof outcomes[number]
/** How the maker came back from Razorpay's page. Only a hint for what to say: the server decides what is paid. */
export const outcomeOf=(search:string)=>outcomes.find(o=>o===new URLSearchParams(search).get('payment'))??null

export const later='Not paid yet. Your gift is saved, so you can pay whenever you’re ready.'
/** What to say to someone who has just come back from Razorpay's page and whose gift isn't live. */
export const news:Record<Outcome,string>={
  done:'Your payment is still being confirmed. Please don’t pay again. We’ll email you the link, and it will show here too.',
  review:'Your payment reached us but this gift needs a hand. Write to support@smoochpage.store and please don’t pay again.',
  unsure:'We couldn’t confirm that payment. If money left your account, please don’t pay again. We’ll email the link once it’s confirmed.',
  failed:'That payment didn’t go through. Your gift is saved, so you can try again or pay another way.',
  cancelled:later,
}

/** The key to a saved gift, after the # so it never reaches a server log. */
export const payLink=(origin:string,id:string,token:string,coupon='')=>origin+'/special/pay#'+[id,token,...(coupon?[encodeURIComponent(coupon)]:[])].join('.')
export function readPayLink(hash:string){
  const m=/^#([a-z0-9]{12})\.([a-f0-9]{40})(?:\.(.{1,100}))?$/.exec(hash)
  if(!m)return null
  try{return {id:m[1],token:m[2],coupon:decodeURIComponent(m[3]||'')}}catch{return {id:m[1],token:m[2],coupon:''}}
}
/** Android's way of asking for one particular app. Nothing like it is dependable on an iPhone. */
export const chromeLink=(link:string)=>'intent://'+link.replace(/^https?:\/\//,'')+'#Intent;scheme=https;package=com.android.chrome;end'

type Bill={key_id:string,amount:number,currency:string,order_id:string,label:string,email:string}
/** Everything Razorpay's full page is told. It posts the result to our server, which sends the maker back to `page`. */
export function pageFields(o:Bill,name:string,phone:string,origin:string,page:string):Record<string,string>{
  return {
    key_id:o.key_id,amount:String(o.amount),currency:o.currency,order_id:o.order_id,name:'SmoochPage',description:o.label,
    'prefill[name]':name,'prefill[email]':o.email,...(phone?{'prefill[contact]':phone}:{}),
    callback_url:origin+'/api/special-return.php?page='+encodeURIComponent(page),cancel_url:origin+page+'?payment=cancelled',
  }
}
