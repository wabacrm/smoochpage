import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { Camera, Check, Copy, CreditCard, Home, LogOut, QrCode, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import { MohitFooter } from '../components/MohitFooter';
import { AvatarCropModal } from '../../components/AvatarCropModal';
import { PageSkeleton } from '../../components/PageSkeleton';
import { UserAvatar } from '../../components/UserAvatar';
import { usePageReady } from '../../hooks/usePageReady';
import { apiRequest, getFreshIdToken } from '../../lib/api';
import {
  logout,
  refreshAuthUser,
  sendVerificationEmail,
  updateLocalUserProfile,
  updateUserPhoto,
  useAuth,
  type AppUser,
} from '../../lib/auth';
import {
  PRO_PLANS,
  SUBSCRIPTION_PLANS,
  useEntitlements,
  type SubscriptionPlanId,
  type UserEntitlements,
} from '../../utils/payment';
import type { SavedCardEntry } from '../../types/card';
import '../mohit.css';
import { ROUTES, analyticsPath, authPath } from '../../routes';

type ProfileTab = 'gifts' | 'payments' | 'wishlist' | 'refer' | 'settings';

interface OrderRecord {
  order_id: string;
  payment_id?: string | null;
  plan: string;
  amount_paise: number;
  currency: string;
  status: string;
  created_at: number;
}

interface GiftItem extends SavedCardEntry {
  opens?: number;
  visits?: number;
  responses?: number;
}

export const MohitAccountPage: React.FC = () => {
  const navigate = useNavigate();
  const ready = usePageReady(180);
  const { user, loading: authLoading, error: authError } = useAuth();
  const [history, setHistory] = useState<GiftItem[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [accountLoading, setAccountLoading] = useState(false);
  const [ordersLoaded, setOrdersLoaded] = useState(false);
  const [accountError, setAccountError] = useState<string | null>(null);
  const [savingName, setSavingName] = useState(false);
  const [nameStatus, setNameStatus] = useState<{ text: string; ok: boolean } | null>(null);
  const [referralCopied, setReferralCopied] = useState(false);
  const [searchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const focusOrderId = searchParams.get('order');
  const [tab, setTab] = useState<ProfileTab>(() =>
    requestedTab && ['gifts', 'payments', 'wishlist', 'refer', 'settings'].includes(requestedTab)
      ? (requestedTab as ProfileTab)
      : focusOrderId
        ? 'payments'
        : 'gifts'
  );
  // Follow deep links (?tab= / ?order=) even when already on /account (e.g. from the notification menu).
  const linkKey = `${requestedTab ?? ''}|${focusOrderId ?? ''}`;
  const [lastLinkKey, setLastLinkKey] = useState(linkKey);
  if (linkKey !== lastLinkKey) {
    setLastLinkKey(linkKey);
    if (requestedTab && ['gifts', 'payments', 'wishlist', 'refer', 'settings'].includes(requestedTab)) {
      setTab(requestedTab as ProfileTab);
    } else if (focusOrderId) {
      setTab('payments');
    }
  }
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(user?.name || '');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [photoStatus, setPhotoStatus] = useState<{ text: string; ok: boolean } | null>(null);
  const [sendingVerify, setSendingVerify] = useState(false);
  const [verifySent, setVerifySent] = useState(false);
  const [verifyStatus, setVerifyStatus] = useState<{ text: string; ok: boolean } | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const entitlements = useEntitlements();

  const loadAccountSummary = React.useCallback(async () => {
    if (!user?.id) {
      setHistory([]);
      setOrders([]);
      setAccountError(null);
      setAccountLoading(false);
      return;
    }
    setAccountLoading(true);
    setAccountError(null);
    try {
      const d = await apiRequest<{
        ok?: boolean;
        user?: Partial<AppUser>;
        gifts?: GiftItem[];
        orders?: OrderRecord[];
        entitlements?: UserEntitlements;
      }>('/api/account.php?action=summary', { auth: true });
      if (!d || !d.ok) {
        setAccountError('Could not load your account details right now.');
        return;
      }
      if (d.user) {
        updateLocalUserProfile({
          name: d.user.name ?? user.name,
          phone: d.user.phone ?? user.phone ?? '',
          photo_url: d.user.photo_url ?? user.photo_url ?? null,
          is_pro: d.user.is_pro ?? user.is_pro,
          role: d.user.role ?? user.role,
        });
      }
      if (Array.isArray(d.gifts)) {
        const serverGifts = d.gifts.map((g) => ({
          ...g,
          url: `${window.location.origin}/${g.payload.k}/#c=${g.id}`,
        }));
        setHistory(serverGifts);
      } else {
        setHistory([]);
      }
      setOrders(Array.isArray(d.orders) ? d.orders : []);
      setOrdersLoaded(true);
    } catch (err) {
      setAccountError(err instanceof Error ? err.message : 'Unable to load account history.');
    } finally {
      setAccountLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    void loadAccountSummary();
  }, [loadAccountSummary]);

  const handleSaveName = async () => {
    if (!user || savingName) return;
    const nextName = nameInput.trim();
    if (!nextName) {
      setNameStatus({ text: 'Display name cannot be empty.', ok: false });
      return;
    }
    setSavingName(true);
    setNameStatus(null);
    try {
      await apiRequest('/api/account.php?action=update_name', {
        method: 'POST',
        auth: true,
        body: { name: nextName },
      });
      updateLocalUserProfile({ name: nextName });
      setEditingName(false);
      setNameStatus({ text: 'Display name saved.', ok: true });
      window.setTimeout(() => setNameStatus(null), 2500);
    } catch (err) {
      setNameStatus({
        text: err instanceof Error ? err.message : 'Could not save display name. Please try again.',
        ok: false,
      });
    } finally {
      setSavingName(false);
    }
  };

  const totalOpens = history.reduce((sum, g) => sum + (g.opens || 0), 0);
  const totalSessions = history.reduce((sum, g) => sum + (g.visits || 0), 0);

  if (!ready) return <PageSkeleton variant="account" />;

  return (
    <div className="mohit-root" style={{ background: '#FAF7F5', minHeight: '100vh' }}>
      <div className="mohit-container" style={{ maxWidth: 560 }}>
        {/* Top Bar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
          <Link to={ROUTES.home} className="m-outline-pill" style={{ height: 34, padding: '0 12px', fontSize: 12.5, background: '#fff' }}>
            <Home size={14} style={{ marginRight: 5 }} /> Home
          </Link>
          <Link to={ROUTES.templates} className="m-crimson-btn" style={{ flex: 'none', height: 34, padding: '0 14px', fontSize: 12.5 }}>
            + New gift
          </Link>
        </div>

        {authLoading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="m-skeleton" style={{ height: 180, borderRadius: 22 }} />
            <div className="m-skeleton" style={{ height: 42, borderRadius: 12 }} />
            <div className="m-skeleton" style={{ height: 120, borderRadius: 20 }} />
          </div>
        ) : authError && !user ? (
          <div className="m-gift-card-box" style={{ textAlign: 'center', padding: 32 }}>
            <h1 className="m-editorial-h2">Account verification issue</h1>
            <p className="m-panel-lead" style={{ color: '#DC2626' }}>{authError}</p>
            <button type="button" className="m-crimson-btn" style={{ width: '100%' }} onClick={() => navigate(authPath({ next: ROUTES.account }))}>
              Sign in again →
            </button>
          </div>
        ) : !user ? (
          <div className="m-gift-card-box" style={{ textAlign: 'center', padding: 32 }}>
            <h1 className="m-editorial-h2">Sign in to view your gifts</h1>
            <p className="m-panel-lead">Manage your live gifts, payment history, analytics, and Pro passes.</p>
            <button type="button" className="m-crimson-btn" style={{ width: '100%' }} onClick={() => navigate(authPath({ next: ROUTES.account }))}>
              Sign in / Create Account →
            </button>
          </div>
        ) : (
          <>
            {/* Profile Summary Card */}
            <div className="m-gift-card-box" style={{ textAlign: 'center', marginBottom: 18 }}>
              <div className="m-avatar-upload-wrap">
                <UserAvatar
                  name={user.name}
                  photoUrl={user.photo_url}
                  className="m-profile-avatar-btn large"
                  style={{ width: 68, height: 68, fontSize: 24 }}
                />
                <button
                  type="button"
                  className="m-avatar-cam-btn"
                  aria-label="Change profile photo"
                  title="Change profile photo"
                  disabled={uploadingPhoto}
                  onClick={() => photoInputRef.current?.click()}
                >
                  <Camera size={13} />
                </button>
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  hidden
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    if (file.size > 5 * 1024 * 1024) {
                      setPhotoStatus({ text: 'Image must be 5 MB or smaller.', ok: false });
                      return;
                    }
                    setPhotoStatus(null);
                    setCropFile(file);
                  }}
                />
              </div>

              {photoStatus && (
                <div role={photoStatus.ok ? 'status' : 'alert'} style={{ fontSize: 12, marginBottom: 6, color: photoStatus.ok ? '#15803D' : '#B91C1C' }}>
                  {photoStatus.text}
                </div>
              )}

              {editingName ? (
                <div style={{ display: 'flex', gap: 6, justifyContent: 'center', marginBottom: 8 }}>
                  <input
                    type="text"
                    className="m-auth-input"
                    style={{ maxWidth: 180, height: 34 }}
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                  />
                  <button type="button" className="m-crimson-btn" style={{ flex: 'none', height: 34, padding: '0 12px', fontSize: 12 }} disabled={savingName} onClick={() => void handleSaveName()}>
                    {savingName ? 'Saving…' : 'Save'}
                  </button>
                  <button type="button" className="m-outline-pill" style={{ height: 34, padding: '0 10px', fontSize: 12 }} disabled={savingName} onClick={() => { setEditingName(false); setNameStatus(null); }}>
                    Cancel
                  </button>
                </div>
              ) : (
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <h1 className="m-editorial-h2" style={{ margin: 0 }}>{user.name}</h1>
                  <button
                    type="button"
                    onClick={() => {
                      setNameInput(user.name);
                      setNameStatus(null);
                      setEditingName(true);
                    }}
                    style={{ background: '#FFF0F3', color: '#C8385A', border: 'none', borderRadius: 9999, padding: '2px 9px', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
                  >
                    Edit
                  </button>
                </div>
              )}
              {nameStatus && (
                <div role={nameStatus.ok ? 'status' : 'alert'} style={{ fontSize: 12, marginTop: 6, color: nameStatus.ok ? '#15803D' : '#B91C1C' }}>
                  {nameStatus.text}
                </div>
              )}

              {user.email && (
                <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--m-mute)' }}>
                  {user.email}
                </p>
              )}

              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 8, flexWrap: 'wrap', fontSize: 12, color: 'var(--m-mute)' }}>
                {user.member_since && (
                  <span>
                    Member since{' '}
                    {new Date(user.member_since).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
                  </span>
                )}
                {user.auth_provider === 'google.com' ? (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: '#EFF6FF', color: '#1D4ED8', padding: '2px 9px', borderRadius: 9999, fontWeight: 600 }}>
                    <ShieldCheck size={12} /> Google Verified
                  </span>
                ) : user.email_verified ? (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: '#ECFDF5', color: '#15803D', padding: '2px 9px', borderRadius: 9999, fontWeight: 600 }}>
                    <ShieldCheck size={12} /> Email Verified
                  </span>
                ) : (
                  <>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: '#FEF3C7', color: '#92400E', padding: '2px 9px', borderRadius: 9999, fontWeight: 600 }}>
                      <ShieldAlert size={12} /> Unverified
                    </span>
                    <button
                      type="button"
                      disabled={sendingVerify}
                      onClick={async () => {
                        setSendingVerify(true);
                        setVerifyStatus(null);
                        try {
                          await sendVerificationEmail();
                          setVerifySent(true);
                          setVerifyStatus({ text: 'Verification link sent — check your inbox (and spam).', ok: true });
                        } catch (err) {
                          setVerifyStatus({
                            text: err instanceof Error ? err.message : 'Could not send verification link.',
                            ok: false,
                          });
                        } finally {
                          setSendingVerify(false);
                        }
                      }}
                      style={{ background: '#FFF0F3', color: '#C8385A', border: 'none', borderRadius: 9999, padding: '2px 9px', fontSize: 11.5, fontWeight: 700, cursor: 'pointer' }}
                    >
                      {sendingVerify ? 'Sending…' : 'Verify now'}
                    </button>
                    {verifySent && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const updated = await refreshAuthUser();
                            if (updated?.email_verified) {
                              setVerifyStatus({ text: 'Email verified!', ok: true });
                            } else {
                              setVerifyStatus({ text: 'Not verified yet — click the link in your email first.', ok: false });
                            }
                          } catch {
                            setVerifyStatus({ text: 'Could not refresh verification status.', ok: false });
                          }
                        }}
                        style={{ background: '#ECFDF5', color: '#15803D', border: 'none', borderRadius: 9999, padding: '2px 9px', fontSize: 11.5, fontWeight: 700, cursor: 'pointer' }}
                      >
                        Refresh status
                      </button>
                    )}
                  </>
                )}
              </div>

              {verifyStatus && (
                <div role={verifyStatus.ok ? 'status' : 'alert'} style={{ fontSize: 12, marginTop: 6, color: verifyStatus.ok ? '#15803D' : '#B91C1C' }}>
                  {verifyStatus.text}
                </div>
              )}

              {(entitlements.subscription ||
                entitlements.has_unlimited ||
                entitlements.credits_remaining > 0 ||
                (entitlements.owned_templates?.length ?? 0) > 0) && (
                <div style={{ display: 'inline-block', marginTop: 8, background: '#EFF6FF', color: '#1D4ED8', padding: '3px 10px', borderRadius: 9999, fontSize: 11.5, fontWeight: 600 }}>
                  {entitlements.subscription
                    ? `${entitlements.subscription.name} (${entitlements.subscription.discount_percent}% off)`
                    : entitlements.has_unlimited
                      ? 'VIP Unlimited Active'
                      : entitlements.credits_remaining > 0
                        ? `Legacy Credits Left: ${entitlements.credits_remaining}`
                        : `${entitlements.owned_templates?.length} Owned Template(s)`}
                </div>
              )}

              {(entitlements.subscription || (entitlements.owned_templates?.length ?? 0) > 0) && (
                <div style={{ marginTop: 12, textAlign: 'left', background: '#FFF9FB', border: '1px solid #F5D0DC', borderRadius: 12, padding: '10px 12px', fontSize: 12, color: '#475569' }}>
                  {entitlements.subscription && (
                    <div style={{ marginBottom: (entitlements.owned_templates?.length ?? 0) > 0 ? 8 : 0 }}>
                      <strong style={{ color: '#8E2F43' }}>
                        {entitlements.subscription.name} · {entitlements.subscription.discount_percent}% Discount
                      </strong>
                      <div>
                        Redemptions: {entitlements.subscription.redemptions_used} / {entitlements.subscription.monthly_redemption_limit} used ({entitlements.subscription.redemptions_remaining} remaining)
                      </div>
                      <div>
                        Monthly discount cap:{' '}
                        {entitlements.subscription.cap_configured
                          ? `₹${(entitlements.subscription.discount_used_paise / 100).toFixed(2)} / ₹${(entitlements.subscription.monthly_discount_cap_paise / 100).toFixed(2)} used`
                          : 'Pending configuration'}
                      </div>
                      <div>
                        Renews / expires: {new Date(entitlements.subscription.cycle_end * 1000).toLocaleDateString('en-IN')}
                      </div>
                    </div>
                  )}
                  {(entitlements.owned_templates?.length ?? 0) > 0 && (
                    <div>
                      <strong style={{ color: '#1E293B' }}>Permanent Templates Owned:</strong>{' '}
                      {entitlements.owned_templates?.map((t) => t.template_slug).join(', ')}
                    </div>
                  )}
                </div>
              )}

              {/* 4-Stat Bar */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, borderTop: '1px solid var(--m-line)', paddingTop: 14, marginTop: 16 }}>
                <div>
                  <strong style={{ fontSize: 20, display: 'block' }}>{history.length}</strong>
                  <span style={{ fontSize: 10.5, color: 'var(--m-soft)' }}>GIFTS</span>
                </div>
                <div>
                  <strong style={{ fontSize: 20, display: 'block' }}>{totalOpens}</strong>
                  <span style={{ fontSize: 10.5, color: 'var(--m-soft)' }}>OPENS</span>
                </div>
                <div>
                  <strong style={{ fontSize: 20, display: 'block' }}>{history.length}</strong>
                  <span style={{ fontSize: 10.5, color: 'var(--m-soft)' }}>LIVE</span>
                </div>
                <div>
                  <strong style={{ fontSize: 20, display: 'block' }}>{totalSessions}</strong>
                  <span style={{ fontSize: 10.5, color: 'var(--m-soft)' }}>SESSIONS</span>
                </div>
              </div>
            </div>

            {/* Profile Tabs */}
            <div className="m-jump-nav" style={{ position: 'relative', top: 0, background: 'transparent', boxShadow: 'none', margin: '0 0 16px', padding: 0 }}>
              <button type="button" className={`m-tab-btn ${tab === 'gifts' ? 'active' : ''}`} onClick={() => setTab('gifts')}>
                My Gifts ({history.length})
              </button>
              <button type="button" className={`m-tab-btn ${tab === 'payments' ? 'active' : ''}`} onClick={() => setTab('payments')}>
                Payments ({orders.length})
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

            {accountError && (
              <div role="alert" className="m-gift-card-box" style={{ marginBottom: 14, borderColor: '#FCA5A5', background: '#FEF2F2', color: '#991B1B', fontSize: 13, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <span>{accountError}</span>
                <button type="button" className="m-outline-pill" style={{ height: 30, padding: '0 12px', fontSize: 12, flexShrink: 0 }} onClick={() => void loadAccountSummary()}>
                  Retry
                </button>
              </div>
            )}

            {/* Tab 1: My Gifts */}
            {tab === 'gifts' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {accountLoading && history.length === 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div className="m-skeleton" style={{ height: 132, borderRadius: 20 }} />
                    <div className="m-skeleton" style={{ height: 132, borderRadius: 20 }} />
                  </div>
                ) : history.length === 0 ? (
                  <div className="m-gift-card-box" style={{ textAlign: 'center', padding: 28 }}>
                    <p style={{ color: 'var(--m-mute)', margin: '0 0 12px' }}>No live gifts yet.</p>
                    <Link to={ROUTES.templates} className="m-crimson-btn" style={{ padding: '0 22px' }}>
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
                              {item.opens || 0} opens
                            </span>
                          </div>
                        </div>
                      </div>

                      <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: 12, padding: '8px 10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, fontSize: 12 }}>
                        <span style={{ color: '#166534' }}>Published permanently · Private link</span>
                      </div>

                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <a href={item.url} target="_blank" rel="noopener noreferrer" className="m-crimson-btn" style={{ flex: 'none', height: 32, padding: '0 14px', fontSize: 12 }}>
                          Open ↗
                        </a>
                        <button
                          type="button"
                          className="m-outline-pill"
                          style={{ height: 32, padding: '0 12px', fontSize: 12 }}
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(item.url);
                              setCopiedId(item.id);
                              window.setTimeout(() => setCopiedId(null), 1500);
                            } catch {
                              setAccountError('Could not copy link automatically. Please copy it manually.');
                            }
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
                        <Link to={analyticsPath(item.id)} className="m-outline-pill" style={{ height: 32, padding: '0 12px', fontSize: 12 }}>
                          Analytics
                        </Link>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Tab 2: Payment & Order History */}
            {tab === 'payments' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {focusOrderId && ordersLoaded && !orders.some((o) => o.order_id === focusOrderId) && (
                  <div className="m-context-notice" role="status">
                    This order is not available in your account. It may belong to a different sign-in, or it may have been removed.
                  </div>
                )}
                {orders.length === 0 ? (
                  <div className="m-gift-card-box" style={{ textAlign: 'center', padding: 28 }}>
                    <CreditCard size={28} color="#9E858E" style={{ marginBottom: 8 }} />
                    <p style={{ color: 'var(--m-mute)', margin: '0 0 12px' }}>No payments or orders yet.</p>
                    <Link to="/pricing" className="m-crimson-btn" style={{ padding: '0 22px' }}>
                      View Pro Plans
                    </Link>
                  </div>
                ) : (
                  orders.map((o) => {
                    const planName =
                      PRO_PLANS[o.plan as keyof typeof PRO_PLANS]?.name ||
                      SUBSCRIPTION_PLANS[o.plan as SubscriptionPlanId]?.name ||
                      (o.plan === 'template' ? 'Permanent Template' : o.plan);
                    const dateStr = new Date(o.created_at * 1000).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    });
                    return (
                      <div
                        key={o.order_id}
                        id={`order-${o.order_id}`}
                        className={`m-gift-card-box${o.order_id === focusOrderId ? ' m-order-highlight' : ''}`}
                        style={{ padding: 16 }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                          <strong style={{ fontSize: 15 }}>{planName}</strong>
                          <strong style={{ fontFamily: 'DM Sans, sans-serif', fontSize: 18, color: '#C8385A' }}>
                            ₹{(o.amount_paise / 100).toFixed(0)}
                          </strong>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, color: 'var(--m-mute)' }}>
                          <span>{dateStr} · <code>{o.order_id}</code></span>
                          <span
                            style={{
                              background:
                                o.status === 'paid'
                                  ? '#DCFCE7'
                                  : o.status === 'failed'
                                    ? '#FEE2E2'
                                    : o.status === 'refunded'
                                      ? '#E2E8F0'
                                      : '#FEF3C7',
                              color:
                                o.status === 'paid'
                                  ? '#15803D'
                                  : o.status === 'failed'
                                    ? '#B91C1C'
                                    : o.status === 'refunded'
                                      ? '#334155'
                                      : '#B45309',
                              fontSize: 10.5,
                              fontWeight: 700,
                              textTransform: 'uppercase',
                              padding: '2px 8px',
                              borderRadius: 9999,
                            }}
                          >
                            {o.status}
                          </span>
                        </div>
                        {o.payment_id && (
                          <div style={{ fontSize: 11.5, color: 'var(--m-soft)', marginTop: 4 }}>
                            Razorpay Payment ID: <code>{o.payment_id}</code>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {tab === 'wishlist' && (
              <div className="m-gift-card-box" style={{ textAlign: 'center', padding: 28 }}>
                <p style={{ color: 'var(--m-mute)', margin: '0 0 12px' }}>Save your favorite templates while browsing.</p>
                <Link to={ROUTES.templates} className="m-outline-pill">Explore Templates</Link>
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
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText('https://smoochpage.store/');
                      setReferralCopied(true);
                      window.setTimeout(() => setReferralCopied(false), 1800);
                    } catch {
                      setAccountError('Could not copy referral link.');
                    }
                  }}
                >
                  {referralCopied ? 'Copied!' : 'Copy Referral Link'}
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
                    onClick={() => logout()}
                  >
                    <LogOut size={14} style={{ marginRight: 6 }} /> Sign out
                  </button>
                <button
                  type="button"
                  className="m-outline-pill"
                  style={{ color: '#DC2626' }}
                  onClick={() => {
                    localStorage.removeItem('ptrexx_card_history_v1');
                    localStorage.removeItem('mohit_notifications_v1');
                    setNameStatus({ text: 'Cleared cached local drafts on this device.', ok: true });
                    window.setTimeout(() => setNameStatus(null), 2500);
                  }}
                >
                  Clear Cached Local Drafts
                </button>
              </div>
            )}
          </>
        )}

        <MohitFooter />

        <AvatarCropModal
          file={cropFile}
          uploading={uploadingPhoto}
          onCancel={() => {
            if (!uploadingPhoto) setCropFile(null);
          }}
          onConfirm={async (blob) => {
            setUploadingPhoto(true);
            setPhotoStatus(null);
            try {
              const token = await getFreshIdToken(false);
              if (!token) throw new Error('Please sign in again to upload a photo.');
              const fd = new FormData();
              const ext = blob.type === 'image/png' ? 'png' : 'webp';
              fd.append('file', new File([blob], `avatar.${ext}`, { type: blob.type || 'image/webp' }));
              const resp = await fetch('/api/media.php?action=upload', {
                method: 'POST',
                headers: { Authorization: `Bearer ${token}` },
                body: fd,
              });
              const json = (await resp.json()) as { ok?: boolean; url?: string; error?: string };
              if (!resp.ok || !json.ok || !json.url) {
                throw new Error(json.error || 'Could not upload profile photo.');
              }
              await updateUserPhoto(json.url);
              setCropFile(null);
              setPhotoStatus({ text: 'Profile photo updated.', ok: true });
            } catch (err) {
              setPhotoStatus({
                text: err instanceof Error ? err.message : 'Could not update profile photo.',
                ok: false,
              });
            } finally {
              setUploadingPhoto(false);
            }
          }}
        />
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
