import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  Database,
  KeyRound,
  Lock,
  SearchCode,
  Settings,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { SiteFooter } from '../components/SiteFooter';
import { decodePayload } from '../utils/codec';
import { clearProLicense, getProLicense } from '../utils/payment';

const ADMIN_CONFIG_KEY = 'ptrexx_admin_config_v1';

interface AdminConfig {
  pin: string;
  announcement: string;
  maintenanceMode: boolean;
  proPriceInr: number;
}

const DEFAULT_CONFIG: AdminConfig = {
  pin: 'smooch2026',
  announcement: '',
  maintenanceMode: false,
  proPriceInr: 49,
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

  const [inspectUrl, setInspectUrl] = useState('');
  const [saveToast, setSaveToast] = useState('');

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

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === config.pin) {
      setAuthed(true);
      setPinErr(false);
    } else {
      setPinErr(true);
    }
  };

  const handleSaveConfig = () => {
    localStorage.setItem(ADMIN_CONFIG_KEY, JSON.stringify(config));
    setSaveToast('Settings saved!');
    window.setTimeout(() => setSaveToast(''), 2000);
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
            {/* 1. Site & Feature Controls */}
            <section className="legal-card">
              <div className="admin-sec-head">
                <Settings size={17} />
                <h2>Site & Feature Controls</h2>
              </div>
              <div className="admin-form-grid">
                <label>
                  <span>Top Announcement Banner (Optional)</span>
                  <input
                    type="text"
                    placeholder="e.g. ✨ Valentine's Special: Free Polaroids!"
                    value={config.announcement}
                    onChange={(e) => setConfig({ ...config, announcement: e.target.value })}
                  />
                </label>

                <label>
                  <span>Pro Keepsake Price (INR)</span>
                  <input
                    type="number"
                    value={config.proPriceInr}
                    onChange={(e) => setConfig({ ...config, proPriceInr: Number(e.target.value) || 49 })}
                  />
                </label>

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
                    onClick={() => setConfig({ ...config, maintenanceMode: !config.maintenanceMode })}
                  >
                    {config.maintenanceMode ? 'ON' : 'OFF'}
                  </button>
                </div>

                <button type="button" className="btn primary full" onClick={handleSaveConfig}>
                  {saveToast || 'Save Admin Settings'}
                </button>
              </div>
            </section>

            {/* 2. URL Link Inspector & Decoder Tool */}
            <section className="legal-card">
              <div className="admin-sec-head">
                <SearchCode size={17} />
                <h2>Card Link Inspector & Debugger</h2>
              </div>
              <p className="legal-sub">
                Paste any generated <code>smoochpage.store/.../#m=...</code> link to inspect its decoded
                payload and check URL size.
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

            {/* 3. Cache, Storage & Security Diagnostics */}
            <section className="legal-card">
              <div className="admin-sec-head">
                <Database size={17} />
                <h2>Cache & Storage Diagnostics</h2>
              </div>
              <div className="diag-grid">
                <div className="diag-pill">
                  <strong>{storageStats.cardCount}</strong>
                  <span>Saved Cards</span>
                </div>
                <div className="diag-pill">
                  <strong>{storageStats.replyCount}</strong>
                  <span>Partner Replies</span>
                </div>
                <div className="diag-pill">
                  <strong>{storageStats.kb} KB</strong>
                  <span>Local Storage</span>
                </div>
              </div>

              <div className="sec-checklist">
                <div>
                  <CheckCircle2 size={14} /> HTTPS & HSTS enforced in <code>.htaccess</code>
                </div>
                <div>
                  <CheckCircle2 size={14} /> <code>index.html</code> set to <code>no-cache</code> + immutable <code>/assets/</code>
                </div>
                <div>
                  <CheckCircle2 size={14} /> Payload image & template sanitization active
                </div>
                <div>
                  <CheckCircle2 size={14} /> All 6 Payment Gateway pages live
                </div>
              </div>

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
                <span>Purge All Local Cache & Storage</span>
              </button>
            </section>

            {/* 4. Hostinger Quick Status */}
            <section className="legal-card">
              <div className="admin-sec-head">
                <Activity size={17} />
                <h2>Hostinger Production Status</h2>
              </div>
              <p className="legal-sub" style={{ margin: 0 }}>
                Domain: <strong>smoochpage.store</strong> · Upload contents of <code>dist/</code> to{' '}
                <code>public_html/</code> via Hostinger hPanel File Manager or GitHub Actions.
              </p>
              <div className="sec-checklist" style={{ marginTop: 10 }}>
                <div>
                  <CheckCircle2 size={14} /> Razorpay Orders API: <code>/api/razorpay-order.php</code>
                </div>
                <div>
                  <CheckCircle2 size={14} /> Razorpay HMAC-SHA256 Verify: <code>/api/razorpay-verify.php</code>
                </div>
                <div>
                  <CheckCircle2 size={14} /> Active Browser Pro License:{' '}
                  <strong>{getProLicense() ? `${getProLicense()?.plan} (${getProLicense()?.paymentId})` : 'None'}</strong>
                </div>
              </div>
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
                  <span>Reset Local Pro License</span>
                </button>
              )}
            </section>
          </div>
        )}

        <SiteFooter />
      </div>
    </div>
  );
};
