import { DevicePreview } from '../../components/DevicePreview';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, apiRequest, getFreshIdToken } from '../../lib/api';
import { formatTs, StatusBadge } from './AdminDrawers';
import { AdminSkeletonRows } from './AdminSections';
import { PackageFrame } from '../../templates/packages/PackageFrame';
import { normalizePackageListing, type PackageListing } from '../../templates/packages/types';
import { PackageDemo, PackageDetails, PackageHeroMedia, PackageScreens } from '../../templates/packages/PackageProductSections';

interface PackageRow {
  id: string;
  template_id: string;
  slug: string;
  version: string;
  status: string;
  sha256: string;
  size_bytes: number;
  file_count: number;
  created_at: number;
  activated_at: number | null;
  catalog: { price_inr: number; mrp_inr: number; is_active: number } | null;
}
interface Report {
  ok: boolean;
  errors: string[];
  warnings: string[];
  checks: Record<string, string>;
}
interface PreviewUrls {
  builder: string;
  preview: string;
  recipient: string;
  thumbnail: string;
  gallery: { url: string; alt: string; caption: string; role: string; width: number; height: number }[];
  demo_video: string;
  demo_poster: string;
  audio: { kind: 'music' | 'sfx'; id: string; url: string; scenes: string[]; duration: number | null }[];
  demo_payload_url: string;
  qa_evidence: string[];
  listing: unknown;
}
interface Detail {
  package: PackageRow & { approved_by: string | null; approved_at: number | null; uploaded_by: string };
  report: Report | null;
  catalog: { slug: string; title: string; price_inr: number; mrp_inr: number; is_active: number } | null;
  versions: { id: string; version: string; status: string; created_at: number; activated_at: number | null }[];
  events: { id: string; action: string; actor_id: string; detail_json: string | null; created_at: number }[];
  preview: PreviewUrls | null;
  manifest: { template?: { name?: string } } | null;
}
interface PlatformStatus {
  import_enabled: boolean;
  storage_ok: boolean;
  runtime_isolated_origin: boolean;
  limits: { max_zip_mb: number; max_expanded_mb: number; max_files: number };
}

const API = '/api/template-packages.php';
type Tab = 'report' | 'product' | 'creator' | 'recipient' | 'assets' | 'history';

function errText(err: unknown): string {
  return err instanceof ApiError ? err.message : err instanceof Error ? err.message : 'Request failed';
}

const ReportView: React.FC<{ report: Report | null }> = ({ report }) => {
  if (!report) return <p className="adm2-panel-sub">No validation report.</p>;
  return (
    <div data-testid="package-report">
      <p style={{ fontWeight: 600, color: report.ok ? '#15803D' : '#B42318' }}>
        {report.ok ? 'All validation gates passed' : `Validation failed (${report.errors.length} problem${report.errors.length === 1 ? '' : 's'})`}
      </p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, margin: '8px 0 12px' }}>
        {Object.entries(report.checks).map(([k, v]) => (
          <span key={k} className="adm2-mono" style={{ padding: '3px 8px', borderRadius: 6, fontSize: 11.5, background: v === 'PASS' ? '#E7F6EC' : '#FDECEC', color: v === 'PASS' ? '#166534' : '#B42318' }}>
            {k.replace(/_/g, ' ')}: {v}
          </span>
        ))}
      </div>
      {report.errors.length > 0 && (
        <ul style={{ color: '#B42318', fontSize: 13, paddingLeft: 18 }}>
          {report.errors.slice(0, 40).map((e, i) => (
            <li key={i}>{e}</li>
          ))}
        </ul>
      )}
      {report.warnings.length > 0 && (
        <ul style={{ color: '#92400E', fontSize: 13, paddingLeft: 18 }}>
          {report.warnings.map((w, i) => (
            <li key={i}>{w}</li>
          ))}
        </ul>
      )}
    </div>
  );
};

/**
 * Admin Template Package Manager: upload → validation → product/creator/recipient previews → asset inspection
 * → approve → price & MRP → activate. Includes version history, disable (kill switch), rollback and audit.
 */
export const TemplatePackagesSection: React.FC = () => {
  const [status, setStatus] = useState<PlatformStatus | null>(null);
  const [rows, setRows] = useState<PackageRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadReport, setUploadReport] = useState<Report | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [tab, setTab] = useState<Tab>('report');
  const [busy, setBusy] = useState(false);
  const [price, setPrice] = useState('');
  const [mrp, setMrp] = useState('');
  const [creatorDraft, setCreatorDraft] = useState<Record<string, unknown> | null>(null);
  const [demoPayload, setDemoPayload] = useState<Record<string, unknown> | null>(null);
  const [recipientSource, setRecipientSource] = useState<'demo' | 'draft'>('demo');
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, l] = await Promise.all([
        apiRequest<PlatformStatus>(`${API}?action=status`),
        apiRequest<{ packages: PackageRow[] }>(`${API}?action=list`),
      ]);
      setStatus(s);
      setRows(l.packages ?? []);
    } catch (err) {
      setError(errText(err));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadDetail = useCallback(async (id: string) => {
    setBusy(true);
    try {
      const d = await apiRequest<Detail>(`${API}?action=detail&id=${encodeURIComponent(id)}`);
      setDetail(d);
      setPrice(d.catalog && d.catalog.price_inr > 0 ? String(d.catalog.price_inr) : '');
      setMrp(d.catalog && d.catalog.mrp_inr > 0 ? String(d.catalog.mrp_inr) : '');
      setCreatorDraft(null);
      setDemoPayload(null);
      if (d.preview?.demo_payload_url) {
        fetch(d.preview.demo_payload_url, { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : null))
          .then((j) => setDemoPayload(j && typeof j === 'object' ? (j as Record<string, unknown>) : null))
          .catch(() => setDemoPayload(null));
      }
    } catch (err) {
      setError(errText(err));
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    if (selected) void loadDetail(selected);
  }, [selected, loadDetail]);

  const upload = async () => {
    const file = fileRef.current?.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadReport(null);
    setError(null);
    try {
      const token = await getFreshIdToken(false);
      const form = new FormData();
      form.append('package', file, file.name);
      const res = await fetch(`${API}?action=upload`, { method: 'POST', headers: token ? { Authorization: `Bearer ${token}` } : {}, body: form });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; report?: Report; package_id?: string | null; duplicate?: boolean };
      if (data.report) setUploadReport(data.report);
      if (!res.ok || !data.ok) {
        setError(data.error || `Upload failed (${res.status})`);
      } else if (data.package_id) {
        setSelected(data.package_id);
        setTab('report');
      }
      if (fileRef.current) fileRef.current.value = '';
      await load();
    } catch (err) {
      setError(errText(err));
    } finally {
      setUploading(false);
    }
  };

  const act = async (action: string, body: Record<string, unknown>, confirmText?: string) => {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`${API}?action=${action}`, { method: 'POST', body });
      await load();
      if (selected) await loadDetail(selected);
    } catch (err) {
      setError(errText(err));
    } finally {
      setBusy(false);
    }
  };

  const p = detail?.package;
  const listing: PackageListing | undefined = detail?.preview ? normalizePackageListing(detail.preview.listing) : undefined;
  const canPreview = Boolean(detail?.preview && listing);
  const tabs: { id: Tab; label: string }[] = [
    { id: 'report', label: 'Validation' },
    { id: 'product', label: 'Product page' },
    { id: 'creator', label: 'Creator journey' },
    { id: 'recipient', label: 'Recipient' },
    { id: 'assets', label: 'Assets & audio' },
    { id: 'history', label: 'Versions & audit' },
  ];

  return (
    <div className="adm2-panel" data-testid="template-packages-section">
      <div className="adm2-panel-head">
        <div>
          <h3 className="adm2-panel-title">Template Packages</h3>
          <p className="adm2-panel-sub">
            Import versioned ZIP templates. Nothing goes live until you approve it, set the price and MRP, and activate it.
          </p>
        </div>
        <button type="button" className="adm2-btn adm2-btn-sm" onClick={() => void load()} disabled={loading}>
          Refresh
        </button>
      </div>

      {status && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12, fontSize: 12.5 }}>
          <StatusBadge status={status.import_enabled ? 'active' : 'inactive'} />
          <span>{status.import_enabled ? 'Importer enabled' : 'Importer switched off (fail-closed). Upload, approval and activation are blocked.'}</span>
          {!status.storage_ok && <span style={{ color: '#B42318' }}>Package storage is not writable.</span>}
          <span style={{ color: '#64748b' }}>
            Limits: ZIP {status.limits.max_zip_mb} MB, expanded {status.limits.max_expanded_mb} MB, {status.limits.max_files} files. Runtime origin:{' '}
            {status.runtime_isolated_origin ? 'dedicated' : 'shared host, sandboxed'}
          </span>
        </div>
      )}

      <div className="adm2-toolbar" style={{ alignItems: 'center' }}>
        <input ref={fileRef} type="file" accept=".zip,application/zip" aria-label="Template package ZIP" className="adm2-input" data-testid="package-upload-input" />
        <button type="button" className="adm2-btn adm2-btn-primary" onClick={() => void upload()} disabled={uploading || !status?.import_enabled} data-testid="package-upload-btn">
          {uploading ? 'Validating…' : 'Upload & validate'}
        </button>
      </div>
      {error && (
        <p role="alert" style={{ color: '#B42318', fontSize: 13 }}>
          {error}
        </p>
      )}
      {uploadReport && !uploadReport.ok && <ReportView report={uploadReport} />}

      {loading ? (
        <AdminSkeletonRows />
      ) : (
        <div className="adm2-table-wrap">
          <table className="adm2-table">
            <thead>
              <tr>
                <th>Template</th>
                <th>Version</th>
                <th>Status</th>
                <th>Price / MRP</th>
                <th>Uploaded</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={6} style={{ color: '#64748b' }}>
                    No packages imported yet.
                  </td>
                </tr>
              )}
              {rows.map((r) => (
                <tr key={r.id} style={selected === r.id ? { background: '#FFF5F7' } : undefined}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{r.template_id}</div>
                    <div className="adm2-mono" style={{ color: '#64748b' }}>
                      {r.sha256.slice(0, 12)} · {r.file_count} files · {(r.size_bytes / 1048576).toFixed(1)} MB
                    </div>
                  </td>
                  <td className="adm2-mono">{r.version}</td>
                  <td>
                    <StatusBadge status={r.status} />
                  </td>
                  <td>{r.catalog && r.catalog.price_inr > 0 ? `₹${r.catalog.price_inr} / ₹${r.catalog.mrp_inr}` : 'Not set'}</td>
                  <td>{formatTs(r.created_at)}</td>
                  <td>
                    <button type="button" className="adm2-btn adm2-btn-sm" onClick={() => setSelected(r.id)}>
                      Review
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {p && detail && (
        <div style={{ marginTop: 18, borderTop: '1px solid #e2e8f0', paddingTop: 14 }} data-testid="package-detail">
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
            <div>
              <h4 style={{ margin: 0 }}>
                {detail.manifest?.template?.name || p.template_id} <span className="adm2-mono">v{p.version}</span> <StatusBadge status={p.status} />
              </h4>
              <div className="adm2-mono" style={{ color: '#64748b', fontSize: 12 }}>
                sha256 {p.sha256} · slug /{p.slug}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {p.status === 'validated' && (
                <>
                  <button type="button" className="adm2-btn adm2-btn-primary" disabled={busy} onClick={() => void act('approve', { id: p.id }, 'Approve this version after reviewing the previews?')} data-testid="package-approve">
                    Approve
                  </button>
                  <button type="button" className="adm2-btn adm2-btn-danger" disabled={busy} onClick={() => void act('reject', { id: p.id }, 'Reject and delete the stored files of this version?')}>
                    Reject
                  </button>
                </>
              )}
              {(p.status === 'approved' || p.status === 'retired' || (p.status === 'disabled' && p.approved_at)) && (
                <button
                  type="button"
                  className="adm2-btn adm2-btn-primary"
                  disabled={busy}
                  data-testid="package-activate"
                  onClick={() =>
                    void act(
                      p.status === 'retired' ? 'rollback' : 'activate',
                      { id: p.id },
                      p.status === 'retired' ? `Roll back the live product to v${p.version}?` : `Publish v${p.version} to customers now?`
                    )
                  }
                >
                  {p.status === 'retired' ? 'Roll back to this version' : 'Activate & publish'}
                </button>
              )}
              {(p.status === 'active' || p.status === 'retired' || p.status === 'approved') && (
                <button type="button" className="adm2-btn adm2-btn-danger" disabled={busy} onClick={() => void act('disable', { id: p.id }, `Disable v${p.version}? Customers will no longer see it.`)} data-testid="package-disable">
                  Disable
                </button>
              )}
            </div>
          </div>

          {p.status !== 'rejected' && (
            <form
              className="adm2-toolbar"
              style={{ marginTop: 10, alignItems: 'center' }}
              onSubmit={(e) => {
                e.preventDefault();
                void act('set_pricing', { slug: p.slug, price_inr: Number(price), mrp_inr: Number(mrp) });
              }}
            >
              <label style={{ fontSize: 13 }}>
                Price ₹{' '}
                <input className="adm2-input" style={{ width: 90 }} inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, ''))} data-testid="package-price" />
              </label>
              <label style={{ fontSize: 13 }}>
                MRP ₹{' '}
                <input className="adm2-input" style={{ width: 90 }} inputMode="numeric" value={mrp} onChange={(e) => setMrp(e.target.value.replace(/\D/g, ''))} data-testid="package-mrp" />
              </label>
              <button type="submit" className="adm2-btn" disabled={busy || !price || !mrp} data-testid="package-save-price">
                Save price
              </button>
              <span style={{ fontSize: 12, color: '#64748b' }}>
                Price comes only from here. Coupons and subscription discounts apply as for any template.
              </span>
            </form>
          )}

          <div role="tablist" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '14px 0' }}>
            {tabs.map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                type="button"
                className={`adm2-btn adm2-btn-sm ${tab === t.id ? 'adm2-btn-primary' : ''}`}
                onClick={() => setTab(t.id)}
                disabled={t.id !== 'report' && t.id !== 'history' && !canPreview}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'report' && <ReportView report={detail.report} />}

          {tab === 'product' && listing && (
            <div className="mohit-root" style={{ background: '#FAF6F3', padding: 16, borderRadius: 12 }} data-testid="package-product-preview">
              <div style={{ maxWidth: 420 }}>
                <PackageHeroMedia pkg={listing} />
              </div>
              <h2 className="m-editorial-h1" style={{ fontSize: 28 }}>{detail.catalog?.title || p.template_id}</h2>
              <p className="m-panel-lead">{listing.short_description}</p>
              <PackageDetails pkg={listing} bestFor={[]} />
              <h3 className="m-editorial-h2">Inside Screenshots</h3>
              <PackageScreens pkg={listing} />
              <h3 className="m-editorial-h2">Demo</h3>
              <PackageDemo pkg={listing} title={p.template_id} />
              <p className="adm2-panel-sub" style={{ marginTop: 12 }}>
                Reviews and ratings on the live page come only from approved customer reviews.
              </p>
            </div>
          )}

          {tab === 'creator' && detail.preview && (
            <div style={{ display: 'grid', gap: 10 }}>
              <p className="adm2-panel-sub">
                Runs the real builder in the sandbox. Photo uploads go through host storage; nothing is published from here.
              </p>
              <DevicePreview>
              <PackageFrame
                key={`creator-${p.id}`}
                entry={detail.preview.builder}
                templateId={p.template_id}
                mode="builder"
                title="Creator journey preview"
                payload={creatorDraft}
                onDraft={async (d) => {
                  setCreatorDraft(d);
                  return true;
                }}
                onUpload={async (file, field) => {
                  const token = await getFreshIdToken(false);
                  const form = new FormData();
                  form.append('template_id', p.template_id);
                  if (field) form.append('field', field);
                  form.append('file', file, 'photo');
                  const res = await fetch('/api/template-media.php?action=upload', { method: 'POST', headers: token ? { Authorization: `Bearer ${token}` } : {}, body: form });
                  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; url?: string; error?: string };
                  return res.ok && data.url ? { ok: true, url: data.url } : { ok: false, error: data.error || 'Upload failed' };
                }}
                onPublish={async (d) => {
                  setCreatorDraft(d);
                  setRecipientSource('draft');
                  setTab('recipient');
                  return { ok: false, code: 'admin_preview', error: 'Preview only: publishing is disabled in the admin preview.' };
                }}
                style={{ width: '100%', height: '100%' }}
              />
              </DevicePreview>
            </div>
          )}

          {tab === 'recipient' && detail.preview && (
            <div style={{ display: 'grid', gap: 10 }}>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <button type="button" className={`adm2-btn adm2-btn-sm ${recipientSource === 'demo' ? 'adm2-btn-primary' : ''}`} onClick={() => setRecipientSource('demo')}>
                  Synthetic demo data
                </button>
                <button
                  type="button"
                  className={`adm2-btn adm2-btn-sm ${recipientSource === 'draft' ? 'adm2-btn-primary' : ''}`}
                  onClick={() => setRecipientSource('draft')}
                  disabled={!creatorDraft}
                >
                  Current creator draft
                </button>
              </div>
              <DevicePreview>
              <PackageFrame
                key={`recipient-${p.id}-${recipientSource}`}
                entry={detail.preview.recipient}
                templateId={p.template_id}
                mode="recipient"
                title="Recipient experience preview"
                payload={recipientSource === 'draft' ? creatorDraft : demoPayload}
                style={{ width: '100%', height: '100%' }}
              />
              </DevicePreview>
            </div>
          )}

          {tab === 'assets' && detail.preview && (
            <div style={{ display: 'grid', gap: 16 }} data-testid="package-assets">
              <div>
                <h5 style={{ margin: '0 0 6px' }}>Thumbnail (product card)</h5>
                <img src={detail.preview.thumbnail} alt="Package thumbnail" style={{ maxWidth: 420, width: '100%', borderRadius: 10, border: '1px solid #e2e8f0' }} />
              </div>
              <div>
                <h5 style={{ margin: '0 0 6px' }}>Gallery ({detail.preview.gallery.length} screenshots, in order)</h5>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 10 }}>
                  {detail.preview.gallery.map((g, i) => (
                    <figure key={g.url} style={{ margin: 0, fontSize: 11.5 }}>
                      <img src={g.url} alt={g.alt} style={{ width: '100%', borderRadius: 8, border: '1px solid #e2e8f0' }} />
                      <figcaption>
                        {i + 1}. {g.caption} <span style={{ color: '#64748b' }}>({g.width}×{g.height})</span>
                      </figcaption>
                    </figure>
                  ))}
                </div>
              </div>
              <div>
                <h5 style={{ margin: '0 0 6px' }}>Demo video and poster</h5>
                <video controls preload="metadata" poster={detail.preview.demo_poster} style={{ width: 260, borderRadius: 10, background: '#000' }} data-testid="package-asset-video">
                  <source src={detail.preview.demo_video} type="video/mp4" />
                </video>
              </div>
              <div>
                <h5 style={{ margin: '0 0 6px' }}>Audio ({detail.preview.audio.length} files)</h5>
                <table className="adm2-table">
                  <tbody>
                    {detail.preview.audio.map((a) => (
                      <tr key={a.id}>
                        <td>
                          <StatusBadge status={a.kind === 'music' ? 'active' : 'free'} /> {a.kind === 'music' ? 'Music' : 'SFX'}
                        </td>
                        <td className="adm2-mono">{a.id}</td>
                        <td style={{ fontSize: 12 }}>{a.scenes.join(', ')}</td>
                        <td>
                          <audio controls preload="none" src={a.url} style={{ height: 32 }} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'history' && (
            <div style={{ display: 'grid', gap: 14 }}>
              <table className="adm2-table">
                <thead>
                  <tr>
                    <th>Version</th>
                    <th>Status</th>
                    <th>Imported</th>
                    <th>Activated</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.versions.map((v) => (
                    <tr key={v.id}>
                      <td>
                        <button type="button" className="adm2-btn adm2-btn-sm" onClick={() => setSelected(v.id)}>
                          v{v.version}
                        </button>
                      </td>
                      <td>
                        <StatusBadge status={v.status} />
                      </td>
                      <td>{formatTs(v.created_at)}</td>
                      <td>{v.activated_at ? formatTs(v.activated_at) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <table className="adm2-table" data-testid="package-audit">
                <thead>
                  <tr>
                    <th>When</th>
                    <th>Action</th>
                    <th>By</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.events.map((e) => (
                    <tr key={e.id}>
                      <td>{formatTs(e.created_at)}</td>
                      <td>{e.action.replace(/_/g, ' ')}</td>
                      <td className="adm2-mono">{e.actor_id}</td>
                      <td className="adm2-mono" style={{ fontSize: 11, maxWidth: 360, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {e.detail_json ?? ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
