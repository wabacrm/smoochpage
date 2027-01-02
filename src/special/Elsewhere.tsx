import {useState} from 'react'
import {chromeLink,payLink} from './handoff'
import type {Saved} from './order'
/** A way out of Instagram's browser for anyone whose payment won't open there. The gift is already saved online. */
export function Elsewhere({saved,coupon}:{saved:Saved,coupon?:string}){
  const [note,say]=useState(''),[shown,show]=useState(false),link=payLink(location.origin,saved.id,saved.token,coupon),android=/Android/i.test(navigator.userAgent)
  const copy=()=>navigator.clipboard.writeText(link).then(()=>say(`Copied. Paste it into ${android?'Chrome':'Safari or Chrome'} to pay there.`)).catch(()=>{show(true);say('Press and hold the link to copy it.')})
  return <div className="elsewhere">
    <p>Payment not opening? Pay in {android?'Chrome':'Safari or Chrome'} instead. Your gift comes with you. Keep this link private.</p>
    {android&&<a href={chromeLink(link)}>Open in Chrome</a>}<button type="button" onClick={()=>void copy()}>Copy payment link</button>
    {shown&&<input aria-label="Payment link" readOnly value={link} onFocus={e=>e.target.select()}/>}<small role="status">{note}</small>
  </div>
}
