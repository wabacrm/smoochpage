import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  CalendarHeart,
  Check,
  ExternalLink,
  Heart,
  Link2,
  Lock,
  Pencil,
  QrCode,
  Share2,
  Smartphone,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { PageSkeleton } from '../../components/PageSkeleton';
import { ProUpgradeModal } from '../../components/ProUpgradeModal';
import { triggerNavigationPulse } from '../../components/RouteProgressBar';
import { usePageReady } from '../../hooks/usePageReady';
import { useAuth } from '../../lib/auth';
import { trackEvent } from '../../utils/analytics';
import { computeSubscriptionDiscountPreview, refreshUserEntitlements, useEntitlements } from '../../utils/payment';
import { MohitFooter } from '../components/MohitFooter';
import { MohitNavbar } from '../components/MohitNavbar';
import { getMohitProduct, useCatalog, type MohitReview } from '../data/catalog';
import '../mohit.css';
import { ROUTES, templatePath, demoPath, createPath, authPath } from '../../routes';
import { PackageDemo, PackageDetails, PackageHeroMedia, PackageScreens } from '../../templates/packages/PackageProductSections';
import { TemplateLivePreview } from '../components/TemplateLivePreview';

export const MohitProductPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { products } = useCatalog();
  const product = getMohitProduct(slug, products);
  const ready = usePageReady(200, product.slug);
  const entitlements = useEntitlements();
  const ownsProduct = Boolean(
    entitlements.owned_templates?.some(
      (t) => t.template_slug === product.slug || t.template_key === product.templateKey
    )
  );
  const subPreview =
    product.price > 0
      ? computeSubscriptionDiscountPreview(product.price, entitlements.subscription)
      : null;

  const [liked, setLiked] = useState(false);
  const [deviceView, setDeviceView] = useState<'phone' | 'desktop'>('phone');
  const [copiedLink, setCopiedLink] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [proOpen, setProOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'screenshots' | 'demo' | 'reviews' | 'related'>('overview');
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [showStickyCta, setShowStickyCta] = useState(false);
  const [activeShot, setActiveShot] = useState<number | null>(null);
  const [creatingNav, setCreatingNav] = useState(false);
  const heroCtaRef = useRef<HTMLDivElement | null>(null);

  // Live Reviews + Submission
  const [liveReviews, setLiveReviews] = useState<MohitReview[]>([]);
  const [revName, setRevName] = useState('');
  const [revCity, setRevCity] = useState('');
  const [revRating, setRevRating] = useState(5);
  const [revText, setRevText] = useState('');
  const [revSubmitting, setRevSubmitting] = useState(false);
  const [revMsg, setRevMsg] = useState<{ text: string; ok: boolean } | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    setReviewsLoading(true);
    setActiveTab('overview');
    setShowStickyCta(false);
    setShowReviewForm(false);
    setRevMsg(null);
    setCopiedLink(false);
    setShareOpen(false);
    setActiveShot(null);
    setCreatingNav(false);
    trackEvent('ViewContent', { content_name: product.title, value: product.price, currency: 'INR' });
    let cancelled = false;
    fetch(`/api/reviews.php?action=list&slug=${encodeURIComponent(product.slug)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled) {
          setLiveReviews(d && Array.isArray(d.reviews) ? d.reviews : []);
        }
      })
      .catch(() => {
        if (!cancelled) setLiveReviews([]);
      })
      .finally(() => {
        if (!cancelled) setReviewsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [product.slug, product.title, product.price]);

  // Show mobile bottom sticky CTA only after scrolling below the hero pricing/CTA block
  useEffect(() => {
    if (!ready) return;
    const target = heroCtaRef.current;
    if (!target) return;

    const updateFromRect = () => {
      setShowStickyCta(target.getBoundingClientRect().bottom <= 10);
    };

    let obs: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      obs = new IntersectionObserver(
        () => {
          updateFromRect();
        },
        { threshold: 0 }
      );
      obs.observe(target);
    }

    window.addEventListener('scroll', updateFromRect, { passive: true });
    window.addEventListener('resize', updateFromRect, { passive: true });
    updateFromRect();
    return () => {
      obs?.disconnect();
      window.removeEventListener('scroll', updateFromRect);
      window.removeEventListener('resize', updateFromRect);
    };
  }, [ready, product.slug, product.isDarkSpecial]);

  // rAF-throttled scroll-spy to highlight the active jump-nav tab cleanly without flicker
  useEffect(() => {
    if (!ready) return;
    const sections: { id: string; tab: 'overview' | 'screenshots' | 'demo' | 'reviews' | 'related' }[] = [
      { id: 'details', tab: 'overview' },
      { id: 'screenshots', tab: 'screenshots' },
      { id: 'demo', tab: 'demo' },
      { id: 'reviews', tab: 'reviews' },
      { id: 'related', tab: 'related' },
    ];
    let rafId: number | null = null;
    const computeActive = () => {
      rafId = null;
      const atBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 40;
      if (atBottom) {
        setActiveTab((prev) => (prev === 'related' ? prev : 'related'));
        return;
      }
      const offset = 120;
      let current: 'overview' | 'screenshots' | 'demo' | 'reviews' | 'related' = 'overview';
      for (const s of sections) {
        const el = document.getElementById(s.id);
        if (el) {
          const top = el.getBoundingClientRect().top;
          if (top <= offset) current = s.tab;
        }
      }
      setActiveTab((prev) => (prev === current ? prev : current));
    };
    const onScroll = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(computeActive);
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [ready, product.slug]);

  const related = products.filter((p) => p.slug !== product.slug).slice(0, 4);
  const { user } = useAuth();

  const screenshotSlides =
    product.screenshots && product.screenshots.length > 0
      ? product.screenshots.map((s) => ({
          step: s.step,
          emoji: product.emoji,
          title: s.title,
          caption: s.caption,
          detail: s.caption,
          label: s.label,
          sub: s.sub,
          src: s.src,
        }))
      : [
          {
            step: '01 · Reveal',
            emoji: '💌',
            title: 'Wax-Seal Envelope',
            caption: 'Tap to break the seal & unlock the surprise.',
            detail: 'Recipients open a private, animated envelope with an optional secret PIN lock.',
            label: 'Opening Screen',
            sub: 'Animated seal + PIN lock',
            src: undefined as string | undefined,
          },
          {
            step: '02 · Experience',
            emoji: product.emoji,
            title: product.title,
            caption: product.highlights[0] || 'Interactive moment built for phones.',
            detail: product.highlights[0] || product.tagline,
            label: 'Interactive Scene',
            sub: 'Tap-to-play moment',
            src: undefined as string | undefined,
          },
          {
            step: '03 · Keepsake',
            emoji: '📝',
            title: 'Personal Note & Photo',
            caption: product.highlights[1] || 'Handwritten note paired with your memory.',
            detail: product.highlights[1] || 'Customize names, message, photo colors, and Hinglish or English mode.',
            label: 'Message & Memory',
            sub: 'Custom photo + note',
            src: undefined as string | undefined,
          },
          {
            step: '04 · Share',
            emoji: '🔗',
            title: 'Private Link & QR',
            caption: product.highlights[2] || 'One link ready to share on WhatsApp.',
            detail: product.highlights[2] || 'Hidden from Google search and accessible permanently on any phone.',
            label: 'Instant Delivery',
            sub: 'Link + QR code',
            src: undefined as string | undefined,
          },
        ];

  const handleUseTemplate = () => {
    setCreatingNav(true);
    triggerNavigationPulse();
    const backPath = templatePath(product.slug);
    const target = createPath(product.slug);
    if (!user) {
      navigate(authPath({ mode: 'start', next: target, back: backPath }));
    } else {
      navigate(target);
    }
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    try {
      await navigator.clipboard?.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore
    }
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `${product.title} — SmoochPage`,
          text: product.tagline,
          url: shareUrl,
        });
        return;
      } catch {
        // user dismissed or unsupported, show mini share sheet
      }
    }
    setShareOpen((v) => !v);
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (revSubmitting) return;
    if (!revName.trim() || !revText.trim()) {
      setRevMsg({ text: 'Please enter your name and review message.', ok: false });
      return;
    }
    setRevSubmitting(true);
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
      const data = await res.json().catch(() => null) as { error?: string } | null;
      if (res.ok) {
        setRevMsg({ text: 'Review submitted — it will appear once approved.', ok: true });
        setRevName('');
        setRevCity('');
        setRevRating(5);
        setRevText('');
        return;
      }
      setRevMsg({
        text: data?.error || 'Could not submit your review. Please try again.',
        ok: false,
      });
    } catch {
      setRevMsg({
        text: 'Network error — your review was not saved. Please check your connection and try again.',
        ok: false,
      });
    } finally {
      setRevSubmitting(false);
    }
  };

  const displayedReviews = liveReviews;
  const totalDisplayed = displayedReviews.length;
  const averageRating = totalDisplayed > 0
    ? Number((displayedReviews.reduce((acc, r) => acc + Math.max(1, Math.min(5, Number(r.rating) || 5)), 0) / totalDisplayed).toFixed(1))
    : 0;

  if (!ready) return <PageSkeleton variant="product" />;

  const ratingBars = [5, 4, 3, 2, 1].map((stars) => {
    const count = displayedReviews.filter((r) => Math.round(Number(r.rating) || 5) === stars).length;
    const pct = totalDisplayed > 0 ? Math.round((count / totalDisplayed) * 100) : 0;
    return { stars, pct };
  });

  if (product.isDarkSpecial && product.templateKey === 'loveos') {
    return (
      <div className="mohit-root loveflix-dark">
        <div className="mohit-container m-has-sticky-bar">
          <MohitNavbar />

          <section className="m-loveflix-hero">
            <div className="m-loveflix-eyebrow">A LOVEFLIX ORIGINAL · BY SMOOCHPAGE</div>
            <h1 className="m-editorial-h1" style={{ color: '#fff', fontSize: 'clamp(38px, 5.5vw, 56px)' }}>
              Turn their special day into their own <em>streaming show.</em>
            </h1>
            <p className="m-loveflix-sub">{product.tagline}</p>
            <div ref={heroCtaRef} className="m-loveflix-actions">
              <button type="button" className="m-loveflix-btn" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }} onClick={handleUseTemplate}>
                {creatingNav && <span className="m-btn-spinner" aria-hidden="true" />}
                <span>Create</span>
                <ArrowRight size={15} />
              </button>
              <a
                href={`/${product.templateKey}/`}
                target="_blank"
                rel="noopener noreferrer"
                className="m-outline-pill"
                style={{ background: '#18181B', color: '#fff', borderColor: 'rgba(255,255,255,0.2)' }}
              >
                Watch live demo <ExternalLink size={14} style={{ marginLeft: 6 }} />
              </a>
            </div>
          </section>

          <section style={{ textAlign: 'center', marginBottom: 48 }}>
            <div className="m-auth-seg" style={{ background: '#18181B', marginBottom: 18 }}>
              <button
                type="button"
                className={deviceView === 'phone' ? 'active' : ''}
                onClick={() => setDeviceView('phone')}
              >
                Phone
              </button>
              <button
                type="button"
                className={deviceView === 'desktop' ? 'active' : ''}
                onClick={() => setDeviceView('desktop')}
              >
                Desktop
              </button>
            </div>

            <div
              className="m-device-frame"
              style={{
                maxWidth: deviceView === 'phone' ? 360 : 760,
                height: deviceView === 'phone' ? 560 : 450,
                borderColor: '#27272A',
                boxShadow: '0 24px 70px rgba(229, 9, 20, 0.25)',
              }}
            >
              <iframe
                src={`/${product.templateKey}/`}
                title="LOVEFLIX Live Preview"
                style={{ width: '100%', height: '100%', border: 'none' }}
              />
            </div>
          </section>

          <MohitFooter />
        </div>

        {/* Sticky Mobile Bottom CTA — visible only when scrolled below pricing */}
        <div className={`m-mobile-sticky-bar dark ${showStickyCta ? 'is-visible' : ''}`} aria-hidden={!showStickyCta}>
          <div>
            <div className="m-sticky-price">
              <strong>₹{product.price}</strong>
              <span>₹{product.mrp}</span>
            </div>
            <div className="m-sticky-sub">Instant private link</div>
          </div>
          <button type="button" className="m-loveflix-btn" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }} onClick={handleUseTemplate}>
            {creatingNav && <span className="m-btn-spinner" aria-hidden="true" />}
            <span>Create</span>
            <ArrowRight size={15} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mohit-root">
      <div className="mohit-container m-has-sticky-bar">
        <MohitNavbar />

        {/* Breadcrumb */}
        <nav className="m-breadcrumb" aria-label="Breadcrumb">
          <Link to={ROUTES.home}>Home</Link>
          <span>/</span>
          <Link to={ROUTES.templates}>Templates</Link>
          <span>/</span>
          <span>{product.title}</span>
        </nav>

        {/* 2-Column Editorial Hero */}
        <section className="m-prod-hero">
          <div className="m-prod-stage" style={{ background: product.gradient }}>
            {product.badge && <span className="m-stage-tag">{product.badge}</span>}
            <button
              type="button"
              aria-label="Save to wishlist"
              className="m-stage-heart"
              onClick={() => setLiked((v) => !v)}
            >
              <Heart size={17} fill={liked ? '#C8385A' : 'none'} color={liked ? '#C8385A' : '#1A0A0F'} />
            </button>

            {/* Layered Editorial Card Preview (imported packages show their approved thumbnail) */}
            {product.pkg ? (
              <div style={{ width: '100%', padding: '18px 14px' }}>
                <PackageHeroMedia pkg={product.pkg} />
              </div>
            ) : (
            <div className="m-stage-mockup">
              <div className="m-mockup-back" />
              <div className="m-mockup-front">
                <div className="m-stage-emoji-badge" aria-hidden="true">{product.emoji}</div>
                <span className="m-mockup-kicker">{product.categoryLabel}</span>
                <div className="m-mockup-title">{product.title}</div>
                <div className="m-mockup-rule" />
                <div className="m-mockup-preview-pill">Interactive · Tap to Play</div>
              </div>
            </div>
            )}
          </div>

          <div className="m-prod-info">
            <div className="m-prod-kicker">{product.categoryLabel}</div>
            <div className="m-prod-title-row">
              <h1 className="m-editorial-h1">{product.title}</h1>
              <button
                type="button"
                className="m-share-icon-btn"
                aria-label="Share template"
                onClick={handleShare}
              >
                <Share2 size={15} />
                <span>{copiedLink ? 'Copied ✓' : 'Share'}</span>
              </button>
            </div>
            {shareOpen && (
              <div style={{ display: 'flex', gap: 8, marginTop: 8, marginBottom: 4 }}>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(`Check out ${product.title} on SmoochPage: ${window.location.href}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="m-outline-pill"
                  style={{ height: 32, padding: '0 12px', fontSize: 12, color: '#15803D', borderColor: '#BBF7D0' }}
                >
                  Share on WhatsApp
                </a>
                <button
                  type="button"
                  className="m-outline-pill"
                  style={{ height: 32, padding: '0 12px', fontSize: 12 }}
                  onClick={() => setShareOpen(false)}
                >
                  Close
                </button>
              </div>
            )}

            <div className="m-rating-inline">
              {totalDisplayed > 0 ? (
                <>
                  <div className="m-stars-row">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        size={13}
                        fill={s <= Math.round(averageRating) ? '#F59E0B' : 'none'}
                        color="#F59E0B"
                      />
                    ))}
                  </div>
                  <strong>{averageRating}</strong>
                  <span className="m-muted-dot">·</span>
                  <a href="#reviews" className="m-review-jump">
                    {totalDisplayed} verified {totalDisplayed === 1 ? 'review' : 'reviews'}
                  </a>
                </>
              ) : (
                <a href="#reviews" className="m-review-jump">
                  {reviewsLoading ? 'Loading reviews…' : 'No approved reviews yet · Write the first'}
                </a>
              )}
            </div>

            <p className="m-prod-tagline">{product.tagline}</p>

            <div className="m-prod-price-lockup">
              <span className="m-price-big">{product.price === 0 ? 'Free' : `₹${product.price}`}</span>
              <span className="m-price-mrp" style={{ fontSize: 15 }}>₹{product.mrp}</span>
              {product.price > 0 && (
                <span className="m-save-tag">Save {product.discountPct}%</span>
              )}
            </div>

            {product.price > 0 && ownsProduct && (
              <div style={{ fontSize: 13, color: '#15803D', fontWeight: 600, marginBottom: 12 }}>
                ✓ Owned permanently on your account
              </div>
            )}

            {product.price > 0 && !ownsProduct && entitlements.subscription && subPreview && (
              <div style={{ fontSize: 13, background: '#FFF5F8', border: '1px solid #F5D0DC', borderRadius: 10, padding: '8px 12px', marginBottom: 14, color: '#475569' }}>
                {subPreview.eligible ? (
                  <>
                    <strong style={{ color: '#8E2F43' }}>
                      Your {entitlements.subscription.name} Price: ₹{(subPreview.finalPaise / 100).toFixed(2)}
                    </strong>{' '}
                    (Save ₹{(subPreview.discountPaise / 100).toFixed(2)} · {entitlements.subscription.redemptions_remaining} discounted purchases left this cycle)
                  </>
                ) : subPreview.reason === 'redemptions_exhausted' ? (
                  <span>Monthly discounted purchases exhausted — normal catalog price (₹{product.price}) applies.</span>
                ) : subPreview.reason === 'cap_reached' ? (
                  <span>Monthly maximum discount cap reached — normal catalog price (₹{product.price}) applies.</span>
                ) : (
                  <span>Normal catalog price (₹{product.price}) applies.</span>
                )}
              </div>
            )}

            <div ref={heroCtaRef} className="m-prod-cta-row">
              <button
                type="button"
                className="m-crimson-btn"
                style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                onClick={handleUseTemplate}
              >
                {creatingNav && <span className="m-btn-spinner" aria-hidden="true" />}
                <span>Create</span>
                <ArrowRight size={16} />
              </button>
              <Link
                to={demoPath(product.slug)}
                className="m-outline-pill"
                onClick={() => triggerNavigationPulse()}
              >
                Preview Live <ExternalLink size={14} style={{ marginLeft: 6 }} />
              </Link>
            </div>

            {/* Clean Hairline Value Strip (Lucide Icons, Zero Emojis) */}
            <div className="m-why-hairline">
              <div>
                <Smartphone size={15} strokeWidth={1.6} />
                <span>Mobile First</span>
              </div>
              <div>
                <Link2 size={15} strokeWidth={1.6} />
                <span>Instant Link</span>
              </div>
              <div>
                <Pencil size={15} strokeWidth={1.6} />
                <span>Fully Editable</span>
              </div>
              <div>
                <QrCode size={15} strokeWidth={1.6} />
                <span>QR Included</span>
              </div>
            </div>
          </div>
        </section>

        {/* Refined Sticky Jump-Nav Tabs */}
        <nav className="m-jump-nav" aria-label="Product sections">
          {(
            [
              { id: 'overview', href: '#details', label: 'Overview' },
              { id: 'screenshots', href: '#screenshots', label: 'Screens' },
              { id: 'demo', href: '#demo', label: 'Demo' },
              { id: 'reviews', href: '#reviews', label: totalDisplayed > 0 ? `Reviews (${totalDisplayed})` : 'Reviews' },
              { id: 'related', href: '#related', label: 'Templates' },
            ] as const
          ).map((t) => (
            <a
              key={t.id}
              href={t.href}
              className={activeTab === t.id ? 'active' : ''}
              onClick={(e) => {
                e.preventDefault();
                setActiveTab(t.id);
                document.getElementById(t.href.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
            >
              {t.label}
            </a>
          ))}
        </nav>

        {/* 2-Column Lower Body */}
        <div className="m-prod-lower">
          <div>
            {/* Editorial Feature Grid (No AI-looking emoji boxes) */}
            {product.pkg ? (
              <PackageDetails pkg={product.pkg} bestFor={product.bestFor} />
            ) : (
            <section id="details" className="m-editorial-panel">
              <h2 className="m-editorial-h2">
                Designed for what happens <em>after</em> they open it
              </h2>
              <p className="m-panel-lead">
                Every detail is built to feel personal, private, and effortless on their phone.
              </p>

              <div className="m-feature-list">
                <div className="m-feature-item">
                  <Lock size={17} strokeWidth={1.6} />
                  <div>
                    <strong>Private PIN Lock</strong>
                    <span>Gate the envelope with a secret date or inside joke.</span>
                  </div>
                </div>
                <div className="m-feature-item">
                  <Sparkles size={17} strokeWidth={1.6} />
                  <div>
                    <strong>Couple Photo Theme</strong>
                    <span>Colors adapt automatically to your own photograph.</span>
                  </div>
                </div>
                <div className="m-feature-item">
                  <CalendarHeart size={17} strokeWidth={1.6} />
                  <div>
                    <strong>Days Together Timer</strong>
                    <span>Live counter + countdowns for your next milestone.</span>
                  </div>
                </div>
                <div className="m-feature-item">
                  <Bell size={17} strokeWidth={1.6} />
                  <div>
                    <strong>Partner&apos;s Side Reply</strong>
                    <span>They can write back privately right on the same link.</span>
                  </div>
                </div>
              </div>

              <div className="m-divider-line" />

              <h3 className="m-sub-cap">Included in this template</h3>
              <ul className="m-clean-ul">
                {product.highlights.map((h, i) => (
                  <li key={i}>
                    <Check size={14} strokeWidth={2.2} />
                    <span>{h}</span>
                  </li>
                ))}
              </ul>

              <div className="m-bestfor-row">
                <span className="m-bestfor-lbl">Ideal for</span>
                {product.bestFor.map((b) => (
                  <span key={b} className="m-hairline-tag">
                    {b}
                  </span>
                ))}
              </div>
            </section>
            )}

            {/* App-Store-Style Screenshots / Inside Preview Gallery */}
            <section id="screenshots" style={{ marginBottom: 40 }}>
              <div className="m-sec-head">
                <h2 className="m-editorial-h2" style={{ margin: 0 }}>Inside Screenshots</h2>
                <a
                  href="#demo"
                  className="m-view-all"
                  onClick={(e) => {
                    e.preventDefault();
                    setActiveTab('demo');
                    document.getElementById('demo')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                >
                  Try interactive ↓
                </a>
              </div>
              <p className="m-panel-lead" style={{ marginBottom: 14 }}>
                Swipe through the key moments your recipient unlocks on their phone.
              </p>
              {product.pkg ? (
                <PackageScreens pkg={product.pkg} />
              ) : (
              <div className="m-shots-strip">
                {screenshotSlides.map((s, idx) => (
                  <button
                    key={s.step}
                    type="button"
                    className="m-shot-card"
                    onClick={() => setActiveShot(idx)}
                  >
                    <div className="m-shot-phone" style={{ background: product.gradient }}>
                      <div className="m-shot-notch" aria-hidden="true" />
                      {s.src ? (
                        <img
                          src={s.src}
                          alt={s.title}
                          loading="lazy"
                          style={{
                            width: '100%',
                            height: '100%',
                            objectFit: 'cover',
                            objectPosition: 'top center',
                            display: 'block',
                          }}
                        />
                      ) : (
                        <div className="m-shot-surface">
                          <span className="m-shot-step">{s.step}</span>
                          <span className="m-shot-emoji" aria-hidden="true">{s.emoji}</span>
                          <strong className="m-shot-title">{s.title}</strong>
                          <span className="m-shot-caption">{s.caption}</span>
                        </div>
                      )}
                    </div>
                    <div className="m-shot-meta">
                      <strong>{s.label}</strong>
                      <span>{s.sub}</span>
                    </div>
                  </button>
                ))}
              </div>
              )}
            </section>

            {/* Interactive Phone Live Demo */}
            <section id="demo" style={{ marginBottom: 40 }}>
              <div className="m-sec-head">
                <h2 className="m-editorial-h2" style={{ margin: 0 }}>Interactive Phone Preview</h2>
                <Link
                  to={demoPath(product.slug)}
                  className="m-view-all"
                >
                  Open full screen ↗
                </Link>
              </div>
              <p className="m-panel-lead" style={{ marginBottom: 18 }}>
                Tap through the actual experience below before you create yours.
              </p>
              {product.pkg ? (
                <PackageDemo pkg={product.pkg} title={product.title} />
              ) : (
              <div className="m-device-frame" style={{ maxWidth: 360, height: 550, position: 'relative' }}>
                <TemplateLivePreview product={product} title={`${product.title} Live Preview`} />
              </div>
              )}
            </section>

            {/* Customer Reviews with Rating Breakdown */}
            <section id="reviews" style={{ marginBottom: 36 }}>
              <div className="m-sec-head">
                <h2 className="m-editorial-h2" style={{ margin: 0 }}>Verified Reviews</h2>
                <button
                  type="button"
                  className="m-text-action"
                  onClick={() => setShowReviewForm((v) => !v)}
                >
                  {showReviewForm ? 'Close form' : 'Write a review'}
                </button>
              </div>

              <div className="m-rating-summary">
                <div className="m-rating-big">
                  <strong>{totalDisplayed > 0 ? averageRating : '—'}</strong>
                  <span>
                    {totalDisplayed > 0
                      ? `out of 5 · ${totalDisplayed} verified ${totalDisplayed === 1 ? 'review' : 'reviews'}`
                      : 'No approved reviews yet'}
                  </span>
                </div>
                <div className="m-rating-bars">
                  {ratingBars.map((b) => (
                    <div key={b.stars} className="m-rbar-row">
                      <span>{b.stars}★</span>
                      <div className="m-rbar-track">
                        <div className="m-rbar-fill" style={{ width: `${b.pct}%` }} />
                      </div>
                      <span className="m-rbar-pct">{b.pct}%</span>
                    </div>
                  ))}
                </div>
              </div>

              {showReviewForm && (
                <form className="m-review-form" onSubmit={handleSubmitReview}>
                  <div className="m-rform-grid">
                    <input
                      type="text"
                      required
                      className="m-auth-input"
                      placeholder="Your name"
                      value={revName}
                      onChange={(e) => setRevName(e.target.value)}
                    />
                    <input
                      type="text"
                      className="m-auth-input"
                      placeholder="City"
                      value={revCity}
                      onChange={(e) => setRevCity(e.target.value)}
                    />
                    <select
                      className="m-auth-input"
                      aria-label="Rating"
                      value={revRating}
                      disabled={revSubmitting}
                      onChange={(e) => setRevRating(Number(e.target.value))}
                    >
                      <option value={5}>5 ★</option>
                      <option value={4}>4 ★</option>
                      <option value={3}>3 ★</option>
                      <option value={2}>2 ★</option>
                      <option value={1}>1 ★</option>
                    </select>
                  </div>
                  <textarea
                    rows={2}
                    required
                    className="m-auth-input"
                    aria-label="Review message"
                    disabled={revSubmitting}
                    style={{ height: 'auto', padding: '10px 12px' }}
                    placeholder="Share how your partner reacted..."
                    value={revText}
                    onChange={(e) => setRevText(e.target.value)}
                  />
                  {revMsg && (
                    <div
                      role={revMsg.ok ? 'status' : 'alert'}
                      style={{ fontSize: 12.5, color: revMsg.ok ? '#15803D' : '#B91C1C' }}
                    >
                      {revMsg.text}
                    </div>
                  )}
                  <button
                    type="submit"
                    className="m-crimson-btn"
                    disabled={revSubmitting}
                    style={{ flex: 'none', width: '100%', height: 40, minHeight: 40, fontSize: 13 }}
                  >
                    {revSubmitting ? 'Submitting…' : 'Submit Review'}
                  </button>
                </form>
              )}

              <div className="m-reviews-stream">
                {reviewsLoading ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '12px 0' }}>
                    <div className="m-skeleton" style={{ height: 64 }} />
                    <div className="m-skeleton" style={{ height: 64 }} />
                  </div>
                ) : displayedReviews.length === 0 ? (
                  <div style={{ padding: '18px 0', fontSize: 13, color: 'var(--m-mute)' }}>
                    No approved customer reviews yet for this template. Be the first to share your experience!
                  </div>
                ) : (
                  displayedReviews.map((r, i) => {
                    const createdAt = (r as { created_at?: number }).created_at;
                    const dateLabel =
                      r.date ||
                      (typeof createdAt === 'number' && createdAt > 0
                        ? new Date(createdAt * 1000).toLocaleDateString()
                        : 'Recent');
                    return (
                      <div key={i} className="m-review-entry">
                        <div className="m-review-meta">
                          <strong>{r.name}</strong>
                          <span>{r.city} · {dateLabel}</span>
                        </div>
                        <div className="m-review-stars" aria-label={`${r.rating || 5} out of 5 stars`}>
                          {'★'.repeat(Math.max(1, Math.min(5, r.rating || 5)))}
                        </div>
                        <p>{r.text}</p>
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          </div>

          {/* Sticky Right Purchase Card (Desktop) */}
          <aside className="m-sticky-buy desktop-only-card">
            <div className="m-prod-price-lockup" style={{ marginBottom: 6 }}>
              <span className="m-price-big">{product.price === 0 ? 'Free' : `₹${product.price}`}</span>
              <span className="m-price-mrp" style={{ fontSize: 15 }}>₹{product.mrp}</span>
              {product.price > 0 && <span className="m-save-tag">{product.discountPct}% off</span>}
            </div>
            {product.price > 0 && (
              <div className="m-coupon-hint">
                Use code <strong>LOVE20</strong> at checkout for 20% off
              </div>
            )}
            <button
              type="button"
              className="m-crimson-btn"
              style={{ width: '100%', marginBottom: 8, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
              onClick={handleUseTemplate}
            >
              {creatingNav && <span className="m-btn-spinner" aria-hidden="true" />}
              <span>Create</span>
              <ArrowRight size={16} />
            </button>
            {product.price > 0 && !ownsProduct && (
              <button type="button" className="m-outline-pill" style={{ width: '100%', marginBottom: 14 }} onClick={() => setProOpen(true)}>
                Buy Template (₹{product.price})
              </button>
            )}
            {product.price > 0 && ownsProduct && (
              <div style={{ fontSize: 12.5, fontWeight: 600, color: '#15803D', marginBottom: 14 }}>
                Owned on your account ✓
              </div>
            )}
            <div className="m-buy-stats">
              {totalDisplayed > 0 ? (
                <>
                  <span>{averageRating}★ verified rating</span>
                  <span>·</span>
                  <span>{totalDisplayed} {totalDisplayed === 1 ? 'review' : 'reviews'}</span>
                </>
              ) : (
                <span>Interactive · Private link</span>
              )}
            </div>
            <ul className="m-clean-ul compact">
              <li><Check size={13} /> <span>Instant private link &amp; QR code</span></li>
              <li><Check size={13} /> <span>Preview free before sharing</span></li>
              <li><Check size={13} /> <span>Hidden from Google search</span></li>
            </ul>
          </aside>
        </div>

        {/* Similar Designs */}
        <section id="related" style={{ marginTop: 28 }}>
          <div className="m-sec-head">
            <h2 className="m-editorial-h2" style={{ margin: 0 }}>You might also like</h2>
            <Link to={ROUTES.templates} className="m-view-all">View all &gt;</Link>
          </div>
          <div className="m-tpl-grid">
            {related.map((p) => (
              <Link
                key={p.slug}
                to={templatePath(p.slug)}
                className="m-card"
                onClick={() => {
                  triggerNavigationPulse();
                  window.scrollTo({ top: 0, behavior: 'auto' });
                }}
              >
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

        <MohitFooter />
      </div>

      {/* Sticky Bottom Bar for Mobile — slides up only after scrolling past pricing */}
      <div className={`m-mobile-sticky-bar ${showStickyCta ? 'is-visible' : ''}`} aria-hidden={!showStickyCta}>
        <div>
          <div className="m-sticky-price">
            <strong>{product.price === 0 ? 'Free' : `₹${product.price}`}</strong>
            <span>₹{product.mrp}</span>
          </div>
          <div className="m-sticky-sub">Ready in 60 secs</div>
        </div>
        <div className="m-sticky-actions">
          <Link
            to={demoPath(product.slug)}
            className="m-outline-pill m-sticky-live"
            onClick={() => triggerNavigationPulse()}
          >
            Live
          </Link>
          <button
            type="button"
            className="m-crimson-btn m-sticky-cta"
            style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
            onClick={handleUseTemplate}
          >
            {creatingNav && <span className="m-btn-spinner" aria-hidden="true" />}
            <span>Create</span>
            <ArrowRight size={15} />
          </button>
        </div>
      </div>

      {activeShot !== null && screenshotSlides[activeShot] && (
        <div className="m-auth-backdrop" onClick={() => setActiveShot(null)}>
          <div className="m-auth-card" style={{ maxWidth: 340, padding: 18, textAlign: 'center', background: '#fff' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <strong style={{ fontSize: 14 }}>{screenshotSlides[activeShot].label}</strong>
              <button type="button" className="m-auth-close" style={{ position: 'static' }} aria-label="Close preview" onClick={() => setActiveShot(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="m-shot-phone" style={{ background: product.gradient, aspectRatio: '9 / 13', marginBottom: 14 }}>
              <div className="m-shot-notch" aria-hidden="true" />
              {screenshotSlides[activeShot].src ? (
                <img
                  src={screenshotSlides[activeShot].src}
                  alt={screenshotSlides[activeShot].title}
                  style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top center', display: 'block' }}
                />
              ) : (
                <div className="m-shot-surface" style={{ padding: 20 }}>
                  <span className="m-shot-step">{screenshotSlides[activeShot].step}</span>
                  <span style={{ fontSize: 44, margin: '8px 0' }} aria-hidden="true">{screenshotSlides[activeShot].emoji}</span>
                  <strong style={{ fontSize: 17, color: 'var(--m-ink)' }}>{screenshotSlides[activeShot].title}</strong>
                  <p style={{ fontSize: 12.5, color: 'var(--m-mute)', margin: '6px 0 0', lineHeight: 1.5 }}>
                    {screenshotSlides[activeShot].detail}
                  </p>
                </div>
              )}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="m-outline-pill"
                style={{ flex: 1 }}
                onClick={() => {
                  setActiveShot(null);
                  setActiveTab('demo');
                  document.getElementById('demo')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
              >
                Try Demo
              </button>
              <button
                type="button"
                className="m-crimson-btn"
                style={{ flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
                onClick={() => {
                  setActiveShot(null);
                  handleUseTemplate();
                }}
              >
                <span>Create</span>
                <ArrowRight size={15} />
              </button>
            </div>
          </div>
        </div>
      )}

      {product.price > 0 && (
        <ProUpgradeModal
          open={proOpen}
          templateSlug={product.slug}
          templateTitle={product.title}
          templatePriceInr={product.price}
          onClose={() => setProOpen(false)}
          onUnlocked={() => {
            void refreshUserEntitlements();
          }}
          onContinue={() => {
            setProOpen(false);
            handleUseTemplate();
          }}
        />
      )}
    </div>
  );
};
