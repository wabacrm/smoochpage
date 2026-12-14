import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, Home, LogOut, QrCode, X } from 'lucide-react';
import { MohitFooter } from '../components/MohitFooter';
import { getProLicense } from '../../utils/payment';
import type { SavedCardEntry } from '../../types/card';
import '../mohit.css';

type ProfileTab = 'gifts' | 'wishlist' | 'refer' | 'settings';

export const MohitAccountPage: React.FC = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<{ name: string; email: string } | null>(() => {
    try {
      const raw = localStorage.getItem('mohit_user_v1');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [history, setHistory] = useState<SavedCardEntry[]>(() => {
    try {
      const raw = localStorage.getItem('ptrexx_card_history_v1');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [tab, setTab] = useState<ProfileTab>('gifts');
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(user?.name || '');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const license = getProLicense();

  const handleSaveName = () => {
    if (!user || !nameInput.trim()) {
      setEditingName(false);
      return;
    }
    const updated = { ...user, name: nameInput.trim() };
    setUser(updated);
    localStorage.setItem('mohit_user_v1', JSON.stringify(updated));
    setEditingName(false);
  };

  return (
    <div className="mohit-root" style={{ background: '#FAF7F5', minHeight: '100vh' }}>
      <div className="mohit-container" style={{ maxWidth: 560 }}>
        {/* Top Bar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
          <Link to="/mohit" className="m-outline-pill" style={{ height: 34, padding: '0 12px', fontSize: 12.5, background: '#fff' }}>
            <Home size={14} style={{ marginRight: 5 }} /> Home
          </Link>
          <Link to="/mohit/templates" className="m-crimson-btn" style={{ flex: 'none', height: 34, padding: '0 14px', fontSize: 12.5 }}>
            + New gift
          </Link>
        </div>

        {!user ? (
          <div className="m-gift-card-box" style={{ textAlign: 'center', padding: 32 }}>
            <h1 className="m-editorial-h2">Sign in to view your gifts</h1>
            <p className="m-panel-lead">Manage your live gifts, analytics, and Pro passes.</p>
            <button type="button" className="m-crimson-btn" style={{ width: '100%' }} onClick={() => navigate('/mohit/auth?next=/mohit/account')}>
              Sign in / Create Account →
            </button>
          </div>
        ) : (
          <>
            {/* Profile Summary Card */}
            <div className="m-gift-card-box" style={{ textAlign: 'center', marginBottom: 18 }}>
              <div className="m-profile-avatar-btn large" style={{ width: 64, height: 64, fontSize: 24, margin: '0 auto 10px' }}>
                {user.name.slice(0, 1).toUpperCase()}
              </div>

              {editingName ? (
                <div style={{ display: 'flex', gap: 6, justifyContent: 'center', marginBottom: 8 }}>
                  <input
                    type="text"
                    className="m-auth-input"
                    style={{ maxWidth: 180, height: 34 }}
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                  />
                  <button type="button" className="m-crimson-btn" style={{ flex: 'none', height: 34, padding: '0 12px', fontSize: 12 }} onClick={handleSaveName}>
                    Save
                  </button>
                </div>
              ) : (
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <h1 className="m-editorial-h2" style={{ margin: 0 }}>{user.name}</h1>
                  <button
                    type="button"
                    onClick={() => {
                      setNameInput(user.name);
                      setEditingName(true);
                    }}
                    style={{ background: '#FFF0F3', color: '#C8385A', border: 'none', borderRadius: 9999, padding: '2px 9px', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
                  >
                    Edit
                  </button>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 6, flexWrap: 'wrap', fontSize: 12, color: 'var(--m-mute)' }}>
                <span>· Since Dec 2026</span>
                <span style={{ background: '#EFF6FF', color: '#1D4ED8', padding: '2px 8px', borderRadius: 9999, fontWeight: 600 }}>
                  G Google Verified
                </span>
              </div>

              <div style={{ display: 'inline-block', marginTop: 8, background: '#EFF6FF', color: '#1D4ED8', padding: '3px 10px', borderRadius: 9999, fontSize: 11.5, fontWeight: 600 }}>
                🎁 {license ? `Pro Active: ${license.plan}` : 'Free trial: Available'}
              </div>

              {/* 4-Stat Bar */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, borderTop: '1px solid var(--m-line)', paddingTop: 14, marginTop: 16 }}>
                <div>
                  <strong style={{ fontSize: 20, display: 'block' }}>{history.length}</strong>
                  <span style={{ fontSize: 10.5, color: 'var(--m-soft)' }}>GIFTS</span>
                </div>
                <div>
                  <strong style={{ fontSize: 20, display: 'block' }}>0</strong>
                  <span style={{ fontSize: 10.5, color: 'var(--m-soft)' }}>OPENS</span>
                </div>
                <div>
                  <strong style={{ fontSize: 20, display: 'block' }}>{history.length}</strong>
                  <span style={{ fontSize: 10.5, color: 'var(--m-soft)' }}>LIVE</span>
                </div>
                <div>
                  <strong style={{ fontSize: 20, display: 'block' }}>0</strong>
                  <span style={{ fontSize: 10.5, color: 'var(--m-soft)' }}>SESSIONS</span>
                </div>
              </div>
            </div>

            {/* Profile Tabs */}
            <div className="m-jump-nav" style={{ position: 'relative', top: 0, background: 'transparent', boxShadow: 'none', margin: '0 0 16px', padding: 0 }}>
              <button type="button" className={`m-tab-btn ${tab === 'gifts' ? 'active' : ''}`} onClick={() => setTab('gifts')}>
                My Gifts ({history.length})
              </button>
              <button type="button" className={`m-tab-btn ${tab === 'wishlist' ? 'active' : ''}`} onClick={() => setTab('wishlist')}>
                Wishlist
              </button>
              <button type="button" className={`m-tab-btn ${tab === 'refer' ? 'active' : ''}`} onClick={() => setTab('refer')}>
                Refer &amp; Earn
              </button>
              <button type="button" className={`m-tab-btn ${tab === 'settings' ? 'active' : ''}`} onClick={() => setTab('settings')}>
                Settings
              </button>
            </div>

            {/* Tab Content */}
            {tab === 'gifts' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {history.length === 0 ? (
                  <div className="m-gift-card-box" style={{ textAlign: 'center', padding: 28 }}>
                    <p style={{ color: 'var(--m-mute)', margin: '0 0 12px' }}>No live gifts yet.</p>
                    <Link to="/mohit/templates" className="m-crimson-btn" style={{ padding: '0 22px' }}>
                      Create Your First Gift
                    </Link>
                  </div>
                ) : (
                  history.map((item) => (
                    <div key={item.id} className="m-gift-card-box">
                      <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 10 }}>
                        <div style={{ width: 54, height: 54, borderRadius: 12, background: '#FFF0F5', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 26, flexShrink: 0 }}>
                          🎁
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <strong style={{ fontSize: 15, display: 'block' }}>{item.payload.t}&apos;s Gift</strong>
                          <span style={{ fontSize: 12, color: 'var(--m-mute)' }}>{item.payload.oc || item.payload.k}</span>
                          <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                            <span style={{ background: '#DCFCE7', color: '#15803D', fontSize: 10.5, fontWeight: 700, padding: '1px 7px', borderRadius: 9999 }}>
                              • Active
                            </span>
                            <span style={{ background: '#FEF3C7', color: '#B45309', fontSize: 10.5, fontWeight: 700, padding: '1px 7px', borderRadius: 9999 }}>
                              3d left
                            </span>
                          </div>
                        </div>
                      </div>

                      <div style={{ background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: 12, padding: '8px 10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, fontSize: 12 }}>
                        <span style={{ color: '#92400E' }}>Expires in 3 days — keep it live</span>
                        <Link to="/pricing" className="m-crimson-btn" style={{ flex: 'none', height: 28, padding: '0 12px', fontSize: 11.5 }}>
                          Extend
                        </Link>
                      </div>

                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <a href={item.url} target="_blank" rel="noopener noreferrer" className="m-crimson-btn" style={{ flex: 'none', height: 32, padding: '0 14px', fontSize: 12 }}>
                          Open ↗
                        </a>
                        <button
                          type="button"
                          className="m-outline-pill"
                          style={{ height: 32, padding: '0 12px', fontSize: 12 }}
                          onClick={() => {
                            navigator.clipboard?.writeText(item.url);
                            setCopiedId(item.id);
                            window.setTimeout(() => setCopiedId(null), 1500);
                          }}
                        >
                          {copiedId === item.id ? <Check size={12} /> : <Copy size={12} />}
                          <span style={{ marginLeft: 4 }}>{copiedId === item.id ? 'Copied' : 'Share'}</span>
                        </button>
                        <button
                          type="button"
                          className="m-outline-pill"
                          style={{ height: 32, padding: '0 12px', fontSize: 12 }}
                          onClick={() => setQrUrl(item.url)}
                        >
                          <QrCode size={12} style={{ marginRight: 4 }} /> QR
                        </button>
                        <Link to={`/mohit/analytics/${item.id}`} className="m-outline-pill" style={{ height: 32, padding: '0 12px', fontSize: 12 }}>
                          Analytics
                        </Link>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === 'wishlist' && (
              <div className="m-gift-card-box" style={{ textAlign: 'center', padding: 28 }}>
                <p style={{ color: 'var(--m-mute)', margin: '0 0 12px' }}>Save your favorite templates while browsing.</p>
                <Link to="/mohit/templates" className="m-outline-pill">Explore Templates</Link>
              </div>
            )}

            {tab === 'refer' && (
              <div className="m-gift-card-box">
                <strong style={{ fontSize: 15 }}>Share SmoochPage &amp; Get 20% Off</strong>
                <p style={{ fontSize: 13, color: 'var(--m-mute)', margin: '6px 0 12px' }}>
                  Share code <strong>LOVE20</strong> with friends for 20% off any Pro Keepsake!
                </p>
                <button
                  type="button"
                  className="m-crimson-btn"
                  onClick={() => navigator.clipboard?.writeText('https://smoochpage.store/mohit')}
                >
                  Copy Referral Link
                </button>
              </div>
            )}

            {tab === 'settings' && (
              <div className="m-gift-card-box" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ fontSize: 13 }}>
                  <strong>Account Email:</strong> {user.email}
                </div>
                <button
                  type="button"
                  className="m-outline-pill"
                  onClick={() => {
                    localStorage.removeItem('mohit_user_v1');
                    setUser(null);
                  }}
                >
                  <LogOut size={14} style={{ marginRight: 6 }} /> Sign out
                </button>
                <button
                  type="button"
                  className="m-outline-pill"
                  style={{ color: '#DC2626' }}
                  onClick={() => {
                    localStorage.removeItem('ptrexx_card_history_v1');
                    setHistory([]);
                  }}
                >
                  Delete All Local Gifts
                </button>
              </div>
            )}
          </>
        )}

        <MohitFooter />
      </div>

      {qrUrl && (
        <div className="m-auth-backdrop" onClick={() => setQrUrl(null)}>
          <div className="m-auth-card" style={{ maxWidth: 340, padding: 24, textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <strong>Scan to Open</strong>
              <button type="button" className="modal-close" aria-label="Close" onClick={() => setQrUrl(null)}>
                <X size={16} />
              </button>
            </div>
            <div style={{ background: '#fff', padding: 14, borderRadius: 14, display: 'inline-block', border: '1px solid var(--m-line)' }}>
              <QRCodeSVG value={qrUrl} size={180} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
