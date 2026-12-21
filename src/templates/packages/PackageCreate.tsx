import { GuestMedia } from './guestMedia';
import { useAuth } from '../../lib/auth';
import { MohitAuthModal } from '../../mohit/components/MohitAuthModal';
import { stage } from '../../utils/funnel';
import { DevicePreview } from '../../components/DevicePreview';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Check, Copy } from 'lucide-react';
import { ApiError, apiRequest, getFreshIdToken } from '../../lib/api';
import { ProUpgradeModal } from '../../components/ProUpgradeModal';
import { refreshUserEntitlements } from '../../utils/payment';
import { templatePath } from '../../routes';
import type { MohitProduct } from '../../mohit/data/catalog';
import { PackageFrame, type PublishResult, type UploadResult } from './PackageFrame';

type Draft = Record<string, unknown>;

/**
 * Host-orchestrated creation flow for an imported template package: the package renders its own builder UI;
 * SmoochPage owns the server draft, photo uploads, checkout, ownership and publishing.
 */
export const PackageCreate: React.FC<{ product: MohitProduct }> = ({ product }) => {
  const { user } = useAuth();
  const [guest] = useState(() => user ? null : new GuestMedia());
  const [login, setLogin] = useState(false);
  const touched = useRef(false);
  const previousDraft = useRef<string | null>(null);
  const pkg = product.pkg!;
  const templateId = pkg.template_id;
  const [draft, setDraft] = useState<Draft | null | undefined>(guest ? null : undefined);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [publishedUrl, setPublishedUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const pendingPublish = useRef<Draft | null>(null);
  const pendingLoginPublish = useRef<Draft | null>(null);
  const publishingRef = useRef(false);
  const paidUnlockRef = useRef(false);

  useEffect(() => {
    if (guest) return;
    let cancelled = false;
    apiRequest<{ draft?: { payload?: Draft } | null }>(`/api/template-drafts.php?template_id=${encodeURIComponent(templateId)}`, { auth: true })
      .then((res) => !cancelled && setDraft(res.draft?.payload ?? null))
      .catch(() => !cancelled && setDraft(null));
    return () => {
      cancelled = true;
    };
  }, [templateId, guest]);

  const onDraft = useCallback(
    async (payload: Draft) => {
      // Some packages send an initial autosave before the visitor types.
      const snapshot = JSON.stringify(payload);
      if (!touched.current && previousDraft.current !== null && previousDraft.current !== snapshot) {
        touched.current = true;
        stage('personalization_started');
      }
      previousDraft.current = snapshot;
      // A guest session stays tab-local after sign-in. Never replace a pre-existing cloud draft.
      if (guest) return true;
      try {
        await apiRequest('/api/template-drafts.php?action=save', { method: 'POST', auth: true, body: { template_id: templateId, payload } });
        return true;
      } catch {
        return false;
      }
    },
    [templateId, guest]
  );

  const onUpload = useCallback(
    async (file: Blob, field?: string): Promise<UploadResult> => {
      const token = await getFreshIdToken(false);
      if (!token) return { ok: false, error: 'Please sign in again to upload photos.' };
      const form = new FormData();
      form.append('template_id', templateId);
      if (field) form.append('field', field);
      const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
      form.append('file', file, `photo.${ext}`);
      try {
        const res = await fetch('/api/template-media.php?action=upload', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: form });
        const data = (await res.json().catch(() => ({}))) as { ok?: boolean; url?: string; error?: string };
        if (res.ok && data.ok && typeof data.url === 'string') return { ok: true, url: data.url };
        return { ok: false, error: data.error || 'Upload failed. Please try another photo.' };
      } catch {
        return { ok: false, error: 'Upload failed. Check your connection and try again.' };
      }
    },
    [templateId]
  );

  const onDeleteMedia = useCallback(async (url: string) => {
    if (guest) return;
    await apiRequest('/api/template-media.php?action=delete', { method: 'POST', auth: true, body: { url } }).catch(() => undefined);
  }, [guest]);

  const publish = useCallback(
    async (payload: Draft): Promise<PublishResult> => {
      if (!user) {
        pendingLoginPublish.current = payload;
        setLogin(true);
        return { ok: false, code: 'login_required', error: 'Sign in to publish your gift.' };
      }
      if (publishingRef.current) {
        return { ok: false, code: 'busy', error: 'Publishing already in progress.' };
      }
      publishingRef.current = true;
      setNotice(null);
      try {
        const resolved = guest ? await guest.resolve(payload, onUpload) : payload;
        const res = await apiRequest<{ ok?: boolean; id?: string }>('/api/card.php', {
          method: 'POST',
          auth: true,
          body: { k: product.templateKey, d: resolved },
        });
        if (!res.ok || !res.id) return { ok: false, error: 'Could not publish. Please try again.' };
        const url = `${window.location.origin}/${product.templateKey}/#c=${res.id}`;
        stage('published');
        setPublishedUrl(url);
        pendingPublish.current = null;
        pendingLoginPublish.current = null;
        void refreshUserEntitlements();
        if (!guest) void apiRequest('/api/template-drafts.php?action=delete', { method: 'POST', auth: true, body: { template_id: templateId } }).catch(() => undefined);
        return { ok: true, url };
      } catch (err) {
        if (err instanceof ApiError && (err.status === 402 || err.code === 'template_purchase_required' || err.code === 'no_credits')) {
          paidUnlockRef.current = false;
          pendingPublish.current = payload;
          setCheckoutOpen(true);
          return { ok: false, code: 'purchase_required', error: 'Complete checkout to publish your surprise.' };
        }
        const message = err instanceof ApiError ? err.message : 'Could not publish. Please try again.';
        setNotice(message);
        return { ok: false, code: err instanceof ApiError ? err.code : 'error', error: message };
      } finally {
        publishingRef.current = false;
      }
    },
    [product.templateKey, templateId, user, guest, onUpload]
  );

  useEffect(() => {
    if (user && pendingLoginPublish.current) {
      const p = pendingLoginPublish.current;
      pendingLoginPublish.current = null;
      void refreshUserEntitlements().then(() => {
        void publish(p);
      });
    }
  }, [user, publish]);

  const copy = async () => {
    if (!publishedUrl) return;
    try {
      await navigator.clipboard.writeText(publishedUrl);
      stage('link_copied');
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="mohit-root" style={{ minHeight: '100dvh', height: '100dvh', display: 'flex', flexDirection: 'column', background: '#FAF6F3' }}>
      <header className="m-demo-banner">
        <Link to={templatePath(product.slug)} className="m-demo-back">
          <ArrowLeft size={15} />
          <span>Back</span>
        </Link>
        <h1 style={{ fontSize: 14, margin: 0, fontWeight: 600 }}>{product.title}</h1>
        <span style={{ fontSize: 12, color: 'var(--m-mute)' }}>{guest ? 'Draft in this tab' : 'Saves automatically'}</span>
      </header>

      {notice && (
        <p role="alert" style={{ margin: '8px auto 0', maxWidth: 420, color: '#B42318', fontSize: 13, textAlign: 'center' }}>
          {notice}
        </p>
      )}

      <main style={{ flex: 1, minHeight: 0, display: 'flex', justifyContent: 'center', padding: '10px 10px 14px' }}>
        {draft === undefined ? (
          <div className="m-skeleton" style={{ width: '100%', maxWidth: 520, borderRadius: 20 }} aria-label="Loading your draft" />
        ) : publishedUrl ? (
          <section className="m-auth-card" style={{ maxWidth: 440, width: '100%', alignSelf: 'center', padding: 26, background: '#fff', textAlign: 'center' }} data-testid="package-published">
            <div aria-hidden="true" style={{ width: 44, height: 44, borderRadius: 22, background: '#E7F6EC', display: 'grid', placeItems: 'center', margin: '0 auto 10px' }}>
              <Check size={22} color="#15803D" />
            </div>
            <h2 className="m-editorial-h2" style={{ marginTop: 0 }}>Your surprise is ready</h2>
            <p className="m-panel-lead">Send this private link. It opens straight into the experience.</p>
            <input readOnly value={publishedUrl} aria-label="Share link" className="m-auth-input" style={{ width: '100%', margin: '10px 0' }} onFocus={(e) => e.target.select()} />
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button type="button" className="m-crimson-btn" onClick={copy} style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                <Copy size={14} /> {copied ? 'Copied' : 'Copy link'}
              </button>
              <a className="m-outline-pill" href={`https://wa.me/?text=${encodeURIComponent(publishedUrl)}`} target="_blank" rel="noopener noreferrer">
                Share on WhatsApp
              </a>
              <a className="m-outline-pill" href={publishedUrl} target="_blank" rel="noopener noreferrer">
                Open it
              </a>
            </div>
          </section>
        ) : (
          <DevicePreview fill>
          <PackageFrame
            entry={pkg.entry}
            templateId={templateId}
            mode="builder"
            title={`Create ${product.title}`}
            payload={draft}
            onDraft={onDraft}
            onUpload={guest ? (file, field) => guest.add(file, field) : onUpload}
            onDeleteMedia={onDeleteMedia}
            onPublish={publish}
            style={{width:'100%',height:'100%'}}
          />
          </DevicePreview>
        )}
      </main>

      <MohitAuthModal open={login} onClose={() => setLogin(false)} />
      <ProUpgradeModal
        open={checkoutOpen}
        templateSlug={product.slug}
        templateTitle={product.title}
        templatePriceInr={product.price}
        onClose={() => setCheckoutOpen(false)}
        onUnlocked={() => {
          paidUnlockRef.current = true;
          void refreshUserEntitlements();
        }}
        onContinue={() => {
          setCheckoutOpen(false);
          const p = pendingPublish.current;
          if (p) void publish(p);
        }}
      />
    </div>
  );
};
