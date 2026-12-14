import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, ExternalLink, LogOut, QrCode, Sparkles, Trash2, X } from 'lucide-react';
import { MohitFooter } from '../components/MohitFooter';
import { MohitNavbar } from '../components/MohitNavbar';
import { getProLicense } from '../../utils/payment';
import type { SavedCardEntry } from '../../types/card';
import '../mohit.css';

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
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const license = getProLicense();

  const handleDelete = (id: string) => {
    const next = history.filter((h) => h.id !== id);
    setHistory(next);
    localStorage.setItem('ptrexx_card_history_v1', JSON.stringify(next));
  };

  return (
    <div className="mohit-root">
      <div className="mohit-container">
        <MohitNavbar />

        {!user ? (
          <div className="m-editorial-panel" style={{ maxWidth: 460, margin: '28px auto', textAlign: 'center' }}>
            <h1 className="m-editorial-h2">Sign in to view your account</h1>
            <p className="m-panel-lead">
              Access your published surprises, QR codes, and Pro keepsake passes in one place.
            </p>
            <button
              type="button"
              className="m-crimson-btn"
              style={{ width: '100%' }}
              onClick={() => navigate('/mohit/auth?next=/mohit/account')}
            >
              Sign in / Create Account →
            </button>
          </div>
        ) : (
          <>
            <div className="m-blush-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <div style={{ fontSize: 11.5, fontWeight: 700, color: '#C8385A', textTransform: 'uppercase' }}>
                  Verified Session Active
                </div>
                <h1 className="m-editorial-h2" style={{ margin: '4px 0' }}>
                  Hi, {user.name} ✨
                </h1>
                <p style={{ margin: 0, fontSize: 13, color: 'var(--m-mute)' }}>{user.email}</p>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <Link to="/mohit/templates" className="m-crimson-btn" style={{ padding: '0 18px' }}>
                  + New Surprise
                </Link>
                <button
                  type="button"
                  className="m-outline-pill"
                  onClick={() => {
                    localStorage.removeItem('mohit_user_v1');
                    setUser(null);
                  }}
                >
                  <LogOut size={14} style={{ marginRight: 5 }} /> Sign out
                </button>
              </div>
            </div>

            {/* Pro Pass Card */}
            <div className="m-review-card" style={{ marginBottom: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <strong style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Sparkles size={15} color="#C8385A" />
                  {license ? `Active Plan: ${license.plan}` : 'Free Starter Plan'}
                </strong>
                <span style={{ fontSize: 12.5, color: 'var(--m-mute)' }}>
                  {license ? `Payment ID: ${license.paymentId}` : 'Upgrade anytime for ₹49 to unlock Pro Keepsake perks'}
                </span>
              </div>
              <Link to="/pricing" className="m-outline-pill" style={{ height: 34, fontSize: 12.5 }}>
                {license ? 'View Plans' : 'Upgrade to Pro'}
              </Link>
            </div>

            {/* Saved Surprises */}
            <div className="m-sec-head">
              <h2 className="m-editorial-h2">Your Published Surprises ({history.length})</h2>
            </div>

            {history.length === 0 ? (
              <div className="m-review-card" style={{ textAlign: 'center', padding: 28 }}>
                <p style={{ color: 'var(--m-mute)', margin: '0 0 12px' }}>You haven&apos;t created a surprise yet.</p>
                <Link to="/mohit/templates" className="m-crimson-btn" style={{ padding: '0 22px' }}>
                  Browse Templates
                </Link>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {history.map((item) => (
                  <div key={item.id} className="m-review-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <strong>{item.payload.k.toUpperCase()} → {item.payload.t}</strong>
                      <div style={{ fontSize: 12.5, color: 'var(--m-mute)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 420 }}>
                        {item.payload.m}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="m-outline-pill"
                        style={{ height: 32, padding: '0 10px', fontSize: 12 }}
                        onClick={() => {
                          navigator.clipboard?.writeText(item.url);
                          setCopiedId(item.id);
                          window.setTimeout(() => setCopiedId(null), 1600);
                        }}
                        title="Copy link"
                      >
                        {copiedId === item.id ? <Check size={13} /> : <Copy size={13} />}
                      </button>
                      <button
                        type="button"
                        className="m-outline-pill"
                        style={{ height: 32, padding: '0 10px', fontSize: 12 }}
                        onClick={() => setQrUrl(item.url)}
                        title="QR Code"
                      >
                        <QrCode size={13} />
                      </button>
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="m-outline-pill"
                        style={{ height: 32, padding: '0 10px', fontSize: 12 }}
                        title="Open link"
                      >
                        <ExternalLink size={13} />
                      </a>
                      <button
                        type="button"
                        className="m-outline-pill"
                        style={{ height: 32, padding: '0 10px', fontSize: 12, color: '#DC2626' }}
                        onClick={() => handleDelete(item.id)}
                        title="Delete"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}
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
