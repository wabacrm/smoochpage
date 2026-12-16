import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Camera,
  Eye,
  Flower2,
  GripVertical,
  Home,
  Layers,
  Mail,
  Ribbon,
  RotateCw,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { apiRequest, getFreshIdToken } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { bouquetCheckoutPath, bouquetPreviewPath, ROUTES } from '../../routes';
import { defaultBouquetAiService } from '../ai/bouquetAi';
import {
  BOUQUET_ADDONS,
  BOW_STYLES,
  FLOWER_CATEGORIES,
  FLOWER_VARIETIES,
  getVarietyById,
  HANDLE_FINISHES,
  HANDLE_SHAPES,
  HANDLE_STYLES,
  RIBBON_COLORS,
  RIBBON_STYLES,
  STATIONERY_PAPERS,
  STUDIO_SCENES,
  WRAP_COLORS,
  WRAP_MATERIALS,
} from '../catalog/bouquetCatalog';
import { BouquetStage3D, type CameraPreset } from '../components/BouquetStage3D';
import {
  calculateBouquetPricing,
  createDefaultBouquetConfig,
  createFlowerInstanceId,
  MAX_DEDICATION_CHARS,
  MAX_SECRET_MESSAGE_CHARS,
} from '../pricing';
import type {
  BouquetConfig,
  BouquetLifecycleState,
  FlowerCategoryId,
  ShadeKey,
  StudioSceneId,
} from '../types';
import '../bouquet.css';

type EditorTab = 'flowers' | 'wraps' | 'handles' | 'ribbons' | 'addons' | 'studio' | 'messages';

const DRAFT_STORAGE_KEY = 'smooch_bouquet_draft_v1';

const TABS: readonly { id: EditorTab; label: string; icon: React.ReactNode }[] = [
  { id: 'flowers', label: 'Flowers', icon: <Flower2 size={18} /> },
  { id: 'wraps', label: 'Wraps', icon: <Layers size={18} /> },
  { id: 'handles', label: 'Handles', icon: <GripVertical size={18} /> },
  { id: 'ribbons', label: 'Ribbons', icon: <Ribbon size={18} /> },
  { id: 'addons', label: 'Extras', icon: <Sparkles size={18} /> },
  { id: 'studio', label: 'Studio', icon: <Camera size={18} /> },
  { id: 'messages', label: 'Messages', icon: <Mail size={18} /> },
];

export const BouquetCreatePage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();

  const [config, setConfig] = useState<BouquetConfig>(() => {
    try {
      const raw = sessionStorage.getItem(DRAFT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as BouquetConfig;
        if (parsed && Array.isArray(parsed.flowers)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return createDefaultBouquetConfig();
  });

  const [tab, setTab] = useState<EditorTab>('flowers');
  const [category, setCategory] = useState<FlowerCategoryId | 'all'>('all');
  const [search, setSearch] = useState('');
  const [shadeChoice, setShadeChoice] = useState<Record<string, ShadeKey>>({});
  const [qtyChoice, setQtyChoice] = useState<Record<string, number>>({});
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('front');
  const [autoRotate, setAutoRotate] = useState(false);
  const [selectedFlowerId, setSelectedFlowerId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [lifecycle, setLifecycle] = useState<BouquetLifecycleState>(() =>
    config.flowers.length === 0 ? 'empty' : 'editing'
  );
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  const [pinInput, setPinInput] = useState('');
  const [pinEnabled, setPinEnabled] = useState(false);
  const [audioUploading, setAudioUploading] = useState(false);
  const [audioNotice, setAudioNotice] = useState<string | null>(null);

  // Resume from backend ?id= when signed in
  const requestedDraftId = searchParams.get('id');
  useEffect(() => {
    if (!requestedDraftId || !user) return;
    let cancelled = false;
    void apiRequest<{ ok?: boolean; bouquet?: { id: string; config: BouquetConfig } }>(
      `/api/bouquet.php?action=get_draft&id=${encodeURIComponent(requestedDraftId)}`,
      { auth: true }
    )
      .then((res) => {
        if (!cancelled && res?.ok && res.bouquet?.config) {
          setConfig({
            ...res.bouquet.config,
            id: res.bouquet.id,
            audioUrl: (res.bouquet as { audio_url?: string | null }).audio_url ?? res.bouquet.config.audioUrl ?? null,
            pinEnabled: Boolean((res.bouquet as { pin_enabled?: boolean }).pin_enabled),
          });
          setPinEnabled(Boolean((res.bouquet as { pin_enabled?: boolean }).pin_enabled));
          setLifecycle(res.bouquet.config.flowers.length > 0 ? 'saved' : 'empty');
        }
      })
      .catch(() => {
        // Ignore if draft table not yet migrated
      });
    return () => {
      cancelled = true;
    };
  }, [requestedDraftId, user]);

  // Keep session draft synchronized
  useEffect(() => {
    try {
      sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(config));
    } catch {
      // ignore
    }
  }, [config]);

  const pricing = useMemo(() => calculateBouquetPricing(config), [config]);

  const filteredVarieties = useMemo(() => {
    const q = search.trim().toLowerCase();
    return FLOWER_VARIETIES.filter((v) => {
      if (category !== 'all' && v.category !== category) return false;
      if (!q) return true;
      return (
        v.name.toLowerCase().includes(q) ||
        v.species.toLowerCase().includes(q) ||
        v.description.toLowerCase().includes(q)
      );
    });
  }, [category, search]);

  const addFlower = (varietyId: string) => {
    const shade = shadeChoice[varietyId] ?? 'medium';
    const qty = Math.max(1, Math.min(12, qtyChoice[varietyId] ?? 1));
    setConfig((prev) => {
      const startSlot = prev.flowers.length;
      const added = Array.from({ length: qty }).map((_, i) => ({
        instanceId: createFlowerInstanceId(),
        varietyId,
        shade,
        slotIndex: startSlot + i,
        secretMessage: '',
      }));
      return {
        ...prev,
        flowers: [...prev.flowers, ...added],
        updatedAt: Date.now(),
      };
    });
    setLifecycle('editing');
  };

  const handleSaveDraft = async (): Promise<string | null> => {
    setLifecycle('saving');
    setSaveMsg(null);
    if (!user) {
      setLifecycle('saved');
      setSaveMsg('Saved in session — sign in anytime to sync to your account.');
      return config.id || 'session';
    }
    try {
      const res = await apiRequest<{ ok?: boolean; id?: string }>('/api/bouquet.php?action=save_draft', {
        method: 'POST',
        auth: true,
        body: {
          id: config.id,
          config,
          pin_enabled: pinEnabled,
          ...(pinEnabled && pinInput.trim().length >= 4 ? { pin: pinInput.trim() } : {}),
        },
      });
      if (res?.ok && res.id) {
        setConfig((prev) => ({ ...prev, id: res.id!, pinEnabled }));
        setLifecycle('saved');
        setSaveMsg('Draft saved to your account.');
        return res.id;
      }
    } catch {
      setLifecycle('editing');
      setSaveMsg('Saved in browser session (backend bouquet table pending migration).');
      return config.id || 'session';
    }
    return config.id || 'session';
  };

  const handleAudioUpload = async (file: File | null) => {
    if (!file) return;
    if (!user) {
      setAudioNotice('Sign in first to upload background music.');
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setAudioNotice('Audio must be 20 MB or smaller (MP3, WAV, or OGG).');
      return;
    }
    setAudioUploading(true);
    setAudioNotice(null);
    try {
      let draftId = config.id;
      if (!draftId || draftId === 'session') {
        draftId = await handleSaveDraft();
      }
      if (!draftId || draftId === 'session') {
        setAudioNotice('Could not save draft before uploading audio.');
        return;
      }
      const token = await getFreshIdToken();
      const fd = new FormData();
      fd.append('bouquet_id', draftId);
      fd.append('file', file);
      const resp = await fetch('/api/bouquet-audio.php?action=upload', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: fd,
      });
      const json = (await resp.json()) as { ok?: boolean; audio_url?: string; error?: string };
      if (!resp.ok || !json.ok || !json.audio_url) {
        setAudioNotice(json.error || 'Audio upload failed.');
        return;
      }
      setConfig((prev) => ({ ...prev, id: draftId, audioUrl: json.audio_url }));
      setAudioNotice('Background audio attached!');
    } catch (e) {
      setAudioNotice(e instanceof Error ? e.message : 'Audio upload failed.');
    } finally {
      setAudioUploading(false);
    }
  };

  const handleRemoveAudio = async () => {
    if (!config.id || config.id === 'session' || !user) {
      setConfig((prev) => ({ ...prev, audioUrl: null }));
      return;
    }
    setAudioUploading(true);
    try {
      await apiRequest('/api/bouquet-audio.php?action=delete', {
        method: 'POST',
        auth: true,
        body: { bouquet_id: config.id },
      });
      setConfig((prev) => ({ ...prev, audioUrl: null }));
      setAudioNotice('Background audio removed.');
    } catch {
      setAudioNotice('Could not remove audio.');
    } finally {
      setAudioUploading(false);
    }
  };

  const handleAiGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiPrompt.trim()) return;
    const result = await defaultBouquetAiService.generateFromPrompt(aiPrompt);
    setConfig((prev) => ({
      ...result.config,
      id: prev.id,
      messages: prev.messages,
    }));
    setAiNotice(result.summary);
    setLifecycle('editing');
  };

  return (
    <div className="bq-root">
      <div className="bq-editor-shell">
        {/* Left Navigation Icon Rail */}
        <nav className="bq-rail" aria-label="Bouquet Studio sections">
          <Link to={ROUTES.bouquet} className="bq-rail-home" aria-label="Bouquet Studio home" title="Bouquet Studio home">
            <Home size={18} />
          </Link>
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`bq-rail-btn ${tab === t.id ? 'active' : ''}`}
              onClick={() => setTab(t.id)}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </nav>

        {/* Customization Drawer */}
        <aside className="bq-drawer" aria-label="Bouquet customization panel">
          <div className="bq-drawer-scroll">
            {tab === 'flowers' && (
              <>
                <div className="bq-drawer-kicker">The Flower World · {FLOWER_VARIETIES.length} Varieties</div>
                <h2 className="bq-drawer-title">Pick every bloom</h2>
                <p className="bq-drawer-sub">
                  {FLOWER_VARIETIES.length} varieties across {FLOWER_VARIETIES.length * 3} shades. Select a shade, choose stems, and watch it bloom in 3D (₹1/stem).
                </p>

                <div className="bq-search-box">
                  <Search size={15} />
                  <input
                    type="search"
                    placeholder="Search lotus, roses, orchids, shades…"
                    aria-label="Search flowers"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>

                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, fontWeight: 600, marginBottom: 10, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={config.autoArrange}
                    onChange={(e) => setConfig((p) => ({ ...p, autoArrange: e.target.checked, updatedAt: Date.now() }))}
                  />
                  <span>Florist auto-arrange</span>
                </label>

                <div className="bq-cat-pills" role="tablist" aria-label="Flower categories">
                  {FLOWER_CATEGORIES.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className={`bq-cat-pill ${category === c.id ? 'active' : ''}`}
                      onClick={() => setCategory(c.id)}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>

                <div className="bq-flower-grid">
                  {filteredVarieties.map((v) => {
                    const activeShade = shadeChoice[v.id] ?? 'medium';
                    const shadeObj = v.shades[activeShade];
                    const qty = qtyChoice[v.id] ?? 1;
                    return (
                      <div key={v.id} className="bq-flower-card">
                        <div className="bq-flower-thumb">
                          <span
                            className="bq-flower-bloom-dot"
                            style={{ background: shadeObj.hex }}
                            aria-hidden="true"
                          >
                            <span className="bq-flower-bloom-core" style={{ background: shadeObj.centerHex }} />
                          </span>
                        </div>
                        <h3 className="bq-flower-name">{v.name}</h3>
                        <p className="bq-flower-desc">{v.description}</p>
                        <div className="bq-shade-row" role="group" aria-label={`${v.name} shade`}>
                          {(['light', 'medium', 'dark'] as const).map((sk) => (
                            <button
                              key={sk}
                              type="button"
                              className={`bq-shade-dot ${activeShade === sk ? 'active' : ''}`}
                              style={{ background: v.shades[sk].hex }}
                              title={v.shades[sk].label}
                              aria-label={`${v.name} ${v.shades[sk].label}`}
                              onClick={() => setShadeChoice((p) => ({ ...p, [v.id]: sk }))}
                            />
                          ))}
                        </div>
                        <div className="bq-qty-row">
                          <div className="bq-stepper">
                            <button
                              type="button"
                              aria-label={`Decrease ${v.name}`}
                              onClick={() => setQtyChoice((p) => ({ ...p, [v.id]: Math.max(1, (p[v.id] ?? 1) - 1) }))}
                            >
                              −
                            </button>
                            <span>{qty}</span>
                            <button
                              type="button"
                              aria-label={`Increase ${v.name}`}
                              onClick={() => setQtyChoice((p) => ({ ...p, [v.id]: Math.min(12, (p[v.id] ?? 1) + 1) }))}
                            >
                              +
                            </button>
                          </div>
                          <button type="button" className="bq-add-btn" onClick={() => addFlower(v.id)}>
                            Add ♡
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {tab === 'wraps' && (
              <>
                <div className="bq-drawer-kicker">Layered Paper</div>
                <h2 className="bq-drawer-title">Wrapping layers</h2>
                <p className="bq-drawer-sub">Add up to 3 concentric layers with distinct materials and colors.</p>

                {config.wraps.map((w, idx) => (
                  <div key={idx} className="bq-section-block">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <h4 style={{ margin: 0 }}>Layer {idx + 1}</h4>
                      {config.wraps.length > 1 && (
                        <button
                          type="button"
                          className="bq-cat-pill"
                          onClick={() =>
                            setConfig((p) => ({
                              ...p,
                              wraps: p.wraps.filter((_, i) => i !== idx).map((l, i) => ({ ...l, layerIndex: i as 0 | 1 | 2 })),
                            }))
                          }
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <select
                      className="bq-input"
                      style={{ marginBottom: 10 }}
                      value={w.materialId}
                      onChange={(e) =>
                        setConfig((p) => ({
                          ...p,
                          wraps: p.wraps.map((l, i) => (i === idx ? { ...l, materialId: e.target.value } : l)),
                        }))
                      }
                    >
                      {WRAP_MATERIALS.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                    <div className="bq-swatch-row">
                      {WRAP_COLORS.map((c) => (
                        <button
                          key={c.hex}
                          type="button"
                          className={`bq-swatch ${w.colorHex === c.hex ? 'active' : ''}`}
                          style={{ background: c.hex }}
                          title={c.name}
                          onClick={() =>
                            setConfig((p) => ({
                              ...p,
                              wraps: p.wraps.map((l, i) => (i === idx ? { ...l, colorHex: c.hex } : l)),
                            }))
                          }
                        />
                      ))}
                    </div>
                  </div>
                ))}

                {config.wraps.length < 3 && (
                  <button
                    type="button"
                    className="bq-navy-cta"
                    style={{ width: '100%', height: 42, fontSize: 12 }}
                    onClick={() =>
                      setConfig((p) => ({
                        ...p,
                        wraps: [
                          ...p.wraps,
                          {
                            layerIndex: p.wraps.length as 0 | 1 | 2,
                            materialId: 'korean-matte',
                            colorHex: WRAP_COLORS[p.wraps.length % WRAP_COLORS.length].hex,
                          },
                        ],
                      }))
                    }
                  >
                    + Add Wrap Layer
                  </button>
                )}
              </>
            )}

            {tab === 'handles' && (
              <>
                <div className="bq-drawer-kicker">Stem Finish</div>
                <h2 className="bq-drawer-title">Handles</h2>
                <p className="bq-drawer-sub">Tailor the handle style, finish, shape, and proportions.</p>

                <div className="bq-section-block">
                  <h4>Style</h4>
                  <select
                    className="bq-input"
                    value={config.handle.styleId}
                    onChange={(e) => setConfig((p) => ({ ...p, handle: { ...p.handle, styleId: e.target.value } }))}
                  >
                    {HANDLE_STYLES.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>

                <div className="bq-section-block">
                  <h4>Finish &amp; Shape</h4>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <select
                      className="bq-input"
                      value={config.handle.finishId}
                      onChange={(e) => setConfig((p) => ({ ...p, handle: { ...p.handle, finishId: e.target.value } }))}
                    >
                      {HANDLE_FINISHES.map((f) => (
                        <option key={f.id} value={f.id}>{f.name}</option>
                      ))}
                    </select>
                    <select
                      className="bq-input"
                      value={config.handle.shapeId}
                      onChange={(e) => setConfig((p) => ({ ...p, handle: { ...p.handle, shapeId: e.target.value } }))}
                    >
                      {HANDLE_SHAPES.map((s) => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="bq-section-block">
                  <h4>Proportions ({Math.round(config.handle.proportion * 100)}%)</h4>
                  <input
                    type="range"
                    min={0.75}
                    max={1.35}
                    step={0.05}
                    value={config.handle.proportion}
                    style={{ width: '100%', accentColor: '#1D223B' }}
                    onChange={(e) => setConfig((p) => ({ ...p, handle: { ...p.handle, proportion: Number(e.target.value) } }))}
                  />
                </div>

                <div className="bq-section-block">
                  <h4>Color</h4>
                  <div className="bq-swatch-row">
                    {WRAP_COLORS.map((c) => (
                      <button
                        key={c.hex}
                        type="button"
                        className={`bq-swatch ${config.handle.colorHex === c.hex ? 'active' : ''}`}
                        style={{ background: c.hex }}
                        title={c.name}
                        onClick={() => setConfig((p) => ({ ...p, handle: { ...p.handle, colorHex: c.hex } }))}
                      />
                    ))}
                  </div>
                </div>
              </>
            )}

            {tab === 'ribbons' && (
              <>
                <div className="bq-drawer-kicker">Finishing Tie</div>
                <h2 className="bq-drawer-title">Ribbons &amp; Bows</h2>
                <div className="bq-section-block">
                  <h4>Ribbon Material</h4>
                  <select
                    className="bq-input"
                    value={config.ribbon.styleId}
                    onChange={(e) => setConfig((p) => ({ ...p, ribbon: { ...p.ribbon, styleId: e.target.value } }))}
                  >
                    {RIBBON_STYLES.map((r) => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                  </select>
                </div>
                <div className="bq-section-block">
                  <h4>Bow Style</h4>
                  <select
                    className="bq-input"
                    value={config.ribbon.bowId}
                    onChange={(e) => setConfig((p) => ({ ...p, ribbon: { ...p.ribbon, bowId: e.target.value } }))}
                  >
                    {BOW_STYLES.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>
                <div className="bq-section-block">
                  <h4>Ribbon Color</h4>
                  <div className="bq-swatch-row">
                    {RIBBON_COLORS.map((c) => (
                      <button
                        key={c.hex}
                        type="button"
                        className={`bq-swatch ${config.ribbon.colorHex === c.hex ? 'active' : ''}`}
                        style={{ background: c.hex }}
                        title={c.name}
                        onClick={() => setConfig((p) => ({ ...p, ribbon: { ...p.ribbon, colorHex: c.hex } }))}
                      />
                    ))}
                  </div>
                </div>
              </>
            )}

            {tab === 'addons' && (
              <>
                <div className="bq-drawer-kicker">Greenery &amp; Accents</div>
                <h2 className="bq-drawer-title">Add-ons</h2>
                <p className="bq-drawer-sub">Add foliage, pearls, butterflies, and crystals (₹1 each).</p>
                {BOUQUET_ADDONS.map((item) => {
                  const current = config.addons.find((a) => a.addonId === item.id)?.quantity ?? 0;
                  const setQty = (next: number) => {
                    const clamped = Math.max(0, Math.min(12, next));
                    setConfig((p) => {
                      const rest = p.addons.filter((a) => a.addonId !== item.id);
                      return {
                        ...p,
                        addons: clamped > 0 ? [...rest, { addonId: item.id, quantity: clamped }] : rest,
                      };
                    });
                  };
                  return (
                    <div key={item.id} className="bq-section-block" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                      <div>
                        <strong style={{ fontSize: 13 }}>{item.name}</strong>
                        <div style={{ fontSize: 11, color: '#64667A' }}>{item.group === 'greenery' ? 'Foliage' : 'Accent'} · ₹1</div>
                      </div>
                      <div className="bq-stepper">
                        <button type="button" onClick={() => setQty(current - 1)}>−</button>
                        <span>{current}</span>
                        <button type="button" onClick={() => setQty(current + 1)}>+</button>
                      </div>
                    </div>
                  );
                })}
              </>
            )}

            {tab === 'studio' && (
              <>
                <div className="bq-drawer-kicker">Backdrop &amp; Light</div>
                <h2 className="bq-drawer-title">Studio Scene</h2>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  {(Object.keys(STUDIO_SCENES) as StudioSceneId[]).map((sid) => {
                    const sc = STUDIO_SCENES[sid];
                    const active = config.studio === sid;
                    return (
                      <button
                        key={sid}
                        type="button"
                        onClick={() => setConfig((p) => ({ ...p, studio: sid }))}
                        style={{
                          padding: 12,
                          borderRadius: 14,
                          border: active ? '2px solid #1D223B' : '1px solid rgba(29,34,59,0.12)',
                          background: sc.bgHex,
                          color: sc.isDark ? '#FFFFFF' : '#1D223B',
                          fontWeight: 700,
                          fontSize: 12.5,
                          cursor: 'pointer',
                          textAlign: 'left',
                        }}
                      >
                        {sc.name}
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {tab === 'messages' && (
              <>
                <div className="bq-drawer-kicker">Personal Notes</div>
                <h2 className="bq-drawer-title">Messages</h2>

                <div className="bq-section-block">
                  <h4>Recipient &amp; Sender</h4>
                  <input
                    type="text"
                    className="bq-input"
                    placeholder="Recipient name"
                    style={{ marginBottom: 8 }}
                    value={config.messages.recipientName}
                    onChange={(e) =>
                      setConfig((p) => ({ ...p, messages: { ...p.messages, recipientName: e.target.value } }))
                    }
                  />
                  <input
                    type="text"
                    className="bq-input"
                    placeholder="Your name"
                    value={config.messages.senderName}
                    onChange={(e) =>
                      setConfig((p) => ({ ...p, messages: { ...p.messages, senderName: e.target.value } }))
                    }
                  />
                </div>

                <div className="bq-section-block">
                  <h4>Dedication ({config.messages.dedication.length}/{MAX_DEDICATION_CHARS})</h4>
                  <textarea
                    rows={3}
                    maxLength={MAX_DEDICATION_CHARS}
                    className="bq-textarea"
                    placeholder="Write a heartfelt note…"
                    value={config.messages.dedication}
                    onChange={(e) =>
                      setConfig((p) => ({
                        ...p,
                        messages: { ...p.messages, dedication: e.target.value.slice(0, MAX_DEDICATION_CHARS) },
                      }))
                    }
                  />
                </div>

                <div className="bq-section-block">
                  <h4>Stationery Paper</h4>
                  <div className="bq-swatch-row">
                    {STATIONERY_PAPERS.map((sp) => (
                      <button
                        key={sp.id}
                        type="button"
                        className={`bq-cat-pill ${config.messages.stationeryId === sp.id ? 'active' : ''}`}
                        onClick={() =>
                          setConfig((p) => ({ ...p, messages: { ...p.messages, stationeryId: sp.id } }))
                        }
                      >
                        {sp.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bq-section-block">
                  <h4>Secret Flower Messages ({config.flowers.length} stems)</h4>
                  {config.flowers.length === 0 ? (
                    <p style={{ fontSize: 12, color: '#64667A', margin: 0 }}>
                      Add flowers first to attach secret notes to individual blooms.
                    </p>
                  ) : (
                    config.flowers.map((f, idx) => {
                      const v = getVarietyById(f.varietyId);
                      const isSel = selectedFlowerId === f.instanceId;
                      return (
                        <div
                          key={f.instanceId}
                          style={{
                            marginBottom: 10,
                            padding: 8,
                            borderRadius: 10,
                            border: isSel ? '1.5px solid #C8385A' : '1px solid transparent',
                            background: isSel ? '#FFF5F7' : 'transparent',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                            <label style={{ fontSize: 11.5, fontWeight: 700 }}>
                              #{idx + 1} {v?.name || f.varietyId}
                            </label>
                            <button
                              type="button"
                              className="bq-cat-pill"
                              style={{ padding: '2px 8px', fontSize: 10.5 }}
                              onClick={() =>
                                setConfig((p) => ({
                                  ...p,
                                  flowers: p.flowers
                                    .filter((fl) => fl.instanceId !== f.instanceId)
                                    .map((fl, nIdx) => ({ ...fl, slotIndex: nIdx })),
                                }))
                              }
                            >
                              Remove
                            </button>
                          </div>
                          <input
                            type="text"
                            maxLength={MAX_SECRET_MESSAGE_CHARS}
                            className="bq-input"
                            placeholder="Secret note for this bloom (max 200 chars)"
                            value={f.secretMessage}
                            onFocus={() => setSelectedFlowerId(f.instanceId)}
                            onChange={(e) =>
                              setConfig((p) => ({
                                ...p,
                                flowers: p.flowers.map((fl) =>
                                  fl.instanceId === f.instanceId
                                    ? { ...fl, secretMessage: e.target.value.slice(0, MAX_SECRET_MESSAGE_CHARS) }
                                    : fl
                                ),
                              }))
                            }
                          />
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="bq-section-block">
                  <h4>Background Audio (MP3 / WAV / OGG, max 20 MB)</h4>
                  {config.audioUrl ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <audio controls src={config.audioUrl} style={{ width: '100%', height: 36 }} />
                      <button
                        type="button"
                        className="bq-cat-pill"
                        disabled={audioUploading}
                        onClick={() => void handleRemoveAudio()}
                      >
                        Remove Audio
                      </button>
                    </div>
                  ) : (
                    <input
                      type="file"
                      accept=".mp3,.wav,.ogg,audio/mpeg,audio/wav,audio/ogg"
                      disabled={audioUploading}
                      onChange={(e) => void handleAudioUpload(e.target.files?.[0] ?? null)}
                      style={{ fontSize: 12 }}
                    />
                  )}
                  {audioNotice && (
                    <p style={{ fontSize: 11.5, color: '#64667A', margin: '6px 0 0' }}>{audioNotice}</p>
                  )}
                </div>

                <div className="bq-section-block">
                  <h4>Recipient Privacy &amp; Custom URL</h4>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, marginBottom: 8, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={pinEnabled}
                      onChange={(e) => setPinEnabled(e.target.checked)}
                    />
                    <span>Protect reveal with a 4–12 digit PIN</span>
                  </label>
                  {pinEnabled && (
                    <input
                      type="password"
                      maxLength={12}
                      className="bq-input"
                      placeholder={config.pinEnabled ? 'Enter new PIN to change (4–12 chars)' : 'Enter 4–12 char PIN'}
                      value={pinInput}
                      onChange={(e) => setPinInput(e.target.value)}
                      style={{ marginBottom: 10 }}
                    />
                  )}
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, marginBottom: 6, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={config.customUrlEnabled}
                      onChange={(e) =>
                        setConfig((p) => ({ ...p, customUrlEnabled: e.target.checked }))
                      }
                    />
                    <span>Custom /b/your-name URL (+₹49)</span>
                  </label>
                  {config.customUrlEnabled && (
                    <input
                      type="text"
                      maxLength={48}
                      className="bq-input"
                      placeholder="e.g. for-ananya-birthday"
                      value={config.customSlug}
                      onChange={(e) =>
                        setConfig((p) => ({
                          ...p,
                          customSlug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'),
                        }))
                      }
                    />
                  )}
                </div>
              </>
            )}
          </div>
        </aside>

        {/* Interactive 3D Stage */}
        <main className="bq-stage-pane">
          <div className="bq-hud-top">
            <div className="bq-hud-group">
              {(['front', 'top', 'angle'] as const).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={`bq-hud-pill ${cameraPreset === preset ? 'active' : ''}`}
                  onClick={() => setCameraPreset(preset)}
                >
                  {preset[0].toUpperCase() + preset.slice(1)}
                </button>
              ))}
              <button
                type="button"
                className={`bq-hud-pill ${autoRotate ? 'active' : ''}`}
                onClick={() => setAutoRotate((r) => !r)}
              >
                <RotateCw size={13} />
                <span>Spin</span>
              </button>
              {config.flowers.length > 0 && !confirmClear && (
                <button type="button" className="bq-hud-pill" onClick={() => setConfirmClear(true)}>
                  <Trash2 size={13} />
                  <span>Clear</span>
                </button>
              )}
              {confirmClear && (
                <>
                  <button
                    type="button"
                    className="bq-hud-pill"
                    style={{ background: '#FEE2E2', color: '#B91C1C' }}
                    onClick={() => {
                      setConfig(createDefaultBouquetConfig());
                      setConfirmClear(false);
                      setLifecycle('empty');
                    }}
                  >
                    Confirm Clear
                  </button>
                  <button type="button" className="bq-hud-pill" onClick={() => setConfirmClear(false)}>
                    Cancel
                  </button>
                </>
              )}
            </div>

            <div className="bq-hud-group">
              <span className="bq-hud-pill">
                {pricing.totalPieces} pcs · ₹{pricing.totalInr}
              </span>
              <button
                type="button"
                className="bq-hud-pill"
                onClick={() => void handleSaveDraft()}
              >
                {lifecycle === 'saving' ? 'Saving…' : 'Save Draft'}
              </button>
              <button
                type="button"
                className="bq-hud-pill primary"
                disabled={config.flowers.length === 0}
                onClick={async () => {
                  const id = (await handleSaveDraft()) || 'session';
                  navigate(bouquetPreviewPath(id));
                }}
              >
                <Eye size={14} />
                <span>Preview</span>
              </button>
            </div>
          </div>

          <BouquetStage3D
            config={config}
            cameraPreset={cameraPreset}
            autoRotate={autoRotate}
            selectedInstanceId={selectedFlowerId}
            onSelectFlower={(f) => {
              setSelectedFlowerId(f.instanceId);
              setTab('messages');
            }}
          />

          <div className="bq-hud-bottom">
            <form className="bq-ai-bar" onSubmit={(e) => void handleAiGenerate(e)}>
              <Sparkles size={14} color="#C8385A" />
              <input
                type="text"
                placeholder="AI Florist: “Pastel pink roses & lavender Korean wrap”"
                aria-label="Describe bouquet for AI Florist"
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
              />
              <button type="submit">Arrange</button>
            </form>

            {(saveMsg || aiNotice) && (
              <div className="bq-hud-pill" style={{ pointerEvents: 'auto' }}>
                {saveMsg || aiNotice}
              </div>
            )}

            {config.flowers.length > 0 && (
              <button
                type="button"
                className="bq-hud-pill primary"
                style={{ pointerEvents: 'auto' }}
                onClick={async () => {
                  const id = (await handleSaveDraft()) || 'session';
                  navigate(bouquetCheckoutPath(id));
                }}
              >
                Checkout · ₹{pricing.totalInr} →
              </button>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};
