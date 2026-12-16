import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Heart, RotateCcw, Sparkles } from 'lucide-react';
import { ROUTES } from '../../routes';
import { BouquetStage3D } from '../components/BouquetStage3D';
import { BOUQUET_CATALOG_TARGETS } from '../catalog/bouquetCatalog';
import { createShowcaseBouquetConfig } from '../pricing';
import '../bouquet.css';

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
    <div className="bq-root">
      <header className="bq-landing-nav">
        <Link to={ROUTES.home} className="bq-back-link">
          <ArrowLeft size={15} />
          <span>SmoochPage Home</span>
        </Link>
        <Link to={ROUTES.bouquetCreate} className="bq-back-link" style={{ background: '#1D223B', color: '#FFFFFF' }}>
          <Sparkles size={14} />
          <span>Open 3D Studio</span>
        </Link>
      </header>

      <main className="bq-landing-hero">
        <div>
          <div className="bq-landing-eyebrow">— Made with flowers. Filled with feelings.</div>
          <h1 className="bq-landing-title">
            Someone Deserves Something <em>Beautiful.</em>
          </h1>
          <p className="bq-landing-sub">
            Craft a real 3D digital bouquet bloom by bloom, attach secret flower messages, wrap it in layered papers, and share a private reveal link.
          </p>

          <div className="bq-cta-stack">
            <Link to={ROUTES.bouquetCreate} className="bq-navy-cta">
              <span>Create My Bouquet</span>
              <Heart size={16} />
            </Link>

            {savedDraftCount > 0 && (
              <Link to={ROUTES.bouquetCreate} className="bq-continue-pill">
                <RotateCcw size={13} />
                <span>Continue my bouquet · {savedDraftCount} flowers</span>
              </Link>
            )}
          </div>

          <div className="bq-stats-row" aria-label="Catalog architecture">
            <div className="bq-stat">
              <strong>{BOUQUET_CATALOG_TARGETS.varieties}</strong>
              <span>varieties</span>
            </div>
            <div className="bq-stat">
              <strong>{BOUQUET_CATALOG_TARGETS.shades}</strong>
              <span>shades</span>
            </div>
            <div className="bq-stat">
              <strong>{BOUQUET_CATALOG_TARGETS.wrapMaterials}</strong>
              <span>wrap materials</span>
            </div>
            <div className="bq-stat">
              <strong>{BOUQUET_CATALOG_TARGETS.ribbons}</strong>
              <span>ribbons</span>
            </div>
          </div>
        </div>

        <div className="bq-landing-stage-card" aria-label="Interactive 3D Bouquet Preview">
          <BouquetStage3D config={showcaseConfig} cameraPreset="front" autoRotate />
        </div>
      </main>
    </div>
  );
};
