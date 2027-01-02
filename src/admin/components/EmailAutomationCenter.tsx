import React, { useCallback, useEffect, useState } from 'react';
import { Eye, Mail, Play, Plus, RefreshCw, Send, ShieldAlert, X } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { groupTries } from '../emailTries';
import type { EmailLogRow, PaginationMeta } from '../types';
import { formatInr, formatTs, StatusBadge } from './AdminDrawers';
import { PaginationBar } from './AdminSections';

type SubTab = 'overview' | 'queue' | 'templates' | 'rules' | 'carts' | 'campaigns' | 'subscribers' | 'compose';

interface MailSender {
  name: string;
  job: string;
  ready: boolean;
  from: string | null;
  limit: number;
  left: number;
  used: number;
  resting: boolean;
  last_error: string | null;
  last_error_at: number | null;
}

interface EmailOverview {
  senders?: MailSender[];
  tables_ready: boolean;
  metrics: {
    sent_total: number;
    sent_today: number;
    failed_logs: number;
    queue: Record<string, number>;
    categories: Record<string, number>;
    active_rules: number;
    opted_in_subscribers: number;
    suppressed_emails: number;
  };
  smtp_status: {
    host_configured: boolean;
    port: number;
    user_configured: boolean;
    cron_secret_configured: boolean;
  };
}

interface QueueItem {
  id: string;
  event_name: string;
  recipient_email: string;
  template_key: string;
  category: string;
  subject: string;
  status: string;
  attempts: number;
  max_attempts: number;
  scheduled_at: number;
  sent_at?: number | null;
  last_error?: string | null;
}

interface EmailTemplateItem {
  template_key: string;
  name: string;
  category: 'transactional' | 'marketing';
  subject: string;
  html_body: string;
  text_body: string;
  is_active: boolean;
  version: number;
  updated_at: number;
}

interface AutomationRuleItem {
  id: string;
  rule_key: string;
  name: string;
  event_name: string;
  template_key: string;
  category: string;
  delay_seconds: number;
  max_attempts: number;
  is_active: boolean;
  sent_count: number;
  failed_count: number;
  stopped?: boolean;
}

export const EmailAutomationCenter: React.FC<{
  emailLogs: EmailLogRow[];
  onSendManualEmail: (payload: { to: string; subject: string; message: string }) => Promise<void>;
  onToast: (msg: string) => void;
  onReloadLogs: () => void;
}> = ({ emailLogs, onSendManualEmail, onToast, onReloadLogs }) => {
  const [tab, setTab] = useState<SubTab>('overview');
  const [overview, setOverview] = useState<EmailOverview | null>(null);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [queuePagination, setQueuePagination] = useState<PaginationMeta>({ page: 1, limit: 20, total: 0, total_pages: 1 });
  const [queuePage, setQueuePage] = useState(1);
  const [queueStatus, setQueueStatus] = useState('all');
  const [queueSearch, setQueueSearch] = useState('');
  const [templates, setTemplates] = useState<EmailTemplateItem[]>([]);
  const [rules, setRules] = useState<AutomationRuleItem[]>([]);
  const [carts, setCarts] = useState<{ order_id: string; user_email: string; template_slug?: string; plan: string; amount_inr: number; reminder_status?: string | null; created_at: number }[]>([]);
  const [campaigns, setCampaigns] = useState<{ id: string; name: string; subject: string; template_key: string; status: string; total_targeted: number; sent_count: number; created_at: number }[]>([]);
  const [eligibleCount, setEligibleCount] = useState(0);
  const [prefs, setPrefs] = useState<{ user_id: string; email: string; marketing_enabled: boolean; consent_source: string; unsubscribed_at?: number | null }[]>([]);
  const [suppressions, setSuppressions] = useState<{ email: string; scope: string; reason: string; created_at: number }[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Template editor & preview
  const [editingTpl, setEditingTpl] = useState<EmailTemplateItem | null>(null);
  const [previewHtml, setPreviewHtml] = useState<{ subject: string; html: string } | null>(null);
  const [testEmailTo, setTestEmailTo] = useState('');

  // Sender tests
  const [senderTestTo, setSenderTestTo] = useState('');
  const [testingSender, setTestingSender] = useState('');

  const testSender = async (name: string) => {
    setTestingSender(name);
    setError(null);
    try {
      await apiRequest('/api/email-admin.php?action=test_sender', { method: 'POST', body: { sender: name, to: senderTestTo.trim() }, auth: true });
      onToast(`Test sent through ${name}. Check that inbox.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Test failed');
    }
    setTestingSender('');
    onReloadLogs();
    await loadOverview();
  };

  // Campaign form
  const [campName, setCampName] = useState('');
  const [campSubject, setCampSubject] = useState('');
  const [campTplKey, setCampTplKey] = useState('abandoned_cart_1h');
  const [confirmCampaignOpen, setConfirmCampaignOpen] = useState(false);

  // Manual SMTP composer
  const [manualTo, setManualTo] = useState('');
  const [manualSubject, setManualSubject] = useState('');
  const [manualBody, setManualBody] = useState('');
  const [sendingManual, setSendingManual] = useState(false);

  const loadOverview = useCallback(async () => {
    setError(null);
    try {
      const res = await apiRequest<EmailOverview>('/api/email-admin.php?action=overview', { auth: true });
      setOverview(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load email overview');
    }
  }, []);

  const loadTabData = useCallback(async () => {
    if (overview && !overview.tables_ready) return;
    setError(null);
    try {
      if (tab === 'queue') {
        const qs = new URLSearchParams({ action: 'queue', page: String(queuePage), status: queueStatus, q: queueSearch });
        const res = await apiRequest<{ items: QueueItem[]; pagination: PaginationMeta }>(`/api/email-admin.php?${qs}`, { auth: true });
        setQueue(res.items);
        if (res.pagination) setQueuePagination(res.pagination);
      } else if (tab === 'templates') {
        const res = await apiRequest<{ templates: EmailTemplateItem[] }>('/api/email-admin.php?action=templates', { auth: true });
        setTemplates(res.templates);
      } else if (tab === 'rules') {
        const res = await apiRequest<{ rules: AutomationRuleItem[] }>('/api/email-admin.php?action=rules', { auth: true });
        setRules(res.rules);
      } else if (tab === 'carts') {
        const res = await apiRequest<{ carts: typeof carts }>('/api/email-admin.php?action=abandoned_carts', { auth: true });
        setCarts(res.carts);
      } else if (tab === 'campaigns') {
        const [cRes, tRes] = await Promise.all([
          apiRequest<{ campaigns: typeof campaigns; eligible_opted_in_count: number }>('/api/email-admin.php?action=campaigns', { auth: true }),
          apiRequest<{ templates: EmailTemplateItem[] }>('/api/email-admin.php?action=templates', { auth: true }),
        ]);
        setCampaigns(cRes.campaigns);
        setEligibleCount(cRes.eligible_opted_in_count);
        setTemplates(tRes.templates);
      } else if (tab === 'subscribers') {
        const res = await apiRequest<{ preferences: typeof prefs; suppressions: typeof suppressions }>('/api/email-admin.php?action=subscribers', { auth: true });
        setPrefs(res.preferences);
        setSuppressions(res.suppressions);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load email automation data');
    }
  }, [tab, overview, queuePage, queueStatus, queueSearch]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (tab !== 'overview' && tab !== 'compose') {
      void loadTabData();
    }
  }, [tab, loadTabData]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="adm2-panel" style={{ padding: '12px 16px' }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {([
              ['overview', 'Overview'],
              ['queue', 'Queue & Logs'],
              ['templates', 'Templates'],
              ['rules', 'Automation Rules'],
              ['carts', 'Abandoned Carts'],
              ['campaigns', 'Campaigns'],
              ['subscribers', 'Subscribers'],
              ['compose', 'Direct SMTP'],
            ] as [SubTab, string][]).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={`adm2-btn adm2-btn-sm ${tab === id ? 'adm2-btn-primary' : ''}`}
                onClick={() => setTab(id)}
              >
                {label}
              </button>
            ))}
          </div>
          <button type="button" className="adm2-btn adm2-btn-sm" onClick={() => { onReloadLogs(); void loadOverview(); void loadTabData(); }}>
            <RefreshCw size={13} /> Refresh
          </button>
        </div>
      </div>

      {error && <div className="adm2-banner adm2-banner-error">{error}</div>}

      {overview && !overview.tables_ready && (
        <div className="adm2-banner adm2-banner-warn">
          <ShieldAlert size={16} />
          <span>
            Phase 2 email automation tables are not yet migrated in MySQL. Import{' '}
            <code>project-audit/phase-2-email-automation-migration.sql</code> to enable queue, rules, templates, and campaigns.
          </span>
        </div>
      )}

      {tab === 'overview' && overview && (
        <>
          <div className="adm2-kpi-grid">
            <div className="adm2-kpi-card">
              <div className="adm2-kpi-label">SMTP Sent (Total / Today)</div>
              <div className="adm2-kpi-value">{overview.metrics.sent_total} / {overview.metrics.sent_today}</div>
              <div className="adm2-kpi-sub">{overview.metrics.failed_logs} failed log(s)</div>
            </div>
            <div className="adm2-kpi-card">
              <div className="adm2-kpi-label">Email Queue</div>
              <div className="adm2-kpi-value">{overview.metrics.queue.pending || 0} pending</div>
              <div className="adm2-kpi-sub">
                {overview.metrics.queue.sent || 0} sent · {overview.metrics.queue.suppressed || 0} suppressed · {overview.metrics.queue.failed || 0} failed
              </div>
            </div>
            <div className="adm2-kpi-card">
              <div className="adm2-kpi-label">Active Rules & Consent</div>
              <div className="adm2-kpi-value">{overview.metrics.active_rules} rules</div>
              <div className="adm2-kpi-sub">
                {overview.metrics.opted_in_subscribers} opted-in · {overview.metrics.suppressed_emails} suppressed
              </div>
            </div>
            <div className="adm2-kpi-card">
              <div className="adm2-kpi-label">Transport & Cron</div>
              <div className="adm2-kpi-value">Port {overview.smtp_status.port}</div>
              <div className="adm2-kpi-sub">
                SMTP: {overview.smtp_status.host_configured && overview.smtp_status.user_configured ? 'Configured' : 'Missing'} · Cron Secret: {overview.smtp_status.cron_secret_configured ? 'Set' : 'CLI Only'}
              </div>
            </div>
          </div>

          {overview.senders && (
            <div className="adm2-panel">
              <div className="adm2-panel-head">
                <div>
                  <h3 className="adm2-panel-title">Senders</h3>
                  <p className="adm2-panel-sub">When one is full or refuses an email, the next one takes over</p>
                </div>
                <input className="adm2-input" type="email" aria-label="Email address for a test" placeholder="Your email, for a test" value={senderTestTo} onChange={(e) => setSenderTestTo(e.target.value)} />
              </div>
              <div className="adm2-table-wrap">
                <table className="adm2-table">
                  <thead>
                    <tr>
                      <th>Sender</th>
                      <th>Goes first for</th>
                      <th>Left in 24 hours</th>
                      <th>Status</th>
                      <th>Last error</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {overview.senders.map((s) => (
                      <tr key={s.name}>
                        <td><strong style={{ textTransform: 'capitalize' }}>{s.name}</strong>{s.from && <div style={{ fontSize: 11, color: '#64748b' }}>{s.from}</div>}</td>
                        <td>{s.job}</td>
                        <td>{s.ready ? `${s.left} of ${s.limit}` : '–'}</td>
                        <td>{!s.ready ? 'Not set up' : s.left === 0 ? 'Full' : s.resting ? 'Resting after an error' : 'Ready'}</td>
                        <td style={{ maxWidth: 360, overflowWrap: 'anywhere' }}>{s.last_error ? <>{s.last_error}<div style={{ fontSize: 11, color: '#64748b' }}>{formatTs(s.last_error_at ?? 0)}</div></> : '–'}</td>
                        <td>
                          <button type="button" className="adm2-btn adm2-btn-sm" disabled={!s.ready || !senderTestTo.trim() || testingSender !== ''} onClick={() => void testSender(s.name)}>
                            {testingSender === s.name ? 'Sending…' : 'Send a test'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="adm2-panel">
            <div className="adm2-panel-head">
              <div>
                <h3 className="adm2-panel-title">Recent emails</h3>
                <p className="adm2-panel-sub">One line for each email. A failed email is tried again a few times</p>
              </div>
            </div>
            {emailLogs.length === 0 ? (
              <div style={{ fontSize: 13, color: '#64748b' }}>No SMTP logs recorded yet.</div>
            ) : (
              <div className="adm2-table-wrap">
                <table className="adm2-table">
                  <thead>
                    <tr>
                      <th>Recipient</th>
                      <th>Subject</th>
                      <th>Type</th>
                      <th>Sender</th>
                      <th>Status</th>
                      <th>Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {groupTries(emailLogs).map(({ last: l, tries }) => (
                      <tr key={l.id}>
                        <td>{l.recipient_email}</td>
                        <td>{l.subject}</td>
                        <td>{l.template_type}</td>
                        <td style={{ textTransform: 'capitalize' }}>{l.sender || '–'}</td>
                        <td>
                          <StatusBadge status={l.status} />{tries > 1 && ` after ${tries} tries`}
                          {l.error_message && <div style={{ fontSize: 11, color: '#dc2626', maxWidth: 360, overflowWrap: 'anywhere' }}>{l.error_message}</div>}
                        </td>
                        <td>{formatTs(l.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {tab === 'queue' && (
        <div className="adm2-panel">
          <div className="adm2-panel-head">
            <h3 className="adm2-panel-title">Email Queue</h3>
          </div>
          <div className="adm2-toolbar">
            <input className="adm2-input" placeholder="Search recipient, template, event…" value={queueSearch} onChange={(e) => { setQueuePage(1); setQueueSearch(e.target.value); }} />
            <select className="adm2-select" value={queueStatus} onChange={(e) => { setQueuePage(1); setQueueStatus(e.target.value); }}>
              <option value="all">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="processing">Processing</option>
              <option value="sent">Sent</option>
              <option value="failed">Failed</option>
              <option value="suppressed">Suppressed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
          {queue.length === 0 ? (
            <div style={{ fontSize: 13, color: '#64748b' }}>No queue jobs match filters.</div>
          ) : (
            <div className="adm2-table-wrap">
              <table className="adm2-table">
                <thead>
                  <tr>
                    <th>Recipient</th>
                    <th>Event / Template</th>
                    <th>Category</th>
                    <th>Status / Attempts</th>
                    <th>Scheduled</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {queue.map((q) => (
                    <tr key={q.id}>
                      <td>{q.recipient_email}</td>
                      <td><strong>{q.event_name}</strong><div className="adm2-mono" style={{ fontSize: 11, color: '#64748b' }}>{q.template_key}</div></td>
                      <td><StatusBadge status={q.category} /></td>
                      <td>
                        <StatusBadge status={q.status} /> ({q.attempts}/{q.max_attempts})
                        {q.last_error && <div style={{ fontSize: 11, color: '#dc2626' }}>{q.last_error}</div>}
                      </td>
                      <td>{formatTs(q.scheduled_at)}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          {(q.status === 'failed' || q.status === 'cancelled') && (
                            <button
                              type="button"
                              className="adm2-btn adm2-btn-sm"
                              onClick={async () => {
                                try {
                                  await apiRequest('/api/email-admin.php?action=retry_queue_job', { method: 'POST', body: { id: q.id }, auth: true });
                                  onToast('Queued job for retry');
                                  void loadTabData();
                                } catch (e) {
                                  setError(e instanceof Error ? e.message : 'Retry failed');
                                }
                              }}
                            >
                              Retry
                            </button>
                          )}
                          {q.status === 'pending' && (
                            <button
                              type="button"
                              className="adm2-btn adm2-btn-sm adm2-btn-danger"
                              onClick={async () => {
                                try {
                                  await apiRequest('/api/email-admin.php?action=cancel_queue_job', { method: 'POST', body: { id: q.id }, auth: true });
                                  onToast('Cancelled queued job');
                                  void loadTabData();
                                } catch (e) {
                                  setError(e instanceof Error ? e.message : 'Cancel failed');
                                }
                              }}
                            >
                              Cancel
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
          <PaginationBar pagination={queuePagination} onPageChange={setQueuePage} />
        </div>
      )}

      {tab === 'templates' && (
        <div className="adm2-panel">
          <div className="adm2-panel-head">
            <div>
              <h3 className="adm2-panel-title">Email Templates</h3>
              <p className="adm2-panel-sub">Safe variable substitution (`{'{{customer_name}}'}`), live preview, and explicit-recipient test send</p>
            </div>
            <button
              type="button"
              className="adm2-btn adm2-btn-primary adm2-btn-sm"
              onClick={() =>
                setEditingTpl({
                  template_key: '',
                  name: '',
                  category: 'marketing',
                  subject: '',
                  html_body: '<p>Hi {{customer_name}},</p>',
                  text_body: 'Hi {{customer_name}},',
                  is_active: true,
                  version: 1,
                  updated_at: Math.floor(Date.now() / 1000),
                })
              }
            >
              <Plus size={14} /> New Template
            </button>
          </div>
          <div className="adm2-table-wrap">
            <table className="adm2-table">
              <thead>
                <tr>
                  <th>Template</th>
                  <th>Category</th>
                  <th>Subject</th>
                  <th>Version</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {templates.map((t) => (
                  <tr key={t.template_key}>
                    <td><strong>{t.name}</strong><div className="adm2-mono" style={{ fontSize: 11, color: '#64748b' }}>{t.template_key}</div></td>
                    <td><StatusBadge status={t.category} /></td>
                    <td>{t.subject}</td>
                    <td>v{t.version}</td>
                    <td><StatusBadge status={t.is_active ? 'active' : 'inactive'} /></td>
                    <td>
                      <button type="button" className="adm2-btn adm2-btn-sm" onClick={() => setEditingTpl(t)}>
                        Edit / Preview
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'rules' && (
        <div className="adm2-panel">
          <div className="adm2-panel-head">
            <h3 className="adm2-panel-title">Automation Rules</h3>
          </div>
          <div className="adm2-table-wrap">
            <table className="adm2-table">
              <thead>
                <tr>
                  <th>Rule</th>
                  <th>Trigger Event</th>
                  <th>Template</th>
                  <th>Delay</th>
                  <th>Sent / Failed</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rules.map((r) => (
                  <tr key={r.id}>
                    <td><strong>{r.name}</strong></td>
                    <td className="adm2-mono">{r.event_name}</td>
                    <td className="adm2-mono">{r.template_key}</td>
                    <td>{r.delay_seconds === 0 ? 'Immediate' : `${Math.round(r.delay_seconds / 60)} min`}</td>
                    <td>{r.sent_count} / {r.failed_count}</td>
                    <td>{r.stopped ? 'Off. Razorpay sends this' : <StatusBadge status={r.is_active ? 'active' : 'inactive'} />}</td>
                    <td>
                      <button
                        type="button"
                        className="adm2-btn adm2-btn-sm"
                        disabled={r.stopped}
                        onClick={async () => {
                          await apiRequest('/api/email-admin.php?action=save_rule', {
                            method: 'POST',
                            body: { id: r.id, is_active: !r.is_active, delay_seconds: r.delay_seconds, max_attempts: r.max_attempts },
                            auth: true,
                          });
                          onToast(`Rule ${r.name} ${r.is_active ? 'disabled' : 'enabled'}`);
                          void loadTabData();
                        }}
                      >
                        {r.is_active ? 'Disable' : 'Enable'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'carts' && (
        <div className="adm2-panel">
          <div className="adm2-panel-head">
            <div>
              <h3 className="adm2-panel-title">Abandoned Checkouts</h3>
              <p className="adm2-panel-sub">Authenticated `created` orders; reminders auto-cancel upon conversion and require marketing consent</p>
            </div>
          </div>
          {carts.length === 0 ? (
            <div style={{ fontSize: 13, color: '#64748b' }}>No open abandoned checkout orders.</div>
          ) : (
            <div className="adm2-table-wrap">
              <table className="adm2-table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Customer</th>
                    <th>Item</th>
                    <th>Amount</th>
                    <th>Reminder</th>
                    <th>Created</th>
                  </tr>
                </thead>
                <tbody>
                  {carts.map((c) => (
                    <tr key={c.order_id}>
                      <td className="adm2-mono">{c.order_id}</td>
                      <td>{c.user_email}</td>
                      <td>{c.template_slug || c.plan}</td>
                      <td>{formatInr(c.amount_inr)}</td>
                      <td>{c.reminder_status ? <StatusBadge status={c.reminder_status} /> : 'None'}</td>
                      <td>{formatTs(c.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'campaigns' && (
        <div className="adm2-grid-2">
          <div className="adm2-panel">
            <div className="adm2-panel-head">
              <div>
                <h3 className="adm2-panel-title">Launch Marketing Campaign</h3>
                <p className="adm2-panel-sub">Eligible opted-in audience: <strong>{eligibleCount}</strong> customer(s)</p>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="adm2-field">
                <label>Campaign Name</label>
                <input className="adm2-input" value={campName} onChange={(e) => setCampName(e.target.value)} placeholder="Valentine Special" />
              </div>
              <div className="adm2-field">
                <label>Subject</label>
                <input className="adm2-input" value={campSubject} onChange={(e) => setCampSubject(e.target.value)} placeholder="New keepsake templates on SmoochPage" />
              </div>
              <div className="adm2-field">
                <label>Template</label>
                <select className="adm2-select" value={campTplKey} onChange={(e) => setCampTplKey(e.target.value)}>
                  {templates.map((t) => (
                    <option key={t.template_key} value={t.template_key}>{t.name} ({t.category})</option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                className="adm2-btn adm2-btn-primary"
                disabled={!campName.trim() || !campSubject.trim() || eligibleCount === 0}
                onClick={() => setConfirmCampaignOpen(true)}
              >
                <Play size={14} /> Queue Campaign ({eligibleCount} opted-in)
              </button>
            </div>
          </div>

          <div className="adm2-panel">
            <div className="adm2-panel-head">
              <h3 className="adm2-panel-title">Campaign History</h3>
            </div>
            {campaigns.length === 0 ? (
              <div style={{ fontSize: 13, color: '#64748b' }}>No campaigns launched yet.</div>
            ) : (
              <div className="adm2-table-wrap">
                <table className="adm2-table">
                  <thead>
                    <tr>
                      <th>Campaign</th>
                      <th>Targeted / Sent</th>
                      <th>Status</th>
                      <th>Created</th>
                    </tr>
                  </thead>
                  <tbody>
                    {campaigns.map((c) => (
                      <tr key={c.id}>
                        <td><strong>{c.name}</strong><div style={{ fontSize: 11, color: '#64748b' }}>{c.subject}</div></td>
                        <td>{c.total_targeted} / {c.sent_count}</td>
                        <td><StatusBadge status={c.status} /></td>
                        <td>{formatTs(c.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'subscribers' && (
        <div className="adm2-grid-2">
          <div className="adm2-panel">
            <div className="adm2-panel-head">
              <h3 className="adm2-panel-title">Marketing Preferences</h3>
            </div>
            <div className="adm2-table-wrap">
              <table className="adm2-table">
                <thead>
                  <tr>
                    <th>Email</th>
                    <th>Consent</th>
                    <th>Source</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {prefs.map((p) => (
                    <tr key={p.user_id}>
                      <td>{p.email}</td>
                      <td><StatusBadge status={p.marketing_enabled ? 'active' : 'inactive'} /></td>
                      <td>{p.consent_source}</td>
                      <td>
                        <button
                          type="button"
                          className="adm2-btn adm2-btn-sm"
                          onClick={async () => {
                            await apiRequest('/api/email-admin.php?action=update_subscriber_consent', {
                              method: 'POST',
                              body: { user_id: p.user_id, email: p.email, marketing_enabled: !p.marketing_enabled },
                              auth: true,
                            });
                            onToast('Updated marketing preference');
                            void loadTabData();
                          }}
                        >
                          {p.marketing_enabled ? 'Unsubscribe' : 'Opt In'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="adm2-panel">
            <div className="adm2-panel-head">
              <h3 className="adm2-panel-title">Suppression List</h3>
            </div>
            {suppressions.length === 0 ? (
              <div style={{ fontSize: 13, color: '#64748b' }}>No suppressed addresses.</div>
            ) : (
              <div className="adm2-table-wrap">
                <table className="adm2-table">
                  <thead>
                    <tr>
                      <th>Email</th>
                      <th>Scope</th>
                      <th>Reason</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {suppressions.map((s) => (
                      <tr key={s.email}>
                        <td>{s.email}</td>
                        <td><StatusBadge status={s.scope} /></td>
                        <td>{s.reason}</td>
                        <td>{formatTs(s.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'compose' && (
        <div className="adm2-panel" style={{ maxWidth: 620 }}>
          <div className="adm2-panel-head">
            <div>
              <h3 className="adm2-panel-title">Direct Transactional SMTP Email</h3>
              <p className="adm2-panel-sub">Dispatched via PHPMailer with audit logging</p>
            </div>
            <Mail size={18} color="#64748b" />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="adm2-field">
              <label>Recipient Email</label>
              <input className="adm2-input" type="email" value={manualTo} onChange={(e) => setManualTo(e.target.value)} />
            </div>
            <div className="adm2-field">
              <label>Subject</label>
              <input className="adm2-input" value={manualSubject} onChange={(e) => setManualSubject(e.target.value)} />
            </div>
            <div className="adm2-field">
              <label>Message</label>
              <textarea className="adm2-textarea" rows={5} value={manualBody} onChange={(e) => setManualBody(e.target.value)} />
            </div>
            <button
              type="button"
              className="adm2-btn adm2-btn-primary"
              disabled={sendingManual || !manualTo.trim() || !manualSubject.trim() || !manualBody.trim()}
              onClick={async () => {
                setSendingManual(true);
                try {
                  await onSendManualEmail({ to: manualTo.trim(), subject: manualSubject.trim(), message: manualBody.trim() });
                  setManualTo('');
                  setManualSubject('');
                  setManualBody('');
                } finally {
                  setSendingManual(false);
                }
              }}
            >
              <Send size={14} /> {sendingManual ? 'Sending…' : 'Send Email'}
            </button>
          </div>
        </div>
      )}

      {editingTpl && (
        <div className="adm2-backdrop adm2-backdrop-center" role="dialog" aria-modal="true" onClick={() => setEditingTpl(null)}>
          <div className="adm2-modal" style={{ maxWidth: 640 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>
                {editingTpl.template_key ? `Edit Email Template: ${editingTpl.template_key}` : 'New Email Template'}
              </h3>
              <button type="button" className="adm2-btn adm2-btn-sm" onClick={() => setEditingTpl(null)}><X size={15} /></button>
            </div>
            <div className="adm2-form-grid">
              <div className="adm2-field">
                <label>Template Key</label>
                <input
                  className="adm2-input adm2-mono"
                  value={editingTpl.template_key}
                  placeholder="promo_valentine"
                  onChange={(e) => setEditingTpl({ ...editingTpl, template_key: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '') })}
                />
              </div>
              <div className="adm2-field">
                <label>Display Name</label>
                <input
                  className="adm2-input"
                  value={editingTpl.name}
                  placeholder="Valentine Promo"
                  onChange={(e) => setEditingTpl({ ...editingTpl, name: e.target.value })}
                />
              </div>
              <div className="adm2-field">
                <label>Category</label>
                <select
                  className="adm2-select"
                  value={editingTpl.category}
                  onChange={(e) => setEditingTpl({ ...editingTpl, category: e.target.value as 'transactional' | 'marketing' })}
                >
                  <option value="transactional">Transactional</option>
                  <option value="marketing">Marketing</option>
                </select>
              </div>
              <div className="adm2-field" style={{ display: 'flex', alignItems: 'flex-end' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, margin: 0 }}>
                  <input type="checkbox" checked={editingTpl.is_active} onChange={(e) => setEditingTpl({ ...editingTpl, is_active: e.target.checked })} />
                  Active Template
                </label>
              </div>
            </div>
            <div className="adm2-field">
              <label>Subject</label>
              <input className="adm2-input" value={editingTpl.subject} onChange={(e) => setEditingTpl({ ...editingTpl, subject: e.target.value })} />
            </div>
            <div className="adm2-field">
              <label>HTML Body</label>
              <textarea className="adm2-textarea adm2-mono" rows={5} value={editingTpl.html_body} onChange={(e) => setEditingTpl({ ...editingTpl, html_body: e.target.value })} />
            </div>
            <div className="adm2-field">
              <label>Plain-Text Fallback</label>
              <textarea className="adm2-textarea" rows={2} value={editingTpl.text_body} onChange={(e) => setEditingTpl({ ...editingTpl, text_body: e.target.value })} />
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', borderTop: '1px solid #f1f5f9', paddingTop: 10 }}>
              <input className="adm2-input" style={{ maxWidth: 220 }} placeholder="test@example.com" value={testEmailTo} onChange={(e) => setTestEmailTo(e.target.value)} />
              <button
                type="button"
                className="adm2-btn adm2-btn-sm"
                disabled={!testEmailTo.trim() || !editingTpl.template_key}
                onClick={async () => {
                  try {
                    await apiRequest('/api/email-admin.php?action=send_test_template', {
                      method: 'POST',
                      body: { to: testEmailTo.trim(), template_key: editingTpl.template_key },
                      auth: true,
                    });
                    onToast(`Test email sent to ${testEmailTo.trim()}`);
                  } catch (e) {
                    setError(e instanceof Error ? e.message : 'Test send failed');
                  }
                }}
              >
                <Send size={13} /> Send Test
              </button>
              <button
                type="button"
                className="adm2-btn adm2-btn-sm"
                onClick={async () => {
                  try {
                    const prev = await apiRequest<{ subject: string; html: string }>('/api/email-admin.php?action=preview_template', {
                      method: 'POST',
                      body: editingTpl,
                      auth: true,
                    });
                    setPreviewHtml(prev);
                  } catch (e) {
                    setError(e instanceof Error ? e.message : 'Preview failed');
                  }
                }}
              >
                <Eye size={13} /> Preview
              </button>
              <button
                type="button"
                className="adm2-btn adm2-btn-primary adm2-btn-sm"
                disabled={!editingTpl.template_key || !editingTpl.name.trim() || !editingTpl.subject.trim()}
                onClick={async () => {
                  try {
                    await apiRequest('/api/email-admin.php?action=save_template', { method: 'POST', body: editingTpl, auth: true });
                    setEditingTpl(null);
                    onToast('Saved email template');
                    void loadTabData();
                  } catch (e) {
                    setError(e instanceof Error ? e.message : 'Save failed');
                  }
                }}
              >
                Save Template
              </button>
            </div>
          </div>
        </div>
      )}

      {previewHtml && (
        <div className="adm2-backdrop adm2-backdrop-center" role="dialog" aria-modal="true" onClick={() => setPreviewHtml(null)}>
          <div className="adm2-modal" style={{ maxWidth: 640 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>Preview: {previewHtml.subject}</h3>
              <button type="button" className="adm2-btn adm2-btn-sm" onClick={() => setPreviewHtml(null)}><X size={15} /></button>
            </div>
            <iframe
              title="Email Template Preview"
              sandbox=""
              srcDoc={previewHtml.html}
              style={{ width: '100%', height: 380, border: '1px solid #e2e8f0', borderRadius: 10 }}
            />
          </div>
        </div>
      )}

      {confirmCampaignOpen && (
        <div className="adm2-backdrop adm2-backdrop-center" role="dialog" aria-modal="true">
          <div className="adm2-modal" style={{ maxWidth: 420 }}>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Confirm Marketing Campaign</h3>
            <p style={{ margin: 0, fontSize: 13, color: '#475569' }}>
              Queue <strong>{campName}</strong> for <strong>{eligibleCount}</strong> opted-in subscriber(s)? Suppressed/unsubscribed accounts will be skipped.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="adm2-btn" onClick={() => setConfirmCampaignOpen(false)}>Cancel</button>
              <button
                type="button"
                className="adm2-btn adm2-btn-primary"
                onClick={async () => {
                  const res = await apiRequest<{ queued: number }>('/api/email-admin.php?action=launch_campaign', {
                    method: 'POST',
                    body: { name: campName, subject: campSubject, template_key: campTplKey, confirm_launch: true },
                    auth: true,
                  });
                  setConfirmCampaignOpen(false);
                  setCampName('');
                  setCampSubject('');
                  onToast(`Campaign queued for ${res.queued} subscriber(s)`);
                  void loadTabData();
                }}
              >
                Confirm & Queue
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
