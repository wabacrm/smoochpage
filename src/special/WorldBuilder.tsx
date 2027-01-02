import {lazy,Suspense,useMemo,useState} from 'react'
import {compressImageToDataUrl} from '../utils/codec'
import {colors,skins,newGift,outfits,flavours,toppings,reveals,type Kind,type Gift} from './gifts'
import {activities} from './island/activities'
import {useDraft} from './draft'
import {Checkout} from './Checkout'
import {Coupon,type Applied} from './Coupon'
import {stampOf,useOrder} from './order'
import {prices,roadTrip} from './prices'
import {X} from 'lucide-react'
import './all.css'
const Island=lazy(()=>import('./island/Island').then(m=>({default:m.Island})))
const Roof=lazy(()=>import('./rooftop/Rooftop'))
const Dresser=lazy(()=>import('./Dresser'))
const islandScenes=['The cover','The gift box','The island',...activities]
const roofScenes=['The knock','The chase','Lights and sorrys','Dance moves','Food and chai','Cheeks and thapaak','Paper planes','Memories','The question','Hug and letter']
export default function WorldBuilder({kind}:{kind:Kind}){
  const birthday=kind==='bday'
  const steps=['Who','Look','Letter','Photos',...(birthday?['Cake']:[]),'Extras','Send']
  const product=birthday?'birthday-island':'maan-jao-rooftop',order=useOrder(product)
  const [step,go]=useState(order.returned?steps.length-1:0),[preview,view]=useState(false),{value:d,set,back,forget}=useDraft(kind,()=>newGift(kind))
  const [person,pick]=useState(0),[busy,wait]=useState(false),[error,warn]=useState('')
  const [reset,restart]=useState(0),[scene,jump]=useState(0),[replay,again]=useState(0)
  // Only Maan Jao has the coupon box here. The codes themselves are made in the admin panel.
  const [code,write]=useState(birthday||order.saved?.url?'':order.saved?.coupon||''),[coupon,apply]=useState<Applied|null>(null)
  const page=steps[step]
  const card=useMemo(()=>({k:kind,s:'b',t:d.to,f:d.from,m:d.letter.slice(0,400),[kind]:{...d,trip:d.road?d.trip:[]}}),[d,kind])
  const stamp=useMemo(()=>page==='Send'||order.saved?.url?stampOf(card):'',[card,page,order.saved?.url]),live=!!order.saved?.url&&order.saved.stamp===stamp
  function update(change:Partial<Gift>){set(old=>({...old,...change}));warn('')}
  function field(k:'to'|'from'|'letter'|'wish'|'banner'|'puzzle'|'plush'|'arch'|'well',name:string,max=40){
    return <label>{name}<small>{d[k].length}/{max}</small>
      {max>80?<textarea maxLength={max} rows={max>300?9:3} value={d[k]} onChange={e=>update({[k]:e.target.value})}/>:<input maxLength={max} value={d[k]} onChange={e=>update({[k]:e.target.value})}/>}</label>
  }
  function options(items:string[],value:number,onPick:(i:number)=>void){
    return <div>{items.map((s,i)=><button key={s} aria-pressed={i===value} onClick={()=>onPick(i)}>{s}</button>)}</div>
  }
  function palette(label:string,values:string[],value:number,onPick:(i:number)=>void){
    return <div><h2>{label}</h2>{values.map((color,i)=><button className="dye" key={color} aria-label={label+' shade '+(i+1)} aria-pressed={value===i} onClick={()=>onPick(i)}><i style={{background:color}}/></button>)}</div>
  }
  function style(index:number,value:number){
    update({looks:d.looks.map((row,i)=>i===person?row.map((v,j)=>j===index?value:v):row)})
  }
  function album(key:'photos'|'trip',max:number){
    return <div><div className={'shots'+(key==='trip'?' said':'')}>{d[key].map((src,i)=><div key={i}>
      <img src={src} alt={'Photo '+(i+1)}/>
      {key==='trip'&&<input aria-label={'Caption '+(i+1)} placeholder="A line about this stop" maxLength={80} value={d.captions[i]} onChange={e=>update({captions:d.captions.map((s,j)=>i===j?e.target.value:s)})}/>}
      <button onClick={()=>update({[key]:d[key].filter((_,j)=>j!==i),...(key==='trip'?{captions:[...d.captions.filter((_,j)=>i!==j),'']}: {})})} aria-label={'Remove photo '+(i+1)}><X size={26}/></button>
    </div>)}</div>
      {d[key].length<max&&<label>Choose up to {max} photos<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={async e=>{
        const files=Array.from(e.target.files||[]).slice(0,max-d[key].length)
        e.target.value='';wait(true)
        try{
          const images=[...d[key]]
          for(const file of files){
            if(file.size>8388608||!/^image\/(jpeg|png|webp)$/.test(file.type))throw Error()
            let image=await compressImageToDataUrl(file,720,.72)
            if(image.length>115000)image=await compressImageToDataUrl(file,400,.54)
            if(image.length>115000)throw Error()
            images.push(image)
          }
          update({[key]:images})
        }catch{warn('Try a JPG, PNG or WebP under 8 MB.')}finally{wait(false)}
      }}/></label>}
    </div>
  }
  return <main className={'sp-gift kbuild world-builder '+(live?'':'unpaid ')+(preview?'show-reader ':'')+(page==='Look'?'look':page==='Cake'&&birthday?'look baking':'')}>
    <header><a href="/special">SmoochPage</a><button disabled={busy} onClick={()=>{if(confirm('Start over?')){forget();warn('');order.keep(null);restart(reset+1);go(0);view(false)}}}>Start over</button>
      <nav>{['Edit','Preview'].map((s,i)=><button key={s} aria-pressed={preview===!!i} onClick={()=>view(!!i)}>{s}</button>)}</nav></header>
    <aside>
      <nav>{steps.map((s,i)=><button key={s} aria-pressed={step===i} onClick={()=>go(i)}>{s}</button>)}</nav>
      <fieldset key={page} disabled={busy} className="fields">
        <small>{birthday?'BIRTHDAY ISLAND':'MAAN JAO'}　 /　 {step+1} OF {steps.length}</small>
        {page==='Who'&&<><h1>Who’s the lucky one?</h1>{options(outfits,outfits.indexOf(d.relation),i=>update({relation:outfits[i]}))}
          {field('to','Their name',24)}{field('from','Your name',30)}
          {options(['Girl + boy','Boy + girl','Two girls','Two boys'],d.pair,pair=>update({pair}))}</>}
        {page==='Look'&&<><h1>Dress the two of you</h1>{options(['New','Classic'],Number(d.classic),i=>update({classic:!!i}))}
          {options(['Them · '+d.to,'You · '+d.from],person,pick)}
          {['Hair','Top','Bottom','Skin'].map((s,i)=><div key={s}>{palette(s,i===3?skins:colors,d.looks[person][i],v=>style(i,v))}</div>)}
          <h2>Accessories</h2>{options(['None','Party hat','Cap','Cat ears','Glasses','Bow','Crown',...(birthday?['Flower']:[])],d.looks[person][4],v=>style(4,v))}
          <label><input type="checkbox" checked={!!d.looks[person][5]} onChange={e=>style(5,Number(e.target.checked))}/> Spider pendant</label></>}
        {page==='Letter'&&<>{field('letter','Your letter',600)}<button onClick={()=>{const original=newGift(kind).letter;update({letter:d.letter===original?birthday?'Another trip around the sun, and somehow you’re still the brightest thing in my sky. Happy birthday, sunshine!':'I got so busy trying to be right, I forgot to be kind. Galti meri thi. I’m sorry. Can we start with chai?':original})}}>✦ Try another letter</button></>}
        {page==='Photos'&&<><h1>A few good days</h1>{birthday?'The first photo becomes a puzzle.':'We’ll pin them to the terrace lights.'}{album('photos',birthday?8:4)}</>}
        {page==='Cake'&&<><h1>Something sweet?</h1>{options(['1 layer','2 layers','3 layers','4 layers'],d.layers-1,i=>update({layers:i+1}))}
          <h2>Inside</h2>{options(flavours,d.flavour,flavour=>update({flavour}))}
          {palette('Icing',colors,d.icing,icing=>update({icing}))}
          {toppings.map((s,i)=><button key={s} aria-pressed={d.decor.includes(i)} onClick={()=>update({decor:d.decor.includes(i)?d.decor.filter(j=>j!==i):[...d.decor,i]})}>{s}</button>)}</>}
        {page==='Extras'&&(birthday?<>{field('wish','Above the cake')}{field('banner','Plane banner',32)}{field('puzzle','Puzzle secret',80)}{field('plush','Teddy note',140)}
          <label><input type="checkbox" checked={d.road} onChange={()=>update({road:!d.road})}/> Add a road trip <b className="price">+₹{roadTrip}</b></label>
          {d.road&&<>{field('arch','Start arch')}{field('well','Wishing well')}{options(reveals,d.reveal,reveal=>update({reveal}))}{album('trip',8)}</>}</>:
          (['lines','promises'] as const).map(k=><div key={k}>{d[k].map((s,i)=><label key={i}>{k==='lines'?'Sorry heart':'Paper plane'} {i+1}<textarea rows={2} maxLength={k==='lines'?90:80} value={s} onChange={e=>update({[k]:d[k].map((v,j)=>j===i?e.target.value:v)})}/></label>)}</div>))}
        {page==='Send'&&<><h1>For {d.to}, with love</h1>
          {!birthday&&!live&&<Coupon product={product} text={code} type={write} applied={coupon} apply={apply}/>}
          <Checkout order={order} stamp={stamp} coupon={coupon} waiting={!coupon&&!!code.trim()} price={prices[product]+(birthday&&d.road?roadTrip:0)} to={d.to} from={d.from} body={()=>({card})} missing={()=>!d.to.trim()||!d.from.trim()||!d.letter.trim()?'Add both names and a letter first.':''}/></>}
      </fieldset>
      {(error||back&&page!=='Send')&&<small role="status">{error||'Your draft is back, right where you left it.'}</small>}
      <footer>{step>0&&<button onClick={()=>go(step-1)}>← Back</button>}{step<steps.length-1&&<button className="spring" disabled={busy} onClick={()=>go(step+1)}>Next · {steps[step+1]} →</button>}</footer>
    </aside>
    <Suspense fallback={<div className="scene-wait">Setting the scene…</div>}>
      {page==='Look'?<Dresser data={d} person={person} pick={pick}/>:page==='Cake'?<Island key={reset+'-cake'} data={d} preview cakeTest/>:<div className="roof-preview">{birthday?<Island key={reset+'-'+scene+'-'+replay} data={d} preview scene={scene}/>:<Roof key={reset+'-'+scene+'-'+replay} data={d} preview scene={scene}/>}
        <div className="preview-bar"><label>Preview<select value={scene} onChange={e=>jump(Number(e.target.value))}>{(birthday?islandScenes:roofScenes).map((s,i)=>birthday&&i===24&&!d.road?null:<option key={s} value={i}>{s}</option>)}</select></label><button aria-label="Replay this scene" onClick={()=>again(replay+1)}>↻</button></div></div>}
    </Suspense>
  </main>
}
