import { DevicePreview } from '../../components/DevicePreview';
import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowLeft, Check, ChevronDown, ChevronUp, Copy, Lock, Plus, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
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
import { BoardExamExperience } from './BoardExamExperience';
import {
  BOARDEXAM_DEFAULT_DATA,
  BOARDEXAM_MUSIC_TRACKS,
  BOARDEXAM_STICKERS,
  validateBoardExamStep,
  type BoardExamDraftData,
  type BoardExamStickerId,
} from './manifest';
import './boardexam.css';

export const BoardExamBuilder: React.FC<TemplateBuilderProps> = ({
  manifest,
  productSlug,
  priceInr,
}) => {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const entitlements = useEntitlements();
  const [draft, setDraft, clearDraft] = useTemplateDraft<BoardExamDraftData>(manifest.id, BOARDEXAM_DEFAULT_DATA);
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

  // Restore saved creation when editing via ?cardId=
  const editCardId = searchParams.get('cardId');
  useEffect(() => {
    if (!editCardId) return;
    let cancelled = false;
    void apiRequest<{ ok?: boolean; payload?: CardPayload }>(`/api/card.php?id=${encodeURIComponent(editCardId)}`)
      .then((res) => {
        if (cancelled || !res?.ok || !res.payload?.boardexam) return;
        const be = res.payload.boardexam;
        setDraft({
          recipientName: res.payload.t || BOARDEXAM_DEFAULT_DATA.recipientName,
          senderName: res.payload.f || BOARDEXAM_DEFAULT_DATA.senderName,
          examTitle: be.examTitle,
          examYear: be.examYear,
          introNote: be.introNote,
          passcode: '',
          musicTrack: be.musicTrack,
          stickers: be.stickers as BoardExamStickerId[],
          questions: be.questions.map((q) => ({
            id: q.id,
            prompt: q.prompt,
            options: [
              q.options[0] ?? '',
              q.options[1] ?? '',
              q.options[2] ?? '',
              q.options[3] ?? '',
            ],
            correctIndex: q.correctIndex,
            dare: q.dare,
            sweetNote: q.sweetNote,
          })),
          certificateTitle: be.certificateTitle,
          passMessage: be.passMessage,
          hugTokenReward: be.hugTokenReward,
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

  const toggleSticker = (id: BoardExamStickerId) => {
    setDraft((prev) => {
      const exists = prev.stickers.includes(id);
      if (exists) {
        if (prev.stickers.length <= 1) return prev;
        return { ...prev, stickers: prev.stickers.filter((s) => s !== id) };
      }
      if (prev.stickers.length >= 4) {
        return { ...prev, stickers: [...prev.stickers.slice(1), id] };
      }
      return { ...prev, stickers: [...prev.stickers, id] };
    });
  };

  const addQuestion = () => {
    setDraft((prev) => {
      if (prev.questions.length >= 12) return prev;
      return {
        ...prev,
        questions: [
          ...prev.questions,
          {
            id: `q_${Date.now().toString(36)}`,
            prompt: '',
            options: ['Option A', 'Option B', 'Option C', 'Option D'],
            correctIndex: 0,
            dare: 'Give me a tight 10-second hug!',
            sweetNote: '+1 Hug Token! You nailed it.',
          },
        ],
      };
    });
  };

  const removeQuestion = (idx: number) => {
    setDraft((prev) => {
      if (prev.questions.length <= 3) return prev;
      return { ...prev, questions: prev.questions.filter((_, i) => i !== idx) };
    });
  };

  const finalizePublish = async () => {
    setPublishError(null);
    for (const s of [1, 2, 3]) {
      const err = validateBoardExamStep(s, draft);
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
        k: 'boardexam',
        t: draft.recipientName.trim(),
        f: draft.senderName.trim(),
        m: draft.introNote.trim() || draft.passMessage.trim(),
        s: 'b',
        i: generateShortId(),
        oc: 'Romance',
        th: 'blush',
        lg: 'english',
        ...(draft.passcode.trim() ? { pc: draft.passcode.trim() } : {}),
        boardexam: {
          examTitle: draft.examTitle.trim(),
          examYear: draft.examYear.trim() || '2026',
          introNote: draft.introNote.trim(),
          musicTrack: draft.musicTrack,
          stickers: draft.stickers,
          questions: draft.questions.map((q) => ({
            id: q.id,
            prompt: q.prompt.trim(),
            options: q.options.map((o) => o.trim()).filter(Boolean),
            correctIndex: Math.min(q.correctIndex, Math.max(0, q.options.filter((o) => o.trim()).length - 1)),
            dare: q.dare.trim(),
            sweetNote: q.sweetNote.trim(),
          })),
          certificateTitle: draft.certificateTitle.trim(),
          passMessage: draft.passMessage.trim(),
          hugTokenReward: draft.hugTokenReward.trim(),
        },
      };

      const res = await saveCardAndBuildShareUrl(payload);
      if (!res.ok) {
        if ((res.code as string) === 'template_purchase_required' || res.code === 'no_credits') {
          setCheckoutOpen(true);
          return;
        }
        setPublishError(res.error);
        return;
      }
      setPublishedUrl(res.url);
      void refreshUserEntitlements();
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="be-builder-shell" data-testid="boardexam-builder">
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 20,
          background: 'rgba(255,255,255,0.95)',
          backdropFilter: 'blur(10px)',
          borderBottom: '1px solid rgba(29,34,59,0.1)',
          padding: '12px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Link to={templatePath(productSlug)} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#1D223B', fontWeight: 700, fontSize: 13.5, textDecoration: 'none' }}>
            <ArrowLeft size={16} />
            <span>Details</span>
          </Link>
          <span style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 20, fontWeight: 700 }}>
            {manifest.name}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button
            type="button"
            onClick={() => {
              clearDraft();
              setPreviewKey((k) => k + 1);
            }}
            style={{ background: 'transparent', border: '1px solid rgba(29,34,59,0.18)', borderRadius: 999, padding: '8px 14px', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}
          >
            Reset Defaults
          </button>
          <button
            type="button"
            className="be-cta-btn"
            disabled={publishing}
            data-testid="be-publish-btn"
            onClick={() => void finalizePublish()}
          >
            <Sparkles size={15} />
            <span>
              {publishing
                ? 'Publishing…'
                : canPublish
                  ? 'Publish Board Exam →'
                  : `Create & Unlock (₹${priceInr}) →`}
            </span>
          </button>
        </div>
      </header>

      <div className="be-builder-grid">
        <div>
          {stepError && (
            <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', color: '#991B1B', borderRadius: 12, padding: '10px 14px', fontSize: 13, marginBottom: 12 }}>
              {stepError}
            </div>
          )}
          {publishError && (
            <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', color: '#991B1B', borderRadius: 12, padding: '10px 14px', fontSize: 13, marginBottom: 12 }}>
              {publishError}
            </div>
          )}

          {publishedUrl && (
            <div style={{ background: '#ECFDF5', border: '1.5px solid #6EE7B7', borderRadius: 18, padding: 18, marginBottom: 16 }}>
              <div style={{ fontWeight: 800, color: '#065F46', fontSize: 15, marginBottom: 8 }}>
                Your Girlfriend Board Exam Is Live!
              </div>
              <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
                <input type="text" readOnly value={publishedUrl} className="be-input" style={{ fontSize: 13 }} />
                <button
                  type="button"
                  className="be-cta-btn"
                  onClick={() => {
                    void navigator.clipboard?.writeText(publishedUrl);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  }}
                >
                  {copied ? <Check size={15} /> : <Copy size={15} />}
                </button>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
                <div style={{ background: '#fff', padding: 8, borderRadius: 10 }}>
                  <QRCodeSVG value={publishedUrl} size={96} />
                </div>
                <a href={publishedUrl} target="_blank" rel="noreferrer" className="be-cta-btn" style={{ textDecoration: 'none' }}>
                  Open Live Exam →
                </a>
              </div>
            </div>
          )}

          {/* Step 1: Names & Cover */}
          <div className="be-accordion-card">
            <button type="button" className="be-accordion-head" onClick={() => setOpenStep(openStep === 1 ? 0 : 1)}>
              <div>
                <div style={{ fontWeight: 800, fontSize: 15 }}>1. Who is it for?</div>
                <div style={{ fontSize: 12.5, color: '#64667A' }}>Her name, your name, exam title &amp; wax-sealed intro</div>
              </div>
              {openStep === 1 ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
            </button>
            {openStep === 1 && (
              <div style={{ padding: '0 16px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <label style={{ fontSize: 12.5, fontWeight: 700 }}>
                    Her name *
                    <input
                      type="text"
                      maxLength={24}
                      className="be-input"
                      placeholder="e.g. Aanya"
                      value={draft.recipientName}
                      onChange={(e) => setDraft((p) => ({ ...p, recipientName: e.target.value }))}
                    />
                  </label>
                  <label style={{ fontSize: 12.5, fontWeight: 700 }}>
                    Your name *
                    <input
                      type="text"
                      maxLength={24}
                      className="be-input"
                      placeholder="e.g. Kabir"
                      value={draft.senderName}
                      onChange={(e) => setDraft((p) => ({ ...p, senderName: e.target.value }))}
                    />
                  </label>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 10 }}>
                  <label style={{ fontSize: 12.5, fontWeight: 700 }}>
                    Exam title
                    <input
                      type="text"
                      maxLength={60}
                      className="be-input"
                      value={draft.examTitle}
                      onChange={(e) => setDraft((p) => ({ ...p, examTitle: e.target.value }))}
                    />
                  </label>
                  <label style={{ fontSize: 12.5, fontWeight: 700 }}>
                    Year
                    <input
                      type="text"
                      maxLength={12}
                      className="be-input"
                      value={draft.examYear}
                      onChange={(e) => setDraft((p) => ({ ...p, examYear: e.target.value }))}
                    />
                  </label>
                </div>
                <label style={{ fontSize: 12.5, fontWeight: 700 }}>
                  Envelope welcome note
                  <textarea
                    rows={3}
                    maxLength={280}
                    className="be-input"
                    value={draft.introNote}
                    onChange={(e) => setDraft((p) => ({ ...p, introNote: e.target.value }))}
                  />
                </label>
                <label style={{ fontSize: 12.5, fontWeight: 700 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <Lock size={13} /> Optional secret passcode (leave blank for open access)
                  </span>
                  <input
                    type="text"
                    maxLength={20}
                    className="be-input"
                    placeholder="e.g. 1402"
                    value={draft.passcode}
                    onChange={(e) => setDraft((p) => ({ ...p, passcode: e.target.value }))}
                  />
                </label>
                <button type="button" className="be-cta-btn" onClick={() => setOpenStep(2)}>
                  Continue to Exam Paper →
                </button>
              </div>
            )}
          </div>

          {/* Step 2: Questions, Right Answers & Dares */}
          <div className="be-accordion-card">
            <button type="button" className="be-accordion-head" onClick={() => setOpenStep(openStep === 2 ? 0 : 2)}>
              <div>
                <div style={{ fontWeight: 800, fontSize: 15 }}>2. Your exam paper ({draft.questions.length} questions)</div>
                <div style={{ fontSize: 12.5, color: '#64667A' }}>Customize questions, right answers, sweet notes &amp; dares</div>
              </div>
              {openStep === 2 ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
            </button>
            {openStep === 2 && (
              <div style={{ padding: '0 16px 16px', display: 'flex', flexDirection: 'column', gap: 14 }}>
                {draft.questions.map((q, qIdx) => (
                  <div
                    key={q.id}
                    style={{
                      padding: 12,
                      borderRadius: 14,
                      border: '1px solid rgba(200,56,90,0.2)',
                      background: '#FFF9FB',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <strong style={{ fontSize: 13 }}>Question #{qIdx + 1}</strong>
                      {draft.questions.length > 3 && (
                        <button
                          type="button"
                          onClick={() => removeQuestion(qIdx)}
                          style={{ background: 'transparent', border: 'none', color: '#BE123C', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, fontWeight: 700 }}
                        >
                          <Trash2 size={14} /> Remove
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      maxLength={140}
                      className="be-input"
                      placeholder="Ask a question about you two..."
                      value={q.prompt}
                      style={{ marginBottom: 8 }}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          questions: p.questions.map((item, i) => (i === qIdx ? { ...item, prompt: e.target.value } : item)),
                        }))
                      }
                    />

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 }}>
                      {q.options.map((opt, oIdx) => (
                        <div key={oIdx} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <input
                            type="radio"
                            name={`correct_${q.id}`}
                            checked={q.correctIndex === oIdx}
                            title="Mark as right answer"
                            onChange={() =>
                              setDraft((p) => ({
                                ...p,
                                questions: p.questions.map((item, i) => (i === qIdx ? { ...item, correctIndex: oIdx } : item)),
                              }))
                            }
                          />
                          <input
                            type="text"
                            maxLength={80}
                            className="be-input"
                            placeholder={`Choice ${String.fromCharCode(65 + oIdx)}`}
                            value={opt}
                            onChange={(e) =>
                              setDraft((p) => ({
                                ...p,
                                questions: p.questions.map((item, i) => {
                                  if (i !== qIdx) return item;
                                  const nextOpts = [...item.options] as [string, string, string, string];
                                  nextOpts[oIdx] = e.target.value;
                                  return { ...item, options: nextOpts };
                                }),
                              }))
                            }
                          />
                        </div>
                      ))}
                    </div>

                    <input
                      type="text"
                      maxLength={140}
                      className="be-input"
                      placeholder="Dare if she picks the wrong answer..."
                      value={q.dare}
                      style={{ marginBottom: 6 }}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          questions: p.questions.map((item, i) => (i === qIdx ? { ...item, dare: e.target.value } : item)),
                        }))
                      }
                    />
                    <input
                      type="text"
                      maxLength={140}
                      className="be-input"
                      placeholder="Sweet note if she gets it right (+1 Hug Token)"
                      value={q.sweetNote}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          questions: p.questions.map((item, i) => (i === qIdx ? { ...item, sweetNote: e.target.value } : item)),
                        }))
                      }
                    />
                  </div>
                ))}

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  {draft.questions.length < 12 && (
                    <button
                      type="button"
                      onClick={addQuestion}
                      style={{ minHeight: 44, padding: '10px 14px', borderRadius: 999, border: '1.5px solid #C8385A', background: '#fff', color: '#C8385A', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    >
                      <Plus size={15} /> Add Question
                    </button>
                  )}
                  <button type="button" className="be-cta-btn" onClick={() => setOpenStep(3)}>
                    Continue to Stickers &amp; Certificate →
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Step 3: Stickers, Music & Certificate */}
          <div className="be-accordion-card">
            <button type="button" className="be-accordion-head" onClick={() => setOpenStep(openStep === 3 ? 0 : 3)}>
              <div>
                <div style={{ fontWeight: 800, fontSize: 15 }}>3. Stickers, Music &amp; Certificate of Love</div>
                <div style={{ fontSize: 12.5, color: '#64667A' }}>Choose 3D-style stickers, soundtrack &amp; Hug Token rewards</div>
              </div>
              {openStep === 3 ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
            </button>
            {openStep === 3 && (
              <div style={{ padding: '0 16px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div>
                  <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>
                    3D-Style Notebook Stickers (pick 1–4)
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {BOARDEXAM_STICKERS.map((st) => {
                      const active = draft.stickers.includes(st.id);
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => toggleSticker(st.id)}
                          style={{
                            minHeight: 44,
                            padding: '6px 12px',
                            borderRadius: 999,
                            border: active ? '2px solid #C8385A' : '1px solid rgba(29,34,59,0.16)',
                            background: active ? '#FFF1F5' : '#fff',
                            fontWeight: 700,
                            fontSize: 12.5,
                            cursor: 'pointer',
                          }}
                        >
                          {st.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>Background Music</div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    {BOARDEXAM_MUSIC_TRACKS.map((tr) => {
                      const active = draft.musicTrack === tr.id;
                      return (
                        <button
                          key={tr.id}
                          type="button"
                          onClick={() => setDraft((p) => ({ ...p, musicTrack: tr.id }))}
                          style={{
                            minHeight: 48,
                            padding: '8px 12px',
                            borderRadius: 12,
                            textAlign: 'left',
                            border: active ? '2px solid #C8385A' : '1px solid rgba(29,34,59,0.14)',
                            background: active ? '#FFF1F5' : '#fff',
                            cursor: 'pointer',
                          }}
                        >
                          <div style={{ fontWeight: 700, fontSize: 13 }}>{tr.label}</div>
                          <div style={{ fontSize: 11.5, color: '#64667A' }}>{tr.desc}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label style={{ fontSize: 12.5, fontWeight: 700 }}>
                  Certificate Title
                  <input
                    type="text"
                    maxLength={60}
                    className="be-input"
                    value={draft.certificateTitle}
                    onChange={(e) => setDraft((p) => ({ ...p, certificateTitle: e.target.value }))}
                  />
                </label>
                <label style={{ fontSize: 12.5, fontWeight: 700 }}>
                  Certificate Pass Message
                  <input
                    type="text"
                    maxLength={160}
                    className="be-input"
                    value={draft.passMessage}
                    onChange={(e) => setDraft((p) => ({ ...p, passMessage: e.target.value }))}
                  />
                </label>
                <label style={{ fontSize: 12.5, fontWeight: 700 }}>
                  Hug Token Reward Promise
                  <input
                    type="text"
                    maxLength={120}
                    className="be-input"
                    value={draft.hugTokenReward}
                    onChange={(e) => setDraft((p) => ({ ...p, hugTokenReward: e.target.value }))}
                  />
                </label>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Live Interactive Preview */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10, marginBottom: 12 }}>
            <button
              type="button"
              onClick={() => setPreviewDevice('phone')}
              style={{
                minHeight: 38,
                padding: '6px 14px',
                borderRadius: 999,
                border: '1px solid rgba(29,34,59,0.18)',
                background: previewDevice === 'phone' ? '#1D223B' : '#fff',
                color: previewDevice === 'phone' ? '#fff' : '#1D223B',
                fontWeight: 700,
                fontSize: 12.5,
                cursor: 'pointer',
              }}
            >
              Phone
            </button>
            <button
              type="button"
              onClick={() => setPreviewDevice('desktop')}
              style={{
                minHeight: 38,
                padding: '6px 14px',
                borderRadius: 999,
                border: '1px solid rgba(29,34,59,0.18)',
                background: previewDevice === 'desktop' ? '#1D223B' : '#fff',
                color: previewDevice === 'desktop' ? '#fff' : '#1D223B',
                fontWeight: 700,
                fontSize: 12.5,
                cursor: 'pointer',
              }}
            >
              Desktop
            </button>
            <button
              type="button"
              onClick={() => setPreviewKey((k) => k + 1)}
              style={{
                minHeight: 38,
                padding: '6px 14px',
                borderRadius: 999,
                border: '1px solid rgba(29,34,59,0.18)',
                background: '#fff',
                color: '#1D223B',
                fontWeight: 700,
                fontSize: 12.5,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <RotateCcw size={13} /> Replay
            </button>
          </div>

          <DevicePreview device={previewDevice}>
            <BoardExamExperience
              key={previewKey}
              manifest={manifest}
              mode="preview"
              data={{
                recipientName: draft.recipientName,
                senderName: draft.senderName,
                examTitle: draft.examTitle,
                examYear: draft.examYear,
                introNote: draft.introNote,
                musicTrack: draft.musicTrack,
                stickers: draft.stickers,
                questions: draft.questions.map((q) => ({
                  id: q.id,
                  prompt: q.prompt || 'Your question here...',
                  options: q.options.filter((o) => o.trim().length > 0),
                  correctIndex: q.correctIndex,
                  dare: q.dare,
                  sweetNote: q.sweetNote,
                })),
                certificateTitle: draft.certificateTitle,
                passMessage: draft.passMessage,
                hugTokenReward: draft.hugTokenReward,
              }}
            />
          </DevicePreview>
        </div>
      </div>

      <MohitAuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={() => setAuthModalOpen(false)}
      />

      <ProUpgradeModal
        open={checkoutOpen}
        templateSlug={productSlug}
        templateTitle={manifest.name}
        templatePriceInr={priceInr}
        onClose={() => setCheckoutOpen(false)}
        onUnlocked={() => {
          void refreshUserEntitlements();
        }}
        onContinue={() => {
          setCheckoutOpen(false);
          void finalizePublish();
        }}
      />
    </div>
  );
};
