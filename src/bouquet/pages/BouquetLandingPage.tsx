import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Heart, RotateCcw, Sparkles } from 'lucide-react';
import { ROUTES } from '../../routes';
import { BouquetStage3D } from '../components/BouquetStage3D';
import { BOUQUET_CATALOG_TARGETS } from '../catalog/bouquetCatalog';
import { createShowcaseBouquetConfig } from '../pricing';
import '../bouquet.css';
import './BouquetLandingPage.css';

const STEPS = [
  {
    n: '1',
    title: 'Pick your flowers',
    body: 'Roses, peonies, lotus, orchids, hydrangea and more, each in its own shades. Tap one to turn, tilt or resize it.',
  },
  {
    n: '2',
    title: 'Wrap it your way',
    body: 'Choose the wrap paper, the handle and the ribbon, add little extras, and hide secret messages inside the flowers.',
  },
  {
    n: '3',
    title: 'Reveal and send',
    body: 'Write the card, press Reveal & Send, and share your private link. They open it, watch it bloom and find your notes.',
  },
];

const FAQ = [
  {
    q: 'How much does it cost?',
    a: 'Building is free. When your bouquet is ready, sending it costs ₹1 for every flower, leaf and extra in it.',
  },
  {
    q: 'How do they open the bouquet?',
    a: 'They get a private link. It opens in any phone browser, the curtain lifts, the bouquet blooms in 3D, and they tap the glowing flowers to find your notes.',
  },
  {
    q: 'Can I add our song?',
    a: 'Yes. You can add your own song to the bouquet while you build it.',
  },
];

export const BouquetLandingPage: React.FC = () => {
  const showcaseConfig = useMemo(() => createShowcaseBouquetConfig(), []);

  const savedDraftCount = useMemo(() => {
    try {
      const raw = sessionStorage.getItem('smooch_bouquet_draft_v1');
      if (!raw) return 0;
      const parsed = JSON.parse(raw) as { flowers?: unknown[] };
      return Array.isArray(parsed?.flowers) ? parsed.flowers.length : 0;
    } catch {
      return 0;
    }
  }, []);

  return (
    <div className="bq-root bq-land">
      <header className="bq-land-nav">
        <Link to={ROUTES.home} className="bq-land-back">
          <ArrowLeft size={15} />
          <span>SmoochPage Home</span>
        </Link>
        <Link to={ROUTES.bouquetCreate} className="bq-land-navcta">
          <Sparkles size={14} />
          <span>Open 3D Studio</span>
        </Link>
      </header>

      <main>
        <section className="bq-land-hero" aria-labelledby="bq-land-title">
          <div className="bq-land-copy">
            <div className="bq-land-kicker">
              <span className="bq-land-price">₹1 a flower</span>
              <span className="bq-land-new">3D bouquet studio</span>
            </div>
            <h1 id="bq-land-title" className="bq-land-title">
              Someone deserves something <span className="bq-land-hl">beautiful.</span>
            </h1>
            <p className="bq-land-lede">
              Build a real 3D bouquet one bloom at a time, hide secret messages inside the flowers, wrap it in layered papers,
              and send a private reveal link.
            </p>

            <div className="bq-land-ctas">
              <Link to={ROUTES.bouquetCreate} className="bq-land-cta">
                <span>Create my bouquet</span>
                <Heart size={16} />
              </Link>
              {savedDraftCount > 0 && (
                <Link to={ROUTES.bouquetCreate} className="bq-land-continue">
                  <RotateCcw size={13} />
                  <span>Continue my bouquet · {savedDraftCount} flowers</span>
                </Link>
              )}
            </div>

            <ul className="bq-land-stats" aria-label="Studio catalogue">
              <li><strong>{BOUQUET_CATALOG_TARGETS.varieties}</strong><span>varieties</span></li>
              <li><strong>{BOUQUET_CATALOG_TARGETS.shades}</strong><span>shades</span></li>
              <li><strong>{BOUQUET_CATALOG_TARGETS.wrapMaterials}</strong><span>wrap materials</span></li>
              <li><strong>{BOUQUET_CATALOG_TARGETS.ribbons}</strong><span>ribbons</span></li>
            </ul>
          </div>

          <div className="bq-land-visual" aria-label="Interactive 3D bouquet preview">
            <div className="bq-land-ring" aria-hidden="true" />
            <div className="bq-land-stage">
              <BouquetStage3D config={showcaseConfig} cameraPreset="front" autoRotate />
            </div>
            <p className="bq-land-hint">Drag the bouquet to turn it</p>
          </div>
        </section>

        <section className="bq-land-steps" aria-labelledby="bq-land-steps-title">
          <h2 id="bq-land-steps-title" className="bq-land-h2">A real bouquet, made one flower at a time</h2>
          <p className="bq-land-sub">
            Build it for free, as long as you like. When it is ready, send it for ₹1 per flower, leaf and extra.
          </p>
          <ol className="bq-land-cards">
            {STEPS.map((s) => (
              <li key={s.n} className="bq-land-card">
                <span className="bq-land-num" aria-hidden="true">{s.n}</span>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
              </li>
            ))}
          </ol>
          <div className="bq-land-ctas bq-land-ctas--center">
            <Link to={ROUTES.bouquetCreate} className="bq-land-cta">
              <span>Make my bouquet</span>
              <Heart size={16} />
            </Link>
          </div>
        </section>

        <section className="bq-land-faq" aria-labelledby="bq-land-faq-title">
          <h2 id="bq-land-faq-title" className="bq-land-h2">About the 3D Bouquet Studio</h2>
          <p className="bq-land-about">
            The 3D Bouquet Studio is part of SmoochPage. You build a bouquet flower by flower, choose the wrap, the handle and
            the ribbon, add extras and a dedication card, and hide secret messages inside single flowers. Building is free.
          </p>
          <div className="bq-land-faqlist">
            {FAQ.map((f) => (
              <details key={f.q} className="bq-land-qa">
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
};
