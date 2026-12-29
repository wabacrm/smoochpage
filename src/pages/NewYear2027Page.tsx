import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  List,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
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

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCustomizerOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/12 hover:bg-white/20 border border-white/15 px-3 py-1.5 text-[12.5px] font-semibold cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#FFE08A]" />
              <span>Edit</span>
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
            disabled={state.scene >= SCENE_META.length - 1}
            onClick={next}
            className="inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-[13.5px] font-semibold text-[#FFE08A] hover:bg-white/10 disabled:opacity-30 cursor-pointer"
          >
            {state.scene < SCENE_META.length - 1 ? 'Skip / Next' : 'Finale'} <ChevronRight className="h-4 w-4" />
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
      />
    </div>
  );
};
