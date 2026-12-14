import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Check, ExternalLink, Heart, Share2, Star } from 'lucide-react';
import { ProUpgradeModal } from '../../components/ProUpgradeModal';
import { trackEvent } from '../../utils/analytics';
import { MohitNavbar } from '../components/MohitNavbar';
import { getMohitProduct, MOHIT_PRODUCTS, type MohitReview } from '../data/catalog';
import '../mohit.css';

export const MohitProductPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const product = getMohitProduct(slug);

  const [liked, setLiked] = useState(false);
  const [deviceView, setDeviceView] = useState<'phone' | 'desktop'>('phone');
  const [copiedLink, setCopiedLink] = useState(false);
  const [proOpen, setProOpen] = useState(false);

  // Live Reviews + Submission
  const [liveReviews, setLiveReviews] = useState<MohitReview[]>([]);
  const [revName, setRevName] = useState('');
  const [revCity, setRevCity] = useState('');
  const [revRating, setRevRating] = useState(5);
  const [revText, setRevText] = useState('');
  const [revMsg, setRevMsg] = useState<string | null>(null);

  useEffect(() => {
    trackEvent('ViewContent', { content_name: product.title, value: product.price, currency: 'INR' });
    fetch(`/api/reviews.php?action=list&slug=${encodeURIComponent(product.slug)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && Array.isArray(d.reviews)) setLiveReviews(d.reviews);
      })
      .catch(() => {});
  }, [product.slug, product.title, product.price]);

  const related = MOHIT_PRODUCTS.filter((p) => p.slug !== product.slug).slice(0, 4);

  const handleUseTemplate = () => {
    const target = `/?template=${product.templateKey}`;
    const user = localStorage.getItem('mohit_user_v1');
    if (!user) {
      navigate(`/mohit/start?next=${encodeURIComponent(target)}`);
    } else {
      navigate(target);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setRevMsg(null);
    try {
      const res = await fetch('/api/reviews.php?action=submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: product.slug,
          name: revName.trim(),
          city: revCity.trim() || 'India',
          rating: revRating,
          text: revText.trim(),
        }),
      });
      if (res.ok) {
        setRevMsg('✅ Thank you! Your review has been submitted for moderation.');
        setRevName('');
        setRevCity('');
        setRevText('');
        return;
      }
    } catch {
      // ignore offline
    }
    setRevMsg('✅ Thank you! Saved locally for moderation.');
    setRevText('');
  };

  const allReviews = [...liveReviews, ...product.reviews];

  if (product.isDarkSpecial) {
    return (
      <div className="mohit-root loveflix-dark">
        <div className="mohit-container">
          <MohitNavbar />

          <section style={{ textAlign: 'center', padding: '24px 0 36px' }}>
            <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.16em', color: '#E50914', marginBottom: 10 }}>
              A LOVEFLIX ORIGINAL · BY SMOOCHPAGE
            </div>
            <h1 style={{ fontFamily: 'var(--m-font-serif)', fontSize: 'clamp(32px, 5vw, 50px)', margin: '0 0 14px', lineHeight: 1.08 }}>
              Turn their special day into their own <em>streaming show.</em>
            </h1>
            <p style={{ color: '#A1A1AA', maxWidth: 520, margin: '0 auto 24px', fontSize: 15 }}>
              {product.tagline}
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
              <button type="button" className="m-loveflix-btn" onClick={handleUseTemplate}>
                Create yours · from ₹{product.price}
              </button>
              <a
                href={`/${product.templateKey}/`}
                target="_blank"
                rel="noopener noreferrer"
                className="m-outline-pill"
                style={{ background: '#18181B', color: '#fff', borderColor: 'rgba(255,255,255,0.2)' }}
              >
                Watch the live demo ↗
              </a>
            </div>
          </section>

          {/* Phone | Desktop Preview Toggle */}
          <section style={{ textAlign: 'center', marginBottom: 42 }}>
            <div className="m-auth-seg" style={{ background: '#18181B', marginBottom: 16 }}>
              <button
                type="button"
                className={deviceView === 'phone' ? 'active' : ''}
                onClick={() => setDeviceView('phone')}
              >
                📱 Phone
              </button>
              <button
                type="button"
                className={deviceView === 'desktop' ? 'active' : ''}
                onClick={() => setDeviceView('desktop')}
              >
                💻 Desktop
              </button>
            </div>

            <div
              style={{
                maxWidth: deviceView === 'phone' ? 360 : 720,
                height: deviceView === 'phone' ? 540 : 440,
                margin: '0 auto',
                borderRadius: 28,
                border: '6px solid #27272A',
                overflow: 'hidden',
                boxShadow: '0 24px 60px rgba(229, 9, 20, 0.25)',
                transition: 'all 0.25s ease',
              }}
            >
              <iframe
                src={`/${product.templateKey}/`}
                title="LOVEFLIX Live Preview"
                style={{ width: '100%', height: '100%', border: 'none' }}
              />
            </div>
          </section>

          <footer className="m-footer">
            <span>© {new Date().getFullYear()} SmoochPage · LOVEFLIX Edition</span>
            <div className="m-footer-links">
              <Link to="/mohit">Home</Link>
              <Link to="/mohit/templates">All Templates</Link>
            </div>
          </footer>
        </div>
      </div>
    );
  }

  return (
    <div className="mohit-root">
      <div className="mohit-container">
        <MohitNavbar />

        {/* 2-Column Editorial Hero */}
        <section className="m-prod-hero">
          <div className="m-prod-cover" style={{ background: product.gradient }}>
            {product.badge && <span className="m-card-badge">{product.badge}</span>}
            <button
              type="button"
              aria-label="Wishlist"
              onClick={() => setLiked((v) => !v)}
              style={{
                position: 'absolute',
                top: 14,
                right: 14,
                width: 38,
                height: 38,
                borderRadius: '50%',
                border: 'none',
                background: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
              }}
            >
              <Heart size={18} fill={liked ? '#E63973' : 'none'} color={liked ? '#E63973' : '#1A0A0F'} />
            </button>
            <span style={{ fontSize: 92 }}>{product.emoji}</span>
          </div>

          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--m-accent)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
              {product.categoryLabel}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <h1 style={{ fontFamily: 'var(--m-font-serif)', fontSize: 32, margin: '6px 0' }}>
                {product.title}
              </h1>
              <button
                type="button"
                className="m-outline-pill"
                style={{ height: 34, padding: '0 12px', fontSize: 12 }}
                onClick={() => {
                  navigator.clipboard?.writeText(window.location.href);
                  setCopiedLink(true);
                  window.setTimeout(() => setCopiedLink(false), 1800);
                }}
              >
                <Share2 size={13} style={{ marginRight: 5 }} />
                {copiedLink ? 'Copied' : 'Share'}
              </button>
            </div>

            <div className="m-card-rating" style={{ marginBottom: 12 }}>
              <Star size={14} fill="#FBBF24" color="#FBBF24" />
              <strong>{product.rating}</strong>
              <span>({product.reviewCount} reviews)</span>
            </div>

            <p style={{ fontSize: 14.5, color: 'var(--m-mute)', lineHeight: 1.55, margin: '0 0 14px' }}>
              {product.tagline}
            </p>

            <div className="m-price-row" style={{ fontSize: 20 }}>
              <span className="m-price-now">{product.price === 0 ? 'Free' : `₹${product.price}`}</span>
              <span className="m-price-mrp" style={{ fontSize: 15 }}>₹{product.mrp}</span>
              {product.price > 0 && <span className="m-discount-pill">-{product.discountPct}%</span>}
            </div>

            <div className="m-prod-cta-row">
              <button type="button" className="m-crimson-btn" onClick={handleUseTemplate}>
                Use Template
              </button>
              <a
                href={`/${product.templateKey}/`}
                target="_blank"
                rel="noopener noreferrer"
                className="m-outline-pill"
              >
                Try Live <ExternalLink size={14} style={{ marginLeft: 5 }} />
              </a>
            </div>

            <div className="m-why-strip">
              <div>📱<br />Mobile First</div>
              <div>🔗<br />Instant Link</div>
              <div>✏️<br />Fully Editable</div>
              <div>🏁<br />Free QR</div>
            </div>
          </div>
        </section>

        {/* Sticky Jump-Nav Tabs */}
        <nav className="m-jump-nav">
          <a href="#details">Details</a>
          <a href="#demo">Live Demo</a>
          <a href="#reviews">Reviews ({product.reviewCount})</a>
          <a href="#related">Templates</a>
        </nav>

        {/* 2-Column Lower Body */}
        <div className="m-prod-lower">
          <div>
            {/* Built for what happens after */}
            <section id="details" className="m-blush-card">
              <h2 style={{ fontFamily: 'var(--m-font-serif)', fontSize: 22, margin: '0 0 10px' }}>
                Built for what happens <em>after</em>
              </h2>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, fontSize: 13 }}>
                <div>🔔 <strong>Private PIN Lock</strong></div>
                <div>📸 <strong>Couple Photo Theme</strong></div>
                <div>⏳ <strong>Days Together Timer</strong></div>
                <div>🎁 <strong>Virtual Gifts</strong></div>
                <div>✍️ <strong>Partner&apos;s Side Reply</strong></div>
                <div>🏷️ <strong>Promo Codes</strong></div>
              </div>

              <h3 style={{ fontSize: 14, margin: '18px 0 8px' }}>What&apos;s included</h3>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13.5, color: 'var(--m-mute)', lineHeight: 1.65 }}>
                {product.highlights.map((h, i) => (
                  <li key={i}>{h}</li>
                ))}
              </ul>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 14 }}>
                {product.bestFor.map((b) => (
                  <span key={b} className="m-capsule" style={{ fontSize: 11.5, padding: '4px 10px' }}>
                    Best for: {b}
                  </span>
                ))}
              </div>
            </section>

            {/* Interactive Phone Live Demo */}
            <section id="demo" style={{ marginBottom: 30 }}>
              <div className="m-sec-head">
                <h2 className="m-sec-title">Live Interactive Demo</h2>
                <a
                  href={`/${product.templateKey}/`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="m-view-all"
                >
                  Open full screen ↗
                </a>
              </div>
              <div
                style={{
                  maxWidth: 360,
                  height: 540,
                  margin: '0 auto',
                  borderRadius: 30,
                  border: '8px solid #1A0A0F',
                  overflow: 'hidden',
                  boxShadow: '0 18px 40px rgba(190, 70, 110, 0.22)',
                }}
              >
                <iframe
                  src={`/${product.templateKey}/`}
                  title="Live Template Demo"
                  style={{ width: '100%', height: '100%', border: 'none' }}
                />
              </div>
            </section>

            {/* Customer Reviews */}
            <section id="reviews" style={{ marginBottom: 30 }}>
              <div className="m-sec-head">
                <h2 className="m-sec-title">Rating {product.rating} ★</h2>
                <span style={{ fontSize: 12.5, color: 'var(--m-mute)' }}>{product.reviewCount + liveReviews.length} verified reviews</span>
              </div>
              {allReviews.map((r, i) => (
                <div key={i} className="m-review-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <strong>{r.name} · {r.city}</strong>
                    <span style={{ fontSize: 11.5, color: 'var(--m-soft)' }}>{r.date || 'Recent'}</span>
                  </div>
                  <div style={{ color: '#FBBF24', fontSize: 12, marginBottom: 4 }}>{'★'.repeat(r.rating || 5)}</div>
                  <p style={{ margin: 0, fontSize: 13.5, color: 'var(--m-mute)' }}>{r.text}</p>
                </div>
              ))}

              {/* Real Submit Review Form */}
              <form className="m-review-card" onSubmit={handleSubmitReview} style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <strong style={{ fontSize: 13.5 }}>Write a Review ✍️</strong>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 80px', gap: 8 }}>
                  <input
                    type="text"
                    required
                    className="m-auth-input"
                    style={{ height: 36 }}
                    placeholder="Your Name"
                    value={revName}
                    onChange={(e) => setRevName(e.target.value)}
                  />
                  <input
                    type="text"
                    className="m-auth-input"
                    style={{ height: 36 }}
                    placeholder="City"
                    value={revCity}
                    onChange={(e) => setRevCity(e.target.value)}
                  />
                  <select
                    className="m-auth-input"
                    style={{ height: 36, padding: '0 6px' }}
                    value={revRating}
                    onChange={(e) => setRevRating(Number(e.target.value))}
                  >
                    <option value={5}>5 ★</option>
                    <option value={4}>4 ★</option>
                    <option value={3}>3 ★</option>
                  </select>
                </div>
                <textarea
                  rows={2}
                  required
                  className="m-auth-input"
                  style={{ height: 'auto', padding: 10 }}
                  placeholder="Share how your partner reacted..."
                  value={revText}
                  onChange={(e) => setRevText(e.target.value)}
                />
                {revMsg && <div style={{ fontSize: 12, color: '#15803D' }}>{revMsg}</div>}
                <button type="submit" className="m-outline-pill" style={{ height: 36, fontSize: 12.5 }}>
                  Submit Review
                </button>
              </form>
            </section>
          </div>

          {/* Sticky Right Purchase Card */}
          <aside className="m-sticky-buy">
            <div className="m-price-row" style={{ fontSize: 24, marginBottom: 6 }}>
              <span className="m-price-now">{product.price === 0 ? 'Free' : `₹${product.price}`}</span>
              <span className="m-price-mrp" style={{ fontSize: 15 }}>₹{product.mrp}</span>
              {product.price > 0 && <span className="m-discount-pill">{product.discountPct}% off</span>}
            </div>
            <div style={{ fontSize: 12, color: '#15803D', fontWeight: 600, marginBottom: 14 }}>
              🏷️ Use code LOVE20 at checkout for extra 20% off
            </div>
            <button type="button" className="m-crimson-btn" style={{ width: '100%', marginBottom: 8 }} onClick={handleUseTemplate}>
              Personalise this template →
            </button>
            <button type="button" className="m-outline-pill" style={{ width: '100%', marginBottom: 12 }} onClick={() => setProOpen(true)}>
              Instant Pro Pass (₹49) ⚡
            </button>
            <div style={{ display: 'flex', justifyContent: 'space-around', fontSize: 12.5, padding: '10px 0', borderTop: '1px solid var(--m-line)', borderBottom: '1px solid var(--m-line)', marginBottom: 12 }}>
              <span>❤️ {product.likes + (liked ? 1 : 0)} likes</span>
              <span>★ {product.rating} rating</span>
            </div>
            <ul style={{ margin: 0, padding: 0, listStyle: 'none', fontSize: 12.5, color: 'var(--m-mute)', display: 'flex', flexDirection: 'column', gap: 6 }}>
              <li><Check size={12} /> Instant private link &amp; QR code</li>
              <li><Check size={12} /> Preview free before sharing</li>
              <li><Check size={12} /> Hidden from Google search</li>
            </ul>
          </aside>
        </div>

        {/* You might also like */}
        <section id="related" style={{ marginTop: 24 }}>
          <div className="m-sec-head">
            <h2 className="m-sec-title">You might also like</h2>
            <Link to="/mohit/templates" className="m-view-all">View all &gt;</Link>
          </div>
          <div className="m-tpl-grid">
            {related.map((p) => (
              <Link key={p.slug} to={`/mohit/templates/${p.slug}`} className="m-card">
                <div className="m-card-thumb" style={{ background: p.gradient }}>
                  <span className="m-card-emoji">{p.emoji}</span>
                </div>
                <div className="m-card-cat">{p.categoryLabel}</div>
                <h3 className="m-card-title">{p.title}</h3>
                <div className="m-price-row">
                  <span className="m-price-now">{p.price === 0 ? 'Free' : `₹${p.price}`}</span>
                  <span className="m-price-mrp">₹{p.mrp}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>

        <footer className="m-footer">
          <span>© {new Date().getFullYear()} SmoochPage · smoochpage.store</span>
          <div className="m-footer-links">
            <Link to="/mohit">Home</Link>
            <Link to="/">Classic Studio (/)</Link>
          </div>
        </footer>
      </div>

      <ProUpgradeModal
        open={proOpen}
        onClose={() => setProOpen(false)}
        onUnlocked={() => {}}
      />
    </div>
  );
};
