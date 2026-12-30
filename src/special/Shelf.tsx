import {Link} from 'react-router-dom'
import {modes} from './ascii/engine'
import {prices} from './prices'
import './tokens.css'
import './ascii/studio.css'

const gifts=[
  ['khat','Thank You Khat','A folded letter, six secrets and a little lemon ink.','/special/thank-you','/special/create/thank-you','thank-you-khat'],
  ['terrace','Maan Jao','Make up over chai on a moonlit rooftop.','/special/sorry','/special/create/sorry','maan-jao-rooftop'],
  ['birthday','Birthday Island','A cake, a carnival and a whole island for two.','/special/island','/special/create/island','birthday-island']
] as const
export default function Shelf({ascii=false}:{ascii?:boolean}){
  return <main className="sp-gift gift-shelf">
    <header><Link to="/">SmoochPage</Link><Link to={ascii?'/special':'/special/art'}>{ascii?'All special gifts':'Art gifts'} ↗</Link></header>
    <section>
      {!ascii&&<><small>MADE FOR TWO</small><h1>Special gifts</h1>
        <div className="gift-grid big">{gifts.map(([img,name,desc,view,edit,product])=><article key={img}>
          <img src={'/assets/gift-scenes/'+img+'.webp'} alt=""/><b className="cost">₹{prices[product]}</b><h2>{name}</h2><p>{desc}</p>
          <div><Link to={edit} className="go">Make yours</Link><Link to={view}>Try the demo →</Link></div>
        </article>)}</div></>}
      <small>FROM YOUR PHOTOS</small><h1>Art gifts</h1>
      <p>A favourite photo, redrawn in words, stars or a thousand tiny memories. Your photos never leave your phone. Try any of them free, and pay when you want to save.</p>
      <div className="gift-grid">{modes.map(([slug,name,desc],i)=><article className="art" key={slug}>
        <img src={'/assets/gift-scenes/art-'+slug+'.webp'} alt="" width="600" height="600" loading={i<3&&ascii?'eager':'lazy'}/><b className="cost">₹{prices[slug]}</b><h2>{name}</h2><p>{desc}</p><Link to={'/special/'+slug}>Try it free →</Link>
      </article>)}</div>
    </section>
  </main>
}
