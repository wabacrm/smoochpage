// Encodes a film frame by frame, so nothing is dropped however slow the device is, and writes a plain MP4.
type Sample={data:Uint8Array,key:boolean}
const text=(s:string)=>[...s].map(c=>c.charCodeAt(0)),u16=(n:number)=>[n>>>8&255,n&255],u32=(n:number)=>[n>>>24&255,n>>>16&255,n>>>8&255,n&255]
const flat=(parts:(number[]|Uint8Array)[])=>{const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let at=0;for(const p of parts){out.set(p,at);at+=p.length}return out}
const box=(name:string,...parts:(number[]|Uint8Array)[])=>{const body=flat(parts);return flat([u32(body.length+8),text(name),body])}
const matrix=[...u32(65536),...u32(0),...u32(0),...u32(0),...u32(65536),...u32(0),...u32(0),...u32(0),...u32(0x40000000)]
export function mux(samples:Sample[],avcC:Uint8Array,w:number,h:number,fps:number):Uint8Array[]{
  const step=512,scale=fps*step,length=samples.length*step,zero=u32(0)
  const keys=samples.flatMap((s,i)=>s.key?[i+1]:[])
  const ftyp=box('ftyp',text('isom'),u32(512),text('isomiso2avc1mp41'))
  const avc1=box('avc1',[0,0,0,0,0,0,0,1],new Uint8Array(16),u16(w),u16(h),u32(0x480000),u32(0x480000),zero,u16(1),new Uint8Array(32),u16(24),[255,255],box('avcC',avcC))
  const moov=(offset:number)=>box('moov',
    box('mvhd',zero,zero,zero,u32(scale),u32(length),u32(65536),u16(256),new Uint8Array(10),matrix,new Uint8Array(24),u32(2)),
    box('trak',box('tkhd',u32(3),zero,zero,u32(1),zero,u32(length),new Uint8Array(16),matrix,u32(w*65536),u32(h*65536)),
      box('mdia',box('mdhd',zero,zero,zero,u32(scale),u32(length),u16(0x55c4),u16(0)),box('hdlr',zero,zero,text('vide'),new Uint8Array(12),text('Video\0')),
        box('minf',box('vmhd',u32(1),new Uint8Array(8)),box('dinf',box('dref',zero,u32(1),box('url ',u32(1)))),
          box('stbl',box('stsd',zero,u32(1),avc1),box('stts',zero,u32(1),u32(samples.length),u32(step)),box('stss',zero,u32(keys.length),keys.flatMap(u32)),
            box('stsc',zero,u32(1),u32(1),u32(samples.length),u32(1)),box('stsz',zero,zero,u32(samples.length),samples.flatMap(s=>u32(s.data.length))),box('stco',zero,u32(1),u32(offset)))))))
  const size=samples.reduce((n,s)=>n+s.data.length,0),head=ftyp.length+moov(0).length+8
  return [ftyp,moov(head),flat([u32(size+8),text('mdat')]),...samples.map(s=>s.data)]
}
export async function encoderFor(w:number,h:number,fps:number):Promise<VideoEncoderConfig|null>{
  if(typeof VideoEncoder==='undefined'||typeof VideoFrame==='undefined')return null
  for(const codec of ['avc1.640028','avc1.4d0028','avc1.42e028','avc1.42e01f']){
    const config:VideoEncoderConfig={codec,width:w,height:h,bitrate:9e6,framerate:fps,avc:{format:'avc'}}
    try{if((await VideoEncoder.isConfigSupported(config)).supported)return config}catch{/* try the next profile */}
  }
  return null
}
const breathe=()=>new Promise<void>(done=>{const c=new MessageChannel();c.port1.onmessage=()=>{c.port1.close();done()};c.port2.postMessage(0)})
/** Returns null when `stopped` says so. Throws if the browser's encoder gives up. */
export async function encode(canvas:HTMLCanvasElement,config:VideoEncoderConfig,seconds:number,draw:(t:number)=>void|Promise<void>,progress:(p:number)=>void,stopped:()=>boolean):Promise<Blob|null>{
  const fps=config.framerate??30,count=Math.round(seconds*fps),samples:Sample[]=[];let avcC:Uint8Array|null=null,failed:unknown=null,last=-1
  const encoder=new VideoEncoder({error:e=>{failed=e},output:(chunk,meta)=>{
    const d=meta?.decoderConfig?.description
    if(d&&!avcC)avcC=ArrayBuffer.isView(d)?new Uint8Array(d.buffer,d.byteOffset,d.byteLength).slice():new Uint8Array(d as ArrayBuffer).slice()
    if(chunk.timestamp<=last)failed=Error('Frames came back out of order');last=chunk.timestamp
    const data=new Uint8Array(chunk.byteLength);chunk.copyTo(data);samples.push({data,key:chunk.type==='key'})
  }})
  try{
    encoder.configure(config)
    for(let i=0;i<count;i++){
      if(failed)throw failed
      if(stopped())return null
      await draw(i/(count-1))
      const frame=new VideoFrame(canvas,{timestamp:Math.round(i*1e6/fps),duration:Math.round(1e6/fps)})
      encoder.encode(frame,{keyFrame:i%(fps*2)===0});frame.close();progress((i+1)/count)
      await breathe()
      for(let since=performance.now();encoder.encodeQueueSize>3&&!failed&&!stopped();){
        if(performance.now()-since>12000)throw Error('The encoder stopped responding')
        await new Promise(done=>setTimeout(done,4))
      }
    }
    await Promise.race([encoder.flush(),new Promise((_,no)=>setTimeout(()=>no(Error('The encoder stopped responding')),20000))])
    if(failed)throw failed
    if(!avcC||samples.length!==count)throw Error('Only '+samples.length+' of '+count+' frames were encoded')
    return new Blob(mux(samples,avcC,config.width,config.height,fps) as BlobPart[],{type:'video/mp4'})
  }finally{if(encoder.state!=='closed')encoder.close()}
}
