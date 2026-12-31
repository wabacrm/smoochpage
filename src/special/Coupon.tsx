import {useState} from 'react'
import type {Product} from './prices'
import {call,rupees} from './order'

/** A code the server has accepted, with the price in paise it leads to. The server checks it again at payment. */
export type Applied={code:string,amount:number,discount:number}
/** A small box for a coupon made in the admin panel. */
export function Coupon({product,text,type,applied,apply}:{product:Product,text:string,type:(v:string)=>void,applied:Applied|null,apply:(c:Applied|null)=>void}){
  const [busy,wait]=useState(false),[note,say]=useState('')
  async function check(){
    if(busy||!text.trim())return
    wait(true);say('')
    try{const {code,amount,discount}=await call<Applied>('coupon',{product,code:text});apply({code,amount,discount})}catch(e){say((e as Error).message)}finally{wait(false)}
  }
  if(applied)return <div className="coupon"><p role="status"><b>{applied.code}</b> applied. ₹{rupees(applied.discount)} off.</p><button type="button" onClick={()=>{apply(null);type('')}}>Remove</button></div>
  return <form className="coupon" onSubmit={e=>{e.preventDefault();void check()}}>
    <input aria-label="Coupon code" placeholder="Coupon code" maxLength={32} autoComplete="off" autoCapitalize="characters" spellCheck={false} value={text} onChange={e=>{type(e.target.value);say('')}}/>
    <button disabled={busy||!text.trim()}>{busy?'Checking…':'Apply'}</button>
    <p role="status">{note}</p>
  </form>
}
