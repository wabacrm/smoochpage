import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { MohitAuthModal } from '../components/MohitAuthModal';
import '../mohit.css';

export const MohitAuthPage: React.FC<{ mode?: 'auth' | 'start' }> = ({ mode = 'auth' }) => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const nextUrl = params.get('next') || '/mohit/templates';
  const backUrl = params.get('back') || '/mohit';

  const [otpMode, setOtpMode] = useState(false);
  const [email, setEmail] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');

  if (mode === 'auth') {
    return (
      <div className="mohit-root">
        <MohitAuthModal
          open={true}
          onClose={() => navigate('/mohit')}
          onSuccess={() => navigate(nextUrl)}
        />
      </div>
    );
  }

  return (
    <div className="mohit-root" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div className="m-auth-card" style={{ maxWidth: 420, padding: 28, textAlign: 'center' }}>
        <div style={{ fontSize: 11.5, fontWeight: 700, color: '#C8385A', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
          Step 1 of 2
        </div>
        <h1 style={{ fontFamily: 'var(--m-font-serif)', fontSize: 28, margin: '8px 0 6px' }}>
          You&apos;re on your way! 🎉
        </h1>
        <p style={{ fontSize: 13.5, color: 'var(--m-mute)', margin: '0 0 22px' }}>
          {otpMode
            ? 'Enter your email to receive an instant 6-digit sign-in code'
            : 'Sign in once so your drafts and private links stay safe'}
        </p>

        {!otpMode ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <button
              type="button"
              className="m-auth-cta"
              onClick={() => {
                localStorage.setItem('mohit_user_v1', JSON.stringify({ name: 'Mohit', email: 'mohit@smoochpage.store' }));
                navigate(nextUrl);
              }}
            >
              Continue with Google
            </button>
            <button
              type="button"
              style={{ background: 'none', border: 'none', color: '#6B555D', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}
              onClick={() => setOtpMode(true)}
            >
              Sign in with email code instead
            </button>
          </div>
        ) : (
          <form
            style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
            onSubmit={(e) => {
              e.preventDefault();
              if (!otpSent) {
                setOtpSent(true);
              } else {
                localStorage.setItem('mohit_user_v1', JSON.stringify({ name: email.split('@')[0] || 'Creator', email }));
                navigate(nextUrl);
              }
            }}
          >
            <input
              type="email"
              required
              className="m-auth-input"
              placeholder="yourname@gmail.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            {otpSent && (
              <input
                type="text"
                required
                maxLength={6}
                className="m-auth-input"
                placeholder="Enter 6-digit code (e.g. 123456)"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
              />
            )}
            <button type="submit" className="m-auth-cta">
              {otpSent ? 'Verify & Continue →' : 'Send Sign-In Code →'}
            </button>
            <button
              type="button"
              style={{ background: 'none', border: 'none', color: '#6B555D', fontSize: 12.5, cursor: 'pointer' }}
              onClick={() => {
                setOtpMode(false);
                setOtpSent(false);
              }}
            >
              ← Back to Google sign in
            </button>
          </form>
        )}

        <div style={{ marginTop: 20, fontSize: 12 }}>
          <Link to={backUrl} style={{ color: '#9E858E', textDecoration: 'none' }}>
            ← Back to SmoochPage
          </Link>
        </div>
      </div>
    </div>
  );
};
