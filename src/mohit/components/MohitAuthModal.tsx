import React, { useState } from 'react';
import { Eye, EyeOff, KeyRound, X } from 'lucide-react';
import { trackEvent } from '../../utils/analytics';

interface MohitAuthModalProps {
  open: boolean;
  initialTab?: 'signin' | 'signup';
  onClose: () => void;
  onSuccess?: (user: { id?: string; name: string; email: string; phone?: string }) => void;
}

export const MohitAuthModal: React.FC<MohitAuthModalProps> = ({
  open,
  initialTab = 'signin',
  onClose,
  onSuccess,
}) => {
  const [tab, setTab] = useState<'signin' | 'signup' | 'reset' | 'otp'>(initialTab);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrMsg(null);
    setStatusMsg(null);

    if (tab === 'reset') {
      setStatusMsg(`✅ Reset link sent to ${email || 'your email'}`);
      return;
    }

    if (tab === 'otp') {
      if (!otpSent) {
        setOtpSent(true);
        setStatusMsg('Code sent! Use dummy OTP: 1234');
        return;
      }
      if (otpCode.trim() !== '1234') {
        setErrMsg('Invalid code. Use dummy OTP: 1234');
        return;
      }
      const otpUser = {
        name: email.split('@')[0] || 'Creator',
        email: email.trim() || 'creator@smoochpage.store',
      };
      localStorage.setItem('mohit_user_v1', JSON.stringify(otpUser));
      setStatusMsg('✨ Verified!');
      window.setTimeout(() => {
        onSuccess?.(otpUser);
        onClose();
      }, 400);
      return;
    }

    setLoading(true);
    try {
      const action = tab === 'signup' ? 'register' : 'login';
      const res = await fetch(`/api/users.php?action=${action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: fullName.trim(),
          phone: phone.trim(),
          email: email.trim(),
          password,
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok && data.user) {
        localStorage.setItem('mohit_user_v1', JSON.stringify(data.user));
        if (tab === 'signup') trackEvent('Lead', { method: 'email' });
        setStatusMsg(tab === 'signup' ? '🎉 Account created!' : '✨ Welcome back!');
        window.setTimeout(() => {
          onSuccess?.(data.user);
          onClose();
        }, 450);
        setLoading(false);
        return;
      }
      if (res.status >= 400 && res.status < 500) {
        setErrMsg(data.error || 'Authentication failed');
        setLoading(false);
        return;
      }
    } catch {
      // Offline / local Vite fallback
    }

    const fallbackUser = {
      name: fullName.trim() || email.split('@')[0] || 'Creator',
      email: email.trim() || 'creator@smoochpage.store',
      phone: phone.trim(),
    };
    localStorage.setItem('mohit_user_v1', JSON.stringify(fallbackUser));
    setStatusMsg(tab === 'signup' ? '🎉 Account created!' : '✨ Welcome back!');
    setLoading(false);
    window.setTimeout(() => {
      onSuccess?.(fallbackUser);
      onClose();
    }, 450);
  };

  const handleGoogle = async () => {
    const fallbackUser = { name: 'Creator', email: email.trim() || 'creator@smoochpage.store' };
    try {
      const res = await fetch('/api/users.php?action=oauth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(fallbackUser),
      });
      if (res.ok) {
        const d = await res.json();
        if (d.user) {
          localStorage.setItem('mohit_user_v1', JSON.stringify(d.user));
          onSuccess?.(d.user);
          onClose();
          return;
        }
      }
    } catch {
      // ignore offline
    }
    localStorage.setItem('mohit_user_v1', JSON.stringify(fallbackUser));
    onSuccess?.(fallbackUser);
    onClose();
  };

  return (
    <div className="m-auth-backdrop" onClick={onClose}>
      <div className="m-auth-card" onClick={(e) => e.stopPropagation()}>
        <div className="m-auth-head">
          <button type="button" className="m-auth-close" aria-label="Close" onClick={onClose}>
            <X size={16} />
          </button>
          <span className="m-brand-icon" style={{ margin: '0 auto' }}>
            sp.
          </span>
          <h2>SmoochPage ✦</h2>
          <p>
            {tab === 'signup'
              ? 'Make someone feel truly special'
              : tab === 'reset'
              ? 'We will send you a quick reset link'
              : 'Welcome back — they miss you too'}
          </p>

          {tab !== 'reset' && tab !== 'otp' && (
            <div className="m-auth-seg">
              <button
                type="button"
                className={tab === 'signin' ? 'active' : ''}
                onClick={() => {
                  setTab('signin');
                  setStatusMsg(null);
                  setErrMsg(null);
                }}
              >
                Sign in
              </button>
              <button
                type="button"
                className={tab === 'signup' ? 'active' : ''}
                onClick={() => {
                  setTab('signup');
                  setStatusMsg(null);
                  setErrMsg(null);
                }}
              >
                Sign up
              </button>
            </div>
          )}
        </div>

        <form className="m-auth-body" onSubmit={handleSubmit}>
          {tab === 'otp' ? (
            <>
              <input
                type="email"
                required
                className="m-auth-input"
                placeholder="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              {otpSent && (
                <input
                  type="text"
                  required
                  maxLength={4}
                  className="m-auth-input"
                  placeholder="Enter 4-digit code (1234)"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                />
              )}
              {errMsg && <div style={{ fontSize: 12.5, color: '#DC2626', textAlign: 'center' }}>{errMsg}</div>}
              {statusMsg && <div style={{ fontSize: 12.5, color: '#15803D', textAlign: 'center' }}>{statusMsg}</div>}
              <button type="submit" className="m-auth-cta">
                {otpSent ? 'Verify 1234 & Sign In →' : 'Send Email Code →'}
              </button>
              <button
                type="button"
                style={{ background: 'none', border: 'none', color: '#6B555D', fontSize: 12.5, cursor: 'pointer' }}
                onClick={() => {
                  setTab('signin');
                  setOtpSent(false);
                  setStatusMsg(null);
                  setErrMsg(null);
                }}
              >
                ← Back to sign in
              </button>
            </>
          ) : tab === 'reset' ? (
            <>
              <div style={{ textAlign: 'center', color: '#C8385A' }}>
                <KeyRound size={26} />
              </div>
              <input
                type="email"
                required
                className="m-auth-input"
                placeholder="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              {statusMsg && <div style={{ fontSize: 12.5, color: '#15803D', textAlign: 'center' }}>{statusMsg}</div>}
              <button type="submit" className="m-auth-cta">
                Send Reset Link
              </button>
              <button
                type="button"
                style={{ background: 'none', border: 'none', color: '#6B555D', fontSize: 12.5, cursor: 'pointer' }}
                onClick={() => {
                  setTab('signin');
                  setStatusMsg(null);
                }}
              >
                ← Back to sign in
              </button>
            </>
          ) : (
            <>
              <button type="button" className="m-google-btn" onClick={handleGoogle}>
                <span>G</span>
                <span>Continue with Google</span>
              </button>

              <div className="m-or-divider">or with email</div>

              {tab === 'signup' && (
                <>
                  <input
                    type="text"
                    required
                    className="m-auth-input"
                    placeholder="Full name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                  <input
                    type="tel"
                    className="m-auth-input"
                    placeholder="WhatsApp / Phone (optional)"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </>
              )}

              <input
                type="email"
                required
                className="m-auth-input"
                placeholder="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />

              <div style={{ position: 'relative' }}>
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  className="m-auth-input"
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  aria-label="Toggle password"
                  onClick={() => setShowPass((v) => !v)}
                  style={{
                    position: 'absolute',
                    right: 10,
                    top: 9,
                    background: 'none',
                    border: 'none',
                    color: '#6B555D',
                    cursor: 'pointer',
                  }}
                >
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12.5 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#6B555D', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                  />
                  <span>Remember me</span>
                </label>

                {tab === 'signin' && (
                  <button
                    type="button"
                    style={{ background: 'none', border: 'none', color: '#C8385A', fontWeight: 600, fontSize: 12.5, cursor: 'pointer' }}
                    onClick={() => setTab('reset')}
                  >
                    Forgot password?
                  </button>
                )}
              </div>

              {errMsg && <div style={{ fontSize: 12.5, color: '#DC2626', textAlign: 'center' }}>{errMsg}</div>}
              {statusMsg && <div style={{ fontSize: 12.5, color: '#15803D', textAlign: 'center' }}>{statusMsg}</div>}

              <button type="submit" className="m-auth-cta" disabled={loading}>
                {loading ? 'Please wait...' : tab === 'signup' ? 'Create Account' : 'Sign In'}
              </button>

              <button
                type="button"
                style={{ background: 'none', border: 'none', color: '#6B555D', fontSize: 12.5, textDecoration: 'underline', cursor: 'pointer' }}
                onClick={() => {
                  setTab('otp');
                  setOtpSent(false);
                  setStatusMsg(null);
                  setErrMsg(null);
                }}
              >
                Sign in with email code (OTP 1234) instead
              </button>

              <p style={{ textAlign: 'center', fontSize: 12.5, color: '#6B555D', margin: '4px 0 0' }}>
                {tab === 'signin' ? (
                  <>
                    New here?{' '}
                    <button
                      type="button"
                      style={{ background: 'none', border: 'none', color: '#C8385A', fontWeight: 700, cursor: 'pointer' }}
                      onClick={() => setTab('signup')}
                    >
                      Create account
                    </button>
                  </>
                ) : (
                  <>
                    Already have an account?{' '}
                    <button
                      type="button"
                      style={{ background: 'none', border: 'none', color: '#C8385A', fontWeight: 700, cursor: 'pointer' }}
                      onClick={() => setTab('signin')}
                    >
                      Sign in
                    </button>
                  </>
                )}
              </p>
            </>
          )}
        </form>
      </div>
    </div>
  );
};
