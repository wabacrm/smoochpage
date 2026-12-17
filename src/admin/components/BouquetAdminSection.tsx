import React, { useCallback, useEffect, useState } from 'react';
import { Eye, Lock, RefreshCw, Trash2, Volume2, RotateCcw } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { AdminSkeletonRows } from './AdminSections';
import { formatTs, StatusBadge } from './AdminDrawers';

interface AdminBouquetRow {
  id: string;
  user_id: string;
  recipient_slug: string | null;
  sender_name: string;
  recipient_name: string;
  piece_count: number;
  price_paise: number;
  custom_url_paise: number;
  pin_enabled: number;
  audio_url: string | null;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  payment_status: string;
  is_published: number;
  published_at: number | null;
  reconciliation_note: string | null;
  created_at: number;
  updated_at: number;
}

interface BouquetSummary {
  total_count: number;
  published_count: number;
  paid_revenue_paise: number;
  draft_count: number;
}

export const BouquetAdminSection: React.FC = () => {
  const [rows, setRows] = useState<AdminBouquetRow[]>([]);
  const [summary, setSummary] = useState<BouquetSummary>({
    total_count: 0,
    published_count: 0,
    paid_revenue_paise: 0,
    draft_count: 0,
  });
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setErr(null);
    try {
      const qs = new URLSearchParams({ action: 'bouquets', status });
      if (q.trim()) qs.set('q', q.trim());
      const res = await apiRequest<{
        ok: boolean;
        bouquets: AdminBouquetRow[];
        summary: BouquetSummary;
      }>(`/api/admin2.php?${qs.toString()}`);
      setRows(res.bouquets ?? []);
      if (res.summary) setSummary(res.summary);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to load bouquets');
    } finally {
      setLoading(false);
    }
  }, [q, status]);

  useEffect(() => {
    void load();
  }, [load]);

  const runAction = async (bouquetId: string, op: 'toggle_publish' | 'delete_audio' | 'mark_refunded') => {
    setBusyId(bouquetId);
    setNotice(null);
    setErr(null);
    try {
      await apiRequest('/api/admin2.php?action=bouquet_action', {
        method: 'POST',
        body: JSON.stringify({ bouquet_id: bouquetId, op }),
      });
      setNotice(`Action "${op}" completed for ${bouquetId}.`);
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Action failed');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="adm2-section">
      <div className="adm2-kpi-grid" style={{ marginBottom: 18 }}>
        <div className="adm2-kpi-card">
          <div className="adm2-kpi-label">Total Bouquets</div>
          <div className="adm2-kpi-value">{summary.total_count}</div>
        </div>
        <div className="adm2-kpi-card">
          <div className="adm2-kpi-label">Published Live</div>
          <div className="adm2-kpi-value">{summary.published_count}</div>
        </div>
        <div className="adm2-kpi-card">
          <div className="adm2-kpi-label">Paid Revenue</div>
          <div className="adm2-kpi-value">₹{(summary.paid_revenue_paise / 100).toFixed(0)}</div>
        </div>
        <div className="adm2-kpi-card">
          <div className="adm2-kpi-label">Draft / Pending</div>
          <div className="adm2-kpi-value">{summary.draft_count}</div>
        </div>
      </div>

      <div className="adm2-toolbar">
        <input
          type="search"
          className="adm2-input"
          placeholder="Search slug, sender, recipient, order ID..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select className="adm2-select" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="all">All statuses</option>
          <option value="paid">Paid</option>
          <option value="pending">Pending</option>
          <option value="draft">Draft</option>
          <option value="failed">Failed</option>
          <option value="refunded">Refunded</option>
        </select>
        <button type="button" className="adm2-btn" onClick={() => void load()} disabled={loading}>
          <RefreshCw size={14} className={loading ? 'adm2-spin' : undefined} /> {loading ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      {notice && <div className="adm2-alert adm2-alert-ok">{notice}</div>}
      {err && <div className="adm2-alert adm2-alert-err">{err}</div>}

      <div className="adm2-table-wrap">
        <table className="adm2-table">
          <thead>
            <tr>
              <th>Bouquet</th>
              <th>To / From</th>
              <th>Pieces & Price</th>
              <th>Status</th>
              <th>Features</th>
              <th>Updated</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && rows.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ padding: 12 }}>
                  <AdminSkeletonRows rows={5} />
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center', padding: 24 }}>
                  No 3D bouquets match this filter.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{r.id}</div>
                    {r.recipient_slug && (
                      <a
                        href={`/b/${r.recipient_slug}`}
                        target="_blank"
                        rel="noreferrer"
                        style={{ fontSize: 12, color: '#a31c44' }}
                      >
                        /b/{r.recipient_slug}
                      </a>
                    )}
                  </td>
                  <td>
                    <div>To: {r.recipient_name || '—'}</div>
                    <div style={{ fontSize: 12, color: '#6b7280' }}>From: {r.sender_name || '—'}</div>
                  </td>
                  <td>
                    <div>{r.piece_count} pcs</div>
                    <div style={{ fontSize: 12, fontWeight: 600 }}>₹{(r.price_paise / 100).toFixed(0)}</div>
                  </td>
                  <td>
                    <StatusBadge status={r.payment_status} />
                    <div style={{ fontSize: 11, marginTop: 4, color: r.is_published ? '#047857' : '#6b7280' }}>
                      {r.is_published ? 'Published' : 'Unpublished'}
                    </div>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', fontSize: 12 }}>
                      {r.pin_enabled ? (
                        <span title="PIN Protected">
                          <Lock size={13} /> PIN
                        </span>
                      ) : null}
                      {r.audio_url ? (
                        <span title="Audio attached">
                          <Volume2 size={13} /> Audio
                        </span>
                      ) : null}
                      {r.custom_url_paise > 0 ? <span>Custom URL</span> : null}
                    </div>
                  </td>
                  <td style={{ fontSize: 12 }}>{formatTs(r.updated_at)}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="adm2-btn adm2-btn-sm"
                        disabled={busyId === r.id}
                        onClick={() => void runAction(r.id, 'toggle_publish')}
                      >
                        <Eye size={13} /> {r.is_published ? 'Unpublish' : 'Publish'}
                      </button>
                      {r.audio_url && (
                        <button
                          type="button"
                          className="adm2-btn adm2-btn-sm"
                          disabled={busyId === r.id}
                          onClick={() => void runAction(r.id, 'delete_audio')}
                        >
                          <Trash2 size={13} /> Del Audio
                        </button>
                      )}
                      {r.payment_status !== 'refunded' && (
                        <button
                          type="button"
                          className="adm2-btn adm2-btn-sm"
                          disabled={busyId === r.id}
                          onClick={() => void runAction(r.id, 'mark_refunded')}
                        >
                          <RotateCcw size={13} /> Mark Refunded
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
