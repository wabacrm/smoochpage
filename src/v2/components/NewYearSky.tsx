import { createPortal } from 'react-dom'
import { useEffect, useRef, useState } from 'react'
import { Sparkles, Volume2, VolumeX } from 'lucide-react'
import { Link } from 'react-router-dom'
import { createSound } from '../../utils/sfx'
import { haptic } from '../../utils/haptics'
import { startSky } from './fireworks'
import { midnight } from './newYearSchedule'
import './newYearSky.css'

const art = '/assets/new-year/'
const scenes = [
  ['smug', 'Bilkul mat dabana!'],
  ['shock', 'Arre! Screen toot gayi?!'],
  ['love', 'Achha… ek aur?'],
  ['wave', 'Happy 2027, yaar!'],
]
const replies = ['Phir se? 👀', 'Okay, last one!', 'Once more?']

export function NewYearSky() {
  const [now, setNow] = useState(Date.now)
  const [audible, setAudible] = useState(false)
  const [scene, setScene] = useState(0)
  const [round, setRound] = useState(0)
  const canvas = useRef<HTMLCanvasElement>(null)
  const overlay = useRef<HTMLCanvasElement>(null)
  const sound = useRef<ReturnType<typeof createSound> | null>(null)
  const launch = useRef<(finale?:boolean)=>void>(()=>{})
  useEffect(() => {
    if (!canvas.current || !overlay.current) return
    const audio = createSound('terrace')
    sound.current = audio
    const sky = startSky(canvas.current, overlay.current, audio.play)
    let turn = 0
    let reset = 0
    launch.current = (finale=false)=>{
      if(reset && !finale) return
      clearTimeout(reset)
      const act = finale ? 3 : turn%3+1
      turn++
      sky.launch(act)
      haptic(act===1?'boom':act===2?'heart':'celebrate')
      setScene(act)
      reset = window.setTimeout(()=>{
        reset=0
        setScene(0)
        setRound(turn)
      },act===3?3800:2400)
    }
    let before = Date.now() < midnight
    const timer = window.setInterval(()=>{
      const t = Date.now()
      if (before && t >= midnight) {
        before = false
        launch.current(true)
      }
      setNow(t)
    }, 1000)
    return () => {
      clearInterval(timer)
      clearTimeout(reset)
      sky.stop()
      audio.close()
    }
  }, [])
  const seconds = Math.max(0, Math.ceil((midnight-now)/1000))
  const clock = [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60]
  return <section className="nyh-sky" aria-label="New Year celebration">
    <div className="nyh-night" aria-hidden="true">
      <div className="nyh-street" />
      <canvas ref={canvas}/>
      {[10,27,74,91].map((x,i)=><img key={x} src={art+'lantern.webp'} alt="" style={{left:x+'%',animationDelay:-i*3+'s'}}/>)}
    </div>
    <button className="nyh-audio" aria-label="Celebration sound" aria-pressed={audible}
      onClick={()=>setAudible(sound.current?.toggle() ?? false)}>
      {audible ? <Volume2 size={18}/> : <VolumeX size={18}/>}
    </button>
    <Link className="nyh-title" to="/new-year-2027">{seconds?'Midnight in India':'Happy New Year'} <em>2027</em></Link>
    {seconds>0 && <div className="nyh-clock">
      {clock.map((n,i)=><span key={i}><b key={n}>{String(n).padStart(2,'0')}</b>{['hrs','min','sec'][i]}</span>)}
    </div>}
    <button className="nyh-owl" aria-label="Light the firecracker" aria-disabled={!!scene} onClick={()=>launch.current()}>
      <img key={scene} className="nyh-bird" fetchPriority="high" src={art+'owl-'+scenes[scene][0]+'.webp'} alt=""/>
      <span aria-live="polite">{scene||!round?scenes[scene][1]:replies[(round-1)%3]}</span>
      <img className="nyh-cracker" src={art+'cracker.webp'} alt=""/>
      <i aria-hidden="true">✴</i>
    </button>
    <NewYearCreateLink />
    {createPortal(<canvas className="nyh-show" ref={overlay} aria-hidden="true"/>,document.body)}
  </section>
}

export function NewYearCreateLink() {
  return <Link className="nyh-create" to="/special/create/new-year">
    <Sparkles size={15} aria-hidden="true" />
    Create New Year Surprise
  </Link>
}
