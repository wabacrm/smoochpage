import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { X } from 'lucide-react';
import { PageSkeleton } from '../../components/PageSkeleton';
import { usePageReady } from '../../hooks/usePageReady';
import { loginWithGoogle, useAuth } from '../../lib/auth';
import { MohitAuthModal } from '../components/MohitAuthModal';
import { safeInternalPath } from '../../utils/url';
import '../mohit.css';
import { ROUTES } from '../../routes';

export const MohitAuthPage: React.FC<{ mode?: 'auth' | 'start' }> = ({ mode = 'auth' }) => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const nextUrl = safeInternalPath(params.get('next'), ROUTES.templates);
  const backUrl = safeInternalPath(params.get('back'), ROUTES.home);

  const { user, loading: authLoading } = useAuth();
  const ready = usePageReady(160, mode);
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && user) {
      navigate(nextUrl, { replace: true });
    }
  }, [authLoading, user, navigate, nextUrl]);

  if (mode === 'auth') {
    return (
      <div className="mohit-root">
        <MohitAuthModal
          open={true}
          onClose={() => navigate(backUrl)}
          onSuccess={() => navigate(nextUrl, { replace: true })}
        />
      </div>
    );
  }

  if (!ready) return <PageSkeleton variant="auth" />;

  const handleGoogleStart = async () => {
    setErrMsg(null);
    setGoogleLoading(true);
    try {
      await loginWithGoogle();
      navigate(nextUrl, { replace: true });
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Google sign-in failed');
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div
      className="mohit-root"
      style={{
        minHeight: '100vh',
        background: '#FAF7F5',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <div
        className="m-auth-card"
        style={{
          maxWidth: 410,
          padding: '28px 26px 26px',
          textAlign: 'center',
          position: 'relative',
          background: '#fff',
        }}
      >
        <button
          type="button"
          className="m-auth-close"
          aria-label="Close"
          onClick={() => navigate(backUrl)}
          style={{ border: '1px solid var(--m-line)' }}
        >
          <X size={16} />
        </button>

        <h1
          style={{
            fontFamily: 'var(--m-font-serif)',
            fontSize: 30,
            fontWeight: 700,
            margin: '8px 0 8px',
            textAlign: 'left',
          }}
        >
          You&apos;re on your way! 🎉
        </h1>
        <p style={{ fontSize: 14, color: 'var(--m-mute)', margin: '0 0 24px', textAlign: 'left', lineHeight: 1.5 }}>
          Sign in with Google or your email—it only takes a few seconds.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <button
            type="button"
            className="m-auth-cta"
            disabled={googleLoading}
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}
            onClick={handleGoogleStart}
          >
            <span
              style={{
                width: 22,
                height: 22,
                borderRadius: '50%',
                background: '#fff',
                color: '#C8385A',
                fontWeight: 800,
                fontSize: 13,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              G
            </span>
            <span>{googleLoading ? 'Signing in...' : 'Continue with Google'}</span>
          </button>

          {errMsg && <span style={{ fontSize: 12.5, color: '#DC2626', textAlign: 'center' }}>{errMsg}</span>}

          <button
            type="button"
            style={{
              background: 'none',
              border: 'none',
              color: '#6B555D',
              fontSize: 13,
              fontWeight: 500,
              textDecoration: 'underline',
              textUnderlineOffset: 3,
              cursor: 'pointer',
            }}
            onClick={() => setEmailModalOpen(true)}
          >
            Sign in with email &amp; password instead
          </button>
        </div>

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

      <MohitAuthModal
        open={emailModalOpen}
        onClose={() => setEmailModalOpen(false)}
        onSuccess={() => navigate(nextUrl, { replace: true })}
      />
    </div>
  );
};
