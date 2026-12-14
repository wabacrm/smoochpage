import React, { useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowLeft,
  Camera,
  Check,
  Copy,
  ExternalLink,
  Lock,
  Share2,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import { ProUpgradeModal } from '../../components/ProUpgradeModal';
import { getTemplateByKey } from '../../data/templates';
import type {
  CardPayload,
  CouplePhotoPalette,
  LanguageMode,
  SavedCardEntry,
  SenderPersona,
} from '../../types/card';
import {
  buildShareUrl,
  buildSmartShareUrl,
  compressImageToDataUrl,
  generateShortId,
} from '../../utils/codec';
import { extractPaletteFromImage } from '../../utils/palette';
import { getProLicense, type ProLicense } from '../../utils/payment';
import { draftLovePoem } from '../../utils/poemHelper';
import { MohitFooter } from '../components/MohitFooter';
import { MohitNavbar } from '../components/MohitNavbar';
import { getMohitProduct } from '../data/catalog';
import '../mohit.css';

const HISTORY_KEY = 'ptrexx_card_history_v1';

export const MohitCreatePage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const product = getMohitProduct(slug);
  const tpl = getTemplateByKey(product.templateKey);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [lang, setLang] = useState<LanguageMode>('hinglish');
  const [persona, setPersona] = useState<SenderPersona>('b');
  const [toName, setToName] = useState('');
  const [fromName, setFromName] = useState('');
  const [passcode, setPasscode] = useState('');
  const [passcodeHint, setPasscodeHint] = useState('');

  const [message, setMessage] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(undefined);
  const [photoPalette, setPhotoPalette] = useState<CouplePhotoPalette | undefined>(undefined);
  const [togetherSince, setTogetherSince] = useState('');
  const [poem, setPoem] = useState('');
  const [poemKeywords, setPoemKeywords] = useState('');

  const [proLicense, setProLicense] = useState<ProLicense | null>(() => getProLicense());
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishedUrl, setPublishedUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const fileRef = useRef<HTMLInputElement | null>(null);

  const user = useMemo(() => {
    try {
      const raw = localStorage.getItem('mohit_user_v1');
      return raw ? (JSON.parse(raw) as { name: string; email: string }) : null;
    } catch {
      return null;
    }
  }, []);

  const buildPayload = (): CardPayload => ({
    k: product.templateKey,
    oc: product.categoryLabel,
    t: toName.trim() || 'Boo Boo',
    f: fromName.trim() || user?.name || 'Buggu',
    m: message.trim() || tpl.presets[lang][0],
    s: persona,
    i: generateShortId(),
    th: photoDataUrl ? 'photo' : 'parchment',
    ...(photoPalette ? { pal: photoPalette } : {}),
    lg: lang,
    ...(photoDataUrl ? { p: photoDataUrl } : {}),
    ...(passcode.trim() ? { pc: passcode.trim(), pq: passcodeHint.trim() || undefined } : {}),
    ...(togetherSince ? { ts: togetherSince } : {}),
    ...(poem.trim() ? { po: poem.trim() } : {}),
  });

  const livePreviewUrl = useMemo(() => {
    const p = buildPayload();
    return buildShareUrl(p);
  }, [toName, fromName, message, persona, lang, photoDataUrl, passcode, togetherSince, poem, product.templateKey]);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await compressImageToDataUrl(file, 210, 0.56);
      setPhotoDataUrl(url);
      const pal = await extractPaletteFromImage(url);
      setPhotoPalette(pal);
    } catch {
      // ignore invalid
    }
  };

  const finalizePublish = async () => {
    setPublishing(true);
    const payload = buildPayload();
    const url = await buildSmartShareUrl(payload);
    setPublishedUrl(url);
    setPublishing(false);

    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      const prev: SavedCardEntry[] = raw ? JSON.parse(raw) : [];
      const entry: SavedCardEntry = { id: payload.i, url, createdAt: Date.now(), payload };
      localStorage.setItem(HISTORY_KEY, JSON.stringify([entry, ...prev].slice(0, 25)));
    } catch {
      // ignore
    }
  };

  const handlePublishClick = () => {
    if (product.price > 0 && !proLicense) {
      setCheckoutOpen(true);
      return;
    }
    finalizePublish();
  };

  if (!user) {
    return (
      <div className="mohit-root">
        <div className="mohit-container">
          <MohitNavbar />
          <div className="m-editorial-panel" style={{ maxWidth: 460, margin: '28px auto', textAlign: 'center' }}>
            <h1 className="m-editorial-h2">Sign in to personalise {product.title}</h1>
            <p className="m-panel-lead">
              Sign in once so your draft, photos, and shareable link are saved safely to your account.
            </p>
            <button
              type="button"
              className="m-crimson-btn"
              style={{ width: '100%' }}
              onClick={() =>
                navigate(
                  `/mohit/start?next=${encodeURIComponent(`/mohit/create/${product.slug}`)}&back=${encodeURIComponent(
                    `/mohit/templates/${product.slug}`
                  )}`
                )
              }
            >
              Continue to Sign in →
            </button>
          </div>
          <MohitFooter />
        </div>
      </div>
    );
  }

  return (
    <div className="mohit-root">
      <div className="mohit-container">
        <MohitNavbar />

        {/* Top Breadcrumb + Stepper */}
        <div className="m-create-top">
          <Link to={`/mohit/templates/${product.slug}`} className="m-demo-back">
            <ArrowLeft size={15} />
            <span>Back to {product.title}</span>
          </Link>

          <div className="m-stepper">
            {[
              { n: 1, label: 'Names' },
              { n: 2, label: 'Note & Photo' },
              { n: 3, label: 'Preview & Share' },
            ].map((s) => (
              <button
                key={s.n}
                type="button"
                className={`m-step-pill ${step === s.n ? 'active' : step > s.n ? 'done' : ''}`}
                onClick={() => setStep(s.n as 1 | 2 | 3)}
              >
                <span>{step > s.n ? '✓' : s.n}</span>
                <span>{s.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Main 2-Column Workspace */}
        <div className="m-create-grid">
          <div className="m-editorial-panel" style={{ marginBottom: 0 }}>
            {publishedUrl ? (
              <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="m-demo-pill" style={{ alignSelf: 'center' }}>
                  <Sparkles size={13} /> YOUR SURPRISE IS LIVE
                </div>
                <h2 className="m-editorial-h2">Ready to share with {toName || 'them'}!</h2>
                <div style={{ background: '#fff', padding: 14, borderRadius: 16, border: '1px solid var(--m-line)', alignSelf: 'center' }}>
                  <QRCodeSVG value={publishedUrl} size={156} bgColor="#FFFFFF" fgColor="#1A0A0F" />
                </div>
                <div style={{ background: '#fff', border: '1px solid var(--m-line)', borderRadius: 12, padding: '10px 12px', fontSize: 12, wordBreak: 'break-all', color: 'var(--m-mute)' }}>
                  {publishedUrl}
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(`${tpl.waIntro[lang]}\n${publishedUrl}`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="m-crimson-btn"
                    style={{ background: '#1FA855' }}
                  >
                    <Share2 size={15} style={{ marginRight: 6 }} /> WhatsApp
                  </a>
                  <button
                    type="button"
                    className="m-outline-pill"
                    onClick={() => {
                      navigator.clipboard?.writeText(publishedUrl);
                      setCopied(true);
                      window.setTimeout(() => setCopied(false), 1800);
                    }}
                  >
                    {copied ? <Check size={14} /> : <Copy size={14} />}
                    <span style={{ marginLeft: 5 }}>{copied ? 'Copied' : 'Copy Link'}</span>
                  </button>
                  <a
                    href={publishedUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="m-outline-pill"
                  >
                    Open <ExternalLink size={13} style={{ marginLeft: 5 }} />
                  </a>
                </div>
                <Link to="/mohit/account" style={{ fontSize: 13, color: 'var(--m-accent)', fontWeight: 600 }}>
                  View all saved surprises in My Account →
                </Link>
              </div>
            ) : step === 1 ? (
              <div className="m-create-form">
                <h2 className="m-editorial-h2">1. Who is this surprise for?</h2>
                <p className="m-panel-lead">Takes less than 60 seconds.</p>

                <div className="m-auth-seg" style={{ width: 'fit-content' }}>
                  <button type="button" className={lang === 'hinglish' ? 'active' : ''} onClick={() => setLang('hinglish')}>
                    Hinglish
                  </button>
                  <button type="button" className={lang === 'english' ? 'active' : ''} onClick={() => setLang('english')}>
                    English
                  </button>
                </div>

                <div className="m-auth-seg" style={{ width: '100%' }}>
                  <button type="button" className={persona === 'b' ? 'active' : ''} onClick={() => setPersona('b')}>
                    👦 Boy / Him
                  </button>
                  <button type="button" className={persona === 'g' ? 'active' : ''} onClick={() => setPersona('g')}>
                    👧 Girl / Her
                  </button>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <input
                    type="text"
                    className="m-auth-input"
                    placeholder="Their name (e.g. Aditi)"
                    value={toName}
                    onChange={(e) => setToName(e.target.value)}
                  />
                  <input
                    type="text"
                    className="m-auth-input"
                    placeholder="Your name (e.g. Rohan)"
                    value={fromName}
                    onChange={(e) => setFromName(e.target.value)}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <input
                    type="text"
                    className="m-auth-input"
                    placeholder="Secret PIN (optional)"
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                  />
                  <input
                    type="text"
                    className="m-auth-input"
                    placeholder="PIN hint (optional)"
                    value={passcodeHint}
                    onChange={(e) => setPasscodeHint(e.target.value)}
                  />
                </div>

                <button type="button" className="m-crimson-btn" onClick={() => setStep(2)}>
                  Next: Add Note &amp; Photo →
                </button>
              </div>
            ) : step === 2 ? (
              <div className="m-create-form">
                <h2 className="m-editorial-h2">2. Write your note &amp; add photo</h2>
                <p className="m-panel-lead">Pick a preset or write from the heart.</p>

                <textarea
                  rows={3}
                  maxLength={260}
                  className="m-auth-input"
                  style={{ height: 'auto', padding: 12 }}
                  placeholder="Write your heartfelt message..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                />

                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {tpl.presets[lang].map((pr, idx) => (
                    <button
                      key={idx}
                      type="button"
                      className="m-preset-chip"
                      onClick={() => setMessage(pr)}
                    >
                      {pr}
                    </button>
                  ))}
                </div>

                <input ref={fileRef} type="file" accept="image/*" hidden onChange={handlePhotoChange} />
                {photoDataUrl ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: '#fff', padding: 10, borderRadius: 12, border: '1px solid var(--m-line)' }}>
                    <img src={photoDataUrl} alt="Preview" style={{ width: 44, height: 44, objectFit: 'cover', borderRadius: 8 }} />
                    <span style={{ flex: 1, fontSize: 12.5 }}>Couple Photo Theme active ✨</span>
                    <button type="button" className="m-outline-pill" style={{ height: 32, padding: '0 10px' }} onClick={() => { setPhotoDataUrl(undefined); setPhotoPalette(undefined); }}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                ) : (
                  <button type="button" className="m-outline-pill" onClick={() => fileRef.current?.click()}>
                    <Camera size={15} style={{ marginRight: 6 }} /> Upload Couple Photo (Auto Theme)
                  </button>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <input
                    type="date"
                    className="m-auth-input"
                    title="Together since"
                    value={togetherSince}
                    onChange={(e) => setTogetherSince(e.target.value)}
                  />
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input
                      type="text"
                      className="m-auth-input"
                      placeholder="Poem words..."
                      value={poemKeywords}
                      onChange={(e) => setPoemKeywords(e.target.value)}
                    />
                    <button
                      type="button"
                      className="m-outline-pill"
                      style={{ padding: '0 12px' }}
                      onClick={() => setPoem(draftLovePoem(poemKeywords, toName, fromName, lang))}
                      title="Draft poem"
                    >
                      <Wand2 size={14} />
                    </button>
                  </div>
                </div>
                {poem && (
                  <textarea
                    rows={3}
                    className="m-auth-input"
                    style={{ height: 'auto', padding: 10 }}
                    value={poem}
                    onChange={(e) => setPoem(e.target.value)}
                  />
                )}

                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="m-outline-pill" onClick={() => setStep(1)}>
                    ← Back
                  </button>
                  <button type="button" className="m-crimson-btn" onClick={() => setStep(3)}>
                    Next: Preview &amp; Publish →
                  </button>
                </div>
              </div>
            ) : (
              <div className="m-create-form">
                <h2 className="m-editorial-h2">3. Ready to publish</h2>
                <p className="m-panel-lead">
                  Test your interactive surprise in the phone preview, then generate your private link.
                </p>

                <div style={{ background: '#fff', border: '1px solid var(--m-line)', borderRadius: 14, padding: 14, fontSize: 13 }}>
                  <div><strong>Template:</strong> {product.title}</div>
                  <div><strong>For:</strong> {toName || 'Boo Boo'} · <strong>From:</strong> {fromName || user.name}</div>
                  <div><strong>Plan:</strong> {product.price === 0 || proLicense ? 'Unlocked ✓' : `₹${product.price} one-time`}</div>
                </div>

                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="m-outline-pill" onClick={() => setStep(2)}>
                    ← Edit
                  </button>
                  <button type="button" className="m-crimson-btn" onClick={handlePublishClick} disabled={publishing}>
                    <Lock size={14} style={{ marginRight: 6 }} />
                    {publishing
                      ? 'Publishing...'
                      : product.price === 0 || proLicense
                      ? 'Publish & Get Link →'
                      : `Pay ₹${product.price} & Get Link →`}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Live Interactive Phone Preview */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--m-soft)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 10 }}>
              Live Interactive Preview
            </div>
            <div className="m-device-frame" style={{ width: '100%', maxWidth: 340, height: 530 }}>
              <iframe
                key={livePreviewUrl}
                src={livePreviewUrl}
                title="Live Draft Preview"
                style={{ width: '100%', height: '100%', border: 'none' }}
              />
            </div>
          </div>
        </div>

        <MohitFooter />
      </div>

      <ProUpgradeModal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        onUnlocked={(lic) => {
          setProLicense(lic);
          setCheckoutOpen(false);
          finalizePublish();
        }}
      />
    </div>
  );
};
