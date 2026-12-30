import {useState} from 'react'
import {Copy,ExternalLink,Send} from 'lucide-react'
/** What the maker sees once the gift has a link of its own. */
export function Sent({url,to}:{url:string,to:string}){
  const [note,say]=useState('')
  const copy=()=>navigator.clipboard.writeText(url).then(()=>say('Copied ♡')).catch(()=>say('Press and hold the link to copy it.'))
  async function share(){
    if(!navigator.share)return copy()
    try{await navigator.share({title:'A little something for '+to,url})}catch(e){if((e as Error).name!=='AbortError')void copy()}
  }
  return <div className="sent">
    <p>It’s ready. Only people with this link can open it.</p>
    <a href={url} target="_blank" rel="noreferrer">{url.replace(/^https?:\/\//,'')}</a>
    <div><button className="spring" onClick={()=>void share()}><Send size={17}/> Share</button><button onClick={()=>void copy()}><Copy size={16}/> Copy link</button>
      <button onClick={()=>window.open(url,'_blank','noopener')}><ExternalLink size={16}/> Open it</button></div>
    <p role="status">{note}</p>
  </div>
}
