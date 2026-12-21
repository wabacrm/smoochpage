import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Archive,
  Check,
  Copy,
  Download,
  ExternalLink,
  Link2,
  LogOut,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
} from 'lucide-react';
import './partner.css';
import { ApiError, apiRequest, getFreshIdToken } from '../lib/api';
import { loginWithEmail, loginWithGoogle, logout, useAuth } from '../lib/auth';
import { ROUTES } from '../routes';

interface PendingInviteInfo {
  display_name: string;
  instagram_handle: string;
  bio_url: string;
  invite_email: string;
  signed_in_email: string;
  email_matches: boolean;
  expired: boolean;
  commission_percent: number;
  summary: string;
}

type PartnerTab = 'overview' | 'campaigns' | 'earnings' | 'statements';

interface DestinationItem {
  path: string;
  label: string;
  group: string;
  kind: string;
}

interface PartnerCampaign {
  id: string;
  slug: string;
  url: string;
  is_bio_link: boolean;
  name: string;
  channel: string;
  destination_path: string;
  status: 'active' | 'paused' | 'archived';
  created_at: number;
  raw_requests: number;
  qualified_visits: number;
  estimated_people: number;
  buyers: number;
  paid_orders: number;
  conversion_pct: number;
  net_commission_paise: number;
  estimated_commission_paise: number;
  window_still_open: boolean;
}

interface PartnerEarning {
  order_ref: string;
  order_source: string;
  product_label: string;
  campaign_name: string;
  captured_paise: number;
  refunded_paise: number;
  gateway_fee_paise: number | null;
  gateway_tax_included_paise: number | null;
  fee_status: string;
  settlement_status: string;
  settled_at: number | null;
  payout_state: 'awaiting_settlement_or_fee' | 'available' | 'in_payout_batch' | 'paid' | 'held_dispute';
  block_reason: string | null;
  order_status: string;
  dispute_status: string;
  is_test_order: boolean;
  is_eligible: boolean;
  ineligible_reason: string | null;
  commission_paise: number;
  estimated_commission_paise: number | null;
  commission_bps: number;
  policy_version: number;
  paid_at: number;
}

interface PartnerStatement {
  id: string;
  batch_id: string;
  period_start: number;
  period_end: number;
  gross_earnings_paise: number;
  adjustments_paise: number;
  net_payout_paise: number;
  entries_count: number;
  payout_method_masked: string;
  payout_reference: string | null;
  status: string;
  is_test_batch: boolean;
  paid_at: number | null;
}

interface PartnerDashboardData {
  partner: {
    id: string;
    instagram_handle: string;
    display_name: string;
    slug: string;
    bio_url: string;
    status: string;
    commission_bps: number;
    commission_percent: number;
    payout_label_masked: string;
    default_destination: string;
  };
  range: { from: string; to: string; timezone: string };
  policy: {
    commission_bps: number;
    attribution_window_days: number;
    hold_days: number;
    payout_interval_days: number;
    payout_anchor_ist: string;
    min_payout_paise: number;
    payouts_enabled: boolean;
    summary: string;
  };
  metrics: {
    raw_requests: number;
    qualified_visits: number;
    estimated_unique_visitors: number;
    attributed_buyers: number;
    paid_orders: number;
    conversion_pct: number;
    net_sales_paise: number;
  };
  balances: {
    estimated_paise: number;
    awaiting_settlement_paise: number;
    awaiting_settlement_or_fee_paise: number;
    pending_hold_paise: number;
    held_dispute_paise: number;
    held_admin_paise: number;
    pending_total_paise: number;
    available_paise: number;
    reserved_payout_paise: number;
    paid_paise: number;
  };
  next_payout: {
    date: string;
    label_ist: string;
    timezone: string;
    interval_days: number;
    blocking_reason: string | null;
  };
  campaigns: PartnerCampaign[];
  earnings: PartnerEarning[];
  statements: PartnerStatement[];
  tracking_enabled: boolean;
}

function fmtInr(paise: number): string {
  const neg = paise < 0;
  const abs = Math.abs(paise) / 100;
  return `${neg ? '−' : ''}₹${abs.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function fmtDate(ts: number): string {
  return new Date(ts * 1000).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function defaultDates(): { from: string; to: string } {
  const now = new Date();
  const to = now.toISOString().slice(0, 10);
  const fromDt = new Date(now.getTime() - 30 * 86400 * 1000);
  const from = fromDt.toISOString().slice(0, 10);
  return { from, to };
}

export const PartnerDashboardPage: React.FC = () => {
  const { user, loading: authLoading } = useAuth();
  const [tab, setTab] = useState<PartnerTab>('overview');
  const [dates, setDates] = useState(defaultDates);
  const [data, setData] = useState<PartnerDashboardData | null>(null);
  const [pendingInvite, setPendingInvite] = useState<PendingInviteInfo | null>(null);
  const [inviteToken] = useState<string>(() => new URLSearchParams(window.location.search).get('invite') || '');
  const [acceptBusy, setAcceptBusy] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [showEmailLogin, setShowEmailLogin] = useState(false);
  const [destinations, setDestinations] = useState<DestinationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Create reel link form
  const [creatingOpen, setCreatingOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newSlug, setNewSlug] = useState('');
  const [newChannel, setNewChannel] = useState<'reel' | 'story' | 'dm' | 'other'>('reel');
  const [newDest, setNewDest] = useState('/templates');
  const [formBusy, setFormBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [lastCreatedUrl, setLastCreatedUrl] = useState<string | null>(null);
  const [editing, setEditing] = useState<PartnerCampaign | null>(null);
  const [editName, setEditName] = useState('');
  const [editDest, setEditDest] = useState('/');

  const loadDashboard = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    setErrorCode(null);
    try {
      const qs = new URLSearchParams({
        action: 'dashboard',
        from: dates.from,
        to: dates.to,
      });
      if (inviteToken) qs.set('invite', inviteToken);
      const dashRes = await apiRequest<(PartnerDashboardData & { ok: boolean }) | { ok: boolean; state: 'invite_pending'; invite: PendingInviteInfo }>(
        `/api/partner.php?${qs.toString()}`
      );
      if ('state' in dashRes && dashRes.state === 'invite_pending') {
        setData(null);
        setPendingInvite(dashRes.invite);
        return;
      }
      setPendingInvite(null);
      setData(dashRes as PartnerDashboardData);
      const destRes = await apiRequest<{ ok: boolean; destinations: DestinationItem[] }>('/api/partner.php?action=destinations');
      setDestinations(destRes.destinations || []);
      if (destRes.destinations?.length && !destRes.destinations.some((d) => d.path === newDest)) {
        setNewDest(destRes.destinations[0].path);
      }
    } catch (err) {
      setData(null);
      setPendingInvite(null);
      if (err instanceof ApiError) {
        setError(err.message);
        setErrorCode(err.code);
      } else {
        setError('Could not load partner dashboard. Please check your connection and retry.');
      }
    } finally {
      setLoading(false);
    }
  }, [user, dates.from, dates.to, newDest, inviteToken]);

  const handleAcceptInvite = async () => {
    setAcceptBusy(true);
    setError(null);
    try {
      await apiRequest('/api/partner.php?action=accept_invite', {
        method: 'POST',
        body: { invite: inviteToken },
      });
      setPendingInvite(null);
      if (window.location.search.includes('invite=')) {
        window.history.replaceState({}, '', ROUTES.partner);
      }
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not accept invitation.');
    } finally {
      setAcceptBusy(false);
    }
  };

  const handleGoogleLogin = async () => {
    setLoginBusy(true);
    setLoginError(null);
    try {
      await loginWithGoogle();
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setLoginBusy(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginBusy(true);
    setLoginError(null);
    try {
      await loginWithEmail({ email: loginEmail.trim(), password: loginPassword });
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setLoginBusy(false);
    }
  };

  useEffect(() => {
    if (user) {
      void loadDashboard();
    }
  }, [user, loadDashboard]);

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      setFormError('Could not copy link automatically. Please select and copy it manually.');
    }
  };

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setLastCreatedUrl(null);
    if (newName.trim().length < 2) {
      setFormError('Enter a short name for this reel or story.');
      return;
    }
    setFormBusy(true);
    try {
      const res = await apiRequest<{ ok: boolean; campaign: PartnerCampaign }>(
        '/api/partner.php?action=create_campaign',
        {
          method: 'POST',
          body: {
            name: newName.trim(),
            slug: newSlug.trim(),
            channel: newChannel,
            destination_path: newDest,
          },
        }
      );
      setLastCreatedUrl(res.campaign.url);
      setNewName('');
      setNewSlug('');
      await loadDashboard();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create campaign link.');
    } finally {
      setFormBusy(false);
    }
  };

  const handleUpdateCampaignStatus = async (c: PartnerCampaign, nextStatus: 'active' | 'paused' | 'archived') => {
    setFormError(null);
    try {
      await apiRequest('/api/partner.php?action=update_campaign', {
        method: 'POST',
        body: { id: c.id, status: nextStatus },
      });
      await loadDashboard();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not update link status.');
    }
  };

  const handleEditCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setFormBusy(true);
    setFormError(null);
    try {
      await apiRequest('/api/partner.php?action=update_campaign', {
        method: 'POST',
        body: { id: editing.id, name: editName.trim(), destination_path: editDest },
      });
      setEditing(null);
      await loadDashboard();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not update link.');
    } finally {
      setFormBusy(false);
    }
  };

  const handleExportCsv = async () => {
    try {
      const token = await getFreshIdToken(false);
      if (!token) return;
      const qs = new URLSearchParams({ action: 'export_csv', from: dates.from, to: dates.to });
      const res = await fetch(`/api/partner.php?${qs.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Export failed.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `smoochpage-partner-${data?.partner.slug || 'report'}-${dates.to}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not export CSV.');
    }
  };

  if (authLoading) {
    return (
      <div className="prt-page">
        <div className="prt-main">
          <div className="prt-card"><div className="prt-skeleton" style={{ width: '40%', marginBottom: 12 }} /><div className="prt-skeleton" style={{ height: 42 }} /></div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="prt-page">
        <div className="prt-main" style={{ maxWidth: 440, paddingTop: 56 }}>
          <div className="prt-card" style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'inline-flex', margin: '0 auto', padding: 12, borderRadius: 16, background: '#FCE7EE', color: '#9F1239' }}>
              <Link2 size={24} />
            </div>
            <h1 style={{ margin: 0, fontSize: 20 }}>Instagram Partner Portal</h1>
            <p style={{ margin: 0, fontSize: 13.5, color: '#6B555D', lineHeight: 1.5 }}>
              {inviteToken
                ? 'Sign in with the email address your invitation was sent to in order to review and accept.'
                : 'Sign in with your invited Google or email account to copy your bio link, create reel links, and track earnings.'}
            </p>
            {loginError && <div className="prt-banner prt-banner-err" role="alert">{loginError}</div>}
            <button
              type="button"
              className="prt-btn prt-btn-primary"
              style={{ width: '100%', justifyContent: 'center' }}
              onClick={() => void handleGoogleLogin()}
              disabled={loginBusy}
            >
              {loginBusy ? 'Signing in…' : 'Continue with Google'}
            </button>
            <button
              type="button"
              className="prt-btn prt-btn-outline"
              style={{ width: '100%', justifyContent: 'center' }}
              onClick={() => setShowEmailLogin((v) => !v)}
            >
              {showEmailLogin ? 'Hide email sign-in' : 'Sign in with email & password'}
            </button>
            {showEmailLogin && (
              <form onSubmit={(e) => void handleEmailLogin(e)} style={{ display: 'flex', flexDirection: 'column', gap: 10, textAlign: 'left' }}>
                <input
                  type="email"
                  className="prt-input"
                  placeholder="Invited email address"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  required
                />
                <input
                  type="password"
                  className="prt-input"
                  placeholder="Password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  required
                />
                <button type="submit" className="prt-btn prt-btn-primary" disabled={loginBusy}>
                  {loginBusy ? 'Signing in…' : 'Sign in'}
                </button>
              </form>
            )}
            <Link to={ROUTES.home} style={{ fontSize: 12.5, color: '#7C606A' }}>Back to SmoochPage</Link>
          </div>
        </div>
      </div>
    );
  }

  if (pendingInvite) {
    return (
      <div className="prt-page">
        <div className="prt-main" style={{ maxWidth: 480, paddingTop: 56 }}>
          <div className="prt-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <span className="prt-badge prt-badge-warn" style={{ alignSelf: 'flex-start' }}>Invitation pending acceptance</span>
            <h1 style={{ margin: 0, fontSize: 20 }}>Join SmoochPage Partners</h1>
            <p style={{ margin: 0, fontSize: 13.5, color: '#6B555D', lineHeight: 1.5 }}>
              <strong>{pendingInvite.display_name}</strong> (@{pendingInvite.instagram_handle})
              <br />
              Bio link: <code style={{ color: '#7A1424' }}>{pendingInvite.bio_url}</code>
            </p>
            <div style={{ fontSize: 12.5, background: '#FFF5F7', border: '1px solid #F4CED9', borderRadius: 10, padding: 12, lineHeight: 1.5 }}>
              {pendingInvite.summary}
            </div>
            {error && <div className="prt-banner prt-banner-err" role="alert">{error}</div>}
            {pendingInvite.expired ? (
              <div className="prt-banner prt-banner-err">This invitation link has expired. Ask SmoochPage admin to resend it.</div>
            ) : !pendingInvite.email_matches ? (
              <div className="prt-banner prt-banner-warn">
                This invite is for <strong>{pendingInvite.invite_email}</strong>, but you are signed in as <strong>{pendingInvite.signed_in_email}</strong>.
              </div>
            ) : (
              <button
                type="button"
                className="prt-btn prt-btn-primary"
                onClick={() => void handleAcceptInvite()}
                disabled={acceptBusy}
              >
                {acceptBusy ? 'Activating…' : 'Accept Invitation & Open Dashboard'}
              </button>
            )}
            <button type="button" className="prt-btn prt-btn-outline" onClick={() => void logout()}>
              <LogOut size={14} /> Sign out / switch account
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="prt-page">
      <header className="prt-header">
        <div className="prt-header-inner">
          <div className="prt-brand">
            <Link to={ROUTES.home} className="prt-brand" style={{ fontWeight: 700, fontSize: 15 }}>
              <Link2 size={18} color="#C8385A" />
              <span>SmoochPage</span>
            </Link>
            <span className="prt-brand-badge">Partner Portal</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button type="button" className="prt-btn prt-btn-outline prt-btn-sm" onClick={() => void loadDashboard()} disabled={loading} aria-label="Refresh dashboard">
              <RefreshCw size={13} />
              <span>Refresh</span>
            </button>
            <button type="button" className="prt-btn prt-btn-outline prt-btn-sm" onClick={() => void logout()} aria-label="Sign out">
              <LogOut size={13} />
            </button>
          </div>
        </div>
      </header>

      <main className="prt-main">
        {error && (
          <div className="prt-banner prt-banner-err" role="alert">
            <span>
              <strong>Could not load earnings:</strong> {error}
              {errorCode === 'not_a_partner' && ' Ask SmoochPage admin to invite this verified email address.'}
            </span>
            <button type="button" className="prt-btn prt-btn-outline prt-btn-sm" onClick={() => void loadDashboard()}>
              Retry
            </button>
          </div>
        )}

        {loading && !data && (
          <div className="prt-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="prt-skeleton" style={{ width: '38%', height: 22 }} />
            <div className="prt-skeleton" style={{ height: 42 }} />
            <div className="prt-grid-4">
              <div className="prt-skeleton" style={{ height: 78 }} />
              <div className="prt-skeleton" style={{ height: 78 }} />
              <div className="prt-skeleton" style={{ height: 78 }} />
              <div className="prt-skeleton" style={{ height: 78 }} />
            </div>
          </div>
        )}

        {data && (
          <>
            {!data.tracking_enabled && (
              <div className="prt-banner prt-banner-warn">
                New attribution tracking is currently paused by SmoochPage. Your existing balances, past statements, and earned links remain preserved.
              </div>
            )}
            {data.partner.status === 'paused' && (
              <div className="prt-banner prt-banner-warn">
                Your partner account is paused for new attribution. Visitors clicking your links still land on SmoochPage smoothly.
              </div>
            )}

            {/* Permanent Bio Link Card */}
            <section className="prt-card prt-bio-card" aria-label="Permanent Instagram bio link">
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div>
                  <h1 style={{ margin: 0, fontSize: 18 }}>{data.partner.display_name}</h1>
                  <div style={{ fontSize: 12.5, color: '#7C606A' }}>
                    @{data.partner.instagram_handle} · {data.partner.commission_percent}% net commission · {data.policy.attribution_window_days}-day first-click window
                  </div>
                </div>
                <span className={`prt-badge ${data.partner.status === 'active' ? 'prt-badge-ok' : 'prt-badge-warn'}`}>
                  {data.partner.status}
                </span>
              </div>
              <div className="prt-bio-row">
                <div className="prt-link-pill" title={data.partner.bio_url}>{data.partner.bio_url}</div>
                <span className="prt-badge prt-badge-ok">Opens homepage</span>
                <button
                  type="button"
                  className="prt-btn prt-btn-primary"
                  onClick={() => void copyText('bio', data.partner.bio_url)}
                >
                  {copiedKey === 'bio' ? <Check size={15} /> : <Copy size={15} />}
                  <span>{copiedKey === 'bio' ? 'Copied Bio Link!' : 'Copy Bio Link'}</span>
                </button>
                <a href={data.partner.bio_url} target="_blank" rel="noopener noreferrer" className="prt-btn prt-btn-outline">
                  <ExternalLink size={14} /> Test
                </a>
              </div>
            </section>

            {/* Navigation & Date Filter */}
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <div className="prt-tabs" role="tablist" aria-label="Partner sections">
                {([
                  ['overview', 'Overview'],
                  ['campaigns', `Reel Links (${data.campaigns.length})`],
                  ['earnings', `Earnings (${data.earnings.length})`],
                  ['statements', `Statements (${data.statements.length})`],
                ] as const).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={tab === id}
                    className={`prt-tab ${tab === id ? 'active' : ''}`}
                    onClick={() => setTab(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <select className="prt-select" aria-label="Report period" onChange={(e) => {
                  const days = Number(e.target.value);
                  if (days === 0) return;
                  const end = new Date();
                  setDates({ from: new Date(end.getTime() - days * 86400000).toISOString().slice(0, 10), to: end.toISOString().slice(0, 10) });
                }} defaultValue="0" style={{ height: 36 }}>
                  <option value="0">Custom dates</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option>
                </select>
                <input
                  type="date"
                  className="prt-input"
                  style={{ width: 145, height: 36, fontSize: 12.5 }}
                  value={dates.from}
                  onChange={(e) => setDates((d) => ({ ...d, from: e.target.value }))}
                  aria-label="Start date (UTC)"
                />
                <span style={{ fontSize: 12, color: '#7C606A' }}>to</span>
                <input
                  type="date"
                  className="prt-input"
                  style={{ width: 145, height: 36, fontSize: 12.5 }}
                  value={dates.to}
                  onChange={(e) => setDates((d) => ({ ...d, to: e.target.value }))}
                  aria-label="End date (UTC)"
                />
                <span className="prt-badge prt-badge-muted">UTC</span>
              </div>
            </div>

            {formError && <div className="prt-banner prt-banner-err" role="alert">{formError}</div>}

            {tab === 'overview' && (
              <>
                <div className="prt-grid-4">
                  <div className="prt-kpi">
                    <span className="prt-kpi-label">Awaiting Settlement or Fee</span>
                    <span className="prt-kpi-val" style={{ color: '#1E40AF' }}>{fmtInr(data.balances.awaiting_settlement_or_fee_paise)}</span>
                    <span className="prt-kpi-sub">Includes unsettled earnings &amp; estimates pending Razorpay fee reconciliation</span>
                  </div>
                  <div className="prt-kpi">
                    <span className="prt-kpi-label">Available for Next Payout</span>
                    <span className="prt-kpi-val" style={{ color: '#065F46' }}>{fmtInr(data.balances.available_paise)}</span>
                    <span className="prt-kpi-sub">Settled &amp; fee-confirmed · no extra hold · no minimum</span>
                  </div>
                  <div className="prt-kpi">
                    <span className="prt-kpi-label">Included in Payout Batch</span>
                    <span className="prt-kpi-val" style={{ color: '#92400E' }}>{fmtInr(data.balances.reserved_payout_paise)}</span>
                    <span className="prt-kpi-sub">Reserved for manual transfer{data.balances.held_dispute_paise > 0 ? ` · Dispute hold: ${fmtInr(data.balances.held_dispute_paise)}` : ''}</span>
                  </div>
                  <div className="prt-kpi">
                    <span className="prt-kpi-label">Paid Out</span>
                    <span className="prt-kpi-val">{fmtInr(data.balances.paid_paise)}</span>
                    <span className="prt-kpi-sub">Completed transfers with UTR / reference</span>
                  </div>
                </div>

                <div className="prt-grid-4">
                  <div className="prt-kpi">
                    <span className="prt-kpi-label">Qualified Visits</span>
                    <span className="prt-kpi-val">{data.metrics.qualified_visits}</span>
                    <span className="prt-kpi-sub">Excludes link-preview &amp; bot traffic ({data.metrics.raw_requests} raw requests)</span>
                  </div>
                  <div className="prt-kpi">
                    <span className="prt-kpi-label">Est. Unique Visitors</span>
                    <span className="prt-kpi-val">{data.metrics.estimated_unique_visitors}</span>
                    <span className="prt-kpi-sub">Cookie-based estimate · not verified people</span>
                  </div>
                  <div className="prt-kpi">
                    <span className="prt-kpi-label">Attributed Paid Orders</span>
                    <span className="prt-kpi-val">{data.metrics.paid_orders}</span>
                    <span className="prt-kpi-sub">{data.metrics.attributed_buyers} attributed buyer(s)</span>
                  </div>
                  <div className="prt-kpi">
                    <span className="prt-kpi-label">Order / Visit Rate</span>
                    <span className="prt-kpi-val">{data.metrics.conversion_pct.toFixed(2)}%</span>
                    <span className="prt-kpi-sub">Purchases paid in range ÷ qualified visits in range</span>
                  </div>
                </div>

                <section className="prt-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <div>
                      <strong style={{ fontSize: 14.5 }}>Next Payout Run (Every {data.policy.payout_interval_days} Days · IST)</strong>
                      <div style={{ fontSize: 12.5, color: '#6B555D', marginTop: 2 }}>
                        Next processing date: <strong>{data.next_payout.label_ist}</strong> · Minimum payout: <strong>None (₹0.00)</strong>
                      </div>
                    </div>
                    <button type="button" className="prt-btn prt-btn-primary prt-btn-sm" onClick={() => { setTab('campaigns'); setCreatingOpen(true); }}>
                      <Plus size={14} /> New Reel Link
                    </button>
                  </div>
                  {data.next_payout.blocking_reason && (
                    <div className="prt-banner prt-banner-warn" style={{ marginTop: 2 }}>
                      {data.next_payout.blocking_reason}
                    </div>
                  )}
                  <div style={{ fontSize: 12, color: '#7C606A', lineHeight: 1.5 }}>
                    {data.policy.summary || "You earn 30% after payment gateway fees. Once Razorpay settles a payment, we include your available earnings in our every-two-days payout run. There’s no minimum payout."}
                  </div>
                </section>
              </>
            )}

            {tab === 'campaigns' && (
              <section className="prt-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <div>
                    <h2 style={{ margin: 0, fontSize: 16 }}>Bio &amp; Reel Campaign Links</h2>
                    <div style={{ fontSize: 12, color: '#7C606A' }}>
                      Paused links still send visitors to SmoochPage safely without starting new attribution windows.
                    </div>
                  </div>
                  <button type="button" className="prt-btn prt-btn-primary" onClick={() => setCreatingOpen((v) => !v)}>
                    <Plus size={15} /> Create Reel Link
                  </button>
                </div>

                {creatingOpen && (
                  <form onSubmit={(e) => void handleCreateCampaign(e)} style={{ background: '#FFF7F9', border: '1px solid #F3D5DF', borderRadius: 14, padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div className="prt-form-grid">
                      <label style={{ fontSize: 12, fontWeight: 600 }}>
                        1. Campaign Name
                        <input
                          className="prt-input"
                          placeholder="e.g. Midnight Birthday Reel"
                          value={newName}
                          onChange={(e) => setNewName(e.target.value)}
                          required
                          style={{ marginTop: 4 }}
                        />
                      </label>
                      <label style={{ fontSize: 12, fontWeight: 600 }}>
                        2. Approved Destination
                        <select
                          className="prt-select"
                          value={newDest}
                          onChange={(e) => setNewDest(e.target.value)}
                          style={{ marginTop: 4 }}
                        >
                          {destinations.map((d) => (
                            <option key={d.path} value={d.path}>{d.label}</option>
                          ))}
                        </select>
                      </label>
                      <label style={{ fontSize: 12, fontWeight: 600 }}>
                        Channel &amp; Optional Slug
                        <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                          <select className="prt-select" style={{ width: 100 }} value={newChannel} onChange={(e) => setNewChannel(e.target.value as 'reel' | 'story' | 'dm' | 'other')}>
                            <option value="reel">Reel</option>
                            <option value="story">Story</option>
                            <option value="dm">DM</option>
                            <option value="other">Other</option>
                          </select>
                          <input className="prt-input" placeholder="auto-from-name" value={newSlug} onChange={(e) => setNewSlug(e.target.value)} />
                        </div>
                      </label>
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                      <button type="submit" className="prt-btn prt-btn-primary" disabled={formBusy}>
                        {formBusy ? 'Creating…' : 'Create & Get Link'}
                      </button>
                      <button type="button" className="prt-btn prt-btn-outline" onClick={() => setCreatingOpen(false)}>Cancel</button>
                      {lastCreatedUrl && (
                        <button type="button" className="prt-btn prt-btn-outline" onClick={() => void copyText('new', lastCreatedUrl)}>
                          {copiedKey === 'new' ? <Check size={14} /> : <Copy size={14} />}
                          <span>{copiedKey === 'new' ? 'Copied!' : `Copy ${lastCreatedUrl}`}</span>
                        </button>
                      )}
                    </div>
                  </form>
                )}

                {editing && (
                  <form className="prt-edit-form" onSubmit={(e) => void handleEditCampaign(e)}>
                    <strong>Edit {editing.name}</strong>
                    <label>Campaign name<input className="prt-input" value={editName} onChange={(e) => setEditName(e.target.value)} required minLength={2} /></label>
                    <label>Where visitors land<select className="prt-select" value={editDest} onChange={(e) => setEditDest(e.target.value)}>
                      {destinations.map((destination) => <option key={destination.path} value={destination.path}>{destination.label}</option>)}
                    </select></label>
                    <div className="prt-edit-actions"><button className="prt-btn prt-btn-primary" disabled={formBusy}>Save changes</button><button type="button" className="prt-btn prt-btn-outline" onClick={() => setEditing(null)}>Cancel</button></div>
                  </form>
                )}

                {data.campaigns.length === 0 ? (
                  <p style={{ color: '#7C606A', fontSize: 13 }}>No campaigns yet. Create your first reel link above.</p>
                ) : (
                  <div className="prt-table-wrap">
                    <table className="prt-table">
                      <thead>
                        <tr>
                          <th>Campaign / Link</th>
                          <th>Destination</th>
                          <th>Status</th>
                          <th>Raw / Qual / Est.</th>
                          <th>Orders / Conv.</th>
                          <th>Net Comm.</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.campaigns.map((c) => (
                          <tr key={c.id}>
                            <td>
                              <div style={{ fontWeight: 600 }}>
                                {c.name}
                                {c.window_still_open && !c.is_bio_link && (
                                  <span className="prt-badge prt-badge-info" style={{ marginLeft: 6 }}>30d cohort open</span>
                                )}
                              </div>
                              <div style={{ fontSize: 11, fontFamily: 'monospace', color: '#7A1424' }}>{c.url}</div>
                            </td>
                            <td style={{ fontSize: 12 }}>{c.destination_path}</td>
                            <td>
                              <span className={`prt-badge ${c.status === 'active' ? 'prt-badge-ok' : c.status === 'paused' ? 'prt-badge-warn' : 'prt-badge-muted'}`}>
                                {c.status}
                              </span>
                            </td>
                            <td>{c.raw_requests} / <strong>{c.qualified_visits}</strong> / {c.estimated_people}</td>
                            <td><strong>{c.paid_orders}</strong> ({c.conversion_pct.toFixed(1)}%)</td>
                            <td>
                              <strong>{fmtInr(c.net_commission_paise)}</strong>
                              {c.estimated_commission_paise > 0 && (
                                <div style={{ fontSize: 11, color: '#1E40AF' }}>+{fmtInr(c.estimated_commission_paise)} est.</div>
                              )}
                            </td>
                            <td>
                              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                <button type="button" className="prt-btn prt-btn-outline prt-btn-sm" onClick={() => void copyText(c.id, c.url)}>
                                  {copiedKey === c.id ? <Check size={12} /> : <Copy size={12} />}
                                  <span>{copiedKey === c.id ? 'Copied' : 'Copy'}</span>
                                </button>
                                <a className="prt-btn prt-btn-outline prt-btn-sm" href={c.url} target="_blank" rel="noopener noreferrer" aria-label={`Open ${c.name} link`}><ExternalLink size={12} /></a>
                                {!c.is_bio_link && c.status !== 'archived' && (
                                  <button type="button" className="prt-btn prt-btn-outline prt-btn-sm" onClick={() => { setEditing(c); setEditName(c.name); setEditDest(c.destination_path); }} aria-label={`Edit ${c.name}`}>Edit</button>
                                )}
                                {c.status === 'active' && (
                                  <button type="button" className="prt-btn prt-btn-outline prt-btn-sm" onClick={() => void handleUpdateCampaignStatus(c, 'paused')} title="Pause new attribution">
                                    <PauseCircle size={12} />
                                  </button>
                                )}
                                {c.status === 'paused' && (
                                  <button type="button" className="prt-btn prt-btn-outline prt-btn-sm" onClick={() => void handleUpdateCampaignStatus(c, 'active')} title="Resume attribution">
                                    <PlayCircle size={12} />
                                  </button>
                                )}
                                {!c.is_bio_link && c.status !== 'archived' && (
                                  <button type="button" className="prt-btn prt-btn-outline prt-btn-sm" onClick={() => void handleUpdateCampaignStatus(c, 'archived')} title="Archive (keeps history)">
                                    <Archive size={12} />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )}

            {tab === 'earnings' && (
              <section className="prt-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <div>
                    <h2 style={{ margin: 0, fontSize: 16 }}>Attributed Orders &amp; Commission Ledger</h2>
                    <div style={{ fontSize: 12, color: '#7C606A' }}>
                      Customer names, emails, phones, recipient links, and photos are never exposed to partners.
                    </div>
                  </div>
                  <button type="button" className="prt-btn prt-btn-outline prt-btn-sm" onClick={() => void handleExportCsv()}>
                    <Download size={14} /> Export CSV
                  </button>
                </div>
                {data.earnings.length === 0 ? (
                  <p style={{ color: '#7C606A', fontSize: 13 }}>No attributed paid orders yet. Share your bio or reel link to start tracking.</p>
                ) : (
                  <div className="prt-table-wrap">
                    <table className="prt-table">
                      <thead>
                        <tr>
                          <th>Date (UTC)</th>
                          <th>Order Ref</th>
                          <th>Product / Campaign</th>
                          <th>Captured / Refund</th>
                          <th>Gateway Fee</th>
                          <th>Commission</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.earnings.map((e, i) => (
                          <tr key={`${e.order_source}-${e.order_ref}-${i}`}>
                            <td>{fmtDate(e.paid_at)}</td>
                            <td style={{ fontFamily: 'monospace', fontSize: 11.5 }}>{e.order_ref}</td>
                            <td>
                              <div style={{ fontWeight: 600 }}>{e.product_label}</div>
                              <div style={{ fontSize: 11, color: '#7C606A' }}>{e.campaign_name}</div>
                            </td>
                            <td>
                              {fmtInr(e.captured_paise)}
                              {e.refunded_paise > 0 && <div style={{ fontSize: 11, color: '#991B1B' }}>−{fmtInr(e.refunded_paise)} refunded</div>}
                            </td>
                            <td>
                              {e.gateway_fee_paise !== null ? (
                                <>
                                  {fmtInr(e.gateway_fee_paise)}
                                  {e.gateway_tax_included_paise !== null && (
                                    <div style={{ fontSize: 10.5, color: '#7C606A' }}>incl. {fmtInr(e.gateway_tax_included_paise)} GST</div>
                                  )}
                                </>
                              ) : (
                                <span className="prt-badge prt-badge-info">Awaiting fee</span>
                              )}
                            </td>
                            <td>
                              {!e.is_eligible ? (
                                <span className="prt-badge prt-badge-muted">Ineligible ({e.ineligible_reason})</span>
                              ) : e.fee_status === 'reconciled' ? (
                                <strong>{fmtInr(e.commission_paise)}</strong>
                              ) : (
                                <span style={{ color: '#1E40AF' }}>
                                  ~{fmtInr(e.estimated_commission_paise ?? 0)}
                                  <div style={{ fontSize: 10.5 }}>estimate only</div>
                                </span>
                              )}
                            </td>
                            <td>
                              <span className={`prt-badge ${e.payout_state === 'paid' ? 'prt-badge-ok' : e.payout_state === 'available' ? 'prt-badge-ok' : e.payout_state === 'held_dispute' ? 'prt-badge-bad' : e.payout_state === 'in_payout_batch' ? 'prt-badge-warn' : 'prt-badge-info'}`}>
                                {e.payout_state === 'paid' ? 'Paid' : e.payout_state === 'in_payout_batch' ? 'In payout batch' : e.payout_state === 'available' ? 'Available for next payout' : e.payout_state === 'held_dispute' ? 'Dispute exception' : 'Awaiting settlement/fee'}
                              </span>
                              {e.block_reason && <div style={{ fontSize: 10.5, color: '#7C606A', marginTop: 3 }}>{e.block_reason}</div>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )}

            {tab === 'statements' && (
              <section className="prt-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <h2 style={{ margin: 0, fontSize: 16 }}>Every-Two-Days Payout Statements</h2>
                {data.statements.length === 0 ? (
                  <p style={{ color: '#7C606A', fontSize: 13 }}>
                    No payout statements generated yet. You earn 30% after payment gateway fees. Once Razorpay settles a payment, we include your available earnings in our every-two-days payout run. There’s no minimum payout.
                  </p>
                ) : (
                  <div className="prt-table-wrap">
                    <table className="prt-table">
                      <thead>
                        <tr>
                          <th>Period (UTC)</th>
                          <th>Earnings</th>
                          <th>Adjustments</th>
                          <th>Net Payout</th>
                          <th>Status</th>
                          <th>Payout Ref / Paid Date</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.statements.map((s) => (
                          <tr key={s.id}>
                            <td>{fmtDate(s.period_start)} – {fmtDate(s.period_end)}</td>
                            <td>{fmtInr(s.gross_earnings_paise)}</td>
                            <td>{fmtInr(s.adjustments_paise)}</td>
                            <td><strong>{fmtInr(s.net_payout_paise)}</strong></td>
                            <td>
                              <span className={`prt-badge ${s.status === 'paid' ? 'prt-badge-ok' : s.status === 'cancelled' || s.status === 'failed' ? 'prt-badge-bad' : 'prt-badge-warn'}`}>
                                {s.status}{s.is_test_batch ? ' (test)' : ''}
                              </span>
                            </td>
                            <td>
                              {s.payout_reference || '—'}
                              {s.paid_at && <div style={{ fontSize: 11, color: '#7C606A' }}>{fmtDate(s.paid_at)}</div>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
};
