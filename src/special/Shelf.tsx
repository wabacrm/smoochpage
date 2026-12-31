import {Link} from 'react-router-dom'
import {modes} from './ascii/engine'
import {prices} from './prices'
import './all.css'

// New Year 2027 3D is a catalogue template: its own pages take the payment. tests/worlds.mjs keeps this price equal to the catalogue's.
const newYear=[
  ['new-year-story','New Year 2027','A whole night to play through: smash the 2026, count down, light a lantern.','/special/new-year','/special/create/new-year',prices['new-year-story']],
  ['new-year','New Year 2027 3D Party','A midnight rooftop with fireworks, wish lanterns and your letter.','/demo/new-year-2027-3d','/create/new-year-2027-3d',99],
  ['khat','Thank You Khat','A folded letter, six secrets and a little lemon ink.','/special/thank-you','/special/create/thank-you',prices['thank-you-khat']]
] as const
const gifts=[
  ['terrace','Maan Jao','Make up over chai on a moonlit rooftop.','/special/sorry','/special/create/sorry',prices['maan-jao-rooftop']],
  ['birthday','Birthday Island','A cake, a carnival and a whole island for two.','/special/island','/special/create/island',prices['birthday-island']]
] as const
const Big=({gifts:list}:{gifts:typeof newYear|typeof gifts})=><div className="gift-grid big">{list.map(([img,name,desc,view,edit,price])=><article key={img}>
  <img src={'/assets/gift-scenes/'+img+'.webp'} alt=""/><b className="cost">₹{price}</b><h2>{name}</h2><p>{desc}</p>
  <div><Link to={edit} className="go">Make yours</Link><Link to={view}>Try the demo →</Link></div>
</article>)}</div>

export default function Shelf({ascii=false}:{ascii?:boolean}){
  return <main className="sp-gift gift-shelf">
    <header><Link to="/">SmoochPage</Link><Link to={ascii?'/special':'/special/art'}>{ascii?'All special gifts':'Art gifts'} ↗</Link></header>
    <section>
      {!ascii&&<><small>GOODBYE 2026, HELLO 2027</small><h1>New Year gifts</h1>
        <Big gifts={newYear}/>
        <small>MADE FOR TWO</small><h1>Special gifts</h1>
        <Big gifts={gifts}/></>}
      <small>FROM YOUR PHOTOS</small><h1>Art gifts</h1>
      <p>A favourite photo, redrawn in words, stars or a thousand tiny memories. Your photos never leave your phone. Try any of them free, and pay when you want to save.</p>
      <div className="gift-grid">{modes.map(([slug,name,desc],i)=><article className="art" key={slug}>
        <img src={'/assets/gift-scenes/art-'+slug+'.webp'} alt="" width="600" height="600" loading={i<3&&ascii?'eager':'lazy'}/><b className="cost">₹{prices[slug]}</b><h2>{name}</h2><p>{desc}</p><Link to={'/special/'+slug}>Try it free →</Link>
      </article>)}</div>
    </section>
  </main>
}
