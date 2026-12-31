import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { prices, type Product } from '../../special/prices'

const scenes: [img: string, name: string, line: string, to: string, product: Product][] = [
  ['new-year', 'New Year 2027', 'Smash the 2026, count down, light a lantern.', '/special/new-year', 'new-year-story'],
  ['island', 'Birthday Island', 'A cake, a carnival and an island for two.', '/special/island', 'birthday-island'],
  ['rooftop', 'Maan Jao', 'Say sorry over chai on a moonlit rooftop.', '/special/sorry', 'maan-jao-rooftop'],
  ['khat', 'Thank You Khat', 'A folded letter with six secrets inside.', '/special/thank-you', 'thank-you-khat'],
]
const art: [slug: Product, name: string][] = [
  ['rose-for-her', 'Rose for Her'], ['your-eyes', 'Your Eyes'], ['love-photo', 'I Love You'],
  ['best-friend', 'My Bestie'], ['photo-mosaic', 'It’s Always You'], ['love-video', 'Love Video'],
]
const cheapest = Math.min(...art.map(([slug]) => prices[slug]))
const focus = 'focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#FFD078]'
// On phones both rows slide sideways and run to the edge of the panel, so the next gift peeks in.
const row = 'flex gap-3 overflow-x-auto snap-x scroll-px-5 -mx-5 px-5 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:px-0 sm:pb-0 sm:overflow-visible sm:grid'

/** The way from the home page to the gifts under /special. */
export function SpecialGiftsSection() {
  return (
    <section id="special-gifts" aria-labelledby="special-gifts-title" className="px-3 sm:px-8 lg:px-14 pt-6 scroll-mt-28">
      <div className="mx-auto max-w-[1240px] overflow-hidden rounded-[28px] sm:rounded-[36px] px-5 py-8 sm:p-10 lg:p-12 text-white bg-[radial-gradient(ellipse_at_85%_0%,#6b1f4f_0%,transparent_55%),linear-gradient(170deg,#2b1040,#4a1540)] shadow-[0_30px_60px_-30px_rgba(74,21,64,0.7)]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5">
          <div>
            <h2 id="special-gifts-title" className="omh-h2 leading-[1.04]">
              <span className="block text-white">Special gifts.</span>
              <span className="block text-[#E9B8CC]">Worlds they can play in.</span>
            </h2>
            <p className="mt-3 max-w-[46ch] text-[15px] leading-relaxed text-[#F6DDE6]">
              Your names, photos and words inside a little world with music. Try any of them free.
            </p>
          </div>
          <Link to="/special" className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#FFF6DC] px-6 py-3.5 text-[15px] font-semibold text-[#4A1540] transition-transform hover:-translate-y-0.5 active:translate-y-0 ${focus}`}>
            See all special gifts <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className={`mt-7 sm:grid-cols-2 lg:grid-cols-4 sm:gap-4 ${row}`}>
          {scenes.map(([img, name, line, to, product]) => (
            <Link key={to} to={to} className={`group relative block w-[72%] max-w-[270px] shrink-0 snap-start overflow-hidden rounded-[22px] bg-[#1c0b2b] sm:w-auto sm:max-w-none ${focus}`}>
              <img src={`/assets/gift-scenes/home/${img}.webp`} alt="" width="560" height="640" loading="lazy" decoding="async" className="aspect-[7/8] w-full object-cover sm:aspect-[8/7] lg:aspect-[7/8] transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none" />
              <b className="absolute right-3 top-3 rounded-full bg-[#FFF6DC] px-3 py-1 text-[14px] font-bold text-[#4A1540]">₹{prices[product]}</b>
              <span className="block px-4 pb-4 pt-3">
                <strong className="block text-[18px] font-semibold leading-tight">{name}</strong>
                <span className="mt-1 block text-[14px] leading-snug text-[#F0D3DE]">{line}</span>
              </span>
            </Link>
          ))}
        </div>

        <div className="mt-8 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h3 className="text-[19px] font-semibold">Or turn a photo into art</h3>
          <p className="text-[14px] text-[#F0D3DE]">From ₹{cheapest}. Your photo stays on your phone.</p>
        </div>
        <div className={`mt-4 sm:grid-cols-6 lg:gap-4 ${row}`}>
          {art.map(([slug, name]) => (
            <Link key={slug} to={`/special/${slug}`} className={`group block w-[88px] shrink-0 snap-start rounded-[16px] sm:w-auto ${focus}`}>
              <img src={`/assets/gift-scenes/home/${slug}.webp`} alt="" width="260" height="260" loading="lazy" decoding="async" className="aspect-square w-full rounded-[16px] object-cover transition-transform duration-300 group-hover:-translate-y-1 motion-reduce:transition-none" />
              <span className="mt-2 block text-[13.5px] font-medium leading-tight">{name}</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}
