import {useEffect,useRef,useState} from 'react'
// Drafts stay in this browser (IndexedDB, because photos outgrow localStorage).
// Nothing here is uploaded: a gift only leaves the device when its maker saves it.
const NAME='smoochpage-gifts',TABLE='drafts'
async function run<T>(mode:IDBTransactionMode,job:(s:IDBObjectStore)=>IDBRequest<T>):Promise<T>{
  const db=await new Promise<IDBDatabase>((ok,no)=>{const r=indexedDB.open(NAME,1);r.onupgradeneeded=()=>r.result.createObjectStore(TABLE);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);r.onblocked=()=>no(Error('blocked'))})
  try{return await new Promise<T>((ok,no)=>{const tx=db.transaction(TABLE,mode),r=job(tx.objectStore(TABLE));tx.oncomplete=()=>ok(r.result);tx.onabort=tx.onerror=()=>no(tx.error)})}finally{db.close()}
}
/** For things kept beside a draft, such as the files behind a paid artwork. */
export const stash=(key:string,value:unknown)=>run('readwrite',s=>s.put(value,key)).then(()=>true,()=>false)
export const unstash=<T>(key:string)=>run<T|undefined>('readonly',s=>s.get(key)).catch(()=>undefined)
// An old draft may predate a field, so only values that still have the expected shape come back.
const same=(a:unknown,b:unknown)=>Array.isArray(a)?Array.isArray(b):typeof a===typeof b&&!Array.isArray(b)&&b!==null
export function merge<T extends object>(base:T,saved:unknown):T{
  if(!saved||typeof saved!=='object')return base
  const out={...base} as Record<string,unknown>
  for(const [k,v] of Object.entries(base))if(k in saved&&same(v,(saved as Record<string,unknown>)[k]))out[k]=(saved as Record<string,unknown>)[k]
  return out as T
}
/** Like useState, but survives a reload. `back` is true once an earlier draft has been restored. */
export function useDraft<T extends object>(key:string,first:()=>T){
  const [value,put]=useState(first),[back,found]=useState(false),touched=useRef(false),latest=useRef<T|null>(null)
  useEffect(()=>{
    let live=true
    run<unknown>('readonly',s=>s.get(key)).then(saved=>{if(live&&saved&&!touched.current){put(base=>merge(base,saved));found(true)}}).catch(()=>{})
    const flush=()=>{const v=latest.current;if(v){latest.current=null;run('readwrite',s=>s.put(v,key)).catch(()=>{})}}
    const hide=()=>{if(document.hidden)flush()}
    const timer=setInterval(flush,1200)
    addEventListener('pagehide',flush);document.addEventListener('visibilitychange',hide)
    return()=>{live=false;clearInterval(timer);removeEventListener('pagehide',flush);document.removeEventListener('visibilitychange',hide);flush()}
  },[key])
  const set=(next:(old:T)=>T)=>{touched.current=true;put(old=>latest.current=next(old))}
  const forget=()=>{touched.current=true;latest.current=null;put(first());found(false);run('readwrite',s=>s.delete(key)).catch(()=>{})}
  return {value,set,back,forget}
}
