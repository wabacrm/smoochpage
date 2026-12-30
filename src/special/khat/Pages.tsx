import {useEffect,useMemo,useState,type CSSProperties} from 'react'
import type {Feedback} from './Khat'
import {Cat,Coffee,Daisy,Fern,LemonSlice,Photo,Wax,type Mood} from './Art'
import {inkSize,splitLetter,type KhatData} from './model'
import {downloadPolaroid} from '../Polaroid'

type Props={data:KhatData,feel:Feedback,say?:(hint:string,mood?:Mood)=>void}

// Writes itself word by word. The full sentence stays available to screen readers.
function Ink({text,delay=.5}:{text:string,delay?:number}){
  const [done,finish]=useState(false)
  const parts=useMemo(()=>{
    const words=text.split(/(\s+)/).filter(Boolean)
    const pace=Math.min(.085,6/Math.max(1,words.length))
    return words.map((word,i)=>/\S/.test(word)?<span key={i} style={{animationDelay:delay+i*pace+'s'}}>{word}</span>:word)
  },[text,delay])
  return <p className={'writing '+(done?'done':'')} style={{'--ink':inkSize(text)} as CSSProperties} onClick={()=>finish(true)}>
    <span className="k-sr">{text}</span><span aria-hidden="true">{parts}</span></p>
}
function Lemon({data,feel,say}:Props){
  const [heat,set]=useState(0)
  const [holding,hold]=useState(false)
  useEffect(()=>{
    if(!holding||heat>=12)return
    const timer=setTimeout(()=>{
      feel(heat===11?'sparkle':'heat',heat===11?'pop':'heat',heat/12)
      if(heat===11)say?.('Ooh, garam garam!','wow')
      set(heat+1)
    },140)
    return ()=>clearTimeout(timer)
  },[holding,heat,feel,say])
  function release(){hold(false);set(h=>h===12?h:0)}
  return <button className={'lemon '+(holding?'holding':'')} style={{'--heat':heat/12} as CSSProperties}
    onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);hold(true)}}
    onPointerUp={release} onPointerCancel={release} onBlur={release}
    onContextMenu={e=>e.preventDefault()}
    onKeyDown={e=>{if([' ','Enter'].includes(e.key))hold(true)}} onKeyUp={release}>
    <LemonSlice/><div>{heat<12&&<em>Lemon ink… press and hold to warm it</em>}<span aria-hidden={heat<12}>{data.lemon}</span></div>
    <svg className="match" viewBox="0 0 26 80" aria-hidden="true"><path d="M13 78V26" stroke="#d6a566" strokeWidth="5" strokeLinecap="round"/><ellipse cx="13" cy="23" rx="5" ry="7" fill="#a33230"/><path className="flame" d="M13 25Q1 17 13 1Q25 17 13 25" fill="#ffb02e"/></svg>
  </button>
}
const chitNames=['open me','psst…','for you','shh','remember?','one more']
function Secrets({data,feel,say}:Props){
  const [active,set]=useState(-1)
  const [seen,mark]=useState<number[]>([])
  function open(i:number){
    if(active===i){set(-1);feel('paper');return}
    set(i);feel('paper','tap')
    if(!seen.includes(i)){
      const next=[...seen,i];mark(next)
      if(next.length===6)say?.('You found all six!','love')
      else if(next.length===1)say?.('Arre, that one’s true','wink')
    }
  }
  return <><h2 className="underlined">Little things I notice about you</h2>
    <div className="chits">{data.secrets.map((_,i)=><button key={i} className={seen.includes(i)?'read':''} aria-expanded={active===i} onClick={()=>open(i)}><i/>{chitNames[i]}</button>)}</div>
    {active>=0&&<button key={active} className={'unfold slip'+active} onClick={()=>open(active)}><b>{data.secrets[active]||'Just a tiny ♡ in here.'}</b><small>fold back ↩</small></button>}
    <Lemon data={data} feel={feel} say={say}/></>
}
function Finale({data,feel,preview,say}:{preview:boolean}&Props){
  const [open,set]=useState(false)
  const [message,tell]=useState('')
  async function action(kind:string){
    if(preview)return tell('The Polaroid comes with the finished khat.')
    feel(kind==='Save Polaroid'?'shutter':'key')
    try{
      if(kind==='Save Polaroid')await downloadPolaroid(data.to,data.from,data.photos.at(-1))
      else if(kind==='Share'&&navigator.share)await navigator.share({title:'A khat for '+data.to,url:location.href})
      else {await navigator.clipboard.writeText(location.href);tell('Link copied ♡')}
    }catch(error){
      if((error as Error).name!=='AbortError')tell(kind==='Save Polaroid'?'Couldn’t save the photo. Try again.':location.href)
    }
  }
  return <div className={'finale '+(open?'is-open':'')}>
    <Photo src={data.photos[4]||data.photos[0]} label="♡" index={1}/>
    <Photo src={data.photos[5]||data.photos[1]} label="♡" index={2}/>
    <button className="mini" disabled={open} onClick={()=>{set(true);feel('wax','wax');setTimeout(()=>feel('chime','celebrate'),420);say?.('We’re so happy ♡','love')}} aria-label="Open final note">
      <Cat mood={open?'love':'smile'}/><div className="mini-body"/><div className="mini-flap"/><i><Wax/></i><i><Wax/></i></button>
    {!open?<p className="nudge">open this one last…</p>:<div className="note"><p>{data.final||'That’s all. I just love you. ♡'}</p>
      <div>{(preview?['Save Polaroid']:['Share','Copy link','Save Polaroid']).map(k=><button key={k} onClick={()=>void action(k)}>{k}</button>)}</div>
      <small role="status">{message}</small></div>}
  </div>
}
const labels=['us','that night','my favourite','look at us','silly days','always']
export function Pages({data,feel,page,turn,preview,say}:Props&{page:number,turn:(n:number)=>void,preview:boolean}){
  const [yes,stamp]=useState(false)
  const [no,cry]=useState(false)
  const [tries,count]=useState(0)
  const [direction,set]=useState('unfolding')
  const [zoomed,zoom]=useState(-1)
  const [first,second]=splitLetter(data.letter)
  function go(n:number){
    cry(false);zoom(-1)
    set(n<page?'backward':'forward')
    feel('paper')
    turn(n)
  }
  const gallery=data.photos.length>3?data.photos:[data.photos[1]||data.photos[0],data.photos[2],data.photos[0]]
  const wishes=data.wishes.filter(Boolean)
  return <div className="book">
    <div className="undersheet"/><div className="undersheet"/>
    {page===8&&Array.from({length:22},(_,i)=><i className="rain" key={i} style={{left:i*29%98+'%',animationDelay:-i*.43+'s'}}>{i%5===0?<Cat heart={i%2===0} coat={(['ginger','grey','cream'] as const)[i%3]} mood={i%2?'wink':'smile'}/>:i%3===0?'★':i%2?'♥':'✦'}</i>)}
    <article inert={no&&page===7} key={page} className={'sheet paper p'+page+' '+direction}>
      {page===1&&<><small className="dateline">Somewhere close to midnight</small><h2 className="dear">Dear {data.to},</h2><Ink text={first} delay={direction==='unfolding'?1.9:.5}/>{data.tape&&<Photo src={data.photos[0]} label="us ♡"/>}<div className="deco top"><Fern/></div></>}
      {page===2&&<><Daisy/><Ink text={second||'Thank you for being here. ♡'}/><Coffee/><div className="peeker"><Cat mood="sleepy" coat="cream" heart={false}/></div></>}
      {page===3&&<><h2 className="underlined">A few moments I kept with this khat</h2><div className="gallery">{gallery.map((src,i)=><button key={i} className={zoomed===i?'close-up':''} aria-label={'Look closer: '+labels[i]} aria-pressed={zoomed===i} onClick={()=>{zoom(zoomed===i?-1:i);feel(zoomed===i?'paper':'shutter','tap')}}><Photo src={src} index={i} label={labels[i]}/></button>)}</div></>}
      {page===4&&<Secrets data={data} feel={feel} say={say}/>}
      {page===5&&<><h2 className="underlined">{data.headline}</h2>{wishes.length?[wishes.slice(0,3),wishes.slice(3)].filter(row=>row.length).map((row,i)=><div className="twine" key={i}><svg viewBox="0 0 300 26" preserveAspectRatio="none" aria-hidden="true"><path d="M0 3Q150 32 300 3" fill="none" stroke="#94703f" strokeWidth="2.6" strokeDasharray="5 1.5" vectorEffect="non-scaling-stroke"/></svg>{row.map((s,j)=><span key={j}><b>{s}</b></span>)}</div>):<p>Everything you haven’t dared to say out loud yet.</p>}<div className="peeker"><Cat mood="wow" coat="grey" heart={false}/></div></>}
      {page===6&&<><svg className="ribbonBow" viewBox="0 0 160 74" aria-hidden="true">
          <path fill="#951a3b" d="M80 24L23 62L45 59L48 73L80 35L111 73L114 55L138 59Z"/>
          <path fill="#c23549" stroke="#8b1931" strokeWidth="3" d="M80 24Q10 -21 15 25T80 31Q150 73 145 26T80 24"/>
          <path fill="none" stroke="#ff9484" strokeWidth="4" d="M23 19Q21 5 68 25M90 26Q136 4 137 18"/>
          <rect x="69" y="15" width="22" height="26" rx="6" fill="#aa1e3a"/>
        </svg>{data.memory&&<div className="memory"><small>MY FAVOURITE MEMORY OF US</small>{data.memory}</div>}<Ink text={data.closing||'Thank you. For all of it.'}/><div className="signature">yours, always,<strong>{data.from}</strong><svg viewBox="0 0 220 34" aria-hidden="true"><path pathLength="1" d="M4 18Q70 4 128 13T192 9Q204 -2 209 9Q211 18 197 27Q182 17 187 8Q193 2 197 11" fill="none" stroke="#8d2340" strokeWidth="2.6" strokeLinecap="round"/></svg></div><Fern/></>}
      {page===7&&<><h2><em>P.S.</em><br/>Will you still be with me in {data.year}?</h2>
        <div className={yes?'pair celebrating':'pair'}><Cat mood={yes?'love':'smile'} heart={false}/><Cat mood={yes?'love':'wink'} coat="grey"/></div>
        {yes?<><p className="seeyou">Yay! See you in {data.year} ♡</p><div className="imprint">PROMISE STAMPED<br/>{data.year} ✓</div></>:<div className="choices">
          <button className="spring" style={{scale:1.26**Math.min(tries,2)}} onClick={()=>{stamp(true);feel('stamp','stamp');setTimeout(()=>feel('chime','celebrate'),260);say?.('Yay!! ♡','love')}}>Yes!</button>
          <button className="nope" style={{scale:.84**Math.min(tries,3)}} onClick={()=>{cry(true);count(tries+1);feel('boing','pop');say?.('Aww…','cry')}}>No</button></div>}</>}
      {page===8&&<Finale data={data} feel={feel} preview={preview} say={say}/>}
    </article>
    {page===1&&direction==='unfolding'&&<div className="trifold" aria-hidden="true"><i/><i/><i/></div>}
    <button disabled={no&&page===7} className="arrow prev" aria-label="Previous page" onClick={()=>go(page-1)}>‹</button>
    {(page<7||page===7&&yes)&&<button className="arrow next" aria-label="Next page" onClick={()=>go(page+1)}>›</button>}
    <button className="folio" onClick={()=>page===8&&go(0)} disabled={page!==8}>{page===8?'↺ Read it again':'page '+page+' of 8'}</button>
    {no&&page===7&&<div role="dialog" aria-modal="true" aria-label="Why no?" className="cry"><h2>{tries>1?'Phir se no?!':'Why no, yaar?'}</h2><div className="pair"><Cat cry heart={false}/><Cat cry heart={false} coat="grey"/></div><button autoFocus className="spring" onClick={()=>{cry(false);feel('pop','tap');say?.('Phew.','smile')}}>Okay okay, going back ♡</button></div>}
  </div>
}
