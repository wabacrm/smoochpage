import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { X } from 'lucide-react';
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
  const [otpError, setOtpError] = useState('');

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
    <div className="mohit-root" style={{ minHeight: '100vh', background: '#FAF7F5', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div className="m-auth-card" style={{ maxWidth: 410, padding: '28px 26px 26px', textAlign: 'center', position: 'relative', background: '#fff' }}>
        <button
          type="button"
          className="m-auth-close"
          aria-label="Close"
          onClick={() => navigate(backUrl)}
          style={{ border: '1px solid var(--m-line)' }}
        >
          <X size={16} />
        </button>

        <h1 style={{ fontFamily: 'var(--m-font-serif)', fontSize: 30, fontWeight: 700, margin: '8px 0 8px', textAlign: 'left' }}>
          You&apos;re on your way! 🎉
        </h1>
        <p style={{ fontSize: 14, color: 'var(--m-mute)', margin: '0 0 24px', textAlign: 'left', lineHeight: 1.5 }}>
          {otpMode
            ? 'Enter your email to receive a quick verification code (use dummy OTP: 1234).'
            : 'Sign in with Google—it only takes a few seconds.'}
        </p>

        {!otpMode ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <button
              type="button"
              className="m-auth-cta"
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}
              onClick={() => {
                localStorage.setItem(
                  'mohit_user_v1',
                  JSON.stringify({ name: 'Mohit', email: 'mohit@smoochpage.store', verified: true })
                );
                navigate(nextUrl);
              }}
            >
              <span style={{ width: 22, height: 22, borderRadius: '50%', background: '#fff', color: '#C8385A', fontWeight: 800, fontSize: 13, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                G
              </span>
              <span>Continue with Google</span>
            </button>

            <button
              type="button"
              style={{ background: 'none', border: 'none', color: '#6B555D', fontSize: 13, fontWeight: 500, textDecoration: 'underline', textUnderlineOffset: 3, cursor: 'pointer' }}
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
              setOtpError('');
              if (!otpSent) {
                setOtpSent(true);
              } else {
                if (otpCode.trim() !== '1234') {
                  setOtpError('Invalid code. Use dummy OTP: 1234');
                  return;
                }
                localStorage.setItem(
                  'mohit_user_v1',
                  JSON.stringify({ name: email.split('@')[0] || 'Creator', email: email.trim(), verified: true })
                );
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
              <>
                <input
                  type="text"
                  required
                  maxLength={4}
                  className="m-auth-input"
                  placeholder="Enter 4-digit code (1234)"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                />
                <span style={{ fontSize: 11.5, color: '#15803D', textAlign: 'left' }}>
                  Dummy OTP for testing: <strong>1234</strong>
                </span>
              </>
            )}
            {otpError && <span style={{ fontSize: 12, color: '#DC2626', textAlign: 'left' }}>{otpError}</span>}
            <button type="submit" className="m-auth-cta">
              {otpSent ? 'Verify 1234 & Continue →' : 'Send Sign-In Code →'}
            </button>
            <button
              type="button"
              style={{ background: 'none', border: 'none', color: '#6B555D', fontSize: 12.5, cursor: 'pointer' }}
              onClick={() => {
                setOtpMode(false);
                setOtpSent(false);
                setOtpError('');
              }}
            >
              ← Back to Google sign in
            </button>
          </form>
        )}

        <div style={{ marginTop: 22, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
          <div style={{ display: 'flex', gap: 5 }}>
            <span style={{ width: 20, height: 6, borderRadius: 9999, background: '#C8385A' }} />
            <span style={{ width: 6, height: 6, borderRadius: 9999, background: '#E5E7EB' }} />
          </div>
          <span style={{ fontSize: 11.5, color: '#9E858E' }}>Step 1 of 2</span>
          <Link to={backUrl} style={{ fontSize: 11.5, color: '#9E858E', textDecoration: 'none', marginTop: 4 }}>
            ← Back to SmoochPage
          </Link>
        </div>
      </div>
    </div>
  );
};
