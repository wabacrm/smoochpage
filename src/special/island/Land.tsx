import {useEffect,useMemo,useRef,type RefObject} from 'react'
import {useFrame} from '@react-three/fiber'
import {BackSide,BufferAttribute,BufferGeometry,Color,DoubleSide,Float32BufferAttribute,InstancedMesh,MeshStandardMaterial,Object3D,PlaneGeometry,RingGeometry,type Group,type Mesh,type MeshBasicMaterial,type ShaderMaterial,type Sprite} from 'three'
import type {Actor} from '../Couple'
import {activities,carnival,guests,locationFor,spot} from './activities'
import {lawn,noise,random} from './ground'
import {clear,heartShape,Many,Prop,Sign,Title,paint,type Part,type V3} from './kit'

const shore=(a:number)=>26.2+.9*Math.sin(a*3+.4)+.6*Math.sin(a*5+1.6)+.25*Math.sin(a*11)
const green=(a:number)=>21.4+.7*Math.sin(a*3+.9)+.45*Math.sin(a*7)
const ring=Array.from({length:61},(_,i)=>{const a=i/60*Math.PI*2;return [Math.sin(a)*(12.9+.7*Math.sin(a*4)),Math.cos(a)*(12.7+.5*Math.cos(a*3))] as [number,number]})
const paths:[number,number][][]=[[[0,21.5],[0,17],[.2,13],[0,9],[0,4.5]],ring,
  [[-4.6,1.2],[-7,2.6],[-9.6,2.4],[-12.8,2.9]],[[4.6,.8],[7.4,1.9],[10,1.5],[12.9,2]],[[-3.6,-3.8],[-5.6,-6.4]],[[3.6,-3.8],[5.6,-6.4]],[[0,-4],[0,-7]],
  [[12.4,5.2],[14.6,7],[16.6,10]],[[12.8,-1],[15.6,-1.4],[18,-1.6]],[[-13,-3],[-15,-3.8]],[[-11.6,6.6],[-14,7.6]],[[8.6,-9.8],[10.6,-6.8]],[[-9,9.4],[-8.6,11.6]]]
const beds:[number,number][]=[[-3.4,7.3],[3.4,7.3],[-6.9,5.4],[7.6,-2.6],[-7.4,-1.3],[4.5,11.6],[-4.6,11.4],[14.6,8.8],[-13.6,12.4]]
export const near=(x:number,z:number,gap:number)=>paths.every(p=>p.every(([u,v],i)=>{if(!i)return true;const [a,b]=p[i-1],dx=u-a,dz=v-b,t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)));return Math.hypot(x-a-dx*t,z-b-dz*t)>gap}))
const stops=activities.map((_,i)=>[locationFor(i),spot(i,0,0,3.2)] as const),roomy=(x:number,z:number,gap:number)=>stops.every(([a,b])=>Math.hypot(x-a[0],z-a[1])>gap&&Math.hypot(x-b[0],z-b[2])>gap*.8)&&guests.every(([a,b])=>Math.hypot(x-a,z-b)>gap*.8)
const plain=(x:number,z:number,gap=1.05)=>Math.hypot(x,z)>5.7&&Math.hypot(x-carnival[0],z-carnival[1])>carnival[2]+.35&&Math.hypot(x,z-8.6)>2.7&&Math.hypot(x,z)<green(Math.atan2(x,z))-.5&&near(x,z,gap)&&beds.every(([a,b])=>Math.hypot(x-a,z-b)>1.1)
function scatter(n:number,seed:number,gap?:number,ok=(x:number,z:number)=>plain(x,z,gap)){const out:V3[]=[],rnd=random(seed);for(let k=0;out.length<n&&k<n*9;k++){const a=rnd()*Math.PI*2,r=Math.sqrt(rnd())*22,x=Math.sin(a)*r,z=Math.cos(a)*r;if(ok(x,z))out.push([x,0,z])}return out}

const span=60
function mask(){return paint(1024,1024,c=>{const k=1024/span,X=(v:number)=>(v+span/2)*k
  c.fillStyle='#000';c.fillRect(0,0,1024,1024);c.globalCompositeOperation='lighter'
  for(const [grow,a] of [[.55,.25],[.15,.25],[-.25,.25],[-.65,.25]]){c.fillStyle=`rgba(0,255,0,${a})`;c.beginPath();for(let i=0;i<=160;i++){const t=i/160*Math.PI*2,r=green(t)+grow;c.lineTo(X(Math.sin(t)*r),X(Math.cos(t)*r))}c.fill()}
  c.lineCap=c.lineJoin='round'
  for(const w of [2.7,2.3,1.9,1.5]){c.strokeStyle='rgba(66,0,0,1)';c.lineWidth=w*k;c.beginPath();for(const p of paths)p.forEach(([x,y],i)=>c[i?'lineTo':'moveTo'](X(x),X(y)));c.stroke()}
})}
const seaShader={
  vertexShader:`varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
  fragmentShader:`varying vec3 w;uniform float t,dusk;uniform sampler2D soft;
  float fluff(vec2 p){return texture2D(soft,p+t*.0011).r*.62+texture2D(soft,p*2.7-t*.0016).r*.27+texture2D(soft,p*7.1).r*.11;}
  void main(){float r=length(w.xz);vec2 p=w.xz*.0085;float n=fluff(p),lit=fluff(p+vec2(-.006,.008));
  float c=smoothstep(.44,.62,n);vec3 lav=mix(vec3(.39,.31,.70),vec3(.50,.41,.78),smoothstep(.3,.5,n));
  vec3 puff=mix(vec3(.80,.70,.90),vec3(1.,.96,.95),smoothstep(-.09,.07,n-lit+.012));vec3 col=mix(lav,puff,c);
  col=mix(col,vec3(1.,.80,.79),smoothstep(60.,175.,r)*.82);
  col=mix(col,col*vec3(.17,.15,.42)+vec3(.02,.015,.07),dusk);gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
  }`
}
const nightShader={
  vertexShader:`varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 d;uniform float t,dusk,glow;uniform sampler2D soft;
  float hash(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5);}
  void main(){vec3 n=normalize(d);float h=n.y,a=atan(n.x,n.z);
  vec3 c=mix(vec3(.34,.13,.24),vec3(.05,.035,.22),smoothstep(-.02,.28,h));c=mix(c,vec3(.018,.02,.12),smoothstep(.25,.8,h));
  vec2 g=vec2(a*46.,h*62.),cell=floor(g),f=fract(g)-.5;float s=hash(cell);vec2 o=vec2(hash(cell+7.),hash(cell+13.))*.6-.3;
  c+=smoothstep(.13,.0,length(f-o))*step(.86,s)*(.55+.45*sin(t*(1.+s*3.)+s*90.))*smoothstep(.02,.2,h);
  vec3 m=normalize(vec3(.86,.44,.62));float k=distance(n,m);c+=vec3(1.,.97,.88)*smoothstep(.047,.043,k)+vec3(.5,.45,.7)*smoothstep(.34,.04,k)*.35;
  float ray=texture2D(soft,vec2(a*1.15+t*.004,.2+t*.002)).r*texture2D(soft,vec2(a*5.3-t*.006,.6)).r;ray=smoothstep(.22,.5,ray);
  float base=.10+.05*sin(a*3.+t*.12),up=smoothstep(base-.012,base+.02,h)*exp(-max(0.,h-base)*(7.5-4.*ray));
  c+=mix(vec3(.12,.95,.78),vec3(.42,.22,.9),smoothstep(base,base+.34,h))*ray*up*glow*1.5;
  gl_FragColor=vec4(c,dusk);
  #include <colorspace_fragment>
  }`
}
function skyMap(){
  const rnd=random(11)
  return paint(2048,1024,c=>{
    const g=c.createLinearGradient(0,0,0,530);for(const [a,b] of [[0,'#6c8be6'],[.3,'#8d98e4'],[.55,'#bda2dc'],[.76,'#eeabbb'],[.9,'#fcb6a8'],[1,'#ffc9b4']] as const)g.addColorStop(a,b);c.fillStyle=g;c.fillRect(0,0,2048,1024)
    for(let i=0;i<150;i++){c.fillStyle='#fff';c.globalAlpha=.2+rnd()*.6;c.beginPath();c.arc(rnd()*2048,rnd()*330,.5+rnd(),0,7);c.fill()}
    c.globalAlpha=1
    const puff=(x:number,y:number,r:number,tone:string,a:number)=>{const q=c.createRadialGradient(x,y,r*.15,x,y,r);q.addColorStop(0,`rgba(${tone},${a})`);q.addColorStop(.6,`rgba(${tone},${a*.82})`);q.addColorStop(1,`rgba(${tone},0)`);c.fillStyle=q;c.fillRect(x-r,y-r,r*2,r*2)}
    for(let i=0;i<17;i++){
      const x=i*120+rnd()*70,y=215+rnd()*190,s=.55+rnd()*.8,balls=Array.from({length:8},(_,j)=>[x+(j-3.5)*25*s+rnd()*10,y-Math.sin((j+.5)/8*Math.PI)*26*s*(.7+rnd()*.6),(19+Math.sin((j+.5)/8*Math.PI)*21)*s])
      for(const shift of [-2048,0,2048]){for(const [a,b,r] of balls)puff(a+shift,b+7*s,r*1.1,'226,178,214',.5);for(const [a,b,r] of balls)puff(a+shift-2,b-3*s,r,'255,246,244',.9)}
    }
  })
}
function plazaMap(){return paint(1024,1024,c=>{
  const k=1024/10.8;c.translate(512,512);c.fillStyle='#efe2ea';c.fillRect(-512,-512,1024,1024)
  const rings=[[5.4,4.75,26,['#dcd3ea','#cfc6e4','#e5dbec']],[4.68,3.95,24,['#b9b1d8','#c7bde0','#ada7d2']],[3.88,3.3,22,['#8e5f8e','#9b6a97','#815383']],[3.23,2.5,16,['#c5badd','#b6add6','#d3c8e4']],[2.43,0,10,['#e7d8e6','#dccbe2']]] as const
  rings.forEach(([a,b,n,tones],q)=>{for(let i=0;i<n;i++){const gap=.045/a,r=i/n*Math.PI*2+q*.13,e=(i+1)/n*Math.PI*2+q*.13;c.fillStyle=tones[(i*5+q)%tones.length];c.beginPath();c.arc(0,0,a*k,r+gap,e-gap);c.arc(0,0,b*k,e-gap*a/Math.max(.6,b),r+gap*a/Math.max(.6,b),true);c.fill()}})
})}
function stageMap(){return paint(1024,1024,c=>{
  const k=1024/(carnival[2]*2),R=carnival[2];c.translate(512,512)
  for(let i=0;i<36;i++){c.fillStyle=['#ffd98a','#f58cab','#9fdcc0','#fff0dc'][i%4];c.beginPath();c.moveTo(0,0);c.arc(0,0,R*k,i/36*Math.PI*2,(i+1)/36*Math.PI*2);c.fill()}
  for(let i=0;i<24;i++){c.fillStyle=i%2?'#f0648f':'#ffe6cf';c.beginPath();c.moveTo(0,0);c.arc(0,0,(R-.62)*k,i/24*Math.PI*2,(i+1)/24*Math.PI*2);c.fill()}
  c.fillStyle='#ffc34a';c.beginPath();c.arc(0,0,1.25*k,0,7);c.fill();c.fillStyle='#f0648f';c.beginPath();c.moveTo(0,.8*k);c.bezierCurveTo(-1.7*k,-.35*k,-.75*k,-1.15*k,0,-.42*k);c.bezierCurveTo(.75*k,-1.15*k,1.7*k,-.35*k,0,.8*k);c.fill()
})}

const trunk:Part[]=Array.from({length:9},(_,i)=>['can',[Math.sin(i*.2)*.5*i*.21,i*.5+.22,0],[.27-i*.015,.54,.27-i*.015],i%2?'#c9743a':'#e2934c',[0,0,-.045*i],.23-i*.015] as Part)
const top:[number,number]=[.93,4.55]
const palm:Part[]=[...trunk,...Array.from({length:9},(_,i)=>['leaf',[top[0],top[1]+(i%2)*.08,0],[.36,i%2?1.95:2.25,i%2?.75:1.15],['#1fa065','#2db56f','#178a5c'][i%3],[0,i*.698,0]] as Part),...[0,2.1,4.2].map(a=>['ball',[top[0]+Math.sin(a)*.2,top[1]-.16,Math.cos(a)*.2],[.15,.16,.15],'#8c4f2c'] as Part)]
const bush:Part[]=[['ball',[0,.3,0],[.62,.46,.55],'#4fb95a'],['ball',[.46,.22,.12],[.4,.32,.38],'#66c964'],['ball',[-.44,.2,.12],[.38,.32,.36],'#3fa653'],...Array.from({length:5},(_,i)=>['ball',[Math.sin(i*2.3)*.46,.4+Math.cos(i*3)*.16,.36+Math.cos(i*1.7)*.12],[.07,.07,.06],['#ff6f98','#ffa63f','#ffe27a'][i%3]] as Part)]
const mushroom:Part[]=[['can',[0,.24,0],[.15,.48,.15],'#ffe9d6',[0,0,0],.11],['ball',[0,.52,0],[.43,.27,.43],'#ee5a80'],['ball',[0,.47,0],[.4,.1,.4],'#ffd9df'],...[0,1,2,3,4].map(i=>['ball',[Math.sin(i*1.26)*.27,.66-i%2*.05,Math.cos(i*1.26)*.27],[.07,.04,.07],'#fff3ea'] as Part),['can',[.42,.14,.14],[.08,.28,.08],'#ffe9d6'],['ball',[.42,.31,.14],[.22,.15,.22],'#f5779a']]
const bed:Part[]=[['ball',[0,.02,0],[1,.17,1],'#5b4570'],...Array.from({length:17},(_,i)=>['ball',[Math.sin(i*.3696)*1.02,.07,Math.cos(i*.3696)*1.02],[.2,.14,.17],i%2?'#efe6f3':'#d6cbe4'] as Part),...Array.from({length:19},(_,i)=>{const a=i*2.4,r=.16+(i%5)*.15;return ['ball',[Math.sin(a)*r,.27+(i%3)*.06,Math.cos(a)*r],[.17,.16,.17],['#e8404d','#48b85c','#ffa63f','#36a052','#f4688f','#5cc863','#ffd34f'][i%7]] as Part})]
const lamp:Part[]=[['can',[0,.08,0],[.3,.16,.3],'#c79c79',[0,0,0],.24],['box',[0,.55,0],[.2,.9,.2],'#d9b18b'],['box',[0,1.02,0],[.46,.1,.46],'#c79c79'],['box',[-.17,1.24,-.17],[.07,.36,.07],'#d9b18b'],['box',[.17,1.24,-.17],[.07,.36,.07],'#d9b18b'],['box',[-.17,1.24,.17],[.07,.36,.07],'#d9b18b'],['box',[.17,1.24,.17],[.07,.36,.07],'#d9b18b'],['cone',[0,1.58,0],[.44,.32,.44],'#b98a68',[0,Math.PI/4,0],4]]
const seat:Part[]=[...[0,1,2].map(i=>['box',[0,.46,-.16+i*.19],[1.7,.07,.16],i%2?'#c9743a':'#b8652f'] as Part),...[0,1].map(i=>['box',[0,.78+i*.22,-.32],[1.7,.16,.06],i%2?'#c9743a':'#b8652f'] as Part),...[-1,1].flatMap(s=>[['box',[s*.72,.22,.14],[.09,.46,.09],'#8a4722'],['box',[s*.72,.52,-.32],[.09,1.04,.09],'#8a4722']] as Part[])]
const pole:Part[]=[...Array.from({length:7},(_,i)=>['can',[0,.2+i*.4,0],[.07,.4,.07],i%2?'#fff3ec':'#e8436d'] as Part),['ball',[0,2.95,0],[.14,.14,.14],'#ffc34a'],['can',[0,3.4,0],[.01,.9,.01],'#fff']]
const bunch:Part[]=[['ball',[0,4.05,0],[.27,.33,.27],'#ff8f3f'],['ball',[.27,3.82,.1],[.25,.3,.25],'#3fc7a5'],['ball',[-.25,3.82,.04],[.25,.3,.25],'#a879e8']]
const parcel:Part[]=[['box',[0,.3,0],[.66,.6,.6],'#fff'],['box',[0,.62,0],[.74,.12,.68],'#fff'],['box',[0,.34,0],[.13,.68,.69],'#ffcf4f'],['box',[0,.34,0],[.75,.67,.12],'#ffcf4f'],['ball',[-.12,.75,0],[.14,.09,.06],'#ffcf4f',[0,0,.4]],['ball',[.12,.75,0],[.14,.09,.06],'#ffcf4f',[0,0,-.4]]]
const star:Part[]=[['star',[0,.05,0],[.2,.2,.12],'#ff5c5c',[-Math.PI/2,0,0]]],rock:Part[]=[['ball',[0,.08,0],[.55,.26,.42],'#fff'],['ball',[.5,.04,.2],[.26,.15,.22],'#fff']]
const lights:[number,number][]=[[-2.3,17.4],[2.3,17.4],[-2.5,13.2],[2.5,13.2],[-2.7,10.2],[2.7,10.2]]
export const seats:[number,number,number][]=[[-4.9,17.4,.4],[14.7,-8.6,-1],[-16.8,2.6,1.4],[-5.9,8.9,.9],[7.4,6.2,-2.2]]

export function useBlades(at:V3[]){
  // ---- grass: thousands of blades, one draw call, a breath of wind
  const time=useRef({value:0})
  const field=useMemo(()=>{
    const g=new BufferGeometry(),pos:number[]=[],col:number[]=[],nor:number[]=[],root=new Color('#5cbb3f'),tip=new Color('#3f9a3a')
    for(const [a,x,l] of [[0,-.05,.85],[1.9,.04,1.05],[3.9,.02,.7]]){const s=Math.sin(a),c=Math.cos(a),w=.042;pos.push(x-w*c,-.03,-w*s, x+w*c,-.03,w*s, x+.07*s,l*.27,.07*c);for(const q of [root,root,tip])col.push(q.r,q.g,q.b);nor.push(0,1,0,0,1,0,0,1,0)}
    g.setAttribute('position',new Float32BufferAttribute(pos,3));g.setAttribute('normal',new Float32BufferAttribute(nor,3));g.setAttribute('color',new Float32BufferAttribute(col,3))
    const m=new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:1}),wind=time.current
    m.onBeforeCompile=s=>{clear(s);s.uniforms.wind=wind;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float wind;').replace('#include <begin_vertex>','#include <begin_vertex>\nvec3 root=instanceMatrix[3].xyz;transformed.x+=max(0.,position.y)*(.35*sin(wind*1.7+root.x*.6+root.z*.4)+.12*sin(wind*4.1+root.x*3.));')
      s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')}
    m.customProgramCacheKey=()=>'blades'
    const mesh=new InstancedMesh(g,m,at.length),o=new Object3D(),shade=new Color()
    at.forEach(([x,,z],i)=>{o.position.set(x,0,z);o.rotation.set(0,i*1.7,0);o.scale.setScalar(.3+(i*13%10)*.028);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,shade.setScalar(i%6?.9+(i%5)*.07:1.45))})
    mesh.receiveShadow=true;mesh.frustumCulled=false;return mesh
  },[at])
  useFrame(({clock})=>{time.current.value=clock.elapsedTime})
  useEffect(()=>()=>{field.geometry.dispose();(field.material as MeshStandardMaterial).dispose();field.dispose()},[field])
  return field
}
export type Sky={sun:RefObject<number>,dusk:RefObject<number>,rain:RefObject<number>,glow:RefObject<number>}
export function Land({rich,sun,dusk,rain,glow,away}:{rich:boolean,away:boolean}&Sky){
  const sky=useMemo(skyMap,[]),plaza=useMemo(plazaMap,[]),stage=useMemo(stageMap,[])
  const turf=useMemo(()=>lawn(mask(),[-span/2,-span/2,span,span]),[])
  const beach=useMemo(()=>{const g=new PlaneGeometry(span,span,130,130);g.rotateX(-Math.PI/2);const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),a=Math.atan2(x,z),r=Math.hypot(x,z),d=shore(a)-r,e=green(a)-r;p.setY(i,d<0?-2.4:-.22*Math.max(0,Math.min(1,-e/1.6))-1.6*Math.pow(Math.max(0,1-d/2.4),3))}g.computeVertexNormals();return g},[])
  const pad=useMemo(()=>paint(256,256,c=>{const g=c.createRadialGradient(128,110,20,128,128,170);g.addColorStop(0,'#ff9fc0');g.addColorStop(1,'#ee6796');c.fillStyle=g;c.fillRect(0,0,256,256)}),[])
  useEffect(()=>()=>{for(const o of [sky,plaza,stage,turf,beach,pad])o.dispose()},[sky,plaza,stage,turf,beach,pad])
  const sea=useRef<ShaderMaterial>(null),dome=useRef<Mesh>(null),night=useRef<Mesh>(null),disc=useRef<Sprite>(null)
  const uniforms=useMemo(()=>({t:{value:0},dusk:{value:0},glow:{value:0},soft:{value:noise()}}),[])
  const tone=useMemo(()=>[new Color('#c9b9d6'),new Color('#ffffff'),new Color('#b86a78')],[])
  const flare=useMemo(()=>paint(256,256,c=>{const g=c.createRadialGradient(128,128,4,128,128,128);g.addColorStop(0,'rgba(255,253,236,1)');g.addColorStop(.17,'rgba(255,250,222,.95)');g.addColorStop(.3,'rgba(255,238,205,.42)');g.addColorStop(1,'rgba(255,220,190,0)');c.fillStyle=g;c.fillRect(0,0,256,256)}),[])
  const turfs=useMemo(()=>scatter(rich?11000:4200,77,.98),[rich]),field=useBlades(turfs)
  useFrame(({clock},dt)=>{
    const u=uniforms;u.t.value=clock.elapsedTime;u.dusk.value=dusk.current;u.glow.value=glow.current
    if(sea.current)sea.current.uniforms.dusk.value=dusk.current
    if(dome.current){dome.current.rotation.y+=dt*.0032;(dome.current.material as MeshBasicMaterial).color.copy(tone[1]).lerp(tone[0],rain.current).lerp(tone[2],Math.min(1,dusk.current*1.6))}
    if(night.current){night.current.visible=dusk.current>.01}
    if(disc.current){disc.current.material.opacity=(1-rain.current*.85)*(1-dusk.current)*sun.current;disc.current.position.y=25-dusk.current*22}
  })
  const palms=useMemo(()=>[...Array.from({length:17},(_,i)=>{const a=i/17*Math.PI*2+.21+Math.sin(i*5)*.09;return [Math.sin(a)*(21.9+i%3*.8),Math.cos(a)*(21.9+i%3*.8)]}).filter(([x,z])=>Math.hypot(x-locationFor(19)[0],z-locationFor(19)[1])>3.4&&!(Math.abs(x)<3&&z>15)&&Math.hypot(x-locationFor(10)[0],z-locationFor(10)[1])>5.2),[-10.8,-3],[9.6,8.6],[6.4,-1.6].map(v=>v*1.32),[-8.6,-13.6],[9.4,-13.4],[-6.6,16.6],[-17.4,-11],[14.4,1]].filter(([x,z])=>Math.hypot(x,z)>20||roomy(x,z,3)).map(([x,z],i)=>({p:[x,Math.hypot(x,z)>21?-.2:-.03,z] as V3,s:.86+i%4*.12,r:[0,i*2.4,0] as V3})),[])
  const hedge=useMemo(()=>scatter(26,4321,1.7,(x,z)=>plain(x,z,1.7)&&roomy(x,z,2.9)).map((p,i)=>({p,s:.72+i%4*.16,r:[0,i*1.3,0] as V3})),[])
  const caps=useMemo(()=>scatter(13,99,1.6,(x,z)=>plain(x,z,1.6)&&roomy(x,z,2.7)).map((p,i)=>({p,s:.8+i%3*.22,r:[0,i,0] as V3})),[])
  const petals=useMemo(()=>scatter(rich?210:90,555,0,(x,z)=>Math.hypot(x,z)<20&&Math.hypot(x,z)>5.6).map((p,i)=>({p:[p[0],.035,p[2]] as V3,s:.6+i%4*.22,r:[0,i,0] as V3})),[rich])
  const box=useMemo(()=>scatter(9,2024,1.5,(x,z)=>plain(x,z,1.5)&&roomy(x,z,2.7)).map((p,i)=>({p,s:.75+i%3*.2,r:[0,i*.7,0] as V3})),[])
  const sands=useMemo(()=>{const out:{p:V3,s:number,r:V3}[]=[];for(let i=0;i<20;i++){const a=i*.83+.3,r=24+Math.sin(i*4)*1.1;out.push({p:[Math.sin(a)*r,-.42,Math.cos(a)*r],s:.5+i%4*.28,r:[0,i,0]})}return out},[])
  const bulbs=useMemo(()=>{const out:V3[]=[];const link=(a:[number,number],b:[number,number],h=3)=>{const n=Math.round(Math.hypot(a[0]-b[0],a[1]-b[1])/.4);for(let i=0;i<=n;i++){const u=i/n;out.push([a[0]+(b[0]-a[0])*u,h-4*u*(1-u)*.5,a[1]+(b[1]-a[1])*u])}};for(const [a,b] of [[0,2],[2,4],[1,3],[3,5],[2,3],[4,5]])link(lights[a],lights[b]);return out},[])
  const tall=useMemo(()=>[[5.6,-4.6],[-5.6,-4.6],[9.7,12.2],[-3.4,19],[12.6,15.6],[-12.4,-6.8],[13.6,-3.4],[-10.8,9.6]].map(([x,z],i)=>({p:[x,0,z] as V3,r:[0,i,0] as V3})),[])
  return <>
    <mesh ref={dome} renderOrder={-3} scale={[1,.86,1]}><sphereGeometry args={[185,40,24]}/><meshBasicMaterial map={sky} toneMapped={false} side={BackSide} fog={false} depthWrite={false}/></mesh>
    <sprite ref={disc} renderOrder={-2} position={[-86,25,96]} scale={74}><spriteMaterial map={flare} transparent depthWrite={false} fog={false} toneMapped={false}/></sprite>
    <mesh ref={night} renderOrder={-1} visible={false}><sphereGeometry args={[178,40,24]}/><shaderMaterial args={[{...nightShader,uniforms}]} side={BackSide} transparent depthWrite={false}/></mesh>
    <mesh rotation-x={-Math.PI/2} position-y={-1.15}><circleGeometry args={[184,72]}/><shaderMaterial ref={sea} args={[{...seaShader,uniforms}]}/></mesh>
    <group visible={!away}>
      <mesh geometry={beach} material={turf} receiveShadow/><primitive object={field}/>
      <mesh position-y={.05} receiveShadow><cylinderGeometry args={[5.4,5.6,.12,64]}/><meshStandardMaterial color="#cdbfe0" roughness={1}/></mesh><mesh position-y={.116} rotation-x={-Math.PI/2} receiveShadow><circleGeometry args={[5.4,64]}/><meshStandardMaterial map={plaza} roughness={.95}/></mesh>
      <mesh position={[carnival[0],.04,carnival[1]]} receiveShadow><cylinderGeometry args={[carnival[2],carnival[2]+.12,.1,72]}/><meshStandardMaterial color="#d9839c" roughness={1}/></mesh><mesh position={[carnival[0],.095,carnival[1]]} rotation-x={-Math.PI/2} receiveShadow><circleGeometry args={[carnival[2],72]}/><meshStandardMaterial map={stage} roughness={.95}/></mesh>
      <mesh position={[0,.05,8.5]} rotation-x={-Math.PI/2} scale={[2.3,2.15,1]} receiveShadow><extrudeGeometry args={[heartShape(),{depth:.05,bevelEnabled:false,curveSegments:22}]}/><meshStandardMaterial color="#f27ba4" roughness={.9}/></mesh>
      <Many parts={palm} at={palms} both/><Many parts={bush} at={hedge}/><Many parts={mushroom} at={caps}/><Many parts={bed} at={beds.map(([x,z],i)=>({p:[x,0,z] as V3,r:[0,i,0] as V3}))}/>
      <Many parts={[['ball',[0,0,0],[.15,.012,.1],'#fff']]} at={petals} cast={false} tints={['#ff7fa3','#ffc24d','#7fd6c0','#ff5f7f','#c6a0f2','#ffd9e4']}/>
      <Many parts={parcel} at={box} tints={['#ff8fb0','#79b8f0','#a879e8','#7fd6a8','#ffb04a']}/>
      <Many parts={star} at={sands.filter((_,i)=>i%3===0)} cast={false}/><Many parts={rock} at={sands.filter((_,i)=>i%3!==0)} tints={['#a58fd0','#c3a8d8','#8f7fc4']}/>
      <Many parts={seat} at={seats.map(([x,z,r])=>({p:[x,0,z] as V3,r:[0,r,0] as V3}))}/>
      <Many parts={lamp} at={[[-3.9,5],[3.9,5],[-5.5,2.4],[5.5,2.4],[-1.7,19.6],[1.7,19.6],[-13.9,1],[14.2,3.4],[-1.8,11.6]].map(([x,z])=>({p:[x,0,z] as V3}))}/>
      <Many parts={[['box',[0,1.24,0],[.28,.32,.28],'#ffd667']]} glow={.8} cast={false} at={[[-3.9,5],[3.9,5],[-5.5,2.4],[5.5,2.4],[-1.7,19.6],[1.7,19.6],[-13.9,1],[14.2,3.4],[-1.8,11.6]].map(([x,z])=>({p:[x,0,z] as V3}))}/>
      <Many parts={pole} at={tall}/><Many parts={bunch} at={tall} cast={false}/>
      <Many parts={[['can',[0,1.55,0],[.075,3.1,.075],'#a35427',[0,0,0],.06]]} at={lights.map(([x,z])=>({p:[x,0,z] as V3}))}/>
      <Many parts={[['ball',[0,-.05,0],[.07,.095,.07],'#fff']]} at={bulbs.map(p=>({p}))} glow={.75} cast={false} tints={['#ffe48a','#ff9fbd','#9fe6d6','#c9a8ff']}/>
    </group>
  </>
}
const tones=['#f58aa8','#ffb35a','#a8e6c4','#c5a3f2','#ffe2d1','#ff9d6a']
const smile=()=>paint(128,128,c=>{c.fillStyle='#6b2346';for(const x of [42,86]){c.beginPath();c.ellipse(x,56,7,10,0,0,7);c.fill()}c.fillStyle='#fff';for(const x of [40,84]){c.beginPath();c.arc(x,52,3,0,7);c.fill()}c.fillStyle='#ff6f9188';for(const x of [28,100]){c.beginPath();c.ellipse(x,74,10,6,0,0,7);c.fill()}c.strokeStyle='#6b2346';c.lineWidth=5;c.lineCap='round';c.beginPath();c.moveTo(52,66);c.quadraticCurveTo(58,76,64,67);c.quadraticCurveTo(70,76,76,66);c.stroke()})
// The welcome arch: a ring of round little creatures.
export function Arch({name}:{name:string}){
  const list=useMemo(()=>Array.from({length:17},(_,i)=>{const a=i/16*Math.PI;return {p:[Math.cos(a)*2.55,Math.sin(a)*3.5+.42,Math.sin(i*3)*.06] as V3,s:1+(i*37%10)*.012,r:[0,0,Math.cos(a)*-.35] as V3}}),[])
  const faces=useMemo(smile,[])
  return <group><Many parts={[['ball',[0,0,0],[.46,.43,.4],'#fff'],['cone',[-.26,.4,0],[.14,.22,.1],'#fff',[0,0,.35],4],['cone',[.26,.4,0],[.14,.22,.1],'#fff',[0,0,-.35],4]]} at={list} tints={tones}/>
    {list.flatMap(({p,s,r},i)=>[0,Math.PI].map(t=><group key={i+'/'+t} position={p} rotation={[0,t,t?-r[2]:r[2]]}><mesh position-z={.42} scale={.68*s}><planeGeometry/><meshBasicMaterial onBeforeCompile={clear} map={faces} transparent depthWrite={false}/></mesh></group>))}
    <Title text={`Happy Birthday, ${name}!`} at={[0,4.85,0]} width={5.6}/></group>
}
export function Garland({name}:{name:string}){
  const list=useMemo(()=>Array.from({length:84},(_,i)=>{const a=i/83*Math.PI,j=i%3;return {p:[Math.cos(a)*(3.75+j*.16)+Math.sin(i*7)*.12,Math.sin(a)*5+.25+Math.cos(i*5)*.1,(j-1)*.3+Math.sin(i*3)*.08] as V3,s:.85+(i*37%10)*.05}}),[])
  return <group><Many parts={[['ball',[0,0,0],[.36,.42,.36],'#fff']]} at={list} tints={['#f0506e','#ffb03a','#58c9a8','#a874e6','#6fb2f0','#fff0e2','#ff8f5a']}/><Title text={`Make a wish, ${name}!`} at={[0,6.35,0]} width={5.4}/></group>
}
export function Rainbow({show}:{show:boolean}){
  const g=useRef<Group>(null),grow=useRef(show?1:0)
  const shape=useMemo(()=>{const r=new RingGeometry(6.1,8,80,14,0,Math.PI),p=r.attributes.position,c=new Float32Array(p.count*3),band=['#8f6fe8','#6f9bf0','#5cc6e0','#7fdc82','#ffe15e','#ff9f4f','#f2566f'].map(t=>new Color(t)),k=new Color();for(let i=0;i<p.count;i++){const u=Math.max(0,(Math.hypot(p.getX(i),p.getY(i))-6.1)/1.9*6);k.copy(band[Math.floor(Math.min(5,u))]).lerp(band[Math.min(6,Math.floor(Math.min(5,u))+1)],Math.min(1,u-Math.floor(Math.min(5,u))));c.set([k.r,k.g,k.b],i*3)}r.setAttribute('color',new BufferAttribute(c,3));return r},[])
  useEffect(()=>()=>shape.dispose(),[shape])
  useFrame((_,dt)=>{grow.current+=((show?1:0)-grow.current)*Math.min(1,dt*1.3);if(g.current){g.current.visible=grow.current>.02;((g.current.children[0] as Mesh).material as MeshBasicMaterial).opacity=grow.current*.8;g.current.scale.set(1,.55+grow.current*.45,1)}})
  return <group ref={g} position-y={-.4} visible={false}><mesh geometry={shape}><meshBasicMaterial onBeforeCompile={clear} vertexColors transparent opacity={0} side={DoubleSide} depthWrite={false} toneMapped={false}/></mesh></group>
}
export function PlaneBody({text}:{text:string}){
  const prop=useRef<Group>(null)
  useFrame((_,dt)=>{if(prop.current)prop.current.rotation.x+=dt*22})
  return <group><Prop cast={false} parts={[['ball',[0,0,0],[1.05,.36,.34],'#2ea6b8'],['ball',[-.05,.2,0],[.4,.24,.24],'#c9f0f5'],['box',[.05,.02,0],[.5,.07,2.6],'#37b9c9'],['box',[-.95,.25,0],[.3,.5,.06],'#ffc94f'],['box',[-.95,.08,0],[.28,.05,.9],'#ffc94f'],['ball',[1.02,0,0],[.11,.11,.11],'#ffc94f'],['can',[-1.5,0,0],[.015,1.1,.015],'#fff',[0,0,Math.PI/2]]]}/>
    <group ref={prop} position={[1.1,0,0]}><Prop cast={false} parts={[['box',[0,0,0],[.03,.95,.09],'#fff7e4']]}/></group>
    <Sign text={text} at={[-4.55,0,0]} size={[5,.72]} color="#f27ba4" ink="#fff" font="700 58px Fredoka"/><Sign text={text} at={[-4.55,0,-.01]} turn={[0,Math.PI,0]} size={[5,.72]} color="#f27ba4" ink="#fff" font="700 58px Fredoka"/></group>
}
export function Plane({text}:{text:string}){
  const fly=useRef<Group>(null)
  useFrame(({clock})=>{const t=clock.elapsedTime*.085+2.2;if(fly.current){fly.current.position.set(Math.sin(t)*30,12.5+Math.sin(t*3)*.7,Math.cos(t)*30);fly.current.rotation.set(0,t+Math.PI/2,.12)}})
  return <group ref={fly}><group rotation-y={-Math.PI/2} scale={1.7}><PlaneBody text={text}/></group></group>
}
// The balloon friends from the prize booth bob along behind the two of you.
export function Floaties({them,you,show}:{them:RefObject<Actor>,you:RefObject<Actor>,show:boolean}){
  const refs=useRef<(Group|null)[]>([])
  useFrame(({clock},dt)=>{const t=clock.elapsedTime;[you.current,them.current].forEach((a,i)=>{const o=refs.current[i];if(!o)return;o.visible=show;const s=Math.sin(a.yaw),c=Math.cos(a.yaw),out=i?.42:-.42,k=1-Math.exp(-dt*3.2);o.position.x+=(a.x-s*.55+c*out-o.position.x)*k;o.position.z+=(a.z-c*.55-s*out-o.position.z)*k;o.position.y+=(a.y+2.05+Math.sin(t*1.6+i*2)*.12-o.position.y)*k;o.rotation.set(Math.sin(t+i)*.07,a.yaw,Math.sin(t*1.2+i)*.12)})})
  return <>{(['#ffd257','#ff8fb4'] as const).map((c,i)=><group key={c} ref={o=>{refs.current[i]=o}} visible={false}><Prop rough={.3} parts={[['ball',[0,0,0],[.21,.26,.17],c],['ball',[0,.38,0],[.2,.18,.16],c],...(i?[['ball',[-.09,.67,0],[.065,.19,.055],c,[0,0,.12]],['ball',[.09,.67,0],[.065,.19,.055],c,[0,0,-.12]]]:[['cone',[-.12,.56,0],[.075,.15,.07],c,[0,0,.3],5],['cone',[.12,.56,0],[.075,.15,.07],c,[0,0,-.3],5]]) as Part[],['ball',[-.07,.4,.145],[.024,.03,.015],'#6b2346'],['ball',[.07,.4,.145],[.024,.03,.015],'#6b2346'],['can',[0,-.75,0],[.006,1,.006],'#fff']]}/></group>)}</>
}
const fur='#fff8f0',patch='#ff9a45'
export function CatPal({goal}:{goal:RefObject<{x:number,z:number,yaw:number,sit:boolean,on:boolean}>}){
  const root=useRef<Group>(null),legs=useRef<(Group|null)[]>([]),tail=useRef<Group>(null),head=useRef<Group>(null),body=useRef<Group>(null)
  const pos=useRef({x:1.5,z:18,yaw:0})
  useFrame(({clock},delta)=>{
    const dt=Math.min(delta,.05),a=goal.current,p=pos.current,sit=a.sit,t=clock.elapsedTime
    const dx=a.x-p.x,dz=a.z-p.z,far=Math.hypot(dx,dz),go=far>.16
    if(far>7){p.x=a.x;p.z=a.z}
    if(go){const k=Math.min(far,(1.2+far*2)*dt);p.x+=dx/far*k;p.z+=dz/far*k}
    const want=go&&far>.3?Math.atan2(dx,dz):a.yaw,d=Math.atan2(Math.sin(want-p.yaw),Math.cos(want-p.yaw));p.yaw+=d*Math.min(1,dt*7)
    if(!root.current)return
    root.current.visible=a.on
    root.current.position.set(p.x,go?Math.abs(Math.sin(t*12))*.06:0,p.z);root.current.rotation.y=p.yaw
    legs.current.forEach((l,i)=>{if(l)l.rotation.x=go?Math.sin(t*12+(i%3?Math.PI:0))*.7:0})
    if(tail.current)tail.current.rotation.set(-.5,0,Math.sin(t*2.6)*.42)
    if(head.current)head.current.rotation.set(Math.sin(t*1.7)*.05,Math.sin(t*.8)*.3,Math.sin(t*1.1)*.08)
    if(body.current){body.current.rotation.x=sit&&!go?-.5:0;body.current.position.y=sit&&!go?-.06:0}
  })
  return <group ref={root} scale={.92}>
    <group ref={body}><Prop parts={[['ball',[0,.32,-.06],[.2,.19,.3],fur],['ball',[.06,.42,-.18],[.14,.1,.13],patch]]}/>
      <group ref={tail} position={[0,.4,-.32]}><Prop parts={[0,1,2,3,4].map(i=>['ball',[0,i*.085,-.02*i],[.058,.075,.058],i>2?patch:fur])}/></group></group>
    {[[-.11,.14],[.11,.14],[-.11,-.24],[.11,-.24]].map(([x,z],i)=><group key={i} ref={o=>{legs.current[i]=o}} position={[x,.2,z]}><Prop parts={[['can',[0,-.08,0],[.055,.18,.055],fur],['ball',[0,-.165,.02],[.065,.04,.08],fur]]}/></group>)}
    <group ref={head} position={[0,.62,.2]}><Prop parts={[['ball',[0,0,0],[.29,.245,.23],fur],['ball',[0,.14,.07],[.15,.12,.15],patch],['cone',[-.17,.21,0],[.1,.2,.1],fur,[0,0,.3],4],['cone',[.17,.21,0],[.1,.2,.1],patch,[0,0,-.3],4],['cone',[-.165,.2,.035],[.06,.13,.05],'#ff9fb4',[0,0,.3],4],['cone',[.165,.2,.035],[.06,.13,.05],'#ff9fb4',[0,0,-.3],4],
      ['ball',[-.105,-.01,.21],[.028,.036,.02],'#42202f'],['ball',[.105,-.01,.21],[.028,.036,.02],'#42202f'],['ball',[0,-.05,.232],[.02,.013,.012],'#e2697f'],['ball',[-.185,-.07,.165],[.05,.032,.02],'#ff7f86'],['ball',[.185,-.07,.165],[.05,.032,.02],'#ff7f86']]}/></group>
  </group>
}
export const parties=guests
