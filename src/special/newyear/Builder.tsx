import {useMemo,useRef,useState,type ReactNode} from 'react'
import {ArrowRight,ImagePlus,Play,X} from 'lucide-react'
import {compressImageToDataUrl} from '../../utils/codec'
import {Checkout} from '../Checkout'
import {Coupon,type Applied} from '../Coupon'
import {useDraft} from '../draft'
import {rupees,stampOf,useOrder} from '../order'
import {prices} from '../prices'
import {limits as max,maxShots,monthArt,months,newStory,relations,speakAs,type Shot,type Story as Data} from './model'
import {Disco,scenes,Story,useParty} from './Story'
import '../all.css'

const at=(name:string)=>Math.max(0,scenes.indexOf(name))
/** Each step opens the preview at the part it changes. */
const steps=[
  {name:'You two',title:<>Who is it <em>for?</em></>,owl:'wave',say:'Hello! I am the owl. I will be ruining your gift today.',show:'Opening'},
  {name:'Photos',title:<>The year, <em>in photos</em></>,owl:'look',say:'Five to ten works best. I promise not to sneeze on them.',show:'Twelve months'},
  {name:'Numbers',title:<>Count the <em>silly things</em></>,owl:'smug',say:'Wrong numbers are funnier. Trust me, I am bad at maths.',show:'2026, wrapped'},
  {name:'Jokes',title:<>Only you two <em>would get it</em></>,owl:'happy',say:'The ready ones are good. Yours will be better.',show:'People also ask'},
  {name:'2027',title:<>Book them <em>for the year</em></>,owl:'love',say:'Promise things you can actually do. I will be checking.',show:'The calendar'},
  {name:'Letter',title:<>The part they <em>will keep</em></>,owl:'love',say:'No jokes from me here. Take your time.',show:'The letter'},
  {name:'Send',title:<>Ready for <em>midnight?</em></>,owl:'happy',say:'It is beautiful. I cried a little. Check it once more.',show:'Opening'}
]
function Group({title,hint,children,open}:{title:string,hint?:string,children:ReactNode,open?:boolean}){return <details open={open}><summary>{title}{hint&&<small>{hint}</small>}</summary>{children}</details>}
export default function Builder(){
  const {value:d,set,back,forget}=useDraft<Data>('nystory',newStory),order=useOrder('new-year-story'),[step,go]=useState(order.returned?steps.length-1:0),[scene,show]=useState(0),[round,again]=useState(0),[view,look]=useState(false),[busy,wait]=useState(false),[error,warn]=useState('')
  const [code,write]=useState(order.saved?.url?'':order.saved?.coupon||''),[coupon,apply]=useState<Applied|null>(null),full=prices['new-year-story']
  const party=useParty(),{feel}=party,form=useRef<HTMLDivElement>(null),now=steps[step]
  const card=useMemo(()=>({k:'nystory',s:'b',t:d.to,f:d.from,m:d.letter.slice(0,400),nystory:d}),[d]),end=step===steps.length-1
  const stamp=useMemo(()=>end||order.saved?.url?stampOf(card):'',[card,end,order.saved?.url]),paid=!!order.saved?.url,live=paid&&order.saved?.stamp===stamp
  const update=(v:Partial<Data>)=>{set(o=>({...o,...v}));warn('')}
  const play=(i:number)=>{show(i);again(n=>n+1)}
  const move=(i:number)=>{go(i);play(at(steps[i].show));feel(i>step?'whoosh':'paper','pop');warn('');form.current?.scrollTo({top:0})}
  const box=(label:string,value:string,limit:number,change:(v:string)=>void,extra:{rows?:number,digits?:boolean,id?:string}={})=><label key={extra.id||label}><span>{label}{!extra.digits&&limit-value.length<=12&&<small>{limit-value.length} left</small>}</span>{extra.rows?<textarea rows={extra.rows} maxLength={limit} value={value} onChange={e=>change(e.target.value)}/>:<input value={value} maxLength={limit} inputMode={extra.digits?'numeric':'text'} onChange={e=>change(extra.digits?e.target.value.replace(/\D/g,''):e.target.value)}/>}</label>
  type Lists='awards'|'habits'|'plans'|'coupons'|'promises'|'grapes'
  type Pairs='stats'|'quiz'|'asks'|'questions'|'vows'
  const list=(key:Lists,limit:number,label:(i:number)=>string)=>d[key].map((v,i)=>box(label(i),v,limit,t=>set(o=>({...o,[key]:o[key].map((x,j)=>j===i?t:x)})),{id:key+i}))
  const pair=(key:Pairs,i:number,side:0|1,t:string)=>set(o=>({...o,[key]:o[key].map((x,j)=>j===i?(side?[x[0],t]:[t,x[1]]):x)}))
  const shot=(i:number,v:Partial<Shot>)=>set(o=>({...o,shots:o.shots.map((s,j)=>j===i?{...s,...v}:s)}))
  async function photos(files:File[]){
    const room=maxShots-d.shots.length,extra=files.length>room;wait(true);warn('')
    try{
      for(const file of files.slice(0,room)){
        if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12582912)throw Error()
        let src=''
        for(const [size,q] of [[900,.76],[760,.68],[600,.6],[440,.52]]){src=await compressImageToDataUrl(file,size,q);if(src.length<=115000)break}
        if(src.length>115000)throw Error()
        const day=new Date(file.lastModified),guess=day.getFullYear()===2026?day.getMonth():0
        // Start from the file's own date, but spread photos over empty months so the year fills up.
        set(o=>{let month=guess;for(let i=0;i<12&&o.shots.some(s=>s.month===month);i++)month=(month+1)%12;return {...o,shots:[...o.shots,{src,month,title:'',line:''}]}});feel('shutter','stamp')
      }
      if(extra)warn('Ten photos is the most it can hold. The first ones are in.')
    }catch{warn('One photo would not open. Try a JPG, PNG or WebP under 12 MB.');feel('boing','slap')}
    finally{wait(false)}
  }
  const missing=()=>{
    if(!d.to.trim()||!d.from.trim())return 'Add both names first. They are on the first step.'
    if(d.shots.length<3)return 'Add at least three photos. The disco ball needs them.'
    if(!d.letter.trim())return 'The letter is empty. A few words are enough.'
    const lists=[d.awards,d.habits,d.plans,d.coupons,d.promises,d.grapes,[d.secret,d.last],...d.stats,...d.quiz,...d.asks,...d.questions,d.vows.map(v=>v[0])]
    return lists.flat().some(t=>!t.trim())?'One of the boxes is empty. Fill it in, or type anything silly.':''
  }
  return <main className={'sp-gift ny-build '+(live?'':'unpaid ')+(view?'see':'')} data-haptics="custom" onPointerUpCapture={party.wake}>
    <header><a href="/special">SmoochPage</a><nav aria-label="Edit or preview">{['Make','Preview'].map((v,i)=><button type="button" key={v} aria-pressed={view===!!i} onClick={()=>{look(!!i);feel('pop','tap')}}>{v}</button>)}</nav><button type="button" className="ny-link" disabled={busy} onClick={()=>{if(confirm('Start a fresh gift? This clears your photos and words.')){forget();order.keep(null);go(0);play(0);look(false);feel('paper','slap')}}}>Start over</button></header>
    <section className="ny-make-side">
      <ol className="ny-path">{steps.map((s,i)=><li key={s.name}><button type="button" aria-current={i===step?'step':undefined} data-was={i<step||undefined} onClick={()=>move(i)}><i/>{s.name}</button></li>)}</ol>
      {!end&&<p className="ny-free">Creating and previewing is free. Sharing it is ₹{full}.</p>}
      <div className="ny-form" ref={form} key={step}>
        <img className="ny-host" key={now.owl+step} src={`/assets/new-year/owl-${now.owl}.webp`} width="288" height="360" alt="" onClick={()=>feel('giggle','pop')}/>
        <h1>{end&&d.to.trim()?<>A gift for <em>{d.to}</em></>:now.title}</h1><p className="ny-hostsay">{now.say}</p>
        <fieldset disabled={busy}>
          {step===0&&<>{box('Their name',d.to,max.to,t=>update({to:t}))}{box('Your name',d.from,max.from,t=>update({from:t}))}
            <p className="q">They are your…</p><div className="ny-choose">{relations.map(r=><button type="button" key={r} aria-pressed={d.relation===r} onClick={()=>{set(o=>speakAs(o,r));feel('bubble','pop')}}>{r}</button>)}</div><small>This changes the jokes, the letter and the promises. Anything you have written stays.</small></>}
          {step===1&&<><label className="ny-drop"><ImagePlus size={30}/><b>{busy?'Hanging them up…':d.shots.length?'Add more photos':'Add your photos'}</b><small>{d.shots.length} of {maxShots}. At least three.</small><input type="file" multiple accept="image/jpeg,image/png,image/webp" disabled={busy||d.shots.length>=maxShots} onChange={e=>{void photos(Array.from(e.target.files||[]));e.target.value=''}}/></label>
            {!d.shots.length&&<small>The preview uses our drawings until you add yours.</small>}
            {d.shots.map((s,i)=><article className="ny-shot" key={i}><div><img src={s.src} alt={'Photo '+(i+1)}/><button type="button" aria-label={'Remove photo '+(i+1)} onClick={()=>{update({shots:d.shots.filter((_,j)=>j!==i)});feel('paper','slap')}}><X size={18}/></button></div>
              <div><select aria-label={'Month of photo '+(i+1)} value={s.month} onChange={e=>{shot(i,{month:Number(e.target.value)});feel('tick','tick')}}>{months.map((m,j)=><option key={m} value={j}>{monthArt[j]} {m}</option>)}</select>
                <input aria-label="A name for it" placeholder="A name for it" maxLength={max.title} value={s.title} onChange={e=>shot(i,{title:e.target.value})}/><input aria-label="What really happened" placeholder="What really happened" maxLength={max.line} value={s.line} onChange={e=>shot(i,{line:e.target.value})}/></div></article>)}</>}
          {step===2&&<><Group open title="Their 2026, wrapped" hint="three numbers">{d.stats.map(([a,n],i)=><div className="ny-pair" key={i}>{box('How many',n,max.number,t=>pair('stats',i,1,t),{digits:true,id:'n'+i})}{box('Of what',a,max.stat,t=>pair('stats',i,0,t),{id:'s'+i})}</div>)}</Group>
            <Group open title="Who is more likely to…" hint="and your honest answer">{d.quiz.map(([q,who],i)=><div className="ny-quiz" key={i}>{box('Who is more likely to',q,max.quiz,t=>pair('quiz',i,0,t),{id:'q'+i})}<div className="ny-choose">{[d.to||'Them',d.from||'Me'].map((name,j)=><button type="button" key={j} aria-pressed={who===String(j)} onClick={()=>{pair('quiz',i,1,String(j));feel('pop','pop')}}>{name}</button>)}</div></div>)}</Group></>}
          {step===3&&<><Group open title="People also ask" hint={`why is ${d.to.toLowerCase()||'she'}…`}>{d.asks.map(([q,a],i)=><div className="ny-both" key={i}>{box('Question '+(i+1),q,max.ask,t=>pair('asks',i,0,t),{id:'a'+i})}{box('The answer',a,max.answer,t=>pair('asks',i,1,t),{id:'b'+i})}</div>)}</Group>
            <Group title="Awards" hint="three trophies">{list('awards',max.award,i=>'Award '+(i+1))}</Group>
            <Group title="Things to blow up" hint="six crackers">{list('habits',max.habit,i=>'Cracker '+(i+1))}</Group>
            <Group title="Two questions for them" hint="and what you say back">{d.questions.map(([q,a],i)=><div className="ny-both" key={i}>{box('You ask',q,max.question,t=>pair('questions',i,0,t),{id:'c'+i})}{box('Whatever they say, you reply',a,max.reply,t=>pair('questions',i,1,t),{id:'d'+i})}</div>)}</Group>
            <Group title="Their resolutions, corrected" hint="the last one is permanent">{d.vows.map(([q,a],i)=><div className="ny-both" key={i}>{box(i===3?'This one gets the Permanent stamp':'They planned',q,max.vow,t=>pair('vows',i,0,t),{id:'v'+i})}{i<3&&box('Your version',a,max.vow,t=>pair('vows',i,1,t),{id:'w'+i})}</div>)}</Group></>}
          {step===4&&<><Group open title="Prizes on the wheel" hint="they win all six">{list('coupons',max.coupon,i=>'Prize '+(i+1))}</Group><Group open title="The contract" hint="three promises">{list('promises',max.promise,i=>'Promise '+(i+1))}</Group><Group title="A plan for every month" hint="January to December">{list('plans',max.plan,i=>monthArt[i]+' '+months[i])}</Group><Group title="Twelve wishes" hint="one in each grape">{list('grapes',max.grape,i=>'Grape '+(i+1))}</Group></>}
          {step===5&&<>{box('Your letter. Leave an empty line for a new paragraph.',d.letter,max.letter,t=>update({letter:t}),{rows:11,id:'letter'})}{box('The words their photo is made of',d.secret,max.secret,t=>update({secret:t}),{id:'secret'})}{box('The very last line',d.last,max.last,t=>update({last:t}),{id:'last'})}</>}
          {end&&<div className="ny-till"><div className="ny-price"><img src="/assets/new-year/gift.webp" alt=""/><p><b>New Year 2027</b>{scenes.length} stops, {d.shots.length} photos, one letter</p><strong>{coupon&&!paid?<><s>₹{full}</s> ₹{rupees(coupon.amount)}</>:<>₹{full}</>}</strong></div>
            {!paid&&<Coupon product="new-year-story" text={code} type={write} applied={coupon} apply={apply}/>}<p>Pay once and get a private link. You decide when to send it.</p>
            <Checkout order={order} stamp={stamp} price={full} coupon={coupon} waiting={!coupon&&!!code.trim()} to={d.to} from={d.from} body={()=>({card})} missing={missing}/></div>}
        </fieldset>
        {(error||back&&!step)&&<p className="ny-warn" role="status">{error||'Welcome back. Your draft is right where you left it.'}</p>}
      </div>
      <footer>{step>0&&<button type="button" className="ny-link" onClick={()=>move(step-1)}>Back</button>}{!end&&<button type="button" className="ny-next" disabled={busy} onClick={()=>move(step+1)}>{steps[step+1].name}<i><ArrowRight size={17} strokeWidth={3}/></i></button>}</footer>
    </section>
    <section className="ny-see-side" aria-label="Preview"><div className="ny-phone"><Story key={scene+'-'+round} data={d} preview start={scene} party={party}/></div>
      <div className="ny-remote"><button type="button" className="ny-chip" onClick={()=>{play(0);feel('pop','pop')}}><Play size={16} fill="currentColor"/> Play from the start</button><select aria-label="Jump to a part" value={scene} onChange={e=>{play(Number(e.target.value));feel('tick','tick')}}>{scenes.map((s,i)=><option key={s} value={i}>{i+1}. {s}</option>)}</select></div></section>
    <Disco party={party}/>
  </main>
}
