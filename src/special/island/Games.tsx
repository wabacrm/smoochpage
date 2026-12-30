import {useEffect,useMemo,useRef,useState} from 'react'
import {useFrame,useThree} from '@react-three/fiber'
import {CylinderGeometry,InstancedMesh,MeshBasicMaterial,Object3D,type Group,type Mesh} from 'three'
import {act} from '../Couple'
import type {Gift} from '../gifts'
import {spot} from './activities'
import {aim,pair,useGame,type Bus} from './bus'
import {Bits,Prop,Sign,usePaint,type Burst,type Part,type V3} from './kit'

export type Booth={on:boolean,data:Gift,bus:Bus,done:boolean}
const ease=(t:number)=>t<0?0:t>1?1:t*t*(3-2*t)
export function plush(fur:string,ears:'round'|'long'|'point',belly='#fff3e2',at:V3=[0,0,0],k=1):Part[]{
  const v=(x:number,y:number,z:number):V3=>[at[0]+x*k,at[1]+y*k,at[2]+z*k],s=(x:number,y:number,z:number):V3=>[x*k,y*k,z*k],out:Part[]=[]
  out.push(['ball',v(0,.24,0),s(.21,.23,.18),fur],['ball',v(0,.22,.09),s(.14,.16,.12),belly],['ball',v(0,.62,.02),s(.25,.22,.21),fur],['ball',v(0,.56,.17),s(.11,.08,.09),belly])
  for(const d of [-1,1]){
    out.push(['ball',v(d*.2,.31,.07),s(.07,.13,.07),fur,[0,0,d*.7]],['ball',v(d*.12,.06,.12),s(.085,.07,.12),fur],['ball',v(d*.095,.65,.205),s(.031,.04,.02),'#42202f'],['ball',v(d*.095-.01,.665,.222),s(.011,.012,.006),'#fff'],['ball',v(d*.17,.58,.17),s(.035,.022,.02),'#ff9aa8'])
    out.push(ears==='round'?['ball',v(d*.18,.8,0),s(.09,.09,.06),fur]:ears==='long'?['ball',v(d*.1,.97,-.01),s(.055,.2,.045),fur,[0,0,-d*.16]]:['cone',v(d*.15,.83,0),s(.09,.19,.09),fur,[0,0,-d*.3],5])
    if(ears!=='point')out.push(['ball',ears==='round'?v(d*.18,.8,.035):v(d*.1,.96,.025),ears==='round'?s(.05,.05,.04):s(.028,.13,.03),'#ffb6c3',ears==='long'?[0,0,-d*.16]:[0,0,0]])
  }
  out.push(['ball',v(0,.59,.255),s(.026,.018,.014),'#6b3142']);return out
}
// A fairground counter: striped front, shelves behind, scalloped awning.
function stall(tone:string,deep:string,width=2.7,back='#4a3a86',light='#fff0dc'):Part[]{
  const w=width/2,n=Math.round(width/.3),bars=Math.round(width/.46),out:Part[]=[['box',[0,.88,.58],[width+.18,.1,.66],'#f2b43c'],['box',[0,1.4,-.62],[width,2.8,.09],back],['box',[0,.07,-.05],[width,.12,1.2],'#d9a86f']]
  for(let i=0;i<bars;i++)out.push(['box',[-w+(i+.5)*width/bars,.43,.55],[width/bars+.004,.84,.5],i%2?light:tone])
  for(const s of [-1,1])out.push(['box',[s*w,1.45,.75],[.1,2.9,.1],'#efe6ea'],['box',[s*w,1.4,-.2],[.07,2.7,.85],deep])
  out.push(['box',[0,2.92,.12],[width+.16,.14,1.7],deep])
  for(let i=0;i<n;i++){const x=-w+(i+.5)*width/n,c=i%2?light:tone;out.push(['box',[x,2.78,1],[width/n+.004,.2,.05],c],['ball',[x,2.67,1],[width/n/2,.15,.04],c])}
  return out
}
const bulbs=(w:number,y:number,z:number):Part[]=>Array.from({length:9},(_,i)=>['ball',[(i/8-.5)*w,y,z],[.045,.045,.045],['#fff2b0','#ffc0cf','#c9f3ea'][i%3]])
function Reticle({ring}:{ring:React.RefObject<Group|null>}){return <group ref={ring} visible={false}><mesh renderOrder={9}><ringGeometry args={[.13,.17,28]}/><meshBasicMaterial color="#fff" transparent opacity={.95} depthTest={false}/></mesh><mesh renderOrder={9}><circleGeometry args={[.03,12]}/><meshBasicMaterial color="#ff3f6d" depthTest={false}/></mesh></group>}

// It rains, someone runs for an umbrella, and then the sun comes out.
export function Rain({on,bus,data}:Booth){
  const cover=useRef<Group>(null),s=useRef({t:0,step:0}),drops=useMemo(()=>{const m=new InstancedMesh(new CylinderGeometry(.008,.008,.42,4),new MeshBasicMaterial({color:'#cfe4ff',transparent:true,opacity:.62}),260);m.frustumCulled=false;m.visible=false;return m},[])
  const list=useMemo(()=>Array.from({length:260},(_,i)=>[(i*37%100/100-.5)*13,i*53%100/100*7,(i*71%100/100-.62)*13,6+i%5]),[])
  useEffect(()=>()=>{drops.geometry.dispose();(drops.material as MeshBasicMaterial).dispose();drops.dispose()},[drops])
  useGame(on,bus,()=>{},()=>{Object.assign(s.current,{t:0,step:0});bus.say('Oh no, it started to rain!');act(bus.them.current,'idle','cry');act(bus.you.current,'idle','shock')})
  useFrame((_,delta)=>{
    const dt=Math.min(delta,.05),m=s.current,you=bus.you.current,them=bus.them.current,want=on&&m.t<10.4?1:0
    bus.rain.current+=(want-bus.rain.current)*Math.min(1,dt*(want?1.5:1.1))
    drops.visible=bus.rain.current>.05;if(drops.visible){list.forEach((d,i)=>{d[1]-=d[3]*dt;if(d[1]<0)d[1]+=7;tool.position.set(d[0],d[1],d[2]);tool.rotation.set(0,0,.05);tool.scale.setScalar(i/260<bus.rain.current?1:0);tool.updateMatrix();drops.setMatrixAt(i,tool.matrix)});drops.instanceMatrix.needsUpdate=true}
    if(!on){if(cover.current)cover.current.visible=false;return}
    const was=m.t;m.t+=dt;const at=(q:number)=>was<q&&m.t>=q,go=(a:number,b:number)=>ease((m.t-a)/(b-a))
    if(at(2.3)){act(you,'run','neutral');bus.say(data.from+' will be right back…')}
    if(at(5.1)){act(you,'cheer','happy');bus.cue('pop');bus.say(data.from+' found an umbrella!')}
    if(at(5.8))act(you,'run','happy')
    if(at(8.2)){act(you,'hold','laugh');act(them,'hold','shock');bus.cue('sparkle');bus.say('Under one umbrella…');bus.hearts.current?.fire(spot(0,0,1.9,.4),.5,1)}
    if(at(9.2))them.mood='laugh'
    if(at(10.6)){them.mood=you.mood='love';bus.sun.current=1;bus.cue('chime');bus.confetti.current?.fire(spot(0,0,3,0),3.4,2);bus.win('Always there for you, '+data.to+'. The sun is out!')}
    const away=go(2.3,4.9)*(1-go(5.8,8.2)),back=m.t>5.8,p=spot(0,-.47-1.7*Math.sin(away*Math.PI/2),0,-7.4*away)
    Object.assign(you,{x:p[0],z:p[2],y:0,yaw:m.t<2.3||m.t>8.1?.1:back?.12:Math.PI+.15});Object.assign(them,{x:spot(0,.47)[0],z:spot(0,.47)[2],y:0,yaw:-.1})
    if(cover.current){cover.current.visible=m.t>5.1;const k=ease((m.t-5.1)/.4);cover.current.scale.setScalar(k);cover.current.position.set(you.x-spot(0)[0]+.3,0,you.z-spot(0)[2]+.1)}
  })
  return <group><primitive object={drops}/><group ref={cover} visible={false}><Prop parts={[['can',[0,1.95,0],[.03,2.1,.03],'#8a4722',[0,0,.05]],['cone',[0,3.05,0],[1.55,.62,1.55],'#ffc83d',[0,0,0],10],...Array.from({length:10},(_,i)=>['ball',[Math.sin(i*.6283)*1.5,2.74,Math.cos(i*.6283)*1.5],[.1,.1,.1],'#fff3e8'] as Part),['ball',[0,3.42,0],[.09,.1,.09],'#ffd34f']]}/></group></group>
}
const tool=new Object3D()
const quack:Part[]=[['ball',[0,.3,0],[.27,.27,.3],'#ffd43b'],['ball',[0,.68,.05],[.22,.21,.21],'#ffd43b'],['ball',[0,.63,.27],[.11,.045,.12],'#ff8f2e'],['ball',[-.26,.32,-.02],[.07,.16,.17],'#f7bf22'],['ball',[.26,.32,-.02],[.07,.16,.17],'#f7bf22'],['ball',[-.1,.04,.1],[.1,.04,.14],'#ff8f2e'],['ball',[.1,.04,.1],[.1,.04,.14],'#ff8f2e'],['box',[-.09,.73,.24],[.15,.1,.05],'#2a2230'],['box',[.09,.73,.24],[.15,.1,.05],'#2a2230'],['box',[0,.75,.25],[.08,.025,.03],'#2a2230'],['ball',[0,.92,-.02],[.05,.09,.05],'#ffd43b',[.5,0,0]]]
const party=(y:number,c:string):Part[]=>[['cone',[0,y,0],[.12,.3,.12],c],['ball',[0,y+.17,0],[.05,.05,.05],'#fff']]
// Three guests wait in boxes round the island; the teddy from the ring toss is the fourth.
export const invited:Part[][]=[[...plush('#fff1ec','long','#ffdfe6'),['ball',[-.07,.42,.2],[.08,.05,.04],'#f0506e',[0,0,.4]],['ball',[.07,.42,.2],[.08,.05,.04],'#f0506e',[0,0,-.4]]],[...plush('#e39a55','point','#ffeed8'),...party(.96,'#58c9a8')],quack,[...plush('#c07d4c','round','#ffe9d0'),['ball',[-.08,.42,.2],[.09,.06,.04],'#f0506e',[0,0,.4]],['ball',[.08,.42,.2],[.09,.06,.04],'#f0506e',[0,0,-.4]]]]
const who=['It’s a bunny in a bow tie!','It’s a puppy in a party hat!','It’s a duck in sunglasses!']
const wraps=[['#f58ab0','#ffe9f1'],['#a879e8','#ffd34f'],['#4fc3a8','#fff3e2']]
export function GuestBox({on,bus,k,open,left}:{on:boolean,bus:Bus,k:number,open:boolean,left:number}){
  const lid=useRef<Group>(null),pal=useRef<Group>(null),s=useRef({t:open?9:-1}),told=useRef(false)
  useGame(on,bus,()=>{const m=s.current;if(m.t>=0)return;m.t=0;bus.cue('paper');bus.later(()=>bus.cue('giggle'),350)},()=>{told.current=false;if(open&&s.current.t<0)s.current.t=9;pair(bus,'wish','happy');bus.say('Something in there is wriggling…');bus.label('Open the box')})
  useFrame(({clock},delta)=>{const dt=Math.min(delta,.05),m=s.current,t=clock.elapsedTime;if(m.t>=0)m.t+=dt
    const q=ease(m.t/.6),up=ease((m.t-.25)/.5)
    if(on&&m.t>.9&&!told.current){told.current=true;pair(bus,'cheer','star','cheer','laugh');bus.confetti.current?.fire([bus.them.current.x,2,bus.them.current.z],1.6,2.4);bus.meet(who[k]+' Off to wait by the cake. '+(left>1?left-1+' more guest'+(left>2?'s':'')+' to find':'Everybody’s here!'))}
    if(lid.current){lid.current.position.set(q*1.05,.86+Math.sin(q*Math.PI)*.9-q*.78,-q*.5);lid.current.rotation.set(0,q*.7,-q*2.7);if(m.t<0)lid.current.position.y+=Math.max(0,Math.sin(t*3+k)*Math.sin(t*19))*.05}
    if(pal.current){pal.current.visible=m.t>=0&&m.t<4.2||m.t>=0&&on;pal.current.position.set(0,.1+up*.62+(up>=1?Math.abs(Math.sin(t*6))*.16:0),0);pal.current.rotation.y=Math.sin(t*3)*.3}})
  const [a,b]=wraps[k]
  return <group><Prop parts={[['box',[0,.42,.5],[1.1,.84,.08],a],['box',[0,.42,-.5],[1.1,.84,.08],a],['box',[-.51,.42,0],[.08,.84,1],a],['box',[.51,.42,0],[.08,.84,1],a],['box',[0,.05,0],[1,.08,1],a],['box',[0,.42,.505],[.2,.85,.09],b],['box',[-.515,.42,0],[.09,.85,.2],b],['box',[.515,.42,0],[.09,.85,.2],b]]}/>
    <group ref={pal} visible={false}><Prop parts={invited[k]}/></group>
    <group ref={lid} position={[0,.86,0]}><Prop parts={[['box',[0,.06,0],[1.22,.18,1.22],a],['box',[0,.07,0],[.21,.19,1.23],b],['box',[0,.07,0],[1.23,.19,.21],b],['ball',[-.19,.26,0],[.22,.13,.09],b,[0,0,.4]],['ball',[.19,.26,0],[.22,.13,.09],b,[0,0,-.4]],['ball',[0,.22,0],[.09,.09,.09],b]]}/></group></group>
}

const pegs=[-.72,0,.72]
export function Rings({on,bus,done}:Booth){
  const {camera}=useThree(),ring=useRef<Group>(null),mark=useRef<Group>(null),throwing=useRef<{t:number,x:number,hit:number}|null>(null),caught=useRef<number[]>([]),[shown,show]=useState<number[]>([]),[tries,again]=useState(0)
  const aimed=useRef(0)
  useGame(on,bus,()=>{
    if(throwing.current)return
    const x=aimed.current,hit=pegs.findIndex(p=>Math.abs(p-x)<.17)
    throwing.current={t:0,x,hit};act(bus.you.current,'throw','happy');bus.cue('whoosh')
  },()=>{caught.current=[];show([]);bus.say('Line the ring up with a bottle, then let go.');bus.label('Toss the ring')})
  useFrame(({clock},dt)=>{
    if(!ring.current||!mark.current)return
    const t=clock.elapsedTime,f=throwing.current
    mark.current.visible=on&&!f
    if(on&&!f){const [x]=aim(bus,camera,2,.55,t,[1.05,1.2]);aimed.current=Math.max(-1.2,Math.min(1.2,x+(bus.point.current.used?Math.sin(t*2.6)*.16:0)));mark.current.position.set(aimed.current,1.5+Math.sin(t*6)*.03,.7);ring.current.position.set(aimed.current*.5,1.05,2.1);ring.current.rotation.set(1.2,0,Math.sin(t*2)*.1)}
    ring.current.visible=on
    if(f){
      f.t+=dt/.72;const q=Math.min(1,f.t)
      if(q<1){ring.current.position.set(f.x*(.5+q*.5),1.05+Math.sin(q*Math.PI)*1.35+q*.38,2.1-q*1.6);ring.current.rotation.set(1.2+q*.37,0,q*9)}
      else if(f.t<1.75){const d=f.t-1;ring.current.position.set(f.hit<0?f.x+d*.5*Math.sign(f.x||1):pegs[f.hit],f.hit<0?1.43-d*d*2.2:Math.max(.98,1.43-d*2.4),f.hit<0?.5+d*.9:.5);ring.current.rotation.set(Math.PI/2+(f.hit<0?d*4:Math.sin(d*22)*.16*(1-d)),0,0);if(f.t-dt/.72<1){bus.cue(f.hit<0?'tick':'ping');if(f.hit<0){bus.say('So close! It bounced off.');act(bus.you.current,'laugh','shy')}}}
      else{
        throwing.current=null;again(tries+1)
        if(f.hit>=0){caught.current=[...caught.current,f.hit];show(caught.current);pair(bus,'cheer','laugh');bus.confetti.current?.fire(spot(2,0,2,.6));bus.win('You won the teddy! It’s off to wait by the cake.')}
      }
    }
  })
  return <group><Prop parts={[...stall('#e23f86','#4b35a8',2.7,'#6a3f9e'),...bulbs(2.5,2.47,1.06),...pegs.flatMap((x,i):Part[]=>[['can',[x,1.13,.5],[.085,.42,.085],['#8fd9cf','#ffd06b','#c3a5f0'][i]],['can',[x,1.42,.5],[.035,.2,.035],['#8fd9cf','#ffd06b','#c3a5f0'][i]],['ball',[x,1.53,.5],[.045,.045,.045],'#fff']]),['box',[0,1.62,-.42],[2.2,.07,.4],'#e0a766'],...plush('#a9a4bb','point','#fff3e2',[-.8,1.66,-.4],.6),...plush('#fff1ec','long','#ffdfe6',[.8,1.66,-.4],.6)]}/>
    <Sign text="RING TOSS" at={[0,3.3,.8]} size={[2.5,.56]} color="#4b35a8" ink="#fff" font="700 66px Fredoka"/>
    {!done&&!shown.length&&<Prop parts={plush('#c98d5d','round','#fff3e2',[0,1.66,-.4],.92)}/>}
    {(shown.length?shown:[]).map((p,i)=><Prop key={i} position={[pegs[p],.98,.5]} parts={[['ring',[0,0,0],[.17,.035,1],'#ff5a83',[Math.PI/2,0,0]]]}/>)}
    <group ref={ring} visible={false}><Prop parts={[['ring',[0,0,0],[.2,.04,1],'#ff5a83']]}/></group><group ref={mark} visible={false}><Prop glow={.5} cast={false} parts={[['cone',[0,0,0],[.09,.2,.09],'#fff',[Math.PI,0,0]]]}/></group></group>
}

export function Pinata({on,bus,done}:Booth){
  const swing=useRef<Group>(null),bat=useRef<Group>(null),s=useRef({a:.5,v:0,hits:done?3:0,cool:0,bat:0}),candy=useRef<Burst|null>(null),[broken,smash]=useState(done),[cracks,crack]=useState(0)
  useGame(on,bus,()=>{
    const m=s.current
    if(broken||m.cool>0)return
    m.cool=.65;m.bat=.001;act(bus.you.current,'slap','happy');bus.cue('whoosh')
    if(Math.abs(m.a)<.36){m.hits++;m.v+=(m.a>=0?1:-1)*3.6+1;bus.cue('slap');candy.current?.fire([0,1.7,.1],1.2,2);crack(m.hits)
      if(m.hits>=3){smash(true);bus.cue('burst');candy.current?.fire([0,1.9,.1],3.2,4.6);pair(bus,'cheer','laugh');bus.win('Candy everywhere… and the birthday candles!')}
      else bus.say(m.hits===1?'Thwack! Two more.':'It’s cracking! One more!')}
    else bus.say('Whoosh! Swing when it’s in the middle.')
  },()=>{if(done)smash(false);Object.assign(s.current,{hits:0,a:.55,v:0});smash(false);crack(0);bus.say('Whack it when it swings past the middle.');bus.label('Whack!')})
  useFrame((_,delta)=>{const dt=Math.min(delta,.04),m=s.current;m.cool=Math.max(0,m.cool-dt);m.v+=(-7.5*Math.sin(m.a)-(m.hits?.35:0)*m.v)*dt;m.a+=m.v*dt;if(on&&!broken&&Math.abs(m.v)<.35&&Math.abs(m.a)<.28)m.v+=1.7*Math.sign(m.v||1)*dt*4;if(swing.current)swing.current.rotation.z=m.a
    if(bat.current){if(m.bat)m.bat+=dt;if(m.bat>.55)m.bat=0;const q=m.bat/.55;bat.current.visible=on&&!broken;bat.current.rotation.z=-1.1+Math.sin(Math.min(1,q*1.6)*Math.PI)*1.6}})
  const tones=['#ff6f91','#ffc94f','#5fd0c3','#a884e6','#ff9a56']
  return <group><Prop parts={[['can',[-1.35,1.65,-.2],[.07,3.3,.07],'#c98d5d',[0,0,-.06]],['can',[1.35,1.65,-.2],[.07,3.3,.07],'#c98d5d',[0,0,.06]],['can',[0,3.26,-.2],[.07,2.8,.07],'#c98d5d',[0,0,Math.PI/2]],...Array.from({length:9},(_,i)=>['cone',[-1.15+i*.29,3.05,-.18],[.1,.24,.03],tones[i%5],[Math.PI,0,0],4] as Part)]}/>
    <group ref={swing} position={[0,3.2,-.2]}><Prop parts={[['can',[0,-.55,0],[.012,1.1,.012],'#fff']]}/>
      {!broken&&<group position-y={-1.5} rotation-z={cracks*.09}><Prop parts={[['star',[0,0,-.12],[.78,.78,.8],'#ee4f86'],...[0,1,2,3,4].map(q=>['ball',[Math.sin(q*1.257)*.86,Math.cos(q*1.257)*.86,.02],[.075,.075,.075],['#ffd34f','#5fd0c3','#a884e6','#ffd34f','#5fd0c3'][q]] as Part),['ball',[-.13,.05,.38],[.035,.05,.02],'#42202f'],['ball',[.13,.05,.38],[.035,.05,.02],'#42202f'],['ball',[0,-.05,.4],[.05,.03,.02],'#8c2350']]}/>
        {cracks>0&&<Prop parts={Array.from({length:cracks*3},(_,i)=>['box',[-.15+i*.09,.2-i%2*.12,.41-i*.012],[.035,.17,.02],'#5b1f39',[0,0,i%2?.7:-.7]] as Part)}/>}</group>}</group>
    <group ref={bat} position={[.95,.95,.75]} visible={false}><Prop parts={[['can',[0,.55,0],[.045,1.1,.045],'#ffd06b',[0,0,0],.075],['ring',[0,.25,0],[.055,.02,1],'#ff5a83',[Math.PI/2,0,0]]]}/></group><Bits api={candy} kind="candy" count={90}/></group>
}

const toys=[-.68,-.34,0,.34,.68]
export function Claw({on,bus,data,done}:Booth){
  const claw=useRef<Group>(null),arms=useRef<(Group|null)[]>([]),dolls=useRef<(Group|null)[]>([]),s=useRef({x:-.5,phase:'steer' as 'steer'|'down'|'grab'|'up'|'carry'|'drop',t:0,got:-1,near:-1,miss:0}),[won,win]=useState<number|null>(done?2:null)
  useGame(on,bus,()=>{const m=s.current;if(m.phase!=='steer')return;m.phase='down';m.t=0;m.near=toys.findIndex(x=>Math.abs(x-m.x)<(m.miss>1?.18:.12));if(m.near<0)m.miss++;else m.x=toys[m.near];bus.cue('motor');bus.say('Down it goes…')},
    ()=>{Object.assign(s.current,{x:-.5,phase:'steer',got:-1,miss:0});win(null);bus.say('Move the claw over a toy, then drop it.');bus.label('Drop the claw')})
  useFrame(({clock},delta)=>{
    const dt=Math.min(delta,.05),m=s.current;m.t+=dt
    let y=2.12
    if(m.phase==='steer'){const p=bus.point.current;let d=bus.steer.current;if(!d&&p.used)d=Math.max(-1,Math.min(1,(p.x*1.9-m.x)*4))*1.2;m.x=Math.max(-.82,Math.min(.82,m.x+(on?d*dt*.75:0)))}
    if(m.phase==='down'){y=2.12-ease(m.t/1.1)*.72;if(m.t>1.1){m.phase='grab';m.t=0;bus.cue('lock')}}
    if(m.phase==='grab'){y=1.4;if(m.t>.45){m.phase='up';m.t=0;m.got=m.near;bus.cue(m.got<0?'tick':'ping');bus.say(m.got<0?'Just air! Line it up with a toy.':'Got one! Don’t breathe…')}}
    if(m.phase==='up'){y=1.4+ease(m.t/1.1)*.72;if(m.t>1.15){m.phase=m.got<0?'steer':'carry';m.t=0}}
    if(m.phase==='carry'){m.x+=(-.86-m.x)*Math.min(1,dt*3.2);if(m.t>1.35){m.phase='drop';m.t=0;bus.cue('pop')}}
    if(m.phase==='drop'&&m.t>.75&&m.got>=0){win(m.got);m.got=-1;m.phase='steer';pair(bus,'cheer','laugh');bus.cue('sparkle');bus.win('Inside the plushie: the cake topper and a little note. “'+data.plush+'”')}
    if(claw.current)claw.current.position.set(m.x+(m.phase==='steer'?0:Math.sin(clock.elapsedTime*5)*.012),y,-.05)
    const shut=['grab','up','carry'].includes(m.phase)
    arms.current.forEach((a,i)=>{if(a)a.rotation.set(0,i*2.094,0);const inner=a?.children[0];if(inner)inner.rotation.x+=((shut?.12:.62)-inner.rotation.x)*Math.min(1,dt*9)})
    dolls.current.forEach((o,i)=>{if(!o)return;const held=m.got===i;o.visible=won!==i;if(held&&m.phase!=='drop')o.position.set(m.x,y-.62,-.05);else if(held)o.position.y=Math.max(.35,o.position.y-dt*3.4);else o.position.set(toys[i],.93,-.05+i%2*.05)})
  })
  return <group><Prop parts={[['box',[0,.44,0],[2.2,.88,1.3],'#d9327f'],['box',[0,.47,.63],[1.9,.58,.08],'#b92670'],['box',[-.72,.42,.69],[.46,.34,.05],'#5a1244'],['box',[0,2.73,0],[2.26,.42,1.36],'#4b35a8'],...[-1,1].flatMap(x=>[-1,1].map(z=>['box',[x*1.05,1.7,z*.6],[.09,1.75,.09],'#fff3e4'] as Part)),['box',[0,1.7,-.62],[2.1,1.7,.04],'#ffd9e5'],['can',[.35,.92,.72],[.03,.22,.03],'#fff',[.25,0,0]],['ball',[.35,1.05,.76],[.075,.075,.075],'#ff4f75'],['can',[.68,.9,.7],[.08,.05,.08],'#ffcb3d']]}/><Prop glow={.5} cast={false} parts={bulbs(2,2.95,.62)}/>
    <Sign text="CLAW" at={[0,2.73,.71]} size={[1.9,.38]} color="#4b35a8" ink="#fff" font="700 88px Fredoka"/>
    <group ref={claw} position={[0,2.12,0]}><Prop parts={[['can',[0,.2,0],[.015,.55,.015],'#8e8ba3'],['can',[0,-.05,0],[.1,.12,.1],'#ffcb3d'],['ball',[0,-.12,0],[.09,.06,.09],'#f0a92e']]}/>{[0,1,2].map(i=><group key={i} ref={o=>{arms.current[i]=o}}><group position={[0,-.12,.05]}><Prop parts={[['box',[0,-.1,.05],[.045,.22,.035],'#f7c04a',[-.35,0,0]],['box',[0,-.26,.04],[.045,.17,.035],'#f7c04a',[.5,0,0]]]}/></group></group>)}</group>
    {toys.map((x,i)=><group key={i} ref={o=>{dolls.current[i]=o}} position={[x,.93,0]}><Prop parts={plush(['#ff9ab5','#a9a4bb','#c98d5d','#fff1ec','#8fd9cf'][i],(['long','point','round','long','round'] as const)[i],'#fff3e2',[0,0,0],.56)}/></group>)}
    <mesh position={[0,1.7,.62]}><planeGeometry args={[2.05,1.72]}/><meshStandardMaterial color="#d9f4ff" transparent opacity={.13} roughness={.05} metalness={.2} depthWrite={false}/></mesh></group>
}

type Pop={x:number,y:number,row:number,alive:boolean}
export function Darts({on,bus}:Booth){
  const {camera}=useThree(),mark=useRef<Group>(null),dart=useRef<Group>(null),mesh=useRef<(Group|null)[]>([]),bits=useRef<Burst|null>(null),fly=useRef<{t:number,x:number,y:number,hit:number}|null>(null)
  const list=useRef<Pop[]>(Array.from({length:12},(_,i)=>({x:(i%4-1.5)*.56,y:2.18-Math.floor(i/4)*.5,row:Math.floor(i/4),alive:true}))),aimed=useRef<[number,number]>([0,1.7]),got=useRef(0),darts=useRef(3)
  useGame(on,bus,()=>{if(fly.current)return;const [x,y]=aimed.current;fly.current={t:0,x,y,hit:-2};act(bus.them.current,'throw','neutral');bus.cue('whoosh')},()=>{got.current=0;darts.current=3;list.current.forEach(b=>{b.alive=true});bus.say('Pop two of three to win a ticket. Drag to aim.');bus.label('Throw a dart')})
  useFrame(({clock},dt)=>{
    const t=clock.elapsedTime,f=fly.current
    list.current.forEach((b,i)=>{const o=mesh.current[i];b.x=(i%4-1.5)*.56+Math.sin(t*(.8+b.row*.25)+b.row*2)*.3*(b.row%2?-1:1);if(o){o.position.set(b.x,b.y+Math.sin(t*2+i)*.02,-.42);const s=b.alive?1:0;o.scale.setScalar(o.scale.x+(s-o.scale.x)*Math.min(1,dt*(s?5:40)))}})
    if(!mark.current||!dart.current)return
    mark.current.visible=on&&!f;dart.current.visible=on
    if(on&&!f){const [x,y]=aim(bus,camera,6,-.35,t,[.95,1.68]);aimed.current=[Math.max(-1.15,Math.min(1.15,x)),Math.max(1,Math.min(2.45,y))];mark.current.position.set(aimed.current[0],aimed.current[1],-.18);dart.current.position.set(aimed.current[0]*.35+.25,.95+aimed.current[1]*.14,2.2);dart.current.lookAt(...spot(6,aimed.current[0],aimed.current[1],-.4))}
    if(f){f.t+=dt/.34;const q=Math.min(1,f.t),x0=f.x*.35+.25,y0=.95+f.y*.14;dart.current.position.set(x0+(f.x-x0)*q,y0+(f.y-y0)*q+Math.sin(q*Math.PI)*.12,2.2-q*2.55)
      if(q>=1&&f.hit===-2){f.hit=list.current.findIndex(b=>b.alive&&Math.hypot(b.x-f.x,b.y-f.y)<.25);darts.current--
        if(f.hit>=0){list.current[f.hit].alive=false;got.current++;bus.cue('burst');bits.current?.fire([f.x,f.y,-.2],1.3,1.6);pair(bus,'cheer','laugh')}else{bus.cue('stamp');act(bus.them.current,'laugh','shy')}
        if(got.current>=2)bus.win('Pop! Two balloons! You won a prize ticket.')
        else if(!darts.current){bus.say(`${got.current} popped. Three fresh darts for you!`);darts.current=3;got.current=0}
        else bus.say(f.hit>=0?`Pop! One more. ${darts.current} ${darts.current>1?'darts':'dart'} left`:`Missed! ${darts.current} ${darts.current>1?'darts':'dart'} left`)}
      if(f.t>3){fly.current=null;if(got.current<2)act(bus.them.current,'aim','happy')}}
  })
  const tones=['#ff6f91','#ffc94f','#5fd0c3','#a884e6','#ff9a56','#7db7f2']
  return <group><Prop parts={[...stall('#25b0a6','#2f86b8',2.9,'#4a3aa0'),...Array.from({length:14},(_,i)=>['star',[Math.sin(i*2.4)*1.2,1.05+i%5*.33,-.56],[.045,.045,.03],'#8f80c4'] as Part)]}/><Prop glow={.5} cast={false} parts={bulbs(2.7,2.47,1.06)}/><Sign text="BALLOON DARTS" at={[0,3.32,.8]} size={[2.9,.52]} color="#fff3e2" ink="#4b35a8" font="700 58px Fredoka"/>
    {list.current.map((_,i)=><group key={i} ref={o=>{mesh.current[i]=o}} position={[0,1.6,-.42]}><Prop rough={.25} parts={[['ball',[0,0,0],[.19,.22,.17],tones[i%6]],['cone',[0,-.23,0],[.045,.06,.045],tones[i%6]],['ball',[-.07,.09,.13],[.035,.055,.02],'#ffffff']]}/></group>)}
    <group ref={dart} visible={false}><Prop parts={[['cone',[0,0,.2],[.025,.16,.025],'#e8e8f0',[Math.PI/2,0,0]],['can',[0,0,0],[.03,.26,.03],'#ffcb3d',[Math.PI/2,0,0]],['box',[0,0,-.2],[.16,.012,.15],'#ff5a83'],['box',[0,0,-.2],[.012,.16,.15],'#ff5a83']]}/></group><group><Reticle ring={mark}/></group><Bits api={bits} count={26}/></group>
}

export function Ducks({on,bus}:Booth){
  const {camera}=useThree(),mark=useRef<Group>(null),cork=useRef<Group>(null),refs=useRef<(Group|null)[]>([]),list=useRef(Array.from({length:8},(_,i)=>({x:0,y:0,down:0,lane:i%2}))),aimed=useRef<[number,number]>([0,1.5]),fly=useRef<{t:number,x:number,y:number,done:boolean}|null>(null),got=useRef(0)
  useGame(on,bus,()=>{if(fly.current)return;fly.current={t:0,x:aimed.current[0],y:aimed.current[1],done:false};act(bus.you.current,'aim','neutral');bus.cue('pop')},()=>{got.current=0;list.current.forEach(d=>{d.down=0});bus.say('Two ducks win a ticket. Lead them a little.');bus.label('Take a shot')})
  useFrame(({clock},dt)=>{
    const t=clock.elapsedTime,f=fly.current
    list.current.forEach((d,i)=>{const w=3.3,dir=d.lane?1:-1;d.x=((Math.floor(i/2)*w/4+t*(.38+d.lane*.14)*dir)%w+w)%w-w/2;d.y=1.32+d.lane*.58+Math.sin(t*3+i)*.035;if(d.down){d.down+=dt;if(d.down>4)d.down=0}const o=refs.current[i];if(o){o.position.set(d.x,d.y,d.lane?-.36:-.1);o.rotation.set(d.down?-Math.min(1.5,d.down*9):0,dir>0?0:Math.PI,Math.sin(t*3+i)*.08);o.visible=Math.abs(d.x)<1.3}})
    if(!mark.current||!cork.current)return
    mark.current.visible=on&&!f;cork.current.visible=!!f
    if(on&&!f){const [x,y]=aim(bus,camera,7,-.1,t,[.9,1.42]);aimed.current=[Math.max(-1.15,Math.min(1.15,x)),Math.max(1,Math.min(2.3,y))];mark.current.position.set(aimed.current[0],aimed.current[1],.16)}
    if(f){f.t+=dt/.2;const q=Math.min(1,f.t);cork.current.position.set(f.x*(.4+q*.6),1.1+(f.y-1.1)*q,2.1-q*2.2-Math.max(0,f.t-1)*0);if(f.t>1)cork.current.position.y-=(f.t-1)**2*.09
      if(q>=1&&!f.done){f.done=true;const hit=list.current.find(d=>!d.down&&Math.abs(d.x)<1.2&&Math.hypot(d.x-f.x,d.y+.02-f.y)<.24);if(hit){hit.down=.01;got.current++;bus.cue('ping');pair(bus,'cheer','laugh')}else bus.cue('tick');if(got.current>=2)bus.win('Ping, ping! Another ticket for the prize booth.');else bus.say(hit?'Ping! Got a duck. One more!':'Missed! Have another go.')}
      if(f.t>3.4)fly.current=null}
  })
  return <group><Prop parts={[...stall('#2f86d8','#2a6fb8',2.9,'#8b86a8'),...[0,1].flatMap(l=>Array.from({length:10},(_,i)=>['ball',[-1.3+i*.29,1.17+l*.58,l?-.22:.05],[.17,.11,.03],l?'#5cb7e6':'#7fd0ee'] as Part)),['box',[0,1.01,.05],[2.85,.24,.05],'#7fd0ee'],['box',[0,1.6,-.22],[2.85,.22,.05],'#5cb7e6'],...[-.9,.2,1].map(x=>['ball',[x,2.38,-.55],[.26,.12,.03],'#fff'] as Part)]}/><Prop glow={.5} cast={false} parts={bulbs(2.7,2.47,1.06)}/><Sign text="TARGET FUN" at={[0,3.32,.8]} size={[2.7,.54]} color="#1f9d8c" ink="#fff" font="700 64px Fredoka"/>
    {list.current.map((_,i)=><group key={i} ref={o=>{refs.current[i]=o}}><Prop rough={.35} parts={[['ball',[0,0,0],[.19,.13,.1],'#ffd640'],['ball',[-.17,.06,0],[.07,.05,.05],'#ffd640',[0,0,.6]],['ball',[.12,.15,0],[.105,.1,.09],'#ffd640'],['cone',[.25,.135,0],[.045,.1,.045],'#ff8a3c',[0,0,-Math.PI/2]],['ball',[.155,.18,.075],[.016,.02,.01],'#42202f'],['ball',[-.03,.02,.09],[.09,.06,.03],'#f5bd25']]}/></group>)}
    <group ref={cork} visible={false}><Prop parts={[['can',[0,0,0],[.05,.1,.05],'#d69a63',[Math.PI/2,0,0]]]}/></group><Reticle ring={mark}/></group>
}

const wedges=[['A song','♪'],['A hug','☺'],['A golden ticket','★'],['A kiss','♥'],['A dance','♫'],['A second wish','✦']] as const
export function FortuneWheel({on,bus}:Booth){
  const wheel=useRef<Group>(null),pin=useRef<Mesh>(null),s=useRef({a:.3,v:0,live:false,flick:0})
  const map=usePaint(512,512,c=>{const tones=['#ffc83d','#f2749c','#5fc6e8','#ff9a5c','#b48af0','#86d67c'];c.translate(256,256);wedges.forEach(([,g],i)=>{const a=i*Math.PI/3;c.fillStyle=tones[i];c.beginPath();c.moveTo(0,0);c.arc(0,0,250,a-Math.PI/6-Math.PI/2,a+Math.PI/6-Math.PI/2);c.fill();c.strokeStyle='#fff';c.lineWidth=7;c.stroke();c.save();c.rotate(a);c.fillStyle='#7c2a4c';c.textAlign='center';c.font='600 82px Fredoka, sans-serif';c.fillText(g,0,-140);c.restore()})},[])
  useGame(on,bus,()=>{const m=s.current;if(m.live)return;m.v=9+Math.random()*5;m.live=true;bus.cue('whoosh');bus.say('Round and round…');pair(bus,'wish','shock')},()=>{s.current.live=false;bus.say('Six little prizes. Give it a spin!');bus.label('Spin the wheel')})
  useFrame((_,delta)=>{const dt=Math.min(delta,.05),m=s.current;if(m.v>0){const was=Math.floor(m.a/(Math.PI/12));m.a+=m.v*dt;m.v-=(1.15+m.v*.32)*dt;if(Math.floor(m.a/(Math.PI/12))!==was){m.flick=.45;if(m.live)bus.cue('tick')}}
    m.flick*=1-dt*12;if(wheel.current)wheel.current.rotation.z=m.a;if(pin.current)pin.current.rotation.z=m.flick
    if(m.live&&m.v<=0){m.v=0;m.live=false;const i=((Math.round(m.a/(Math.PI/3))%6)+6)%6;const [prize]=wedges[i]
      if(i===3||i===1){pair(bus,i===1?'hug':'hearts',i===3?'love':'closed');bus.hearts.current?.fire(spot(8,0,1.7,1.9),.8,1.6)}else if(i===4)pair(bus,'thumka','laugh','shimmy');else pair(bus,'cheer','laugh')
      bus.confetti.current?.fire(spot(8,0,2.6,.6));bus.win(prize+'! '+['Requests are open.','To be claimed right now.','Good for absolutely anything.','Mwah.','May I have this one?','Use it wisely.'][i])}})
  return <group><Prop parts={[['box',[0,.45,-.1],[1.7,.9,.8],'#c3a5f0'],['box',[0,.93,-.1],[1.85,.1,.95],'#e0a766'],['box',[-.5,1.4,-.35],[.12,2,.12],'#fff3e2',[0,0,-.2]],['box',[.5,1.4,-.35],[.12,2,.12],'#fff3e2',[0,0,.2]]]}/>
    <group position={[0,2.35,0]}><group ref={wheel}><mesh castShadow rotation-x={Math.PI/2} position-z={-.05}><cylinderGeometry args={[1.32,1.32,.12,48]}/><meshStandardMaterial color="#ff7d9d"/></mesh><mesh position-z={.02}><circleGeometry args={[1.22,48]}/><meshStandardMaterial map={map} emissive="#fff" emissiveMap={map} emissiveIntensity={.25}/></mesh><Prop glow={.4} parts={[...Array.from({length:12},(_,i)=>['ball',[Math.sin(i*Math.PI/6)*1.27,Math.cos(i*Math.PI/6)*1.27,.05],[.05,.05,.05],'#fff2b0'] as Part),['heart',[0,-.02,0],[.17,.17,.3],'#ff4f83']]}/></group>
      <mesh ref={pin} position={[0,1.45,.12]} castShadow><coneGeometry args={[.1,.32,4]}/><meshStandardMaterial color="#ffcb3d"/></mesh></group></group>
}

const gifts=[['One lifetime chai pass','A tiny golden cup'],['One hug, no expiry date','A pocket-sized bear'],['The last bite, always','A slice of cake']] as const
export function Prizes({on,bus}:Booth){
  const boxes=useRef<(Group|null)[]>([]),lids=useRef<(Group|null)[]>([]),prize=useRef<(Group|null)[]>([]),s=useRef({t:0,pick:-1,at:0,order:[0,1,2]})
  const choose=(i:number)=>{const m=s.current;if(!on||m.pick>=0||m.t<2.6)return;m.pick=i;m.at=0;bus.cue('paper');act(bus.them.current,'cheer','shock');bus.later(()=>{bus.cue('sparkle');bus.win(gifts[i][0]+'. '+gifts[i][1]+', too.')},950)}
  useGame(on,bus,()=>{const m=s.current;if(m.t<2.6){bus.say('Still shuffling…');return}choose(m.order[1])},()=>{Object.assign(s.current,{t:0,pick:-1,at:0,order:[0,1,2]});bus.say('Watch them shuffle, then tap a box.');bus.label('I pick the middle one');bus.cue('whoosh')})
  useFrame(({clock},delta)=>{const dt=Math.min(delta,.05),m=s.current;const was=Math.floor(m.t/.5);if(on)m.t+=dt;const now=Math.floor(m.t/.5);if(on&&now!==was&&now<=5&&now>0){const a=now%3,b=(now+1)%3;[m.order[a],m.order[b]]=[m.order[b],m.order[a]];bus.cue('tick')}
    if(m.pick>=0)m.at+=dt
    boxes.current.forEach((o,i)=>{if(!o)return;const x=(m.order.indexOf(i)-1)*.85,d=x-o.position.x;o.position.x+=d*Math.min(1,dt*11);o.position.z=.55+Math.abs(d)*.4*(i%2?1:-.4);o.position.y=.93+(m.t>2.6&&m.pick<0&&on?Math.abs(Math.sin(clock.elapsedTime*4+i))*.05:0);const l=lids.current[i],p=prize.current[i],q=m.pick===i?ease(m.at/.6):0;if(l){l.position.y=.5+q*.45;l.rotation.z=q*.9;l.position.x=q*.35}if(p){p.visible=q>.05;p.position.y=.2+ease((m.at-.3)/.6)*.6;p.rotation.y=clock.elapsedTime*1.5}})})
  const tones=['#ff8fae','#8fd9cf','#c3a5f0']
  return <group><Prop parts={[...stall('#f2a92e','#b98a3a',2.7,'#b3a3c4'),...bulbs(2.5,2.47,1.06),['box',[0,1.7,-.42],[2.3,.07,.4],'#e0a766'],...[0,1,2].flatMap(i=>plush(['#ff9ab5','#ffc06e','#a9a4bb'][i],(['long','round','point'] as const)[i],'#fff3e2',[-.8+i*.8,1.74,-.4],.7))]}/><Sign text="PRIZES" at={[0,3.32,.8]} size={[2.3,.56]} color="#fff3e2" ink="#e2542f" font="700 74px Fredoka"/>
    {[0,1,2].map(i=><group key={i} ref={o=>{boxes.current[i]=o}} position={[(i-1)*.85,.93,.55]} onClick={e=>{if(on){e.stopPropagation();choose(i)}}}><Prop parts={[['box',[0,.24,0],[.56,.48,.46],tones[i]],['box',[0,.24,.01],[.1,.49,.47],'#fff6e2']]}/><group ref={o=>{lids.current[i]=o}} position-y={.5}><Prop parts={[['box',[0,.03,0],[.64,.12,.54],tones[i]],['box',[0,.04,0],[.11,.13,.55],'#fff6e2'],['ball',[-.1,.15,0],[.11,.07,.05],'#ffcb3d',[0,0,.4]],['ball',[.1,.15,0],[.11,.07,.05],'#ffcb3d',[0,0,-.4]]]}/></group>
      <group ref={o=>{prize.current[i]=o}} visible={false}>{i===0?<Prop glow={.1} parts={[['can',[0,.12,0],[.12,.22,.12],'#ffcb3d',[0,0,0],.16],['ring',[.17,.13,0],[.07,.02,1],'#ffcb3d']]}/>:i===1?<Prop parts={plush('#c98d5d','round','#fff3e2',[0,0,0],.5)}/>:<Prop parts={[['box',[0,.1,0],[.32,.2,.2],'#ff9db8'],['box',[0,.1,0],[.33,.04,.21],'#fff4e2'],['ball',[0,.24,0],[.05,.06,.05],'#ee3350']]}/>}</group></group>)}</group>
}
