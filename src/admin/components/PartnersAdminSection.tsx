import React, { useCallback, useEffect, useState } from 'react';
import { Check, Download, Plus, RefreshCw, ShieldAlert } from 'lucide-react';
import { apiRequest, getFreshIdToken } from '../../lib/api';

type SubTab = 'partners' | 'orders' | 'queue' | 'payouts' | 'policy';

interface OverviewData {
  tracking_enabled: boolean;
  payouts_config_enabled: boolean;
  policy: {
    policy_version: number;
    commission_bps: number;
    attribution_window_seconds: number;
    hold_days: number;
    payout_interval_days: number;
    payout_anchor_ist: string;
    min_payout_paise: number;
    payouts_enabled: boolean;
  };
  policy_summary?: string;
  next_payout?: {
    timestamp: number;
    date: string;
    label_ist: string;
    timezone: string;
    interval_days: number;
    anchor_ist: string;
    overdue: boolean;
  };
  counts: {
    partners: number;
    active_partners: number;
    campaigns: number;
    open_ops: number;
    open_batches: number;
    missing_fees: number;
    unsettled_orders?: number;
  };
  expense: {
    commission_expense_paise: number;
    commission_pending_paise: number;
    commission_paid_paise: number;
    missing_fee_count: number;
  };
}

interface PartnerRow {
  id: string;
  user_id: string | null;
  invite_email: string;
  invite_sent_at?: number | null;
  invite_accepted_at?: number | null;
  instagram_handle: string;
  display_name: string;
  slug: string;
  bio_url: string;
  status: string;
  commission_bps: number;
  commission_percent: number;
  payout_method: string;
  payout_label_masked: string;
  default_destination: string;
  version: number;
  campaigns_count: number;
  unpaid_paise: number;
  available_paise: number;
  paid_paise: number;
}

interface AttributedOrderRow {
  order_source: 'template' | 'bouquet';
  order_id: string;
  partner_slug: string;
  instagram_handle: string;
  campaign_name: string | null;
  product_slug: string | null;
  is_test_order: number;
  is_eligible: number;
  ineligible_reason: string | null;
  gross_order_paise: number;
  captured_paise: number;
  refunded_paise: number;
  gateway_fee_paise: number | null;
  gateway_tax_paise: number | null;
  fee_status: string;
  settlement_status?: string;
  settlement_id?: string | null;
  settled_at?: number | null;
  batch_block_reason?: string | null;
  order_status: string;
  dispute_status: string;
  recognized_commission_paise: number;
  estimated_commission_paise: number | null;
  payment_id: string | null;
  paid_at: number | null;
}

interface OpsItem {
  id: string;
  queue_type: string;
  order_source: string | null;
  order_id: string | null;
  payment_id: string | null;
  summary: string;
  status: string;
  created_at: number;
}

interface PayoutBatch {
  id: string;
  batch_key: string;
  period_start: number;
  period_end: number;
  status: 'prepared' | 'approved' | 'paid' | 'cancelled' | 'failed';
  is_test_batch: number;
  total_paise: number;
  partners_count: number;
  entries_count: number;
  payout_reference: string | null;
  failure_reason: string | null;
  items: {
    id: string;
    display_name: string;
    instagram_handle: string;
    gross_earnings_paise: number;
    adjustments_paise: number;
    net_payout_paise: number;
    payout_method_masked: string;
    status: string;
  }[];
}

function fmtInr(paise: number): string {
  const neg = paise < 0;
  return `${neg ? '−' : ''}₹${(Math.abs(paise) / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export const PartnersAdminSection: React.FC = () => {
  const [subTab, setSubTab] = useState<SubTab>('partners');
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [partners, setPartners] = useState<PartnerRow[]>([]);
  const [orders, setOrders] = useState<AttributedOrderRow[]>([]);
  const [opsItems, setOpsItems] = useState<OpsItem[]>([]);
  const [batches, setBatches] = useState<PayoutBatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // Create partner form
  const [handle, setHandle] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [slug, setSlug] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [payoutMethod, setPayoutMethod] = useState<'upi' | 'bank_transfer' | 'unspecified'>('upi');
  const [payoutDetail, setPayoutDetail] = useState('');

  // Fee reconciliation modal state
  const [feeTarget, setFeeTarget] = useState<AttributedOrderRow | null>(null);
  const [feePaiseInput, setFeePaiseInput] = useState('');
  const [taxPaiseInput, setTaxPaiseInput] = useState('');
  const [feeSettlementInput, setFeeSettlementInput] = useState('');
  const [feeReasonInput, setFeeReasonInput] = useState('');

  // Policy form
  const [polBps, setPolBps] = useState('3000');
  const [polHoldDays, setPolHoldDays] = useState('0');
  const [polIntervalDays, setPolIntervalDays] = useState('2');
  const [polAnchorIst, setPolAnchorIst] = useState('2026-12-22 09:00:00');
  const [polMinPaise, setPolMinPaise] = useState('0');
  const [polEnabled, setPolEnabled] = useState(false);
  const [polReason, setPolReason] = useState('');

  // Settlement confirmation form
  const [setlTarget, setSetlTarget] = useState<AttributedOrderRow | null>(null);
  const [setlIdInput, setSetlIdInput] = useState('');
  const [setlUtrInput, setSetlUtrInput] = useState('');
  const [setlAtInput, setSetlAtInput] = useState('');
  const [setlFeeInput, setSetlFeeInput] = useState('');
  const [setlTaxInput, setSetlTaxInput] = useState('');
  const [setlReasonInput, setSetlReasonInput] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setErr(null);
    try {
      const [ov, pt, od, oq, pb] = await Promise.all([
        apiRequest<OverviewData & { ok: boolean }>('/api/referral-admin.php?action=overview'),
        apiRequest<{ ok: boolean; partners: PartnerRow[] }>('/api/referral-admin.php?action=partners'),
        apiRequest<{ ok: boolean; orders: AttributedOrderRow[] }>('/api/referral-admin.php?action=orders'),
        apiRequest<{ ok: boolean; items: OpsItem[] }>('/api/referral-admin.php?action=ops_queue&status=open'),
        apiRequest<{ ok: boolean; batches: PayoutBatch[] }>('/api/referral-admin.php?action=payout_batches'),
      ]);
      setOverview(ov);
      setPartners(pt.partners || []);
      setOrders(od.orders || []);
      setOpsItems(oq.items || []);
      setBatches(pb.batches || []);
      setPolBps(String(ov.policy.commission_bps));
      setPolHoldDays(String(ov.policy.hold_days));
      setPolIntervalDays(String(ov.policy.payout_interval_days ?? 2));
      setPolAnchorIst(String(ov.policy.payout_anchor_ist ?? '2026-12-22 09:00:00'));
      setPolMinPaise(String(ov.policy.min_payout_paise));
      setPolEnabled(ov.policy.payouts_enabled);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not load Instagram Partners data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleCreatePartner = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    try {
      const res = await apiRequest<{ ok: boolean; partner: { invite_url?: string }; invite_email?: { ok: boolean; error?: string } | null }>(
        '/api/referral-admin.php?action=create_partner',
        {
          method: 'POST',
          body: {
            instagram_handle: handle,
            display_name: displayName,
            slug: slug.trim() || undefined,
            invite_email: inviteEmail.trim(),
            payout_method: payoutMethod,
            payout_detail: payoutDetail.trim(),
          },
        }
      );
      setHandle('');
      setDisplayName('');
      setSlug('');
      setInviteEmail('');
      setPayoutDetail('');
      if (res.invite_email) {
        setMsg(
          res.invite_email.ok
            ? 'Invitation email sent (pending partner acceptance).'
            : `Partner created (pending acceptance), but email failed: ${res.invite_email.error || 'SMTP error'}. You can copy/resend the invite.`
        );
      } else {
        setMsg('Partner created and bio link reserved.');
      }
      await loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to create partner.');
    }
  };

  const handleResendInvite = async (p: PartnerRow) => {
    setMsg(null);
    setErr(null);
    try {
      const res = await apiRequest<{ ok: boolean; invite_email?: { ok: boolean; error?: string }; invite_url?: string }>(
        '/api/referral-admin.php?action=resend_invite',
        { method: 'POST', body: { id: p.id } }
      );
      setMsg(
        res.invite_email?.ok
          ? `Invitation email resent to ${p.invite_email}.`
          : `Could not send email (${res.invite_email?.error || 'SMTP error'}).`
      );
      await loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to resend invitation.');
    }
  };

  const handleTogglePartnerStatus = async (p: PartnerRow, status: 'active' | 'paused' | 'suspended') => {
    const reason = window.prompt(`Reason for changing @${p.instagram_handle} to ${status}:`, `Admin set status to ${status}`);
    if (!reason || reason.trim().length < 3) return;
    setMsg(null);
    setErr(null);
    try {
      await apiRequest('/api/referral-admin.php?action=update_partner', {
        method: 'POST',
        body: { id: p.id, status, reason: reason.trim() },
      });
      setMsg(`Updated @${p.instagram_handle} to ${status}.`);
      await loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to update partner.');
    }
  };

  const handleReconcileFee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feeTarget) return;
    setMsg(null);
    setErr(null);
    try {
      await apiRequest('/api/referral-admin.php?action=reconcile_fee', {
        method: 'POST',
        body: {
          order_source: feeTarget.order_source,
          order_id: feeTarget.order_id,
          gateway_fee_paise: Number(feePaiseInput),
          gateway_tax_paise: taxPaiseInput.trim() === '' ? null : Number(taxPaiseInput),
          settlement_id: feeSettlementInput.trim() || null,
          reason: feeReasonInput.trim(),
        },
      });
      setFeeTarget(null);
      setFeePaiseInput('');
      setTaxPaiseInput('');
      setFeeSettlementInput('');
      setFeeReasonInput('');
      setMsg('Actual Razorpay fee reconciled and commission ledger updated.');
      await loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Fee reconciliation failed.');
    }
  };

  const handlePrepareBatch = async (isTest: boolean) => {
    setMsg(null);
    setErr(null);
    const nowSec = Math.floor(Date.now() / 1000);
    try {
      await apiRequest('/api/referral-admin.php?action=prepare_payout_batch', {
        method: 'POST',
        body: {
          is_test_batch: isTest,
          period_start: nowSec - 30 * 86400,
          period_end: nowSec,
          min_payout_paise: isTest ? 0 : undefined,
        },
      });
      setMsg(isTest ? 'Test payout batch prepared.' : 'Live payout batch prepared.');
      await loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not prepare batch.');
    }
  };

  const handleBatchTransition = async (batchId: string, transition: 'approve' | 'mark_paid' | 'cancel' | 'fail' | 'retry') => {
    setMsg(null);
    setErr(null);
    const body: Record<string, string> = { id: batchId, transition };
    if (transition === 'mark_paid') {
      const ref = window.prompt('Enter real-world payout reference (UTR / UPI ref):');
      if (!ref || ref.trim().length < 4) return;
      body.payout_reference = ref.trim();
    } else if (transition === 'cancel' || transition === 'fail') {
      const reason = window.prompt(`Reason to ${transition} batch:`);
      if (!reason || reason.trim().length < 3) return;
      body.reason = reason.trim();
    }
    try {
      await apiRequest('/api/referral-admin.php?action=payout_transition', { method: 'POST', body });
      setMsg(`Batch updated (${transition}).`);
      await loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Batch transition failed.');
    }
  };

  const handleExportBatch = async (batchId: string) => {
    const token = await getFreshIdToken(false);
    if (!token) return;
    const res = await fetch(`/api/referral-admin.php?action=export_payout_csv&id=${encodeURIComponent(batchId)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      setErr('Failed to export batch CSV.');
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `smoochpage-payout-${batchId}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleConfirmSettlement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!setlTarget) return;
    setMsg(null);
    setErr(null);
    try {
      await apiRequest('/api/referral-admin.php?action=confirm_settlement', {
        method: 'POST',
        body: {
          order_source: setlTarget.order_source,
          order_id: setlTarget.order_id,
          payment_id: setlTarget.payment_id || '',
          settlement_id: setlIdInput.trim(),
          settlement_utr: setlUtrInput.trim() || null,
          settled_at: setlAtInput.trim(),
          fee_paise: setlFeeInput.trim() === '' ? null : Number(setlFeeInput),
          tax_paise: setlTaxInput.trim() === '' ? null : Number(setlTaxInput),
          fee_includes_tax: true,
          reason: setlReasonInput.trim(),
        },
      });
      setSetlTarget(null);
      setSetlIdInput('');
      setSetlUtrInput('');
      setSetlAtInput('');
      setSetlFeeInput('');
      setSetlTaxInput('');
      setSetlReasonInput('');
      setMsg('Settlement confirmed. If actual fee is known, commission is now immediately available.');
      await loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Settlement confirmation failed.');
    }
  };

  const handleSyncRazorpayRecon = async () => {
    setMsg(null);
    setErr(null);
    try {
      const res = await apiRequest<{ ok: boolean; fetched: number; summary: { matched: number; unmatched: number; duplicates: number } }>(
        '/api/referral-admin.php?action=sync_razorpay_settlements',
        { method: 'POST', body: {} }
      );
      setMsg(`Razorpay Recon synced: ${res.fetched} fetched, ${res.summary.matched} matched, ${res.summary.unmatched} unmatched, ${res.summary.duplicates} duplicates.`);
      await loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Razorpay Settlement Recon sync failed.');
    }
  };

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    try {
      await apiRequest('/api/referral-admin.php?action=update_policy', {
        method: 'POST',
        body: {
          commission_bps: Number(polBps),
          hold_days: Number(polHoldDays),
          payout_interval_days: Number(polIntervalDays),
          payout_anchor_ist: polAnchorIst.trim(),
          min_payout_paise: Number(polMinPaise),
          payouts_enabled: polEnabled,
          reason: polReason.trim(),
        },
      });
      setPolReason('');
      setMsg('Policy updated (applies to future orders only; past earnings are immutable).');
      await loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not update policy.');
    }
  };

  const handleResolveOps = async (item: OpsItem, status: 'resolved' | 'dismissed') => {
    const note = window.prompt(`Resolution note for ${item.queue_type}:`, 'Reviewed by admin');
    if (!note || note.trim().length < 3) return;
    try {
      await apiRequest('/api/referral-admin.php?action=resolve_ops', {
        method: 'POST',
        body: { id: item.id, status, note: note.trim() },
      });
      await loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to resolve item.');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="adm2-card" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 18 }}>Instagram Partner Referrals</h2>
          <div style={{ fontSize: 12.5, color: 'var(--adm2-muted, #6B555D)', marginTop: 2 }}>
            Tracking flag: <strong>{overview?.tracking_enabled ? 'ON' : 'OFF (fail-closed)'}</strong> ·
            Real payouts config: <strong>{overview?.payouts_config_enabled ? 'ON' : 'OFF (safe)'}</strong> ·
            Next payout run: <strong>{overview?.next_payout?.label_ist ?? '—'}</strong> ·
            Commission expense shown separately from store revenue.
          </div>
        </div>
        <button type="button" className="adm2-btn adm2-btn-sm" onClick={() => void loadAll()} disabled={loading}>
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      {err && <div className="adm2-banner adm2-banner-warn" role="alert"><ShieldAlert size={15} /> {err}</div>}
      {msg && <div className="adm2-card" style={{ borderColor: '#A7F3D0', background: '#ECFDF5', color: '#065F46', fontSize: 13 }}><Check size={14} /> {msg}</div>}

      {overview && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 }}>
          <div className="adm2-card"><div style={{ fontSize: 11, color: '#6B555D' }}>Active Partners</div><div style={{ fontSize: 22, fontWeight: 700 }}>{overview.counts.active_partners}/{overview.counts.partners}</div></div>
          <div className="adm2-card"><div style={{ fontSize: 11, color: '#6B555D' }}>Commission Expense (Real)</div><div style={{ fontSize: 22, fontWeight: 700 }}>{fmtInr(overview.expense.commission_expense_paise)}</div></div>
          <div className="adm2-card"><div style={{ fontSize: 11, color: '#6B555D' }}>Unpaid / Pending</div><div style={{ fontSize: 22, fontWeight: 700 }}>{fmtInr(overview.expense.commission_pending_paise)}</div></div>
          <div className="adm2-card"><div style={{ fontSize: 11, color: '#6B555D' }}>Missing Fee Queue</div><div style={{ fontSize: 22, fontWeight: 700, color: overview.counts.missing_fees > 0 ? '#92400E' : undefined }}>{overview.counts.missing_fees}</div></div>
          <div className="adm2-card"><div style={{ fontSize: 11, color: '#6B555D' }}>Open Ops Alerts</div><div style={{ fontSize: 22, fontWeight: 700 }}>{overview.counts.open_ops}</div></div>
        </div>
      )}

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {([
          ['partners', 'Partners'],
          ['orders', 'Attributed Orders & Fees'],
          ['queue', `Ops Queue (${opsItems.length})`],
          ['payouts', `Payout Batches (${batches.length})`],
          ['policy', 'Policy'],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`adm2-btn adm2-btn-sm ${subTab === id ? 'adm2-btn-primary' : ''}`}
            onClick={() => setSubTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {subTab === 'partners' && (
        <div className="adm2-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <form onSubmit={(e) => void handleCreatePartner(e)} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 }}>
            <input className="adm2-input" placeholder="@instagram_handle" value={handle} onChange={(e) => setHandle(e.target.value)} required />
            <input className="adm2-input" placeholder="Display Name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} required />
            <input className="adm2-input" placeholder="Bio slug (optional)" value={slug} onChange={(e) => setSlug(e.target.value)} />
            <input className="adm2-input" type="email" placeholder="Verified Partner Email" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} />
            <select className="adm2-input" value={payoutMethod} onChange={(e) => setPayoutMethod(e.target.value as 'upi' | 'bank_transfer' | 'unspecified')}>
              <option value="upi">UPI</option>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="unspecified">Unspecified</option>
            </select>
            <input className="adm2-input" placeholder="UPI ID / Masked Bank ref" value={payoutDetail} onChange={(e) => setPayoutDetail(e.target.value)} />
            <button type="submit" className="adm2-btn adm2-btn-primary"><Plus size={14} /> Invite / Add Partner</button>
          </form>

          <div style={{ overflowX: 'auto' }}>
            <table className="adm2-table" style={{ width: '100%', fontSize: 12.5 }}>
              <thead>
                <tr>
                  <th>Partner</th>
                  <th>Bio Link</th>
                  <th>Status</th>
                  <th>Rate</th>
                  <th>Payout (Masked)</th>
                  <th>Available / Paid</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {partners.length === 0 && (
                  <tr><td colSpan={7} style={{ padding: 14, color: '#6B555D' }}>No Instagram partners added yet.</td></tr>
                )}
                {partners.map((p) => (
                  <tr key={p.id}>
                    <td><strong>{p.display_name}</strong><div style={{ fontSize: 11 }}>@{p.instagram_handle} · {p.invite_email || p.user_id || 'unlinked'}</div></td>
                    <td style={{ fontFamily: 'monospace', fontSize: 11.5 }}>{p.bio_url}</td>
                    <td>
                      {p.status === 'invited' ? (
                        <span style={{ color: '#92400E', fontWeight: 600 }}>
                          Invitation sent (not accepted yet)
                        </span>
                      ) : p.status === 'active' ? (
                        <span style={{ color: '#065F46', fontWeight: 600 }}>Accepted &amp; active (v{p.version})</span>
                      ) : (
                        <span>{p.status} (v{p.version})</span>
                      )}
                    </td>
                    <td>{p.commission_percent}%</td>
                    <td>{p.payout_label_masked || '—'}</td>
                    <td>{fmtInr(p.available_paise)} / {fmtInr(p.paid_paise)}</td>
                    <td style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {p.status === 'invited' ? (
                        <button type="button" className="adm2-btn adm2-btn-sm" onClick={() => void handleResendInvite(p)}>Resend Invite</button>
                      ) : p.status === 'active' ? (
                        <button type="button" className="adm2-btn adm2-btn-sm" onClick={() => void handleTogglePartnerStatus(p, 'paused')}>Pause</button>
                      ) : (
                        <button type="button" className="adm2-btn adm2-btn-sm" onClick={() => void handleTogglePartnerStatus(p, 'active')}>Activate</button>
                      )}
                      {p.status !== 'suspended' && (
                        <button type="button" className="adm2-btn adm2-btn-sm" onClick={() => void handleTogglePartnerStatus(p, 'suspended')}>Suspend</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'orders' && (
        <div className="adm2-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {feeTarget && (
            <form onSubmit={(e) => void handleReconcileFee(e)} style={{ background: '#FFF7F9', border: '1px solid #F3D5DF', padding: 12, borderRadius: 12, display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              <strong style={{ width: '100%', fontSize: 13 }}>Reconcile actual Razorpay fee for {feeTarget.order_source}:{feeTarget.order_id} (fee MUST include GST)</strong>
              <input className="adm2-input" style={{ width: 150 }} type="number" min={0} placeholder="Fee paise (e.g. 352)" value={feePaiseInput} onChange={(e) => setFeePaiseInput(e.target.value)} required />
              <input className="adm2-input" style={{ width: 150 }} type="number" min={0} placeholder="GST incl. paise (54)" value={taxPaiseInput} onChange={(e) => setTaxPaiseInput(e.target.value)} />
              <input className="adm2-input" style={{ width: 170 }} placeholder="Settlement ID" value={feeSettlementInput} onChange={(e) => setFeeSettlementInput(e.target.value)} />
              <input className="adm2-input" style={{ flex: 1, minWidth: 180 }} placeholder="Required audit reason" value={feeReasonInput} onChange={(e) => setFeeReasonInput(e.target.value)} required />
              <button type="submit" className="adm2-btn adm2-btn-primary adm2-btn-sm">Save Fee</button>
              <button type="button" className="adm2-btn adm2-btn-sm" onClick={() => setFeeTarget(null)}>Cancel</button>
            </form>
          )}
          {setlTarget && (
            <form onSubmit={(e) => void handleConfirmSettlement(e)} style={{ background: '#EFF6FF', border: '1px solid #BFDBFE', padding: 12, borderRadius: 12, display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              <strong style={{ width: '100%', fontSize: 13 }}>Confirm Razorpay settlement for {setlTarget.order_source}:{setlTarget.order_id} (payment: {setlTarget.payment_id || 'missing'})</strong>
              <input className="adm2-input" style={{ width: 170 }} placeholder="Settlement ID (setl_...)" value={setlIdInput} onChange={(e) => setSetlIdInput(e.target.value)} required />
              <input className="adm2-input" style={{ width: 150 }} placeholder="UTR (optional)" value={setlUtrInput} onChange={(e) => setSetlUtrInput(e.target.value)} />
              <input className="adm2-input" style={{ width: 190 }} placeholder="Settled at (YYYY-MM-DD HH:MM:SS)" value={setlAtInput} onChange={(e) => setSetlAtInput(e.target.value)} required />
              <input className="adm2-input" style={{ width: 130 }} type="number" min={0} placeholder="Fee incl. GST (p)" value={setlFeeInput} onChange={(e) => setSetlFeeInput(e.target.value)} />
              <input className="adm2-input" style={{ width: 120 }} type="number" min={0} placeholder="GST incl. (p)" value={setlTaxInput} onChange={(e) => setSetlTaxInput(e.target.value)} />
              <input className="adm2-input" style={{ flex: 1, minWidth: 180 }} placeholder="Required reconciliation note" value={setlReasonInput} onChange={(e) => setSetlReasonInput(e.target.value)} required />
              <button type="submit" className="adm2-btn adm2-btn-primary adm2-btn-sm">Confirm Settlement</button>
              <button type="button" className="adm2-btn adm2-btn-sm" onClick={() => setSetlTarget(null)}>Cancel</button>
            </form>
          )}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="adm2-btn adm2-btn-sm" onClick={() => void handleSyncRazorpayRecon()}>Sync Razorpay Settlement Recon</button>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="adm2-table" style={{ width: '100%', fontSize: 12 }}>
              <thead>
                <tr>
                  <th>Source / Order</th>
                  <th>Partner / Campaign</th>
                  <th>Captured / Refund</th>
                  <th>Fee (incl. GST)</th>
                  <th>Settlement</th>
                  <th>Commission</th>
                  <th>Why not in batch</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {orders.length === 0 && <tr><td colSpan={8} style={{ padding: 14, color: '#6B555D' }}>No attributed orders yet.</td></tr>}
                {orders.map((o) => (
                  <tr key={`${o.order_source}-${o.order_id}`}>
                    <td style={{ fontFamily: 'monospace' }}>{o.order_source}:{o.order_id}{o.is_test_order ? ' (TEST)' : ''}</td>
                    <td>@{o.instagram_handle}<div style={{ fontSize: 11 }}>{o.campaign_name}</div></td>
                    <td>{fmtInr(o.captured_paise)} {o.refunded_paise > 0 ? `/ −${fmtInr(o.refunded_paise)}` : ''}</td>
                    <td>{o.gateway_fee_paise !== null ? `${fmtInr(o.gateway_fee_paise)}` : 'Awaiting'}</td>
                    <td>{o.settlement_status === 'settled' ? `settled (${o.settlement_id || 'ref'})` : 'unsettled'}</td>
                    <td>{o.is_eligible ? (o.fee_status === 'reconciled' ? fmtInr(o.recognized_commission_paise) : `~${fmtInr(o.estimated_commission_paise ?? 0)} est`) : `Ineligible (${o.ineligible_reason})`}</td>
                    <td style={{ fontSize: 11 }}>{o.batch_block_reason || 'Ready for next batch'}</td>
                    <td style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {o.is_eligible === 1 && o.paid_at !== null && (
                        <>
                          <button type="button" className="adm2-btn adm2-btn-sm" onClick={() => { setFeeTarget(o); setFeePaiseInput(o.gateway_fee_paise !== null ? String(o.gateway_fee_paise) : ''); }}>
                            Fee
                          </button>
                          <button type="button" className="adm2-btn adm2-btn-sm" onClick={() => { setSetlTarget(o); setSetlIdInput(o.settlement_id || ''); }}>
                            Settle
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'queue' && (
        <div className="adm2-card" style={{ overflowX: 'auto' }}>
          <table className="adm2-table" style={{ width: '100%', fontSize: 12.5 }}>
            <thead><tr><th>Type</th><th>Order / Payment</th><th>Summary</th><th>Actions</th></tr></thead>
            <tbody>
              {opsItems.length === 0 && <tr><td colSpan={4} style={{ padding: 14, color: '#6B555D' }}>Operational queue is clean.</td></tr>}
              {opsItems.map((it) => (
                <tr key={it.id}>
                  <td>{it.queue_type}</td>
                  <td style={{ fontFamily: 'monospace', fontSize: 11.5 }}>{it.order_id || it.payment_id || '—'}</td>
                  <td>{it.summary}</td>
                  <td style={{ display: 'flex', gap: 6 }}>
                    <button type="button" className="adm2-btn adm2-btn-sm" onClick={() => void handleResolveOps(it, 'resolved')}>Resolve</button>
                    <button type="button" className="adm2-btn adm2-btn-sm" onClick={() => void handleResolveOps(it, 'dismissed')}>Dismiss</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'payouts' && (
        <div className="adm2-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="adm2-btn adm2-btn-primary adm2-btn-sm" onClick={() => void handlePrepareBatch(false)}>Prepare 2-Day Live Batch</button>
            <button type="button" className="adm2-btn adm2-btn-sm" onClick={() => void handlePrepareBatch(true)}>Prepare QA Test Batch</button>
            <button type="button" className="adm2-btn adm2-btn-sm" onClick={() => void apiRequest('/api/referral-admin.php?action=run_maintenance', { method: 'POST' }).then(() => loadAll())}>Promote Settled Entries</button>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="adm2-table" style={{ width: '100%', fontSize: 12.5 }}>
              <thead><tr><th>Batch</th><th>Status</th><th>Total</th><th>Partners</th><th>Reference</th><th>Actions</th></tr></thead>
              <tbody>
                {batches.length === 0 && <tr><td colSpan={6} style={{ padding: 14, color: '#6B555D' }}>No payout batches yet.</td></tr>}
                {batches.map((b) => (
                  <tr key={b.id}>
                    <td style={{ fontFamily: 'monospace', fontSize: 11.5 }}>{b.id}{b.is_test_batch ? ' (TEST)' : ''}</td>
                    <td>{b.status}</td>
                    <td><strong>{fmtInr(b.total_paise)}</strong></td>
                    <td>{b.partners_count} ({b.entries_count} entries)</td>
                    <td>{b.payout_reference || b.failure_reason || '—'}</td>
                    <td style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button type="button" className="adm2-btn adm2-btn-sm" onClick={() => void handleExportBatch(b.id)}><Download size={12} /> CSV</button>
                      {b.status === 'prepared' && <button type="button" className="adm2-btn adm2-btn-sm" onClick={() => void handleBatchTransition(b.id, 'approve')}>Approve</button>}
                      {b.status === 'approved' && <button type="button" className="adm2-btn adm2-btn-primary adm2-btn-sm" onClick={() => void handleBatchTransition(b.id, 'mark_paid')}>Mark Paid</button>}
                      {b.status === 'approved' && <button type="button" className="adm2-btn adm2-btn-sm" onClick={() => void handleBatchTransition(b.id, 'fail')}>Mark Failed</button>}
                      {b.status === 'failed' && <button type="button" className="adm2-btn adm2-btn-sm" onClick={() => void handleBatchTransition(b.id, 'retry')}>Retry</button>}
                      {['prepared', 'approved', 'failed'].includes(b.status) && <button type="button" className="adm2-btn adm2-btn-sm" onClick={() => void handleBatchTransition(b.id, 'cancel')}>Cancel</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'policy' && (
        <form onSubmit={(e) => void handleSavePolicy(e)} className="adm2-card" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
          <label style={{ fontSize: 12 }}>Commission (bps, 3000 = 30%)<input className="adm2-input" type="number" value={polBps} onChange={(e) => setPolBps(e.target.value)} required /></label>
          <label style={{ fontSize: 12 }}>Post-Settlement Hold (days, 0 = none)<input className="adm2-input" type="number" value={polHoldDays} onChange={(e) => setPolHoldDays(e.target.value)} required /></label>
          <label style={{ fontSize: 12 }}>Payout Cadence (days, 2 = every 2 days)<input className="adm2-input" type="number" value={polIntervalDays} onChange={(e) => setPolIntervalDays(e.target.value)} required /></label>
          <label style={{ fontSize: 12 }}>Schedule Anchor (Asia/Kolkata)<input className="adm2-input" placeholder="2026-12-22 09:00:00" value={polAnchorIst} onChange={(e) => setPolAnchorIst(e.target.value)} required /></label>
          <label style={{ fontSize: 12 }}>Minimum Payout (paise, 0 = none)<input className="adm2-input" type="number" value={polMinPaise} onChange={(e) => setPolMinPaise(e.target.value)} required /></label>
          <label style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 8, paddingTop: 18 }}>
            <input type="checkbox" checked={polEnabled} onChange={(e) => setPolEnabled(e.target.checked)} /> Enable real manual payouts
          </label>
          <label style={{ fontSize: 12, gridColumn: '1 / -1' }}>Required Change Reason<input className="adm2-input" placeholder="e.g. Approved launch payout schedule" value={polReason} onChange={(e) => setPolReason(e.target.value)} required /></label>
          <div><button type="submit" className="adm2-btn adm2-btn-primary">Save Policy (v{(overview?.policy.policy_version ?? 1) + 1})</button></div>
        </form>
      )}
    </div>
  );
};
