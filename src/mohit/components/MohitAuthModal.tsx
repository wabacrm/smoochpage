import React, { useState } from 'react';
import { Eye, EyeOff, KeyRound, X } from 'lucide-react';

interface MohitAuthModalProps {
  open: boolean;
  initialTab?: 'signin' | 'signup';
  onClose: () => void;
  onSuccess?: (user: { name: string; email: string }) => void;
}

export const MohitAuthModal: React.FC<MohitAuthModalProps> = ({
  open,
  initialTab = 'signin',
  onClose,
  onSuccess,
}) => {
  const [tab, setTab] = useState<'signin' | 'signup' | 'reset'>(initialTab);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [remember, setRemember] = useState(true);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (tab === 'reset') {
      setStatusMsg(`✅ Reset link sent to ${email || 'your email'}`);
      return;
    }
    const user = {
      name: fullName.trim() || email.split('@')[0] || 'Creator',
      email: email.trim() || 'creator@smoochpage.store',
    };
    localStorage.setItem('mohit_user_v1', JSON.stringify(user));
    setStatusMsg(tab === 'signup' ? '🎉 Account created!' : '✨ Welcome back!');
    window.setTimeout(() => {
      onSuccess?.(user);
      onClose();
    }, 650);
  };

  const handleGoogle = () => {
    const user = { name: 'Mohit', email: 'mohit@smoochpage.store' };
    localStorage.setItem('mohit_user_v1', JSON.stringify(user));
    onSuccess?.(user);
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

          {tab !== 'reset' && (
            <div className="m-auth-seg">
              <button
                type="button"
                className={tab === 'signin' ? 'active' : ''}
                onClick={() => {
                  setTab('signin');
                  setStatusMsg(null);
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
                }}
              >
                Sign up
              </button>
            </div>
          )}
        </div>

        <form className="m-auth-body" onSubmit={handleSubmit}>
          {tab === 'reset' ? (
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
                <input
                  type="text"
                  required
                  className="m-auth-input"
                  placeholder="Full name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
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

              {statusMsg && <div style={{ fontSize: 12.5, color: '#15803D', textAlign: 'center' }}>{statusMsg}</div>}

              <button type="submit" className="m-auth-cta">
                {tab === 'signup' ? 'Create Account' : 'Sign In'}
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
