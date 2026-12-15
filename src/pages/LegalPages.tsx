import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Mail, ShieldCheck } from 'lucide-react';
import { SiteFooter } from '../components/SiteFooter';
import { ROUTES } from '../routes';

const PageShell: React.FC<{ title: string; subtitle: string; children: React.ReactNode }> = ({
  title,
  subtitle,
  children,
}) => (
  <div className="studio-shell">
    <div className="wrap legal-wrap">
      <div className="legal-top-nav">
        <Link to="/" className="back-pill">
          <ArrowLeft size={15} />
          <span>Back to SmoochPage</span>
        </Link>
        <span className="brand-pill">
          <span className="brand-dot" />
          <span>smoochpage.store</span>
        </span>
      </div>

      <article className="legal-card">
        <h1>{title}</h1>
        <p className="legal-sub">{subtitle}</p>
        <div className="legal-body">{children}</div>
      </article>

      <SiteFooter />
    </div>
  </div>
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
      <li>6+ interactive mini-game card templates in Hinglish and English.</li>
      <li>Couple Keepsake Builder with live Days Together timer, countdowns, and promises.</li>
      <li>Couple Photo theme extraction, custom Polaroid memories, and AI Poem Helper.</li>
      <li>Privacy-first architecture: private links are hidden from search engines.</li>
    </ul>
  </PageShell>
);

export const PricingPage: React.FC = () => {
  return (
    <PageShell
      title="Pricing & Digital Plans"
      subtitle="Transparent individual template ownership & monthly Creator plans on smoochpage.store"
    >
      <div className="pricing-grid">
        <div className="price-tier">
          <div className="tier-badge">Free Templates</div>
          <h3>Free Interactive Cards</h3>
          <div className="tier-amt">₹0</div>
          <ul>
            <li>Birthday Special, Seal &amp; Forgive Me, Thank You Note &amp; Cheer Up Hug</li>
            <li>No subscription or payment required</li>
            <li>Interactive mini-games, wax-seal reveal &amp; instant share link</li>
            <li>Published links stay accessible permanently</li>
          </ul>
          <Link to={ROUTES.templates} className="btn soft full link-btn">
            Explore Free Templates
          </Link>
        </div>

        <div className="price-tier featured">
          <div className="tier-badge pro">One-Time Purchase</div>
          <h3>Individual Paid Templates</h3>
          <div className="tier-amt">₹25 – ₹149</div>
          <ul>
            <li>Pay once per template at its displayed catalog price</li>
            <li>Permanent ownership — never expires &amp; no recurring fee</li>
            <li>Includes LoveFlix, Sweet Proposal, For My Princess, Memory Book &amp; more</li>
            <li>Published recipient cards remain live forever</li>
          </ul>
          <Link to={ROUTES.templates} className="btn primary full link-btn">
            Browse All 11 Templates ✨
          </Link>
        </div>
      </div>

      <h3 style={{ marginTop: 28, marginBottom: 12 }}>Monthly Creator Discount Memberships</h3>
      <div className="pricing-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
        <div className="price-tier">
          <div className="tier-badge">Monthly</div>
          <h3>Creator Starter</h3>
          <div className="tier-amt">₹99 <span>/ mo</span></div>
          <ul>
            <li>15% off individual paid templates</li>
            <li>Up to 5 discounted purchases / month</li>
            <li>Monthly limit resets cleanly (no rollover)</li>
          </ul>
        </div>

        <div className="price-tier featured">
          <div className="tier-badge pro">Monthly</div>
          <h3>Creator Pro</h3>
          <div className="tier-amt">₹249 <span>/ mo</span></div>
          <ul>
            <li>20% off individual paid templates</li>
            <li>Up to 20 discounted purchases / month</li>
            <li>Monthly limit resets cleanly (no rollover)</li>
          </ul>
        </div>

        <div className="price-tier">
          <div className="tier-badge">Monthly</div>
          <h3>Creator Premium</h3>
          <div className="tier-amt">₹599 <span>/ mo</span></div>
          <ul>
            <li>25% off individual paid templates</li>
            <li>Up to 75 discounted purchases / month</li>
            <li>Monthly limit resets cleanly (no rollover)</li>
          </ul>
        </div>
      </div>

      <p className="legal-note">
        <ShieldCheck size={14} /> Monthly maximum discount caps are configurable per plan by SmoochPage
        administration. Published recipient cards remain accessible permanently even if a membership expires.
      </p>
    </PageShell>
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
            style={{
              marginLeft: 6,
              fontSize: 11.5,
              background: 'none',
              border: '1px solid var(--line)',
              borderRadius: 6,
              padding: '2px 8px',
              cursor: 'pointer',
            }}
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
            <a href={mailtoHref} className="btn primary">
              Open Email App
            </a>
            <button type="button" className="btn soft" onClick={() => setMailtoHref(null)}>
              Edit Message
            </button>
          </div>
        </div>
      ) : (
        <form className="contact-form" onSubmit={handleSubmit}>
          <input
            type="text"
            required
            aria-label="Your Name"
            placeholder="Your Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <input
            type="email"
            required
            aria-label="Your Email"
            placeholder="Your Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <textarea
            rows={4}
            required
            aria-label="Your Message"
            placeholder="How can we help you?"
            value={msg}
            onChange={(e) => setMsg(e.target.value)}
          />
          <button type="submit" className="btn primary full">
            <Mail size={16} />
            <span>Compose Email to Support</span>
          </button>
          <p className="legal-sub" style={{ margin: 0, textAlign: 'center', fontSize: 12 }}>
            Opens your default email client pre-addressed to support@smoochpage.store.
          </p>
        </form>
      )}
    </PageShell>
  );
};
