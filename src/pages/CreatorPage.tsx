import { useAuth } from '../lib/auth';
import { MohitAuthModal } from '../mohit/components/MohitAuthModal';
import { stage } from '../utils/funnel';
import '../mohit/mohit.css';
import { DevicePreview } from '../components/DevicePreview';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  History,
  Lock,
  Mail,
  Palette,
  QrCode,
  Search,
  Share2,
  Smartphone,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { PersonaAvatar, TemplateThumbnail } from '../components/Illustrations';
import { CoupleStudioPanel } from '../components/CoupleStudioPanel';
import { FloatingDoodlesLayer } from '../components/Doodles';
import { ProUpgradeModal } from '../components/ProUpgradeModal';
import { SiteFooter } from '../components/SiteFooter';
import { apiRequest } from '../lib/api';
import { getTemplateByKey, TEMPLATES, THEMES } from '../data/templates';
import type {
  CardPayload,
  CardTheme,
  CountdownItem,
  CouplePhotoPalette,
  LanguageMode,
  LoveList,
  MemoryItem,
  PromiseItem,
  SavedCardEntry,
  SenderPersona,
  TemplateCategory,
  TemplateKey,
  VirtualGiftItem,
} from '../types/card';
import { useCatalog } from '../mohit/data/catalog';
import { compressImageToDataUrl, generateShortId, saveCardAndBuildShareUrl } from '../utils/codec';
import { extractPaletteFromImage } from '../utils/palette';
import { refreshUserEntitlements, useEntitlements } from '../utils/payment';
import { sound } from '../utils/sound';
import { safeInternalPath } from '../utils/url';
import { ROUTES } from '../routes';

const HISTORY_STORAGE_KEY = 'ptrexx_card_history_v1';

const CATEGORIES: { key: TemplateCategory; label: Record<LanguageMode, string> }[] = [
  { key: 'all', label: { hinglish: 'Sab', english: 'All' } },
  { key: 'apology', label: { hinglish: 'Sorry', english: 'Apology' } },
  { key: 'romance', label: { hinglish: 'Pyaar', english: 'Romance' } },
  { key: 'gratitude', label: { hinglish: 'Shukriya', english: 'Gratitude' } },
  { key: 'celebration', label: { hinglish: 'Jashn', english: 'Celebrate' } },
];

export const CreatorPage: React.FC = () => {
  const [lang, setLang] = useState<LanguageMode>('hinglish');
  const rawBackPath = new URLSearchParams(window.location.search).get('back');
  const backPath = rawBackPath ? safeInternalPath(rawBackPath, ROUTES.home) : null;
  const { products } = useCatalog();
  const [selectedKey, setSelectedKey] = useState<TemplateKey>(() => {
    const param = new URLSearchParams(window.location.search).get('template') as TemplateKey | null;
    return param && TEMPLATES.some((t) => t.key === param) ? param : 'sorry';
  });
  const [category, setCategory] = useState<TemplateCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [persona, setPersona] = useState<SenderPersona>('b');
  const [toName, setToName] = useState('');
  const [fromName, setFromName] = useState('');
  const [message, setMessage] = useState('');
  const [activePresetIdx, setActivePresetIdx] = useState<number | null>(null);

  // Advanced customization
  const [showAdvanced, setShowAdvanced] = useState(true);
  const [theme, setTheme] = useState<CardTheme>('parchment');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(undefined);
  const [photoPalette, setPhotoPalette] = useState<CouplePhotoPalette | undefined>(undefined);
  const [photoLoading, setPhotoLoading] = useState(false);
  const [passcode, setPasscode] = useState('');
  const [passcodeHint, setPasscodeHint] = useState('');

  // Couple Keepsake 12 Features State
  const [occasion, setOccasion] = useState('Anniversary');
  const [togetherSince, setTogetherSince] = useState('');
  const [countdowns, setCountdowns] = useState<CountdownItem[]>([]);
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [photoBooth, setPhotoBooth] = useState(false);
  const [gifts, setGifts] = useState<VirtualGiftItem[]>([]);
  const [proposalEnabled, setProposalEnabled] = useState(false);
  const [proposalMsg, setProposalMsg] = useState('');
  const [loveList, setLoveList] = useState<LoveList>({ traits: [], outfits: [], habits: [] });
  const [promises, setPromises] = useState<PromiseItem[]>([]);
  const [poem, setPoem] = useState('');
  const [partnerPrompt, setPartnerPrompt] = useState('How can I be better for you?');

  // Output & Modals
  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [privatePreview, setPrivatePreview] = useState<CardPayload | null>(null);
  const [previewTargetUrl, setPreviewTargetUrl] = useState<string | null>(null);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [showProModal, setShowProModal] = useState(false);
  const entitlements = useEntitlements();
  const [announcement, setAnnouncement] = useState('');
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [recipientEmail, setRecipientEmail] = useState('');
  const [emailSentMsg, setEmailSentMsg] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  const [history, setHistory] = useState<SavedCardEntry[]>(() => {
    try {
      const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as SavedCardEntry[]) : [];
    } catch {
      return [];
    }
  });

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const outputRef = useRef<HTMLDivElement | null>(null);

  const activeTemplate = useMemo(() => getTemplateByKey(selectedKey), [selectedKey]);

  const filteredTemplates = useMemo(() => {
    return TEMPLATES.filter((t) => {
      const matchCat = category === 'all' || t.category === category;
      const q = searchQuery.trim().toLowerCase();
      if (!q) return matchCat;
      const hay = `${t.title.hinglish} ${t.title.english} ${t.subtitle.hinglish} ${t.subtitle.english}`.toLowerCase();
      return matchCat && hay.includes(q);
    });
  }, [category, searchQuery]);

  // Apply selected theme tokens to creator preview subtly or keep warm parchment on studio
  useEffect(() => {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history.slice(0, 20)));
  }, [history]);

  useEffect(() => {
    fetch('/api/admin.php?action=public_settings')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          if (d.announcement) setAnnouncement(d.announcement);
          if (d.maintenance_mode) setMaintenanceMode(true);
        }
      })
      .catch(() => {});
  }, []);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type.toLowerCase())) {
      setValidationError(lang === 'hinglish' ? 'Sirf JPG, PNG ya WebP photo choose karo.' : 'Please select a JPG, PNG, or WebP photo.');
      e.target.value = '';
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setValidationError(lang === 'hinglish' ? 'Photo 8 MB se chhoti honi chahiye.' : 'Photo must be under 8 MB.');
      e.target.value = '';
      return;
    }
    setValidationError(null);
    setPhotoLoading(true);
    try {
      const dataUrl = await compressImageToDataUrl(file, 210, 0.56);
      setPhotoDataUrl(dataUrl);
      const pal = await extractPaletteFromImage(dataUrl);
      setPhotoPalette(pal);
      setTheme('photo');
      sound.playFlip();
    } catch {
      setValidationError(lang === 'hinglish' ? 'Photo load nahi ho payi, dusri try karo.' : 'Could not process image.');
    } finally {
      setPhotoLoading(false);
      e.target.value = '';
    }
  };

  const { user } = useAuth();
  const [loginOpen,setLoginOpen] = useState(false);
  const handleGenerate = async (preview = false) => {
    sound.playTap();
    setValidationError(null);
    setGenerating(true);

    const finalTo = toName.trim() || 'Boo Boo';
    const finalFrom = fromName.trim() || 'Buggu';
    const finalMsg = message.trim() || activeTemplate.presets[lang][0];

    if (!message.trim()) {
      setMessage(finalMsg);
    }

    const hasLoveList =
      loveList.traits.length > 0 || loveList.outfits.length > 0 || loveList.habits.length > 0;

    const payload: CardPayload = {
      k: selectedKey,
      oc: occasion,
      t: finalTo,
      f: finalFrom,
      m: finalMsg,
      s: persona,
      i: generateShortId(),
      th: theme,
      ...(theme === 'photo' && photoPalette ? { pal: photoPalette } : {}),
      lg: lang,
      ...(photoDataUrl ? { p: photoDataUrl } : {}),
      ...(passcode.trim() ? { pc: passcode.trim(), pq: passcodeHint.trim() || undefined } : {}),
      ...(togetherSince ? { ts: togetherSince } : {}),
      ...(countdowns.length > 0 ? { cd: countdowns } : {}),
      ...(memories.length > 0 ? { mem: memories } : {}),
      ...(photoBooth ? { pb: true } : {}),
      ...(gifts.length > 0 ? { gf: gifts } : {}),
      ...(proposalEnabled
        ? {
            pr: {
              enabled: true,
              message:
                proposalMsg.trim() ||
                (lang === 'hinglish'
                  ? 'Kya hamesha mera haath thamogi? 💍'
                  : 'Will you be mine forever? 💍'),
            },
          }
        : {}),
      ...(hasLoveList ? { ll: loveList } : {}),
      ...(promises.length > 0 ? { pm: promises } : {}),
      ...(poem.trim() ? { po: poem.trim() } : {}),
      ...(partnerPrompt.trim() ? { pp: partnerPrompt.trim() } : {}),
    };

    if (preview || !user) {
      setGenerating(false);
      if (preview) {
        stage('preview_started');
        setPrivatePreview(payload);
        setPreviewTargetUrl(`/${payload.k}/#preview`);
        setShowPreviewModal(true);
      } else setLoginOpen(true);
      return;
    }
    const res = await saveCardAndBuildShareUrl(payload);
    setGenerating(false);

    if (!res.ok) {
      setValidationError(res.error);
      if (res.code === 'no_credits') {
        const matchedProduct = products.find((p) => p.templateKey === selectedKey);
        if (matchedProduct && matchedProduct.price > 0) {
          setShowProModal(true);
        }
      }
      return;
    }

    if (res.source === 'server') {
      void refreshUserEntitlements();
    }

    const url = res.url;
    setGeneratedUrl(url);
    setCopied(false);

    const safeHistoryPayload: CardPayload = { ...payload };
    delete safeHistoryPayload.pc;
    delete safeHistoryPayload.ue;
    const entry: SavedCardEntry = {
      id: res.id || payload.i,
      url,
      createdAt: Date.now(),
      payload: safeHistoryPayload,
    };
    setHistory((prev) => [entry, ...prev.filter((item) => item.id !== entry.id)].slice(0, 20));
    sound.playCelebration();

    window.setTimeout(() => {
      outputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 80);
  };

  const handleCopy = async (text = generatedUrl) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      if (text === generatedUrl) stage('link_copied');
      sound.playFlip();
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback
    }
  };

  const handleWhatsAppShare = () => {
    if (!generatedUrl) return;
    const intro = activeTemplate.waIntro[lang];
    const waUrl = `https://wa.me/?text=${encodeURIComponent(`${intro}\n${generatedUrl}`)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  const handleNativeShare = async () => {
    if (!generatedUrl || !navigator.share) return;
    try {
      await navigator.share({
        title: activeTemplate.title[lang],
        text: activeTemplate.waIntro[lang],
        url: generatedUrl,
      });
    } catch {
      // Cancelled by user
    }
  };

  const loadFromHistory = (entry: SavedCardEntry) => {
    const p = entry.payload;
    setSelectedKey(p.k);
    setToName(p.t);
    setFromName(p.f);
    setMessage(p.m);
    setPersona(p.s);
    setTheme(p.th ?? 'parchment');
    setLang(p.lg ?? 'hinglish');
    setPhotoDataUrl(p.p);
    setPasscode(p.pc ?? '');
    setPasscodeHint(p.pq ?? '');
    setGeneratedUrl(entry.url);
    setShowHistoryModal(false);
    sound.playFlip();
  };

  const handleClearAllData = () => {
    localStorage.removeItem(HISTORY_STORAGE_KEY);
    setHistory([]);
    setPhotoDataUrl(undefined);
    setPhotoPalette(undefined);
    setMemories([]);
    setGifts([]);
    setCountdowns([]);
    setPromises([]);
    setLoveList({ traits: [], outfits: [], habits: [] });
    setPoem('');
    setGeneratedUrl(null);
    sound.playTap();
  };

  const handleSendCardEmail = async () => {
    if (!generatedUrl || !recipientEmail.trim()) return;
    setEmailSentMsg('Sending...');
    try {
      await apiRequest('/api/admin.php?action=send_card_email', {
        method: 'POST',
        auth: true,
        body: {
          to_email: recipientEmail.trim(),
          to_name: toName.trim() || 'Boo Boo',
          from_name: fromName.trim() || 'Buggu',
          card_url: generatedUrl,
        },
      });
      setEmailSentMsg('✅ Email sent!');
      setRecipientEmail('');
      sound.playCelebration();
    } catch (err) {
      setEmailSentMsg(`⚠️ ${err instanceof Error ? err.message : 'Could not send email'}`);
    }
  };

  if (maintenanceMode) {
    return (
      <div className="studio-shell">
        <div className="wrap" style={{ textAlign: 'center', paddingTop: 80 }}>
          <div className="legal-card">
            <h1>We&apos;ll be right back ✨</h1>
            <p className="legal-sub">
              SmoochPage is undergoing quick maintenance. Please check back in a few minutes!
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="studio-shell">
      <FloatingDoodlesLayer />
      <div className="wrap">
        {announcement && (
          <div className="top-announcement-bar">{announcement}</div>
        )}
        {/* Top Utility Bar */}
        <header className="top-bar">
          {backPath ? (
            <Link to={backPath} className="brand-pill" style={{ textDecoration: 'none', color: 'inherit' }}>
              <span>← Back</span>
            </Link>
          ) : (
            <div className="brand-pill">
              <span className="brand-dot" />
              <span>SmoochPage</span>
            </div>
          )}

          <div className="top-actions">
            <div className="lang-toggle" role="group" aria-label="Language">
              <button
                type="button"
                className={lang === 'hinglish' ? 'active' : ''}
                onClick={() => {
                  sound.playTap();
                  setLang('hinglish');
                }}
              >
                Hinglish
              </button>
              <button
                type="button"
                className={lang === 'english' ? 'active' : ''}
                onClick={() => {
                  sound.playTap();
                  setLang('english');
                }}
              >
                English
              </button>
            </div>

            {(() => {
              const activeProduct = products.find((p) => p.templateKey === selectedKey);
              const isPaidActive = Boolean(activeProduct && (activeProduct.isPro ?? activeProduct.price > 0));
              const ownsActive = Boolean(
                activeProduct &&
                  entitlements.owned_templates?.some(
                    (t) => t.template_slug === activeProduct.slug || t.template_key === activeProduct.templateKey
                  )
              );
              if (isPaidActive && !ownsActive && activeProduct) {
                return (
                  <button
                    type="button"
                    className="icon-pill-btn"
                    onClick={() => user ? setShowProModal(true) : setLoginOpen(true)}
                    title={`Buy ${activeProduct.title} (₹${activeProduct.price})`}
                  >
                    <Sparkles size={14} />
                    <span>₹{activeProduct.price}</span>
                  </button>
                );
              }
              if (ownsActive || entitlements.is_pro) {
                return (
                  <Link to={ROUTES.account} className="icon-pill-btn pro-active-pill" title="My Account">
                    <Sparkles size={14} />
                    <span>{ownsActive ? 'Owned ✓' : 'PRO ✓'}</span>
                  </Link>
                );
              }
              return null;
            })()}

            <button
              type="button"
              className="icon-pill-btn"
              onClick={() => setShowHistoryModal(true)}
              title="Saved Cards History"
            >
              <History size={15} />
              <span>{history.length}</span>
            </button>
          </div>
        </header>

        {/* Hero Section */}
        <section className="hero">
          <h1>
            {lang === 'hinglish' ? (
              <>
                Ek pyara sa <em>message</em> bhejo
              </>
            ) : (
              <>
                Send a playful <em>mini-game</em> card
              </>
            )}
          </h1>
          <p className="lead">
            {lang === 'hinglish'
              ? 'Template chuno, naam aur message likho. Unhe link milega, ek chhota sa game khelenge, aur aakhir mein tumhara message khulega ✨'
              : 'Pick a template, write your note, and attach a Polaroid or secret lock. They play a cute mini-game before your message reveals ✨'}
          </p>

          {/* How It Works 4-Step Strip */}
          <div className="how-it-works-strip">
            <div><span>1</span> {lang === 'hinglish' ? 'World chuno' : 'Pick world'}</div>
            <div><span>2</span> {lang === 'hinglish' ? 'Photos & note' : 'Add photos'}</div>
            <div><span>3</span> {lang === 'hinglish' ? 'Free preview' : 'Preview free'}</div>
            <div><span>4</span> {lang === 'hinglish' ? '1 private link' : 'Share link'}</div>
          </div>
        </section>

        {/* Step 1: Template Selector */}
        <section className="step-section">
          <div className="step-heading-row">
            <h2 className="step-label">
              {lang === 'hinglish' ? '1. Kaun sa message?' : '1. Choose an occasion'}
            </h2>
            <span className="step-count">{filteredTemplates.length} templates</span>
          </div>

          {/* Search & Category Filter */}
          <div className="filter-bar">
            <div className="search-box">
              <Search size={14} className="search-ico" />
              <input
                type="text"
                placeholder={lang === 'hinglish' ? 'Template khojo...' : 'Search templates...'}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="cat-pills">
              {CATEGORIES.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  className={`cat-pill ${category === c.key ? 'active' : ''}`}
                  onClick={() => {
                    sound.playTap();
                    setCategory(c.key);
                  }}
                >
                  {c.label[lang]}
                </button>
              ))}
            </div>
          </div>

          {/* Template Grid */}
          <div className="tpls">
            {filteredTemplates.map((tpl) => {
              const isSelected = tpl.key === selectedKey;
              return (
                <button
                  key={tpl.key}
                  type="button"
                  className={`tpl ${isSelected ? 'selected' : ''}`}
                  onClick={() => {
                    sound.playTap();
                    setSelectedKey(tpl.key);
                    setActivePresetIdx(null);
                  }}
                >
                  <div className="tpl-img-wrap">
                    <TemplateThumbnail templateKey={tpl.key} />
                    <span className="tpl-badge">{tpl.badge}</span>
                  </div>
                  <div className="tpl-meta">
                    <div className="tpl-title">{tpl.title[lang]}</div>
                    <div className="tpl-sub">{tpl.subtitle[lang]}</div>
                    <span
                      role="button"
                      tabIndex={0}
                      className="tpl-demo-link"
                      onClick={(e) => {
                        e.stopPropagation();
                        sound.playTap();
                        setPreviewTargetUrl(`${window.location.origin}/${tpl.key}/`);
                        setShowPreviewModal(true);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.stopPropagation();
                          setPreviewTargetUrl(`${window.location.origin}/${tpl.key}/`);
                          setShowPreviewModal(true);
                        }
                      }}
                    >
                      {lang === 'hinglish' ? 'Try Demo 👀' : 'Try Demo 👀'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Step 2: Message Builder */}
        <section className="step-section">
          <h2 className="step-label">
            {lang === 'hinglish' ? '2. Message likho' : '2. Personalize your card'}
          </h2>

          <div className="form-card">
            {/* Sender Persona */}
            <div className="field-group">
              <label className="field-lbl">
                {lang === 'hinglish' ? 'Tum kaun ho? 🥰' : 'Who is sending? 🥰'}
              </label>
              <div className="seg" role="radiogroup">
                <button
                  type="button"
                  role="radio"
                  aria-checked={persona === 'b'}
                  className={`seg-opt ${persona === 'b' ? 'active' : ''}`}
                  onClick={() => {
                    sound.playTap();
                    setPersona('b');
                  }}
                >
                  <div className="seg-avatar-wrap">
                    <PersonaAvatar persona="b" mood="happy" size={62} />
                    {persona === 'b' && <span className="seg-pop">💗</span>}
                  </div>
                  <div className="seg-title">{lang === 'hinglish' ? 'Ladka hoon' : 'Boy / Him'}</div>
                  <div className="seg-sub">Boo Boo jaisa 👦</div>
                </button>

                <button
                  type="button"
                  role="radio"
                  aria-checked={persona === 'g'}
                  className={`seg-opt ${persona === 'g' ? 'active' : ''}`}
                  onClick={() => {
                    sound.playTap();
                    setPersona('g');
                  }}
                >
                  <div className="seg-avatar-wrap">
                    <PersonaAvatar persona="g" mood="shy" size={62} />
                    {persona === 'g' && <span className="seg-pop">💗</span>}
                  </div>
                  <div className="seg-title">{lang === 'hinglish' ? 'Ladki hoon' : 'Girl / Her'}</div>
                  <div className="seg-sub">Buggu jaisi 👧</div>
                </button>
              </div>
            </div>

            {/* Names */}
            <div className="name-grid">
              <div className="field-group">
                <label className="field-lbl" htmlFor="toInput">
                  {lang === 'hinglish' ? 'Unka naam' : 'Their name'}
                </label>
                <input
                  id="toInput"
                  type="text"
                  maxLength={20}
                  placeholder="Boo Boo"
                  value={toName}
                  onChange={(e) => setToName(e.target.value)}
                />
              </div>
              <div className="field-group">
                <label className="field-lbl" htmlFor="fromInput">
                  {lang === 'hinglish' ? 'Tumhara naam' : 'Your name'}
                </label>
                <input
                  id="fromInput"
                  type="text"
                  maxLength={20}
                  placeholder="Buggu"
                  value={fromName}
                  onChange={(e) => setFromName(e.target.value)}
                />
              </div>
            </div>

            {/* Real Photo Polaroid Uploader (Upgraded from fake-door!) */}
            <div className="photo-banner">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                hidden
                onChange={handlePhotoUpload}
              />
              {photoDataUrl ? (
                <div className="photo-attached-row">
                  <img src={photoDataUrl} alt="Polaroid preview" className="photo-mini-thumb" />
                  <div className="photo-attached-info">
                    <strong>{lang === 'hinglish' ? 'Polaroid photo jud gayi! 📸' : 'Polaroid attached! 📸'}</strong>
                    <span>
                      {lang === 'hinglish'
                        ? 'Final note ke saath dikhegi'
                        : 'Will appear inside the final note'}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="photo-remove-btn"
                    onClick={() => setPhotoDataUrl(undefined)}
                    aria-label="Remove photo"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="photo-upload-trigger"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={photoLoading}
                >
                  <div className="photo-left">
                    <span className="photo-ico">
                      <Camera size={18} />
                    </span>
                    <div>
                      <div className="photo-title">
                        {photoLoading
                          ? 'Compressing...'
                          : lang === 'hinglish'
                          ? 'Photo lagao (Polaroid)'
                          : 'Attach a Polaroid photo'}
                      </div>
                      <div className="photo-desc">
                        {lang === 'hinglish'
                          ? 'Apni photo ke saath aur special banao — Free ✨'
                          : 'Auto-compressed right into your share link ✨'}
                      </div>
                    </div>
                  </div>
                  <span className="prem-pill">Free 💌</span>
                </button>
              )}
            </div>

            {/* Message Textarea */}
            <div className="field-group">
              <div className="lbl-row">
                <label className="field-lbl" htmlFor="msgInput">
                  {lang === 'hinglish' ? 'Tumhara message' : 'Your message'}
                </label>
                <span className="char-count">{message.length}/260</span>
              </div>
              <textarea
                id="msgInput"
                rows={3}
                maxLength={260}
                placeholder={
                  lang === 'hinglish' ? 'Apne dil ki baat likho...' : 'Write something from the heart...'
                }
                value={message}
                onChange={(e) => {
                  setMessage(e.target.value);
                  setActivePresetIdx(null);
                }}
              />
            </div>

            {/* Preset Chips */}
            <div className="field-group">
              <div className="field-lbl small-mute">
                {lang === 'hinglish' ? 'Ya inme se ek chuno' : 'Or pick a quick preset'}
              </div>
              <div className="chips">
                {activeTemplate.presets[lang].map((preset, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className={`chip ${activePresetIdx === idx ? 'active' : ''}`}
                    onClick={() => {
                      sound.playTap();
                      setMessage(preset);
                      setActivePresetIdx(idx);
                    }}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            {/* Advanced Magic Accordion */}
            <div className="adv-box">
              <button
                type="button"
                className="adv-toggle"
                onClick={() => {
                  sound.playTap();
                  setShowAdvanced((v) => !v);
                }}
              >
                <span className="adv-toggle-left">
                  <Sparkles size={15} />
                  <span>
                    {lang === 'hinglish'
                      ? 'Extra Magic (Theme & Secret Lock)'
                      : 'Extra Magic (Theme & Secret Lock)'}
                  </span>
                </span>
                {showAdvanced ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </button>

              {showAdvanced && (
                <div className="adv-body">
                  {/* Theme Swatches */}
                  <div className="adv-row">
                    <div className="adv-lbl">
                      <Palette size={14} />
                      <span>{lang === 'hinglish' ? 'Card Theme' : 'Card Theme'}</span>
                    </div>
                    <div className="theme-swatches">
                      {Object.values(THEMES).map((th) => (
                        <button
                          key={th.id}
                          type="button"
                          className={`swatch-btn ${theme === th.id ? 'active' : ''}`}
                          onClick={() => {
                            sound.playTap();
                            setTheme(th.id);
                          }}
                        >
                          <span
                            className="swatch-dot"
                            style={{ background: th.swatch, borderColor: th.wine }}
                          />
                          <span>{th.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Secret Passcode */}
                  <div className="adv-row">
                    <div className="adv-lbl">
                      <Lock size={14} />
                      <span>
                        {lang === 'hinglish' ? 'Secret Passcode (Optional)' : 'Secret Passcode (Optional)'}
                      </span>
                    </div>
                    <div className="name-grid">
                      <input
                        type="text"
                        maxLength={16}
                        placeholder={lang === 'hinglish' ? 'Code (e.g. 1402)' : 'Passcode (e.g. 1402)'}
                        value={passcode}
                        onChange={(e) => setPasscode(e.target.value)}
                      />
                      <input
                        type="text"
                        maxLength={40}
                        placeholder={lang === 'hinglish' ? 'Hint (e.g. Hamari date)' : 'Hint (e.g. Our anniversary)'}
                        value={passcodeHint}
                        onChange={(e) => setPasscodeHint(e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Couple Keepsake Builder (12 Features) */}
            <CoupleStudioPanel
              lang={lang}
              toName={toName}
              fromName={fromName}
              occasion={occasion}
              setOccasion={setOccasion}
              togetherSince={togetherSince}
              setTogetherSince={setTogetherSince}
              countdowns={countdowns}
              setCountdowns={setCountdowns}
              memories={memories}
              setMemories={setMemories}
              photoBooth={photoBooth}
              setPhotoBooth={setPhotoBooth}
              gifts={gifts}
              setGifts={setGifts}
              proposalEnabled={proposalEnabled}
              setProposalEnabled={setProposalEnabled}
              proposalMsg={proposalMsg}
              setProposalMsg={setProposalMsg}
              loveList={loveList}
              setLoveList={setLoveList}
              promises={promises}
              setPromises={setPromises}
              poem={poem}
              setPoem={setPoem}
              partnerPrompt={partnerPrompt}
              setPartnerPrompt={setPartnerPrompt}
              onClearAllData={handleClearAllData}
            />

            {validationError && (
              <div className="pin-err-msg" role="alert">
                {validationError}{' '}
                {/sign in/i.test(validationError) && (
                  <button type="button" onClick={() => setLoginOpen(true)}
                    style={{ color: 'inherit', fontWeight: 700, textDecoration: 'underline' }}
                  >
                    Sign in →
                  </button>
                )}
              </div>
            )}

            <button type="button" className="btn full" disabled={photoLoading || generating} onClick={() => void handleGenerate(true)}>Preview free</button>
            {loginOpen && <div className="mohit-root" style={{minHeight:0}}><MohitAuthModal open onClose={() => setLoginOpen(false)} /></div>}
            <button type="button" className="btn primary full big-cta" onClick={() => void handleGenerate()} disabled={generating}>
              {generating
                ? lang === 'hinglish'
                  ? 'Short link ban raha hai... ✨'
                  : 'Creating short link... ✨'
                : lang === 'hinglish'
                ? 'Link banao 💌'
                : 'Create Magic Link 💌'}
            </button>
          </div>
        </section>

        {/* Generated Output Drawer */}
        {generatedUrl && (
          <section className="output-drawer" ref={outputRef}>
            <div className="out-badge">
              ✨ {lang === 'hinglish' ? 'Tumhara link taiyaar hai!' : 'Your magic link is ready!'}
              <span className="link-health-pill">
                {(generatedUrl.length / 1024).toFixed(1)} KB · {generatedUrl.length < 8000 ? 'Optimal' : 'Large'}
              </span>
            </div>

            <div className="link-box">
              <span className="link-text">{generatedUrl}</span>
            </div>

            <div className="out-actions">
              <button type="button" className="btn wa full" onClick={handleWhatsAppShare}>
                <Share2 size={16} />
                <span>{lang === 'hinglish' ? 'WhatsApp pe bhejo' : 'Share on WhatsApp'}</span>
              </button>

              <div className="out-grid-2">
                <button type="button" className="btn soft" onClick={() => handleCopy()}>
                  {copied ? <Check size={15} /> : <Copy size={15} />}
                  <span>
                    {copied
                      ? lang === 'hinglish'
                        ? 'Copy ho gaya ✓'
                        : 'Copied ✓'
                      : lang === 'hinglish'
                      ? 'Link copy karo'
                      : 'Copy link'}
                  </span>
                </button>

                <button type="button" className="btn soft" onClick={() => setShowQrModal(true)}>
                  <QrCode size={15} />
                  <span>{lang === 'hinglish' ? 'QR Code' : 'QR Code'}</span>
                </button>
              </div>

              <div className="out-grid-2">
                <button
                  type="button"
                  className="btn soft"
                  onClick={() => {
                    setPreviewTargetUrl(generatedUrl);
                    setShowPreviewModal(true);
                  }}
                >
                  <Smartphone size={15} />
                  <span>{lang === 'hinglish' ? 'Live Preview 👀' : 'Live Preview 👀'}</span>
                </button>

                <a
                  href={generatedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn soft link-btn"
                >
                  <ExternalLink size={15} />
                  <span>{lang === 'hinglish' ? 'Naye tab mein kholo' : 'Open in new tab'}</span>
                </a>
              </div>

              {typeof navigator !== 'undefined' && 'share' in navigator && (
                <button type="button" className="btn outline full" onClick={handleNativeShare}>
                  {lang === 'hinglish' ? 'Aur apps se share karo' : 'Share via other apps'}
                </button>
              )}

              <div className="email-card-row">
                <input
                  type="email"
                  placeholder={lang === 'hinglish' ? 'Unka email (direct bhejne ke liye)' : 'Send card directly to email...'}
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                />
                <button type="button" className="mini-add-btn wide" onClick={handleSendCardEmail}>
                  <Mail size={14} />
                  <span>Send</span>
                </button>
              </div>
              {emailSentMsg && <p className="legal-sub" style={{ margin: 0, textAlign: 'center' }}>{emailSentMsg}</p>}
            </div>
          </section>
        )}

        {/* Footer */}
        <SiteFooter />
      </div>

      {(() => {
        const activeProduct = products.find((p) => p.templateKey === selectedKey);
        if (!activeProduct || activeProduct.price <= 0) return null;
        return (
          <ProUpgradeModal
            open={showProModal}
            templateSlug={activeProduct.slug}
            templateTitle={activeProduct.title}
            templatePriceInr={activeProduct.price}
            onClose={() => setShowProModal(false)}
            onUnlocked={() => {
              void refreshUserEntitlements();
            }}
            onContinue={() => {
              setShowProModal(false);
              setValidationError(null);
            }}
          />
        );
      })()}

      {/* QR Code Modal */}
      {showQrModal && generatedUrl && (
        <div className="modal-backdrop" onClick={() => setShowQrModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h3>{lang === 'hinglish' ? 'Scan karke kholo 📱' : 'Scan to open 📱'}</h3>
              <button type="button" className="modal-close" aria-label="Close" onClick={() => setShowQrModal(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="qr-frame">
              <QRCodeSVG value={generatedUrl} size={200} bgColor="#FFFCF7" fgColor="#2B2320" />
            </div>
            <p className="modal-sub">
              {lang === 'hinglish'
                ? 'Iska screenshot lo ya gift pe print karke lagao!'
                : 'Screenshot this QR or print it on a physical gift tag!'}
            </p>
            <button type="button" className="btn primary full" onClick={() => handleCopy()}>
              {copied ? 'Copied ✓' : 'Copy Link'}
            </button>
          </div>
        </div>
      )}

      {/* Live Phone Preview Modal */}
      {showPreviewModal && (previewTargetUrl || generatedUrl) && (
        <div className="modal-backdrop" onClick={() => setShowPreviewModal(false)}>
          <div className="phone-preview-shell" onClick={(e) => e.stopPropagation()}>
            <div className="phone-preview-bar">
              <span>{lang === 'hinglish' ? 'Live Recipient Preview' : 'Live Recipient Preview'}</span>
              <button type="button" className="modal-close" aria-label="Close" onClick={() => setShowPreviewModal(false)}>
                <X size={18} />
              </button>
            </div>
            <DevicePreview fill>
            <iframe
              ref={frame => { if (frame && previewTargetUrl?.endsWith('#preview')) Object.assign(frame, { giftPreview: privatePreview }); }}
              src={previewTargetUrl || generatedUrl || ''}
              title="Card Live Preview"
              className="phone-preview-iframe"
            />
            </DevicePreview>
          </div>
        </div>
      )}

      {/* History Modal */}
      {showHistoryModal && (
        <div className="modal-backdrop" onClick={() => setShowHistoryModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h3>{lang === 'hinglish' ? 'Pichle banaye cards 💌' : 'Your recent cards 💌'}</h3>
              <button type="button" className="modal-close" aria-label="Close" onClick={() => setShowHistoryModal(false)}>
                <X size={18} />
              </button>
            </div>
            {history.length === 0 ? (
              <p className="modal-sub">
                {lang === 'hinglish'
                  ? 'Abhi tak koi card nahi banaya. Pehla card banao!'
                  : 'No cards created yet. Build your first one!'}
              </p>
            ) : (
              <div className="history-list">
                {history.map((item) => {
                  const tpl = getTemplateByKey(item.payload.k);
                  return (
                    <div key={item.id} className="history-item">
                      <div className="history-info" onClick={() => loadFromHistory(item)}>
                        <span className="history-emoji">{tpl.badge}</span>
                        <div>
                          <div className="history-title">
                            {tpl.title[lang]} → {item.payload.t}
                          </div>
                          <div className="history-msg">{item.payload.m}</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="history-copy"
                        onClick={() => handleCopy(item.url)}
                        title="Copy link"
                      >
                        <Copy size={14} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
