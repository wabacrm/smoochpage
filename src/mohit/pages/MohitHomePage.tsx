import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronRight, Star } from 'lucide-react';
import { PageSkeleton } from '../../components/PageSkeleton';
import { usePageReady } from '../../hooks/usePageReady';
import { MohitFooter } from '../components/MohitFooter';
import { MohitNavbar } from '../components/MohitNavbar';
import { useCatalog } from '../data/catalog';
import '../mohit.css';
import { ROUTES, templatesCategoryPath, templatePath } from '../../routes';

const HERO_SLIDES = [
  {
    eyebrow: 'MAKE THEIR DAY',
    title: 'Birthday ',
    italic: 'Surprises',
    sub: 'Create a beautiful, personalized digital gift in minutes.',
    to: templatesCategoryPath('birthday'),
    bg: 'linear-gradient(135deg, #E84A7F 0%, #C8385A 100%)',
    bgImage: '/hero-birthday.jpg',
    color: '#FFFFFF',
    emoji: '🎂',
  },
  {
    eyebrow: 'ELEGANT & TIMELESS',
    title: 'Festive & ',
    italic: 'Celebrations',
    sub: 'Craft interactive Diwali diyas, bestie boxes & cards for your special day.',
    to: templatesCategoryPath('festive'),
    bg: 'linear-gradient(135deg, #4B2C5E 0%, #2D1B3D 100%)',
    bgImage: '/hero-festive.jpg',
    color: '#FFFFFF',
    emoji: '🪔',
  },
  {
    eyebrow: 'PURE ROMANCE & LOVE',
    title: 'Your Story, ',
    italic: 'Your Surprise',
    sub: 'Turn your cherished memories and photos into a digital forever.',
    to: templatesCategoryPath('romance'),
    bg: 'linear-gradient(135deg, #2D0B16 0%, #6A1B33 100%)',
    bgImage: '/hero-romance.jpg',
    color: '#FFFFFF',
    emoji: '💌',
  },
];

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
  const ready = usePageReady(220);
  const { products, source: catalogSource, error: catalogError, reload: reloadCatalog } = useCatalog();
  const [slide, setSlide] = useState(0);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSlide((s) => (s + 1) % HERO_SLIDES.length);
    }, 4800);
    return () => {
      window.clearInterval(timer);
    };
  }, []);

  if (!ready) return <PageSkeleton variant="home" />;

  return (
    <div className="mohit-root m-fade-in">
      <div className="mohit-container">
        <MohitNavbar />

        {/* 1. Hero Carousel */}
        <div className="m-hero-carousel">
          <div className="m-hero-track" style={{ transform: `translateX(-${slide * 100}%)` }}>
            {HERO_SLIDES.map((s, idx) => (
              <div
                key={idx}
                className="m-hero-slide"
                style={{ background: s.bg, color: s.color }}
              >
                {s.bgImage && (
                  <>
                    <img
                      src={s.bgImage}
                      alt=""
                      className="m-hero-bg-img"
                      loading={idx === 0 ? 'eager' : 'lazy'}
                      decoding="async"
                    />
                    <div className="m-hero-scrim" aria-hidden="true" />
                  </>
                )}
                <div className="m-hero-content">
                  <div className="m-hero-eyebrow">{s.eyebrow}</div>
                  <h1 className="m-hero-title">
                    {s.title}
                    <em>{s.italic}</em>
                  </h1>
                  <p className="m-hero-sub">{s.sub}</p>
                  <Link to={s.to} className="m-white-cta">
                    <span>Create Now</span>
                    <ChevronRight size={15} />
                  </Link>
                </div>
                {!s.bgImage && <div className="m-hero-visual">{s.emoji}</div>}
              </div>
            ))}
          </div>
        </div>

        <div className="m-dots" role="tablist" aria-label="Hero slides">
          {HERO_SLIDES.map((_, idx) => (
            <button
              key={idx}
              type="button"
              className={`m-dot ${slide === idx ? 'active' : ''}`}
              aria-label={`Slide ${idx + 1}`}
              onClick={() => setSlide(idx)}
            />
          ))}
        </div>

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

        {/* 2b. Independent 3D Bouquet Studio Entry */}
        <Link
          to={ROUTES.bouquet}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
            padding: '18px 22px',
            borderRadius: 22,
            background: 'linear-gradient(135deg, #1D223B 0%, #2E355B 100%)',
            color: '#FFFFFF',
            textDecoration: 'none',
            marginBottom: 32,
            boxShadow: '0 14px 32px rgba(29, 34, 59, 0.16)',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ minWidth: 0, flex: '1 1 240px' }}>
            <span style={{ display: 'inline-block', fontSize: 10.5, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#E4A5B5', marginBottom: 4 }}>
              NEW · 3D BOUQUET STUDIO
            </span>
            <h3 style={{ margin: '0 0 4px', fontSize: 20, fontWeight: 800, color: '#FFFFFF' }}>
              Build a Custom 3D Flower Bouquet
            </h3>
            <p style={{ margin: 0, fontSize: 13, color: 'rgba(255,255,255,0.78)' }}>
              Pick every bloom, wrap &amp; secret flower note — ₹1 per piece.
            </p>
          </div>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: '#E4A5B5',
              color: '#1D223B',
              fontSize: 13,
              fontWeight: 800,
              padding: '10px 18px',
              borderRadius: 9999,
              flexShrink: 0,
            }}
          >
            <span>Make a Bouquet</span>
            <ChevronRight size={15} />
          </span>
        </Link>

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
          {products.map((p) => (
            <Link key={p.slug} to={templatePath(p.slug)} className="m-card">
              <div
                className={`m-card-thumb ${p.isDarkSpecial ? 'dark-special' : ''}`}
                style={{ background: p.gradient }}
              >
                {p.badge && <span className="m-card-badge">{p.badge}</span>}
                <span className="m-card-emoji">{p.emoji}</span>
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
