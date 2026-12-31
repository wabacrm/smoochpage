import {useCallback,useEffect,useMemo,useRef,useState,type FC,type SyntheticEvent} from 'react'
import {Volume2,VolumeX} from 'lucide-react'
import {createSound} from '../../utils/sfx'
import {haptic} from '../../utils/haptics'
import {shotsOf,type Story as Data} from './model'
import {StageContext,type Kept,type SceneProps,type Stage} from './kit'
import {Bill,Months,Opening,Smash,Wrapped} from './Part1'
import {Awards,Blow,Call,Chat,Crackers,Light,Puzzle,Search,Vinyl,YouOrMe} from './Part2'
import {Calendar,Grapes,Lantern,LetterRoll,Midnight,Morning,Paper,Vows,Wheel,Words} from './Part3'

const line:[string,FC<SceneProps>][]=[['Opening',Opening],['Goodbye 2026',Smash],['2026, wrapped',Wrapped],['The bill',Bill],['Twelve months',Months],['You or me?',YouOrMe],['People also ask',Search],['Made of sparks',Blow],['The awards',Awards],['On vinyl',Vinyl],['Crackers',Crackers],['Photo puzzle',Puzzle],['Written in light',Light],['Two questions',Chat],['The call',Call],['New you',Vows],['The calendar',Calendar],['The wheel',Wheel],['Paperwork',Paper],['Made of words',Words],['The letter',LetterRoll],['Twelve grapes',Grapes],['Midnight',Midnight],['The lantern',Lantern],['Morning, 2027',Morning]]
export const scenes=line.map(([name])=>name)
const midnight=scenes.indexOf('Midnight')
/** The music, the sound effects and the buzz. The creator and its preview share one, so two tunes never play at once. */
export function useParty(){
  const [audio]=useState(()=>createSound('party')),[on,set]=useState(false),[started,start]=useState(false),begun=useRef(false)
  useEffect(()=>()=>audio.close(),[audio])
  const feel=useCallback<Stage['feel']>((cue,buzz)=>{audio.play(cue);if(buzz)haptic(buzz)},[audio]),tune=useCallback<Stage['tune']>(t=>audio.tune(t),[audio])
  const toggle=useCallback(()=>{begun.current=true;start(true);set(audio.toggle());haptic('tap')},[audio])
  // Browsers only allow sound after a touch, so the first touch anywhere starts the music. The sound buttons do that themselves.
  const wake=useCallback((e:SyntheticEvent)=>{if((e.target as Element).closest('.ny-sound,.ny-speaker'))return;if(begun.current)audio.resume();else{begun.current=true;start(true);set(audio.toggle())}},[audio])
  return useMemo(()=>({on,started,feel,tune,toggle,wake}),[on,started,feel,tune,toggle,wake])
}
export type Party=ReturnType<typeof useParty>
export function Disco({party}:{party:Party}){return <button type="button" className="ny-sound" aria-label={party.on?'Mute the music':'Play the music'} aria-pressed={party.on} onPointerUp={e=>e.stopPropagation()} onClick={party.toggle}/>}
/** Sound is on unless it is muted. Until the first touch lets it play, the button says how to hear it. */
function Speaker({party:{on,started,toggle}}:{party:Party}){return <button type="button" className="ny-speaker" aria-label={!started?'Tap for sound':on?'Mute the sound':'Turn the sound on'} onPointerUp={e=>e.stopPropagation()} onClick={toggle}>{on||!started?<Volume2 size={21}/>:<VolumeX size={21}/>}{!started&&<span>Tap for sound</span>}</button>}
type Props={data:Data,preview?:boolean,demo?:boolean,start?:number,party?:Party}
/** The whole gift. Each stop appears when the one before it is finished, so nothing is given away early. */
export function Story({party,...rest}:Props){return party?<Again {...rest} party={party}/>:<Alone {...rest}/>}
function Alone(props:Props){const party=useParty();return <Again {...props} party={party}/>}
function Again({data,preview=false,demo=false,start=0,party}:Props&{party:Party}){
  const [run,again]=useState(0)
  return <Run key={run} party={party} data={data} preview={preview} demo={demo} start={run?0:start} restart={()=>again(run+1)}/>
}
function Run({data,preview,demo,start,restart,party}:Required<Props>&{restart:()=>void}){
  const {feel,tune,wake}=party,[layer,put]=useState<HTMLElement|null>(null),[seen,see]=useState([start]),[keep]=useState<Kept>(()=>({answers:[],likes:0}))
  const scroll=useRef<HTMLDivElement>(null),[calm]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(()=>{tune('party')},[tune])
  const go=(i:number)=>{see(s=>s.includes(i)?s:[...s,i].sort((a,b)=>a-b));requestAnimationFrame(()=>requestAnimationFrame(()=>{const el=scroll.current?.querySelector<HTMLElement>(`[data-at="${i}"]`);if(el)scroll.current!.scrollTo({top:el.offsetTop,behavior:calm?'auto':'smooth'})}))}
  const shots=useMemo(()=>shotsOf(data),[data]),jump=useRef(go);useEffect(()=>{jump.current=go})
  const stage=useMemo<Stage>(()=>({d:data,shots,feel,calm,keep,preview,demo,restart,midnight:()=>jump.current(midnight),tune,layer}),[data,shots,feel,calm,keep,preview,demo,restart,tune,layer])
  return <StageContext value={stage}><div className="sp-gift ny" role="region" aria-label={'A New Year gift for '+data.to} data-haptics="custom" onPointerUpCapture={wake} onClickCapture={wake} onKeyDownCapture={wake}>
    <div className="ny-scroll" ref={scroll}>{seen.map((i,k)=>{const At=line[i][1];return <div key={i} data-at={i} className="ny-stop"><At last={k===seen.length-1} next={()=>go(Math.min(line.length-1,i+1))}/></div>})}</div>
    <Disco party={party}/><Speaker party={party}/>
    <div ref={put} className="ny-layer"/>
  </div></StageContext>
}
