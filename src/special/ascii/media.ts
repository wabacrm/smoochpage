import type {Cut,Shot,Source} from './engine'
import {pen,place,sheet} from './type'
export type Pick=Shot&{id:number,url?:string,start?:number,file?:File,mark?:string}
let id=0
export const pick=(src:Source,cut:Partial<Cut>={},more:Partial<Pick>={}):Pick=>({id:++id,src,cut:{x:.5,y:.42,z:1,...cut},...more})
const at='/assets/gift-scenes/'
async function image(url:string){const i=new Image();i.src=url;await i.decode();return i}
/** Decoded photos are huge. Keep only what the artwork can use. */
function shrink(i:HTMLImageElement,most:number){const k=Math.min(1,most/Math.max(i.naturalWidth,i.naturalHeight));const o=sheet(i.naturalWidth*k,i.naturalHeight*k),c=pen(o);c.imageSmoothingQuality='high';c.drawImage(i,0,0,o.width,o.height);return o}
export function openVideo(url:string){
  return new Promise<HTMLVideoElement>((yes,no)=>{
    const v=document.createElement('video');v.muted=true;v.playsInline=true;v.loop=true;v.preload='auto';v.src=url
    const stop=window.setTimeout(()=>no(new Error('slow')),15000)
    v.onloadeddata=()=>{clearTimeout(stop);if(v.videoWidth)yes(v);else no(new Error('no picture'))};v.onerror=()=>{clearTimeout(stop);no(new Error('format'))};v.load()
  })
}
export async function sample(mode:number):Promise<Pick[]>{
  if(mode===5)return [pick(await openVideo(at+'sample-girl.mp4'),{y:.4})]
  if(mode===4){const [main,all]=await Promise.all([image(at+'sample-duo.webp'),image(at+'sample-tiles.webp')]);return [pick(main,{y:.4}),...Array.from({length:32},(_,i)=>{const o=sheet(112);pen(o).drawImage(all,i%8*112,Math.floor(i/8)*112,112,112,0,0,112,112);return pick(o,{y:.5})})]}
  if(mode===1){const [boy,her]=await Promise.all([image(at+'sample-boy.webp'),image(at+'portrait.webp')]);return [pick(boy,{y:.45}),pick(her,{x:.47,y:.36,z:1.5})]}
  if(mode===0){const list=await Promise.all(['portrait','sample-duo','sample-bestie','birthday'].map(s=>image(at+s+'.webp')));return list.map((i,n)=>pick(i,[{},{},{y:.4},{}][n]))}
  return [pick(await image(at+(mode===3?'sample-bestie':'portrait')+'.webp'),mode===3?{x:.45,y:.36,z:1.08}:{})]
}
const hex=async(data:BufferSource)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),b=>b.toString(16).padStart(2,'0')).join('')
/** Recognises the same file again without sending it anywhere. The two ends are enough, and quick for a long video. */
async function markOf(file:File){const end=1024*1024;return hex(await new Blob([String(file.size),file.slice(0,end),file.slice(Math.max(end,file.size-end))]).arrayBuffer())}
/** One value for one artwork: these photos with these names. Framing, shape and style stay free to change. */
export const artwork=(slug:string,names:string[],shots:Pick[])=>hex(new TextEncoder().encode(JSON.stringify([slug,names,shots.map(s=>s.mark).sort()])))
export async function read(file:File,mode:number,index:number):Promise<Pick>{
  return {...await open(file,mode,index),file,mark:await markOf(file)}
}
async function open(file:File,mode:number,index:number):Promise<Pick>{
  const url=URL.createObjectURL(file)
  if(mode===5){try{return pick(await openVideo(url),{y:.4},{url,start:0})}catch(e){URL.revokeObjectURL(url);throw e}}
  try{const i=await image(url);if(i.naturalWidth<40||i.naturalHeight<40)throw new Error('small');return pick(shrink(i,mode===4&&index?320:mode===0?1000:1800),mode===1&&index?{y:.38,z:1.7}:{})}finally{URL.revokeObjectURL(url)}
}
export function drop(list:Pick[]){for(const p of list){if(p.src instanceof HTMLVideoElement){p.src.pause();p.src.removeAttribute('src');p.src.load()}else if(p.src instanceof HTMLCanvasElement)p.src.width=p.src.height=0;if(p.url)URL.revokeObjectURL(p.url)}}
export function peek(canvas:HTMLCanvasElement,p:Pick,cut=p.cut){const c=pen(canvas);c.fillStyle='#000';c.fillRect(0,0,canvas.width,canvas.height);place(c,p.src,cut,{x:0,y:0,w:canvas.width,h:canvas.height})}
