import React, { useState } from 'react';
import {
  Download,
  Edit3,
  Eye,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type {
  AdminConfig,
  AdminReviewRow,
  AuditLogRow,
  CardMetaRow,
  CouponRedemptionRow,
  CouponRow,
  CustomerRow,
  DashboardResponse,
  DateRangePreset,
  EmailLogRow,
  FeedbackRow,
  OrderRow,
  PaginationMeta,
  ReconciliationRow,
  SecurityStatus,
  SubscriptionPlanRow,
  SubscriptionRow,
  TemplatePurchaseRow,
  TemplateRow,
  WebhookLogRow,
} from '../types';
import { HorizontalBreakdownChart, RevenueTrendChart } from './AdminCharts';
import { formatInr, formatTs, StatusBadge } from './AdminDrawers';

export const PaginationBar: React.FC<{
  pagination: PaginationMeta;
  onPageChange: (page: number) => void;
}> = ({ pagination, onPageChange }) => (
  <div className="adm2-pagination">
    <span>
      Page {pagination.page} of {pagination.total_pages} · {pagination.total} total records
    </span>
    <div style={{ display: 'flex', gap: 6 }}>
      <button
        type="button"
        className="adm2-btn adm2-btn-sm"
        disabled={pagination.page <= 1}
        onClick={() => onPageChange(pagination.page - 1)}
      >
        Previous
      </button>
      <button
        type="button"
        className="adm2-btn adm2-btn-sm"
        disabled={pagination.page >= pagination.total_pages}
        onClick={() => onPageChange(pagination.page + 1)}
      >
        Next
      </button>
    </div>
  </div>
);

const ORDER_TYPES: Record<string, string> = {
  template: 'Templates',
  special_gift: 'Special Gifts',
  bouquet: '3D Bouquets',
  dil_se_book: 'Dil Se Book',
  subscription: 'Subscriptions',
  legacy_plan: 'Legacy Plans',
};

export const OverviewSection: React.FC<{
  data: DashboardResponse | null;
  loading: boolean;
  range: DateRangePreset;
  onRangeChange: (r: DateRangePreset) => void;
  onInspectOrder: (orderId: string) => void;
  onNavigateSection: (sec: 'orders' | 'reviews' | 'payments' | 'subscriptions' | 'partners') => void;
}> = ({ data, loading, range, onRangeChange, onInspectOrder, onNavigateSection }) => {
  if (loading && !data) {
    return (
      <div className="adm2-kpi-grid">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="adm2-kpi-card">
            <div className="adm2-skeleton" style={{ width: '50%' }} />
            <div className="adm2-skeleton" style={{ height: 28, width: '70%' }} />
          </div>
        ))}
      </div>
    );
  }
  if (!data) return null;

  const { kpis, charts } = data;
  return (
    <>
      {kpis.pending_reconciliations > 0 && (
        <div className="adm2-banner adm2-banner-warn">
          <span>
            <strong>{kpis.pending_reconciliations}</strong> captured payment(s) require financial reconciliation review.
          </span>
          <button type="button" className="adm2-btn adm2-btn-sm" onClick={() => onNavigateSection('payments')}>
            Review Payments
          </button>
        </div>
      )}
      {((kpis.partner_commission_expense_inr ?? 0) > 0 || (kpis.partner_missing_fees_count ?? 0) > 0) && (
        <div className="adm2-card" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, fontSize: 12.5 }}>
          <span>
            <strong>Partner Commission Expense (separate from store revenue):</strong>{' '}
            ₹{(kpis.partner_commission_expense_inr ?? 0).toFixed(2)} accrued · ₹{(kpis.partner_commission_pending_inr ?? 0).toFixed(2)} unpaid
            {(kpis.partner_missing_fees_count ?? 0) > 0 ? ` · ${kpis.partner_missing_fees_count} awaiting Razorpay fee` : ''}
          </span>
          <button type="button" className="adm2-btn adm2-btn-sm" onClick={() => onNavigateSection('partners')}>
            Open Partners
          </button>
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <div style={{ fontSize: 13, color: '#64748b' }}>
          Metrics window: <strong>{range === 'all' ? 'All Time' : `Last ${range}`}</strong>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          {(['7d', '30d', '90d', 'all'] as DateRangePreset[]).map((r) => (
            <button
              key={r}
              type="button"
              className={`adm2-btn adm2-btn-sm ${range === r ? 'adm2-btn-primary' : ''}`}
              onClick={() => onRangeChange(r)}
            >
              {r === 'all' ? 'All' : r.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      <div className="adm2-kpi-grid">
        <div className="adm2-kpi-card">
          <div className="adm2-kpi-label">Net Revenue (All Time)</div>
          <div className="adm2-kpi-value">{formatInr(kpis.net_revenue_inr)}</div>
          <div className="adm2-kpi-sub">
            Gross {formatInr(kpis.gross_revenue_inr)} · Refunded {formatInr(kpis.refunded_inr)}
          </div>
        </div>
        <div className="adm2-kpi-card">
          <div className="adm2-kpi-label">Window Revenue ({range.toUpperCase()})</div>
          <div className="adm2-kpi-value">{formatInr(kpis.window_gross_revenue_inr)}</div>
          <div className="adm2-kpi-sub">
            {kpis.window_paid_orders} paid / {kpis.window_orders} total orders
          </div>
        </div>
        <div className="adm2-kpi-card">
          <div className="adm2-kpi-label">Customers & Entitlements</div>
          <div className="adm2-kpi-value">{kpis.total_users.toLocaleString('en-IN')}</div>
          <div className="adm2-kpi-sub">
            +{kpis.new_users_window} new · {kpis.template_entitlements} owned templates
          </div>
        </div>
        <div className="adm2-kpi-card">
          <div className="adm2-kpi-label">Subscriptions & Moderation</div>
          <div className="adm2-kpi-value">{kpis.active_subscriptions} active</div>
          <div className="adm2-kpi-sub">
            {kpis.expired_subscriptions} expired · {kpis.pending_reviews} pending reviews
          </div>
        </div>
      </div>

      <div className="adm2-grid-2">
        <div className="adm2-panel">
          <div className="adm2-panel-head">
            <div>
              <h3 className="adm2-panel-title">Revenue & Orders Trend</h3>
              <p className="adm2-panel-sub">Captured Razorpay order revenue per day</p>
            </div>
          </div>
          <RevenueTrendChart series={charts.revenue_series} />
        </div>

        <div className="adm2-panel">
          <div className="adm2-panel-head">
            <div>
              <h3 className="adm2-panel-title">Order Status & Revenue Mix</h3>
              <p className="adm2-panel-sub">Window breakdown across order states</p>
            </div>
          </div>
          <HorizontalBreakdownChart
            items={[
              { label: 'Paid', value: charts.order_status.paid || 0, displayValue: `${charts.order_status.paid || 0}`, color: '#059669' },
              { label: 'Created (Pending)', value: charts.order_status.created || 0, displayValue: `${charts.order_status.created || 0}`, color: '#d97706' },
              { label: 'Failed', value: charts.order_status.failed || 0, displayValue: `${charts.order_status.failed || 0}`, color: '#dc2626' },
              { label: 'Refunded', value: charts.order_status.refunded || 0, displayValue: `${charts.order_status.refunded || 0}`, color: '#64748b' },
              { label: 'Reconciliation', value: charts.order_status.reconciliation_required || 0, displayValue: `${charts.order_status.reconciliation_required || 0}`, color: '#7c3aed' },
            ]}
            emptyText="No orders in selected date range."
          />
          <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid #f1f5f9', fontSize: 12, color: '#475569', display: 'flex', gap: 16, flexWrap: 'wrap' }}>
            {Object.entries(charts.revenue_by_type_inr).map(([type, inr]) => (
              <span key={type}>{ORDER_TYPES[type] ?? type}: <strong>{formatInr(inr)}</strong></span>
            ))}
          </div>
        </div>
      </div>

      <div className="adm2-grid-2">
        <div className="adm2-panel">
          <div className="adm2-panel-head">
            <h3 className="adm2-panel-title">Recent Orders</h3>
            <button type="button" className="adm2-btn adm2-btn-sm" onClick={() => onNavigateSection('orders')}>
              View All
            </button>
          </div>
          {data.recent_orders.length === 0 ? (
            <div style={{ fontSize: 13, color: '#64748b' }}>No orders yet.</div>
          ) : (
            <div className="adm2-table-wrap">
              <table className="adm2-table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Customer</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {data.recent_orders.map((o) => (
                    <tr key={o.order_id}>
                      <td className="adm2-mono">{o.order_id}</td>
                      <td>{o.user_email || '—'}</td>
                      <td>{formatInr(o.amount_inr)}</td>
                      <td><StatusBadge status={o.status} /></td>
                      <td>
                        <button type="button" className="adm2-btn adm2-btn-sm" onClick={() => onInspectOrder(o.order_id)}>
                          <Eye size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="adm2-panel">
          <div className="adm2-panel-head">
            <h3 className="adm2-panel-title">Top Templates & Recent Audit</h3>
          </div>
          {charts.top_templates.length > 0 && (
            <div style={{ marginBottom: 14 }}>
              <HorizontalBreakdownChart
                items={charts.top_templates.map((t, idx) => ({
                  label: t.slug,
                  value: t.revenue_inr,
                  displayValue: `${formatInr(t.revenue_inr)} (${t.orders_count})`,
                  color: ['#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6'][idx % 6],
                }))}
              />
            </div>
          )}
          <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: 10 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 6 }}>Latest Admin Actions</div>
            {data.recent_audits.slice(0, 5).map((a) => (
              <div key={a.id} style={{ fontSize: 12, padding: '4px 0', color: '#475569', display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span><strong>{a.action}</strong> · {a.target_type} {a.target_id}</span>
                <span style={{ color: '#94a3b8' }}>{formatTs(a.created_at)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
};

export const CustomersSection: React.FC<{
  rows: CustomerRow[];
  pagination: PaginationMeta;
  loading: boolean;
  q: string;
  role: string;
  pro: string;
  currentAdminId?: string;
  onFilterChange: (next: { q?: string; role?: string; pro?: string; page?: number }) => void;
  onInspect: (id: string) => void;
  onDelete: (c: CustomerRow) => void;
}> = ({ rows, pagination, loading, q, role, pro, currentAdminId, onFilterChange, onInspect, onDelete }) => (
  <div className="adm2-panel">
    <div className="adm2-panel-head">
      <div>
        <h3 className="adm2-panel-title">Customers & Accounts</h3>
        <p className="adm2-panel-sub">Server-paginated directory with lifetime orders, spend, and cards</p>
      </div>
    </div>

    <div className="adm2-toolbar">
      <input
        className="adm2-input"
        placeholder="Search name, email, phone, ID…"
        value={q}
        onChange={(e) => onFilterChange({ q: e.target.value, page: 1 })}
      />
      <select className="adm2-select" value={role} onChange={(e) => onFilterChange({ role: e.target.value, page: 1 })}>
        <option value="all">All Roles</option>
        <option value="customer">Customer</option>
        <option value="admin">Admin</option>
      </select>
      <select className="adm2-select" value={pro} onChange={(e) => onFilterChange({ pro: e.target.value, page: 1 })}>
        <option value="all">All Tiers</option>
        <option value="pro">Legacy Pro</option>
        <option value="free">Standard</option>
      </select>
    </div>

    {loading ? (
      <AdminSkeletonRows />
    ) : rows.length === 0 ? (
      <div style={{ padding: '24px 0', textAlign: 'center', color: '#64748b', fontSize: 13 }}>
        No matching customers found.
      </div>
    ) : (
      <div className="adm2-table-wrap">
        <table className="adm2-table">
          <thead>
            <tr>
              <th>Customer</th>
              <th>Role</th>
              <th>Orders / Spend</th>
              <th>Cards</th>
              <th>Joined</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.id}>
                <td>
                  <div style={{ fontWeight: 600 }}>{u.name}</div>
                  <div style={{ fontSize: 12, color: '#64748b' }}>{u.email}</div>
                </td>
                <td><StatusBadge status={u.role} /></td>
                <td>
                  {u.paid_orders_count ?? 0} orders · <strong>{formatInr(u.total_spent_inr ?? 0)}</strong>
                </td>
                <td>{u.cards_count ?? 0}</td>
                <td>{formatTs(u.created_at)}</td>
                <td>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button type="button" className="adm2-btn adm2-btn-sm" onClick={() => onInspect(u.id)}>
                      <Eye size={13} /> View
                    </button>
                    {u.id !== currentAdminId && (
                      <button type="button" className="adm2-btn adm2-btn-sm adm2-btn-danger" onClick={() => onDelete(u)}>
                        <Trash2 size={13} />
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

    <PaginationBar pagination={pagination} onPageChange={(page) => onFilterChange({ page })} />
  </div>
);

export const TemplatesSection: React.FC<{
  rows: TemplateRow[];
  loading: boolean;
  q: string;
  status: string;
  onFilterChange: (next: { q?: string; status?: string }) => void;
  onEdit: (tpl: TemplateRow) => void;
}> = ({ rows, loading, q, status, onFilterChange, onEdit }) => (
  <div className="adm2-panel">
    <div className="adm2-panel-head">
      <div>
        <h3 className="adm2-panel-title">Template Catalog</h3>
        <p className="adm2-panel-sub">Every template and gift on sale, with its paid orders</p>
      </div>
    </div>

    <div className="adm2-toolbar">
      <input
        className="adm2-input"
        placeholder="Search slug, key, title…"
        value={q}
        onChange={(e) => onFilterChange({ q: e.target.value })}
      />
      <select className="adm2-select" value={status} onChange={(e) => onFilterChange({ status: e.target.value })}>
        <option value="all">All Statuses</option>
        <option value="active">Active</option>
        <option value="inactive">Inactive</option>
        <option value="free">Free (₹0)</option>
        <option value="paid">Paid</option>
      </select>
    </div>

    {loading ? (
      <AdminSkeletonRows />
    ) : (
      <div className="adm2-table-wrap">
        <table className="adm2-table">
          <thead>
            <tr>
              <th>Template</th>
              <th>Key / Category</th>
              <th>Price</th>
              <th>Sales</th>
              <th>Reviews</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((t) => (
              <tr key={t.slug}>
                <td>
                  <div style={{ fontWeight: 600 }}>{t.emoji || '💌'} {t.title}</div>
                  <div className="adm2-mono" style={{ color: '#64748b' }}>{t.slug}</div>
                </td>
                <td>{t.template_key} · {t.category}</td>
                <td>
                  {t.price_varies ? 'Varies' : t.price_inr === 0 ? <StatusBadge status="free" /> : <strong>{formatInr(t.price_inr)}</strong>}
                </td>
                <td>{t.paid_orders_count ?? 0} ({formatInr(t.revenue_inr ?? 0)})</td>
                <td>{t.approved_reviews_count ?? 0}</td>
                <td><StatusBadge status={t.is_active ? 'active' : 'inactive'} /></td>
                <td>
                  {!t.read_only && (
                    <button type="button" className="adm2-btn adm2-btn-sm" onClick={() => onEdit(t)}>
                      <Edit3 size={13} /> Edit
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )}
  </div>
);

export const PurchasesSection: React.FC<{
  rows: TemplatePurchaseRow[];
  pagination: PaginationMeta;
  loading: boolean;
  q: string;
  status: string;
  onFilterChange: (next: { q?: string; status?: string; page?: number }) => void;
  onInspectOrder: (orderId: string) => void;
}> = ({ rows, pagination, loading, q, status, onFilterChange, onInspectOrder }) => (
  <div className="adm2-panel">
    <div className="adm2-panel-head">
      <div>
        <h3 className="adm2-panel-title">Permanent Template Ownership</h3>
        <p className="adm2-panel-sub">Server-verified `template_entitlements` records linked to Razorpay orders</p>
      </div>
    </div>
    <div className="adm2-toolbar">
      <input className="adm2-input" placeholder="Search email, template, order ID…" value={q} onChange={(e) => onFilterChange({ q: e.target.value, page: 1 })} />
      <select className="adm2-select" value={status} onChange={(e) => onFilterChange({ status: e.target.value, page: 1 })}>
        <option value="all">All Statuses</option>
        <option value="active">Active</option>
        <option value="refunded">Refunded</option>
        <option value="revoked">Revoked</option>
      </select>
    </div>
    {loading ? (
      <AdminSkeletonRows />
    ) : rows.length === 0 ? (
      <div style={{ padding: '24px 0', textAlign: 'center', color: '#64748b', fontSize: 13 }}>No template entitlements found.</div>
    ) : (
      <div className="adm2-table-wrap">
        <table className="adm2-table">
          <thead>
            <tr>
              <th>Customer</th>
              <th>Template</th>
              <th>Source</th>
              <th>Order / Amount</th>
              <th>Status</th>
              <th>Granted</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id}>
                <td>{p.user_email || p.user_id}</td>
                <td><strong>{p.template_title || p.template_slug}</strong></td>
                <td>{p.source}</td>
                <td>
                  {p.order_id ? (
                    <button type="button" className="adm2-btn adm2-btn-sm" onClick={() => onInspectOrder(p.order_id!)}>
                      <span className="adm2-mono">{p.order_id}</span> · {formatInr(p.amount_inr)}
                    </button>
                  ) : '—'}
                </td>
                <td><StatusBadge status={p.status} /></td>
                <td>{formatTs(p.granted_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )}
    <PaginationBar pagination={pagination} onPageChange={(page) => onFilterChange({ page })} />
  </div>
);

export const OrdersSection: React.FC<{
  rows: OrderRow[];
  pagination: PaginationMeta;
  loading: boolean;
  q: string;
  status: string;
  orderType: string;
  onFilterChange: (next: { q?: string; status?: string; order_type?: string; page?: number }) => void;
  onInspectOrder: (orderId: string) => void;
}> = ({ rows, pagination, loading, q, status, orderType, onFilterChange, onInspectOrder }) => (
  <div className="adm2-panel">
    <div className="adm2-panel-head">
      <div>
        <h3 className="adm2-panel-title">Orders</h3>
        <p className="adm2-panel-sub">Read-only authoritative payment ledger (orders cannot be force-marked paid)</p>
      </div>
    </div>
    <div className="adm2-toolbar">
      <input className="adm2-input" placeholder="Search order ID, payment ID, email…" value={q} onChange={(e) => onFilterChange({ q: e.target.value, page: 1 })} />
      <select className="adm2-select" value={status} onChange={(e) => onFilterChange({ status: e.target.value, page: 1 })}>
        <option value="all">All Statuses</option>
        <option value="paid">Paid</option>
        <option value="created">Created</option>
        <option value="failed">Failed</option>
        <option value="refunded">Refunded</option>
        <option value="reconciliation_required">Reconciliation Required</option>
      </select>
      <select className="adm2-select" value={orderType} onChange={(e) => onFilterChange({ order_type: e.target.value, page: 1 })}>
        <option value="all">All Types</option>
        {Object.entries(ORDER_TYPES).map(([type, label]) => <option key={type} value={type}>{label}</option>)}
      </select>
    </div>
    {loading ? (
      <AdminSkeletonRows />
    ) : rows.length === 0 ? (
      <div style={{ padding: '24px 0', textAlign: 'center', color: '#64748b', fontSize: 13 }}>No matching orders.</div>
    ) : (
      <div className="adm2-table-wrap">
        <table className="adm2-table">
          <thead>
            <tr>
              <th>Order / Payment</th>
              <th>Customer</th>
              <th>Type / Item</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Created</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((o) => (
              <tr key={o.order_id}>
                <td>
                  <div className="adm2-mono">{o.order_id}</div>
                  <div className="adm2-mono" style={{ fontSize: 11, color: '#64748b' }}>{o.payment_id || 'no payment id'}</div>
                </td>
                <td>{o.user_email || '—'}</td>
                <td>{o.order_type || 'legacy_plan'} · <strong>{o.template_slug || o.plan}</strong></td>
                <td>{formatInr(o.amount_inr)}</td>
                <td><StatusBadge status={o.status} /></td>
                <td>{formatTs(o.created_at)}</td>
                <td>
                  <button type="button" className="adm2-btn adm2-btn-sm" onClick={() => onInspectOrder(o.order_id)}>
                    <Eye size={13} /> Inspect
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )}
    <PaginationBar pagination={pagination} onPageChange={(page) => onFilterChange({ page })} />
  </div>
);

export const PaymentsSection: React.FC<{
  summary: { paid_count: number; failed_count: number; refunded_count: number; reconciliation_count: number; invalid_webhooks: number } | null;
  webhooks: WebhookLogRow[];
  reconciliations: ReconciliationRow[];
  pagination: PaginationMeta;
  loading: boolean;
  q: string;
  onFilterChange: (next: { q?: string; page?: number }) => void;
  onRetryReconciliation: (recId: string) => void;
}> = ({ summary, webhooks, reconciliations, pagination, loading, q, onFilterChange, onRetryReconciliation }) => (
  <>
    {summary && (
      <div className="adm2-kpi-grid">
        <div className="adm2-kpi-card">
          <div className="adm2-kpi-label">Paid Orders</div>
          <div className="adm2-kpi-value">{summary.paid_count}</div>
        </div>
        <div className="adm2-kpi-card">
          <div className="adm2-kpi-label">Failed Orders</div>
          <div className="adm2-kpi-value">{summary.failed_count}</div>
        </div>
        <div className="adm2-kpi-card">
          <div className="adm2-kpi-label">Refunded / Reconciliation</div>
          <div className="adm2-kpi-value">{summary.refunded_count} / {summary.reconciliation_count}</div>
        </div>
        <div className="adm2-kpi-card">
          <div className="adm2-kpi-label">Invalid Webhook Signatures</div>
          <div className="adm2-kpi-value">{summary.invalid_webhooks}</div>
        </div>
      </div>
    )}

    <div className="adm2-panel">
      <div className="adm2-panel-head">
        <div>
          <h3 className="adm2-panel-title">Payment Reconciliations</h3>
          <p className="adm2-panel-sub">Payments that arrived but could not be matched to a delivery. Rows without a retry button need a refund or a fix by hand</p>
        </div>
      </div>
      {reconciliations.length === 0 ? (
        <div style={{ fontSize: 13, color: '#64748b' }}>Zero payment reconciliation incidents.</div>
      ) : (
        <div className="adm2-table-wrap">
          <table className="adm2-table">
            <thead>
              <tr>
                <th>Order / Payment</th>
                <th>Reason</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Attempts</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {reconciliations.map((r) => (
                <tr key={r.id || r.order_id}>
                  <td>
                    <div className="adm2-mono">{r.order_id}</div>
                    <div className="adm2-mono" style={{ fontSize: 11, color: '#64748b' }}>{r.payment_id}</div>
                  </td>
                  <td>{r.reason}</td>
                  <td>{formatInr(r.amount_paise / 100)}</td>
                  <td><StatusBadge status={r.status} /></td>
                  <td>{r.attempt_count}</td>
                  <td>
                    {r.id && r.status !== 'refunded' && r.status !== 'resolved' && (
                      <button type="button" className="adm2-btn adm2-btn-sm adm2-btn-primary" onClick={() => onRetryReconciliation(r.id)}>
                        <RefreshCw size={13} /> Retry Refund
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>

    <div className="adm2-panel">
      <div className="adm2-panel-head">
        <h3 className="adm2-panel-title">Razorpay Webhook Logs</h3>
      </div>
      <div className="adm2-toolbar">
        <input className="adm2-input" placeholder="Search order ID, payment ID, event…" value={q} onChange={(e) => onFilterChange({ q: e.target.value, page: 1 })} />
      </div>
      {loading ? (
        <AdminSkeletonRows />
      ) : webhooks.length === 0 ? (
        <div style={{ fontSize: 13, color: '#64748b' }}>No webhook logs found.</div>
      ) : (
        <div className="adm2-table-wrap">
          <table className="adm2-table">
            <thead>
              <tr>
                <th>Event</th>
                <th>Order / Payment</th>
                <th>Signature</th>
                <th>Outcome</th>
                <th>Time</th>
              </tr>
            </thead>
            <tbody>
              {webhooks.map((w) => (
                <tr key={w.id}>
                  <td>
                    <strong>{w.event_type}</strong>
                    <div className="adm2-mono" style={{ fontSize: 11, color: '#64748b' }}>{w.event_id || w.id}</div>
                  </td>
                  <td className="adm2-mono">{w.order_id || '—'} · {w.payment_id || '—'}</td>
                  <td>{w.signature_valid ? <StatusBadge status="approved" /> : <StatusBadge status="rejected" />}</td>
                  <td><StatusBadge status={w.processed_status} /></td>
                  <td>{formatTs(w.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <PaginationBar pagination={pagination} onPageChange={(page) => onFilterChange({ page })} />
    </div>
  </>
);

export const SubscriptionsSection: React.FC<{
  plans: SubscriptionPlanRow[];
  rows: SubscriptionRow[];
  pagination: PaginationMeta;
  loading: boolean;
  q: string;
  status: string;
  onFilterChange: (next: { q?: string; status?: string; page?: number }) => void;
}> = ({ plans, rows, pagination, loading, q, status, onFilterChange }) => (
  <>
    <div className="adm2-panel">
      <div className="adm2-panel-head">
        <div>
          <h3 className="adm2-panel-title">Subscription Plans</h3>
          <p className="adm2-panel-sub">
            Plans with `monthly_discount_cap_inr = NULL` fail closed until configured by owner
          </p>
        </div>
      </div>
      <div className="adm2-table-wrap">
        <table className="adm2-table">
          <thead>
            <tr>
              <th>Plan</th>
              <th>Monthly Price</th>
              <th>Discount</th>
              <th>Redemption Limit</th>
              <th>Monthly Cap</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {plans.map((p) => (
              <tr key={p.plan_code}>
                <td><strong>{p.name}</strong> <span className="adm2-mono" style={{ color: '#64748b' }}>({p.plan_code})</span></td>
                <td>{formatInr(p.price_inr)}/mo</td>
                <td>{p.discount_percent}%</td>
                <td>{p.monthly_redemption_limit} / month</td>
                <td>
                  {p.monthly_discount_cap_inr === null
                    ? <StatusBadge status="pending" />
                    : formatInr(p.monthly_discount_cap_inr)}
                </td>
                <td><StatusBadge status={p.is_active ? 'active' : 'inactive'} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>

    <div className="adm2-panel">
      <div className="adm2-panel-head">
        <h3 className="adm2-panel-title">Subscriber Ledger</h3>
      </div>
      <div className="adm2-toolbar">
        <input className="adm2-input" placeholder="Search customer or order ID…" value={q} onChange={(e) => onFilterChange({ q: e.target.value, page: 1 })} />
        <select className="adm2-select" value={status} onChange={(e) => onFilterChange({ status: e.target.value, page: 1 })}>
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="cancelled">Cancelled</option>
          <option value="expired">Expired</option>
          <option value="refunded">Refunded</option>
        </select>
      </div>
      {loading ? (
        <AdminSkeletonRows />
      ) : rows.length === 0 ? (
        <div style={{ fontSize: 13, color: '#64748b' }}>No customer subscriptions yet.</div>
      ) : (
        <div className="adm2-table-wrap">
          <table className="adm2-table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Plan</th>
                <th>Redemptions</th>
                <th>Cap Used</th>
                <th>Cycle End</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.id}>
                  <td>{s.user_email || s.user_id}</td>
                  <td>{s.plan_name || s.plan_code}</td>
                  <td>{s.redemptions_used} / {s.monthly_redemption_limit}</td>
                  <td>{formatInr(s.discount_used_paise / 100)} / {formatInr(s.monthly_discount_cap_paise / 100)}</td>
                  <td>{formatTs(s.cycle_end)}</td>
                  <td><StatusBadge status={s.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <PaginationBar pagination={pagination} onPageChange={(page) => onFilterChange({ page })} />
    </div>
  </>
);

export const CouponsSection: React.FC<{
  coupons: CouponRow[];
  redemptions: CouponRedemptionRow[];
  loading: boolean;
  onCreate: () => void;
  onEdit: (c: CouponRow) => void;
  onDeactivate: (c: CouponRow) => void;
}> = ({ coupons, redemptions, loading, onCreate, onEdit, onDeactivate }) => (
  <>
    <div className="adm2-panel">
      <div className="adm2-panel-head">
        <div>
          <h3 className="adm2-panel-title">Coupons & Discounts</h3>
          <p className="adm2-panel-sub">Coupon + subscription stacking is disabled unless explicitly enabled</p>
        </div>
        <button type="button" className="adm2-btn adm2-btn-primary adm2-btn-sm" onClick={onCreate}>
          <Plus size={14} /> New Coupon
        </button>
      </div>
      {loading ? (
        <AdminSkeletonRows />
      ) : coupons.length === 0 ? (
        <div style={{ fontSize: 13, color: '#64748b' }}>No coupons created yet.</div>
      ) : (
        <div className="adm2-table-wrap">
          <table className="adm2-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Discount</th>
                <th>Min Order</th>
                <th>Usage</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {coupons.map((c) => (
                <tr key={c.code}>
                  <td className="adm2-mono"><strong>{c.code}</strong></td>
                  <td>{c.discount_type === 'percent' ? `${c.discount_value}%` : formatInr(c.discount_value)}</td>
                  <td>{formatInr(c.min_order_inr)}</td>
                  <td>{c.used_count} / {c.max_uses ?? '∞'}</td>
                  <td><StatusBadge status={c.is_active ? 'active' : 'inactive'} /></td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button type="button" className="adm2-btn adm2-btn-sm" onClick={() => onEdit(c)}>Edit</button>
                      {c.is_active && (
                        <button type="button" className="adm2-btn adm2-btn-sm adm2-btn-danger" onClick={() => onDeactivate(c)}>
                          Deactivate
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
    </div>

    <div className="adm2-panel">
      <div className="adm2-panel-head">
        <h3 className="adm2-panel-title">Recent Coupon Redemptions</h3>
      </div>
      {redemptions.length === 0 ? (
        <div style={{ fontSize: 13, color: '#64748b' }}>No coupon redemptions recorded yet.</div>
      ) : (
        <div className="adm2-table-wrap">
          <table className="adm2-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Customer</th>
                <th>Order</th>
                <th>Discount</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {redemptions.map((r) => (
                <tr key={r.id}>
                  <td className="adm2-mono">{r.coupon_code}</td>
                  <td>{r.user_email || r.user_id || '—'}</td>
                  <td className="adm2-mono">{r.order_id}</td>
                  <td>{formatInr(r.discount_paise / 100)}</td>
                  <td>{formatTs(r.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  </>
);

export const ReviewsSection: React.FC<{
  reviews: AdminReviewRow[];
  feedbacks: FeedbackRow[];
  pagination: PaginationMeta;
  loading: boolean;
  q: string;
  status: string;
  selectedIds: string[];
  onToggleSelect: (id: string) => void;
  onFilterChange: (next: { q?: string; status?: string; page?: number }) => void;
  onBulkModerate: (decision: 'approved' | 'rejected' | 'delete') => void;
}> = ({ reviews, feedbacks, pagination, loading, q, status, selectedIds, onToggleSelect, onFilterChange, onBulkModerate }) => (
  <>
    <div className="adm2-panel">
      <div className="adm2-panel-head">
        <div>
          <h3 className="adm2-panel-title">Review Moderation</h3>
          <p className="adm2-panel-sub">Select one or more reviews to approve, reject, or delete in bulk</p>
        </div>
        {selectedIds.length > 0 && (
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button type="button" className="adm2-btn adm2-btn-sm adm2-btn-primary" onClick={() => onBulkModerate('approved')}>
              Approve ({selectedIds.length})
            </button>
            <button type="button" className="adm2-btn adm2-btn-sm" onClick={() => onBulkModerate('rejected')}>
              Reject ({selectedIds.length})
            </button>
            <button type="button" className="adm2-btn adm2-btn-sm adm2-btn-danger" onClick={() => onBulkModerate('delete')}>
              Delete ({selectedIds.length})
            </button>
          </div>
        )}
      </div>

      <div className="adm2-toolbar">
        <input className="adm2-input" placeholder="Search reviewer, city, template…" value={q} onChange={(e) => onFilterChange({ q: e.target.value, page: 1 })} />
        <select className="adm2-select" value={status} onChange={(e) => onFilterChange({ status: e.target.value, page: 1 })}>
          <option value="all">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {loading ? (
        <AdminSkeletonRows />
      ) : reviews.length === 0 ? (
        <div style={{ fontSize: 13, color: '#64748b' }}>No reviews match current filters.</div>
      ) : (
        <div className="adm2-table-wrap">
          <table className="adm2-table">
            <thead>
              <tr>
                <th style={{ width: 28 }} />
                <th>Reviewer</th>
                <th>Template / Rating</th>
                <th>Comment</th>
                <th>Status</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {reviews.map((r) => (
                <tr key={r.id}>
                  <td>
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(r.id)}
                      onChange={() => onToggleSelect(r.id)}
                      aria-label={`Select review ${r.id}`}
                    />
                  </td>
                  <td><strong>{r.name}</strong><div style={{ fontSize: 11, color: '#64748b' }}>{r.city}</div></td>
                  <td>{r.slug} · {'★'.repeat(r.rating)}</td>
                  <td style={{ maxWidth: 320 }}>{r.text}</td>
                  <td><StatusBadge status={r.status} /></td>
                  <td>{formatTs(r.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <PaginationBar pagination={pagination} onPageChange={(page) => onFilterChange({ page })} />
    </div>

    <div className="adm2-panel">
      <div className="adm2-panel-head">
        <h3 className="adm2-panel-title">Post-Creation Feedback</h3>
      </div>
      {feedbacks.length === 0 ? (
        <div style={{ fontSize: 13, color: '#64748b' }}>No creator feedback submitted yet.</div>
      ) : (
        <div className="adm2-table-wrap">
          <table className="adm2-table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Score</th>
                <th>Channel</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {feedbacks.map((f) => (
                <tr key={f.id}>
                  <td>{f.user_email || 'Anonymous'}</td>
                  <td>{f.score ?? '—'}/5</td>
                  <td>{f.heard_from || '—'}</td>
                  <td>{formatTs(f.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  </>
);

export const CardsSection: React.FC<{
  rows: CardMetaRow[];
  pagination: PaginationMeta;
  loading: boolean;
  q: string;
  status: string;
  onFilterChange: (next: { q?: string; status?: string; page?: number }) => void;
  onToggleCard: (card: CardMetaRow) => void;
}> = ({ rows, pagination, loading, q, status, onFilterChange, onToggleCard }) => (
  <div className="adm2-panel">
    <div className="adm2-panel-head">
      <div>
        <h3 className="adm2-panel-title">Published Cards Metadata</h3>
        <p className="adm2-panel-sub">Privacy-preserving metadata view (private card messages and passcodes are never exposed)</p>
      </div>
    </div>
    <div className="adm2-toolbar">
      <input className="adm2-input" placeholder="Search card ID, sender, recipient, email…" value={q} onChange={(e) => onFilterChange({ q: e.target.value, page: 1 })} />
      <select className="adm2-select" value={status} onChange={(e) => onFilterChange({ status: e.target.value, page: 1 })}>
        <option value="all">All Cards</option>
        <option value="active">Active</option>
        <option value="inactive">Deactivated</option>
      </select>
    </div>
    {loading ? (
      <AdminSkeletonRows />
    ) : rows.length === 0 ? (
      <div style={{ fontSize: 13, color: '#64748b' }}>No cards found.</div>
    ) : (
      <div className="adm2-table-wrap">
        <table className="adm2-table">
          <thead>
            <tr>
              <th>Card ID</th>
              <th>Creator</th>
              <th>From → To</th>
              <th>Engagement</th>
              <th>PIN</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id}>
                <td className="adm2-mono">{c.id}</td>
                <td>{c.user_email || '—'}<div style={{ fontSize: 11, color: '#64748b' }}>{c.template_key}</div></td>
                <td>{c.from_name} → {c.to_name}</td>
                <td>{c.opens_count} opens · {c.visits_count} visits · {c.responses_count} replies</td>
                <td>{c.has_passcode ? 'Protected' : 'Open'}</td>
                <td><StatusBadge status={c.is_active ? 'active' : 'inactive'} /></td>
                <td>
                  <button
                    type="button"
                    className={`adm2-btn adm2-btn-sm ${c.is_active ? 'adm2-btn-danger' : ''}`}
                    onClick={() => onToggleCard(c)}
                  >
                    {c.is_active ? 'Deactivate' : 'Reactivate'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )}
    <PaginationBar pagination={pagination} onPageChange={(page) => onFilterChange({ page })} />
  </div>
);

export const ReportsSection: React.FC<{
  range: DateRangePreset;
  onRangeChange: (r: DateRangePreset) => void;
  onExportCsv: (dataset: 'orders' | 'customers' | 'template_sales' | 'coupons' | 'audit_logs') => Promise<void>;
}> = ({ range, onRangeChange, onExportCsv }) => {
  const [exporting, setExporting] = useState<string | null>(null);

  const datasets: { key: 'orders' | 'customers' | 'template_sales' | 'coupons' | 'audit_logs'; title: string; desc: string }[] = [
    { key: 'orders', title: 'Orders & Payments CSV', desc: 'Order IDs, payment IDs, coupons, discounts, status, and UTC timestamps' },
    { key: 'customers', title: 'Customers CSV', desc: 'Customer directory with paid order count and lifetime INR spend' },
    { key: 'template_sales', title: 'Template Sales CSV', desc: 'Aggregated paid orders and revenue by template slug' },
    { key: 'coupons', title: 'Coupons CSV', desc: 'Active and inactive coupon rules and redemption counts' },
    { key: 'audit_logs', title: 'Admin Audit Logs CSV', desc: 'Authenticated admin actions with actor email, target, and IP' },
  ];

  return (
    <div className="adm2-panel">
      <div className="adm2-panel-head">
        <div>
          <h3 className="adm2-panel-title">Reports & CSV Exports</h3>
          <p className="adm2-panel-sub">Formula-injection-safe UTF-8 CSV exports audited in `admin_audit_logs`</p>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          {(['7d', '30d', '90d', 'all'] as DateRangePreset[]).map((r) => (
            <button
              key={r}
              type="button"
              className={`adm2-btn adm2-btn-sm ${range === r ? 'adm2-btn-primary' : ''}`}
              onClick={() => onRangeChange(r)}
            >
              {r === 'all' ? 'All' : r.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      <div className="adm2-grid-2">
        {datasets.map((d) => (
          <div key={d.key} className="adm2-panel" style={{ background: '#f8fafc', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 14 }}>{d.title}</div>
              <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{d.desc}</div>
            </div>
            <button
              type="button"
              className="adm2-btn adm2-btn-primary adm2-btn-sm"
              disabled={exporting === d.key}
              onClick={async () => {
                setExporting(d.key);
                try {
                  await onExportCsv(d.key);
                } finally {
                  setExporting(null);
                }
              }}
            >
              <Download size={14} /> {exporting === d.key ? 'Exporting…' : 'Export'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

export const EmailSection: React.FC<{
  emailLogs: EmailLogRow[];
  onSendEmail: (payload: { to: string; subject: string; message: string }) => Promise<void>;
}> = ({ emailLogs, onSendEmail }) => {
  const [to, setTo] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  return (
    <div className="adm2-grid-2">
      <div className="adm2-panel">
        <div className="adm2-panel-head">
          <div>
            <h3 className="adm2-panel-title">Send Transactional Email (SMTP)</h3>
            <p className="adm2-panel-sub">Dispatched via PHPMailer with audit logging</p>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="adm2-field">
            <label>Recipient Email</label>
            <input className="adm2-input" type="email" value={to} onChange={(e) => setTo(e.target.value)} placeholder="customer@example.com" />
          </div>
          <div className="adm2-field">
            <label>Subject</label>
            <input className="adm2-input" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Your SmoochPage update" />
          </div>
          <div className="adm2-field">
            <label>Message</label>
            <textarea className="adm2-textarea" rows={5} value={message} onChange={(e) => setMessage(e.target.value)} />
          </div>
          <button
            type="button"
            className="adm2-btn adm2-btn-primary"
            disabled={sending || !to.trim() || !subject.trim() || !message.trim()}
            onClick={async () => {
              setSending(true);
              try {
                await onSendEmail({ to: to.trim(), subject: subject.trim(), message: message.trim() });
                setTo('');
                setSubject('');
                setMessage('');
              } finally {
                setSending(false);
              }
            }}
          >
            <Send size={14} /> {sending ? 'Sending…' : 'Send Email'}
          </button>
        </div>
      </div>

      <div className="adm2-panel">
        <div className="adm2-panel-head">
          <h3 className="adm2-panel-title">Recent SMTP Email Logs</h3>
        </div>
        {emailLogs.length === 0 ? (
          <div style={{ fontSize: 13, color: '#64748b' }}>No email delivery logs recorded.</div>
        ) : (
          <div className="adm2-table-wrap">
            <table className="adm2-table">
              <thead>
                <tr>
                  <th>Recipient</th>
                  <th>Subject</th>
                  <th>Status</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {emailLogs.map((l) => (
                  <tr key={l.id}>
                    <td>{l.recipient_email}</td>
                    <td>{l.subject}</td>
                    <td><StatusBadge status={l.status} /></td>
                    <td>{formatTs(l.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export const SecuritySection: React.FC<{
  security: SecurityStatus | null;
  auditLogs: AuditLogRow[];
  pagination: PaginationMeta;
  loading: boolean;
  q: string;
  onFilterChange: (next: { q?: string; page?: number }) => void;
}> = ({ security, auditLogs, pagination, loading, q, onFilterChange }) => (
  <>
    {security && (
      <div className="adm2-kpi-grid">
        <div className="adm2-kpi-card">
          <div className="adm2-kpi-label">Firebase Auth <ShieldCheck size={14} color="#059669" /></div>
          <div className="adm2-kpi-value">{security.firebase_project_configured ? 'Active' : 'Missing'}</div>
          <div className="adm2-kpi-sub">{security.admin_users_count} MySQL admin account(s)</div>
        </div>
        <div className="adm2-kpi-card">
          <div className="adm2-kpi-label">Razorpay Mode</div>
          <div className="adm2-kpi-value" style={{ textTransform: 'uppercase' }}>{security.razorpay_mode}</div>
          <div className="adm2-kpi-sub">Webhook secret: {security.razorpay_webhook_configured ? 'Configured' : 'Missing'}</div>
        </div>
        <div className="adm2-kpi-card">
          <div className="adm2-kpi-label">SMTP Mailer</div>
          <div className="adm2-kpi-value">{security.smtp_configured ? 'Configured' : 'Missing'}</div>
          <div className="adm2-kpi-sub">PHPMailer authenticated SMTP</div>
        </div>
        <div className="adm2-kpi-card">
          <div className="adm2-kpi-label">Monetization Guards <ShieldAlert size={14} color="#d97706" /></div>
          <div className="adm2-kpi-value">{security.unconfigured_subscription_caps} NULL cap(s)</div>
          <div className="adm2-kpi-sub">Stacking: {security.coupon_subscription_stacking_enabled ? 'Enabled' : 'Disabled'}</div>
        </div>
      </div>
    )}

    <div className="adm2-panel">
      <div className="adm2-panel-head">
        <div>
          <h3 className="adm2-panel-title">Admin Audit Log</h3>
          <p className="adm2-panel-sub">Immutable record of administrative operations</p>
        </div>
      </div>
      <div className="adm2-toolbar">
        <input className="adm2-input" placeholder="Search action, target, admin email…" value={q} onChange={(e) => onFilterChange({ q: e.target.value, page: 1 })} />
      </div>
      {loading ? (
        <AdminSkeletonRows />
      ) : auditLogs.length === 0 ? (
        <div style={{ fontSize: 13, color: '#64748b' }}>No audit entries found.</div>
      ) : (
        <div className="adm2-table-wrap">
          <table className="adm2-table">
            <thead>
              <tr>
                <th>Action</th>
                <th>Target</th>
                <th>Admin</th>
                <th>IP</th>
                <th>Time</th>
              </tr>
            </thead>
            <tbody>
              {auditLogs.map((a) => (
                <tr key={a.id}>
                  <td><strong>{a.action}</strong></td>
                  <td>{a.target_type} <span className="adm2-mono">{a.target_id}</span></td>
                  <td>{a.admin_email || a.admin_user_id || '—'}</td>
                  <td className="adm2-mono">{a.ip_address}</td>
                  <td>{formatTs(a.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <PaginationBar pagination={pagination} onPageChange={(page) => onFilterChange({ page })} />
    </div>
  </>
);

export const SettingsSection: React.FC<{
  config: AdminConfig;
  saving: boolean;
  onChange: (next: AdminConfig) => void;
  onSave: () => Promise<void>;
}> = ({ config, saving, onChange, onSave }) => (
  <div className="adm2-panel">
    <div className="adm2-panel-head">
      <div>
        <h3 className="adm2-panel-title">Site Settings & Tracking</h3>
        <p className="adm2-panel-sub">Saved to MySQL `site_settings` with audit logging</p>
      </div>
      <button type="button" className="adm2-btn adm2-btn-primary" disabled={saving} onClick={onSave}>
        {saving ? 'Saving…' : 'Save Settings'}
      </button>
    </div>

    <div className="adm2-form-grid">
      <div className="adm2-field">
        <label>Announcement Banner</label>
        <input
          className="adm2-input"
          value={config.announcement}
          onChange={(e) => onChange({ ...config, announcement: e.target.value })}
          placeholder="Optional storefront banner text"
        />
      </div>
      <div className="adm2-field">
        <label>Support Email</label>
        <input
          className="adm2-input"
          value={config.supportEmail}
          onChange={(e) => onChange({ ...config, supportEmail: e.target.value })}
        />
      </div>
      <div className="adm2-field">
        <label>Meta Pixel ID</label>
        <input
          className="adm2-input"
          value={config.metaPixelId}
          onChange={(e) => onChange({ ...config, metaPixelId: e.target.value })}
        />
      </div>
      <div className="adm2-field">
        <label>Google Analytics 4 ID</label>
        <input
          className="adm2-input"
          value={config.ga4Id}
          onChange={(e) => onChange({ ...config, ga4Id: e.target.value })}
        />
      </div>
      <div className="adm2-field">
        <label>Microsoft Clarity ID</label>
        <input
          className="adm2-input"
          value={config.clarityId}
          onChange={(e) => onChange({ ...config, clarityId: e.target.value })}
        />
      </div>
      <div className="adm2-field" style={{ display: 'flex', alignItems: 'flex-end' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
          <input
            type="checkbox"
            checked={config.maintenanceMode}
            onChange={(e) => onChange({ ...config, maintenanceMode: e.target.checked })}
          />
          Enable Maintenance Mode
        </label>
      </div>
    </div>
  </div>
);

/** Table-shaped loading placeholder: a header line and several shimmering rows. */
export const AdminSkeletonRows: React.FC<{ rows?: number }> = ({ rows = 6 }) => (
  <div className="adm2-skel-table" aria-busy="true" aria-label="Loading">
    {Array.from({ length: rows }, (_, i) => (
      <div key={i} className="adm2-skel-row">
        <div className="adm2-skeleton" style={{ width: '18%' }} />
        <div className="adm2-skeleton" style={{ width: '34%' }} />
        <div className="adm2-skeleton" style={{ width: '14%' }} />
        <div className="adm2-skeleton" style={{ width: '20%' }} />
      </div>
    ))}
  </div>
);
