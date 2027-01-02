import {useState,useEffect,useCallback,useRef} from 'react'
import {Volume2,VolumeX} from 'lucide-react'
import {createSound,type Cue} from '../utils/sfx'
import {haptic} from '../utils/haptics'
// Only cues that answer a touch vibrate. Footsteps, sparkles and typing stay silent in the hand.
const feel:Partial<Record<Cue,Parameters<typeof haptic>[0]>>={pop:'pop',wax:'wax',slap:'slap',stamp:'stamp',chime:'celebrate',burst:'pop',knock:'stamp',boing:'pop',key:'key',shutter:'tap',tick:'tap',ping:'tap'}
export function useStageAudio(track:'terrace'|'island'){
  const [audio]=useState(()=>createSound(track))
  const [on,set]=useState(false)
  const chosen=useRef(false)
  useEffect(()=>{
    // A call or another app can stop the music on a phone. The next touch picks it up again.
    const wake=()=>audio.resume()
    document.addEventListener('pointerup',wake)
    return()=>{document.removeEventListener('pointerup',wake);audio.close()}
  },[audio])
  const cue=useCallback((name:Cue='pop',heat=0)=>{
    audio.play(name,heat)
    const kind=feel[name]
    if(kind)haptic(kind)
  },[audio])
  const toggle=useCallback(()=>{chosen.current=true;set(audio.toggle())},[audio])
  /** Turns the music on from a tap, unless the speaker has already been used. Browsers allow no sound before a tap. */
  const start=useCallback(()=>{if(!chosen.current){chosen.current=true;set(audio.toggle())}},[audio])
  const speaker=<button className="sg-speaker" aria-label={on?'Mute music':'Play music'} aria-pressed={on} onClick={toggle}>{on?<Volume2/>:<VolumeX/>}</button>
  return {speaker,cue,on,toggle,start}
}
