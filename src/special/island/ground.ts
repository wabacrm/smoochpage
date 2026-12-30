import {CanvasTexture,Color,MeshStandardMaterial,NoColorSpace,RepeatWrapping,SRGBColorSpace,type Texture} from 'three'
import {paint} from './kit'

export const random=(seed:number)=>()=>(seed=(seed*16807)%2147483647)/2147483647
let cloud:CanvasTexture|null=null
// One small tile of soft, seamless noise feeds the grass, the sand, the sea of clouds and the northern lights.
export function noise(){
  if(cloud)return cloud
  const n=256,out=new Float32Array(n*n),rnd=random(9)
  for(const [cells,weight] of [[4,.5],[8,.27],[16,.15],[32,.08]]){
    const grid=Array.from({length:cells*cells},rnd),step=n/cells
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){const a=x/step,b=y/step,i=Math.floor(a),j=Math.floor(b),u=a-i,v=b-j,s=u*u*(3-2*u),t=v*v*(3-2*v),g=(p:number,q:number)=>grid[(q%cells)*cells+p%cells];out[y*n+x]+=weight*((g(i,j)*(1-s)+g(i+1,j)*s)*(1-t)+(g(i,j+1)*(1-s)+g(i+1,j+1)*s)*t)}
  }
  cloud=paint(n,n,c=>{const d=c.createImageData(n,n);for(let i=0;i<n*n;i++){const v=Math.max(0,Math.min(255,(out[i]-.5)*1.7*255+128));d.data.set([v,v,v,255],i*4)}c.putImageData(d,0,0)})
  cloud.colorSpace=NoColorSpace;cloud.wrapS=cloud.wrapT=RepeatWrapping;return cloud
}
let stones:CanvasTexture|null=null
// Rounded, uneven flagstones that repeat without a seam.
function flags(){
  if(stones)return stones
  const n=512,cells=7,rnd=random(31),dots=Array.from({length:cells*cells},(_,i)=>[(i%cells+.18+rnd()*.64)/cells,(Math.floor(i/cells)+.18+rnd()*.64)/cells,Math.floor(rnd()*6)]),tones=['#f3cbd9','#e9bfd3','#f8dcdc','#e2b9d6','#f6d3cf','#efd0e2'].map(t=>new Color(t).getHex()).map(h=>[h>>16&255,h>>8&255,h&255]),grout=[255,238,232]
  stones=paint(n,n,c=>{const d=c.createImageData(n,n)
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){let a=9,b=9,k=0;const u=x/n,v=y/n,i=Math.floor(u*cells),j=Math.floor(v*cells)
      for(let q=-2;q<3;q++)for(let p=-2;p<3;p++){const id=((j+q+cells)%cells)*cells+(i+p+cells)%cells,o=dots[id];let dx=Math.abs(o[0]-u),dy=Math.abs(o[1]-v);dx=Math.min(dx,1-dx);dy=Math.min(dy,1-dy);const r=Math.hypot(dx,dy);if(r<a){b=a;a=r;k=id}else if(r<b)b=r}
      const edge=(b-a)*cells,m=Math.max(0,Math.min(1,(edge-.07)/.09)),lit=.965+.05*Math.min(1,edge*2.2),t=tones[dots[k][2]]
      d.data.set([0,1,2].map(q=>(grout[q]*(1-m)+t[q]*lit*m)),(y*n+x)*4);d.data[(y*n+x)*4+3]=255}
    c.putImageData(d,0,0)})
  stones.colorSpace=SRGBColorSpace;stones.wrapS=stones.wrapT=RepeatWrapping;return stones
}
// Lawn, sand and path are mixed on the graphics card from a soft mask: red is path, green is lawn.
export function lawn(mask:Texture,span:[number,number,number,number],road=false){
  mask.colorSpace=NoColorSpace
  const uniforms={mask:{value:mask},soft:{value:noise()},flag:{value:flags()},span:{value:span},g0:{value:new Color(road?'#7cc63d':'#86dc52')},g1:{value:new Color(road?'#a6dd57':'#a5ea74')},g2:{value:new Color(road?'#5aa83a':'#6fce4c')},s0:{value:new Color('#e9a55f')},s1:{value:new Color('#f7c98a')},tar:{value:new Color('#5a4668')}}
  const m=new MeshStandardMaterial({roughness:1})
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,uniforms)
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 at;').replace('#include <begin_vertex>','#include <begin_vertex>\nat=(modelMatrix*vec4(position,1.)).xz;')
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 at;uniform sampler2D mask,soft,flag;uniform vec4 span;uniform vec3 g0,g1,g2,s0,s1,tar;').replace('#include <map_fragment>',`
      vec2 q=(at-span.xy)/span.zw;vec4 k=texture2D(mask,vec2(q.x,1.-q.y));
      float n=texture2D(soft,at*.031).r,f=texture2D(soft,at*.17+.4).r,h=texture2D(soft,at*.83).r;
      vec3 green=mix(g0,g1,smoothstep(.35,.7,n));green=mix(green,g2,smoothstep(.55,.85,f)*.35);green*=.94+.12*h;
      vec3 sand=mix(s0,s1,smoothstep(.3,.72,f))*(.95+.1*h);
      float edge=smoothstep(.32,.62,k.g+(f-.5)*.34);
      green=mix(vec3(.86,.83,.34),green,smoothstep(.45,.95,k.g+(f-.5)*.2));
      vec3 c=mix(sand,green,edge);
      float path=smoothstep(.2,.72,k.r+(h-.5)*.16);
      c=mix(c,${road?'tar*(.93+.14*h)':'texture2D(flag,at*.158).rgb'},path);
      diffuseColor.rgb=c;`)
  }
  m.customProgramCacheKey=()=>'lawn'+road
  return m
}
