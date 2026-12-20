import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../../routes';
import './BouquetHomeHero.css';

/** Compact conversion-focused homepage entry to the 3D Bouquet Studio. */
export function BouquetHomeHero() {
  return (
    <section className="bqh" aria-labelledby="bqh-title">
      <div className="bqh-copy">
        <span className="bqh-kicker">₹1 PER FLOWER · 3D BOUQUET</span>
        <h2 id="bqh-title" className="bqh-title">
          Build a bouquet that never wilts.
        </h2>
        <p className="bqh-lede">
          Pick flowers, wrap &amp; ribbon. Hide secret notes inside petals.
        </p>
        <div className="bqh-actions">
          <Link to={ROUTES.bouquet} className="bqh-cta">
            Build yours <ArrowRight size={16} />
          </Link>
          <span className="bqh-meta">Free to design · No app needed</span>
        </div>
      </div>

      <Link to={ROUTES.bouquet} className="bqh-visual" aria-label="Open 3D Bouquet Studio">
        <div className="bqh-disc" aria-hidden="true" />
        <img
          className="bqh-img"
          src="/img/bouquet-hero.webp"
          alt="Interactive 3D flower bouquet wrapped in ribbon"
          width={780}
          height={783}
          loading="eager"
          decoding="async"
        />
      </Link>
    </section>
  );
}
