import {useRef, useState, type CSSProperties} from 'react'

export type Mood = 'smile'|'wink'|'love'|'cry'|'wow'|'sleepy'
const coats = {
  ginger:['#fff4e0','#eb9d5a','#cf7a3c'],
  cream:['#fffaf0','#f1dcbd','#d9b98f'],
  grey:['#eceaf0','#8d8a9e','#666379']
}
export type Coat = keyof typeof coats
const outline = 'M28 60C17 47 17 21 23 9C27 5 39 14 44 21C54 17 67 17 77 21C82 14 94 5 98 9C104 21 104 47 93 60C96 68 101 80 100 95C113 90 118 76 111 68C108 62 117 58 121 66C129 82 118 103 98 107C92 114 30 114 25 107C16 96 23 73 28 60Z'
export function Cat({cry=false,wink=false,mood=cry?'cry':wink?'wink':'smile',coat='ginger',heart=true}:{cry?:boolean,wink?:boolean,mood?:Mood,coat?:Coat,heart?:boolean}){
  const [fur,patch,stripe] = coats[coat]
  const closed = mood==='sleepy'
  return <svg viewBox="8 0 122 118" width="100%" aria-hidden="true" className={'cat m-'+mood}>
    <path d={outline} fill="#fff" stroke="#fff" strokeWidth="10" strokeLinejoin="round"/>
    <path className="tail" d="M97 96C113 92 119 78 113 68" fill="none" stroke={patch} strokeWidth="12" strokeLinecap="round"/>
    <path d="M30 60C21 76 19 98 27 106C40 112 82 112 95 106C102 98 100 76 91 60Z" fill={fur} stroke="#5a3340" strokeWidth="2.6"/>
    <path d="M41 78Q61 94 81 78Q79 105 61 108Q43 105 41 78" fill="#fff" opacity=".75"/>
    <path d="M28 57C18 44 18 22 23 9C28 7 39 15 45 22C55 18 67 18 77 22C83 15 94 7 98 9C103 22 103 44 93 57C82 72 39 72 28 57Z" fill={fur} stroke="#5a3340" strokeWidth="2.6" strokeLinejoin="round"/>
    <path fill={patch} d="M24.5 44C21 31 21 20 24 11C30 10 38 17 44 23C50 21 53 21 56 21C55 36 44 47 24.5 44M97 40C99 29 99 19 97 11C91 10 84 17 78 23L70 21C72 32 82 41 97 40"/>
    <path fill="#f7a9a2" d="M27.5 27L27 15 38 24M94 27L95 15 84 24"/>
    <path d="M57 24v8M61 22.500v11M65 24v8" stroke={stripe} strokeWidth="3" strokeLinecap="round"/>
    <g className="eyes">{[44,78].map(x=> mood==='love'
      ? <path key={x} fill="#e8395f" d={`M${x} 55Q${x-13} 45 ${x-6} 40Q${x-2} 38 ${x} 43Q${x+2} 38 ${x+6} 40Q${x+13} 45 ${x} 55`}/>
      : closed || mood==='wink'&&x===78
      ? <path key={x} d={`M${x-7} 48Q${x} ${closed?54:40} ${x+7} 48`} fill="none" stroke="#3a2036" strokeWidth="3.6" strokeLinecap="round"/>
      : <g key={x}><ellipse cx={x} cy="47" rx={mood==='cry'||mood==='wow'?8:6.3} ry={mood==='cry'||mood==='wow'?9.5:8} fill="#3a2036"/><circle cx={x-2.2} cy="43.5" r="2.9" fill="#fff"/><circle cx={x+2.4} cy="50.5" r="1.4" fill="#fff" opacity=".85"/></g>)}</g>
    {mood==='cry'&&<><path d="M35 38L49 34M73 34L87 38" stroke="#5a3340" strokeWidth="2.6" strokeLinecap="round"/>{[42,80].map(x=><path key={x} className="tear" d={`M${x} 56q-5 9 0 12q5-3 0-12`} fill="#7ccdf4"/>)}</>}
    {[33,89].map(x=><ellipse key={x} cx={x} cy="56.5" rx="6" ry="3.6" fill="#fa9d9d" opacity=".8"/>)}
    <path d="M58.5 52.500h5L61 55.500Z" fill="#d96a72"/>
    <path d={mood==='cry'?'M55 63Q61 57 67 63':mood==='wow'?'M61 57a3 4 0 1 0 .1 0':'M53 57Q57 62.5 61 57Q65 62.5 69 57'} stroke="#5a3340" strokeWidth="2.4" fill={mood==='wow'?'#a83c50':'none'} strokeLinecap="round"/>
    <path d="M12 50L25 52M12 58L25 57M110 50L97 52M110 58L97 57" stroke="#5a334077" strokeWidth="1.5"/>
    {heart?<g className="held"><path fill="#e2475f" stroke="#a92742" strokeWidth="1.5" d="M61 105Q37 90 46 80Q55 75 61 84Q67 75 76 80Q85 90 61 105"/><path d="M49 84Q51 80 55 81" stroke="#ffc1c0" strokeWidth="3" fill="none" strokeLinecap="round"/>
      <ellipse cx="45" cy="92" rx="8" ry="6" fill={fur} stroke="#5a3340" strokeWidth="2.2"/><ellipse cx="77" cy="92" rx="8" ry="6" fill={fur} stroke="#5a3340" strokeWidth="2.2"/></g>
      :<g fill={fur} stroke="#5a3340" strokeWidth="2.2"><ellipse cx="49" cy="106" rx="9" ry="6"/><ellipse cx="73" cy="106" rx="9" ry="6"/></g>}
  </svg>
}
const petLines=['Phir se, please!','Hehe, that tickles','Thoda aur…','Purrrr ♡','Okay, best friend']
export function Mascot({hint,mood='smile',pet}:{hint:string,mood?:Mood,pet:()=>void}){
  const [jump,set]=useState(0)
  const count=useRef(0)
  return <button className="mascot" aria-label="Pet the cat" onClick={()=>{set(++count.current);pet()}}>
    <span key={jump?petLines[jump%5]:hint}>{jump?petLines[jump%5]:hint}</span>
    <div key={jump} className={jump?'hop':''} onAnimationEnd={e=>{if(e.target===e.currentTarget)setTimeout(()=>set(v=>v===count.current?0:v),900)}}>
      <Cat mood={jump?(['love','wink','love'] as const)[jump%3]:mood}/>
      {jump>0&&<i>♥ ♡ ♥</i>}</div>
  </button>
}
function Teddy({colour='#b9794c',bow='#d4506b'}:{colour?:string,bow?:string}){
  return <svg viewBox="0 0 200 210" width="100%">
    <g fill={colour}><circle cx="48" cy="42" r="27"/><circle cx="152" cy="42" r="27"/><ellipse cx="100" cy="165" rx="70" ry="55"/><ellipse cx="29" cy="148" rx="23" ry="38" transform="rotate(28 29 148)"/><ellipse cx="171" cy="148" rx="23" ry="38" transform="rotate(-28 171 148)"/><ellipse cx="100" cy="78" rx="70" ry="61"/></g>
    <g fill="#ecc198"><circle cx="48" cy="42" r="14"/><circle cx="152" cy="42" r="14"/><ellipse cx="100" cy="97" rx="31" ry="24"/><ellipse cx="100" cy="172" rx="41" ry="33"/></g>
    <g fill="#3d2324"><circle cx="70" cy="73" r="7.5"/><circle cx="130" cy="73" r="7.5"/><ellipse cx="100" cy="88" rx="10" ry="7"/></g>
    <g fill="#fff"><circle cx="67.5" cy="70" r="2.5"/><circle cx="127.5" cy="70" r="2.5"/><ellipse cx="97" cy="85.5" rx="3" ry="1.7"/></g>
    <path d="M100 95v8M88 104Q100 114 112 104" stroke="#3d2324" strokeWidth="3.5" fill="none" strokeLinecap="round"/>
    <g fill="#ef8f88" opacity=".6"><ellipse cx="52" cy="91" rx="11" ry="7"/><ellipse cx="148" cy="91" rx="11" ry="7"/></g>
    <path d="M100 136L64 122Q57 137 66 152ZL136 122Q143 137 134 152Z" fill={bow}/><circle cx="100" cy="137" r="9.5" fill={bow} stroke="#0002" strokeWidth="2"/>
    <path d="M42 60Q38 82 49 102M158 58Q163 82 152 102M60 190Q100 211 140 190" stroke="#fff" opacity=".17" strokeWidth="5" fill="none" strokeLinecap="round" strokeDasharray="3 9"/>
  </svg>
}
const sag=(x:number)=>12+62*Math.abs(Math.sin(x*.0942))
export function Scene({blanket}:{blanket:boolean}){
  return <div aria-hidden="true" className={'scenery '+(blanket?'plush':'')}>
    {blanket ? <>
      <svg className="fairy" viewBox="0 0 100 100" preserveAspectRatio="none"><path d={'M'+Array.from({length:51},(_,i)=>i*2+' '+sag(i*2)).join('L')} fill="none" stroke="#5b2a31" strokeWidth="2.5" vectorEffect="non-scaling-stroke"/></svg>
      {Array.from({length:14},(_,i)=><b className="bulb" key={i} style={{left:i*7.5+1+'%',top:sag(i*7.5+1.5)*.13+'%',animationDelay:-i*.37+'s'}}/>)}
      <div className="bear"><Teddy/></div><div className="bear"><Teddy colour="#e7c9a4" bow="#7c6bb0"/></div><div className="bear"><Teddy colour="#8d5a42" bow="#e2a13f"/></div>
    </> : <>
    <div className="moon"><svg viewBox="0 0 100 100"><defs><radialGradient id="moonlight" cx=".25" cy=".5" r=".8"><stop stopColor="#fff9dd"/><stop offset=".7" stopColor="#ffe3a4"/><stop offset="1" stopColor="#e9b877"/></radialGradient><mask id="crescent"><circle cx="50" cy="50" r="47" fill="#fff"/><circle cx="29" cy="38" r="41" fill="#000"/></mask></defs>
      <g mask="url(#crescent)"><circle cx="50" cy="50" r="47" fill="url(#moonlight)"/><g fill="#d9a767" opacity=".34"><circle cx="78" cy="50" r="6"/><circle cx="70" cy="75" r="8"/><circle cx="48" cy="86" r="4"/><circle cx="84" cy="33" r="3.5"/><circle cx="83" cy="65" r="2.5"/></g></g></svg></div>
    <div className="comet"/><div className="comet second"/>
    <svg className="hills" viewBox="0 0 1400 410" preserveAspectRatio="none">
      <defs><radialGradient id="mist" cx=".48" cy=".22" r=".72"><stop stopColor="#ffe6d2"/><stop offset=".47" stopColor="#d79fb5"/><stop offset="1" stopColor="#85729f" stopOpacity="0"/></radialGradient></defs>
      <g className="mist">{Array.from({length:38},(_,i)=><ellipse key={i} cx={i*39-30} cy={190+58*Math.sin(i*.13)+32*Math.sin(i*1.3)} rx={126+i%4*22} ry={50+i%5*7} fill="url(#mist)"/>)}</g>
      <path fill="#675982" d="M0 202Q150 90 350 254T760 280T1050 250T1400 155V410H0"/>
      <path fill="#43395e" d="M0 215Q290 350 515 284T910 321T1400 188V410H0"/>
      {Array.from({length:48},(_,i)=><g key={i} transform={`translate(${i*30} ${238+100*Math.sin(i*.067)+16*Math.cos(i*2)}) scale(${.58+i%5*.15})`}>
        {i%3===1?<><path d="M-24 92V0L0 -28 24 0V92" fill="#312946"/><path d="M-29 3L0 -31 29 3" fill="none" stroke="#4e4166" strokeWidth="6"/><path stroke="#ffcf91" strokeWidth="7" d="M-10 5v12M5 5v12M5 29v9"/></>:<path fill="#302b48" d="M0 -52L-18 -6H-10L-24 20H-12L-29 55H29L12 20H24L10 -6H18Z"/>}
      </g>)}
      <path fill="#232039" d="M0 254Q760 455 1400 235V410H0"/>
    </svg></>}
    {Array.from({length:44},(_,i)=><i key={i} style={{left:(i*37.17)%100+'%',top:(i*i*3.43)%70+'%',fontSize:i%6?9+i%4*2:17,animationDelay:-i*.37+'s'} as CSSProperties}>{i%6?'•':'✦'}</i>)}
    {!blanket&&Array.from({length:9},(_,i)=><u key={i} style={{left:7+i*11+'%',bottom:4+i*i*7%26+'%',animationDelay:-i*1.7+'s',animationDuration:7+i%4*2+'s'}}/>)}
  </div>
}
export function Photo({src,label,index=0}:{src?:string,label:string,index?:number}){
  return <figure className={'snap snap'+index}>{src?<img src={src} alt={label}/>:<div className="sketch"><Cat mood={(['smile','wink','love','sleepy'] as const)[index%4]} coat={(['ginger','cream','grey'] as const)[index%3]}/></div>}<figcaption>{label}</figcaption></figure>
}
export function Padlock({open=false}:{open?:boolean}){
  return <svg className={'padlock '+(open?'is-open':'')} viewBox="0 0 60 78" aria-hidden="true">
    <defs><linearGradient id="k-brass" x1="0" x2="1" y2="1"><stop stopColor="#8d6330"/><stop offset=".3" stopColor="#f3d98f"/><stop offset=".55" stopColor="#b98a41"/><stop offset=".8" stopColor="#e8c674"/><stop offset="1" stopColor="#70481f"/></linearGradient></defs>
    <path className="shackle" d="M16 38V21Q16 6 30 6T44 21V38" fill="none" stroke="#75512a" strokeWidth="9"/><path className="shackle" d="M16 38V21Q16 6 30 6T44 21V38" fill="none" stroke="#dcb76a" strokeWidth="4"/>
    <path d="M30 75Q3 61 5 43Q8 31 30 33Q52 31 55 43Q57 61 30 75Z" fill="url(#k-brass)" stroke="#5c3a18" strokeWidth="1.5"/>
    <path d="M30 70Q10 58 11 45Q14 38 30 39" fill="none" stroke="#fff0b8" strokeWidth="1.6" opacity=".7"/>
    <circle cx="30" cy="48" r="5" fill="#3d2411"/><path d="M28 50h4l2 11h-8z" fill="#3d2411"/>
  </svg>
}
export function Wax({mark='heart'}:{mark?:'heart'|'none'}){
  return <svg viewBox="0 0 100 100" aria-hidden="true"><defs><radialGradient id="k-wax" cx=".36" cy=".26" r=".85"><stop stopColor="#ee6a5c"/><stop offset=".42" stopColor="#ba2536"/><stop offset="1" stopColor="#6d0f22"/></radialGradient></defs>
    <path d="M52 3Q66 0 74 11Q88 13 90 27Q101 36 95 50Q100 63 90 72Q88 87 73 88Q64 99 51 95Q38 101 28 90Q13 90 10 75Q-1 65 5 51Q-1 37 10 27Q12 12 27 12Q37 1 52 3Z" fill="url(#k-wax)"/>
    <circle cx="50" cy="50" r="33" fill="#a31e31" stroke="#7b1326" strokeWidth="2.5"/><circle cx="50" cy="50" r="33" fill="none" stroke="#f58b78" strokeWidth="1.4" strokeDasharray="46 162" transform="rotate(190 50 50)"/>
    {mark==='heart'&&<><path d="M50 71Q25 54 33 40Q43 30 50 43Q57 30 67 40Q75 54 50 71Z" fill="#b92b3b" stroke="#6d0f22" strokeWidth="2"/><path d="M36 45Q38 38 44 40" stroke="#ff9f8c" strokeWidth="2.5" fill="none" strokeLinecap="round"/></>}
    <path d="M17 26Q24 14 38 11M12 44Q10 52 14 61" stroke="#ffc0ad" strokeWidth="3" fill="none" strokeLinecap="round" opacity=".7"/></svg>
}
export function Stamp({kind}:{kind:'moon'|'heart'}){
  const holes=[...Array.from({length:7},(_,i)=>[i*8+4,0]),...Array.from({length:7},(_,i)=>[i*8+4,68]),...Array.from({length:9},(_,i)=>[0,i*8+2]),...Array.from({length:9},(_,i)=>[56,i*8+2])]
  return <svg viewBox="-2 -2 60 72" aria-hidden="true"><mask id={'perf-'+kind}><rect x="-2" y="-2" width="60" height="72" fill="#fff"/>{holes.map(([x,y],i)=><circle key={i} cx={x} cy={y} r="2.4" fill="#000"/>)}</mask>
    <g mask={`url(#perf-${kind})`}><rect width="56" height="68" fill="#fff8ea"/>
    {kind==='moon'?<><rect x="5" y="5" width="46" height="58" fill="#3b3a72"/><path d="M5 45Q17 36 27 44T51 40V63H5Z" fill="#c88ba6"/><path d="M5 53Q20 44 34 52T51 49V63H5Z" fill="#6a5688"/><path d="M34 13a11 11 0 1 0 7 17a9 9 0 0 1-7-17" fill="#ffe6a6"/>{[[14,14],[20,30],[43,12],[12,37]].map(([x,y])=><circle key={x} cx={x} cy={y} r="1.2" fill="#fff3cb"/>)}</>
    :<><rect x="5" y="5" width="46" height="58" fill="#f7cfc4"/><path d="M28 46Q9 33 16 21Q23 15 28 25Q33 15 40 21Q47 33 28 46" fill="#cf4658"/><path d="M18 25Q20 21 24 22" stroke="#ffd0c8" strokeWidth="2.4" fill="none" strokeLinecap="round"/></>}
    <text x="28" y="59.5" textAnchor="middle" fontSize="6.5" fontWeight="800" fontFamily="Nunito,sans-serif" letterSpacing="1" fill={kind==='moon'?'#ffe6a6':'#973345'}>DAAK ♡ 5</text></g></svg>
}
export function Postmark({year}:{year:number}){
  return <svg className="postmark" viewBox="0 0 190 100" aria-hidden="true" fill="none" stroke="#3c3f76" strokeWidth="2.2"><circle cx="50" cy="50" r="45"/><circle cx="50" cy="50" r="31"/>
    <path id="pm-arc" d="M13 50a37 37 0 0 1 74 0" stroke="none"/><g fill="#3c3f76" stroke="none" fontFamily="Nunito,sans-serif" fontWeight="800"><text fontSize="10.5" letterSpacing="2.5"><textPath href="#pm-arc" startOffset="50%" textAnchor="middle">MIDNIGHT</textPath></text><text x="50" y="50" fontSize="13" textAnchor="middle">31·XII</text><text x="50" y="64" fontSize="12" textAnchor="middle">{year}</text><text x="50" y="91" fontSize="9" textAnchor="middle">♡ ♡ ♡</text></g>
    {[24,38,52,66].map(y=><path key={y} d={`M96 ${y}q12-9 23 0t23 0t23 0t23 0`}/>)}</svg>
}
export function Fern(){
  return <svg className="fern" viewBox="0 0 90 190" aria-hidden="true"><path d="M46 188Q38 96 57 6" stroke="#5e7048" strokeWidth="2.5" fill="none"/>{Array.from({length:13},(_,i)=>{const y=172-i*12.5,l=35-i*2.1,x=43+i*.9;return <g key={i} fill={i%2?'#7c8e5b':'#6a7f51'} opacity=".9"><path d={`M${x} ${y}q${-l*.5} ${-l*.55} ${-l} ${-l*.25}q${l*.42} ${l*.42} ${l} ${l*.25}`}/><path d={`M${x} ${y}q${l*.55} ${-l*.62} ${l} ${-l*.4}q${-l*.4} ${l*.5} ${-l} ${l*.4}`}/></g>})}</svg>
}
export function Daisy(){
  return <svg className="daisy" viewBox="0 0 110 150" aria-hidden="true"><path d="M55 58Q61 104 44 148" stroke="#7d8a55" strokeWidth="3" fill="none"/><path d="M56 102q24-20 35-7q-19 14-35 7M53 118q-22-13-34-1q17 14 34 1" fill="#8b9a62"/>
    {Array.from({length:14},(_,i)=><ellipse key={i} cx="55" cy="27" rx="6.8" ry="21" fill={i%2?'#fffaf0':'#f1e4d3'} stroke="#cdb797" strokeWidth=".8" transform={`rotate(${i*25.7+i%3*3} 55 48)`}/>)}<circle cx="55" cy="48" r="11.5" fill="#dba53d"/><circle cx="52" cy="45" r="6" fill="#efc664"/></svg>
}
export function Coffee(){
  return <svg className="coffee" viewBox="0 0 200 200" aria-hidden="true" fill="none" stroke="#8a5529"><circle cx="100" cy="100" r="82" strokeWidth="7" opacity=".2"/><circle cx="101" cy="99" r="86" strokeWidth="1.6" opacity=".45" strokeDasharray="210 26 150 60"/><circle cx="99" cy="101" r="78" strokeWidth="1.2" opacity=".32" strokeDasharray="90 40 230 20"/><g fill="#8a5529" stroke="none" opacity=".22"><circle cx="22" cy="172" r="5"/><circle cx="8" cy="155" r="2.5"/><circle cx="183" cy="28" r="3.5"/></g></svg>
}
export function LemonSlice(){
  return <svg viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="28" fill="#e2b32d"/><circle cx="30" cy="30" r="24.5" fill="#fff6cf"/>{Array.from({length:8},(_,i)=><path key={i} d="M30 28L23 10.500Q30 6 37 10.500Z" fill="#f4d254" transform={`rotate(${i*45} 30 30)`}/>)}</svg>
}
