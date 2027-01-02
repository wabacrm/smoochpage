import { useEffect, useRef, type PointerEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { prices, type Product } from '../../special/prices'
import { haptic } from '../../utils/haptics'
import { startConfetti } from './confetti'
import './specialGifts.css'

const scenes: { img: string; name: string; deep?: boolean; pair?: boolean; line: string; to: string; product: Product }[] = [
  { img: 'rooftop', name: 'Maan Jao', deep: true, pair: true, line: 'Say sorry over chai on a moonlit rooftop.', to: '/special/sorry', product: 'maan-jao-rooftop' },
  { img: 'island', name: 'Birthday Island', deep: true, pair: true, line: 'A cake, a carnival and an island for two.', to: '/special/island', product: 'birthday-island' },
  { img: 'khat', name: 'Thank You Khat', line: 'A folded letter with six secrets inside.', to: '/special/thank-you', product: 'thank-you-khat' },
  { img: 'new-year', name: 'New Year 2027', deep: true, line: 'Smash the 2026, count down, light a lantern.', to: '/special/new-year', product: 'new-year-story' },
]
const art: [slug: Product, name: string][] = [
  ['rose-for-her', 'Rose for Her'], ['your-eyes', 'Your Eyes'], ['love-photo', 'I Love You'],
  ['best-friend', 'My Bestie'], ['photo-mosaic', 'It’s Always You'], ['love-video', 'Love Video'],
]
const cheapest = Math.min(...art.map(([slug]) => prices[slug]))
const pics = '/assets/gift-scenes/home/'

/** The way from the home page to the gifts under /special. */
export function SpecialGiftsSection() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const paper = useRef<ReturnType<typeof startConfetti> | null>(null)
  useEffect(() => {
    if (!canvas.current) return
    const p = startConfetti(canvas.current)
    paper.current = p
    return () => p.stop()
  }, [])

  function pop(e: PointerEvent<HTMLElement>) {
    const box = canvas.current?.getBoundingClientRect()
    if (!box) return
    paper.current?.burst(e.clientX - box.left, e.clientY - box.top)
    haptic('celebrate')
    e.currentTarget.animate([{ scale: 1 }, { scale: 0.7 }, { scale: 1.25 }, { scale: 1 }], { duration: 480, easing: 'ease-out' })
  }
  function tilt(e: PointerEvent<HTMLElement>) {
    if (e.pointerType !== 'mouse') return
    const box = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty('--tx', String((e.clientX - box.left) / box.width - 0.5))
    e.currentTarget.style.setProperty('--ty', String((e.clientY - box.top) / box.height - 0.5))
  }
  function flat(e: PointerEvent<HTMLElement>) {
    e.currentTarget.style.removeProperty('--tx')
    e.currentTarget.style.removeProperty('--ty')
  }

  return (
    <section id="special-gifts" className="hsg" aria-labelledby="special-gifts-title">
      <div className="hsg-panel">
        <div className="hsg-rays" aria-hidden="true" />
        <canvas ref={canvas} className="hsg-paper" aria-hidden="true" />
        {/* Toys to tap for confetti. They are extra fun, so screen readers skip them. */}
        <div className="hsg-toys" aria-hidden="true">
          <i className="hsg-spin heart" onPointerDown={pop} />
          <i className="hsg-spin star" onPointerDown={pop} />
          {['balloon', 'gift', 'ball'].map((t) => (
            <img key={t} className={t} src={`${pics}toy-${t}.webp`} alt="" draggable={false} loading="lazy" onPointerDown={pop} />
          ))}
        </div>

        <header>
          <h2 id="special-gifts-title" className="omh-h2">Special gifts. <span>Worlds they can play in.</span></h2>
          <p>Your names, photos and words inside a little world with music. Try any of them free.</p>
          <Link to="/special" className="hsg-all">See all special gifts <ArrowRight size={18} /></Link>
        </header>

        <div className="hsg-worlds">
          {scenes.map((s) => (
            <Link key={s.to} to={s.to} className="hsg-card" onPointerMove={tilt} onPointerLeave={flat}>
              <span className="hsg-body">
                <img src={`${pics}${s.img}.webp`} alt="" width="560" height="640" loading="lazy" decoding="async" />
                {s.pair && <i className={`hsg-pair hsg-${s.img}`} aria-hidden="true" />}
                <b className="hsg-price">₹{prices[s.product]}</b>
                <strong>{s.name}{s.deep && <> <em>3D</em></>}</strong>
                <span className="hsg-line">{s.line}</span>
              </span>
            </Link>
          ))}
        </div>

        <div className="hsg-sub"><h3>Or turn a photo into art</h3><p>From ₹{cheapest}. Your photo stays on your phone.</p></div>
        <div className="hsg-art">
          {art.map(([slug, name]) => (
            <Link key={slug} to={`/special/${slug}`}>
              <img src={`${pics}${slug}.webp`} alt="" width="260" height="260" loading="lazy" decoding="async" />
              <span>{name}</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}
