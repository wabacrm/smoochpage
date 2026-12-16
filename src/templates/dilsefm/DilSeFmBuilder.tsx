import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowLeft, Check, ChevronDown, ChevronUp, Copy, Lock, RotateCcw, Sparkles } from 'lucide-react';
import { ProUpgradeModal } from '../../components/ProUpgradeModal';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { MohitAuthModal } from '../../mohit/components/MohitAuthModal';
import { templatePath } from '../../routes';
import type { CardPayload } from '../../types/card';
import { generateShortId, saveCardAndBuildShareUrl } from '../../utils/codec';
import { refreshUserEntitlements, useEntitlements } from '../../utils/payment';
import { useTemplateDraft } from '../runtime';
import type { TemplateBuilderProps } from '../types';
import { DilSeFmExperience } from './DilSeFmExperience';
import {
  DILSEFM_DEFAULT_DATA,
  DILSEFM_THEMES,
  validateDilSeFmStep,
  type DilSeFmData,
  type DilSeFmTheme,
} from './manifest';
import './dilsefm.css';

export const DilSeFmBuilder: React.FC<TemplateBuilderProps> = ({
  manifest,
  productSlug,
  priceInr,
}) => {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const entitlements = useEntitlements();
  const [draft, setDraft, clearDraft] = useTemplateDraft<DilSeFmData>(manifest.id, DILSEFM_DEFAULT_DATA);
  const [openStep, setOpenStep] = useState<number>(1);
  const [previewDevice, setPreviewDevice] = useState<'phone' | 'desktop'>('phone');
  const [previewKey, setPreviewKey] = useState(0);
  const [stepError, setStepError] = useState<string | null>(null);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [publishedUrl, setPublishedUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const editCardId = searchParams.get('edit');

  useEffect(() => {
    if (!editCardId) return;
    let cancelled = false;
    apiRequest<{ ok?: boolean; card?: CardPayload }>(`/api/card.php?id=${encodeURIComponent(editCardId)}`, {
      auth: true,
    })
      .then((res) => {
        if (cancelled || !res.card?.dilsefm) return;
        const fm = res.card.dilsefm;
        setDraft({
          recipientName: res.card.t || 'Aanya',
          senderName: res.card.f || 'Aarav',
          rjName: fm.rjName || 'RJ Aarav',
          theme: fm.theme || 'pastel',
          stations: fm.stations?.length ? fm.stations : DILSEFM_DEFAULT_DATA.stations,
          secretMessage: fm.secretMessage || DILSEFM_DEFAULT_DATA.secretMessage,
          passcode: '',
          musicTrack: fm.musicTrack || 'lofi-radio',
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [editCardId, setDraft]);

  const canPublish =
    (entitlements.owned_templates ?? []).some(
      (t) => t.template_slug === productSlug || t.template_key === manifest.templateKey
    ) || entitlements.is_pro;

  const finalizePublish = async () => {
    setPublishError(null);
    for (const s of [1, 2, 3]) {
      const err = validateDilSeFmStep(s, draft);
      if (err) {
        setStepError(err);
        setOpenStep(s);
        return;
      }
    }
    setStepError(null);

    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    if (!canPublish) {
      setCheckoutOpen(true);
      return;
    }

    setPublishing(true);
    try {
      const payload: CardPayload = {
        k: 'dilsefm',
        t: draft.recipientName.trim(),
        f: draft.senderName.trim(),
        m: draft.secretMessage.trim(),
        s: 'b',
        i: generateShortId(),
        oc: 'Celebration',
        th: 'blush',
        lg: 'english',
        ...(draft.passcode.trim() ? { pc: draft.passcode.trim() } : {}),
        dilsefm: {
          rjName: draft.rjName.trim(),
          theme: draft.theme,
          stations: draft.stations,
          secretMessage: draft.secretMessage.trim(),
          musicTrack: draft.musicTrack,
        },
      };

      const res = await saveCardAndBuildShareUrl(payload, editCardId || undefined);
      if (!res.ok || !res.url) {
        setPublishError(!res.ok && res.error ? res.error : 'Could not publish Dil Se FM.');
        return;
      }
      setPublishedUrl(res.url);
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div style={{ minHeight: '100dvh', background: '#FAF7F5', color: '#1D223B' }}>
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 30,
          background: 'rgba(255,255,255,0.94)',
          backdropFilter: 'blur(10px)',
          borderBottom: '1px solid #EDE6EA',
          padding: '12px 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <Link
          to={templatePath(productSlug)}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#1D223B', textDecoration: 'none', fontWeight: 700, fontSize: 13.5 }}
        >
          <ArrowLeft size={16} /> Back
        </Link>
        <div style={{ fontWeight: 800, fontSize: 15 }}>Dil Se FM Dedication</div>
        <button
          type="button"
          onClick={finalizePublish}
          disabled={publishing}
          style={{
            background: '#E11D48',
            color: '#fff',
            border: 'none',
            borderRadius: 999,
            padding: '9px 18px',
            fontWeight: 700,
            fontSize: 13.5,
            cursor: 'pointer',
          }}
        >
          {publishing ? 'Publishing...' : canPublish ? 'Publish Gift' : `Unlock ₹${priceInr}`}
        </button>
      </header>

      <div
        style={{
          maxWidth: 1180,
          margin: '0 auto',
          padding: '20px 16px 48px',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: 24,
          alignItems: 'start',
        }}
      >
        <div style={{ display: 'grid', gap: 14 }}>
          {stepError && (
            <div style={{ background: '#FFF1F2', color: '#BE123C', padding: '10px 14px', borderRadius: 12, fontSize: 13.5, fontWeight: 600 }}>
              {stepError}
            </div>
          )}
          {publishError && (
            <div style={{ background: '#FFF1F2', color: '#BE123C', padding: '10px 14px', borderRadius: 12, fontSize: 13.5, fontWeight: 600 }}>
              {publishError}
            </div>
          )}

          {publishedUrl && (
            <div style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', borderRadius: 16, padding: 16, textAlign: 'center' }}>
              <div style={{ fontWeight: 800, color: '#065F46', marginBottom: 8 }}>Published! Share your Dil Se FM broadcast</div>
              <div style={{ display: 'inline-block', padding: 10, background: '#fff', borderRadius: 12, marginBottom: 10 }}>
                <QRCodeSVG value={publishedUrl} size={130} />
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(publishedUrl);
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 1800);
                  }}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 999, border: 'none', background: '#059669', color: '#fff', fontWeight: 700, cursor: 'pointer' }}
                >
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  {copied ? 'Copied' : 'Copy Link'}
                </button>
              </div>
            </div>
          )}

          <section style={{ background: '#fff', borderRadius: 18, border: '1px solid #EDE6EA', overflow: 'hidden' }}>
            <button
              type="button"
              onClick={() => setOpenStep(openStep === 1 ? 0 : 1)}
              style={{ width: '100%', padding: '14px 16px', background: 'transparent', border: 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 800, fontSize: 14.5, cursor: 'pointer' }}
            >
              <span>1. Listener, RJ &amp; Radio Mood</span>
              {openStep === 1 ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
            {openStep === 1 && (
              <div style={{ padding: '0 16px 16px', display: 'grid', gap: 12 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <input
                    type="text"
                    value={draft.recipientName}
                    placeholder="Listener name"
                    maxLength={40}
                    onChange={(e) => setDraft((p) => ({ ...p, recipientName: e.target.value }))}
                    style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid #CBD5E1', fontSize: 15 }}
                  />
                  <input
                    type="text"
                    value={draft.senderName}
                    placeholder="Your name"
                    maxLength={40}
                    onChange={(e) => setDraft((p) => ({ ...p, senderName: e.target.value }))}
                    style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid #CBD5E1', fontSize: 15 }}
                  />
                </div>
                <input
                  type="text"
                  value={draft.rjName}
                  placeholder="RJ Name (e.g. RJ Aarav)"
                  maxLength={40}
                  onChange={(e) => setDraft((p) => ({ ...p, rjName: e.target.value }))}
                  style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid #CBD5E1', fontSize: 15 }}
                />
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {(Object.keys(DILSEFM_THEMES) as DilSeFmTheme[]).map((k) => {
                    const t = DILSEFM_THEMES[k];
                    return (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setDraft((p) => ({ ...p, theme: k }))}
                        style={{
                          padding: '7px 12px',
                          borderRadius: 999,
                          border: draft.theme === k ? `2px solid ${t.accent}` : '1px solid #CBD5E1',
                          background: t.bg,
                          color: t.isDark ? '#fff' : '#1E1B4B',
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        {t.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          <section style={{ background: '#fff', borderRadius: 18, border: '1px solid #EDE6EA', overflow: 'hidden' }}>
            <button
              type="button"
              onClick={() => setOpenStep(openStep === 2 ? 0 : 2)}
              style={{ width: '100%', padding: '14px 16px', background: 'transparent', border: 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 800, fontSize: 14.5, cursor: 'pointer' }}
            >
              <span>2. 4 FM Station Dedications</span>
              {openStep === 2 ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
            {openStep === 2 && (
              <div style={{ padding: '0 16px 16px', display: 'grid', gap: 10 }}>
                {draft.stations.map((st, idx) => (
                  <div key={st.freq} style={{ border: '1px solid #F1E8EA', borderRadius: 12, padding: 10, display: 'grid', gap: 8 }}>
                    <input
                      type="text"
                      value={st.label}
                      maxLength={50}
                      onChange={(e) => {
                        const next = [...draft.stations];
                        next[idx] = { ...st, label: e.target.value };
                        setDraft((p) => ({ ...p, stations: next }));
                      }}
                      style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #CBD5E1', fontSize: 14, fontWeight: 700 }}
                    />
                    <input
                      type="text"
                      value={st.dedication}
                      maxLength={220}
                      onChange={(e) => {
                        const next = [...draft.stations];
                        next[idx] = { ...st, dedication: e.target.value };
                        setDraft((p) => ({ ...p, stations: next }));
                      }}
                      style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #CBD5E1', fontSize: 13.5 }}
                    />
                  </div>
                ))}
              </div>
            )}
          </section>

          <section style={{ background: '#fff', borderRadius: 18, border: '1px solid #EDE6EA', overflow: 'hidden' }}>
            <button
              type="button"
              onClick={() => setOpenStep(openStep === 3 ? 0 : 3)}
              style={{ width: '100%', padding: '14px 16px', background: 'transparent', border: 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 800, fontSize: 14.5, cursor: 'pointer' }}
            >
              <span>3. Secret Station 143.0 &amp; PIN</span>
              {openStep === 3 ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
            {openStep === 3 && (
              <div style={{ padding: '0 16px 16px', display: 'grid', gap: 10 }}>
                <textarea
                  rows={3}
                  value={draft.secretMessage}
                  placeholder="Secret 143.0 FM message"
                  maxLength={600}
                  onChange={(e) => setDraft((p) => ({ ...p, secretMessage: e.target.value }))}
                  style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid #CBD5E1', fontSize: 15 }}
                />
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600 }}>
                  <Lock size={14} /> Optional 4-digit PIN
                  <input
                    type="text"
                    value={draft.passcode}
                    maxLength={12}
                    placeholder="Optional"
                    onChange={(e) => setDraft((p) => ({ ...p, passcode: e.target.value }))}
                    style={{ marginLeft: 'auto', width: 120, padding: '8px 10px', borderRadius: 10, border: '1px solid #CBD5E1', fontSize: 14 }}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    clearDraft();
                    setPreviewKey((k) => k + 1);
                  }}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'transparent', border: 'none', color: '#64748B', fontSize: 12.5, cursor: 'pointer', justifySelf: 'start' }}
                >
                  <RotateCcw size={13} /> Reset defaults
                </button>
              </div>
            )}
          </section>
        </div>

        <div style={{ position: 'sticky', top: 76 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <span style={{ fontSize: 12.5, fontWeight: 700, color: '#64748B', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Sparkles size={14} color="#E11D48" /> Live Interactive Preview
            </span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                onClick={() => setPreviewDevice('phone')}
                style={{ padding: '5px 10px', borderRadius: 8, border: '1px solid #CBD5E1', background: previewDevice === 'phone' ? '#1D223B' : '#fff', color: previewDevice === 'phone' ? '#fff' : '#1D223B', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
              >
                Phone
              </button>
              <button
                type="button"
                onClick={() => setPreviewDevice('desktop')}
                style={{ padding: '5px 10px', borderRadius: 8, border: '1px solid #CBD5E1', background: previewDevice === 'desktop' ? '#1D223B' : '#fff', color: previewDevice === 'desktop' ? '#fff' : '#1D223B', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
              >
                Wide
              </button>
            </div>
          </div>

          <div
            style={{
              width: previewDevice === 'phone' ? 375 : '100%',
              maxWidth: '100%',
              height: 640,
              margin: '0 auto',
              borderRadius: 24,
              overflowY: 'auto',
              overflowX: 'hidden',
              border: '8px solid #1E1B4B',
              boxShadow: '0 24px 50px rgba(30, 27, 75, 0.2)',
            }}
          >
            <DilSeFmExperience
              key={previewKey}
              manifest={manifest}
              data={draft as unknown as Record<string, unknown>}
              mode="preview"
            />
          </div>
        </div>
      </div>

      <MohitAuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={() => {
          setAuthModalOpen(false);
          void refreshUserEntitlements();
        }}
      />

      <ProUpgradeModal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        onUnlocked={() => {
          setCheckoutOpen(false);
          void refreshUserEntitlements();
        }}
        templateSlug={productSlug}
        templateTitle="Dil Se FM Dedication"
      />
    </div>
  );
};
