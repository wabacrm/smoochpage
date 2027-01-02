import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Play } from 'lucide-react'
import { prices } from '../../special/prices'
import { haptic } from '../../utils/haptics'
import './sorryHero.css'

// One tap moves the couple one step along. The pictures are strips of ten frames, drawn with the gift's own 3D dolls.
const steps = [
  { act: 'gussa', anger: 100, says: 'Suno toh… sorry na!', tap: 'Tap to say sorry' },
  { act: 'ears', anger: 72, says: 'Kaan pakad liye!', tap: 'Still angry. Try again' },
  { act: 'hearts', anger: 45, says: 'Dil se sorry…', tap: 'Almost smiling. Again!' },
  { act: 'dance', anger: 18, says: 'Ab toh hass do!', tap: 'One last sorry' },
  { act: 'hug', anger: 0, says: 'Maan gaye! ♡', tap: 'Play it again' },
]
const strip = (act: string) => `/assets/gift-scenes/home/sorry-${act}.webp`

/** First thing on the home page: the Maan Jao gift, as a tiny game anyone can play before opening it. */
export function SorryHero() {
  const [at, setAt] = useState(0)
  const [pose, setPose] = useState(steps[0].act)
  const [seen, setSeen] = useState(true)
  const stage = useRef<HTMLButtonElement>(null)
  const loaded = useRef(new Map<string, Promise<unknown>>())
  const step = steps[at]

  function load(act: string) {
    let ready = loaded.current.get(act)
    if (!ready) {
      const img = new Image()
      img.src = strip(act)
      ready = img.decode().catch(() => {})
      loaded.current.set(act, ready)
    }
    return ready
  }
  useEffect(() => {
    // The second pose waits until the page itself has loaded. Each tap then fetches the one after it.
    const later = window.setTimeout(() => void load(steps[1].act), 2500)
    const watch = new IntersectionObserver(([e]) => setSeen(e.isIntersecting))
    if (stage.current) watch.observe(stage.current)
    return () => {
      clearTimeout(later)
      watch.disconnect()
    }
  }, [])

  const latest = useRef(0)
  async function sorry() {
    const next = (latest.current + 1) % steps.length
    latest.current = next
    haptic(next === steps.length - 1 ? 'celebrate' : 'heart')
    setAt(next)
    // On a slow phone the words and the meter move at once, and the couple follow when their picture is here.
    await load(steps[next].act)
    if (latest.current !== next) return
    setPose(steps[next].act)
    if (next + 1 < steps.length) void load(steps[next + 1].act)
  }

  return (
    <section className="srh" aria-labelledby="srh-title">
      <div className="srh-in">
        <div className="srh-words">
          <h1 id="srh-title">Someone’s gussa? <em>Say sorry in 3D.</em></h1>
          <p>Maan Jao, the rooftop from our reels. Your names, photos and letter inside.</p>
        </div>

        <div className="srh-play" data-still={!seen || undefined}>
          <div className="srh-meter" role="meter" aria-label="Gussa meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={step.anger}>
            <span>Gussa</span>
            <i><b style={{ transform: `scaleX(${step.anger / 100})` }} /></i>
            <strong>{step.anger}%</strong>
          </div>
          <button type="button" ref={stage} className="srh-stage" onClick={() => void sorry()}>
            <span key={pose} className={`srh-pair ${pose}`} style={{ backgroundImage: `url(${strip(pose)})` }} aria-hidden="true" />
            <span key={step.says} className="srh-says" aria-live="polite">{step.says}</span>
            {step.anger === 0 && <span className="srh-hearts" aria-hidden="true">{Array.from({ length: 9 }, (_, i) => <i key={i}>♥</i>)}</span>}
            <span className="srh-tap">{step.tap}</span>
          </button>
        </div>

        <div className="srh-go">
          <Link to="/special/create/sorry" className="srh-make">Make yours · ₹{prices['maan-jao-rooftop']} <ArrowRight size={19} aria-hidden="true" /></Link>
          <Link to="/special/sorry" className="srh-demo"><Play size={16} aria-hidden="true" /> Play free demo</Link>
          <small>Free to make. Pay only to send.</small>
        </div>
      </div>
    </section>
  )
}
