import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  List,
  Mail,
  Phone,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { loadRazorpayScript } from '../utils/payment';
import '../templates/newyear2027/newyear2027.css';
import {
  DEFAULT_NEWYEAR_DATA,
  INITIAL_RUNTIME,
  type NewYear2027Data,
  type NewYearRuntimeState,
  SCENE_META,
} from '../templates/newyear2027/types';
import { ConfettiBurst } from '../templates/newyear2027/NewYearVisuals';
import { NewYearCustomizer } from '../templates/newyear2027/NewYearCustomizer';
import { startMusicLoop, stopMusicLoop } from '../templates/newyear2027/NewYearAudio';
import {
  SceneAwards,
  SceneBlowReveal,
  SceneFirecracker,
  SceneIntroSkyline,
  ScenePuzzle,
  SceneQuiz,
  SceneSparklerDraw,
  SceneTimeline,
  SceneVinyl,
  SceneWrapped,
  SceneYearSmash,
} from '../templates/newyear2027/NewYearScenesPart1';
import {
  SceneCalendar,
  SceneCameraFinale,
  SceneChat,
  SceneContract,
  SceneCountdownFireworks,
  SceneGrapes,
  SceneLantern,
  SceneLetterCracker,
  SceneMosaic,
  ScenePhoneCall,
  SceneResolutions,
  SceneWheel,
} from '../templates/newyear2027/NewYearScenesPart2';

const DATA_KEY = 'smoochpage_ny2027_data_v1';
const STATE_KEY = 'smoochpage_ny2027_state_v1';

export const NewYear2027Page: React.FC = () => {
  const [data, setData] = useState<NewYear2027Data>(() => {
    try {
      const raw = localStorage.getItem(DATA_KEY);
      if (raw) return { ...DEFAULT_NEWYEAR_DATA, ...JSON.parse(raw) };
    } catch {
      // ignore
    }
    return DEFAULT_NEWYEAR_DATA;
  });

  const [state, setState] = useState<NewYearRuntimeState>(() => {
    try {
      const raw = localStorage.getItem(STATE_KEY);
      if (raw) return { ...INITIAL_RUNTIME, ...JSON.parse(raw) };
    } catch {
      // ignore
    }
    return INITIAL_RUNTIME;
  });

  const [muted, setMuted] = useState(true);
  const [confettiKey, setConfettiKey] = useState(0);
  const [customizerOpen, setCustomizerOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [buyOpen, setBuyOpen] = useState(false);
  const [buyerEmail, setBuyerEmail] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [buyBusy, setBuyBusy] = useState(false);
  const [buyError, setBuyError] = useState<string | null>(null);
  const [paidInfo, setPaidInfo] = useState<{ order_id: string; email: string; claim_url: string } | null>(null);

  useEffect(() => {
    void loadRazorpayScript();
  }, []);

  const handleInstantBuy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (buyBusy) return;
    setBuyError(null);
    const email = buyerEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setBuyError('Please enter a valid email address.');
      return;
    }
    const cleanPhone = buyerPhone.replace(/\D+/g, '').slice(-10);
    if (cleanPhone.length !== 10) {
      setBuyError('Please enter a valid 10-digit mobile number.');
      return;
    }
    setBuyBusy(true);
    try {
      const ok = await loadRazorpayScript();
      const Rzp = (window as unknown as { Razorpay?: new (o: Record<string, unknown>) => { open: () => void } }).Razorpay;
      if (!ok || !Rzp) {
        setBuyError('Could not load Razorpay. Please check your connection and try again.');
        setBuyBusy(false);
        return;
      }
      const orderRes = await fetch('/api/guest-template-checkout.php?action=create_order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          phone: cleanPhone,
          template_slug: 'new-year-2027-3d',
          payload: { recipientName: data.recipientName, senderName: data.senderName, tagline: data.tagline },
        }),
      });
      const order = (await orderRes.json().catch(() => null)) as {
        claim_id?: string;
        order_id?: string;
        amount?: number;
        currency?: string;
        key_id?: string;
        label?: string;
        error?: string;
      } | null;
      if (!orderRes.ok || !order?.order_id || !order?.key_id || !order?.claim_id) {
        setBuyError(order?.error || 'Could not start payment. Please try again.');
        setBuyBusy(false);
        return;
      }
      const claimId = order.claim_id;
      const rzp = new Rzp({
        key: order.key_id,
        amount: order.amount,
        currency: order.currency || 'INR',
        name: 'SmoochPage',
        description: order.label || 'New Year 2027 Experience',
        order_id: order.order_id,
        prefill: { email, contact: cleanPhone, name: data.senderName || undefined },
        readonly: { email: true, contact: true },
        config: {
          display: {
            blocks: { upi: { name: 'Pay via UPI / QR', instruments: [{ method: 'upi' }] } },
            sequence: ['block.upi'],
            preferences: { show_default_blocks: true },
          },
        },
        theme: { color: '#D40B52' },
        handler: async (resp: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const vRes = await fetch('/api/guest-template-checkout.php?action=verify_payment', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                claim_id: claimId,
                razorpay_order_id: resp.razorpay_order_id,
                razorpay_payment_id: resp.razorpay_payment_id,
                razorpay_signature: resp.razorpay_signature,
              }),
            });
            const vData = (await vRes.json().catch(() => null)) as {
              verified?: boolean;
              order_id?: string;
              email?: string;
              claim_url?: string;
              error?: string;
            } | null;
            if (!vRes.ok || !vData?.verified) {
              setBuyError(vData?.error || 'Payment verification failed.');
              return;
            }
            setPaidInfo({
              order_id: vData.order_id || order.order_id || '',
              email: vData.email || email,
              claim_url: vData.claim_url || '',
            });
          } catch {
            setBuyError('Network error confirming payment. Please check your email.');
          } finally {
            setBuyBusy(false);
          }
        },
        modal: { ondismiss: () => setBuyBusy(false) },
      });
      rzp.open();
    } catch {
      setBuyError('Could not connect to payment server. Please try again.');
      setBuyBusy(false);
    }
  };

  useEffect(() => {
    try {
      localStorage.setItem(DATA_KEY, JSON.stringify(data));
    } catch {
      // quota exceeded with large images
    }
  }, [data]);

  useEffect(() => {
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
  }, [state]);

  useEffect(() => {
    if (!muted) startMusicLoop();
    else stopMusicLoop();
    return () => stopMusicLoop();
  }, [muted]);

  const updateState = (patch: Partial<NewYearRuntimeState>) => {
    setState((prev) => ({ ...prev, ...patch }));
  };

  const goScene = (idx: number) => {
    const clamped = Math.max(0, Math.min(SCENE_META.length - 1, idx));
    updateState({ scene: clamped });
    setDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const next = () => goScene(state.scene + 1);
  const prev = () => goScene(state.scene - 1);
  const celebrate = () => setConfettiKey((k) => k + 1);

  const resetAll = () => {
    setState(INITIAL_RUNTIME);
    localStorage.removeItem(STATE_KEY);
    localStorage.removeItem(DATA_KEY);
  };

  const common = { data, state, updateState, next, celebrate, muted };

  // Dynamic per-chapter backdrop matching BOTH screen recordings' exact color journey
  const sceneBackground = (() => {
    switch (state.scene) {
      case 0:
      case 1:
      case 5:
      case 20:
      case 21:
        return 'radial-gradient(circle at 50% 0%, #3A1A66 0%, #1D0E38 50%, #120822 100%)';
      case 22: // Polaroid Finale — warm sunrise peach
        return 'linear-gradient(180deg, #FFC9AD 0%, #FFE4D4 55%, #FFF6EE 100%)';
      case 2: // Wrapped — purple to magenta
        return 'radial-gradient(circle at 50% 28%, #C0267D 0%, #6B1F8E 52%, #2B0F47 100%)';
      case 3: // Timeline — bright warm cream / butter lavender
        return 'linear-gradient(180deg, #E3EAFF 0%, #FDEFC9 58%, #FCE4EC 100%)';
      case 4: // Quiz — coral orange to hot pink sunset
        return 'linear-gradient(160deg, #FF7849 0%, #F43F5E 52%, #B81F6A 100%)';
      case 6: // Awards
        return 'radial-gradient(circle at 50% 20%, #4C1D95 0%, #241046 60%, #140826 100%)';
      case 7: // Vinyl — rich emerald teal
        return 'radial-gradient(circle at 50% 35%, #149A80 0%, #0D6E5D 55%, #073B35 100%)';
      case 11: // Two Questions Chat — full-width vibrant pink-to-orange gradient
        return 'linear-gradient(155deg, #FF4D8D 0%, #FF7A45 55%, #FFB347 100%)';
      case 12: // Dec 2027 Phone Call — deep midnight royal blue
        return 'radial-gradient(circle at 50% 25%, #193B78 0%, #0E234B 58%, #07122B 100%)';
      case 13: // Resolutions — warm cream lavender
        return 'linear-gradient(180deg, #FFF5EB 0%, #F3E8FF 100%)';
      case 14: // 2027 Plans Calendar — pastel mint to sky blue
        return 'linear-gradient(145deg, #D5F8EC 0%, #DCEEFF 55%, #FFF1F6 100%)';
      case 15: // Prize Wheel — bold coral-orange sunburst rays
        return 'repeating-conic-gradient(from 0deg, #FF643B 0deg 12deg, #EA3D2C 12deg 24deg)';
      case 16: // Official Paperwork — electric violet-indigo
        return 'radial-gradient(circle at 50% 15%, #8B5CF6 0%, #5B21B6 65%, #3B0764 100%)';
      case 18: // Paper Cracker Letter — soft blush pink to warm butter
        return 'linear-gradient(155deg, #FFD3E4 0%, #FFEAD2 100%)';
      case 19: // 12 Grapes — deep royal plum
        return 'radial-gradient(circle at 50% 30%, #581C87 0%, #2E1065 65%, #14072B 100%)';
      default:
        return 'radial-gradient(circle at 50% 0%, #3A1A66 0%, #1D0E38 50%, #120822 100%)';
    }
  })();

  const isLightBackdrop = [3, 13, 14, 18, 22].includes(state.scene);

  const renderScene = () => {
    switch (state.scene) {
      case 0: return <SceneIntroSkyline {...common} />;
      case 1: return <SceneYearSmash {...common} />;
      case 2: return <SceneWrapped {...common} />;
      case 3: return <SceneTimeline {...common} />;
      case 4: return <SceneQuiz {...common} />;
      case 5: return <SceneBlowReveal {...common} />;
      case 6: return <SceneAwards {...common} />;
      case 7: return <SceneVinyl {...common} />;
      case 8: return <SceneFirecracker {...common} />;
      case 9: return <ScenePuzzle {...common} />;
      case 10: return <SceneSparklerDraw {...common} />;
      case 11: return <SceneChat {...common} />;
      case 12: return <ScenePhoneCall {...common} />;
      case 13: return <SceneResolutions {...common} />;
      case 14: return <SceneCalendar {...common} />;
      case 15: return <SceneWheel {...common} />;
      case 16: return <SceneContract {...common} />;
      case 17: return <SceneMosaic {...common} />;
      case 18: return <SceneLetterCracker {...common} />;
      case 19: return <SceneGrapes {...common} />;
      case 20: return <SceneCountdownFireworks {...common} />;
      case 21: return <SceneLantern {...common} />;
      case 22: return <SceneCameraFinale {...common} />;
      default: return <SceneIntroSkyline {...common} />;
    }
  };

  const pct = ((state.scene + 1) / SCENE_META.length) * 100;

  return (
    <div
      className="ny-root min-h-screen flex flex-col transition-all duration-700"
      style={{
        background: sceneBackground,
        color: isLightBackdrop ? '#261233' : '#FFFAF5',
      }}
    >
      <ConfettiBurst trigger={confettiKey} />

      {/* Top Chrome Bar */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#140826]/90 backdrop-blur-md">
        <div className="mx-auto max-w-[980px] px-4 h-[58px] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-white/80 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              <img src="/logo.png" alt="SmoochPage" className="h-6 w-6 object-contain" />
            </Link>
            <span className="hidden sm:inline text-white/25">|</span>
            <span className="hidden sm:inline text-[13px] font-semibold text-[#FFE08A]">
              {state.scene + 1}/{SCENE_META.length} · {SCENE_META[state.scene].label}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => {
                setBuyError(null);
                setBuyOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#D40B52] to-[#FF4FA3] hover:brightness-110 text-white px-3.5 py-1.5 text-[12.5px] font-bold shadow-[0_6px_18px_-4px_rgba(212,11,82,0.65)] cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#FFE08A]" />
              <span>Make Yours · ₹99</span>
            </button>
            <button
              type="button"
              onClick={() => setCustomizerOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/12 hover:bg-white/20 border border-white/15 px-2.5 sm:px-3 py-1.5 text-[12.5px] font-semibold cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#FFE08A]" />
              <span className="hidden sm:inline">Edit</span>
            </button>
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/12 hover:bg-white/20 border border-white/15 px-3 py-1.5 text-[12.5px] font-semibold cursor-pointer"
              aria-label="Scene list"
            >
              <List className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Scenes</span>
            </button>
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/12 hover:bg-white/20 border border-white/15 cursor-pointer"
              aria-label={muted ? 'Unmute music' : 'Mute music'}
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4 text-[#FFE08A]" />}
            </button>
          </div>
        </div>

        {/* Thin golden progress bar */}
        <div className="h-[3px] w-full bg-white/10">
          <div
            className="h-full bg-gradient-to-r from-[#FF4FA3] to-[#FFE08A] transition-all duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>
      </header>

      {/* Main Playable Scene Stage */}
      <main className="flex-1 w-full max-w-[920px] mx-auto px-4 sm:px-6 py-7 sm:py-9 flex items-center justify-center">
        <div key={state.scene} className="w-full ny-scene-in">
          {renderScene()}
        </div>
      </main>

      {/* Bottom Prev / Skip / Next Navigation Bar (non-overlapping!) */}
      <footer className="mt-auto relative z-30 border-t border-white/10 bg-[#140826]/92 backdrop-blur-md">
        <div className="mx-auto max-w-[980px] px-4 h-[56px] flex items-center justify-between">
          <button
            type="button"
            disabled={state.scene === 0}
            onClick={prev}
            className="inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-[13.5px] font-semibold text-white/85 hover:bg-white/10 disabled:opacity-30 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" /> Back
          </button>

          <span className="text-[12px] text-white/60 font-medium">
            {SCENE_META[state.scene].label} ({state.scene + 1}/{SCENE_META.length})
          </span>

          <button
            type="button"
            onClick={() => {
              setBuyError(null);
              setBuyOpen(true);
            }}
            className="inline-flex items-center gap-1 rounded-full bg-[#D40B52] hover:bg-[#b50945] text-white px-3.5 py-1.5 text-[12.5px] font-bold cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#FFE08A]" />
            <span>Create · ₹99</span>
          </button>

          <button
            type="button"
            disabled={state.scene >= SCENE_META.length - 1}
            onClick={next}
            className="inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-[13.5px] font-semibold text-[#FFE08A] hover:bg-white/10 disabled:opacity-30 cursor-pointer"
          >
            {state.scene < SCENE_META.length - 1 ? 'Next' : 'Finale'} <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </footer>

      {/* Scene Jump Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-[92] flex justify-end bg-black/65 backdrop-blur-sm" onClick={() => setDrawerOpen(false)}>
          <div
            className="w-full max-w-[300px] h-full bg-[#1C0D33] border-l border-white/15 p-5 flex flex-col ny-scene-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-[17px] text-white">All 23 Scenes</h3>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="h-8 w-8 rounded-full bg-white/15 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto space-y-1.5">
              {SCENE_META.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => goScene(i)}
                  className={`w-full text-left px-3.5 py-2 rounded-xl text-[13.5px] font-medium transition-colors cursor-pointer flex items-center justify-between ${
                    i === state.scene
                      ? 'bg-[#D40B52] text-white'
                      : 'text-white/80 hover:bg-white/10'
                  }`}
                >
                  <span>
                    <strong className="opacity-65 mr-2">{String(i + 1).padStart(2, '0')}</strong>
                    {s.label}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Customizer Drawer */}
      <NewYearCustomizer
        open={customizerOpen}
        onClose={() => setCustomizerOpen(false)}
        data={data}
        onChange={setData}
        onResetAll={resetAll}
        onCreateBuy={() => {
          setCustomizerOpen(false);
          setBuyError(null);
          setBuyOpen(true);
        }}
      />

      {/* Instant Passwordless Razorpay Checkout Modal */}
      {buyOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={() => !buyBusy && setBuyOpen(false)}
        >
          <div
            className="w-full max-w-[440px] rounded-[24px] bg-white text-[#1D1218] p-6 shadow-2xl border border-[#F2DCE4] relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => !buyBusy && setBuyOpen(false)}
              aria-label="Close checkout"
              className="absolute top-4 right-4 h-9 w-9 rounded-full bg-[#FAF2F5] flex items-center justify-center cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            {paidInfo ? (
              <div className="text-center space-y-3 py-2">
                <CheckCircle2 className="h-12 w-12 text-[#059669] mx-auto" />
                <h2 className="text-[22px] font-bold">Payment Confirmed! 🎉</h2>
                <p className="text-[13.5px] text-[#5A404C] leading-relaxed">
                  Order <strong>{paidInfo.order_id}</strong> is unlocked for <strong>{paidInfo.email}</strong>. We emailed your private access link.
                </p>
                <a
                  href={paidInfo.claim_url || '/create/new-year-2027-3d'}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#059669] text-white py-3.5 font-bold text-[15px]"
                >
                  Open &amp; Publish My Gift →
                </a>
              </div>
            ) : (
              <form onSubmit={handleInstantBuy} className="space-y-4">
                <div>
                  <span className="inline-block rounded-full bg-[#FFF1F5] text-[#D40B52] text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 mb-2">
                    One-time · Instant UPI
                  </span>
                  <h2 className="text-[22px] font-bold leading-tight">Make Your New Year 2027 Gift</h2>
                  <p className="text-[13px] text-[#6B4D59] mt-1">
                    Enter your email &amp; mobile number to pay ₹99 via UPI / QR. Your personal link is sent immediately.
                  </p>
                </div>

                {buyError && (
                  <div className="rounded-xl bg-[#FFF1F2] text-[#BE123C] px-3.5 py-2.5 text-[13px] font-semibold">
                    {buyError}
                  </div>
                )}

                <label className="block space-y-1">
                  <span className="text-[12.5px] font-bold flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5 text-[#D40B52]" /> Email ID *
                  </span>
                  <input
                    type="email"
                    required
                    value={buyerEmail}
                    onChange={(e) => setBuyerEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2.5 text-[16px] focus:border-[#D40B52] focus:outline-none"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[12.5px] font-bold flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-[#D40B52]" /> Mobile Number *
                  </span>
                  <input
                    type="tel"
                    required
                    inputMode="numeric"
                    maxLength={10}
                    value={buyerPhone}
                    onChange={(e) => setBuyerPhone(e.target.value.replace(/\D+/g, '').slice(0, 10))}
                    placeholder="10-digit WhatsApp number"
                    className="w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2.5 text-[16px] focus:border-[#D40B52] focus:outline-none"
                  />
                </label>

                <button
                  type="submit"
                  disabled={buyBusy}
                  className="w-full rounded-full bg-gradient-to-r from-[#D40B52] to-[#FF4FA3] text-white py-3.5 font-bold text-[15.5px] shadow-[0_10px_26px_-6px_rgba(212,11,82,0.5)] cursor-pointer disabled:opacity-70"
                >
                  {buyBusy ? 'Opening UPI / Razorpay…' : 'Pay ₹99 via UPI / QR →'}
                </button>

                <div className="flex items-center justify-center gap-1.5 text-[11.5px] text-[#6B4D59]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#059669]" />
                  Secure Razorpay checkout · No password needed
                </div>

                <Link
                  to="/create/new-year-2027-3d"
                  className="block text-center text-[12.5px] font-semibold text-[#D40B52] hover:underline pt-1"
                >
                  Or customize in the 3D New Year Builder first →
                </Link>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
