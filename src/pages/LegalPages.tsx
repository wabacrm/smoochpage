import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Mail, ShieldCheck, Sparkles } from 'lucide-react';
import { ProUpgradeModal } from '../components/ProUpgradeModal';
import { MohitFooter } from '../mohit/components/MohitFooter';
import { MohitNavbar } from '../mohit/components/MohitNavbar';
import { refreshUserEntitlements, useEntitlements, type SubscriptionPlanId } from '../utils/payment';
import '../mohit/mohit.css';
import { ROUTES } from '../routes';

const PageShell: React.FC<{ title: string; subtitle: string; children: React.ReactNode }> = ({
  title,
  subtitle,
  children,
}) => (
  <div className="mohit-root m-fade-in">
    <div className="mohit-container">
      <MohitNavbar />

      <main style={{ maxWidth: 760, margin: '28px auto 48px', padding: '0 4px' }}>
        <article
          style={{
            background: '#FFFFFF',
            border: '1px solid var(--m-border, #EDE4E7)',
            borderRadius: 20,
            padding: 'clamp(22px, 4vw, 36px)',
            boxShadow: '0 10px 30px rgba(26, 10, 15, 0.04)',
          }}
        >
          <h1
            style={{
              fontFamily: "'Cormorant Garamond', Georgia, serif",
              fontSize: 'clamp(28px, 4vw, 38px)',
              lineHeight: 1.15,
              margin: '0 0 8px',
              color: 'var(--m-ink, #1A0A0F)',
            }}
          >
            {title}
          </h1>
          <p style={{ margin: '0 0 22px', fontSize: 14, color: 'var(--m-mute, #6B555D)', lineHeight: 1.5 }}>
            {subtitle}
          </p>
          <div className="legal-body" style={{ lineHeight: 1.7, fontSize: 15, color: '#2D1B22' }}>
            {children}
          </div>
        </article>
      </main>

      <MohitFooter />
    </div>
  </div>
);

export const NotFoundPage: React.FC = () => (
  <PageShell
    title="Page not found"
    subtitle="The link you followed may have moved or is no longer available."
  >
    <p>
      Explore our interactive greeting cards, 3D keepsakes, and custom 3D bouquets below.
    </p>
    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 18 }}>
      <Link to={ROUTES.home} className="m-crimson-btn" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        <span>Go to SmoochPage Home</span>
        <ArrowRight size={15} />
      </Link>
      <Link to={ROUTES.templates} className="m-outline-pill">
        Browse All Templates
      </Link>
      <Link to={ROUTES.bouquet} className="m-outline-pill">
        3D Bouquet Studio
      </Link>
    </div>
  </PageShell>
);

export const AboutPage: React.FC = () => (
  <PageShell
    title="About SmoochPage"
    subtitle="Interactive mini-game greeting cards & private couple keepsakes — smoochpage.store"
  >
    <p>
      <strong>SmoochPage Studio</strong> (operated at <code>smoochpage.store</code>) builds playful,
      mobile-first interactive greeting cards and digital couple keepsakes. Instead of sending a
      plain text message, senders create personalized mini-game experiences—wax-seal envelopes,
      apology missions, birthday candle challenges, memory Polaroids, virtual gifts, and love poems.
    </p>
    <h3>Our Mission</h3>
    <p>
      We believe digital expressions of care should feel warm, tactile, and private. Every card
      created on SmoochPage is delivered instantaneously via a unique shareable link or QR code.
    </p>
    <h3>Key Capabilities</h3>
    <ul>
      <li>Interactive mini-game and 3D greeting card templates in Hinglish and English.</li>
      <li>3D Bouquet Studio with customizable blooms, wrapping, and hidden flower notes.</li>
      <li>Custom Polaroid memories, personal letters, and optional passcode protection.</li>
      <li>Privacy-first architecture: private gift links are marked noindex and never listed publicly.</li>
    </ul>
  </PageShell>
);

export const PricingPage: React.FC = () => {
  const [checkoutSub, setCheckoutSub] = useState<SubscriptionPlanId | null>(null);
  const entitlements = useEntitlements();
  const activePlanCode = entitlements.subscription?.plan_code || null;

  return (
    <div className="mohit-root m-fade-in">
      <div className="mohit-container">
        <MohitNavbar />

        <section className="m-pricing-hero">
          <span className="m-pricing-eyebrow">
            <Sparkles size={12} /> Transparent Pricing
          </span>
          <h1>Simple pricing for unforgettable gifts</h1>
          <p>
            Start free, own individual paid templates forever with zero recurring fees, or save up to 25% with a monthly Creator membership.
          </p>
        </section>

        <section className="m-pricing-top-grid" aria-label="Core plans">
          <div className="m-pricing-card">
            <div className="m-pricing-card-head">
              <span className="m-pricing-badge">Free Templates</span>
              <h2>Free Interactive Cards</h2>
              <div className="m-pricing-amt">
                <strong>₹0</strong>
                <span>forever</span>
              </div>
            </div>
            <ul className="m-pricing-list">
              <li>
                <Check size={15} />
                <span>Birthday Special, Seal &amp; Forgive Me, Thank You Note &amp; Cheer Up Hug</span>
              </li>
              <li>
                <Check size={15} />
                <span>No subscription or payment required</span>
              </li>
              <li>
                <Check size={15} />
                <span>Interactive mini-games, wax-seal reveal &amp; instant share link</span>
              </li>
              <li>
                <Check size={15} />
                <span>Published links stay accessible permanently</span>
              </li>
            </ul>
            <Link to={ROUTES.templates} className="m-outline-pill m-pricing-btn">
              Explore Free Templates
            </Link>
          </div>

          <div className="m-pricing-card featured">
            <div className="m-pricing-card-head">
              <div className="m-pricing-badge-row">
                <span className="m-pricing-badge accent">One-Time Purchase</span>
                <span className="m-pricing-pop">Most Popular</span>
              </div>
              <h2>Individual Paid Templates</h2>
              <div className="m-pricing-amt">
                <strong>₹25 – ₹149</strong>
                <span>per template</span>
              </div>
            </div>
            <ul className="m-pricing-list">
              <li>
                <Check size={15} />
                <span>Pay once per template at its displayed catalog price</span>
              </li>
              <li>
                <Check size={15} />
                <span>Permanent ownership — never expires &amp; no recurring fee</span>
              </li>
              <li>
                <Check size={15} />
                <span>Includes 3D Photo Album, Sweet Proposal, For My Princess, Memory Book &amp; more</span>
              </li>
              <li>
                <Check size={15} />
                <span>Published recipient cards remain live forever</span>
              </li>
            </ul>
            <Link to={ROUTES.templates} className="m-crimson-btn m-pricing-btn">
              <span>Browse All Templates</span>
              <ArrowRight size={15} style={{ marginLeft: 6 }} />
            </Link>
          </div>
        </section>

        <section className="m-pricing-subs-section" aria-label="Creator discount memberships">
          <div className="m-pricing-subs-head">
            <h2>Monthly Creator Discount Memberships</h2>
            <p>Ideal if you send surprises often — save on every paid template purchase.</p>
          </div>

          <div className="m-pricing-sub-grid">
            <div className="m-pricing-card">
              <div className="m-pricing-card-head">
                <span className="m-pricing-badge">Monthly</span>
                <h3>Creator Starter</h3>
                <div className="m-pricing-amt">
                  <strong>₹99</strong>
                  <span>/ mo</span>
                </div>
              </div>
              <ul className="m-pricing-list">
                <li>
                  <Check size={15} />
                  <span>15% off individual paid templates</span>
                </li>
                <li>
                  <Check size={15} />
                  <span>Up to 5 discounted purchases / month</span>
                </li>
                <li>
                  <Check size={15} />
                  <span>Monthly limit resets cleanly (no rollover)</span>
                </li>
              </ul>
              <button
                type="button"
                className="m-outline-pill m-pricing-btn"
                disabled={activePlanCode === 'creator_starter'}
                onClick={() => setCheckoutSub('creator_starter')}
              >
                {activePlanCode === 'creator_starter' ? 'Active Plan ✓' : 'Purchase Now'}
              </button>
            </div>

            <div className="m-pricing-card featured">
              <div className="m-pricing-card-head">
                <div className="m-pricing-badge-row">
                  <span className="m-pricing-badge accent">Monthly</span>
                  <span className="m-pricing-pop">Recommended</span>
                </div>
                <h3>Creator Pro</h3>
                <div className="m-pricing-amt">
                  <strong>₹249</strong>
                  <span>/ mo</span>
                </div>
              </div>
              <ul className="m-pricing-list">
                <li>
                  <Check size={15} />
                  <span>20% off individual paid templates</span>
                </li>
                <li>
                  <Check size={15} />
                  <span>Up to 20 discounted purchases / month</span>
                </li>
                <li>
                  <Check size={15} />
                  <span>Monthly limit resets cleanly (no rollover)</span>
                </li>
              </ul>
              <button
                type="button"
                className="m-crimson-btn m-pricing-btn"
                disabled={activePlanCode === 'creator_pro'}
                onClick={() => setCheckoutSub('creator_pro')}
              >
                <span>{activePlanCode === 'creator_pro' ? 'Active Plan ✓' : 'Purchase Now'}</span>
                {activePlanCode !== 'creator_pro' && <ArrowRight size={15} style={{ marginLeft: 6 }} />}
              </button>
            </div>

            <div className="m-pricing-card">
              <div className="m-pricing-card-head">
                <span className="m-pricing-badge">Monthly</span>
                <h3>Creator Premium</h3>
                <div className="m-pricing-amt">
                  <strong>₹599</strong>
                  <span>/ mo</span>
                </div>
              </div>
              <ul className="m-pricing-list">
                <li>
                  <Check size={15} />
                  <span>25% off individual paid templates</span>
                </li>
                <li>
                  <Check size={15} />
                  <span>Up to 75 discounted purchases / month</span>
                </li>
                <li>
                  <Check size={15} />
                  <span>Monthly limit resets cleanly (no rollover)</span>
                </li>
              </ul>
              <button
                type="button"
                className="m-outline-pill m-pricing-btn"
                disabled={activePlanCode === 'creator_premium'}
                onClick={() => setCheckoutSub('creator_premium')}
              >
                {activePlanCode === 'creator_premium' ? 'Active Plan ✓' : 'Purchase Now'}
              </button>
            </div>
          </div>

          <p className="m-pricing-note">
            <ShieldCheck size={15} />
            <span>
              Monthly maximum discount caps are configurable per plan by SmoochPage administration.
              Published recipient cards remain accessible permanently even if a membership expires.
            </span>
          </p>
        </section>

        <MohitFooter />

        <ProUpgradeModal
          open={Boolean(checkoutSub)}
          subscriptionPlan={checkoutSub}
          onClose={() => setCheckoutSub(null)}
          onUnlocked={() => {
            void refreshUserEntitlements();
          }}
        />
      </div>
    </div>
  );
};

export const PrivacyPolicyPage: React.FC = () => (
  <PageShell
    title="Privacy Policy"
    subtitle="Last updated: December 2026 · SmoochPage Studio (smoochpage.store)"
  >
    <h3>1. Account Authentication &amp; Data Storage</h3>
    <p>
      SmoochPage uses <strong>Firebase Authentication</strong> (Google Sign-In and email/password) to
      verify customer identity. Account profiles, saved interactive cards, template entitlements,
      payment orders, purchases, reviews, and email delivery logs are stored in our{' '}
      <strong>MySQL database</strong>. For convenience, some draft preferences or fallback card links
      may also use browser <code>localStorage</code> and shareable URL hash fragments (<code>#m=...</code>).
    </p>
    <h3>2. Private Share Links, Passcodes &amp; Search Engine Protection</h3>
    <p>
      Private recipient card routes and admin routes are configured with{' '}
      <code>noindex, nofollow</code> directives and disallowed in <code>robots.txt</code> so
      personal greeting links are not indexed by search engines. When you protect a card with a
      passcode, the passcode is hashed and verified server-side before protected card content is
      unlocked.
    </p>
    <h3>3. Payments &amp; Email Delivery</h3>
    <p>
      Paid passes and bundles are processed securely by <strong>Razorpay</strong>. SmoochPage does
      not store your card numbers, CVV, or banking credentials on our servers. Transactional emails
      and requested card-delivery notifications are sent through authenticated <strong>SMTP</strong>{' '}
      and logged for delivery troubleshooting.
    </p>
    <h3>4. Analytics &amp; Diagnostics</h3>
    <p>
      Where enabled in site configuration, SmoochPage may use analytics and conversion measurement
      tools (such as Google Analytics, Meta Pixel, or Microsoft Clarity) alongside server error logs
      to keep the service reliable and improve user experience.
    </p>
    <h3>5. Data Deletion</h3>
    <p>
      You can delete your saved cards from your Account or Studio, clear locally stored browser
      drafts anytime, or request account/data deletion by emailing{' '}
      <a href="mailto:support@smoochpage.store">support@smoochpage.store</a>.
    </p>
  </PageShell>
);

export const TermsPage: React.FC = () => (
  <PageShell
    title="Terms & Conditions"
    subtitle="Effective: December 2026 · SmoochPage Studio (smoochpage.store)"
  >
    <h3>1. Acceptance of Terms</h3>
    <p>
      By accessing or using <strong>smoochpage.store</strong>, you agree to be bound by these Terms
      and Conditions.
    </p>
    <h3>2. Digital Service & Acceptable Use</h3>
    <p>
      SmoochPage provides an online interactive greeting card generator. You agree not to use the
      platform to transmit unlawful, harassing, defamatory, or infringing content. You retain full
      ownership of the text and photographs you include in your cards.
    </p>
    <h3>3. Pricing & Payments</h3>
    <p>
      Prices for optional Pro features are displayed clearly in Indian Rupees (INR) or applicable
      currency prior to checkout. Access to digital features is granted immediately upon payment
      confirmation.
    </p>
    <h3>4. Limitation of Liability</h3>
    <p>
      SmoochPage Studio provides the service on an &quot;as-is&quot; basis and is not liable for
      lost URLs if browser storage is cleared by the user.
    </p>
  </PageShell>
);

export const RefundPolicyPage: React.FC = () => (
  <PageShell
    title="Refund & Cancellation Policy"
    subtitle="Fair & transparent digital goods policy · smoochpage.store"
  >
    <h3>1. Digital Products & Instant Delivery</h3>
    <p>
      Because SmoochPage provides instant digital interactive cards and customization passes,
      orders once delivered/unlocked cannot be &quot;returned&quot; in the traditional physical sense.
    </p>
    <h3>2. Eligible Refunds</h3>
    <p>We gladly provide a full 100% refund within 7 days of purchase if:</p>
    <ul>
      <li>You were charged multiple times due to a payment gateway or network glitch.</li>
      <li>Payment was deducted from your account, but the Pro feature did not unlock.</li>
      <li>A verified technical defect prevented you from generating or opening your card.</li>
    </ul>
    <h3>3. How to Request a Refund</h3>
    <p>
      Email <a href="mailto:support@smoochpage.store">support@smoochpage.store</a> with your
      transaction ID and date of purchase. Approved refunds are processed back to the original
      payment method within 5–7 business days.
    </p>
  </PageShell>
);

export const ContactPage: React.FC = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');
  const [mailtoHref, setMailtoHref] = useState<string | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !msg.trim()) return;
    const subject = encodeURIComponent(`SmoochPage Support — ${name.trim()}`);
    const body = encodeURIComponent(
      `Name: ${name.trim()}\nReply Email: ${email.trim()}\n\n${msg.trim()}`
    );
    const href = `mailto:support@smoochpage.store?subject=${subject}&body=${body}`;
    setMailtoHref(href);
    window.location.href = href;
  };

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText('support@smoochpage.store');
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <PageShell
      title="Contact Us"
      subtitle="Need help with a card, payment, or custom request? We're here!"
    >
      <div className="contact-info-box">
        <div>
          <strong>Business Name:</strong> SmoochPage Studio
        </div>
        <div>
          <strong>Website:</strong> https://smoochpage.store
        </div>
        <div>
          <strong>Support Email:</strong>{' '}
          <a href="mailto:support@smoochpage.store">support@smoochpage.store</a>{' '}
          <button
            type="button"
            onClick={() => void handleCopyEmail()}
            className="m-outline-pill"
            style={{ marginLeft: 6, fontSize: 12, padding: '3px 10px' }}
          >
            {copiedEmail ? 'Copied ✓' : 'Copy'}
          </button>
        </div>
        <div>
          <strong>Response Time:</strong> Within 24–48 business hours
        </div>
      </div>

      {mailtoHref ? (
        <div className="contact-success" role="status">
          <Mail size={28} />
          <h3>Ready to Send in Your Email App</h3>
          <p>
            This form does not store inquiries on our servers. We prepared your message for{' '}
            <strong>support@smoochpage.store</strong> — please click Send inside your email app.
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', marginTop: 10 }}>
            <a href={mailtoHref} className="m-crimson-btn">
              Open Email App
            </a>
            <button type="button" className="m-outline-pill" onClick={() => setMailtoHref(null)}>
              Edit Message
            </button>
          </div>
        </div>
      ) : (
        <form className="contact-form" onSubmit={handleSubmit}>
          <label htmlFor="contact-name" style={{ fontSize: 13, fontWeight: 600 }}>
            Your Name
          </label>
          <input
            id="contact-name"
            type="text"
            required
            placeholder="Your Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <label htmlFor="contact-email" style={{ fontSize: 13, fontWeight: 600 }}>
            Your Email
          </label>
          <input
            id="contact-email"
            type="email"
            required
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <label htmlFor="contact-msg" style={{ fontSize: 13, fontWeight: 600 }}>
            Your Message
          </label>
          <textarea
            id="contact-msg"
            rows={4}
            required
            placeholder="How can we help you?"
            value={msg}
            onChange={(e) => setMsg(e.target.value)}
          />
          <button type="submit" className="m-crimson-btn" style={{ width: '100%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <Mail size={16} />
            <span>Open Email Draft to Support</span>
          </button>
          <p className="legal-sub" style={{ margin: 0, textAlign: 'center', fontSize: 12 }}>
            Opens your default email client pre-addressed to support@smoochpage.store.
          </p>
        </form>
      )}
    </PageShell>
  );
};
