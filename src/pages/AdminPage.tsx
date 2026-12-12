import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  Database,
  ExternalLink,
  KeyRound,
  Lock,
  Mail,
  Plus,
  RefreshCw,
  SearchCode,
  Send,
  Settings,
  ShieldCheck,
  Tag,
  Trash2,
} from 'lucide-react';
import { SiteFooter } from '../components/SiteFooter';
import { decodePayload } from '../utils/codec';
import { clearProLicense, getProLicense } from '../utils/payment';

const ADMIN_CONFIG_KEY = 'ptrexx_admin_config_v1';

type AdminTab = 'overview' | 'controls' | 'email' | 'tools';

interface CouponItem {
  code: string;
  type: 'percent' | 'flat';
  value: number;
}

interface AdminConfig {
  pin: string;
  announcement: string;
  maintenanceMode: boolean;
  proPriceInr: number;
  bundlePriceInr: number;
  lifetimePriceInr: number;
  supportEmail: string;
  coupons: CouponItem[];
}

interface ServerStats {
  total_cards: number;
  total_orders: number;
  paid_orders: number;
  revenue_inr: number;
  recent_cards: { id: string; k: string; t: string; f: string; mtime: number }[];
  recent_orders: { order_id: string; payment_id?: string; plan: string; amount: number; status: string; created_at: number }[];
}

const DEFAULT_CONFIG: AdminConfig = {
  pin: 'smooch2026',
  announcement: '',
  maintenanceMode: false,
  proPriceInr: 49,
  bundlePriceInr: 149,
  lifetimePriceInr: 299,
  supportEmail: 'support@smoochpage.store',
  coupons: [{ code: 'LOVE20', type: 'percent', value: 20 }],
};

export const AdminPage: React.FC = () => {
  const [config, setConfig] = useState<AdminConfig>(() => {
    try {
      const raw = localStorage.getItem(ADMIN_CONFIG_KEY);
      return raw ? { ...DEFAULT_CONFIG, ...(JSON.parse(raw) as Partial<AdminConfig>) } : DEFAULT_CONFIG;
    } catch {
      return DEFAULT_CONFIG;
    }
  });

  const [authed, setAuthed] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinErr, setPinErr] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');

  const [stats, setStats] = useState<ServerStats | null>(null);
  const [loadingStats, setLoadingStats] = useState(false);
  const [inspectUrl, setInspectUrl] = useState('');
  const [saveToast, setSaveToast] = useState('');

  // Coupon form
  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponType, setNewCouponType] = useState<'percent' | 'flat'>('percent');
  const [newCouponVal, setNewCouponVal] = useState('20');

  // Email Sender state
  const [emailTo, setEmailTo] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [emailStatus, setEmailStatus] = useState<string | null>(null);
  const [sendingEmail, setSendingEmail] = useState(false);

  const storageStats = useMemo(() => {
    let totalBytes = 0;
    let cardCount = 0;
    let replyCount = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      const val = localStorage.getItem(k) || '';
      totalBytes += k.length + val.length;
      if (k === 'ptrexx_card_history_v1') {
        try {
          cardCount = (JSON.parse(val) as unknown[]).length;
        } catch {
          // ignore
        }
      }
      if (k.startsWith('ptrexx_partner_reply_')) replyCount++;
    }
    return {
      kb: (totalBytes / 1024).toFixed(2),
      cardCount,
      replyCount,
    };
  }, [authed, saveToast]);

  const decodedPreview = useMemo(() => {
    if (!inspectUrl.trim()) return null;
    const hashPart = inspectUrl.includes('#') ? inspectUrl.split('#')[1] : inspectUrl;
    return decodePayload(hashPart, 'sorry');
  }, [inspectUrl]);

  const fetchServerStats = async (pin: string) => {
    setLoadingStats(true);
    try {
      const res = await fetch('/api/admin.php?action=stats', {
        headers: { 'X-Admin-Pin': pin },
      });
      if (res.ok) {
        const data = await res.json();
        setStats(data);
        if (data.settings) {
          const s = data.settings;
          const merged: AdminConfig = {
            pin: s.admin_pin || pin,
            announcement: s.announcement || '',
            maintenanceMode: Boolean(s.maintenance_mode),
            proPriceInr: Number(s.pro_price_inr) || 49,
            bundlePriceInr: Number(s.bundle_price_inr) || 149,
            lifetimePriceInr: Number(s.lifetime_price_inr) || 299,
            supportEmail: s.support_email || 'support@smoochpage.store',
            coupons: Array.isArray(s.coupons) ? s.coupons : [],
          };
          setConfig(merged);
          localStorage.setItem(ADMIN_CONFIG_KEY, JSON.stringify(merged));
        }
      }
    } catch {
      // Offline / local dev without PHP
    } finally {
      setLoadingStats(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const entered = pinInput.trim();
    // Try server auth first if available
    try {
      const res = await fetch('/api/admin.php?action=stats', {
        headers: { 'X-Admin-Pin': entered },
      });
      if (res.status === 401) {
        setPinErr(true);
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setStats(data);
        setAuthed(true);
        setPinErr(false);
        return;
      }
    } catch {
      // Fallback to local PIN check on localhost
    }

    if (entered === config.pin) {
      setAuthed(true);
      setPinErr(false);
    } else {
      setPinErr(true);
    }
  };

  const handleSaveConfig = async () => {
    localStorage.setItem(ADMIN_CONFIG_KEY, JSON.stringify(config));
    try {
      const res = await fetch('/api/admin.php?action=save_settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Admin-Pin': config.pin,
        },
        body: JSON.stringify({
          admin_pin: config.pin,
          announcement: config.announcement,
          maintenance_mode: config.maintenanceMode,
          pro_price_inr: config.proPriceInr,
          bundle_price_inr: config.bundlePriceInr,
          lifetime_price_inr: config.lifetimePriceInr,
          support_email: config.supportEmail,
          coupons: config.coupons,
        }),
      });
      setSaveToast(res.ok ? 'Saved to live server ✓' : 'Saved locally ✓');
    } catch {
      setSaveToast('Saved locally ✓');
    }
    window.setTimeout(() => setSaveToast(''), 2500);
  };

  const handleDeleteCard = async (id: string) => {
    try {
      await fetch('/api/admin.php?action=delete_card', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Admin-Pin': config.pin,
        },
        body: JSON.stringify({ id }),
      });
      fetchServerStats(config.pin);
    } catch {
      // ignore
    }
  };

  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingEmail(true);
    setEmailStatus(null);
    try {
      const res = await fetch('/api/admin.php?action=send_email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Admin-Pin': config.pin,
        },
        body: JSON.stringify({
          to: emailTo.trim(),
          subject: emailSubject.trim(),
          message: emailBody.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setEmailStatus('✅ Email sent successfully from ' + config.supportEmail);
        setEmailTo('');
        setEmailSubject('');
        setEmailBody('');
      } else {
        setEmailStatus('⚠️ ' + (data.error || 'Could not send via PHP mail()'));
      }
    } catch {
      setEmailStatus('⚠️ Server unreachable (works live on Hostinger smoochpage.store)');
    } finally {
      setSendingEmail(false);
    }
  };

  return (
    <div className="studio-shell">
      <div className="wrap legal-wrap">
        <div className="legal-top-nav">
          <Link to="/" className="back-pill">
            <ArrowLeft size={15} />
            <span>Back to Studio</span>
          </Link>
          <span className="brand-pill">
            <ShieldCheck size={13} />
            <span>Admin Control Center</span>
          </span>
        </div>

        {!authed ? (
          <form className="legal-card admin-login-card" onSubmit={handleLogin}>
            <div className="pin-lock-icon">
              <Lock size={22} />
            </div>
            <h1 style={{ textAlign: 'center', fontSize: 24 }}>SmoochPage Admin</h1>
            <p className="legal-sub" style={{ textAlign: 'center' }}>
              Enter Admin PIN (default: <code>smooch2026</code>)
            </p>
            <input
              type="password"
              className={`pin-input ${pinErr ? 'error' : ''}`}
              placeholder="Enter Admin PIN..."
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value);
                setPinErr(false);
              }}
            />
            {pinErr && <p className="pin-err-msg">Incorrect Admin PIN</p>}
            <button type="submit" className="btn primary full">
              Unlock Admin Panel
            </button>
          </form>
        ) : (
          <div className="admin-stack">
            {/* Admin Tab Bar */}
            <div className="admin-tabs">
              {(
                [
                  { id: 'overview', label: '📊 Overview & Orders' },
                  { id: 'controls', label: '⚙️ Controls & Coupons' },
                  { id: 'email', label: '📧 Email Sender' },
                  { id: 'tools', label: '🛠️ Tools' },
                ] as { id: AdminTab; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  className={`cat-pill ${activeTab === tab.id ? 'active' : ''}`}
                  onClick={() => setActiveTab(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* TAB 1: OVERVIEW & LIVE ORDERS */}
            {activeTab === 'overview' && (
              <>
                <section className="legal-card">
                  <div className="admin-sec-head" style={{ justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Activity size={17} />
                      <h2>Live Platform Metrics</h2>
                    </div>
                    <button
                      type="button"
                      className="icon-pill-btn"
                      onClick={() => fetchServerStats(config.pin)}
                      disabled={loadingStats}
                    >
                      <RefreshCw size={13} />
                      <span>{loadingStats ? 'Syncing...' : 'Refresh'}</span>
                    </button>
                  </div>

                  <div className="diag-grid">
                    <div className="diag-pill">
                      <strong>{stats ? stats.total_cards : storageStats.cardCount}</strong>
                      <span>Server Cards</span>
                    </div>
                    <div className="diag-pill">
                      <strong>{stats ? stats.paid_orders : 0}</strong>
                      <span>Paid Orders</span>
                    </div>
                    <div className="diag-pill">
                      <strong>₹{stats ? stats.revenue_inr : 0}</strong>
                      <span>Revenue</span>
                    </div>
                  </div>

                  <h3 className="admin-sub-h3">Recent Razorpay Orders</h3>
                  {stats && stats.recent_orders.length > 0 ? (
                    <div className="admin-list">
                      {stats.recent_orders.map((o) => (
                        <div key={o.order_id} className="admin-list-row">
                          <div>
                            <strong>{o.plan}</strong> · ₹{(o.amount / 100).toFixed(0)}
                            <div className="admin-row-sub">
                              <code>{o.order_id}</code> {o.payment_id ? `→ ${o.payment_id}` : ''}
                            </div>
                          </div>
                          <span className={`status-badge ${o.status}`}>{o.status}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="legal-sub">No server orders recorded yet.</p>
                  )}

                  <h3 className="admin-sub-h3" style={{ marginTop: 16 }}>
                    Recent Short-Link Cards
                  </h3>
                  {stats && stats.recent_cards.length > 0 ? (
                    <div className="admin-list">
                      {stats.recent_cards.map((c) => (
                        <div key={c.id} className="admin-list-row">
                          <div>
                            <strong>/{c.k}/#c={c.id}</strong> — {c.f} → {c.t}
                          </div>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <a
                              href={`/${c.k}/#c=${c.id}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="icon-pill-btn"
                            >
                              <ExternalLink size={12} />
                            </a>
                            <button
                              type="button"
                              className="photo-remove-btn"
                              onClick={() => handleDeleteCard(c.id)}
                              aria-label="Delete card"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="legal-sub">No server cards recorded yet.</p>
                  )}
                </section>
              </>
            )}

            {/* TAB 2: SITE CONTROLS, PRICING & COUPONS */}
            {activeTab === 'controls' && (
              <section className="legal-card">
                <div className="admin-sec-head">
                  <Settings size={17} />
                  <h2>Site, Pricing &amp; Coupon Controls</h2>
                </div>
                <div className="admin-form-grid">
                  <label>
                    <span>Live Announcement Banner (shown on home page)</span>
                    <input
                      type="text"
                      placeholder="e.g. ✨ Use code LOVE20 for 20% off Pro Keepsakes!"
                      value={config.announcement}
                      onChange={(e) => setConfig({ ...config, announcement: e.target.value })}
                    />
                  </label>

                  <div className="name-grid">
                    <label>
                      <span>Pro Pass (₹)</span>
                      <input
                        type="number"
                        value={config.proPriceInr}
                        onChange={(e) =>
                          setConfig({ ...config, proPriceInr: Number(e.target.value) || 49 })
                        }
                      />
                    </label>
                    <label>
                      <span>5-Card Pack (₹)</span>
                      <input
                        type="number"
                        value={config.bundlePriceInr}
                        onChange={(e) =>
                          setConfig({ ...config, bundlePriceInr: Number(e.target.value) || 149 })
                        }
                      />
                    </label>
                  </div>

                  <div className="name-grid">
                    <label>
                      <span>Lifetime VIP (₹)</span>
                      <input
                        type="number"
                        value={config.lifetimePriceInr}
                        onChange={(e) =>
                          setConfig({ ...config, lifetimePriceInr: Number(e.target.value) || 299 })
                        }
                      />
                    </label>
                    <label>
                      <span>Support Email</span>
                      <input
                        type="email"
                        value={config.supportEmail}
                        onChange={(e) => setConfig({ ...config, supportEmail: e.target.value })}
                      />
                    </label>
                  </div>

                  {/* Coupon Manager */}
                  <div className="adv-row">
                    <div className="adv-lbl">
                      <Tag size={14} />
                      <span>Promo Coupons</span>
                    </div>
                    <div className="inline-add-row">
                      <input
                        type="text"
                        placeholder="CODE (e.g. LOVE20)"
                        value={newCouponCode}
                        onChange={(e) => setNewCouponCode(e.target.value.toUpperCase())}
                      />
                      <select
                        className="date-input"
                        value={newCouponType}
                        onChange={(e) => setNewCouponType(e.target.value as 'percent' | 'flat')}
                      >
                        <option value="percent">% Off</option>
                        <option value="flat">₹ Off</option>
                      </select>
                      <input
                        type="number"
                        style={{ width: 68 }}
                        value={newCouponVal}
                        onChange={(e) => setNewCouponVal(e.target.value)}
                      />
                      <button
                        type="button"
                        className="mini-add-btn"
                        onClick={() => {
                          if (!newCouponCode.trim()) return;
                          setConfig((prev) => ({
                            ...prev,
                            coupons: [
                              ...prev.coupons,
                              {
                                code: newCouponCode.trim(),
                                type: newCouponType,
                                value: Number(newCouponVal) || 10,
                              },
                            ],
                          }));
                          setNewCouponCode('');
                        }}
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                    <div className="tag-list">
                      {config.coupons.map((c, idx) => (
                        <span key={idx} className="tag-pill">
                          🏷️ {c.code} ({c.type === 'percent' ? `${c.value}%` : `₹${c.value}`} off)
                          <button
                            type="button"
                            onClick={() =>
                              setConfig((p) => ({
                                ...p,
                                coupons: p.coupons.filter((_, i) => i !== idx),
                              }))
                            }
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>

                  <label>
                    <span>
                      <KeyRound size={12} /> Change Admin PIN
                    </span>
                    <input
                      type="text"
                      value={config.pin}
                      onChange={(e) => setConfig({ ...config, pin: e.target.value })}
                    />
                  </label>

                  <div className="inline-row">
                    <span style={{ fontSize: 13, fontWeight: 600 }}>Maintenance Mode</span>
                    <button
                      type="button"
                      className={`mini-switch ${config.maintenanceMode ? 'on' : ''}`}
                      onClick={() =>
                        setConfig({ ...config, maintenanceMode: !config.maintenanceMode })
                      }
                    >
                      {config.maintenanceMode ? 'ON' : 'OFF'}
                    </button>
                  </div>

                  <button type="button" className="btn primary full" onClick={handleSaveConfig}>
                    {saveToast || 'Save & Push Live Settings'}
                  </button>
                </div>
              </section>
            )}

            {/* TAB 3: BUILT-IN EMAIL SENDER */}
            {activeTab === 'email' && (
              <section className="legal-card">
                <div className="admin-sec-head">
                  <Mail size={17} />
                  <h2>Email Sender ({config.supportEmail})</h2>
                </div>
                <p className="legal-sub">
                  Send HTML emails directly from <code>smoochpage.store</code> for customer receipts,
                  card deliveries, or support replies.
                </p>

                <div className="cat-pills" style={{ marginBottom: 12 }}>
                  <button
                    type="button"
                    className="cat-pill"
                    onClick={() => {
                      setEmailSubject('✨ Your SmoochPage Pro Pass Receipt');
                      setEmailBody(
                        'Hi there!\n\nThank you for upgrading to SmoochPage Pro! Your Keepsake Pro features are now unlocked.\n\nCreate your card anytime at https://smoochpage.store\n\nWith love,\nSmoochPage Team'
                      );
                    }}
                  >
                    🧾 Pro Receipt Template
                  </button>
                  <button
                    type="button"
                    className="cat-pill"
                    onClick={() => {
                      setEmailSubject('💌 Someone sent you a SmoochPage surprise!');
                      setEmailBody(
                        'Hey!\n\nA special interactive mini-game card is waiting for you at:\nhttps://smoochpage.store/\n\nOpen it when you have a quiet minute!'
                      );
                    }}
                  >
                    💌 Card Delivery Template
                  </button>
                </div>

                <form className="contact-form" onSubmit={handleSendEmail}>
                  <input
                    type="email"
                    required
                    placeholder="Recipient Email (e.g. customer@gmail.com)"
                    value={emailTo}
                    onChange={(e) => setEmailTo(e.target.value)}
                  />
                  <input
                    type="text"
                    required
                    placeholder="Email Subject"
                    value={emailSubject}
                    onChange={(e) => setEmailSubject(e.target.value)}
                  />
                  <textarea
                    rows={5}
                    required
                    placeholder="Write your email message..."
                    value={emailBody}
                    onChange={(e) => setEmailBody(e.target.value)}
                  />
                  {emailStatus && <p className="legal-sub" style={{ margin: 0 }}>{emailStatus}</p>}
                  <button type="submit" className="btn primary full" disabled={sendingEmail}>
                    <Send size={15} />
                    <span>{sendingEmail ? 'Sending...' : 'Send Email Now'}</span>
                  </button>
                </form>
              </section>
            )}

            {/* TAB 4: TOOLS & DIAGNOSTICS */}
            {activeTab === 'tools' && (
              <>
                <section className="legal-card">
                  <div className="admin-sec-head">
                    <SearchCode size={17} />
                    <h2>Card Link Inspector &amp; Debugger</h2>
                  </div>
                  <p className="legal-sub">
                    Paste any generated <code>smoochpage.store/.../#m=...</code> link to inspect its
                    decoded payload and check URL size.
                  </p>
                  <textarea
                    rows={2}
                    className="ks-input"
                    placeholder="Paste #m=... or full URL here..."
                    value={inspectUrl}
                    onChange={(e) => setInspectUrl(e.target.value)}
                  />
                  {decodedPreview && (
                    <div className="inspector-result">
                      <div className="inspector-meta">
                        <span>Length: {inspectUrl.length} chars</span>
                        <span>Template: {decodedPreview.k}</span>
                      </div>
                      <pre>{JSON.stringify(decodedPreview, null, 2)}</pre>
                    </div>
                  )}
                </section>

                <section className="legal-card">
                  <div className="admin-sec-head">
                    <Database size={17} />
                    <h2>Cache, Storage &amp; Razorpay Diagnostics</h2>
                  </div>
                  <div className="diag-grid">
                    <div className="diag-pill">
                      <strong>{storageStats.cardCount}</strong>
                      <span>Local Cards</span>
                    </div>
                    <div className="diag-pill">
                      <strong>{storageStats.replyCount}</strong>
                      <span>Local Replies</span>
                    </div>
                    <div className="diag-pill">
                      <strong>{storageStats.kb} KB</strong>
                      <span>Local Storage</span>
                    </div>
                  </div>

                  <div className="sec-checklist">
                    <div>
                      <CheckCircle2 size={14} /> Razorpay Orders API: <code>/api/razorpay-order.php</code>
                    </div>
                    <div>
                      <CheckCircle2 size={14} /> Razorpay HMAC-SHA256 Verify: <code>/api/razorpay-verify.php</code>
                    </div>
                    <div>
                      <CheckCircle2 size={14} /> Active Browser Pro License:{' '}
                      <strong>
                        {getProLicense() ? `${getProLicense()?.plan} (${getProLicense()?.paymentId})` : 'None'}
                      </strong>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {getProLicense() && (
                      <button
                        type="button"
                        className="btn-danger-ghost"
                        onClick={() => {
                          clearProLicense();
                          setSaveToast('License cleared');
                        }}
                      >
                        <Trash2 size={13} />
                        <span>Reset Pro License</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn-danger-ghost"
                      onClick={() => {
                        localStorage.clear();
                        setSaveToast('Cleared!');
                        window.setTimeout(() => setSaveToast(''), 2000);
                      }}
                    >
                      <Trash2 size={13} />
                      <span>Purge All Local Cache</span>
                    </button>
                  </div>
                </section>
              </>
            )}
          </div>
        )}

        <SiteFooter />
      </div>
    </div>
  );
};
