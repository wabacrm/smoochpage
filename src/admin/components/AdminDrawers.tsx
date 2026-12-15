import React, { useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import type {
  CouponRow,
  CustomerDetailResponse,
  OrderDetailResponse,
  TemplateRow,
} from '../types';

export function formatInr(val?: number | null): string {
  if (val === null || val === undefined) return '—';
  return `₹${Number(val).toLocaleString('en-IN')}`;
}

export function formatTs(ts?: number | null): string {
  if (!ts) return '—';
  return new Date(ts * 1000).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const s = (status || '').toLowerCase();
  let cls = 'adm2-badge';
  if (['paid', 'active', 'approved', 'sent', 'resolved', 'consumed', 'test'].includes(s)) {
    cls += ' adm2-badge-success';
  } else if (['pending', 'created', 'refund_pending', 'refund_processing', 'queued', 'reserved'].includes(s)) {
    cls += ' adm2-badge-warn';
  } else if (['failed', 'refunded', 'revoked', 'rejected', 'reconciliation_required', 'refund_failed', 'expired', 'live'].includes(s)) {
    cls += ' adm2-badge-danger';
  } else if (s === 'admin') {
    cls += ' adm2-badge-primary';
  }
  return <span className={cls}>{status.replace(/_/g, ' ')}</span>;
};

export const ConfirmActionModal: React.FC<{
  title: string;
  description: string;
  confirmLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ title, description, confirmLabel = 'Confirm', danger = false, busy = false, onConfirm, onCancel }) => (
  <div className="adm2-backdrop adm2-backdrop-center" role="dialog" aria-modal="true">
    <div className="adm2-modal" style={{ maxWidth: 420 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <AlertTriangle size={20} color={danger ? '#dc2626' : '#d97706'} />
        <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>{title}</h3>
      </div>
      <p style={{ margin: 0, fontSize: 13, color: '#475569', lineHeight: 1.5 }}>{description}</p>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
        <button type="button" className="adm2-btn" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
        <button
          type="button"
          className={`adm2-btn ${danger ? 'adm2-btn-danger' : 'adm2-btn-primary'}`}
          onClick={onConfirm}
          disabled={busy}
        >
          {busy ? 'Working…' : confirmLabel}
        </button>
      </div>
    </div>
  </div>
);

export const CustomerDetailDrawer: React.FC<{
  detail: CustomerDetailResponse | null;
  loading: boolean;
  currentAdminId?: string;
  onClose: () => void;
  onUpdateCustomer: (payload: { id: string; name: string; role: string }) => Promise<void>;
}> = ({ detail, loading, currentAdminId, onClose, onUpdateCustomer }) => {
  const [name, setName] = useState(detail?.customer.name || '');
  const [role, setRole] = useState(detail?.customer.role || 'customer');
  const [saving, setSaving] = useState(false);

  React.useEffect(() => {
    if (detail) {
      setName(detail.customer.name);
      setRole(detail.customer.role);
    }
  }, [detail]);

  const isSelf = detail?.customer.id === currentAdminId;

  return (
    <div className="adm2-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="adm2-drawer" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>Customer Detail</h3>
            <div className="adm2-mono" style={{ color: '#64748b' }}>{detail?.customer.id || ''}</div>
          </div>
          <button type="button" className="adm2-btn adm2-btn-sm" onClick={onClose} aria-label="Close drawer">
            <X size={16} />
          </button>
        </div>

        {loading || !detail ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="adm2-skeleton" style={{ height: 24, width: '60%' }} />
            <div className="adm2-skeleton" style={{ height: 80 }} />
            <div className="adm2-skeleton" style={{ height: 120 }} />
          </div>
        ) : (
          <>
            <div className="adm2-panel" style={{ background: '#f8fafc' }}>
              <div className="adm2-form-grid">
                <div className="adm2-field">
                  <label>Name</label>
                  <input className="adm2-input" value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <div className="adm2-field">
                  <label>Role {isSelf ? '(Your Account)' : ''}</label>
                  <select
                    className="adm2-select"
                    value={role}
                    disabled={isSelf}
                    onChange={(e) => setRole(e.target.value)}
                  >
                    <option value="customer">Customer</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
              </div>
              <div style={{ marginTop: 10, fontSize: 12, color: '#475569', display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                <span>Email: <strong>{detail.customer.email}</strong></span>
                <span>Joined: {formatTs(detail.customer.created_at)}</span>
                <span>Last Login: {formatTs(detail.customer.last_login)}</span>
              </div>
              <div style={{ marginTop: 12, display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="adm2-btn adm2-btn-primary adm2-btn-sm"
                  disabled={saving || !name.trim()}
                  onClick={async () => {
                    setSaving(true);
                    try {
                      await onUpdateCustomer({ id: detail.customer.id, name: name.trim(), role });
                    } finally {
                      setSaving(false);
                    }
                  }}
                >
                  {saving ? 'Saving…' : 'Save Account Changes'}
                </button>
              </div>
            </div>

            <div>
              <h4 style={{ margin: '0 0 8px', fontSize: 13, fontWeight: 700 }}>Orders ({detail.orders.length})</h4>
              {detail.orders.length === 0 ? (
                <div style={{ fontSize: 12, color: '#64748b' }}>No orders yet.</div>
              ) : (
                <div className="adm2-table-wrap">
                  <table className="adm2-table">
                    <thead>
                      <tr>
                        <th>Order ID</th>
                        <th>Item</th>
                        <th>Amount</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.orders.map((o) => (
                        <tr key={o.order_id}>
                          <td className="adm2-mono">{o.order_id}</td>
                          <td>{o.template_slug || o.plan}</td>
                          <td>{formatInr(o.amount_inr)}</td>
                          <td><StatusBadge status={o.status} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div>
              <h4 style={{ margin: '0 0 8px', fontSize: 13, fontWeight: 700 }}>
                Owned Templates ({detail.entitlements.length})
              </h4>
              {detail.entitlements.length === 0 ? (
                <div style={{ fontSize: 12, color: '#64748b' }}>No permanent template entitlements.</div>
              ) : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {detail.entitlements.map((e) => (
                    <span key={e.id} className="adm2-badge adm2-badge-primary">
                      {e.template_slug} ({e.status})
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 style={{ margin: '0 0 8px', fontSize: 13, fontWeight: 700 }}>
                Subscriptions ({detail.subscriptions.length}) & Cards ({detail.cards.length})
              </h4>
              {detail.subscriptions.map((s) => (
                <div key={s.id} style={{ fontSize: 12, padding: '6px 0', borderBottom: '1px solid #f1f5f9' }}>
                  <strong>{s.plan_code}</strong> — <StatusBadge status={s.status} /> · Redemptions {s.redemptions_used}/{s.monthly_redemption_limit}
                </div>
              ))}
              {detail.cards.slice(0, 6).map((c) => (
                <div key={c.id} style={{ fontSize: 12, padding: '6px 0', borderBottom: '1px solid #f1f5f9' }}>
                  <span className="adm2-mono">{c.id}</span> · {c.template_key} ({c.from_name} → {c.to_name}) · Opens: {c.opens_count}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export const OrderDetailModal: React.FC<{
  detail: OrderDetailResponse | null;
  loading: boolean;
  onClose: () => void;
  onRetryReconciliation: (recId: string) => Promise<void>;
}> = ({ detail, loading, onClose, onRetryReconciliation }) => {
  const [retrying, setRetrying] = useState(false);

  return (
    <div className="adm2-backdrop adm2-backdrop-center" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="adm2-modal" style={{ maxWidth: 640 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>Order & Payment Inspector</h3>
            <div className="adm2-mono" style={{ color: '#64748b' }}>{detail?.order.order_id || ''}</div>
          </div>
          <button type="button" className="adm2-btn adm2-btn-sm" onClick={onClose} aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        {loading || !detail ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="adm2-skeleton" style={{ height: 22, width: '50%' }} />
            <div className="adm2-skeleton" style={{ height: 90 }} />
          </div>
        ) : (
          <>
            <div className="adm2-form-grid" style={{ background: '#f8fafc', padding: 12, borderRadius: 10 }}>
              <div><strong>Status:</strong> <StatusBadge status={detail.order.status} /></div>
              <div><strong>Amount:</strong> {formatInr(detail.order.amount_inr)}</div>
              <div><strong>Customer:</strong> {detail.order.user_email || detail.customer?.email || '—'}</div>
              <div><strong>Payment ID:</strong> <span className="adm2-mono">{detail.order.payment_id || '—'}</span></div>
              <div><strong>Order Type:</strong> {detail.order.order_type || 'legacy_plan'}</div>
              <div><strong>Item / Plan:</strong> {detail.order.template_slug || detail.order.plan}</div>
              <div><strong>Coupon:</strong> {detail.order.coupon_code || '—'}</div>
              <div><strong>Created:</strong> {formatTs(detail.order.created_at)}</div>
            </div>

            {detail.order.failure_reason && (
              <div className="adm2-banner adm2-banner-error">
                Failure / Reconciliation note: {detail.order.failure_reason}
              </div>
            )}

            {detail.reconciliation && (
              <div className="adm2-banner adm2-banner-warn" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <strong>Reconciliation: <StatusBadge status={detail.reconciliation.status} /></strong>
                  {detail.reconciliation.status !== 'refunded' && detail.reconciliation.status !== 'resolved' && (
                    <button
                      type="button"
                      className="adm2-btn adm2-btn-sm adm2-btn-primary"
                      disabled={retrying}
                      onClick={async () => {
                        setRetrying(true);
                        try {
                          await onRetryReconciliation(detail.reconciliation!.id);
                        } finally {
                          setRetrying(false);
                        }
                      }}
                    >
                      {retrying ? 'Processing…' : 'Retry Reconciliation Refund'}
                    </button>
                  )}
                </div>
                <div style={{ fontSize: 12 }}>
                  Reason: {detail.reconciliation.reason} · Ref: <span className="adm2-mono">{detail.reconciliation.refund_reference}</span> · Attempts: {detail.reconciliation.attempt_count}
                </div>
              </div>
            )}

            <div>
              <h4 style={{ margin: '0 0 6px', fontSize: 13, fontWeight: 700 }}>
                Webhook Logs ({detail.webhooks.length})
              </h4>
              {detail.webhooks.length === 0 ? (
                <div style={{ fontSize: 12, color: '#64748b' }}>No webhook events recorded for this order.</div>
              ) : (
                <div className="adm2-table-wrap">
                  <table className="adm2-table">
                    <thead>
                      <tr>
                        <th>Event</th>
                        <th>Sig Valid</th>
                        <th>Status</th>
                        <th>Time</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.webhooks.map((w) => (
                        <tr key={w.id}>
                          <td className="adm2-mono">{w.event_type}</td>
                          <td>{w.signature_valid ? 'Yes' : 'No'}</td>
                          <td><StatusBadge status={w.processed_status} /></td>
                          <td>{formatTs(w.created_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export const TemplateEditorModal: React.FC<{
  template: TemplateRow;
  onClose: () => void;
  onSave: (payload: {
    slug: string;
    title: string;
    tagline: string;
    category: string;
    category_label: string;
    badge: string;
    price_inr: number;
    mrp_inr: number;
    sort_order: number;
    is_active: boolean;
    coming_soon: boolean;
  }) => Promise<void>;
}> = ({ template, onClose, onSave }) => {
  const isCanonicalFree = ['bday', 'sorry', 'thanks', 'cheer'].includes(template.template_key);
  const [title, setTitle] = useState(template.title);
  const [tagline, setTagline] = useState(template.tagline || '');
  const [category, setCategory] = useState(template.category || 'couple');
  const [categoryLabel, setCategoryLabel] = useState(template.category_label || 'Love Template');
  const [badge, setBadge] = useState(template.badge || '');
  const [priceInr, setPriceInr] = useState(String(template.price_inr));
  const [mrpInr, setMrpInr] = useState(String(template.mrp_inr ?? template.price_inr));
  const [sortOrder, setSortOrder] = useState(String(template.sort_order));
  const [isActive, setIsActive] = useState(template.is_active);
  const [comingSoon, setComingSoon] = useState(Boolean(template.coming_soon));
  const [saving, setSaving] = useState(false);

  return (
    <div className="adm2-backdrop adm2-backdrop-center" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="adm2-modal" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>Edit Template: {template.slug}</h3>
          <button type="button" className="adm2-btn adm2-btn-sm" onClick={onClose}><X size={16} /></button>
        </div>

        <div className="adm2-form-grid">
          <div className="adm2-field">
            <label>Title</label>
            <input className="adm2-input" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="adm2-field">
            <label>Badge</label>
            <input className="adm2-input" value={badge} onChange={(e) => setBadge(e.target.value)} placeholder="e.g. Bestseller" />
          </div>
          <div className="adm2-field">
            <label>Category</label>
            <input className="adm2-input" value={category} onChange={(e) => setCategory(e.target.value)} />
          </div>
          <div className="adm2-field">
            <label>Category Label</label>
            <input className="adm2-input" value={categoryLabel} onChange={(e) => setCategoryLabel(e.target.value)} />
          </div>
          <div className="adm2-field">
            <label>Price (INR) {isCanonicalFree ? '(Locked Free)' : ''}</label>
            <input
              type="number"
              className="adm2-input"
              value={priceInr}
              disabled={isCanonicalFree}
              onChange={(e) => setPriceInr(e.target.value)}
            />
          </div>
          <div className="adm2-field">
            <label>MRP (INR)</label>
            <input type="number" className="adm2-input" value={mrpInr} onChange={(e) => setMrpInr(e.target.value)} />
          </div>
          <div className="adm2-field">
            <label>Sort Order</label>
            <input type="number" className="adm2-input" value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} />
          </div>
          <div className="adm2-field" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', gap: 6 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, margin: 0 }}>
              <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
              Active in Storefront
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, margin: 0 }}>
              <input type="checkbox" checked={comingSoon} onChange={(e) => setComingSoon(e.target.checked)} />
              Coming Soon Flag
            </label>
          </div>
        </div>

        <div className="adm2-field">
          <label>Tagline</label>
          <textarea className="adm2-textarea" rows={2} value={tagline} onChange={(e) => setTagline(e.target.value)} />
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" className="adm2-btn" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="adm2-btn adm2-btn-primary"
            disabled={saving || !title.trim()}
            onClick={async () => {
              setSaving(true);
              try {
                await onSave({
                  slug: template.slug,
                  title: title.trim(),
                  tagline: tagline.trim(),
                  category: category.trim(),
                  category_label: categoryLabel.trim(),
                  badge: badge.trim(),
                  price_inr: Number(priceInr) || 0,
                  mrp_inr: Number(mrpInr) || 0,
                  sort_order: Number(sortOrder) || 0,
                  is_active: isActive,
                  coming_soon: comingSoon,
                });
              } finally {
                setSaving(false);
              }
            }}
          >
            {saving ? 'Saving…' : 'Save Template'}
          </button>
        </div>
      </div>
    </div>
  );
};

export const CouponEditorModal: React.FC<{
  coupon?: CouponRow | null;
  onClose: () => void;
  onSave: (payload: {
    code: string;
    discount_type: 'percent' | 'flat';
    discount_value: number;
    min_order_inr: number;
    max_uses: number | null;
    expires_at: number | null;
    is_active: boolean;
  }) => Promise<void>;
}> = ({ coupon, onClose, onSave }) => {
  const [code, setCode] = useState(coupon?.code || '');
  const [discountType, setDiscountType] = useState<'percent' | 'flat'>(coupon?.discount_type || 'percent');
  const [discountValue, setDiscountValue] = useState(String(coupon?.discount_value ?? 20));
  const [minOrderInr, setMinOrderInr] = useState(String(coupon?.min_order_inr ?? 0));
  const [maxUses, setMaxUses] = useState(coupon?.max_uses ? String(coupon.max_uses) : '');
  const [isActive, setIsActive] = useState(coupon ? coupon.is_active : true);
  const [saving, setSaving] = useState(false);

  return (
    <div className="adm2-backdrop adm2-backdrop-center" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="adm2-modal" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>{coupon ? `Edit Coupon ${coupon.code}` : 'Create Coupon'}</h3>
          <button type="button" className="adm2-btn adm2-btn-sm" onClick={onClose}><X size={16} /></button>
        </div>

        <div className="adm2-form-grid">
          <div className="adm2-field">
            <label>Coupon Code</label>
            <input
              className="adm2-input"
              value={code}
              disabled={Boolean(coupon)}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="LOVE20"
            />
          </div>
          <div className="adm2-field">
            <label>Discount Type</label>
            <select
              className="adm2-select"
              value={discountType}
              onChange={(e) => setDiscountType(e.target.value as 'percent' | 'flat')}
            >
              <option value="percent">Percentage (%)</option>
              <option value="flat">Flat Amount (₹)</option>
            </select>
          </div>
          <div className="adm2-field">
            <label>Value</label>
            <input type="number" className="adm2-input" value={discountValue} onChange={(e) => setDiscountValue(e.target.value)} />
          </div>
          <div className="adm2-field">
            <label>Min Order (INR)</label>
            <input type="number" className="adm2-input" value={minOrderInr} onChange={(e) => setMinOrderInr(e.target.value)} />
          </div>
          <div className="adm2-field">
            <label>Max Uses (blank = unlimited)</label>
            <input type="number" className="adm2-input" value={maxUses} onChange={(e) => setMaxUses(e.target.value)} />
          </div>
          <div className="adm2-field" style={{ display: 'flex', alignItems: 'flex-end' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, margin: 0 }}>
              <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
              Active Coupon
            </label>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" className="adm2-btn" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="adm2-btn adm2-btn-primary"
            disabled={saving || code.trim().length < 2}
            onClick={async () => {
              setSaving(true);
              try {
                await onSave({
                  code: code.trim().toUpperCase(),
                  discount_type: discountType,
                  discount_value: Math.max(1, Number(discountValue) || 10),
                  min_order_inr: Math.max(0, Number(minOrderInr) || 0),
                  max_uses: maxUses.trim() ? Math.max(1, Number(maxUses)) : null,
                  expires_at: coupon?.expires_at ?? null,
                  is_active: isActive,
                });
              } finally {
                setSaving(false);
              }
            }}
          >
            {saving ? 'Saving…' : 'Save Coupon'}
          </button>
        </div>
      </div>
    </div>
  );
};
