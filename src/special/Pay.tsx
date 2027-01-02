import {useEffect,useState} from 'react'
import {Checkout} from './Checkout'
import {Coupon,type Applied} from './Coupon'
import {readPayLink} from './handoff'
import {rupees,useOrder} from './order'
import {prices,type Product} from './prices'
import './all.css'
/** Pays for a gift that was made in another browser, usually Instagram's. The link brings the key to it. */
export default function Pay(){
  const order=useOrder('handoff'),{saved,keep,latest,check}=order,[link]=useState(()=>readPayLink(location.hash))
  const [product,name]=useState<Product>(),[looked,look]=useState(false),[gone,lose]=useState(false)
  const [code,write]=useState(link?.coupon||saved?.coupon||''),[coupon,apply]=useState<Applied|null>(null)
  useEffect(()=>{
    let on=true
    const next=()=>location.reload()
    addEventListener('hashchange',next)
    void (async()=>{
      if(link){
        history.replaceState(history.state,'',location.pathname+location.search)
        if(latest()?.id!==link.id)keep({id:link.id,token:link.token,amount:0,stamp:''})
      }
      const r=await check();if(!on)return
      const now=latest()
      if(r?.status==='draft'&&now){name(r.product as Product);keep({...now,amount:r.amount??now.amount,to:r.to,from:r.from})}
      // Refunded or cleared gifts are forgotten by check(). No answer at all means the connection failed.
      lose(!now);look(true)
    })()
    return()=>{on=false;removeEventListener('hashchange',next)}
  },[link,keep,latest,check])
  const ready=!!saved&&(!!saved.url||!!product)
  return <main className="sp-gift kbuild pay-page"><section className="fields">
    <a href="/special">SmoochPage</a>
    <h1>{saved?.url?'Your gift is live':saved?.to?`Your gift for ${saved.to}`:'Your gift'}</h1>
    {!looked?<p role="status">One moment…</p>:ready&&saved?<>
      {!saved.url&&<p>It’s saved just as you made it{product?<>, for <b>₹{rupees(coupon?.amount??saved.amount)}</b></>:''}.</p>}
      {!saved.url&&product&&<Coupon product={product} text={code} type={write} applied={coupon} apply={apply}/>}
      <Checkout away order={order} stamp={saved.stamp} price={product?prices[product]:0} to={saved.to||'them'} from={saved.from||''} coupon={coupon} waiting={!coupon&&!!code.trim()} body={()=>({})} missing={()=>'Make changes on the page where you built it.'}/>
    </>:<p role="status">{gone?'This payment link doesn’t work any more. Go back to the page where you made your gift and copy a new one.':'We couldn’t reach SmoochPage. Check your connection and reload this page.'}</p>}
  </section></main>
}
