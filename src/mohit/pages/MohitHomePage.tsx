import { TemplateIcon } from '../components/TemplateIcon';
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronRight, Heart, Search, Sparkles, Star, Users } from 'lucide-react';
import { PageSkeleton } from '../../components/PageSkeleton';
import { BouquetHomeHero } from '../components/BouquetHomeHero';
import { FlipbookHomeSection } from '../components/FlipbookHomeSection';
import { MidnightHomeHero } from '../components/MidnightHomeHero';
import { MohitFooter } from '../components/MohitFooter';
import { MohitNavbar } from '../components/MohitNavbar';
import { useCatalog } from '../data/catalog';
import '../mohit.css';
import { ROUTES, templatesCategoryPath, templatePath } from '../../routes';

const FAQS = [
  {
    q: 'What is SmoochPage?',
    a: 'SmoochPage lets you build personalized interactive gift pages—complete with mini-games, Polaroids, timers, and heartfelt notes—shared via one private link.',
  },
  {
    q: 'How do SmoochPage digital gift pages work?',
    a: 'Pick a template, customize names, photos, and your message, preview it live on your phone, and share the generated link or QR code via WhatsApp.',
  },
  {
    q: 'Can I preview my surprise before publishing?',
    a: 'Yes! Every template includes a live interactive preview so you can test the entire experience before sharing.',
  },
  {
    q: 'What occasions does SmoochPage support?',
    a: 'Birthdays, proposals, anniversaries, apologies (Sorry), long-distance Miss You, Best Friend boxes, and Indian festivals like Diwali.',
  },
];

export const MohitHomePage: React.FC = () => {
  const { products, loading: catalogLoading, source: catalogSource, error: catalogError, reload: reloadCatalog } = useCatalog();
  const ready = !catalogLoading || catalogSource !== 'fallback';
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  if (!ready) return <PageSkeleton variant="home" />;

  return (
    <div className="mohit-root m-fade-in">
      <div className="mohit-container">
        <MohitNavbar />
        <MidnightHomeHero />

        {/* 1. Intent-led discovery */}
        <section className="m-discovery-panel" aria-labelledby="discovery-title">
          <div className="m-hero-eyebrow">MAKE IT PERSONAL</div>
          <h1 id="discovery-title" className="m-discovery-title">What do you want to make them feel?</h1>
          <p className="m-discovery-lead">Choose a moment and we’ll show you the right interactive surprise. Personalize and preview it free.</p>
          <div className="m-discovery-search" role="search">
            <Search size={17} aria-hidden="true" /><span>Find a birthday, love or friendship surprise</span>
            <Link to={ROUTES.templates} aria-label="Browse all templates"><ChevronRight size={17} /></Link>
          </div>
          <div className="m-discovery-grid">
            <Link to={templatesCategoryPath('birthday')} className="m-discovery-choice is-pink"><span className="m-discovery-icon">🎂</span><span><strong>Celebrate a birthday</strong><small>Make their day unforgettable</small></span><ChevronRight size={16} /></Link>
            <Link to={templatesCategoryPath('romance')} className="m-discovery-choice is-lavender"><Heart size={20} /><span><strong>Say I love you</strong><small>Turn memories into a keepsake</small></span><ChevronRight size={16} /></Link>
            <Link to={templatesCategoryPath('friendship')} className="m-discovery-choice is-blue"><Users size={20} /><span><strong>Make a friend smile</strong><small>Bestie boxes and surprises</small></span><ChevronRight size={16} /></Link>
            <Link to={templatesCategoryPath('apology')} className="m-discovery-choice is-warm"><Sparkles size={20} /><span><strong>Send a little love</strong><small>Sorry, thank you and just because</small></span><ChevronRight size={16} /></Link>
          </div>
          <Link to={ROUTES.templates} className="m-discovery-all">I’m exploring — show me all templates <ChevronRight size={15} /></Link>
        </section>

        {/* 2. Explore Bento */}
        <div className="m-sec-head">
          <h2 className="m-sec-title">Explore</h2>
        </div>
        <div className="m-explore-grid">
          <Link to={templatesCategoryPath('birthday')} className="m-bento-card pink">
            <div>
              <h3 className="m-bento-title">Birthdays</h3>
              <p className="m-bento-sub">Make their day extra special</p>
              <span className="m-circle-arrow" style={{ color: '#E63973' }}>
                <ChevronRight size={17} />
              </span>
            </div>
            <div className="m-bento-emoji">🎂</div>
          </Link>

          <Link to={templatesCategoryPath('romance')} className="m-bento-card lavender">
            <div>
              <h3 className="m-bento-title">Love &amp; Keepsakes</h3>
              <p className="m-bento-sub">Beautiful surprises for every moment</p>
              <span className="m-circle-arrow" style={{ color: '#7B2CBF' }}>
                <ChevronRight size={17} />
              </span>
            </div>
            <div className="m-bento-emoji">💌</div>
          </Link>
        </div>

        <FlipbookHomeSection />

        {/* 2b. 3D Bouquet studio entry */}
        <BouquetHomeHero />

        {/* 3. Pick a Template */}
        <div className="m-sec-head">
          <h2 className="m-sec-title">Pick a Template</h2>
          <Link to={ROUTES.templates} className="m-view-all">
            View all &gt;
          </Link>
        </div>

        {catalogSource === 'fallback' && catalogError && (
          <div style={{ fontSize: 12, color: 'var(--m-mute)', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 10 }}>
            <span>Showing offline catalog defaults.</span>
            <button type="button" onClick={reloadCatalog} style={{ background: 'none', border: 'none', color: '#8E2F43', textDecoration: 'underline', cursor: 'pointer', padding: 0, fontSize: 12 }}>
              Retry live catalog
            </button>
          </div>
        )}

        <div className="m-tpl-grid">
          {products.slice(0, 8).map((p) => (
            <Link key={p.slug} to={templatePath(p.slug)} className="m-card">
              <div
                className={`m-card-thumb ${p.isDarkSpecial ? 'dark-special' : ''}`}
                style={{ background: p.gradient }}
              >
                {p.badge && <span className="m-card-badge">{p.badge}</span>}
                <TemplateIcon product={p}/>
              </div>
              <div className="m-card-cat">{p.categoryLabel}</div>
              <h3 className="m-card-title">{p.title}</h3>
              {catalogSource === 'live' && p.reviewCount > 0 && (
                <div className="m-card-rating">
                  <Star size={12} fill="#FBBF24" color="#FBBF24" />
                  <strong>{p.rating}</strong>
                  <span>({p.reviewCount})</span>
                </div>
              )}
              <div className="m-price-row">
                <span className="m-price-now">{p.price === 0 ? 'Free' : `₹${p.price}`}</span>
                <span className="m-price-mrp">₹{p.mrp}</span>
                {p.price > 0 && <span className="m-discount-pill">-{p.discountPct}%</span>}
              </div>
            </Link>
          ))}
        </div>
        {products.length > 8 && <Link to={ROUTES.templates} className="m-home-all-templates">See all {products.length} templates <ChevronRight size={17} /></Link>}

        {/* 4. FAQ */}
        <div className="m-sec-head">
          <h2 className="m-sec-title">Frequently Asked Questions</h2>
        </div>
        <div className="m-faq-list">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={idx} className="m-faq-item">
                <button
                  type="button"
                  className="m-faq-q"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    size={16}
                    style={{
                      transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                      transition: 'transform 0.2s ease',
                    }}
                  />
                </button>
                {isOpen && <div className="m-faq-a">{item.a}</div>}
              </div>
            );
          })}
        </div>

        {/* 5. Universal Editorial Footer */}
        <MohitFooter />
      </div>
    </div>
  );
};
