import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  BarChart3,
  Check,
  CheckCircle2,
  Database,
  ExternalLink,
  Lock,
  LogOut,
  Mail,
  MessageCircle,
  Plus,
  RefreshCw,
  SearchCode,
  Send,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Star,
  Tag,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { SiteFooter } from '../components/SiteFooter';
import { ApiError, apiRequest } from '../lib/api';
import { logout, useAuth } from '../lib/auth';
import { decodePayload } from '../utils/codec';
import { ROUTES, authPath } from '../routes';

type AdminTab = 'overview' | 'users' | 'reviews' | 'controls' | 'tracking' | 'email' | 'tools';

interface CouponItem {
  code: string;
  type: 'percent' | 'flat';
  value: number;
}

interface AdminConfig {
  announcement: string;
  maintenanceMode: boolean;
  proPriceInr: number;
  bundlePriceInr: number;
  lifetimePriceInr: number;
  supportEmail: string;
  metaPixelId: string;
  ga4Id: string;
  clarityId: string;
  coupons: CouponItem[];
}

interface AdminUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role?: string;
  is_pro?: boolean;
  created_at?: number;
}

interface AdminReview {
  id: string;
  slug: string;
  name: string;
  city: string;
  rating: number;
  text: string;
  status: 'pending' | 'approved' | 'rejected';
  created_at: number;
}

interface EmailLogRow {
  id: string;
  recipient_email: string;
  subject: string;
  template_type: string;
  status: string;
  error_message?: string | null;
  created_at: number;
}

interface AuditLogRow {
  id: string;
  admin_user_id: string | null;
  action: string;
  target_type: string;
  target_id: string;
  ip_address: string;
  created_at: number;
}

interface FeedbackRow {
  id: string;
  user_email: string;
  score: number | null;
  heard_from: string;
  created_at: number;
}

interface ServerStats {
  total_cards: number;
  total_orders: number;
  paid_orders: number;
  revenue_inr: number;
  recent_cards: { id: string; k: string; t: string; f: string; mtime: number }[];
  recent_orders: {
    order_id: string;
    payment_id?: string;
    user_email?: string;
    plan: string;
    amount: number;
    status: string;
    created_at: number;
  }[];
  email_logs?: EmailLogRow[];
  audit_logs?: AuditLogRow[];
  feedbacks?: FeedbackRow[];
  settings?: Record<string, unknown>;
}

const DEFAULT_CONFIG: AdminConfig = {
  announcement: '',
  maintenanceMode: false,
  proPriceInr: 49,
  bundlePriceInr: 149,
  lifetimePriceInr: 299,
  supportEmail: 'support@smoochpage.store',
  metaPixelId: '',
  ga4Id: '',
  clarityId: '',
  coupons: [{ code: 'LOVE20', type: 'percent', value: 20 }],
};

export const AdminPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, loading: authLoading, error: authError } = useAuth();

  const [config, setConfig] = useState<AdminConfig>(DEFAULT_CONFIG);
  const [adminAuthorized, setAdminAuthorized] = useState(false);
  const [adminError, setAdminError] = useState<{ status: number; message: string } | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');

  const [stats, setStats] = useState<ServerStats | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [reviews, setReviews] = useState<AdminReview[]>([]);
  const [loadingStats, setLoadingStats] = useState(false);
  const [inspectUrl, setInspectUrl] = useState('');
  const [saveToast, setSaveToast] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  // Coupon form
  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponType, setNewCouponType] = useState<'percent' | 'flat'>('percent');
  const [newCouponVal, setNewCouponVal] = useState('20');
  const [deletingCouponCode, setDeletingCouponCode] = useState<string | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);

  // Email Sender state
  const [emailTo, setEmailTo] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [emailStatus, setEmailStatus] = useState<string | null>(null);
  const [sendingEmail, setSendingEmail] = useState(false);

  const decodedPreview = useMemo(() => {
    if (!inspectUrl.trim()) return null;
    const hashPart = inspectUrl.includes('#') ? inspectUrl.split('#')[1] : inspectUrl;
    return decodePayload(hashPart, 'sorry');
  }, [inspectUrl]);

  const fetchAllAdminData = useCallback(async () => {
    setLoadingStats(true);
    setAdminError(null);
    try {
      const [statsData, usersData, revData] = await Promise.all([
        apiRequest<ServerStats>('/api/admin.php?action=stats', { auth: true }),
        apiRequest<{ users?: AdminUser[] }>('/api/users.php?action=list', { auth: true }),
        apiRequest<{ reviews?: AdminReview[] }>('/api/reviews.php?action=all', { auth: true }),
      ]);

      setAdminAuthorized(true);
      setStats(statsData);
      if (statsData.settings) {
        const s = statsData.settings;
        setConfig({
          announcement: String(s.announcement || ''),
          maintenanceMode: Boolean(s.maintenance_mode),
          proPriceInr: Number(s.pro_price_inr) || 49,
          bundlePriceInr: Number(s.bundle_price_inr) || 149,
          lifetimePriceInr: Number(s.lifetime_price_inr) || 299,
          supportEmail: String(s.support_email || 'support@smoochpage.store'),
          metaPixelId: String(s.meta_pixel_id || ''),
          ga4Id: String(s.ga4_id || ''),
          clarityId: String(s.clarity_id || ''),
          coupons: Array.isArray(s.coupons) ? (s.coupons as CouponItem[]) : [],
        });
      }
      setUsers(usersData.users || []);
      setReviews(revData.reviews || []);
    } catch (err) {
      setAdminAuthorized(false);
      if (err instanceof ApiError) {
        setAdminError({ status: err.status, message: err.message });
      } else {
        setAdminError({
          status: 500,
          message: err instanceof Error ? err.message : 'Unable to verify administrator access.',
        });
      }
    } finally {
      setLoadingStats(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setAdminAuthorized(false);
      setAdminError(null);
      return;
    }
    void fetchAllAdminData();
  }, [authLoading, user, fetchAllAdminData]);

  const handleSaveConfig = async () => {
    setSaveToast('Saving...');
    setCouponError(null);
    try {
      const res = await apiRequest<{
        skipped_inactive_coupons?: string[];
      }>('/api/admin.php?action=save_settings', {
        method: 'POST',
        auth: true,
        body: {
          announcement: config.announcement,
          maintenance_mode: config.maintenanceMode,
          pro_price_inr: config.proPriceInr,
          bundle_price_inr: config.bundlePriceInr,
          lifetime_price_inr: config.lifetimePriceInr,
          support_email: config.supportEmail,
          meta_pixel_id: config.metaPixelId,
          ga4_id: config.ga4Id,
          clarity_id: config.clarityId,
          coupons: config.coupons,
        },
      });
      if (Array.isArray(res.skipped_inactive_coupons) && res.skipped_inactive_coupons.length > 0) {
        setCouponError(
          `Skipped inactive/deleted coupon(s): ${res.skipped_inactive_coupons.join(', ')}`
        );
        setSaveToast('Saved (inactive coupons skipped)');
      } else {
        setSaveToast('Saved to MySQL ✓');
      }
      await fetchAllAdminData();
    } catch (err) {
      setSaveToast(err instanceof Error ? err.message : 'Save failed');
    }
    window.setTimeout(() => setSaveToast(''), 3000);
  };

  const handleDeleteCoupon = async (code: string) => {
    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode || deletingCouponCode) return;
    if (!window.confirm(`Deactivate coupon "${cleanCode}"? Customers will no longer be able to use it.`)) {
      return;
    }
    setCouponError(null);
    setDeletingCouponCode(cleanCode);
    try {
      await apiRequest('/api/admin.php?action=delete_coupon', {
        method: 'POST',
        auth: true,
        body: { code: cleanCode },
      });
      setSaveToast(`Coupon ${cleanCode} deactivated ✓`);
      window.setTimeout(() => setSaveToast(''), 2500);
      await fetchAllAdminData();
    } catch (err) {
      setCouponError(
        err instanceof Error ? err.message : `Failed to deactivate coupon ${cleanCode}.`
      );
    } finally {
      setDeletingCouponCode(null);
    }
  };

  const handleDeleteCard = async (id: string) => {
    if (busyAction || !window.confirm(`Deactivate card "${id}"? Its link will stop loading for recipients.`)) {
      return;
    }
    setActionError(null);
    setBusyAction(`card:${id}`);
    try {
      await apiRequest('/api/admin.php?action=delete_card', {
        method: 'POST',
        auth: true,
        body: { id },
      });
      setSaveToast(`Card ${id} deactivated ✓`);
      window.setTimeout(() => setSaveToast(''), 2500);
      await fetchAllAdminData();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : `Failed to deactivate card ${id}.`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleUserPro = async (id: string) => {
    if (busyAction) return;
    setActionError(null);
    setBusyAction(`pro:${id}`);
    try {
      await apiRequest('/api/users.php?action=toggle_pro', {
        method: 'POST',
        auth: true,
        body: { id },
      });
      setSaveToast('Updated user Pro status ✓');
      window.setTimeout(() => setSaveToast(''), 2500);
      await fetchAllAdminData();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to update user Pro status.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteUser = async (id: string) => {
    if (busyAction || !window.confirm(`Delete user "${id}" from MySQL? This cannot be undone.`)) {
      return;
    }
    setActionError(null);
    setBusyAction(`user:${id}`);
    try {
      await apiRequest('/api/users.php?action=delete', {
        method: 'POST',
        auth: true,
        body: { id },
      });
      setSaveToast('User deleted ✓');
      window.setTimeout(() => setSaveToast(''), 2500);
      await fetchAllAdminData();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to delete user.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleModerateReview = async (id: string, status: 'approved' | 'rejected' | 'delete') => {
    if (busyAction) return;
    if (status === 'delete' && !window.confirm('Permanently delete this review?')) {
      return;
    }
    setActionError(null);
    setBusyAction(`rev:${id}`);
    try {
      await apiRequest('/api/reviews.php?action=moderate', {
        method: 'POST',
        auth: true,
        body: { id, status },
      });
      setSaveToast(`Review ${status === 'delete' ? 'deleted' : status} ✓`);
      window.setTimeout(() => setSaveToast(''), 2500);
      await fetchAllAdminData();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to moderate review.');
    } finally {
      setBusyAction(null);
    }
  };

  const openFollowUpEmail = (email: string, name: string) => {
    setEmailTo(email);
    setEmailSubject(`💌 ${name}, your SmoochPage surprise is waiting!`);
    setEmailBody(
      `Hey ${name},\n\nWe noticed you started creating a surprise on SmoochPage! Finish personalising it in 60 seconds and unlock Pro Keepsakes with code LOVE20 for 20% off:\nhttps://smoochpage.store/\n\nWith love,\nSmoochPage Team`
    );
    setActiveTab('email');
  };

  const openWhatsAppReminder = (phone: string, name: string) => {
    const clean = phone.replace(/[^0-9]/g, '');
    const text = `Hey ${name}! 💌 Your SmoochPage surprise draft is waiting. Use code LOVE20 for 20% off Pro Keepsakes today: https://smoochpage.store/`;
    window.open(`https://wa.me/${clean}?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingEmail(true);
    setEmailStatus(null);
    try {
      await apiRequest('/api/admin.php?action=send_email', {
        method: 'POST',
        auth: true,
        body: {
          to: emailTo.trim(),
          subject: emailSubject.trim(),
          message: emailBody.trim(),
        },
      });
      setEmailStatus('✅ Email sent via SMTP & logged in MySQL!');
      setEmailTo('');
      setEmailSubject('');
      setEmailBody('');
      void fetchAllAdminData();
    } catch (err) {
      setEmailStatus(`⚠️ ${err instanceof Error ? err.message : 'SMTP delivery failed'}`);
    } finally {
      setSendingEmail(false);
    }
  };

  return (
    <div className="studio-shell">
      <div className="wrap legal-wrap">
        <div className="legal-top-nav">
          <Link to="/" className="back-pill">
            <ArrowLeft size={15} />
            <span>Back to Studio</span>
          </Link>
          <span className="brand-pill">
            <ShieldCheck size={13} />
            <span>Admin Control Center</span>
          </span>
        </div>

        {authLoading || (user && loadingStats && !adminAuthorized && !adminError) ? (
          <div className="legal-card admin-login-card" style={{ textAlign: 'center' }}>
            <h1 style={{ fontSize: 22 }}>Verifying Admin Session…</h1>
            <p className="legal-sub">Checking your Firebase identity and MySQL admin role.</p>
          </div>
        ) : !user ? (
          <div className="legal-card admin-login-card" style={{ textAlign: 'center' }}>
            <div className="pin-lock-icon">
              <Lock size={22} />
            </div>
            <h1 style={{ textAlign: 'center', fontSize: 24 }}>SmoochPage Admin</h1>
            <p className="legal-sub" style={{ textAlign: 'center' }}>
              {authError || 'Sign in with your administrator Google or Email account to continue.'}
            </p>
            <button
              type="button"
              className="btn primary full"
              onClick={() => navigate(authPath({ next: ROUTES.admin, back: ROUTES.home }))}
            >
              Sign in with Firebase Admin →
            </button>
          </div>
        ) : adminError && !adminAuthorized ? (
          <div className="legal-card admin-login-card" style={{ textAlign: 'center' }}>
            <div className="pin-lock-icon">
              <ShieldAlert size={22} color="#DC2626" />
            </div>
            <h1 style={{ textAlign: 'center', fontSize: 22 }}>
              {adminError.status === 403 ? 'Access Denied (403)' : 'Admin Verification Error'}
            </h1>
            <p className="legal-sub" style={{ textAlign: 'center' }}>
              Signed in as <strong>{user.email}</strong>. {adminError.message}
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button type="button" className="btn-soft" onClick={() => void fetchAllAdminData()}>
                Retry
              </button>
              <button type="button" className="btn-danger-ghost" onClick={() => void logout()}>
                <LogOut size={14} /> Sign out
              </button>
            </div>
          </div>
        ) : (
          <div className="admin-stack">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5, color: 'var(--mute)' }}>
              <span>
                Signed in as <strong>{user.email}</strong> (Admin)
              </span>
              <button type="button" className="btn-danger-ghost" onClick={() => void logout()}>
                <LogOut size={13} /> Sign out
              </button>
            </div>

            {actionError && (
              <div
                role="alert"
                style={{
                  background: '#FEF2F2',
                  border: '1px solid #FCA5A5',
                  color: '#991B1B',
                  borderRadius: 10,
                  padding: '10px 12px',
                  fontSize: 13,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10,
                }}
              >
                <span>{actionError}</span>
                <button type="button" className="icon-pill-btn" onClick={() => setActionError(null)}>
                  Dismiss
                </button>
              </div>
            )}

            {/* Admin Tab Bar */}
            <div className="admin-tabs">
              {(
                [
                  { id: 'overview', label: '📊 Orders & Links' },
                  { id: 'users', label: `👥 Users (${users.length})` },
                  { id: 'reviews', label: `⭐ Reviews (${reviews.filter((r) => r.status === 'pending').length})` },
                  { id: 'controls', label: '⚙️ Controls & Coupons' },
                  { id: 'tracking', label: '📈 Pixels & Clarity' },
                  { id: 'email', label: '📧 Email & WA' },
                  { id: 'tools', label: '🛠️ Logs & Tools' },
                ] as { id: AdminTab; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  className={`cat-pill ${activeTab === tab.id ? 'active' : ''}`}
                  onClick={() => setActiveTab(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* TAB 1: OVERVIEW, PAYMENTS & ACTIVE LINKS */}
            {activeTab === 'overview' && (
              <section className="legal-card">
                <div className="admin-sec-head" style={{ justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Activity size={17} />
                    <h2>Total Payments &amp; Active Links</h2>
                  </div>
                  <button
                    type="button"
                    className="icon-pill-btn"
                    onClick={() => void fetchAllAdminData()}
                    disabled={loadingStats}
                  >
                    <RefreshCw size={13} />
                    <span>{loadingStats ? 'Syncing...' : 'Refresh'}</span>
                  </button>
                </div>

                <div className="diag-grid">
                  <div className="diag-pill">
                    <strong>{stats ? stats.total_cards : 0}</strong>
                    <span>Active Links</span>
                  </div>
                  <div className="diag-pill">
                    <strong>{stats ? stats.paid_orders : 0}</strong>
                    <span>Paid Orders</span>
                  </div>
                  <div className="diag-pill">
                    <strong>₹{stats ? stats.revenue_inr : 0}</strong>
                    <span>Total Revenue</span>
                  </div>
                </div>

                <h3 className="admin-sub-h3">Recent Razorpay Payments</h3>
                {stats && stats.recent_orders.length > 0 ? (
                  <div className="admin-list">
                    {stats.recent_orders.map((o) => (
                      <div key={o.order_id} className="admin-list-row">
                        <div>
                          <strong>{o.plan}</strong> · ₹{(o.amount / 100).toFixed(0)}
                          <div className="admin-row-sub">
                            <code>{o.order_id}</code> {o.payment_id ? `→ ${o.payment_id}` : ''}
                            {o.user_email ? ` · ${o.user_email}` : ''}
                          </div>
                        </div>
                        <span className={`status-badge ${o.status}`}>{o.status}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="legal-sub">No server orders recorded yet.</p>
                )}

                <h3 className="admin-sub-h3" style={{ marginTop: 16 }}>
                  User Active Links
                </h3>
                {stats && stats.recent_cards.length > 0 ? (
                  <div className="admin-list">
                    {stats.recent_cards.map((c) => (
                      <div key={c.id} className="admin-list-row">
                        <div>
                          <strong>/{c.k}/#c={c.id}</strong> — {c.f} → {c.t}
                        </div>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <a
                            href={`/${c.k}/#c=${c.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="icon-pill-btn"
                          >
                            <ExternalLink size={12} />
                          </a>
                          <button
                            type="button"
                            className="photo-remove-btn"
                            onClick={() => void handleDeleteCard(c.id)}
                            aria-label="Delete card"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="legal-sub">No active short links yet.</p>
                )}
              </section>
            )}

            {/* TAB 2: USER ACCOUNTS MANAGEMENT */}
            {activeTab === 'users' && (
              <section className="legal-card">
                <div className="admin-sec-head">
                  <Users size={17} />
                  <h2>User Accounts Management</h2>
                </div>
                {users.length === 0 ? (
                  <p className="legal-sub">No registered user accounts yet.</p>
                ) : (
                  <div className="admin-list">
                    {users.map((u) => (
                      <div key={u.id} className="admin-list-row" style={{ flexWrap: 'wrap' }}>
                        <div>
                          <strong>{u.name}</strong>{' '}
                          {u.role === 'admin' && <span className="status-badge paid">ADMIN</span>}{' '}
                          {u.is_pro && <span className="status-badge paid">PRO</span>}
                          <div className="admin-row-sub">
                            {u.email} {u.phone ? `· ${u.phone}` : ''}
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="icon-pill-btn"
                            onClick={() => void handleToggleUserPro(u.id)}
                          >
                            {u.is_pro ? 'Revoke Pro' : 'Grant Pro'}
                          </button>
                          <button
                            type="button"
                            className="icon-pill-btn"
                            onClick={() => openFollowUpEmail(u.email, u.name)}
                            title="Send Email Reminder"
                          >
                            <Mail size={12} />
                          </button>
                          {u.phone && (
                            <button
                              type="button"
                              className="icon-pill-btn"
                              onClick={() => openWhatsAppReminder(u.phone!, u.name)}
                              title="Send WhatsApp Reminder"
                            >
                              <MessageCircle size={12} />
                            </button>
                          )}
                          <button
                            type="button"
                            className="photo-remove-btn"
                            onClick={() => void handleDeleteUser(u.id)}
                            aria-label="Delete user"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* TAB 3: REVIEWS MODERATION */}
            {activeTab === 'reviews' && (
              <section className="legal-card">
                <div className="admin-sec-head">
                  <Star size={17} />
                  <h2>Customer Reviews Moderation</h2>
                </div>
                {reviews.length === 0 ? (
                  <p className="legal-sub">No user-submitted reviews awaiting moderation.</p>
                ) : (
                  <div className="admin-list">
                    {reviews.map((r) => (
                      <div key={r.id} className="admin-list-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <strong>{r.name} ({r.city}) · {r.rating}★ on {r.slug}</strong>
                          <span className={`status-badge ${r.status === 'approved' ? 'paid' : ''}`}>{r.status}</span>
                        </div>
                        <p style={{ margin: 0, fontSize: 12.5, color: 'var(--mute)' }}>{r.text}</p>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button type="button" className="icon-pill-btn" onClick={() => void handleModerateReview(r.id, 'approved')}>
                            <Check size={12} /> Approve
                          </button>
                          <button type="button" className="icon-pill-btn" onClick={() => void handleModerateReview(r.id, 'rejected')}>
                            <X size={12} /> Reject
                          </button>
                          <button type="button" className="photo-remove-btn" onClick={() => void handleModerateReview(r.id, 'delete')}>
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* TAB 4: SITE CONTROLS, PRICING & COUPONS */}
            {activeTab === 'controls' && (
              <section className="legal-card">
                <div className="admin-sec-head">
                  <Settings size={17} />
                  <h2>Site, Pricing &amp; Coupon Controls</h2>
                </div>
                <div className="admin-form-grid">
                  <label>
                    <span>Live Announcement Banner</span>
                    <input
                      type="text"
                      placeholder="e.g. ✨ Use code LOVE20 for 20% off Pro Keepsakes!"
                      value={config.announcement}
                      onChange={(e) => setConfig({ ...config, announcement: e.target.value })}
                    />
                  </label>

                  <div className="name-grid">
                    <label>
                      <span>Pro Pass (₹)</span>
                      <input
                        type="number"
                        value={config.proPriceInr}
                        onChange={(e) => setConfig({ ...config, proPriceInr: Number(e.target.value) || 49 })}
                      />
                    </label>
                    <label>
                      <span>5-Card Pack (₹)</span>
                      <input
                        type="number"
                        value={config.bundlePriceInr}
                        onChange={(e) => setConfig({ ...config, bundlePriceInr: Number(e.target.value) || 149 })}
                      />
                    </label>
                  </div>

                  <div className="name-grid">
                    <label>
                      <span>Lifetime VIP (₹)</span>
                      <input
                        type="number"
                        value={config.lifetimePriceInr}
                        onChange={(e) => setConfig({ ...config, lifetimePriceInr: Number(e.target.value) || 299 })}
                      />
                    </label>
                    <label>
                      <span>Support Email</span>
                      <input
                        type="email"
                        value={config.supportEmail}
                        onChange={(e) => setConfig({ ...config, supportEmail: e.target.value })}
                      />
                    </label>
                  </div>

                  {/* Coupon Manager */}
                  <div className="adv-row">
                    <div className="adv-lbl">
                      <Tag size={14} />
                      <span>Promo Coupons</span>
                    </div>
                    <div className="inline-add-row">
                      <input
                        type="text"
                        placeholder="CODE (e.g. LOVE20)"
                        value={newCouponCode}
                        onChange={(e) => setNewCouponCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32))}
                      />
                      <select
                        className="date-input"
                        value={newCouponType}
                        onChange={(e) => setNewCouponType(e.target.value as 'percent' | 'flat')}
                      >
                        <option value="percent">% Off</option>
                        <option value="flat">₹ Off</option>
                      </select>
                      <input
                        type="number"
                        style={{ width: 68 }}
                        value={newCouponVal}
                        onChange={(e) => setNewCouponVal(e.target.value)}
                      />
                      <button
                        type="button"
                        className="mini-add-btn"
                        onClick={() => {
                          const normalized = newCouponCode.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32);
                          if (!normalized) {
                            setCouponError('Enter a valid coupon code (letters, numbers, _ or -).');
                            return;
                          }
                          if (config.coupons.some((c) => c.code.toUpperCase() === normalized)) {
                            setCouponError(`Coupon "${normalized}" already exists.`);
                            return;
                          }
                          setCouponError(null);
                          setConfig((prev) => ({
                            ...prev,
                            coupons: [
                              ...prev.coupons,
                              { code: normalized, type: newCouponType, value: Number(newCouponVal) || 10 },
                            ],
                          }));
                          setNewCouponCode('');
                        }}
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                    <div className="tag-list">
                      {config.coupons.map((c, idx) => (
                        <span key={`${c.code}-${idx}`} className="tag-pill">
                          🏷️ {c.code} ({c.type === 'percent' ? `${c.value}%` : `₹${c.value}`} off)
                          <button
                            type="button"
                            disabled={deletingCouponCode === c.code.toUpperCase()}
                            aria-label={`Deactivate coupon ${c.code}`}
                            onClick={() => void handleDeleteCoupon(c.code)}
                          >
                            {deletingCouponCode === c.code.toUpperCase() ? '…' : '×'}
                          </button>
                        </span>
                      ))}
                    </div>
                    {couponError && (
                      <p className="pro-error-msg" role="alert" style={{ marginTop: 8 }}>
                        {couponError}
                      </p>
                    )}
                  </div>

                  <div className="inline-row">
                    <span style={{ fontSize: 13, fontWeight: 600 }}>Maintenance Mode</span>
                    <button
                      type="button"
                      className={`mini-switch ${config.maintenanceMode ? 'on' : ''}`}
                      onClick={() => setConfig({ ...config, maintenanceMode: !config.maintenanceMode })}
                    >
                      {config.maintenanceMode ? 'ON' : 'OFF'}
                    </button>
                  </div>

                  <button type="button" className="btn primary full" onClick={() => void handleSaveConfig()}>
                    {saveToast || 'Save & Push Live Settings'}
                  </button>
                </div>
              </section>
            )}

            {/* TAB 5: TRACKING & PIXELS */}
            {activeTab === 'tracking' && (
              <section className="legal-card">
                <div className="admin-sec-head">
                  <BarChart3 size={17} />
                  <h2>Tracking: Clarity, Meta Pixel &amp; GA4</h2>
                </div>
                <p className="legal-sub">
                  Paste your IDs below and click Save. SmoochPage automatically fires{' '}
                  <code>PageView</code>, <code>ViewContent</code>, <code>InitiateCheckout</code>, and{' '}
                  <code>Purchase</code> events across the site.
                </p>
                <div className="admin-form-grid">
                  <label>
                    <span>Meta Pixel ID (Facebook / Instagram Ads)</span>
                    <input
                      type="text"
                      placeholder="e.g. 123456789012345"
                      value={config.metaPixelId}
                      onChange={(e) => setConfig({ ...config, metaPixelId: e.target.value })}
                    />
                  </label>
                  <label>
                    <span>Google Analytics 4 Measurement ID</span>
                    <input
                      type="text"
                      placeholder="e.g. G-XXXXXXXXXX"
                      value={config.ga4Id}
                      onChange={(e) => setConfig({ ...config, ga4Id: e.target.value })}
                    />
                  </label>
                  <label>
                    <span>Microsoft Clarity Project ID</span>
                    <input
                      type="text"
                      placeholder="e.g. abcdef1234"
                      value={config.clarityId}
                      onChange={(e) => setConfig({ ...config, clarityId: e.target.value })}
                    />
                  </label>
                  <button type="button" className="btn primary full" onClick={() => void handleSaveConfig()}>
                    {saveToast || 'Save Tracking Pixels'}
                  </button>
                </div>
              </section>
            )}

            {/* TAB 6: EMAIL & WHATSAPP FOLLOW-UP REMINDERS */}
            {activeTab === 'email' && (
              <section className="legal-card">
                <div className="admin-sec-head">
                  <Mail size={17} />
                  <h2>Email (SMTP) &amp; WhatsApp Reminders</h2>
                </div>
                <div className="cat-pills" style={{ marginBottom: 12 }}>
                  <button
                    type="button"
                    className="cat-pill"
                    onClick={() => {
                      setEmailSubject('✨ Finish your SmoochPage surprise! (20% off inside)');
                      setEmailBody(
                        'Hey there!\n\nYour SmoochPage surprise draft is waiting. Complete it in 60 seconds and use code LOVE20 for 20% off:\nhttps://smoochpage.store/\n\nWith love,\nSmoochPage Team'
                      );
                    }}
                  >
                    ⏰ Follow-up Reminder
                  </button>
                  <button
                    type="button"
                    className="cat-pill"
                    onClick={() => {
                      setEmailSubject('🧾 Your SmoochPage Pro Pass Receipt');
                      setEmailBody(
                        'Hi there!\n\nThank you for upgrading to SmoochPage Pro! Your Keepsake Pro features are now unlocked.\n\nhttps://smoochpage.store/'
                      );
                    }}
                  >
                    🧾 Pro Receipt
                  </button>
                </div>

                <form className="contact-form" onSubmit={handleSendEmail}>
                  <input
                    type="email"
                    required
                    placeholder="Recipient Email"
                    value={emailTo}
                    onChange={(e) => setEmailTo(e.target.value)}
                  />
                  <input
                    type="text"
                    required
                    placeholder="Email Subject"
                    value={emailSubject}
                    onChange={(e) => setEmailSubject(e.target.value)}
                  />
                  <textarea
                    rows={4}
                    required
                    placeholder="Write your email message..."
                    value={emailBody}
                    onChange={(e) => setEmailBody(e.target.value)}
                  />
                  {emailStatus && <p className="legal-sub" style={{ margin: 0 }}>{emailStatus}</p>}
                  <button type="submit" className="btn primary full" disabled={sendingEmail}>
                    <Send size={15} />
                    <span>{sendingEmail ? 'Sending via SMTP...' : 'Send Email via SMTP'}</span>
                  </button>
                </form>

                {stats?.email_logs && stats.email_logs.length > 0 && (
                  <>
                    <h3 className="admin-sub-h3" style={{ marginTop: 18 }}>Recent SMTP Delivery Logs</h3>
                    <div className="admin-list">
                      {stats.email_logs.slice(0, 10).map((el) => (
                        <div key={el.id} className="admin-list-row">
                          <div>
                            <strong>{el.recipient_email}</strong> · {el.subject}
                            <div className="admin-row-sub">
                              {el.template_type} {el.error_message ? `· ${el.error_message}` : ''}
                            </div>
                          </div>
                          <span className={`status-badge ${el.status === 'sent' ? 'paid' : ''}`}>{el.status}</span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </section>
            )}

            {/* TAB 7: LOGS, FEEDBACK & TOOLS */}
            {activeTab === 'tools' && (
              <>
                <section className="legal-card">
                  <div className="admin-sec-head">
                    <Database size={17} />
                    <h2>Admin Audit Logs &amp; Feedback</h2>
                  </div>
                  <div className="sec-checklist" style={{ marginBottom: 14 }}>
                    <div><CheckCircle2 size={14} /> Auth: <strong>Firebase ID Token + MySQL role</strong></div>
                    <div><CheckCircle2 size={14} /> Email Transport: <strong>PHPMailer SMTP</strong></div>
                    <div><CheckCircle2 size={14} /> Audit Entries: <strong>{stats?.audit_logs?.length ?? 0}</strong></div>
                  </div>
                  {stats?.audit_logs && stats.audit_logs.length > 0 && (
                    <div className="admin-list" style={{ marginBottom: 16 }}>
                      {stats.audit_logs.slice(0, 10).map((al) => (
                        <div key={al.id} className="admin-list-row">
                          <div>
                            <strong>{al.action}</strong> {al.target_type ? `(${al.target_type}: ${al.target_id})` : ''}
                            <div className="admin-row-sub">{al.ip_address}</div>
                          </div>
                          <span className="admin-row-sub">{new Date(al.created_at * 1000).toLocaleDateString()}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {stats?.feedbacks && stats.feedbacks.length > 0 && (
                    <>
                      <h3 className="admin-sub-h3">User Feedback</h3>
                      <div className="admin-list">
                        {stats.feedbacks.slice(0, 10).map((fb) => (
                          <div key={fb.id} className="admin-list-row">
                            <div>
                              <strong>Score: {fb.score ?? '-'}/5</strong> · {fb.heard_from || 'Direct'}
                              <div className="admin-row-sub">{fb.user_email || 'Anonymous'}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </section>

                <section className="legal-card">
                  <div className="admin-sec-head">
                    <SearchCode size={17} />
                    <h2>Card Link Inspector &amp; Debugger</h2>
                  </div>
                  <textarea
                    rows={2}
                    className="ks-input"
                    placeholder="Paste #m=... or full URL here..."
                    value={inspectUrl}
                    onChange={(e) => setInspectUrl(e.target.value)}
                  />
                  {decodedPreview && (
                    <div className="inspector-result">
                      <div className="inspector-meta">
                        <span>Length: {inspectUrl.length} chars</span>
                        <span>Template: {decodedPreview.k}</span>
                      </div>
                      <pre>{JSON.stringify(decodedPreview, null, 2)}</pre>
                    </div>
                  )}
                </section>
              </>
            )}
          </div>
        )}

        <SiteFooter />
      </div>
    </div>
  );
};
