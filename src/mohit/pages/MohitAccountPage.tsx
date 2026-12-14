import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Copy, ExternalLink, LogOut, Sparkles } from 'lucide-react';
import { MohitFooter } from '../components/MohitFooter';
import { MohitNavbar } from '../components/MohitNavbar';
import { getProLicense } from '../../utils/payment';
import type { SavedCardEntry } from '../../types/card';
import '../mohit.css';

export const MohitAccountPage: React.FC = () => {
  const navigate = useNavigate();
  const [user] = useState<{ name: string; email: string } | null>(() => {
    try {
      const raw = localStorage.getItem('mohit_user_v1');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [history] = useState<SavedCardEntry[]>(() => {
    try {
      const raw = localStorage.getItem('ptrexx_card_history_v1');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const license = getProLicense();

  return (
    <div className="mohit-root">
      <div className="mohit-container">
        <MohitNavbar />

        <div className="m-blush-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: '#C8385A', textTransform: 'uppercase' }}>
              Your Studio Account
            </div>
            <h1 style={{ fontFamily: 'var(--m-font-serif)', fontSize: 28, margin: '4px 0' }}>
              {user ? `Hi, ${user.name} ✨` : 'Guest Creator'}
            </h1>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--m-mute)' }}>
              {user ? user.email : 'Sign in to sync your surprises & Pro passes'}
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <Link to="/" className="m-crimson-btn" style={{ padding: '0 18px' }}>
              + New Surprise
            </Link>
            {user && (
              <button
                type="button"
                className="m-outline-pill"
                onClick={() => {
                  localStorage.removeItem('mohit_user_v1');
                  navigate('/mohit');
                }}
              >
                <LogOut size={14} style={{ marginRight: 5 }} /> Sign out
              </button>
            )}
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
          <h2 className="m-sec-title">Your Created Surprises ({history.length})</h2>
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
              <div key={item.id} className="m-review-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                <div style={{ minWidth: 0 }}>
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
                    onClick={() => navigator.clipboard?.writeText(item.url)}
                  >
                    <Copy size={13} />
                  </button>
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="m-outline-pill"
                    style={{ height: 32, padding: '0 10px', fontSize: 12 }}
                  >
                    <ExternalLink size={13} />
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}

        <MohitFooter />
      </div>
    </div>
  );
};
