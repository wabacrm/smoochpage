import { Link } from 'react-router-dom';
import { ROUTES } from '../../routes';
import './BouquetHomeHero.css';

/** Homepage entry to the 3D Bouquet studio: copy and CTA on the left, a bouquet photo on the right. */
export function BouquetHomeHero() {
  return (
    <section className="bqh" aria-labelledby="bqh-title">
      <div className="bqh-copy">
        <div className="bqh-kicker">
          <span className="bqh-price">₹1 a flower</span>
          <span className="bqh-new">New · 3D bouquet</span>
        </div>
        <h2 id="bqh-title" className="bqh-title">
          Send them a bouquet <span className="bqh-hl">that never wilts</span>
        </h2>
        <p className="bqh-lede">
          The SmoochPage 3D Bouquet Studio lets you build flowers that never wilt. Pick every flower, the wrap and the ribbon, hide secret notes inside the petals,
          and send it as a link. They open it, watch it bloom in 3D and tap the flowers to find your words.
        </p>
        <ul className="bqh-chips" aria-label="Highlights">
          <li>Realistic 3D flowers</li>
          <li>Secret notes in petals</li>
          <li>₹1 per flower or leaf</li>
        </ul>
        <Link to={ROUTES.bouquet} className="bqh-cta">
          Make a bouquet <span aria-hidden="true">♡</span>
        </Link>
        <p className="bqh-fine">Build it free. Opens on any phone, nothing to install.</p>
      </div>

      <div className="bqh-visual" aria-hidden="true">
        <div className="bqh-ring" />
        <div className="bqh-disc" />
        <img className="bqh-img" src="/img/bouquet-hero.webp" alt="" width={780} height={783} loading="eager" decoding="async" />
        <div className="bqh-tag">
          <span>SmoochPage</span>
          <strong>For you ♡</strong>
        </div>
      </div>
    </section>
  );
}
