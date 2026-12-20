import React from 'react';
import { ArrowRight, Play } from 'lucide-react';
import { Link } from 'react-router-dom';
import { demoPath } from '../../routes';

const SHELF_HREF = import.meta.env.DEV ? '/dil-se-book/index.html' : '/dil-se-book/';

export const FlipbookHomeSection: React.FC = () => (
  <section className="m-flipbook-section" aria-labelledby="flipbook-title">
    <div className="m-flipbook-copy">
      <span className="m-flipbook-kicker">NEW · PHOTO MAGAZINE</span>
      <h2 id="flipbook-title">Turn your memories into a flipbook.</h2>
      <p>14 real pages. Your photos. Vol. 1 ₹149 · Vol. 2 ₹179.</p>
      <div className="m-flipbook-actions">
        <a className="m-flipbook-cta" href={SHELF_HREF}>
          Make yours <ArrowRight size={16} />
        </a>
        <Link className="m-flipbook-preview" to={demoPath('dil-se-book-vol-1')}>
          <Play size={13} fill="currentColor" /> Live preview
        </Link>
      </div>
    </div>

    <a
      className="m-flipbook-art"
      href={SHELF_HREF}
      aria-label="Explore Dil Se Book Vol. 1 and Vol. 2 photo magazines"
    >
      <div className="m-flipbook-deck">
        <figure className="m-flipbook-spread is-back">
          <img
            src="/dil-se-book/assets/home/vol2-spread.webp"
            alt="Dil Se Book Vol. 2 boarding pass and photo booth spread"
            width={960}
            height={655}
            loading="lazy"
          />
        </figure>
        <figure className="m-flipbook-spread is-front">
          <img
            src="/dil-se-book/assets/home/vol1-spread.webp"
            alt="Dil Se Book Vol. 1 newspaper and chai menu spread"
            width={960}
            height={655}
            loading="eager"
          />
        </figure>
      </div>
    </a>
  </section>
);
