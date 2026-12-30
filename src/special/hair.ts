import {BufferAttribute,Color,Matrix4,SphereGeometry,Vector3,type BufferGeometry} from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// One lock of hair: a tapered, bent blob growing from `root` towards `dir`.
function lock(root:Vector3,dir:Vector3,out:Vector3,len:number,width:number,thick:number,curl:number,shade=1){
  const g=new SphereGeometry(1,10,9)
  const p=g.getAttribute('position') as BufferAttribute,tone=new Float32Array(p.count*3)
  for(let i=0;i<p.count;i++){
    const s=(p.getY(i)+1)/2                       // 0 at the scalp, 1 at the tip
    const taper=s<.35?1:Math.sqrt(Math.max(0,1-((s-.35)/.65)**1.7))
    const round=Math.min(1,Math.sqrt(Math.max(0,1-p.getY(i)**2))*1.0001)
    const k=round?taper/round*Math.min(1,.55+s*2.2):0
    p.setXYZ(i,p.getX(i)*k*width*Math.min(1,round*1.6),s*len,p.getZ(i)*k*thick*Math.min(1,round*1.6)+curl*s*s*len)
    const v=shade*(.72+.42*s)
    tone.set([v,v,v],i*3)
  }
  g.setAttribute('color',new BufferAttribute(tone,3))
  const y=dir.clone().normalize(),z=out.clone().addScaledVector(y,-out.dot(y)).normalize(),x=new Vector3().crossVectors(y,z)
  g.applyMatrix4(new Matrix4().makeBasis(x,y,z).setPosition(root))
  g.computeVertexNormals()
  return g
}
const V=(x:number,y:number,z:number)=>new Vector3(x,y,z)
// Points on the (slightly squashed) chibi skull.
function scalp(theta:number,phi:number,r=1){return V(Math.sin(theta)*Math.sin(phi)*.5*r,Math.cos(theta)*.47*r,Math.sin(theta)*Math.cos(phi)*.46*r)}
function cap(){
  const g=new SphereGeometry(1,30,20,0,Math.PI*2,0,Math.PI*.56)
  g.scale(.525,.5,.49);g.rotateX(-.52);g.translate(0,.012,-.02)
  const n=g.getAttribute('position').count,tone=new Float32Array(n*3).fill(.76)
  g.setAttribute('color',new BufferAttribute(tone,3))
  return g
}
const store=new Map<string,BufferGeometry>()
function once(key:string,make:()=>BufferGeometry[]){
  if(!store.has(key)){
    const parts=make()
    store.set(key,mergeGeometries(parts)!)
    parts.forEach(p=>p.dispose())
  }
  return store.get(key)!
}
const wob=(i:number,k=1)=>Math.sin(i*12.9898*k)*.5+Math.sin(i*4.1414*k)*.5
export const shortHair=()=>once('short',()=>{
  const all=[cap()]
  for(let i=0;i<74;i++){
    const u=(i+.5)/74,theta=Math.acos(1-u*1.24),phi=i*2.39996
    const root=scalp(theta,phi,.97)
    if(root.z>.17&&root.y<.3||root.y<-.05&&root.z>-.08)continue
    const n=root.clone().normalize()
    const swirl=V(-n.z,0,n.x).multiplyScalar(.5+wob(i)*.4)
    all.push(lock(root,n.clone().multiplyScalar(.62).add(swirl).add(V(wob(i,2)*.2,-.42,.1)),n,.23+.06*wob(i,3),.1,.06,.12,.92+.13*wob(i,5)))
  }
  // messy fringe, parted off-centre
  for(let i=0;i<9;i++){
    const x=-.36+i*.09,side=x<.09?-1:1
    all.push(lock(V(x*.8+.03,.37-.35*x*x,.27),V(side*(.35+Math.abs(x-.09)*.9),-.62-.1*wob(i),.52),V(0,.35,1),.27+.035*wob(i,2),.085,.05,-.1,1.05+.08*wob(i,3)))
  }
  for(const s of [-1,1])for(let i=0;i<2;i++)all.push(lock(V(s*.455,.17,.13-i*.09),V(s*.12,-1,.06),V(s,0,.1),.25-i*.03,.062,.042,.02,.94))
  return all
})
export const fringe=()=>once('fringe',()=>{
  const all=[cap()]
  for(let i=0;i<11;i++){
    const x=-.4+i*.08,side=x<-.05?-1:1
    all.push(lock(V(-.05+(x+.05)*.55,.43-.1*Math.abs(x),.22),V(side*(.18+Math.abs(x+.05)*1.55),-.72,.5-Math.abs(x)*.55),V(x*.6,.3,1),.31+Math.abs(x)*.26,.094,.045,-.13,1+.09*wob(i)))
  }
  for(let i=0;i<20;i++){
    const phi=Math.PI*.55+i/19*Math.PI*.9
    const root=scalp(.62,phi,.99),n=root.clone().normalize()
    all.push(lock(root,V(n.x*.8,-.55,n.z*.8),n,.42,.115,.06,-.05,.95+.09*wob(i,2)))
  }
  // the two long face-framing strands
  for(const s of [-1,1]){
    all.push(lock(V(s*.43,.16,.2),V(s*.1,-1,.05),V(s*.6,0,.8),.52,.066,.04,.05,1.08))
    all.push(lock(V(s*.47,.14,.1),V(s*.13,-1,-.02),V(s,0,.2),.6,.085,.05,.07,.98))
  }
  return all
})
export const backHair=()=>once('back',()=>{
  const all:BufferGeometry[]=[]
  for(let row=0;row<2;row++)for(let i=0;i<15;i++){
    const a=Math.PI*.5+(i+.5*row)/14*Math.PI
    const out=V(Math.sin(a),0,Math.cos(a))
    all.push(lock(V(out.x*(.44-row*.06),.13-row*.03,out.z*(.41-row*.05)),V(out.x*.14,-1,out.z*.12),out,.64+row*.1+.05*wob(i+row*9),.12,.07,.12+.05*wob(i,2),.86+.13*wob(i,3)))
  }
  return all
})
export const tint=(hex:string,by:number)=>'#'+new Color(hex).offsetHSL(0,0,by).getHexString()

// The island pair: matte, chunky hair drawn in broad overlapping strokes.
const dome=(drop:number,lift=1)=>{
  const g=new SphereGeometry(1,34,22,0,Math.PI*2,0,Math.PI*.6);g.scale(.535*lift,.515*lift,.505*lift);g.rotateX(drop);g.translate(0,.01,-.022)
  g.setAttribute('color',new BufferAttribute(new Float32Array(g.getAttribute('position').count*3).fill(.9),3));return g
}
export const tousled=()=>once('tousled',()=>{
  const all=[dome(-.74,1.02)]
  // three loose tiers falling from the crown
  for(let row=0;row<4;row++){const n=[7,11,15,16][row],theta=[.3,.72,1.12,1.5][row]
    for(let i=0;i<n;i++){
      const phi=(i+row*.5)/n*Math.PI*2,root=scalp(theta,phi,row?1.0:.97),q=root.clone().normalize()
      if(root.z>.13&&row>1||row===3&&root.z>-.02)continue
      const side=V(-q.z,0,q.x).multiplyScalar(wob(i+row*7)*.75)
      all.push(lock(root,V(q.x*.62+(row<1?.12:0),[-.34,-.55,-.72,-.8][row],q.z*.62).add(side),q,.3+.07*wob(i,3)+row*.012,.145,.075,row===3?.32:.14,.93+.08*wob(i+row,5)))
    }}
  // side-swept fringe with a few flicks
  for(let i=0;i<9;i++){const x=-.4+i*.1,s=x<-.02?-1:1
    all.push(lock(V(x*.62-.01,.42-.22*x*x,.2),V(s*(.3+Math.abs(x)*1.35),-.66,.5-Math.abs(x)*.4),V(x*.5,.35,1),.25+.06*wob(i,2)+Math.abs(x)*.22,.12,.055,-.13,1+.07*wob(i,3)))}
  for(const s of [-1,1])for(let i=0;i<3;i++)all.push(lock(V(s*(.46-i*.012),.2,.14-i*.12),V(s*.2,-1,.05),V(s,.1,0),.29-i*.02,.09,.055,.16,.95))
  all.push(lock(V(-.05,.48,.02),V(-.75,.42,.35),V(0,1,.3),.2,.06,.035,.3,1))
  return all
})
export const parted=()=>once('parted',()=>{
  const all=[dome(-.86,1.03)]
  for(const s of [-1,1])for(let i=0;i<6;i++){const u=i/5 // sweep from the parting round to the ear
    all.push(lock(V(-.05+s*(.02+u*.05),.47-u*.02,.27-u*.17),V(s*(.86+.12*u),-.62-.08*u,.3-.42*u),V(s*.35,.5,.8-u*.5),.5+u*.05,.13,.05,-.2+.03*i,1+.05*wob(i+s,2)))}
  for(let i=0;i<15;i++){const phi=Math.PI*.56+i/14*Math.PI*.88,root=scalp(.5,phi,1.0),q=root.clone().normalize()
    all.push(lock(root,V(q.x*.72,-.7,q.z*.72),q,.56,.135,.06,-.08,.93+.07*wob(i,2)))}
  for(const s of [-1,1]){all.push(lock(V(s*.42,.2,.25),V(s*.12,-1,.1),V(s*.5,0,.8),.5,.034,.026,.1,1.05),lock(V(s*.45,.12,.2),V(s*.04,-1,.12),V(s*.6,0,.7),.36,.024,.02,.12,1.05))}
  return all
})
// A low side bun with loose ends, mirrored by the doll.
export const bun=()=>once('bun',()=>{
  const all:BufferGeometry[]=[]
  for(let i=0;i<9;i++){const a=i/9*Math.PI*2;all.push(lock(V(Math.cos(a)*.035,Math.sin(a)*.05,0),V(Math.cos(a),Math.sin(a)*1.1,.28*wob(i)),V(0,0,1),.15,.085,.1,.12,.9+.1*wob(i,4)))}
  for(let i=0;i<4;i++)all.push(lock(V(.05+i*.02,-.06,0),V(.45+i*.25,-.75,.1*wob(i)),V(0,0,1),.21,.024,.02,.35,1))
  return all
})
