import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Gift, KeyRound, Loader2, Lock, Mail, MailWarning } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../lib/auth';
import { MohitAuthModal } from '../mohit/components/MohitAuthModal';
import { refreshUserEntitlements } from '../utils/payment';

interface ClaimSummary {
  order_id: string;
  email: string;
  template_slug: string;
  template_key: string;
  template_title: string;
  status: string;
  has_payload: boolean;
}

interface OtpOrderRow {
  order_id: string;
  template_slug: string;
  amount_paise: number;
  status: string;
  created_at: number;
}

export const ClaimGiftPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, initialized } = useAuth();
  const token = searchParams.get('token') || '';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [claim, setClaim] = useState<ClaimSummary | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [claimedPayload, setClaimedPayload] = useState<Record<string, unknown> | null>(null);

  // Magic-link / OTP passwordless verified session
  const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null);
  const [otpEmail, setOtpEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpBusy, setOtpBusy] = useState(false);
  const [otpOrders, setOtpOrders] = useState<OtpOrderRow[]>([]);

  useEffect(() => {
    let cancelled = false;
    if (!token) {
      // No magic-link token: check if user already has a verified OTP session
      fetch('/api/email-otp.php?action=check_session', { credentials: 'include' })
        .then(async (r) => {
          if (!r.ok) return null;
          return (await r.json()) as { verified?: boolean; email?: string; orders?: OtpOrderRow[] };
        })
        .then((data) => {
          if (cancelled) return;
          if (data?.verified && data.email) {
            setVerifiedEmail(data.email);
            setOtpOrders(data.orders || []);
          }
          setLoading(false);
        })
        .catch(() => {
          if (!cancelled) setLoading(false);
        });
      return () => {
        cancelled = true;
      };
    }

    apiRequest<ClaimSummary>(`/api/guest-template-checkout.php?action=inspect_claim&token=${encodeURIComponent(token)}`)
      .then(async (res) => {
        if (cancelled) return;
        setClaim(res);
        setOtpEmail(res.email);
        // Automatically verify email via the unguessable magic link & issue HttpOnly session cookie
        try {
          const mvRes = await fetch('/api/guest-template-checkout.php?action=verify_magic_link', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token }),
          });
          const mvData = (await mvRes.json().catch(() => null)) as {
            verified?: boolean;
            email?: string;
            payload?: Record<string, unknown> | null;
          } | null;
          if (mvRes.ok && mvData?.verified && mvData.email) {
            setVerifiedEmail(mvData.email);
            if (mvData.payload) setClaimedPayload(mvData.payload);
          }
        } catch {
          // Non-blocking fallback
        }
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Could not open this gift link.');
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const emailMatches = Boolean(
    user && claim && user.email.trim().toLowerCase() === claim.email.trim().toLowerCase()
  );

  const acceptGift = async () => {
    if (!token || !claim || claiming) return;
    setClaiming(true);
    setError(null);
    try {
      const res = await apiRequest<{
        claimed: boolean;
        template_slug: string;
        payload?: Record<string, unknown> | null;
      }>('/api/guest-template-checkout.php?action=accept_claim', {
        method: 'POST',
        auth: true,
        body: { token },
      });
      await refreshUserEntitlements();
      setClaimed(true);
      if (res.payload && res.template_slug === 'midnight-birthday-bash') {
        setClaimedPayload(res.payload);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not link this gift.');
    } finally {
      setClaiming(false);
    }
  };

  useEffect(() => {
    if (initialized && user && claim && emailMatches && !claimed && !claiming) {
      void acceptGift();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialized, user, claim, emailMatches]);

  const handleSendOtp = async () => {
    setError(null);
    const email = otpEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    setOtpBusy(true);
    try {
      const res = await fetch('/api/email-otp.php?action=send_otp', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json().catch(() => null)) as { sent?: boolean; error?: string } | null;
      if (!res.ok || !data?.sent) {
        setError(data?.error || 'Could not send OTP right now.');
        return;
      }
      setOtpSent(true);
    } catch {
      setError('Network error sending OTP.');
    } finally {
      setOtpBusy(false);
    }
  };

  const handleVerifyOtp = async () => {
    setError(null);
    const code = otpCode.replace(/\D+/g, '').slice(0, 6);
    if (code.length !== 6) {
      setError('Enter the 6-digit verification code from your email.');
      return;
    }
    setOtpBusy(true);
    try {
      const res = await fetch('/api/email-otp.php?action=verify_otp', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: otpEmail.trim().toLowerCase(), code }),
      });
      const data = (await res.json().catch(() => null)) as {
        verified?: boolean;
        email?: string;
        orders?: OtpOrderRow[];
        error?: string;
      } | null;
      if (!res.ok || !data?.verified || !data.email) {
        setError(data?.error || 'Invalid or expired code.');
        return;
      }
      setVerifiedEmail(data.email);
      setOtpOrders(data.orders || []);
    } catch {
      setError('Network error verifying OTP.');
    } finally {
      setOtpBusy(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100dvh',
        background: 'linear-gradient(180deg, #fff5f8 0%, #faf7f5 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
        fontFamily: "'Poppins', -apple-system, sans-serif",
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 460,
          background: '#fff',
          borderRadius: 24,
          border: '1px solid #f0dce3',
          boxShadow: '0 22px 60px rgba(200,56,90,0.09)',
          padding: 28,
          textAlign: 'center',
        }}
      >
        {loading ? (
          <div style={{ padding: '24px 0', color: '#6b555d' }}>
            <Loader2 size={28} className="spin" style={{ margin: '0 auto 10px' }} />
            <div style={{ fontWeight: 600 }}>Verifying your gift link…</div>
          </div>
        ) : claimed && claim ? (
          <div>
            <CheckCircle2 size={46} color="#059669" style={{ margin: '0 auto 12px' }} />
            <h1 style={{ fontSize: 22, margin: '0 0 8px', color: '#1a0a0f' }}>Email Verified &amp; Gift Linked!</h1>
            <p style={{ fontSize: 13.5, color: '#6b555d', lineHeight: 1.55, margin: '0 0 22px' }}>
              <strong>{claim.template_title}</strong> (Order <code>{claim.order_id}</code>) is unlocked on{' '}
              <strong>{claim.email}</strong>.
            </p>
            <div style={{ display: 'grid', gap: 10 }}>
              <button
                type="button"
                onClick={() =>
                  navigate(`/create/${encodeURIComponent(claim.template_slug)}`, {
                    state: claimedPayload ? { claimedPayload } : undefined,
                  })
                }
                style={{
                  background: '#c8385a',
                  color: '#fff',
                  border: 'none',
                  borderRadius: 999,
                  padding: '13px 20px',
                  fontWeight: 700,
                  fontSize: 14.5,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                }}
              >
                Open &amp; Publish My Gift <ArrowRight size={16} />
              </button>
              <Link to="/account" style={{ color: '#c8385a', fontWeight: 700, fontSize: 13.5, textDecoration: 'none', padding: 8 }}>
                Go to My Account &amp; Orders
              </Link>
            </div>
          </div>
        ) : claim ? (
          <div style={{ display: 'grid', gap: 12 }}>
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: 18,
                background: verifiedEmail ? '#ecfdf5' : '#fff1f5',
                color: verifiedEmail ? '#059669' : '#c8385a',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto',
              }}
            >
              {verifiedEmail ? <CheckCircle2 size={28} /> : <Gift size={28} />}
            </div>
            <h1 style={{ fontSize: 22, margin: 0, color: '#1a0a0f' }}>
              {verifiedEmail ? 'Email Verified!' : `Access Your ${claim.template_title}`}
            </h1>
            <p style={{ fontSize: 13.5, color: '#6b555d', lineHeight: 1.5, margin: 0 }}>
              Order <strong>{claim.order_id}</strong> is paid for <strong>{claim.email}</strong>.
            </p>
            {error && (
              <div style={{ background: '#fff1f2', color: '#be123c', padding: '10px 14px', borderRadius: 12, fontSize: 13, fontWeight: 600 }}>
                {error}
              </div>
            )}
            <button
              type="button"
              onClick={() =>
                navigate(`/create/${encodeURIComponent(claim.template_slug)}`, {
                  state: claimedPayload ? { claimedPayload } : undefined,
                })
              }
              style={{
                width: '100%',
                background: '#c8385a',
                color: '#fff',
                border: 'none',
                borderRadius: 999,
                padding: '13px 20px',
                fontWeight: 700,
                fontSize: 14.5,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
              }}
            >
              Open My Gift Now <ArrowRight size={16} />
            </button>
            {!user && (
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                style={{
                  width: '100%',
                  background: '#fff',
                  color: '#c8385a',
                  border: '1.5px solid #f0c2d2',
                  borderRadius: 999,
                  padding: '11px 18px',
                  fontWeight: 700,
                  fontSize: 13.5,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 7,
                }}
              >
                <Lock size={14} /> Continue with Google to Track Forever
              </button>
            )}
          </div>
        ) : verifiedEmail ? (
          <div style={{ display: 'grid', gap: 14 }}>
            <CheckCircle2 size={44} color="#059669" style={{ margin: '0 auto' }} />
            <h1 style={{ fontSize: 21, margin: 0, color: '#1a0a0f' }}>Your Verified Orders</h1>
            <p style={{ fontSize: 13, color: '#6b555d', margin: 0 }}>
              Signed in via Email OTP as <strong>{verifiedEmail}</strong>
            </p>
            {otpOrders.length === 0 ? (
              <div style={{ background: '#faf7f5', padding: 14, borderRadius: 12, fontSize: 13, color: '#6b555d' }}>
                No paid orders found for this email yet.
              </div>
            ) : (
              <div style={{ display: 'grid', gap: 10, textAlign: 'left' }}>
                {otpOrders.map((ord) => (
                  <div key={ord.order_id} style={{ background: '#faf7f5', border: '1px solid #ede1e6', borderRadius: 14, padding: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14, color: '#1a0a0f' }}>
                        {ord.template_slug.replace(/-/g, ' ')}
                      </div>
                      <div style={{ fontSize: 12, color: '#6b555d' }}>
                        {ord.order_id} · ₹{Math.round(ord.amount_paise / 100)}
                      </div>
                    </div>
                    <Link
                      to={`/create/${encodeURIComponent(ord.template_slug)}`}
                      style={{ color: '#c8385a', fontWeight: 700, fontSize: 13, textDecoration: 'none' }}
                    >
                      Open →
                    </Link>
                  </div>
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              style={{
                background: '#c8385a',
                color: '#fff',
                border: 'none',
                borderRadius: 999,
                padding: '12px 18px',
                fontWeight: 700,
                fontSize: 13.5,
                cursor: 'pointer',
              }}
            >
              Continue with Google Account
            </button>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 14, textAlign: 'left' }}>
            <div style={{ textAlign: 'center' }}>
              {error && !otpSent && <MailWarning size={36} color="#be123c" style={{ margin: '0 auto 8px' }} />}
              <h1 style={{ fontSize: 21, margin: '0 0 6px', color: '#1a0a0f' }}>Access Your Order (No Password)</h1>
              <p style={{ fontSize: 13, color: '#6b555d', margin: 0, lineHeight: 1.5 }}>
                Lost your email link? Enter the email you paid with to receive a 6-digit verification code.
              </p>
            </div>
            {error && (
              <div style={{ background: '#fff1f2', color: '#be123c', padding: '10px 14px', borderRadius: 12, fontSize: 13, fontWeight: 600 }}>
                {error}
              </div>
            )}
            <label style={{ display: 'grid', gap: 6, fontSize: 13, fontWeight: 700 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Mail size={14} color="#c8385a" /> Purchase Email ID
              </span>
              <input
                type="email"
                value={otpEmail}
                placeholder="you@example.com"
                onChange={(e) => setOtpEmail(e.target.value)}
                style={{ padding: '12px 14px', borderRadius: 12, border: '1px solid #cbd5e1', fontSize: 16 }}
              />
            </label>
            {otpSent && (
              <label style={{ display: 'grid', gap: 6, fontSize: 13, fontWeight: 700 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <KeyRound size={14} color="#c8385a" /> 6-Digit Verification Code
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpCode}
                  placeholder="Enter 6-digit OTP"
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D+/g, '').slice(0, 6))}
                  style={{ padding: '12px 14px', borderRadius: 12, border: '1px solid #cbd5e1', fontSize: 18, letterSpacing: '0.2em', textAlign: 'center' }}
                />
              </label>
            )}
            {!otpSent ? (
              <button
                type="button"
                onClick={() => void handleSendOtp()}
                disabled={otpBusy}
                style={{
                  width: '100%',
                  background: '#c8385a',
                  color: '#fff',
                  border: 'none',
                  borderRadius: 999,
                  padding: '13px 20px',
                  fontWeight: 700,
                  fontSize: 14.5,
                  cursor: 'pointer',
                }}
              >
                {otpBusy ? 'Sending OTP…' : 'Send 6-Digit Verification Code'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleVerifyOtp()}
                disabled={otpBusy}
                style={{
                  width: '100%',
                  background: '#059669',
                  color: '#fff',
                  border: 'none',
                  borderRadius: 999,
                  padding: '13px 20px',
                  fontWeight: 700,
                  fontSize: 14.5,
                  cursor: 'pointer',
                }}
              >
                {otpBusy ? 'Verifying…' : 'Verify Code & Access My Orders'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              style={{
                width: '100%',
                background: '#fff',
                color: '#1a0a0f',
                border: '1px solid #cbd5e1',
                borderRadius: 999,
                padding: '11px 18px',
                fontWeight: 700,
                fontSize: 13.5,
                cursor: 'pointer',
              }}
            >
              Or Continue with Google
            </button>
          </div>
        )}
      </div>

      <MohitAuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onSuccess={() => {
          setAuthOpen(false);
        }}
      />
    </div>
  );
};

export default ClaimGiftPage;
