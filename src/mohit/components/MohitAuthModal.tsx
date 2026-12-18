import { stage } from '../../utils/funnel';
import { useStage } from '../../utils/useStage';
import React, { useState } from 'react';
import { Eye, EyeOff, KeyRound, X } from 'lucide-react';
import {
  loginWithEmail,
  loginWithGoogle,
  registerWithEmail,
  sendPasswordReset,
  type AppUser,
} from '../../lib/auth';
import { trackEvent } from '../../utils/analytics';
import { BrandLogo } from '../../components/BrandLogo';

interface MohitAuthModalProps {
  open: boolean;
  initialTab?: 'signin' | 'signup';
  onClose: () => void;
  onSuccess?: (user: AppUser) => void;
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
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const creating = /^\/(create\/|old(?:\/|$))/.test(window.location.pathname);
  useStage('login_prompt', open && creating);
  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrMsg(null);
    setStatusMsg(null);
    setLoading(true);

    try {
      if (tab === 'reset') {
        await sendPasswordReset(email);
        setStatusMsg(`✅ Password reset link sent to ${email.trim()}`);
        setLoading(false);
        return;
      }

      const syncedUser =
        tab === 'signup'
          ? await registerWithEmail({ email, password, name: fullName })
          : await loginWithEmail({ email, password, remember });

      if (tab === 'signup') {
        trackEvent('Lead', { method: 'email' });
      }
      setStatusMsg(tab === 'signup' ? '🎉 Account created!' : '✨ Welcome back!');
      window.setTimeout(() => {
        if (creating) stage('login_completed');
        setPassword('');
        setStatusMsg(null);
        onSuccess?.(syncedUser);
        onClose();
      }, 350);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setErrMsg(null);
    setStatusMsg(null);
    setLoading(true);
    try {
      const syncedUser = await loginWithGoogle();
      trackEvent('Lead', { method: 'google' });
      setStatusMsg('✨ Signed in with Google!');
      window.setTimeout(() => {
        if (creating) stage('login_completed');
        setPassword('');
        setStatusMsg(null);
        onSuccess?.(syncedUser);
        onClose();
      }, 250);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Google sign-in failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mohit-root m-auth-backdrop" style={{zIndex: 10000, minHeight: 0}} onClick={onClose}>
      <div className="m-auth-card" role="dialog" aria-modal="true" aria-label="Sign in" style={{maxHeight:"94dvh",overflowY:"auto"}} onClick={(e) => e.stopPropagation()}>
        <div className="m-auth-head">
          <button type="button" className="m-auth-close" aria-label="Close" onClick={onClose}>
            <X size={16} />
          </button>
          <span className="m-brand-icon" style={{ width: 48, height: 48, margin: '0 auto' }}>
            <BrandLogo alt="SmoochPage" />
          </span>
          <h2>SmoochPage ✦</h2>
          <p>
            {creating && tab !== 'reset' ? 'Sign in to publish. Your draft stays here while you sign in.' : tab === 'signup'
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
              {errMsg && <div style={{ fontSize: 12.5, color: '#DC2626', textAlign: 'center' }}>{errMsg}</div>}
              {statusMsg && <div style={{ fontSize: 12.5, color: '#15803D', textAlign: 'center' }}>{statusMsg}</div>}
              <button type="submit" className="m-auth-cta" disabled={loading}>
                {loading ? 'Sending...' : 'Send Reset Link'}
              </button>
              <button
                type="button"
                style={{ background: 'none', border: 'none', color: '#6B555D', fontSize: 12.5, cursor: 'pointer' }}
                onClick={() => {
                  setTab('signin');
                  setStatusMsg(null);
                  setErrMsg(null);
                }}
              >
                ← Back to sign in
              </button>
            </>
          ) : (
            <>
              <button type="button" className="m-google-btn" onClick={handleGoogle} disabled={loading}>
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
                  minLength={6}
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
                    onClick={() => {
                      setTab('reset');
                      setStatusMsg(null);
                      setErrMsg(null);
                    }}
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

              <p style={{ textAlign: 'center', fontSize: 12.5, color: '#6B555D', margin: '4px 0 0' }}>
                {tab === 'signin' ? (
                  <>
                    New here?{' '}
                    <button
                      type="button"
                      style={{ background: 'none', border: 'none', color: '#C8385A', fontWeight: 700, cursor: 'pointer' }}
                      onClick={() => {
                        setTab('signup');
                        setStatusMsg(null);
                        setErrMsg(null);
                      }}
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
                      onClick={() => {
                        setTab('signin');
                        setStatusMsg(null);
                        setErrMsg(null);
                      }}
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
