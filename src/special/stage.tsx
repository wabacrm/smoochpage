import {useState} from 'react'
import {downloadPolaroid} from './Polaroid'
import type {Gift} from './gifts'
import './tokens.css'
import './stage.css'
export function Keepsake({data,preview,photo}:{data:Gift,preview?:boolean,photo?:string}){
  const [status,set]=useState('')
  const title=data.kind==='sorry'?'Maaf kiya ♡':'Happy birthday!'
  return <div className="sg-keepsake">
    <button onClick={async()=>{if(preview)return set('The Polaroid comes with the finished gift.');try{await downloadPolaroid(data.to,data.from,photo||data.photos[0],title)}catch{set('Couldn’t save this image. Try again.')}}}>Save Polaroid</button>
    {!preview&&<button onClick={async()=>{try{
      if(navigator.share)await navigator.share({url:location.href,title})
      else{await navigator.clipboard.writeText(location.href);set('Link copied!')}
    }catch{set('You can copy this page’s address to share.')}}}>Share</button>}
    <small role="status">{status}</small>
  </div>
}
