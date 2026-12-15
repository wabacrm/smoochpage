import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Star } from 'lucide-react';
import { PageSkeleton } from '../../components/PageSkeleton';
import { usePageReady } from '../../hooks/usePageReady';
import { MohitFooter } from '../components/MohitFooter';
import { MohitNavbar } from '../components/MohitNavbar';
import { MOHIT_CATEGORIES, useCatalog, type MohitCategory } from '../data/catalog';
import '../mohit.css';
import { templatePath, demoPath } from '../../routes';

export const MohitTemplatesPage: React.FC = () => {
  const ready = usePageReady(200);
  const { products, source: catalogSource, error: catalogError, reload: reloadCatalog } = useCatalog();
  const [params, setParams] = useSearchParams();
  const category = ((params.get('category') as MohitCategory) || 'all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    return products.filter((p) => {
      const catMatch = category === 'all' || p.category === category;
      const q = query.trim().toLowerCase();
      if (!q) return catMatch;
      return (
        catMatch &&
        `${p.title} ${p.categoryLabel} ${p.tagline}`.toLowerCase().includes(q)
      );
    });
  }, [products, category, query]);

  if (!ready) return <PageSkeleton variant="catalog" />;

  const handleSelectCat = (cat: MohitCategory) => {
    const next = new URLSearchParams(params);
    if (cat === 'all') {
      next.delete('category');
    } else {
      next.set('category', cat);
    }
    setParams(next, { replace: true });
  };

  return (
    <div className="mohit-root m-fade-in">
      <div className="mohit-container">
        <MohitNavbar />

        {/* Pastel Hero with Squiggle Underline */}
        <section className="m-tpl-hero">
          <h1>
            Make their{' '}
            <span className="m-squiggle-word">
              day
              <svg viewBox="0 0 100 14" className="m-squiggle-svg" preserveAspectRatio="none">
                <path
                  d="M2 10 Q 25 2, 50 9 T 98 7"
                  fill="none"
                  stroke="#E63973"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </h1>
          <p style={{ color: 'var(--m-mute)', fontSize: 15, margin: 0 }}>
            Pick a handcrafted interactive template, add your photos &amp; note, and share one private link.
          </p>

          <div className="m-inline-search">
            <input
              type="text"
              placeholder="Search templates, LOVEFLIX…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <span className="m-search-go">
              <ArrowRight size={16} />
            </span>
          </div>
          {catalogSource === 'fallback' && catalogError && (
            <div style={{ fontSize: 12, color: 'var(--m-mute)', marginTop: 10 }}>
              Showing offline catalog defaults.{' '}
              <button
                type="button"
                onClick={reloadCatalog}
                style={{ background: 'none', border: 'none', color: '#8E2F43', textDecoration: 'underline', cursor: 'pointer', padding: 0, fontSize: 12 }}
              >
                Retry live catalog
              </button>
            </div>
          )}
        </section>

        {/* 7 Emoji Category Capsules */}
        <div className="m-capsules" role="group" aria-label="Template categories">
          {MOHIT_CATEGORIES.map((c) => (
            <button
              key={c.key}
              type="button"
              className="m-capsule"
              aria-pressed={category === c.key}
              onClick={() => handleSelectCat(c.key)}
            >
              {c.emoji ? `${c.emoji} ` : ''}
              {c.label}
            </button>
          ))}
        </div>

        {/* All Templates Grid */}
        <div className="m-sec-head">
          <h2 className="m-sec-title">
            {category === 'all' ? 'All Templates' : `${MOHIT_CATEGORIES.find((c) => c.key === category)?.label} Templates`}
          </h2>
          <span style={{ fontSize: 12.5, color: 'var(--m-mute)' }}>
            {filtered.length} {filtered.length === 1 ? 'design' : 'designs'}
          </span>
        </div>

        {filtered.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '44px 16px', color: 'var(--m-mute)' }}>
            <p style={{ margin: '0 0 12px', fontSize: 15 }}>
              No templates matched {query.trim() ? `“${query.trim()}”` : 'this category'}.
            </p>
            <button
              type="button"
              className="m-outline-pill"
              onClick={() => {
                setQuery('');
                handleSelectCat('all');
              }}
            >
              Show all templates
            </button>
          </div>
        ) : (
        <div className="m-tpl-grid">
          {filtered.map((p) => (
            <div key={p.slug} className="m-card">
              <Link to={templatePath(p.slug)} style={{ textDecoration: 'none', color: 'inherit' }}>
                <div
                  className={`m-card-thumb ${p.isDarkSpecial ? 'dark-special' : ''}`}
                  style={{ background: p.gradient }}
                >
                  {p.badge && <span className="m-card-badge">{p.badge}</span>}
                  <span className="m-card-emoji">{p.emoji}</span>
                </div>
                <div className="m-card-cat" style={{ marginTop: 8 }}>{p.categoryLabel}</div>
                <h3 className="m-card-title">{p.title}</h3>
                {catalogSource === 'live' && p.reviewCount > 0 && (
                  <div className="m-card-rating" style={{ marginTop: 4 }}>
                    <Star size={12} fill="#FBBF24" color="#FBBF24" />
                    <strong>{p.rating}</strong>
                    <span>({p.reviewCount})</span>
                  </div>
                )}
                <div className="m-price-row" style={{ marginTop: 4 }}>
                  <span className="m-price-now">{p.price === 0 ? 'Free' : `₹${p.price}`}</span>
                  <span className="m-price-mrp">₹{p.mrp}</span>
                  {p.price > 0 && <span className="m-discount-pill">-{p.discountPct}%</span>}
                </div>
              </Link>
              <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                <Link
                  to={templatePath(p.slug)}
                  className="m-crimson-btn"
                  style={{ height: 32, fontSize: 11.5 }}
                >
                  Use template
                </Link>
                <Link
                  to={demoPath(p.slug)}
                  className="m-outline-pill"
                  style={{ height: 32, padding: '0 10px', fontSize: 11.5 }}
                >
                  Try live
                </Link>
              </div>
            </div>
          ))}
        </div>
        )}

        {/* 4-Item Value Strip */}
        <div className="m-value-strip">
          <div className="m-value-box">
            <span>📱</span>
            <strong>Made for phones</strong>
            <span>Silky-smooth on every screen</span>
          </div>
          <div className="m-value-box">
            <span>🔒</span>
            <strong>One private link</strong>
            <span>Hidden from Google search</span>
          </div>
          <div className="m-value-box">
            <span>✨</span>
            <strong>Fully yours</strong>
            <span>Your photos, notes &amp; theme</span>
          </div>
          <div className="m-value-box">
            <span>🏁</span>
            <strong>QR included</strong>
            <span>Print on gift tags anytime</span>
          </div>
        </div>

        <MohitFooter />
      </div>
    </div>
  );
};
