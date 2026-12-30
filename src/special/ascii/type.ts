import type {Cut,Source,Style} from './engine'
export type Box={x:number,y:number,w:number,h:number}
export type RGB=[number,number,number]
export type Pen=CanvasRenderingContext2D
export const SERIF='Georgia,"Times New Roman",serif',SANS='Nunito,system-ui,sans-serif',MONO='ui-monospace,Menlo,Consolas,monospace'
export function sheet(w:number,h=w){const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c}
export const pen=(c:HTMLCanvasElement,read=false)=>c.getContext('2d',{willReadFrequently:read})!
export const clamp=(x:number,a=0,b=1)=>Math.max(a,Math.min(b,x))
export const mix=(a:number,b:number,t:number)=>a+(b-a)*t
/** Smooth 0 to 1 between two moments of the film. */
export const seg=(t:number,a:number,b:number)=>{const k=clamp((t-a)/(b-a));return k*k*(3-2*k)}
/** Fades in, holds, fades out. */
export const span=(t:number,a:number,b:number,fade=.02)=>Math.min(seg(t,a,a+fade),1-seg(t,b-fade,b))
export const noise=(i:number)=>{const s=Math.sin(i*127.1+11.7)*43758.5453;return s-Math.floor(s)}
export const rgb=(c:RGB,a=1)=>`rgba(${c.map(Math.round).join()},${a})`
export function measure(s:Source):[number,number]{return s instanceof HTMLVideoElement?[s.videoWidth,s.videoHeight]:s instanceof HTMLImageElement?[s.naturalWidth,s.naturalHeight]:[s.width,s.height]}
/** Fills a box with the chosen part of a photo, never stretching it or leaving a gap. */
export function place(c:Pen,src:Source,cut:Cut,b:Box){
  const [w,h]=measure(src);if(!w||!h)return
  const k=Math.max(b.w/w,b.h/h)*Math.max(1,cut.z),sw=b.w/k,sh=b.h/k
  c.drawImage(src,clamp(cut.x*w-sw/2,0,w-sw),clamp(cut.y*h-sh/2,0,h-sh),sw,sh,b.x,b.y,b.w,b.h)
}
/** How solid a point of the box is. Edges melt into the background. */
export type Feather=(u:number,v:number)=>number
export const soft=(l:number,t=l,r=l,b=t):Feather=>(u,v)=>{const e=(d:number,s:number)=>s?seg(d,0,s):1;return e(u,l)*e(1-u,r)*e(v,t)*e(1-v,b)}
export type Light={map:Uint8ClampedArray,l:Float32Array,w:number,h:number}
/**
 * Reads light from the photo on a small grid. Levels stretch to the photo's own range and local contrast is lifted,
 * because type covers only part of the paper: without that, faces turn to grey soup.
 */
export function createEye(gw:number,gh:number,feather:Feather,tint:RGB,style:Style,floor=0){
  const small=sheet(gw,gh),c=pen(small,true),n=gw*gh,l=new Float32Array(n),sum=new Float32Array((gw+1)*(gh+1)),edge=new Float32Array(n)
  for(let i=0;i<n;i++)edge[i]=feather((i%gw+.5)/gw,(Math.floor(i/gw)+.5)/gh)
  const out=new ImageData(gw,gh),paper=sheet(gw,gh),write=pen(paper),bins=new Uint32Array(64)
  let lo=-1,hi=1
  return {l,edge,paper,look(src:Source,cut:Cut,area:Box){
    c.fillStyle='#000';c.fillRect(0,0,gw,gh);c.imageSmoothingQuality='medium';place(c,src,cut,area)
    const px=c.getImageData(0,0,gw,gh).data;bins.fill(0);let count=0
    for(let i=0;i<n;i++){l[i]=(px[i*4]*.2126+px[i*4+1]*.7152+px[i*4+2]*.0722)/255;if(edge[i]>.35){bins[Math.min(63,Math.floor(l[i]*64))]++;count++}}
    let a=0,b=63;for(let s=0;a<63&&(s+=bins[a])<count*.02;)a++;for(let s=0;b>a+6&&(s+=bins[b])<count*.012;)b--
    const A=a/64,B=(b+1)/64;if(lo<0){lo=A;hi=B}else{lo+=(A-lo)*.08;hi+=(B-hi)*.08} // video levels drift instead of flickering
    for(let y=0;y<gh;y++)for(let x=0,r=0;x<gw;x++){r+=l[y*gw+x];sum[(y+1)*(gw+1)+x+1]=sum[y*(gw+1)+x+1]+r}
    const R=Math.max(3,Math.round(Math.min(gw,gh)*.07))
    for(let y=0;y<gh;y++)for(let x=0;x<gw;x++){
      const i=y*gw+x,x0=Math.max(0,x-R),x1=Math.min(gw,x+R+1),y0=Math.max(0,y-R),y1=Math.min(gh,y+R+1)
      const mean=(sum[y1*(gw+1)+x1]-sum[y0*(gw+1)+x1]-sum[y1*(gw+1)+x0]+sum[y0*(gw+1)+x0])/((x1-x0)*(y1-y0))
      let v=clamp((l[i]+(l[i]-mean)*.55-lo)/Math.max(.12,hi-lo));v=Math.pow(v,.62)
      const e=edge[i],lit=Math.max(v*e,floor),k=i*4,glow=clamp((v-.66)*2.4)*.62
      for(let q=0;q<3;q++){
        const own=style==='Colour'?px[k+q]/Math.max(20,l[i]*255)*225:tint[q]
        out.data[k+q]=clamp(mix(own,255,style==='Colour'?glow*.35:glow),0,255)
      }
      out.data[k+3]=lit*255;l[i]=lit
    }
    write.putImageData(out,0,0)
  }}
}
export type Eye=ReturnType<typeof createEye>
const sizes=new Map<string,number[]>()
function widths(list:string[],font:string){
  const key=font+list.join();let w=sizes.get(key)
  if(!w){const c=pen(sheet(1));c.font=font.replace('$','100px');w=list.map(s=>c.measureText(s).width/100);sizes.set(key,w);if(sizes.size>12)sizes.delete(sizes.keys().next().value!)}
  return w
}
/**
 * Sets a page of phrases in white. Fine rows go where the photo has light or detail, double-height rows in the calm
 * shadows, so a face stays sharp and even while the words around it stay readable.
 */
export function typeset(w:number,h:number,row:number,phrases:string[],eye?:Eye,gw=0,gh=0,font=`800 $ ${SANS}`){
  const out=sheet(w,h),c=pen(out),size=widths(phrases,font);let next=0
  c.fillStyle=c.strokeStyle='#fff';c.textBaseline='middle';c.textAlign='left'
  const run=(x0:number,x1:number,y:number,tall:number)=>{
    c.save();c.beginPath();c.rect(x0,y-tall/2,x1-x0,tall);c.clip();c.font=font.replace('$',tall*.98+'px');c.lineWidth=tall*.05
    for(let x=x0-(x0===0?noise(next)*tall*3:0);x<x1;next++){const i=next%phrases.length;c.fillText(phrases[i],x,y+tall*.04);c.strokeText(phrases[i],x,y+tall*.04);x+=(size[i]+.24)*tall*.98}
    c.restore()
  }
  const band=row*2,step=row*7
  for(let y=0;y<h;y+=band){
    if(!eye){run(0,w,y+row/2,row);run(0,w,y+row*1.5,row);continue}
    const fine:boolean[]=[]
    for(let x=0;x<w;x+=step){
      let lo=1,hi=0
      for(let v=Math.floor(y/h*gh);v<Math.min(gh,Math.ceil((y+band)/h*gh));v++)for(let u=Math.floor(x/w*gw);u<Math.min(gw,Math.ceil((x+step)/w*gw));u++){const l=eye.l[v*gw+u];lo=Math.min(lo,l);hi=Math.max(hi,l)}
      fine.push(hi-lo>.16||hi>.42)
    }
    for(let i=0;i<fine.length;){let j=i;while(j<fine.length&&fine[j]===fine[i])j++;const x0=i*step,x1=Math.min(w,j*step);if(fine[i]){run(x0,x1,y+row/2,row);run(x0,x1,y+row*1.5,row)}else run(x0,x1,y+row,band);i=j}
  }
  return out
}
const ramp=' .,:;~+=ox*#%@'
/** Classic symbols, one line of type per row so even video stays quick. */
export function symbols(c:Pen,w:number,h:number,row:number,eye:Eye,gw:number,gh:number){
  c.font=`700 ${row*1.08}px ${MONO}`;c.textBaseline='middle';c.textAlign='left';c.fillStyle='#fff'
  const wide=c.measureText('MMMMMMMMMM').width/10,cols=Math.ceil(w/wide)
  for(let y=row/2;y<h+row/2;y+=row){let s='';const v=Math.min(gh-1,Math.floor(y/h*gh))*gw;for(let i=0;i<cols;i++)s+=ramp[Math.min(ramp.length-1,Math.ceil(eye.l[v+Math.min(gw-1,Math.floor((i+.5)*wide/w*gw))]*(ramp.length-1)))];c.fillText(s,0,y)}
}
/** Light shines through the type: every visible pixel belongs to a letter. */
export function ink(c:Pen,type:HTMLCanvasElement|null,paper:HTMLCanvasElement,w:number,h:number){
  if(type){c.globalCompositeOperation='copy';c.drawImage(type,0,0,w,h)}
  c.globalCompositeOperation='source-in';c.imageSmoothingEnabled=true;c.drawImage(paper,0,0,w,h);c.globalCompositeOperation='source-over'
}
export type Portrait={art:HTMLCanvasElement,photo:HTMLCanvasElement,refresh:()=>void,develop:()=>void}
/** A photo as type, plus the real photo with the same soft edges. moving=true keeps both live for video. */
export function portrait(src:Source,cut:Cut,w:number,h:number,row:number,phrases:string[],o:{tint:RGB,style:Style,feather:Feather,floor?:number,box?:Box,moving?:boolean}):Portrait{
  const fine=o.moving?1.35:2,gw=Math.max(8,Math.round(w/row*fine)),gh=Math.max(8,Math.round(h/row*fine)),b=o.box??{x:0,y:0,w,h}
  // The page of words may be larger than the photo: map page positions into the photo's own box.
  const outside:Feather=(u,v)=>{const x=(u*w-b.x)/b.w,y=(v*h-b.y)/b.h;return x<0||y<0||x>1||y>1?0:o.feather(x,y)}
  const eye=createEye(gw,gh,outside,o.tint,o.style,o.floor),sb={x:b.x/w*gw,y:b.y/h*gh,w:b.w/w*gw,h:b.h/h*gh}
  const art=sheet(w,h),ac=pen(art),photo=sheet(o.moving?w/2:w,o.moving?h/2:h),pc=pen(photo),mask=sheet(gw,gh),mc=pen(mask),m=new ImageData(gw,gh)
  for(let i=0;i<gw*gh;i++)m.data[i*4+3]=eye.edge[i]*255
  mc.putImageData(m,0,0)
  let type:HTMLCanvasElement|null=null,done=false
  const refresh=()=>{
    eye.look(src,cut,sb)
    if(o.style==='ASCII'){ac.clearRect(0,0,w,h);symbols(ac,w,h,row,eye,gw,gh);ink(ac,null,eye.paper,w,h)}
    else{type??=typeset(w,h,row,phrases,o.moving?undefined:eye,gw,gh);ink(ac,type,eye.paper,w,h)}
    if(!o.moving)type=null
  }
  // The real photo with the same soft edges. For video, only drawn while someone is looking at it.
  const develop=()=>{if(!o.moving&&done)return;done=true
    const k=photo.width/w;pc.globalCompositeOperation='copy';pc.drawImage(mask,0,0,photo.width,photo.height);pc.globalCompositeOperation='source-in'
    place(pc,src,cut,{x:b.x*k,y:b.y*k,w:b.w*k,h:b.h*k})
    pc.globalCompositeOperation='source-over'
  }
  refresh();develop()
  return {art,photo,refresh,develop}
}
export const free=(...all:(HTMLCanvasElement|undefined)[])=>all.forEach(c=>{if(c)c.width=c.height=0})

/** Stamped over every preview until the artwork is paid for. */
export function stampUnpaid(canvas:HTMLCanvasElement){
  const c=pen(canvas),u=Math.min(canvas.width,canvas.height)/100
  c.save();c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.globalCompositeOperation='source-over';c.font=`800 ${u*8.5}px Nunito,sans-serif`;c.textAlign='center';c.textBaseline='middle';c.lineWidth=u*.35;c.fillStyle='#ffffff61';c.strokeStyle='#0000004d'
  c.translate(canvas.width/2,canvas.height/2);c.rotate(-.42)
  const reach=Math.ceil(Math.hypot(canvas.width,canvas.height)/2/(u*26))
  for(let y=-reach;y<=reach;y++)for(let x=-reach;x<=reach;x++){const px=(x*62+(y%2?31:0))*u,py=y*26*u;c.strokeText('NOT PAID',px,py);c.fillText('NOT PAID',px,py)}
  c.restore()
}
