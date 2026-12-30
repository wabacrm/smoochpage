import {useEffect,useMemo,useRef,useState} from 'react'
import {useFrame} from '@react-three/fiber'
import {ExtrudeGeometry,InstancedMesh,MeshBasicMaterial,Object3D,SphereGeometry,SRGBColorSpace,TextureLoader,type Group,type Texture} from 'three'
import {act} from '../Couple'
import {facing,locationFor,spot} from './activities'
import {pair,useGame} from './bus'
import {plush,type Booth} from './Games'
import {PlaneBody} from './Land'
import {Bits,clear,heartShape,Many,Prop,Sign,paint,type Burst,type Part,type V3} from './kit'

const ease=(t:number)=>t<0?0:t>1?1:t*t*(3-2*t)
const pastels=['#ff8fae','#ffd06b','#8fd9cf','#c3a5f0','#ffb18a']

const R=4,mid=5.4
export function Ferris({on,bus}:Booth){
  const wheel=useRef<Group>(null),rims=useRef<(Group|null)[]>([]),cups=useRef<(Group|null)[]>([]),s=useRef({a:0,ride:-1,goal:0,fast:1,over:true}),at=locationFor(10)
  useGame(on,bus,()=>{s.current.fast=4;bus.say('Coming down…')},()=>{
    const m=s.current,step=Math.PI/4,k=Math.round(m.a/step);m.a=k*step;m.ride=((-k%8)+8)%8;m.goal=m.a+Math.PI*2;m.fast=1;m.over=false
    pair(bus,'sit','happy');bus.say('Hold on tight!');bus.label('Back to the ground')
  })
  useFrame(({clock},delta)=>{
    const dt=Math.min(delta,.05),m=s.current,t=clock.elapsedTime
    const slow=on&&!m.over?Math.min(1,.25+Math.min(m.goal-m.a,m.a-m.goal+Math.PI*2)*1.2)*.36*m.fast:.13
    if(!on||!m.over)m.a+=dt*slow
    if(on&&!m.over){const q=1-(m.goal-m.a)/(Math.PI*2);bus.turn.current=ease((q-.12)/.3)*2.75*(1-ease((q-.8)/.2));if(q>.4&&q<.4+dt*.2)bus.say('Look, our whole island!');if(q>=1){m.over=true;m.a=m.goal;bus.turn.current=0;bus.win('The view was nice. The company was nicer.')}}
    if(wheel.current)wheel.current.rotation.z=m.a
    // the rim nearest the lens steps out of the way while riding
    rims.current.forEach((o,i)=>{if(o)o.visible=!on||(i%2===0)===(bus.turn.current>1.4)})
    cups.current.forEach((c,i)=>{if(!c)return;const a=m.a+i*Math.PI/4,x=Math.sin(a)*R,y=mid-Math.cos(a)*R;c.position.set(x,y,0);c.rotation.z=Math.sin(t*1.8+i)*.05
      if(on&&i===m.ride){const them=bus.them.current,you=bus.you.current;Object.assign(them,{x:at[0]+x+.5,y:y-1.13,z:at[1]+.02,yaw:-.25+Math.sin(t*.6)*.25});Object.assign(you,{x:at[0]+x-.5,y:y-1.13,z:at[1]+.02,yaw:.25+Math.sin(t*.6)*.25});them.mood=y>7?'laugh':'happy';you.mood=y>7?'love':'happy'}})
  })
  const spokes=useMemo(()=>[.85,-.85].map(z=>[['ring',[0,0,z],[R,.075,1],'#ff8fae'],['ring',[0,0,z],[R*.55,.04,1],'#ffd06b'],...Array.from({length:8},(_,i)=>{const a=i*Math.PI/4;return ['can',[Math.sin(a)*R/2,-Math.cos(a)*R/2,z],[.045,R,.045],'#fff3e2',[0,0,a]] as Part})] as Part[]),[])
  return <group>{[1,-1].map((z,i)=><group key={z} ref={o=>{rims.current[i+2]=o}}><Prop parts={[-1,1].map(x=>['can',[x*1.35,mid/2,z*1.05],[.12,mid*1.13,.12],'#ff7d9d',[0,0,x*.5]] as Part)}/></group>)}<Prop parts={[['can',[0,mid,0],[.24,2.4,.24],'#ffcb3d',[Math.PI/2,0,0]],['box',[0,.1,0],[4.6,.2,2.9],'#ffe0b8'],...[-1,1].map(z=>['heart',[0,mid,z*1.2-(z<0?.1:0)],[.34,.34,.3],'#ff4f83'] as Part)]}/>
    <group position-y={mid}><group ref={wheel}>{spokes.map((p,i)=><group key={i} ref={o=>{rims.current[i]=o}}><Prop parts={p}/>{i===0&&<Prop glow={.6} cast={false} parts={Array.from({length:24},(_,i)=>['ball',[Math.sin(i*Math.PI/12)*R,Math.cos(i*Math.PI/12)*R,.95],[.075,.075,.075],['#fff2b0','#ffc0cf','#c9f3ea'][i%3]] as Part)}/>}</group>)}</group></group>
    {pastels.concat(['#7db7f2','#ff9ab5','#a9dc8b']).map((c,i)=><group key={i} ref={o=>{cups.current[i]=o}}><Prop parts={[['can',[0,-.02,0],[.05,1.75,.05],'#fff3e2',[Math.PI/2,0,0]],['can',[-.98,-.4,0],[.03,.95,.03],'#fff3e2'],['can',[.98,-.4,0],[.03,.95,.03],'#fff3e2'],['cone',[0,1.12,0],[1.25,.42,1.25],c],['ball',[0,1.36,0],[.09,.09,.09],'#ffcb3d'],['box',[0,-1.17,0],[2.1,.1,1.05],'#e0a766'],['box',[0,-.95,.5],[2.12,.52,.09],c],['box',[0,-.85,-.5],[2.12,.72,.09],c],['box',[-1.04,-.92,0],[.09,.56,1.05],c],['box',[1.04,-.92,0],[.09,.56,1.05],c],['box',[0,-.88,-.22],[1.95,.16,.5],'#fff3e2'],['can',[-.98,.42,-.4],[.03,1.35,.03],'#fff3e2'],['can',[.98,.42,-.4],[.03,1.35,.03],'#fff3e2'],['heart',[0,-.92,.54],[.13,.13,.12],'#fff']]}/></group>)}</group>
}

export function Magic({on,bus,done}:Booth){
  const left=useRef<Group>(null),right=useRef<Group>(null),bunny=useRef<Group>(null),wand=useRef<Group>(null),blooms=useRef<Group>(null),hat=useRef<Group>(null),fizz=useRef<Burst|null>(null),s=useRef({n:0,t:0,tap:9})
  useGame(on,bus,()=>{const m=s.current;if(m.tap<.7||m.n>3)return;m.n++;m.tap=0;fizz.current?.fire([0,1.45,1],1,1.6)
    if(m.n===1){bus.cue('sparkle');bus.say('Abra… ka… something?');bus.label('Tap again')}
    if(m.n===2){bus.cue('pop');bus.say('Flowers! Lovely. Not quite the trick.');bus.label('One more tap');pair(bus,'wish','love')}
    if(m.n===3){bus.cue('burst');pair(bus,'cheer','shock','cheer','laugh');bus.confetti.current?.fire(spot(11,0,2,1));bus.later(()=>bus.win('Ta-da! A real live kitten! It’s coming with you.'),900)}
  },()=>{Object.assign(s.current,{n:0,t:0,tap:9});bus.cue('whoosh');bus.say('Nothing up my sleeves, promise.');bus.label('Tap the hat')})
  useFrame(({clock},delta)=>{const dt=Math.min(delta,.05),m=s.current,t=clock.elapsedTime;m.t+=dt;m.tap+=dt
    const o=on||done?Math.min(1,m.t/1):0,e=ease(o);if(left.current&&right.current){left.current.scale.x=right.current.scale.x=1-e*.68}
    if(bunny.current){const q=m.n>=3?ease((m.tap+(m.n>3?9:0))/.5):0;bunny.current.position.y=1.02+q*.52+(q>=1?Math.abs(Math.sin(t*5))*.07:0);bunny.current.visible=q>0;bunny.current.rotation.z=Math.sin(t*4)*.07}
    if(blooms.current){const q=m.n===2?ease(m.tap/.4):0;blooms.current.scale.setScalar(Math.max(.001,q));blooms.current.visible=q>0}
    if(wand.current){wand.current.visible=on;const k=m.tap<.4?Math.sin(m.tap/.4*Math.PI):0;wand.current.rotation.z=-.7+k*1.1+Math.sin(t*2)*.05}
    if(hat.current)hat.current.rotation.z=m.tap<.5?Math.sin(m.tap*34)*.09:0})
  return <group><Prop parts={[...Array.from({length:16},(_,i)=>{const a=(i+.5)/16*Math.PI*2,x=Math.sin(a),z=Math.cos(a);return Math.cos(a)>.88?[]:[['box',[x*1.75,1.1,z*1.75-.8],[.72,2.2,.08],i%2?'#ff7d9d':'#fff3e2',[0,a,0]]] as Part[]}).flat(),['cone',[0,3.05,-.8],[2.35,1.9,2.35],'#ff7d9d',[0,0,0],16],['ball',[0,4.1,-.8],[.13,.13,.13],'#ffcb3d'],...Array.from({length:16},(_,i)=>{const a=i/16*Math.PI*2;return ['ball',[Math.sin(a)*2.22,2.12,Math.cos(a)*2.22-.8],[.24,.2,.1],i%2?'#ffd06b':'#8fd9cf',[0,a,0]] as Part}),['star',[0,2.75,.98],[.3,.3,.3],'#ffcb3d',[-.62,0,0]],['can',[0,.05,.3],[1.5,.1,1.5],'#ffd06b'],['box',[0,1.1,-1.2],[1.6,2.1,.05],'#5b3b80'],['can',[0,.52,1],[.42,.92,.42],'#8f6bd0',[0,0,0],.36],['can',[0,.99,1],[.46,.06,.46],'#ffcb3d']]}/>
    <group ref={left} position={[-.78,1.05,.93]}><Prop parts={[0,1,2,3].map(i=>['can',[.1+i*.19,0,Math.sin(i*2)*.03],[.12,2.05,.12],i%2?'#c92f63':'#e34379'])}/></group><group ref={right} position={[.78,1.05,.93]}><Prop parts={[0,1,2,3].map(i=>['can',[-.1-i*.19,0,Math.sin(i*2)*.03],[.12,2.05,.12],i%2?'#c92f63':'#e34379'])}/></group>
    <group ref={bunny} position={[0,1.1,1]} visible={false}><Prop parts={[...plush('#fff8f0','point','#fff8f0',[0,-.2,0],.62),['ball',[.05,.33,.02],[.1,.07,.1],'#ff9a45']]}/></group>
    <group ref={hat} position={[0,1.02,1]}><Prop parts={[['can',[0,.2,0],[.25,.38,.25],'#3d2a52',[0,0,0],.29],['ring',[0,.4,0],[.36,.04,1],'#3d2a52',[Math.PI/2,0,0]],['ring',[0,.1,0],[.255,.035,1],'#ff5a83',[Math.PI/2,0,0]]]}/></group>
    <group ref={blooms} position={[0,1.4,1]} visible={false}><Prop parts={Array.from({length:7},(_,i)=>{const x=(i-3)*.12,y=.3-Math.abs(i-3)*.05;return [['can',[x*.6,y/2,0],[.012,y,.012],'#5da552',[0,0,-x]],['ball',[x,y,.03],[.09,.09,.07],pastels[i%5]],['ball',[x,y,.1],[.035,.035,.03],'#fff']] as Part[]}).flat()}/></group>
    <group ref={wand} position={[.75,1.5,1.35]} visible={false}><Prop parts={[['can',[0,.22,0],[.018,.55,.018],'#3d2a52'],['star',[0,.55,0],[.11,.11,.1],'#ffcb3d']]}/></group><Bits api={fizz} kind="spark" count={34}/></group>
}

export function Present({on,bus,data,done}:Booth){
  const lid=useRef<Group>(null),bow=useRef<Group>(null),rise=useRef<Group>(null),s=useRef({n:done?2:0,t:done?9:0})
  useGame(on,bus,()=>{const m=s.current;if(m.n===0){m.n=1;m.t=0;bus.cue('paper');bus.say('One more. Lift the lid!');bus.label('Lift the lid')}else if(m.n===1&&m.t>.5){m.n=2;m.t=0;bus.cue('chime');pair(bus,'cheer','shock','cheer','laugh');bus.confetti.current?.fire(spot(12,0,1.6),2.4,4.4);bus.hearts.current?.fire(spot(12,0,1.6));bus.later(()=>bus.win(data.wish),1300)}},
    ()=>{Object.assign(s.current,{n:0,t:0});bus.say('One parcel. Your name on the tag.');bus.label('Pull the bow')})
  useFrame(({clock},dt)=>{const m=s.current;m.t+=dt;const a=m.n>0?ease(m.n>1?1:m.t/.6):0,b=m.n>1?ease(m.t/.9):0
    if(bow.current){bow.current.scale.set(1+a*.5,1-a*.92,1);bow.current.rotation.z=a*.5;bow.current.visible=a<.98}
    if(lid.current){lid.current.position.set(b*1.25,1.28+Math.sin(b*Math.PI)*1.1-b*.95,-b*.25);lid.current.rotation.z=-b*1.9;if(on&&m.n<2)lid.current.position.y+=Math.max(0,Math.sin(clock.elapsedTime*9))*.025}
    if(rise.current){rise.current.visible=b>.2;rise.current.position.y=-.4+ease((m.t-.35)/1.6)*1.25+Math.sin(clock.elapsedTime*1.6)*.05;rise.current.rotation.z=Math.sin(clock.elapsedTime)*.05}})
  return <group><Prop parts={[['box',[0,.65,0],[1.6,1.3,1.4],'#ff7d9d'],['box',[0,.65,.01],[.28,1.31,1.41],'#fff0c4'],['box',[0,.65,0],[1.61,1.31,.28],'#fff0c4'],['box',[-.5,.95,.74],[.36,.24,.03],'#fffaf0',[0,0,.2]]]}/>
    <group ref={rise} visible={false}><Prop glow={.12} parts={[-1,0,1].flatMap(i=>[['ball',[i*.42,2.3-Math.abs(i)*.35,0],[.32,.38,.32],pastels[i+1]],['can',[i*.25,1.5-Math.abs(i)*.15,0],[.008,1.3,.008],'#fff',[0,0,-i*.28]]] as Part[])}/><Prop parts={plush('#c98d5d','round','#fff3e2',[0,.75,0],.8)}/></group>
    <group ref={lid} position={[0,1.28,0]}><Prop parts={[['box',[0,.06,0],[1.76,.26,1.56],'#ff5f86'],['box',[0,.07,0],[.3,.27,1.57],'#fff0c4'],['box',[0,.07,0],[1.77,.27,.3],'#fff0c4']]}/><group ref={bow} position-y={.2}><Prop parts={[['ball',[-.3,.16,0],[.32,.19,.13],'#ffcb3d',[0,0,.4]],['ball',[.3,.16,0],[.32,.19,.13],'#ffcb3d',[0,0,-.4]],['ball',[0,.12,.02],[.12,.13,.14],'#f5b52c'],['ball',[-.2,-.02,.16],[.08,.22,.05],'#ffcb3d',[.5,0,-.4]],['ball',[.2,-.02,.16],[.08,.22,.05],'#ffcb3d',[.5,0,.4]]]}/></group></group></group>
}

const memoryTones=[['#ffd1dc','#f58ca8'],['#c8e6ff','#79a8e0'],['#ffe6b0','#f2ab58'],['#dccdf7','#9f83d3']]
function drawn(i:number){return paint(256,256,c=>{const g=c.createLinearGradient(0,0,0,256);g.addColorStop(0,memoryTones[i%4][0]);g.addColorStop(1,memoryTones[i%4][1]);c.fillStyle=g;c.fillRect(0,0,256,256);c.fillStyle='#ffffffcc';c.font='600 120px Fredoka';c.textAlign='center';c.fillText('♡',128,168)})}
export function usePicture(src:string|undefined,i=0){
  const [map,set]=useState<Texture|null>(null)
  useEffect(()=>{let alive=true,t:Texture|null=null;const use=(v:Texture)=>{if(!alive){v.dispose();return}t=v;v.colorSpace=SRGBColorSpace
      const im=v.image as {width:number,height:number};const r=im.width/im.height;if(r>1){v.repeat.set(1/r,1);v.offset.set((1-1/r)/2,0)}else{v.repeat.set(1,r);v.offset.set(0,(1-r)/2)}set(v)}
    if(src)new TextureLoader().load(src,use,undefined,()=>use(drawn(i)));else use(drawn(i))
    return ()=>{alive=false;t?.dispose()}},[src,i])
  return map
}
export function PhotoPost({src,i,at,turn=0,size=1}:{src?:string,i:number,at:V3,turn?:number,size?:number}){
  const map=usePicture(src,i)
  return <group position={at} rotation-y={turn} scale={size}><Prop parts={[['can',[0,.6,-.02],[.06,1.3,.06],'#b87f54'],['box',[0,1.72,0],[1.36,1.5,.09],'#c98d5d',[-.06,0,0]],['box',[0,1.72,.05],[1.18,1.32,.05],'#fffaf0',[-.06,0,0]],['heart',[0,2.52,.02],[.13,.13,.14],'#ff5a83'],['ball',[-.45,.08,.1],[.16,.13,.14],'#6cc06f'],['ball',[.4,.07,.12],[.14,.11,.13],'#7fce7b'],['ball',[-.3,.2,.2],[.05,.05,.04],'#ff9dbb'],['ball',[.32,.18,.22],[.05,.05,.04],'#ffe07a']]}/>
    {map&&<mesh position={[0,1.79,.085]} rotation-x={-.06}><planeGeometry args={[1.02,1.02]}/><meshStandardMaterial key={map.uuid} map={map} emissive="#fff" emissiveMap={map} emissiveIntensity={.25} roughness={.7}/></mesh>}</group>
}
export function Easel({on,bus,data,done}:Booth){
  useGame(on,bus,()=>{},()=>{pair(bus,'wish','happy');bus.say(done?'All in one piece.':'Somebody shuffled this memory.')})
  return <PhotoPost src={data.photos[0]||'/assets/gift-scenes/birthday.webp'} i={0} at={[0,0,-.2]} size={1.2}/>
}

export function Mirror({on,bus}:Booth){
  const lights=useRef<Group>(null)
  useGame(on,bus,()=>{},()=>{pair(bus,'wave','happy');bus.say('Pick a pose. Then hold still!')})
  useFrame(({clock})=>{lights.current?.children.forEach((o,i)=>o.scale.setScalar((Math.floor(clock.elapsedTime*3)+i)%3?1:1.45))})
  const dots=useMemo(()=>Array.from({length:22},(_,i)=>{const a=i/22*Math.PI*2;const s=Math.sin(a);return [1.62*s**3*1.02,(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))/10.5+2.05,.34] as V3}),[])
  return <group><Prop parts={[['heart',[0,1.95,-.05],[1.5,1.62,.7],'#ff7d9d'],['can',[0,.09,.9],[2,.18,1.55],'#ffd9e5'],['can',[0,.2,.9],[1.8,.05,1.35],'#fff3f2'],['box',[-1.9,.8,0],[.34,1.6,.34],'#ffb3c8'],['box',[1.9,.8,0],[.34,1.6,.34],'#ffb3c8'],...[-1,1].flatMap(s=>[0,1,2].map(i=>['ball',[s*1.9+(i-1)*.24,2.1+(i%2)*.35,0],[.25,.3,.25],pastels[(i+(s>0?2:0))%5]] as Part))]}/>
    <Prop glow={.3} cast={false} parts={[['heart',[0,1.97,.12],[1.27,1.38,.62],'#ffe9f1']]}/>
    <group ref={lights}>{dots.map((p,i)=><mesh key={i} position={p}><sphereGeometry args={[.055,10,8]}/><meshBasicMaterial color="#fff3bf"/></mesh>)}</group><Sign text="Photo booth" at={[0,3.62,.3]} size={[1.8,.4]}/></group>
}

// The balloon lifts off, drifts once round the whole island, and sets you down where you started.
const home=Math.atan2(...locationFor(15)),out=Math.hypot(...locationFor(15)),tour=21
export function AirBalloon({on,bus}:Booth){
  const all=useRef<Group>(null),flame=useRef<Group>(null),s=useRef({t:0,fast:1,over:true,puff:0,said:0}),turn=facing(15)
  const heart=useMemo(()=>{const g=new ExtrudeGeometry(heartShape(),{depth:.34,bevelEnabled:true,bevelThickness:.3,bevelSize:.2,bevelSegments:7,curveSegments:26});g.center();g.scale(2.35,2.3,2.4);return g},[])
  useEffect(()=>()=>heart.dispose(),[heart])
  const lines:[number,string][]=[[2.6,'Up, up and away!'],[6.5,'Look, our whole island!'],[11,'I can see the cake from here!'],[15.5,'Best passenger I’ve ever had.']]
  useGame(on,bus,()=>{s.current.fast=2.6;bus.cue('fire')},()=>{Object.assign(s.current,{t:0,fast:1,over:false,said:0});pair(bus,'hold','happy','wave','happy');bus.say('All aboard! Hold on to the basket.');bus.label('Fly faster')})
  useFrame(({clock},delta)=>{const dt=Math.min(delta,.05),m=s.current,t=clock.elapsedTime
    let a=home,rad=out,y=0,burn=false
    if(on&&!m.over){
      m.t+=dt*m.fast;const q=m.t,up=ease(q/4.5)*(1-ease((q-tour+4.5)/4.5)),go=ease((q-1.6)/(tour-3.2)),swing=ease((q-.8)/3.4)*(1-ease((q-tour+3.6)/3.4))
      y=up*7.4+Math.sin(t*.9)*.16*up;a=home+go*Math.PI*2;rad=out+up*2.6;burn=q<4||q%3.4<.8&&q<tour-5
      if(burn&&(m.puff-=dt)<0){m.puff=.6;bus.cue('fire')}
      while(m.said<lines.length&&q>lines[m.said][0]){bus.say(lines[m.said][1]);if(m.said===1)pair(bus,'point','star','hold','love');if(m.said===3)pair(bus,'hold','love');m.said++}
      const face=turn+(a-turn+.35)*swing;bus.turn.current=face-turn
      if(q>=tour){m.over=true;bus.turn.current=0;y=0;a=home;rad=out;bus.win('The whole island, just for the two of you.')}
      const cx=Math.sin(a)*rad,cz=Math.cos(a)*rad,c=Math.cos(face),n=Math.sin(face)
      Object.assign(bus.them.current,{x:cx+.44*c,y:y+.2,z:cz-.44*n,yaw:face-.2});Object.assign(bus.you.current,{x:cx-.44*c,y:y+.2,z:cz+.44*n,yaw:face+.2})
      if(all.current){const dx=cx-locationFor(15)[0],dz=cz-locationFor(15)[1],k=Math.cos(turn),j=Math.sin(turn);all.current.position.set(dx*k-dz*j,y,dx*j+dz*k);all.current.rotation.set(0,face-turn,Math.sin(t*.9)*.014)}
    }else if(all.current){all.current.position.set(0,on?0:.06+Math.sin(t*.8)*.06,0);all.current.rotation.set(0,0,Math.sin(t*.9)*.012)}
    if(on&&m.over){for(const [a1,k] of [[bus.them.current,1],[bus.you.current,-1]] as const){const p=spot(15,.44*k,.2);Object.assign(a1,{x:p[0],y:p[1],z:p[2]})}}
    if(flame.current){flame.current.visible=burn||!on;flame.current.scale.set(1,burn?1.3+Math.sin(t*31)*.25:.35,1)}})
  return <group><Prop parts={[['can',[0,.04,0],[1.7,.08,1.7],'#ff9dbd'],['can',[0,.06,0],[1.35,.08,1.35],'#fff0f4'],...[0,1,2,3].flatMap(i=>[['can',[Math.sin(i*1.57+.8)*1.7,.2,Math.cos(i*1.57+.8)*1.7],[.05,.4,.05],'#a35427']] as Part[])]}/>
    <group ref={all}><Prop parts={[['box',[0,.13,0],[2.15,.1,1.35],'#8f4f26'],...[0,1,2,3].flatMap(j=>[['box',[0,.27+j*.17,.66],[2.2,.15,.1],j%2?'#d98a45':'#c06f30'],['box',[0,.27+j*.17,-.66],[2.2,.15,.1],j%2?'#d98a45':'#c06f30'],['box',[-1.07,.27+j*.17,0],[.1,.15,1.3],j%2?'#c06f30':'#d98a45'],['box',[1.07,.27+j*.17,0],[.1,.15,1.3],j%2?'#c06f30':'#d98a45']] as Part[]),['box',[0,.96,.66],[2.32,.12,.17],'#ffc34a'],['box',[0,.96,-.66],[2.32,.12,.17],'#ffc34a'],['box',[-1.07,.96,0],[.17,.12,1.45],'#ffc34a'],['box',[1.07,.96,0],[.17,.12,1.45],'#ffc34a'],...[-1,1].flatMap(x=>[-1,1].map(z=>['can',[x*.92,2.1,z*.5],[.022,2.35,.022],'#fff3e2',[z*-.05,0,x*.12]] as Part)),['can',[0,2.95,0],[.2,.16,.2],'#ffc34a']]}/>
      <mesh geometry={heart} position={[0,5.7,0]} castShadow><meshStandardMaterial onBeforeCompile={clear} color="#ef3352" emissive="#b3123a" emissiveIntensity={.22} roughness={.42}/></mesh>
      <group ref={flame} position={[0,3.05,0]}><mesh position-y={.32}><coneGeometry args={[.15,.62,12]}/><meshBasicMaterial color="#ffa62e"/></mesh><mesh position-y={.2}><coneGeometry args={[.08,.36,10]}/><meshBasicMaterial color="#fff3b0"/></mesh></group></group></group>
}

export function Cannon({on,bus}:Booth){
  const barrel=useRef<Group>(null),puff=useRef<Burst|null>(null),busy=useRef(false),kick=useRef(0)
  useGame(on,bus,()=>{if(busy.current)return;busy.current=true;pair(bus,'wish','closed');['Three…','Two…','One…'].forEach((s,i)=>bus.later(()=>{bus.say(s);bus.cue('tick')},i*620));bus.later(()=>{kick.current=1;bus.cue('burst');bus.cue('blow');bus.confetti.current?.fire(spot(16,0,2.1,.6),3.6,7);puff.current?.fire([0,1.9,.5],1.4,3);pair(bus,'cheer','laugh')},1900);bus.later(()=>{busy.current=false;bus.win('BOOM! Birthday officially declared.')},3400)},()=>{busy.current=false;bus.say('Loaded with two kilos of confetti.');bus.label('Pull the string')})
  useFrame((_,dt)=>{kick.current=Math.max(0,kick.current-dt*2.2);if(barrel.current){barrel.current.position.set(0,.85-kick.current*.1,-kick.current*.35);barrel.current.rotation.x=.62+kick.current*.2}})
  return <group><Prop parts={[...[-1,1].flatMap(s=>[['ring',[s*.62,.5,-.1],[.42,.08,1],'#ffcb3d',[0,Math.PI/2,0]],...[0,1,2].map(i=>['can',[s*.62,.5,-.1],[.035,.8,.035],'#fff3e2',[i*1.05,0,0]] as Part)] as Part[]),['can',[0,.5,-.1],[.06,1.3,.06],'#c4854f',[0,0,Math.PI/2]],['box',[0,.45,-.55],[.7,.2,1.1],'#c3a5f0',[.25,0,0]],['box',[-1.35,.25,.2],[.5,.5,.5],'#8fd9cf'],['ball',[-1.4,.55,.2],[.1,.1,.1],'#ff5a83'],['ball',[-1.25,.56,.25],[.09,.09,.09],'#ffcb3d'],['ball',[-1.32,.6,.1],[.09,.09,.09],'#a884e6']]}/>
    <group ref={barrel} position={[0,.85,0]}><Prop parts={[['can',[0,.45,0],[.32,1.45,.32],'#ff7d9d',[0,0,0],.44],['ring',[0,1.17,0],[.46,.07,1],'#ffcb3d',[Math.PI/2,0,0]],['ring',[0,.3,0],[.38,.05,1],'#fff3e2',[Math.PI/2,0,0]],['ball',[0,-.3,0],[.33,.28,.33],'#ff5f86'],...[0,1,2,3,4,5].map(i=>['star',[Math.sin(i*1.047)*.4,.72,Math.cos(i*1.047)*.4],[.09,.09,.08],'#fff',[0,i*1.047,0]] as Part)]}/></group><Bits api={puff} kind="heart" count={18}/></group>
}

// Look up: a little plane tows the birthday message right over your heads.
export function Skywatch({on,bus,data}:Booth){
  const fly=useRef<Group>(null),s=useRef({t:9,said:3})
  useGame(on,bus,()=>{if(s.current.t>8.5){s.current.t=0;s.current.said=0;bus.cue('whoosh')}},()=>{Object.assign(s.current,{t:0,said:0});pair(bus,'hold','happy','point','happy');bus.lift.current=1.25;bus.say('Shh… do you hear that?');bus.label('Again!');bus.cue('whoosh')})
  useFrame(({clock},delta)=>{const m=s.current,dt=Math.min(delta,.05);if(on)m.t+=dt;else m.said=3;const t=clock.elapsedTime
    if(on&&m.said===0&&m.t>2.2){m.said=1;pair(bus,'point','star','point','laugh');bus.cue('chime');bus.say('Look up! It’s for you!')}
    if(on&&m.said===1&&m.t>4.2){m.said=2;bus.hearts.current?.fire(spot(17,0,4.6,-1),2.6,1.2)}
    if(on&&m.said===2&&m.t>6.4){m.said=3;pair(bus,'cheer','love');bus.win('“'+data.banner+' '+data.to+'” written right across the sky.')}
    if(fly.current){fly.current.visible=on&&m.t<11;fly.current.position.set(-9+m.t*2.15,5.5+Math.sin(t*1.8)*.16,-3.4);fly.current.rotation.z=Math.sin(t*1.3)*.05}})
  return <group><Prop parts={[...[0,1,2].map(i=>['can',[Math.sin(i*2.09)*.3-2.2,.6,Math.cos(i*2.09)*.3-.6],[.035,1.25,.035],'#a35427',[Math.cos(i*2.09)*-.45,0,Math.sin(i*2.09)*.45]] as Part),['can',[-2.2,1.45,-.75],[.13,1.2,.13],'#7a5bd0',[-.95,0,0],.17],['ring',[-2.2,1.8,-1.24],[.18,.04,1],'#ffc34a',[.62,0,0]],['can',[0,.03,0],[1.7,.06,1.7],'#7a6ad0'],...Array.from({length:9},(_,i)=>['star',[Math.sin(i*.7)*1.35,.06,Math.cos(i*.7)*1.35],[.12,.12,.06],'#ffe07a',[-Math.PI/2,0,i]] as Part)]}/>
    <group ref={fly} visible={false}><PlaneBody text={data.banner+' '+data.to}/></group></group>
}

export function Picnic({on,bus}:Booth){
  const food=useRef<(Group|null)[]>([]),eaten=useRef<number[]>([]),busy=useRef(0)
  const lines=['Samosa first. Obviously.','Mmm, a juicy strawberry!','And I saved you the last slice.']
  const bite=(i:number)=>{if(!on||busy.current>0||eaten.current.includes(i))return;eaten.current.push(i);busy.current=1.9;pair(bus,'eat','happy');bus.cue('bubble');bus.say(lines[i]);bus.later(()=>{if(eaten.current.length>2){pair(bus,'sit','love');bus.hearts.current?.fire(spot(18,0,1.7,.4),.6,1.2);bus.win('Half for me, half for you. Fine, more for you.')}else pair(bus,'sit','happy')},1800)}
  useGame(on,bus,()=>{const i=[0,1,2].find(v=>!eaten.current.includes(v));if(i!==undefined)bite(i)},()=>{eaten.current=[];busy.current=0;pair(bus,'sit','happy');bus.say('Three things in the basket. Tap one to share.');bus.label('Share a bite')})
  useFrame(({clock},dt)=>{busy.current-=dt;food.current.forEach((o,i)=>{if(o){const s=eaten.current.includes(i)?0:1;o.scale.setScalar(Math.max(.001,o.scale.x+(s-o.scale.x)*Math.min(1,dt*4)));o.position.y=.08+(on&&s?Math.abs(Math.sin(clock.elapsedTime*3+i))*.07:0)}})})
  return <group><Prop parts={[-1,1].flatMap(s=>[['can',[s*.62,.2,.02],[.4,.36,.4],s>0?'#8fd9cf':'#ffd06b',[0,0,0],.36],['ball',[s*.62,.38,.02],[.37,.08,.37],s>0?'#a8e6dd':'#ffe08f']] as Part[])}/><Prop cast={false} parts={Array.from({length:42},(_,i)=>['box',[(i%7-3)*.44,.035,Math.floor(i/7)*.42-.75],[.445,.03,.425],(i+Math.floor(i/7)*0)%2?'#ff8fae':'#fff6ee'] as Part)}/>
    <Prop parts={[['box',[-1.05,.27,-.55],[.62,.42,.44],'#c98d5d'],['box',[-1.05,.5,-.55],[.66,.07,.48],'#e0a766'],['ring',[-1.05,.52,-.55],[.26,.03,1],'#b87f54',[0,0,0],Math.PI],['can',[1.35,1.25,-.75],[.045,2.5,.045],'#fff3e2'],...Array.from({length:10},(_,i)=>['ball',[1.35+Math.sin(i*.628)*.78,2.32,-.75+Math.cos(i*.628)*.78],[.5,.13,.5],i%2?'#fff3e2':'#ff8fae'] as Part),['ball',[1.35,2.5,-.75],[.95,.22,.95],'#ffb3c8'],['ball',[1.35,2.76,-.75],[.08,.08,.08],'#ffcb3d'],['can',[-.42,.17,-.6],[.07,.22,.07],'#ffd9e5'],['can',[-.2,.17,-.66],[.07,.22,.07],'#ffd9e5']]}/>
    {[0,1,2].map(i=><group key={i} ref={o=>{food.current[i]=o}} position={[(i-1)*.55,.08,1.15]} onClick={e=>{if(on){e.stopPropagation();bite(i)}}}><Prop parts={[['can',[0,0,0],[.25,.025,.25],'#fffaf2'],...(i===0?[['cone',[-.08,.11,0],[.13,.2,.13],'#e2a14b',[0,0,0],3],['cone',[.1,.1,.03],[.12,.19,.12],'#d8933b',[0,.9,0],3]]:i===1?[0,1,2,3].flatMap(j=>[['ball',[Math.sin(j*1.6)*.1,.08,Math.cos(j*1.6)*.1],[.065,.08,.065],'#ee3350'],['cone',[Math.sin(j*1.6)*.1,.155,Math.cos(j*1.6)*.1],[.05,.035,.05],'#58a94e',[Math.PI,0,0],5]]):[['box',[0,.09,0],[.3,.16,.18],'#ff9db8'],['box',[0,.09,0],[.31,.03,.19],'#fffaf0'],['ball',[0,.2,0],[.045,.055,.045],'#ee3350']]) as Part[]]}/></group>)}</group>
}

const drop=(()=>{const g=new SphereGeometry(1,18,18),p=g.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i);if(y>0){const k=Math.pow(1-y,.55)/Math.max(.001,Math.sqrt(1-y*y))*(1-y*.12);p.setXYZ(i,y>.999?0:p.getX(i)*k,y*2.3,y>.999?0:p.getZ(i)*k)}}return g})()
const speck=new Object3D()
// Little lights that drift near the two of you, and can all float away up into the sky.
export function Fireflies({show,rise}:{show:React.RefObject<number>,rise:React.RefObject<number>}){
  const mesh=useMemo(()=>{const m=new InstancedMesh(new SphereGeometry(1,8,6),new MeshBasicMaterial({color:'#ffe98a',toneMapped:false}),46);m.frustumCulled=false;m.visible=false;return m},[])
  useEffect(()=>()=>{mesh.geometry.dispose();(mesh.material as MeshBasicMaterial).dispose();mesh.dispose()},[mesh])
  useFrame(({clock})=>{const t=clock.elapsedTime,k=show.current;mesh.visible=k>.02;if(!mesh.visible)return
    for(let i=0;i<46;i++){const a=i*2.4+t*(.1+i%5*.03),r=1.3+i%9*.42;speck.position.set(Math.sin(a)*r,.5+i%7*.36+Math.sin(t*1.1+i)*.3+rise.current*(5+i%6*1.6),Math.cos(a)*r);speck.scale.setScalar(k*(.022+.018*(.5+.5*Math.sin(t*2.6+i*1.9))));speck.updateMatrix();mesh.setMatrixAt(i,speck.matrix)}
    mesh.instanceMatrix.needsUpdate=true})
  return <primitive object={mesh}/>
}
const constellation=Array.from({length:22},(_,i)=>{const a=i/22*Math.PI*2,s=Math.sin(a);return [s**3*16,13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a),0] as V3})
export function Bonfire({on,bus,data,done}:Booth){
  const fire=useRef<Group>(null),embers=useRef<Burst|null>(null),streak=useRef<Group>(null),wish=useRef<Group>(null),bugs=useRef(0),rise=useRef(0),s=useRef({t:0,size:.5,tick:0,said:0,over:true})
  const story=useMemo<[number,string,(()=>void)?][]>(()=>[
    [0,'A bonfire by the sea…'],
    [3.2,'The sun goes down…',()=>{bus.dusk.current=1}],
    [7,'The stars are coming out',()=>pair(bus,'sit','shy','sit','happy')],
    [11,'A shooting star! Make a wish',()=>{bus.cue('sparkle');act(bus.them.current,'sit','closed')}],
    [15,data.to+' leans on '+data.from+'’s shoulder',()=>pair(bus,'sit','closed','sit','love')],
    [19,'The fireflies have come to say hello',()=>{bus.cue('bubble');pair(bus,'sit','happy')}],
    [23.5,'Look! The stars made a heart',()=>{bus.cue('chime');pair(bus,'sit','star','sit','love')}],
    [28,'Just the two of them',()=>pair(bus,'sit','love')],
    [31.5,'The sky is dancing',()=>{bus.glow.current=1;bus.cue('sparkle')}],
    [37,'The fireflies fly up to join the stars'],
    [41.5,'Morning already?',()=>{bus.glow.current=0;bus.dusk.current=0;pair(bus,'sit','happy')}]],[bus,data.to,data.from])
  useGame(on,bus,()=>{const m=s.current;if(m.over||m.t>41)return;m.t=41.4;m.said=story.length-1;bus.label('')},()=>{Object.assign(s.current,{t:0,said:0,over:false});bugs.current=rise.current=0;pair(bus,'sit','happy');bus.label('Skip to morning')})
  useFrame(({clock},delta)=>{const dt=Math.min(delta,.05),m=s.current,t=clock.elapsedTime
    m.size+=((on?.6:done?.55:.45)-m.size)*Math.min(1,dt*2);m.tick-=dt;if(on&&m.tick<0){m.tick=1.6;embers.current?.fire([0,.6,0],.5,1.7);bus.cue('fire')}
    fire.current?.children.forEach((o,i)=>{const k=1+Math.sin(t*(9+i*2.3)+i*2)*.16;o.scale.set(m.size*(1.1-.1*k),m.size*1.25*k,m.size);o.rotation.z=Math.sin(t*5+i*2)*.09})
    if(!on){m.t=0;bugs.current=0;if(wish.current)wish.current.visible=false;if(streak.current)streak.current.visible=false;return}
    if(!m.over){
      m.t+=dt;while(m.said<story.length&&m.t>=story[m.said][0]){bus.say(story[m.said][1]);story[m.said][2]?.();m.said++}
      const back=ease((m.t-5.5)/4.5)*(1-ease((m.t-41.6)/3));bus.turn.current=back*2.78;bus.lift.current=back*2
      bugs.current+=((m.t>18.6&&m.t<41?1:0)-bugs.current)*Math.min(1,dt*1.4);rise.current=ease((m.t-36.5)/5)
      const lean=ease((m.t-14.6)/1.4)*(1-ease((m.t-41)/1)),f=facing(19),p=spot(19,.5-lean*.16,.22,-1.3),q=spot(19,-.5+lean*.08,.22,-1.3)
      Object.assign(bus.them.current,{x:p[0],y:p[1],z:p[2],yaw:f-lean*.12});Object.assign(bus.you.current,{x:q[0],y:q[1],z:q[2],yaw:f+.06})
      if(m.t>45.5){m.over=true;bus.turn.current=0;bus.lift.current=0;bus.win('We talked till the sun came up.')}
    }
    if(streak.current){const q=(m.t-11)/1.7;streak.current.visible=q>0&&q<1;streak.current.position.set(20-q*46,30-q*13,70)}
    if(wish.current){const q=ease((m.t-23)/2)*(1-ease((m.t-40.5)/1.5));wish.current.visible=q>.01;wish.current.children.forEach((o,i)=>o.scale.setScalar(q*(.95+.25*Math.sin(t*3+i*1.7))))}
  })
  return <group><Prop parts={[...Array.from({length:11},(_,i)=>['ball',[Math.sin(i*.571)*.72,.04,Math.cos(i*.571)*.72],[.17,.15,.15],i%2?'#a58fc0':'#8d78ad'] as Part),['can',[0,.02,0],[.66,.05,.66],'#5a3a3d'],...[0,1,2].map(i=>['can',[0,.2+i*.09,0],[.09,1,.09],i%2?'#8a4722':'#a35427',[Math.PI/2-.2,i*1.05+.4,0]] as Part),['can',[0,.24,-1.3],[.24,2.7,.24],'#a35427',[0,0,Math.PI/2]],['can',[1.36,.24,-1.3],[.2,.03,.2],'#f0cf9b',[0,0,Math.PI/2]],['can',[-1.36,.24,-1.3],[.2,.03,.2],'#f0cf9b',[0,0,Math.PI/2]]]}/>
    <group ref={fire} position-y={.12}>{([['#ff6a35',.42,1.35,0,0],['#ff8a3a',.31,1.1,.2,.08],['#ff8a3a',.29,1,-.2,.05],['#ffc545',.25,.92,.03,.16],['#fff2ae',.14,.6,0,.25]] as const).map(([c,r,h,x,z],i)=><group key={i} position={[x,0,z]}><mesh geometry={drop} position-y={r*.7} scale={[r,h*.4,r*.8]}><meshBasicMaterial color={c} toneMapped={false}/></mesh></group>)}</group>
    {/* always mounted: adding a light later would rebuild every material */}<pointLight position={[0,1.1,.2]} intensity={on?9:done?2.5:1.2} distance={9} color="#ff8f3f"/><Bits api={embers} kind="spark" count={26}/>
    <Fireflies show={bugs} rise={rise}/>
    <group ref={streak} visible={false} rotation-z={.28}><Prop cast={false} glow={1} parts={[['ball',[0,0,0],[.34,.34,.34],'#fffbe0'],...Array.from({length:9},(_,i)=>['ball',[.5+i*.62,0,0],[.5,.2-i*.019,.1],'#fff3c4'] as Part)]}/></group>
    <group ref={wish} visible={false} position={[-9,17.5,78]} scale={.5}>{constellation.map((p,i)=><mesh key={i} position={p}><sphereGeometry args={[1,8,6]}/><meshBasicMaterial color="#fff6c8" toneMapped={false} fog={false}/></mesh>)}</group></group>
}

const rose:Part[]=[...Array.from({length:7},(_,i)=>{const a=i*2.4,q=i?.13:0,x=Math.sin(a)*q,z=Math.cos(a)*q;return [['can',[x*.5,-.12,z*.5],[.012,.34,.012],'#2f9150',[z,0,-x]],['ball',[x,.08,z],[.075,.075,.075],'#e0203f'],['ball',[x,.125,z],[.045,.035,.045],'#ff5a72']] as Part[]}).flat(),['cone',[0,-.14,0],[.17,.34,.17],'#fff0f4',[Math.PI,0,0]],['ball',[0,-.2,.11],[.08,.05,.04],'#ffc34a']]
const huff:Part[]=[0,1,2,3].map(i=>['box',[Math.cos(i*1.571+.785)*.13,Math.sin(i*1.571+.785)*.13,0],[.14,.045,.04],'#f0304f',[0,0,i*1.571+.785+(i%2?.5:-.5)]] as Part)
// A sulk on the bench, a sorry that isn't enough, and then roses on one knee.
export function Bench({on,bus,data,done}:Booth){
  const flowers=useRef<Group>(null),cross=useRef<Group>(null),s=useRef({n:0,t:0,said:0,heart:0}),f=facing(20)
  useGame(on,bus,()=>{const m=s.current
    if(m.n===0){m.n=1;m.t=0;act(bus.you.current,'plead','sad');bus.cue('boing');bus.say('I’m sorry… '+data.to+' looks the other way.');bus.label('')}
    else if(m.n===2&&m.t>5.6){m.n=3;m.t=0;bus.cue('chime');act(bus.them.current,'sit','shock');bus.label('');bus.later(()=>{pair(bus,'hug','closed');bus.hearts.current?.fire(spot(20,0,1.9,.8),.8,1.5)},900);bus.later(()=>bus.win('All made up. Same team, always.'),2600)}
  },()=>{Object.assign(s.current,{n:0,t:0,said:0});act(bus.them.current,'sitcross','angry');act(bus.you.current,'idle','sad');bus.say('Hmph! '+data.to+' is upset…');bus.label('Say sorry')})
  useFrame(({clock},delta)=>{const dt=Math.min(delta,.05),m=s.current,t=clock.elapsedTime;m.t+=dt
    if(cross.current){cross.current.visible=on&&m.n<2;cross.current.scale.setScalar(1+Math.sin(t*7)*.14)}
    if(flowers.current)flowers.current.visible=on&&m.n>=2&&m.t>(m.n===2?3.1:0)&&!(m.n===3&&m.t>.9)
    if(!on)return
    if(m.n===1&&m.t>2.6){m.n=2;m.t=0;m.said=0;bus.say(data.from+' has an idea…');act(bus.you.current,'run','happy')}
    let x=-.95,z=1.05,yaw=.75
    if(m.n===2){const go=ease(m.t/1.7)*(1-ease((m.t-2.9)/1.8));x-=go*5.4;z+=go*1.2;yaw=m.t<2.3?-1.4:m.t<4.7?1.45:.75
      if(m.t>4.7&&m.said===0){m.said=1;act(bus.you.current,'kneel','love');act(bus.them.current,'sit','shy');bus.cue('sparkle');bus.say('Roses, on one knee, for '+data.to+'…');bus.label('Give the roses')}
      if(m.said&&(m.heart-=dt)<0){m.heart=1.1;bus.hearts.current?.fire(spot(20,.3,1.9,.2),.4,1)}}
    const up=m.n===3&&m.t>.9,p=spot(20,up?.3:.42,up?0:.13,up?.95:.08),q=spot(20,up?-.3:x,0,up?.95:z)
    Object.assign(bus.them.current,{x:p[0],y:p[1],z:p[2],yaw:f+(up?-1.2:m.n<2?.75:-.45)});Object.assign(bus.you.current,{x:q[0],y:q[1],z:q[2],yaw:f+(up?1.2:yaw)})
    if(flowers.current)flowers.current.position.set(x+(m.t<4.7&&m.n===2?.28:.42),m.said?.98:.95,z+(m.said?-.1:.25))
  })
  return <group><Prop parts={[...[0,1,2].map(i=>['box',[0,.4,-.16+i*.2],[2.5,.07,.17],i%2?'#c9743a':'#b8652f'] as Part),...[0,1,2].map(i=>['box',[0,.72+i*.2,-.34-i*.03],[2.5,.15,.06],i%2?'#c9743a':'#b8652f'] as Part),...[-1,1].flatMap(s=>[['box',[s*1.12,.19,.16],[.1,.4,.1],'#7d3c1c'],['box',[s*1.12,.55,-.36],[.1,1.2,.1],'#7d3c1c'],['box',[s*1.12,.62,.02],[.12,.07,.66],'#7d3c1c'],['ball',[s*1.95,.3,-.25],[.42,.36,.4],'#4fb95a'],['ball',[s*1.95,.52,.03],[.1,.1,.08],'#ff6f98'],['ball',[s*2.15,.33,.08],[.09,.09,.08],'#ffe27a']] as Part[]),['heart',[0,1.42,-.42],[.2,.2,.2],done?'#ff4f83':'#f0789a']]}/>
    <group ref={flowers} visible={false} rotation-x={.35}><Prop parts={rose}/></group><group ref={cross} visible={false} position={[.98,2.25,.2]}><Prop cast={false} glow={.4} parts={huff}/></group></group>
}

export const catCar:Part[]=[['box',[0,.62,0],[3.5,.62,1.72],'#ff9ab5'],['box',[1.15,.88,0],[1.2,.3,1.6],'#ff9ab5'],['box',[-1.35,.92,0],[.75,.36,1.62],'#ff9ab5'],['box',[0,.42,0],[3.66,.14,1.8],'#fff3e2'],['box',[-.35,.98,0],[1.35,.12,1.34],'#c92f63'],['box',[-.95,1.18,0],[.22,.62,1.36],'#ffe0ea'],['box',[-.4,.86,0],[.75,.14,1.32],'#ffe0ea'],['box',[.52,1.32,0],[.05,.62,1.45],'#dff5fb',[0,0,.35]],
  ['ball',[1.8,.72,.52],[.13,.2,.2],'#fff'],['ball',[1.8,.72,-.52],[.13,.2,.2],'#fff'],['ball',[1.89,.72,.52],[.07,.12,.12],'#42202f'],['ball',[1.89,.72,-.52],[.07,.12,.12],'#42202f'],['ball',[1.84,.6,0],[.07,.06,.09],'#e2436b'],['cone',[1.25,1.18,.55],[.2,.42,.2],'#ff9ab5',[.15,0,0],4],['cone',[1.25,1.18,-.55],[.2,.42,.2],'#ff9ab5',[-.15,0,0],4],['cone',[1.3,1.15,.55],[.12,.28,.12],'#fff',[.15,0,0],4],['cone',[1.3,1.15,-.55],[.12,.28,.12],'#fff',[-.15,0,0],4],...[-1,1].flatMap(s=>[0,1].map(i=>['can',[1.8,.55-i*.09,s*.4],[.01,.4,.01],'#8c4a63',[Math.PI/2+s*.15*(i?1:-1),0,0]] as Part)),...[0,1,2,3].map(i=>['ball',[-1.8-i*.13,.95+i*.19,0],[.12,.14,.12],i%2?'#fff':'#ff9ab5'] as Part),['ball',[1.55,.62,.86],[.12,.07,.03],'#ffc0cf'],['ball',[-1.8,.68,.6],[.05,.09,.12],'#ff4f4f'],['ball',[-1.8,.68,-.6],[.05,.09,.12],'#ff4f4f']]
export const tyre:Part[]=[['can',[0,0,0],[.38,.26,.38],'#5b4266',[Math.PI/2,0,0]],['can',[0,0,0],[.22,.29,.22],'#fff3e2',[Math.PI/2,0,0]],...[0,1,2].map(i=>['heart',[Math.sin(i*2.09)*.11,Math.cos(i*2.09)*.11,.13],[.05,.05,.07],'#ff5a83',[0,0,-i*2.09]] as Part)]
export function Parked(){return <group rotation-y={-.55}><Prop parts={catCar}/><Many parts={tyre} at={[[1.15,.38,.86],[1.15,.38,-.86],[-1.15,.38,.86],[-1.15,.38,-.86]].map(p=>({p:p as V3}))}/></group>}

// The last surprise: a slow dance on the heart, under the stars.
export function Finale({on,bus,data}:Booth){
  const bugs=useRef(0),rise=useRef(0),s=useRef({t:0,said:0,over:true,heart:0})
  const story=useMemo<[number,string,(()=>void)?][]>(()=>[[0,'One last surprise…'],[2.2,'What a magical night!',()=>pair(bus,'hold','star','hold','happy')],[6,'Just you and me',()=>pair(bus,'offer','shy','offer','love')],[9.6,'Happy birthday, '+data.to,()=>{pair(bus,'hug','closed');bus.cue('chime');bus.hearts.current?.fire(spot(22,0,1.9),.8,1.6)}]],[bus,data.to])
  useGame(on,bus,()=>{const m=s.current;if(!m.over&&m.t<15){m.t=15.4;if(m.said<story.length){m.said=story.length;pair(bus,'hug','closed')}}},()=>{Object.assign(s.current,{t:0,said:0,over:false,heart:0});bus.dusk.current=1;pair(bus,'hold','happy');bus.label('Skip ahead')})
  useFrame((_,delta)=>{const dt=Math.min(delta,.05),m=s.current;bugs.current+=((on?1:0)-bugs.current)*Math.min(1,dt*1.2);if(!on)return
    if(m.over)return
    m.t+=dt;while(m.said<story.length&&m.t>=story[m.said][0]){bus.say(story[m.said][1]);story[m.said][2]?.();m.said++}
    const q=ease((m.t-5.6)/1.6),close=ease((m.t-9.2)/1),f=facing(22),x=.47-q*.02-close*.17,p=spot(22,x),o=spot(22,-x)
    Object.assign(bus.them.current,{x:p[0],y:0,z:p[2],yaw:f-q*1.45});Object.assign(bus.you.current,{x:o[0],y:0,z:o[2],yaw:f+q*1.45})
    bus.turn.current=ease((m.t-3)/14.4)*Math.PI*2;bus.lift.current=-ease((m.t-14)/3.4)*2.2
    m.heart-=dt;if(m.t>9.6&&m.heart<0){m.heart=1.5;bus.hearts.current?.fire(spot(22,0,1.8),.9,1.3)}
    if(m.t>18){m.over=true;bus.win('You’re my whole world.')}
  })
  return <group><Fireflies show={bugs} rise={rise}/><pointLight position={[0,2.6,1.9]} intensity={on?8:0} distance={8} color="#ffc890"/></group>
}
