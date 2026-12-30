import {useMemo,useRef} from 'react'
import {useFrame} from '@react-three/fiber'
import {BufferAttribute,BufferGeometry,Color,CylinderGeometry,DoubleSide,type Group,type Mesh} from 'three'
import {colors,type Gift} from '../gifts'
import {Bits,Prop,Sign,type Burst,type Part,type V3} from './kit'
import {tint} from '../hair'

const sponge=['#f9a3b0','#ffe9b3','#6d3a26','#a92240','#a9c97c','#ffe679'],cream=['#fff4f2','#fffaf0','#f5dcc0','#fff6ee','#fffaf0','#fffdf2']
const gap=.62
// The flat wall you see once a slice has gone: sponge, cream, sponge, cream, sponge.
function wall(r:number,h:number,flavour:number,icing:string){
  const rows=[[0,.3,sponge[flavour]],[.3,.37,cream[flavour]],[.37,.63,sponge[flavour]],[.63,.7,cream[flavour]],[.7,.94,sponge[flavour]],[.94,1,icing]] as const
  const pos:number[]=[],col:number[]=[]
  for(const [a,b,tone] of rows){const c=new Color(tone),d=new Color(tint(icing,-.03));const quad=(x0:number,x1:number,k:Color)=>{pos.push(x0,a*h,0,x1,a*h,0,x1,b*h,0,x0,a*h,0,x1,b*h,0,x0,b*h,0);for(let i=0;i<6;i++)col.push(k.r,k.g,k.b)};quad(0,r-.05,c);quad(r-.05,r,d)}
  const g=new BufferGeometry();g.setAttribute('position',new BufferAttribute(new Float32Array(pos),3));g.setAttribute('color',new BufferAttribute(new Float32Array(col),3));g.computeVertexNormals();return g
}
function Tier({r,h,y,data,open,only}:{r:number,h:number,y:number,data:Gift,open:boolean,only?:boolean}){
  const icing=colors[data.icing],from=only?-gap/2:gap/2,sweep=only?gap:Math.PI*2-(open?gap:0),start=only?-gap/2:open?from:0
  const body=useMemo(()=>new CylinderGeometry(r,r*1.015,h,56,1,false,start,sweep),[r,h,start,sweep])
  const side=useMemo(()=>wall(r,h,data.flavour,icing),[r,h,data.flavour,icing])
  const trims=useMemo(()=>{
    const list:Part[]=[],n=Math.round(r*21),has=(i:number)=>data.decor.includes(i)
    for(let j=0;j<n;j++){
      const a=j/n*Math.PI*2,turn=Math.atan2(Math.sin(a),Math.cos(a)),inGap=Math.abs(turn)<gap/2
      if(only?!inGap:open&&inGap)continue
      const x=Math.sin(a),z=Math.cos(a)
      if(has(0)){list.push(['ball',[x*r,h/2+.01,z*r],[.055,.05,.055],'#fffaf0'],['ball',[x*(r+.02),-h/2+.04,z*(r+.02)],[.06,.055,.06],'#fffaf0'])}
      if(has(5)&&j%2===0){const l=.09+(j*7%5)*.035;list.push(['ball',[x*(r+.005),h/2-.02,z*(r+.005)],[.075,.045,.075],'#fff3dc'],['ball',[x*(r+.012),h/2-l*.75,z*(r+.012)],[.042,l,.036],'#fff3dc'])}
      if(has(1))for(const q of [0,1])list.push(['ball',[Math.sin(a+q*.1)*(r+.006),((j*13+q*7)%9/9-.5)*h*.62-.03,Math.cos(a+q*.1)*(r+.006)],[.028,.013,.013],['#ff5f86','#ffd24a','#58cdbd','#a37de0','#ff9a4d'][(j+q)%5],[j,a,j*2]])
      if(has(2)&&j%4===0)list.push(['ball',[x*(r-.13),h/2+.09,z*(r-.13)],[.085,.105,.085],'#ee3350'],['cone',[x*(r-.13),h/2+.185,z*(r-.13)],[.075,.045,.075],'#58a94e',[Math.PI,0,0],6])
      if(has(3)&&j%5===2)list.push(['heart',[x*(r+.02),0,z*(r+.02)],[.075,.075,.09],'#ff4f83',[0,a,0]])
      if(has(4)&&j%4===2)list.push(['star',[x*(r-.12),h/2+.1,z*(r-.12)],[.085,.085,.09],'#ffcb3d',[0,a,.2]])
    }
    return list
  },[r,h,data.decor,open,only])
  return <group position={[0,y+h/2,0]}>
    <mesh geometry={body} castShadow receiveShadow><meshStandardMaterial color={icing} roughness={.55} side={DoubleSide}/></mesh>
    {trims.length>0&&<Prop parts={trims} rough={.5}/>}
    {(open||only)&&[-1,1].map(s=><mesh key={s} geometry={side} position-y={-h/2} rotation-y={-Math.PI/2+s*gap/2} receiveShadow><meshStandardMaterial vertexColors side={DoubleSide} roughness={.9}/></mesh>)}
  </group>
}
// blown and cut are the finished states; the flames and the slice animate their own way there.
export function Cake({data,blown=false,cut=false,scale=1,at=[0,0,0]}:{data:Gift,blown?:boolean,cut?:boolean,scale?:number,at?:V3}){
  const flames=useRef<(Group|null)[]>([]),smoke=useRef<Burst|null>(null),slice=useRef<Group>(null),knife=useRef<Mesh|null>(null)
  const time=useRef({blow:0,cut:0})
  const tiers=Array.from({length:data.layers},(_,i)=>({r:1.4-i*(data.layers>3?.29:.33),h:.56,y:.36+i*.56}))
  const top=.36+data.layers*.56,low=tiers[0],small=tiers[tiers.length-1].r
  const candles=[-.62,-.3,0,.3,.62].map(v=>[v*Math.min(1,small*1.05),.12-Math.abs(v)*.4*small] as const)
  useFrame(({clock},delta)=>{
    const dt=Math.min(delta,.05),t=clock.elapsedTime,m=time.current
    m.blow=blown?m.blow+dt:0;m.cut=cut?m.cut+dt:0
    flames.current.forEach((f,i)=>{if(!f)return;const gone=m.blow>.12+i*.17;const s=gone?0:1+Math.sin(t*17+i*3)*.13;f.scale.set(s*(1+m.blow*.5),s,s);f.rotation.z=-Math.min(1,m.blow*4)*.8+Math.sin(t*9+i)*.09;if(gone&&m.blow-dt<=.12+i*.17)smoke.current?.fire([candles[2][0],top+.55,.1],.3,.5)})
    const k=Math.min(1,Math.max(0,(m.cut-.75)/.9)),e=k*k*(3-2*k)
    if(slice.current){slice.current.visible=m.cut>.72;slice.current.position.set(e*.35,Math.sin(e*Math.PI)*.2-e*.28,e*1.18);slice.current.rotation.y=e*.75}
    if(knife.current){const d=Math.min(1,m.cut/.62);knife.current.visible=cut&&m.cut<1.25;knife.current.position.set(d>=1?(m.cut-.62)*1.6:0,top+1.15-d*1.35+(m.cut>.8?(m.cut-.8)*4:0),low.r*.62);knife.current.rotation.set(0,0,d>=1?-.15:Math.sin(t*22)*.02)}
  })
  // The slice comes out of the bottom tier, so the tiers above stay whole.
  return <group scale={scale} position={at}>
    <Prop parts={[['can',[0,.05,0],[1.05,.1,1.05],'#e9a7b8'],['can',[0,.15,0],[.5,.16,.5],'#f4c2cd'],['can',[0,.28,0],[1.72,.07,1.72],'#fffaf2'],['ring',[0,.31,0],[1.72,.035,1],'#f3b9c6',[Math.PI/2,0,0]]]} rough={.4}/>
    {tiers.map((t,i)=><Tier key={i} {...t} data={data} open={cut&&i===0}/>)}
    {data.decor.includes(6)&&<><mesh position={[0,low.y+(data.layers>1?.84:.28),(data.layers>1?tiers[1].r:low.r)+.035]} castShadow><boxGeometry args={[.96,.34,.03]}/><meshStandardMaterial color="#7a4128"/></mesh><Sign text={data.to} at={[0,low.y+(data.layers>1?.84:.28),(data.layers>1?tiers[1].r:low.r)+.055]} size={[.92,.3]} color="#fff3d8" ink="#7a3a2a" font="700 112px Caveat"/></>}
    {candles.map(([x,z],i)=><group key={i} position={[x,top,z]}><Prop parts={[['can',[0,.17,0],[.035,.34,.035],i%2?'#fff':'#ff8fae'],['ring',[0,.1,0],[.036,.009,1],i%2?'#ff8fae':'#fff',[1.3,0,0]],['ring',[0,.22,0],[.036,.009,1],i%2?'#ff8fae':'#fff',[1.3,0,0]],['can',[0,.36,0],[.006,.05,.006],'#4d3038']]}/>
      <group ref={o=>{flames.current[i]=o}} position-y={.38}><mesh position-y={.07} scale={[.05,.1,.05]}><sphereGeometry args={[1,12,10]}/><meshBasicMaterial color="#ffb52e"/></mesh><mesh position={[0,.055,.02]} scale={[.026,.055,.036]}><sphereGeometry args={[1,10,8]}/><meshBasicMaterial color="#fff6cc"/></mesh></group></group>)}
    <group ref={slice} visible={false}><Tier {...low} data={data} open={false} only/><Prop parts={[['can',[0,low.y-.03,low.r*.55],[.66,.04,.66],'#ffffff'],['ring',[0,low.y-.01,low.r*.55],[.64,.025,1],'#ffb3c5',[Math.PI/2,0,0]]]}/></group>
    <mesh ref={knife} visible={false} castShadow><boxGeometry args={[.03,.95,.17]}/><meshStandardMaterial color="#f4f4fb" metalness={.55} roughness={.25}/><mesh position={[0,.66,0]}><capsuleGeometry args={[.055,.3,4,10]}/><meshStandardMaterial color="#ff7d9d"/></mesh></mesh>
    <Bits api={smoke} kind="spark" count={12}/>
  </group>
}
