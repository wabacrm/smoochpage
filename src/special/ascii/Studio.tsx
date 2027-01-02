import {useCallback,useEffect,useRef,useState,type PointerEvent as Touch} from 'react'
import {Link} from 'react-router-dom'
import {Download,Film as FilmIcon,ImagePlus,Pause,Play,Share2,X} from 'lucide-react'
import {haptic} from '../../utils/haptics'
import {modes,rest,type Cut,type Film,type Shape,type Style} from './engine'
import {createFilm} from './films'
import {encode,encoderFor} from './mp4'
import {artwork,drop,peek,read,sample,type Pick} from './media'
import {measure,stampUnpaid} from './type'
import {stash,unstash} from '../draft'
import {call,CheckoutError,useOrder} from '../order'
import {news} from '../handoff'
import {prices} from '../prices'
import {Unlock} from './Unlock'
import '../all.css'

const ratio:Record<Shape,[number,number]>={'9:16':[1080,1920],'1:1':[1080,1080],'16:9':[1920,1080]}
const shapes:{id:Shape,label:string}[]=[{id:'9:16',label:'Story 9:16'},{id:'1:1',label:'Square 1:1'},{id:'16:9',label:'Wide 16:9'}]
const themes=['rose','night','gold','espresso','film','video']
const still=()=>typeof window!=='undefined'&&!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const MB=1024*1024

/** Drag to move, slide to zoom. The page redraws when the finger lifts, not on every pixel. */
function Crop({item,label,wide,change,remove}:{item:Pick,label:string,wide?:boolean,change:(cut:Cut)=>void,remove?:()=>void}){
  const canvas=useRef<HTMLCanvasElement>(null),[cut,set]=useState(item.cut),from=useRef<{x:number,y:number,cut:Cut}|null>(null)
  useEffect(()=>{const show=()=>{if(canvas.current)peek(canvas.current,item,cut)};show();const v=item.src;if(v instanceof HTMLVideoElement){v.addEventListener('seeked',show);return ()=>v.removeEventListener('seeked',show)}},[item,cut])
  const nudge=(dx:number,dy:number,base=cut)=>{
    const [w,h]=measure(item.src),box=canvas.current!,k=Math.max(box.width/w,box.height/h)*base.z,hx=box.width/k/w/2,hy=box.height/k/h/2
    return {...base,x:Math.max(hx,Math.min(1-hx,base.x-dx*2*hx)),y:Math.max(hy,Math.min(1-hy,base.y-dy*2*hy))}
  }
  const move=(e:Touch)=>{const f=from.current,b=canvas.current!.getBoundingClientRect();if(f)set(nudge((e.clientX-f.x)/b.width,(e.clientY-f.y)/b.height,f.cut))}
  const end=()=>{if(from.current){from.current=null;change(cut)}}
  return <figure className={'as-crop '+(wide?'wide':'')}>
    <canvas ref={canvas} width={wide?300:220} height={wide?150:220} tabIndex={0} role="img" aria-label={label+'. Drag, or use the arrow keys, to position it.'}
      onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);from.current={x:e.clientX,y:e.clientY,cut:nudge(0,0)}}} onPointerMove={move} onPointerUp={end} onPointerCancel={end}
      onKeyDown={e=>{const d=({ArrowLeft:[.05,0],ArrowRight:[-.05,0],ArrowUp:[0,.05],ArrowDown:[0,-.05]} as Record<string,number[]>)[e.key];if(d){e.preventDefault();const c=nudge(d[0],d[1]);set(c);change(c)}}}/>
    {remove&&<button className="as-remove" aria-label={'Remove '+label} onClick={remove}><X/></button>}
    <figcaption>{label}</figcaption>
    <input type="range" aria-label={'Zoom '+label} min={1} max={4} step={.05} value={cut.z} onChange={e=>set({...cut,z:+e.target.value})} onPointerUp={()=>change(cut)} onKeyUp={()=>change(cut)}/>
  </figure>
}
type Saved={file:File,url:string}
type Kept={files:File[],cuts:Cut[],starts:(number|undefined)[],to:string,from:string}
export default function Studio({mode}:{mode:number}){
  const [slug,title,copy,max,seconds]=modes[mode],limit=Number(max),video=mode===5
  const [shots,set]=useState<Pick[]>([]),[own,mine]=useState(false),[to,first]=useState('Meera'),[from,second]=useState('Aarav'),[names,commit]=useState(['Meera','Aarav'])
  const [style,change]=useState<Style>('Words'),[rows,detail]=useState(mode===4?100:120),[shape,form]=useState<Shape>(mode<2||video?'9:16':'1:1')
  const [status,say]=useState(''),[busy,wait]=useState(true),[progress,report]=useState(-1),[playing,play]=useState(()=>!still()),[saved,keep]=useState<Saved|null>(null),[look,peekAt]=useState(0)
  const canvas=useRef<HTMLCanvasElement>(null),film=useRef<Film|null>(null),clock=useRef(0),hold=useRef(0),scrub=useRef<HTMLInputElement>(null),recorder=useRef<MediaRecorder|null>(null),mounted=useRef(true),list=useRef<Pick[]>([]),token=useRef(0)
  const exporting=progress>=0
  // Payment. The print names this artwork. A payment covers two: the one bought, and one change to it.
  const order=useOrder(slug),{saved:bill,keep:note,latest,check}=order,[print,mark]=useState(''),covered=bill?.versions||[],paid=!!bill?.url
  const clean=paid&&covered.includes(print),spare=paid&&!clean&&covered.length<2,bare=useRef(false)
  useEffect(()=>{bare.current=clean||!own},[clean,own])
  useEffect(()=>{list.current=shots},[shots])
  useEffect(()=>{let on=true;mark('');if(own)void artwork(slug,names,shots).then(p=>{if(on)mark(p)}).catch(()=>{});return ()=>{on=false}},[own,slug,names,shots])
  const working=useRef(false),halt=useRef<(message?:string)=>void>(()=>{})
  useEffect(()=>{
    mounted.current=true;const mark=++token.current
    const load=async()=>{
      // The emailed link carries the key to a paid artwork. It is kept here and taken out of the address bar.
      const key=/^#a=([a-z0-9]{12})\.([a-f0-9]{40})$/.exec(location.hash)
      if(key){
        history.replaceState(history.state,'',location.pathname)
        if(latest()?.id!==key[1])note({id:key[1],token:key[2],amount:0,stamp:''})
        const r=await check()
        if(r?.status==='paid'){first(r.to||'');second(r.from||'')}
        if(mounted.current)say(r?.status==='paid'?'Your payment is here. Choose the same photos and names to save your artwork.':'That link has expired, or its payment was refunded.')
      }
      const kept=latest()||key?await unstash<Kept>('art:'+slug):undefined,got:Pick[]=[]
      if(kept?.files?.length)try{
        for(const [i,file] of kept.files.entries())got.push({...await read(file,mode,i),cut:kept.cuts[i],start:kept.starts[i]})
        if(mounted.current&&token.current===mark){first(kept.to);second(kept.from);commit([kept.to.trim()||'You',kept.from.trim()||'Me']);mine(true);say('');return set(got)}
      }catch{/* the browser cleared them; start from the sample */}
      drop(got)
      const s=await sample(mode);if(mounted.current&&token.current===mark)set(s);else drop(s)
    }
    load().catch(()=>{if(mounted.current){wait(false);say('Choose your own to begin.')}})
    return ()=>{mounted.current=false;token.current=-1;halt.current();film.current?.dispose();film.current=null;drop(list.current);list.current=[]}
  },[mode,slug,note,latest,check])
  useEffect(()=>()=>{if(saved)URL.revokeObjectURL(saved.url)},[saved])
  useEffect(()=>{const id=window.setTimeout(()=>commit([to.trim()||'You',from.trim()||'Me']),450);return ()=>clearTimeout(id)},[to,from])
  // A new photo, crop, name or format sets the page of type again.
  useEffect(()=>{
    if(!shots.length||!canvas.current)return
    let alive=true;wait(true)
    const id=window.setTimeout(async()=>{
      await Promise.all(['800 20px Nunito','700 20px Nunito'].map(f=>document.fonts.load(f).catch(()=>[])))
      const surface=canvas.current;if(!alive||!surface)return
      const [w,h]=ratio[shape],k=exporting||window.innerWidth>900?1:.667
      film.current?.dispose();film.current=null;surface.width=Math.round(w*k);surface.height=Math.round(h*k)
      try{film.current=createFilm(surface,{mode,shots,to:names[0],from:names[1],style,rows});film.current.draw(clock.current,hold.current);if(!bare.current&&!exporting)stampUnpaid(surface)}catch{say('That was too much for this device. Try fewer or smaller photos.')}
      wait(false)
    },60)
    return ()=>{alive=false;clearTimeout(id)}
  },[shots,names,style,rows,shape,mode,exporting])
  // The video plays only while someone can see it.
  useEffect(()=>{
    const v=shots[0]?.src;if(!(v instanceof HTMLVideoElement))return
    const start=shots[0].start??0,keepIn=()=>{if(v.currentTime>=start+8||v.currentTime<start-.3)v.currentTime=start}
    if(Math.abs(v.currentTime-start)>8)v.currentTime=start
    v.addEventListener('timeupdate',keepIn);if(playing)v.play().catch(()=>{});else v.pause()
    return ()=>v.removeEventListener('timeupdate',keepIn)
  },[shots,playing,exporting])
  useEffect(()=>{
    let frame=0,last=0,shown=-1
    const loop=(now:number)=>{
      frame=requestAnimationFrame(loop);const gap=now-last;if(gap<30)return
      last=now;const f=film.current;if(!f)return
      if(playing&&!exporting&&!busy){clock.current=Math.min(1,clock.current+Math.min(gap,120)/1000/seconds);if(clock.current>=1){clock.current=rest[mode];play(false)}}
      const target=held.current?1:0;hold.current+=(target-hold.current)*.26;if(Math.abs(target-hold.current)<.01)hold.current=target
      const state=clock.current*1e4+hold.current+(bare.current?.5:0);if(exporting)return
      if(state===shown&&!video)return
      shown=state;f.draw(clock.current,hold.current);if(!bare.current)stampUnpaid(canvas.current!);if(scrub.current&&document.activeElement!==scrub.current)scrub.current.value=String(Math.round(clock.current*1000))
    }
    frame=requestAnimationFrame(loop);return ()=>cancelAnimationFrame(frame)
  },[playing,exporting,busy,seconds,mode,video])
  const held=useRef(false),press=(on:boolean)=>{if(on&&!held.current)haptic('tap');held.current=on}

  async function load(files:File[],replace=-1){
    if(!files.length)return
    const mark=++token.current;wait(true);say('');keep(null)
    const room=replace>=0?1:own&&limit>1&&mode!==1?limit-shots.length:limit,base=replace>=0?replace:own&&limit>1&&mode!==1?shots.length:0,got:Pick[]=[],bad:string[]=[]
    for(const file of files.slice(0,room)){
      if(video?!file.type.startsWith('video/'):!file.type.startsWith('image/'))bad.push(file.name+' isn’t '+(video?'a video.':'a photo.'))
      else if(file.size>(video?200:30)*MB)bad.push(file.name+' is too large.')
      else try{got.push(await read(file,mode,base+got.length))}catch{bad.push('This browser can’t open '+file.name+'. Try a '+(video?'MP4.':'JPG or PNG.'))}
      if(token.current!==mark){drop(got);return}
    }
    if(got.length){
      let next:Pick[],old:Pick[]=[]
      if(mode===1&&replace>=0){next=[...shots];old=[next[replace]];next[replace]=got[0]}
      else if(replace>=0){next=[...shots];old=[next[replace]];next[replace]=got[0]}
      else if(own&&limit>1&&mode!==1)next=[...shots,...got]
      else{next=mode===1&&got.length===1?[got[0],shots[1]]:got;old=shots.filter(s=>!next.includes(s))}
      set(next);mine(true);clock.current=0;play(!still());if(still())clock.current=rest[mode]
      window.setTimeout(()=>drop(old),600)
    }else wait(false)
    say([files.length>room?mode===4?'You can add up to 60 memories. The first '+room+' were added.':'You can use up to '+limit+'. The first '+room+' were added.':'',...bad].filter(Boolean).join(' '))
  }
  // Any edit makes the last saved file and message out of date.
  const fresh=()=>{keep(null);say('')}
  const recut=(i:number,cut:Cut)=>{fresh();set(shots.map((s,j)=>j===i?{...s,cut}:s))}
  const remove=(i:number)=>{const gone=shots[i];fresh();peekAt(0);set(shots.filter((_,j)=>j!==i));window.setTimeout(()=>drop([gone]),600)}
  const finish=useCallback((blob:Blob,ext:string)=>{const file=new File([blob],`smoochpage-${slug}.${ext}`,{type:blob.type}),url=URL.createObjectURL(file),a=document.createElement('a');a.href=url;a.download=file.name;a.click();keep({file,url})},[slug])
  const keepFiles=()=>stash('art:'+slug,{files:shots.map(s=>s.file!),cuts:shots.map(s=>s.cut),starts:shots.map(s=>s.start),to,from} satisfies Kept)
  /** Every clean save is agreed with the server first, for the artwork that was paid for. */
  async function allowed(save:()=>void){
    if(!bill?.url||!print)return
    say('One moment…');wait(true)
    try{
      const r=await call<{versions:string[]}>('unlock',{id:bill.id,token:bill.token,product:slug,print})
      note({...bill,versions:r.versions});bare.current=true;void keepFiles()
      wait(false);say('');save()
    }catch(e){wait(false);void check();say((e as Error).message)}
  }
  async function buy(email:string,phone:string){
    if(!print)throw new CheckoutError('Choose your own '+(video?'video':'photos')+' first.')
    // Kept on this device, so a reload or a payment app that closes the page doesn't lose them.
    void keepFiles()
    const before=latest();if(before?.url)note(null)
    let done=false
    try{done=await order.pay(await order.save({product:slug,print,to:names[0],from:names[1]},print),email,names[1],{phone,prior:before?.url?before:null})}
    finally{const now=latest();if(done&&now)note({...now,versions:[print]});else if(before?.url)note(before)}
    return done
  }
  function png(){
    say('Drawing the large picture…');wait(true)
    window.setTimeout(()=>{
      const [w,h]=ratio[shape],big=document.createElement('canvas');big.width=w*2;big.height=h*2
      try{
        const f=createFilm(big,{mode,shots,to:names[0],from:names[1],style,rows});f.draw(clock.current>.45?clock.current:rest[mode],0)
        big.toBlob(b=>{f.dispose();big.width=big.height=0;wait(false);if(b){finish(b,'png');say('Saved at '+w*2+' × '+h*2+'.')}else say('This device ran out of room for the large picture. Save the video instead.')},'image/png')
      }catch{big.width=0;wait(false);say('This device ran out of room for the large picture. Save the video instead.')}
    },60)
  }
  // The film is encoded frame by frame from a full-size canvas. Browsers without an encoder record it live instead.
  function film24(){
    if(typeof VideoEncoder==='undefined'&&(typeof MediaRecorder==='undefined'||!canvas.current?.captureStream)){say('This browser can’t record video. Save the picture instead, or open this page in Chrome.');return}
    // Busy from the first moment, so recording waits for the full-size film instead of catching the resize.
    say('');keep(null);play(false);wait(true);report(0)
  }
  useEffect(()=>{
    if(!exporting||busy||recorder.current||working.current||!film.current||!canvas.current)return
    const surface=canvas.current,made=film.current,v=shots[0].src;let off=false,shown=-1
    const seek=(to:number)=>new Promise<void>(done=>{const m=v as HTMLVideoElement,end=()=>{clearTimeout(id);m.removeEventListener('seeked',end);done()},id=window.setTimeout(end,700);m.addEventListener('seeked',end);m.currentTime=to})
    working.current=true;halt.current=message=>{off=true;working.current=false;halt.current=()=>{};if(!mounted.current)return;clock.current=rest[mode];report(-1);if(message)say(message)}
    void (async()=>{
      const config=await encoderFor(surface.width,surface.height,30);if(off)return
      if(!config){working.current=false;live();return}
      try{
        const start=shots[0].start??0,span=v instanceof HTMLVideoElement?Math.min(8,v.duration-start)-.05:0
        if(v instanceof HTMLVideoElement)v.pause()
        const blob=await encode(surface,config,seconds,async t=>{if(span>0)await seek(start+t*seconds%span);clock.current=t;made.draw(t,0)},p=>{const n=Math.min(99,Math.floor(p*100));if(n!==shown){shown=n;if(!off)report(n)}},()=>off)
        if(blob&&!off){halt.current('Your video is saved.');finish(blob,'mp4')}
      }catch{if(!off)halt.current('This device couldn’t finish the video. Try the square shape, or save the picture.')}
    })()
    function live(){
    if(typeof MediaRecorder==='undefined'||!canvas.current?.captureStream){halt.current('This browser can’t record video. Save the picture instead, or open this page in Chrome.');return}
    const type=['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm','video/mp4'].find(s=>MediaRecorder.isTypeSupported(s))
    let r:MediaRecorder
    try{r=new MediaRecorder(canvas.current.captureStream(30),{mimeType:type,videoBitsPerSecond:9e6})}catch{report(-1);say('This browser can’t record video. Save the picture instead.');return}
    recorder.current=r;const parts:Blob[]=[];let frame=0,start=0
    const stop=(message='')=>{cancelAnimationFrame(frame);frame=-1;halt.current=()=>{};document.removeEventListener('visibilitychange',away);r.stream.getTracks().forEach(x=>x.stop());recorder.current=null;if(!mounted.current)return;clock.current=rest[mode];report(-1);if(message)say(message)}
    const away=()=>{if(document.hidden&&r.state!=='inactive'){r.onstop=()=>stop('Recording stopped because this page was hidden. Keep it open and try again.');r.stop()}}
    halt.current=message=>{r.onstop=null;if(r.state!=='inactive')r.stop();stop(message)}
    r.ondataavailable=e=>{if(e.data.size)parts.push(e.data)}
    r.onerror=()=>{r.onstop=null;stop('The recording failed. Try again, or save the picture.')}
    r.onstop=()=>{const blob=new Blob(parts,{type:r.mimeType||type});stop();if(blob.size>2000){finish(blob,/mp4/.test(blob.type)?'mp4':'webm');say('Your video is saved.')}else say('No frames were recorded. Please try again.')}
    if(v instanceof HTMLVideoElement){v.currentTime=shots[0].start??0;v.play().catch(()=>{})}
    document.addEventListener('visibilitychange',away);made.draw(0,0);r.start(1000)
    const step=(now:number)=>{if(recorder.current!==r)return;start||=now;const t=Math.min(1,(now-start)/1000/seconds);clock.current=t;film.current?.draw(t,0);const p=Math.floor(t*100);if(p!==shown){shown=p;report(p)}if(t<1)frame=requestAnimationFrame(step);else window.setTimeout(()=>{if(r.state!=='inactive')r.stop()},150)}
    frame=requestAnimationFrame(step)
    }
  },[exporting,busy,shots,seconds,mode,finish])
  const cancel=()=>{if(recorder.current||working.current)halt.current('Recording cancelled.');else{report(-1);say('Recording cancelled.')}}
  const share=async()=>{if(!saved)return;try{await navigator.share({files:[saved.file],title})}catch{/* closed the share sheet */}}
  const sharable=saved&&typeof navigator!=='undefined'&&navigator.canShare?.({files:[saved.file]})
  const clip=shots[0]?.src,long=clip instanceof HTMLVideoElement&&clip.duration>8.3?clip.duration-8:0
  const input=(label:string,index=-1,many=false)=><label className="as-pick"><ImagePlus/><span>{label}</span><input type="file" multiple={many} accept={video?'video/*':'image/*'} onChange={e=>{void load(Array.from(e.target.files||[]),index);e.target.value=''}}/></label>
  return <main className={'sp-gift ascii-studio '+themes[mode]}>
    <header><Link to="/special">SmoochPage</Link><Link to="/special/art">All art gifts</Link></header>
    <div className="as-layout">
      <section className={'as-stage s'+shape.replace(':','x')} aria-label="Preview">
        <div className="as-frame"><canvas ref={canvas} width={720} height={720} tabIndex={0} role="img" aria-label={title+' preview. Hold to see the real '+(video?'video':'photo')+'.'}
          onPointerDown={e=>{if(!exporting){e.currentTarget.setPointerCapture(e.pointerId);press(true)}}} onPointerUp={()=>press(false)} onLostPointerCapture={()=>press(false)} onPointerCancel={()=>press(false)}
          onKeyDown={e=>{if(e.key===' '&&!exporting){e.preventDefault();press(true)}}} onKeyUp={()=>press(false)} onBlur={()=>press(false)} onContextMenu={e=>e.preventDefault()}/>
          {busy&&<p className="as-busy">{exporting?'Setting up the full-size film…':'Setting the type…'}</p>}
          {!own&&!busy&&!exporting&&<span className="as-sample">Sample</span>}</div>
        <div className="as-bar"><button aria-label={playing?'Pause':'Play'} disabled={exporting} onClick={()=>{if(!playing&&clock.current>=rest[mode]-.005)clock.current=0;play(!playing)}}>{playing?<Pause/>:<Play/>}</button>
          <input ref={scrub} type="range" aria-label="Film position" min={0} max={1000} defaultValue={0} disabled={exporting} onChange={e=>{play(false);clock.current=+e.target.value/1000}} onPointerUp={e=>e.currentTarget.blur()}/><small>{seconds}s</small></div>
        <p className="as-hold">Touch and hold the {video?'video':'photo'}</p>
      </section>
      <section className="as-panel">
        <h1>{title}</h1><p>{copy}</p>
        <fieldset disabled={exporting}>
          {mode===1?<div className="as-pair">{['Who stands in front','Whose eyes'].map((s,i)=><div key={s}><b>{s}</b>{own&&shots[i]&&<Crop key={shots[i].id} item={shots[i]} label={i?'Eyes':'Portrait'} wide={!!i} change={c=>recut(i,c)}/>}{input(own?'Change':'Add photo',i)}</div>)}</div>
          :<>{mode===4&&<ol className="as-steps"><li>Choose one clear photo of their face</li><li>Add up to 60 more, if you like</li><li>Watch the memories find their places</li></ol>}
            {own&&mode!==0&&<Crop key={shots[0].id} item={shots[0]} label={video?'Video':mode===4?'Main photo':'Photo'} change={c=>recut(0,c)}/>}
            {own&&mode===0&&<><Crop key={shots[Math.min(look,shots.length-1)].id} item={shots[Math.min(look,shots.length-1)]} label={'Photo '+(Math.min(look,shots.length-1)+1)+' of '+shots.length} change={c=>recut(Math.min(look,shots.length-1),c)} remove={shots.length>1?()=>remove(Math.min(look,shots.length-1)):undefined}/>{shots.length>1&&<div className="as-chips" role="group" aria-label="Photos">{shots.map((s,i)=><button key={s.id} aria-pressed={look===i} aria-label={'Photo '+(i+1)} onClick={()=>peekAt(i)}>{i+1}</button>)}</div>}</>}
            {own&&mode===4&&<p className="as-note">{shots.length-1?shots.length-1+' memories added.':'Using pieces of this photo as the memories.'}{shots.length>1&&<button onClick={()=>{const gone=shots.slice(1);set([shots[0]]);window.setTimeout(()=>drop(gone),600)}}>Clear memories</button>}</p>}
            {!!long&&own&&<label className="as-line">Start at<input type="range" min={0} max={long} step={.1} defaultValue={0} onChange={e=>{(clip as HTMLVideoElement).currentTime=+e.target.value}} onPointerUp={e=>set([{...shots[0],start:+e.currentTarget.value}])} onKeyUp={e=>set([{...shots[0],start:+e.currentTarget.value}])}/></label>}
            {!own?input(video?'Choose a video':mode===4?'Choose their photo':limit>1?'Choose up to '+limit+' photos':'Choose a photo',-1,limit>1):mode===4||mode===0?<>{shots.length<limit&&input(mode===4?'Add memories':'Add more photos',-1,true)}{mode===4&&input('Change main photo',0)}</>:input(video?'Change video':'Change photo',0)}</>}
          <div className="as-names"><label>{mode===1?'Whose eyes':'Their name'}<input value={to} maxLength={24} onChange={e=>{keep(null);first(e.target.value)}}/></label><label>Your name<input value={from} maxLength={24} onChange={e=>{keep(null);second(e.target.value)}}/></label></div>
          <div className="as-chips" role="group" aria-label="Shape">{shapes.map(s=><button key={s.id} aria-pressed={shape===s.id} onClick={()=>{fresh();form(s.id)}}>{s.label}</button>)}</div>
          {mode!==0&&mode!==4&&<div className="as-chips" role="group" aria-label="Style">{(['Words','Colour','ASCII'] as const).map(s=><button key={s} aria-pressed={style===s} onClick={()=>{fresh();change(s)}}>{s==='ASCII'?'Symbols':s}</button>)}</div>}
          {mode!==0&&<label className="as-line">{mode===4?'Smaller tiles':'Finer words'}<input type="range" min={mode===4?64:70} max={mode===4?150:170} step={2} defaultValue={rows} onPointerUp={e=>{fresh();detail(+e.currentTarget.value)}} onKeyUp={e=>detail(+e.currentTarget.value)}/></label>}
        </fieldset>
        <div className="as-save">{exporting?<><button className="spring" disabled>Saving {progress}%</button><button onClick={cancel}>Cancel</button><progress max={100} value={progress}/></>
          :clean||spare||paid&&!own?<><button className="spring" disabled={busy||!own||!print} onClick={()=>void allowed(film24)}><FilmIcon/>Save the video</button><button disabled={busy||!own||!print} onClick={()=>void allowed(png)}><Download/>Save a picture</button>{sharable&&<button onClick={share}><Share2/>Share it</button>}</>:null}</div>
        {spare&&own&&print&&!exporting&&<p className="as-note">You’ve changed the photos or names since paying. Your payment includes one change, and saving this will use it.</p>}
        {paid&&!own&&<p className="as-note">Paid ♡ Choose your {video?'video':'photos'} to save your artwork.</p>}
        {!clean&&!spare&&!(paid&&!own)&&!exporting&&<Unlock again={paid} ready={own&&!!print&&!busy} what={video?'video':'photos'} price={prices[slug]} email={bill?.email} phone={bill?.phone} note={order.returned&&order.settled?news[order.returned]:''} hold={!order.settled||order.returned==='done'||order.returned==='review'} buy={buy}/>}
        <p role="status">{exporting?'Drawing every frame. Keep this page open.':status}</p>
        <small>Your {video?'video stays':'photos stay'} on this device and {video?'is':'are'} never uploaded.</small>
      </section>
    </div>
  </main>
}
