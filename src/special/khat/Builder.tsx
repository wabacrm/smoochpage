import {useMemo,useState} from 'react'
import {compressImageToDataUrl} from '../../utils/codec'
import {defaults,letters,type KhatData} from './model'
import {Reader} from './Khat'
import {useDraft} from '../draft'
import {Checkout} from '../Checkout'
import {stampOf,useOrder} from '../order'
import {prices} from '../prices'
import {X} from 'lucide-react'
import '../all.css'

const steps=['Who','Letter','Photos','Lock','Extras','Send']
type TextKey = {[K in keyof KhatData]:KhatData[K] extends string?K:never}[keyof KhatData]
export default function Builder(){
  const {value:d,set,back,forget}=useDraft<KhatData>('khat',()=>defaults)
  const order=useOrder('thank-you-khat')
  const [step,go]=useState(order.returned?5:0)
  const [preview,view]=useState(false)
  const [preset,choose]=useState(0)
  const [busy,wait]=useState(false)
  const [error,warn]=useState('')
  const [version,reset]=useState(0)
  const card=useMemo(()=>({k:'thanks',s:'b',t:d.to,f:d.from,m:d.letter.slice(0,400),thanks:d}),[d])
  const stamp=useMemo(()=>step===5||order.saved?.url?stampOf(card):'',[card,step,order.saved?.url]),live=!!order.saved?.url&&order.saved.stamp===stamp
  function update(values:Partial<KhatData>){
    set(prev=>({...prev,...values}))
    warn('')
  }
  function field(key:TextKey,label:string,max:number){
    return <label>{label}<small>{d[key].length}/{max}</small>
      {max>60?<textarea rows={max>300?7:3} value={d[key]} maxLength={max} onChange={e=>update({[key]:e.target.value})}/>:
      <input value={d[key]} maxLength={max} inputMode={key==='pin'?'numeric':'text'} onChange={e=>update({[key]:key==='pin'?e.target.value.replace(/\D/g,''):e.target.value})}/>}</label>
  }
  function list(key:'secrets'|'wishes',label:string,max:number){
    return d[key].map((v,i)=><label key={key+i}>{label} {i+1}
      <textarea rows={2} value={v} maxLength={max} onChange={e=>update({[key]:d[key].map((s,j)=>j===i?e.target.value:s)})}/></label>)
  }
  async function photos(files:File[]){
    wait(true)
    try{
      const images=[...d.photos]
      for(const file of files.slice(0,6-images.length)){
        if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8388608)throw Error()
        let src=await compressImageToDataUrl(file,900,.79)
        if(src.length>250000)src=await compressImageToDataUrl(file,520,.62)
        if(src.length>250000)throw Error()
        images.push(src)
      }
      update({photos:images})
    }catch{warn('Try a smaller JPG, PNG or WebP under 8 MB.')}
    finally{wait(false)}
  }
  const missing=()=>!d.to.trim()||!d.from.trim()?'Add both names first.':!d.letter.trim()?'Write a few words first.':d.lock&&d.pin.length!==4?'Choose four digits for the lock.':''
  return <main className={'sp-gift kbuild '+(live?'':'unpaid ')+(preview?'show-reader':'')}>
    <header><a href="/">SmoochPage</a><button disabled={busy} onClick={()=>{if(confirm('Start a fresh khat?')){forget();warn('');order.keep(null);go(0);choose(0);reset(version+1);view(false)}}}>Start over</button>
      <nav>{['Edit','Preview'].map((v,i)=><button key={v} aria-pressed={preview===!!i} onClick={()=>view(!!i)}>{v}</button>)}</nav></header>
    <aside>
      <nav>{steps.map((s,i)=><button key={s} aria-pressed={step===i} onClick={()=>go(i)}>{s}</button>)}</nav>
      <fieldset disabled={busy} className="fields" key={step}>
        <small>THANK YOU KHAT　 /　 {step+1} OF 6</small>
        <h1>{['Who gets the first read?','In your own words','A pocketful of photos','The little lock','Tuck in a few secrets','Ready for the post?'][step]}</h1>
        {step===0&&<><div>{['Best Friend','Someone Special','Lover / Partner','Family','Myself','Someone Else'].map(r=><button key={r} aria-pressed={r===d.relation} onClick={()=>update({relation:r})}>{r}</button>)}</div>{field('to','Their name',24)}{field('from','Your name',30)}{field('title','Words above the envelope',40)}</>}
        {step===1&&<><button onClick={()=>{const i=(preset+1)%letters.length;choose(i);update({letter:letters[i]})}}>✦ Try another letter</button>
          {field('letter','Leave a blank line for a page turn',900)}
          {['Thank you for…','My favourite thing about you…','I’ll never forget when…','You made my year special because…'].map(s=><button key={s} onClick={()=>update({letter:(d.letter+'\n'+s).slice(0,900)})}>+ {s}</button>)}
          <label><input type="checkbox" checked={d.tape} onChange={()=>update({tape:!d.tape})}/> Tape a picture under the letter</label></>}
        {step===2&&<>Up to six. Leave these out and the cats will pose for you.
          <div className="shots">{d.photos.map((src,i)=><div key={i}><img src={src} alt={'Photo '+(i+1)}/><button disabled={busy} aria-label={'Remove photo '+(i+1)} onClick={()=>update({photos:d.photos.filter((_,j)=>j!==i)})}><X size={26}/></button></div>)}</div>
          {d.photos.length<6&&<label>Add pictures<input disabled={busy} type="file" multiple accept="image/jpeg,image/webp,image/png" onChange={e=>{void photos(Array.from(e.target.files||[]));e.target.value=''}}/></label>}</>}
        {step===3&&<><label><input type="checkbox" checked={d.lock} onChange={()=>update({lock:!d.lock})}/> Add a PIN puzzle</label>
          {d.lock&&<>A playful clue with a peek after six misses. Anyone with the link can read this gift. Avoid personal PINs.
            {field('pin','Four digits',4)}{field('clue','Clue for the tag',60)}</>}
          <h2>Where should it arrive?</h2>{['Night sky','Teddy blanket'].map((s,i)=><button key={s} aria-pressed={d.blanket===!!i} onClick={()=>update({blanket:!!i})}>{s}</button>)}</>}
        {step===4&&<>{list('secrets','Chit',120)}{field('lemon','Invisible ink',120)}{field('headline','Wish heading',140)}{list('wishes','Wish',80)}{field('memory','Favourite memory',160)}{field('closing','A final thank you',400)}{field('final','Mini envelope',300)}</>}
        {step===5&&<>For {d.to}, from {d.from} · {d.photos.length} photos · {d.lock?'Sealed with a puzzle':'No puzzle'}
          <Checkout order={order} stamp={stamp} price={prices['thank-you-khat']} to={d.to} from={d.from} body={()=>({card})} missing={missing}/></>}
      </fieldset>
      {(error||back&&step<5)&&<p role="status">{error||'Your draft is back, right where you left it.'}</p>}
      <footer>{step>0&&<button onClick={()=>go(step-1)}>← Back</button>}{step<5&&<button className="spring" disabled={busy} onClick={()=>go(step+1)}>{step===2&&!d.photos.length?'Skip photos':'Next · '+steps[step+1]} →</button>}</footer>
    </aside>
    <Reader key={version} data={d} preview/>
  </main>
}
