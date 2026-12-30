import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { Volume2, VolumeX, Download } from 'lucide-react';
import { PageSkeleton } from '../components/PageSkeleton';
import { getRegisteredTemplate, listRegisteredTemplates } from '../templates/registry';
import { ConfettiBurst, PersonaAvatar } from '../components/Illustrations';
import { CoupleKeepsakeHub } from '../components/CoupleKeepsakeHub';
import { FloatingDoodlesLayer } from '../components/Doodles';
import { LetterReveal } from '../components/LetterReveal';
import { WaxSealEnvelope } from '../components/WaxSealEnvelope';
import {
  BdayGame,
  CheerGame,
  LoveGame,
  MissGame,
  SorryGame,
  ThanksGame,
} from '../components/games/MiniGames';
import {
  BestieBoxGame,
  DinnerGame,
  DiwaliGame,
  LoveOSGame,
  MemoryBookGame,
} from '../components/games/NewWorlds';
import { getTemplateByKey, THEMES } from '../data/templates';
import type { CardPayload, TemplateKey } from '../types/card';
import {
  decodePayload,
  extractCardIdFromHash,
  fetchCardFromServer,
  sanitizePalette,
  unlockCardOnServer,
} from '../utils/codec';
import { downloadKeepsakePng } from '../utils/snapshot';
import { sound } from '../utils/sound';
import { ROUTES } from '../routes';
import { PackageRecipient } from '../templates/packages/PackageRecipient';

type ScreenStep = 'envelope' | 'game' | 'letter' | 'ending';

interface RecipientPageProps {
  forcedTemplate?: TemplateKey;
}

const VALID_TEMPLATE_KEYS = new Set<string>([
  'sorry', 'miss', 'thanks', 'bday', 'love', 'cheer',
  'loveos', 'bestie', 'membook', 'diwali', 'dinner',
  ...listRegisteredTemplates().map(({ manifest }) => manifest.templateKey),
]);

/**
 * Cards made with imported template packages use their own keys (not in VALID_TEMPLATE_KEYS) and are always
 * server-stored; they render in the isolated package runtime. Everything else keeps the legacy renderer.
 */
export const RecipientPage: React.FC<RecipientPageProps> = (props) => {
  const { templateParam } = useParams<{ templateParam: string }>();
  const location = useLocation();
  const cardId = extractCardIdFromHash(location.hash);
  if (!props.forcedTemplate && templateParam && !VALID_TEMPLATE_KEYS.has(templateParam) && /^[a-z0-9]{3,24}$/.test(templateParam) && cardId) {
    return <PackageRecipient cardId={cardId} templateKey={templateParam} />;
  }
  return <LegacyRecipientPage {...props} />;
};

const IslandReader=React.lazy(()=>import('../special/island/Island').then(m=>({default:m.Island})))
const RoofReader=React.lazy(()=>import('../special/rooftop/Rooftop'))
const KhatReader = React.lazy(() => import('../special/khat/Khat').then(({ Reader }) => ({ default: Reader })));

const LegacyRecipientPage: React.FC<RecipientPageProps> = ({ forcedTemplate }) => {
  const { templateParam } = useParams<{ templateParam: string }>();
  const location = useLocation();

  const isInvalidRoute = Boolean(
    !forcedTemplate && templateParam && !VALID_TEMPLATE_KEYS.has(templateParam)
  );
  const fallbackKey = (forcedTemplate ?? (VALID_TEMPLATE_KEYS.has(templateParam || '') ? templateParam : 'sorry')) as TemplateKey;
  const serverId = useMemo(() => extractCardIdFromHash(location.hash), [location.hash]);
  const [serverPayload, setServerPayload] = useState<(CardPayload & { locked?: boolean }) | null>(null);
  const [serverNotFound, setServerNotFound] = useState(false);
  const [loadingServer, setLoadingServer] = useState(Boolean(serverId));

  useEffect(() => {
    if (!serverId) {
      setLoadingServer(false);
      setServerNotFound(false);
      return;
    }
    let cancelled = false;
    setLoadingServer(true);
    setServerNotFound(false);
    fetchCardFromServer(serverId, fallbackKey).then((res) => {
      if (!cancelled) {
        if (res) {
          setServerPayload(res);
          fetch('/api/account.php?action=record_visit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ card_id: serverId, event_type: 'visit' }),
          }).catch(() => {});
        } else {
          setServerNotFound(true);
        }
        setLoadingServer(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [serverId, fallbackKey]);

  const payload = useMemo(
    () => {
      // Only the embedding same-origin editor has this property. The URL carries no draft.
      if (location.hash === '#preview') {
        const frame = window.frameElement as (Element & { giftPreview?: CardPayload }) | null;
        if (frame?.giftPreview?.k === fallbackKey) return frame.giftPreview;
      }
      return serverPayload ?? decodePayload(location.hash, fallbackKey);
    },
    [serverPayload, location.hash, fallbackKey]
  );

  const tpl = getTemplateByKey(payload.k);
  const lang = payload.lg ?? 'hinglish';
  const baseTheme = THEMES[payload.th ?? 'parchment'] ?? THEMES.parchment;
  const safePalette = sanitizePalette(payload.pal);
  const themeTokens =
    payload.th === 'photo' && safePalette
      ? { ...baseTheme, ...safePalette, isDark: false }
      : baseTheme;

  const [step, setStep] = useState<ScreenStep>('envelope');
  const [muted, setMuted] = useState(!(payload.mu ?? true));
  const [noClicks, setNoClicks] = useState(0);
  const [confetti, setConfetti] = useState(false);

  const handleGameComplete = useCallback(() => {
    setStep('letter');
  }, []);

  useEffect(() => {
    if (serverPayload && typeof serverPayload.mu === 'boolean') {
      setMuted(!serverPayload.mu);
    }
  }, [serverPayload]);

  useEffect(() => {
    const robots = document.querySelector('meta[name="robots"]');
    const prev = robots?.getAttribute('content') || 'index, follow';
    robots?.setAttribute('content', 'noindex, nofollow');
    return () => {
      robots?.setAttribute('content', prev);
    };
  }, []);

  useEffect(() => {
    sound.setMuted(muted);
    return () => {
      sound.stopAmbient();
    };
  }, [muted]);

  const handleVerifyServerPasscode = async (pin: string) => {
    if (!serverId) {
      return { ok: false, error: 'Card ID missing' };
    }
    const res = await unlockCardOnServer(serverId, pin, fallbackKey);
    if (res.ok) {
      setServerPayload({ ...res.card, locked: false });
      return { ok: true };
    }
    return { ok: false, error: res.error };
  };

  const handleOpenEnvelope = () => {
    if (serverId) {
      fetch('/api/account.php?action=record_visit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ card_id: serverId, event_type: 'open' }),
      }).catch(() => {});
    }
    setStep('game');
  };

  const handleFinishLetter = () => {
    sound.playCelebration();
    setConfetti(true);
    setStep('ending');
  };

  const stepIndex = step === 'envelope' ? 0 : step === 'game' ? 1 : step === 'letter' ? 2 : 3;

  const renderGame = () => {
    const props = {
      toName: payload.t,
      fromName: payload.f,
      persona: payload.s,
      lang,
      onComplete: handleGameComplete,
    };
    switch (payload.k) {
      case 'sorry':
        return <SorryGame {...props} />;
      case 'miss':
        return <MissGame {...props} />;
      case 'thanks':
        return <ThanksGame {...props} />;
      case 'bday':
        return <BdayGame {...props} />;
      case 'love':
        return <LoveGame {...props} />;
      case 'cheer':
        return <CheerGame {...props} />;
      case 'loveos':
        return <LoveOSGame {...props} />;
      case 'bestie':
        return <BestieBoxGame {...props} />;
      case 'membook':
        return (
          <MemoryBookGame
            {...props}
            memories={payload.mem}
            photoDataUrl={payload.p}
          />
        );
      case 'diwali':
        return <DiwaliGame {...props} />;
      case 'dinner':
        return <DinnerGame {...props} />;
      case 'starlight':
      case 'boardexam':
      case 'openwhen':
      case 'photopuzzle':
        return <BdayGame {...props} />;
    }
  };

  const themeStyle = {
    '--bg': themeTokens.bg,
    '--card': themeTokens.card,
    '--ink': themeTokens.ink,
    '--mute': themeTokens.mute,
    '--wine': themeTokens.wine,
    '--line': themeTokens.line,
  } as React.CSSProperties;

  if (isInvalidRoute || (!loadingServer && serverNotFound)) {
    return (
      <div className="recipient-stage" style={themeStyle}>
        <main className="recipient-card" style={{ textAlign: 'center', maxWidth: 420, margin: '64px auto', padding: 28 }}>
          <div style={{ fontSize: 40, marginBottom: 8 }}>💌</div>
          <h1 style={{ fontSize: 24, margin: '0 0 8px' }}>
            {isInvalidRoute ? 'Page Not Found' : 'Card Not Found'}
          </h1>
          <p style={{ fontSize: 14, color: 'var(--mute)', margin: '0 0 18px', lineHeight: 1.5 }}>
            {isInvalidRoute
              ? 'We could not find that page. Explore our interactive gift templates instead.'
              : 'This card link may have been removed or mistyped. Please check the link with the sender.'}
          </p>
          <Link to={ROUTES.home} className="btn primary full">
            Explore SmoochPage →
          </Link>
        </main>
      </div>
    );
  }

  if (serverId && !serverPayload?.locked && serverPayload?.k === 'bday' && serverPayload.bday) {
    return <IslandReader key={serverId} data={serverPayload.bday} />;
  }
  if (serverId && !serverPayload?.locked && serverPayload?.k === 'sorry' && serverPayload.sorry) {
    return <RoofReader key={serverId} data={serverPayload.sorry} />;
  }
  if (serverId && !serverPayload?.locked && serverPayload?.k === 'thanks' && serverPayload.thanks) {
    return <KhatReader key={serverId} data={serverPayload.thanks} />;
  }

  const registeredTemplate =
    !serverPayload?.locked ? getRegisteredTemplate(payload.k) : null;
  if (registeredTemplate && payload.k !== 'starlight' && !Object.hasOwn(payload, payload.k)) {
    if (loadingServer || (serverId && !serverPayload)) return <PageSkeleton />;
    return <main className="recipient-card">This gift is unavailable. Please check the link with the sender.</main>;
  }
  if (registeredTemplate) {
    if (payload.k === 'myhero' && payload.myhero) {
      const mh = payload.myhero;
      return (
        <Suspense fallback={<PageSkeleton />}>
          <registeredTemplate.ExperienceComponent
            manifest={registeredTemplate.manifest}
            data={{
              recipientName: payload.t,
              senderName: payload.f,
              theme: mh.theme,
              awardTitle: mh.awardTitle,
              awardLine: mh.awardLine,
              medals: mh.medals,
              skyMessage: mh.skyMessage,
              letterBody: mh.letterBody,
              musicTrack: mh.musicTrack,
            }}
            mode="published"
            cardId={payload.i}
            onShare={() => {
              if (typeof navigator !== 'undefined' && navigator.share) {
                void navigator.share({ title: `${mh.awardTitle} — ${payload.t}`, url: window.location.href }).catch(() => {});
              } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
                void navigator.clipboard.writeText(window.location.href);
              }
            }}
          />
        </Suspense>
      );
    }
    if (payload.k === 'album3d' && payload.album3d) {
      const a3 = payload.album3d;
      return (
        <Suspense fallback={<PageSkeleton />}>
          <registeredTemplate.ExperienceComponent
            manifest={registeredTemplate.manifest}
            data={{
              recipientName: payload.t,
              senderName: payload.f,
              theme: a3.theme,
              albumTitle: a3.albumTitle,
              chapters: a3.chapters,
              letterBody: a3.letterBody,
              musicTrack: a3.musicTrack,
            }}
            mode="published"
            cardId={payload.i}
            onShare={() => {
              if (typeof navigator !== 'undefined' && navigator.share) {
                void navigator.share({ title: `${a3.albumTitle} — ${payload.t}`, url: window.location.href }).catch(() => {});
              } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
                void navigator.clipboard.writeText(window.location.href);
              }
            }}
          />
        </Suspense>
      );
    }
    if (payload.k === 'dreamybday' && payload.dreamybday) {
      const d3 = payload.dreamybday;
      return (
        <Suspense fallback={<PageSkeleton />}>
          <registeredTemplate.ExperienceComponent
            manifest={registeredTemplate.manifest}
            data={{
              recipientName: payload.t,
              senderName: payload.f,
              age: d3.age,
              theme: d3.theme,
              heroCaption: d3.heroCaption,
              unlockPin: d3.unlockPin,
              stickyNote1: d3.stickyNote1,
              stickyNote2: d3.stickyNote2,
              letterBody: d3.letterBody,
              photos: d3.photos,
              capsules: d3.capsules,
              wishes: d3.wishes,
              coupons: d3.coupons,
              musicTrack: d3.musicTrack,
            }}
            mode="published"
            cardId={payload.i}
            onShare={() => {
              if (typeof navigator !== 'undefined' && navigator.share) {
                void navigator.share({ title: `Happy Birthday, ${payload.t}!`, url: window.location.href }).catch(() => {});
              } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
                void navigator.clipboard.writeText(window.location.href);
              }
            }}
          />
        </Suspense>
      );
    }
    if (payload.k === 'christmas3d' && payload.christmas3d) {
      const c3 = payload.christmas3d;
      return (
        <Suspense fallback={<PageSkeleton />}>
          <registeredTemplate.ExperienceComponent
            manifest={registeredTemplate.manifest}
            data={{
              recipientName: payload.t,
              senderName: payload.f,
              theme: c3.theme,
              introLine: c3.introLine,
              stops: c3.stops,
              letterBody: c3.letterBody,
              musicTrack: c3.musicTrack,
            }}
            mode="published"
            cardId={payload.i}
            onShare={() => {
              if (typeof navigator !== 'undefined' && navigator.share) {
                void navigator.share({ title: `Merry Christmas, ${payload.t}!`, url: window.location.href }).catch(() => {});
              } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
                void navigator.clipboard.writeText(window.location.href);
              }
            }}
          />
        </Suspense>
      );
    }
    if (payload.k === 'newyear3d' && payload.newyear3d) {
      const n3 = payload.newyear3d;
      return (
        <Suspense fallback={<PageSkeleton />}>
          <registeredTemplate.ExperienceComponent
            manifest={registeredTemplate.manifest}
            data={{
              recipientName: payload.t,
              senderName: payload.f,
              theme: n3.theme,
              year: n3.year,
              introLine: n3.introLine,
              memories: n3.memories,
              wishPrompt: n3.wishPrompt,
              letterBody: n3.letterBody,
              musicTrack: n3.musicTrack,
            }}
            mode="published"
            cardId={payload.i}
            onShare={() => {
              if (typeof navigator !== 'undefined' && navigator.share) {
                void navigator.share({ title: `Happy New Year ${n3.year || '2027'}, ${payload.t}!`, url: window.location.href }).catch(() => {});
              } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
                void navigator.clipboard.writeText(window.location.href);
              }
            }}
          />
        </Suspense>
      );
    }
    if (payload.k === 'museum3d' && payload.museum3d) {
      const m3 = payload.museum3d;
      return (
        <Suspense fallback={<PageSkeleton />}>
          <registeredTemplate.ExperienceComponent
            manifest={registeredTemplate.manifest}
            data={{
              recipientName: payload.t,
              senderName: payload.f,
              theme: m3.theme,
              welcomeLine: m3.welcomeLine,
              floors: m3.floors,
              defaultDance: m3.defaultDance,
              letterBody: m3.letterBody,
              musicTrack: m3.musicTrack,
            }}
            mode="published"
            cardId={payload.i}
            onShare={() => {
              if (typeof navigator !== 'undefined' && navigator.share) {
                void navigator.share({ title: `The Museum of ${payload.t}`, url: window.location.href }).catch(() => {});
              } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
                void navigator.clipboard.writeText(window.location.href);
              }
            }}
          />
        </Suspense>
      );
    }
    if (payload.k === 'dilsebook' && payload.dilsebook) {
      const dsb = payload.dilsebook;
      return (
        <Suspense fallback={<PageSkeleton />}>
          <registeredTemplate.ExperienceComponent
            manifest={registeredTemplate.manifest}
            data={{
              recipientName: payload.t,
              senderName: payload.f,
              theme: dsb.theme,
              originCity: dsb.originCity,
              headline: dsb.headline,
              songs: dsb.songs,
              chats: dsb.chats,
              dedicationNote: dsb.dedicationNote,
              musicTrack: dsb.musicTrack,
            }}
            mode="published"
            cardId={payload.i}
            onShare={() => {
              if (typeof navigator !== 'undefined' && navigator.share) {
                void navigator.share({ title: `${payload.t}'s Dil Se Book (Vol. 1)`, url: window.location.href }).catch(() => {});
              } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
                void navigator.clipboard.writeText(window.location.href);
              }
            }}
          />
        </Suspense>
      );
    }
    if (payload.k === 'nightoflights' && payload.nightoflights) {
      const nol = payload.nightoflights;
      return (
        <Suspense fallback={<PageSkeleton />}>
          <registeredTemplate.ExperienceComponent
            manifest={registeredTemplate.manifest}
            data={{
              recipientName: payload.t,
              senderName: payload.f,
              theme: nol.theme,
              greetingLine: nol.greetingLine,
              favoriteMithai: nol.favoriteMithai,
              letterBody: nol.letterBody,
              musicTrack: nol.musicTrack,
            }}
            mode="published"
            cardId={payload.i}
            onShare={() => {
              if (typeof navigator !== 'undefined' && navigator.share) {
                void navigator.share({ title: `${payload.t}'s Night Full of Lights`, url: window.location.href }).catch(() => {});
              } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
                void navigator.clipboard.writeText(window.location.href);
              }
            }}
          />
        </Suspense>
      );
    }
    if (payload.k === 'oursong' && payload.oursong) {
      const os = payload.oursong;
      return (
        <Suspense fallback={<PageSkeleton />}>
          <registeredTemplate.ExperienceComponent
            manifest={registeredTemplate.manifest}
            data={{
              recipientName: payload.t,
              senderName: payload.f,
              songTitle: os.songTitle,
              theme: os.theme,
              frames: os.frames,
              dedicationNote: os.dedicationNote,
              musicTrack: os.musicTrack,
            }}
            mode="published"
            cardId={payload.i}
            onShare={() => {
              if (typeof navigator !== 'undefined' && navigator.share) {
                void navigator.share({ title: `${payload.t}'s Favourite Song`, url: window.location.href }).catch(() => {});
              } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
                void navigator.clipboard.writeText(window.location.href);
              }
            }}
          />
        </Suspense>
      );
    }
    if (payload.k === 'makeyourown' && payload.makeyourown) {
      const m = payload.makeyourown;
      return (
        <Suspense fallback={<PageSkeleton />}>
          <registeredTemplate.ExperienceComponent
            manifest={registeredTemplate.manifest}
            data={{
              recipientName: payload.t,
              senderName: payload.f,
              theme: m.theme,
              coverPrompt: m.coverPrompt,
              pages: m.pages,
              musicTrack: m.musicTrack,
            }}
            mode="published"
            cardId={payload.i}
            onShare={() => {
              if (typeof navigator !== 'undefined' && navigator.share) {
                void navigator.share({ title: `${payload.t}'s Custom Gift`, url: window.location.href }).catch(() => {});
              } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
                void navigator.clipboard.writeText(window.location.href);
              }
            }}
          />
        </Suspense>
      );
    }
    if (payload.k === 'supposedtobehere' && payload.supposedtobehere) {
      const s = payload.supposedtobehere;
      return (
        <Suspense fallback={<PageSkeleton />}>
          <registeredTemplate.ExperienceComponent
            manifest={registeredTemplate.manifest}
            data={{
              recipientName: payload.t,
              senderName: payload.f,
              theme: s.theme,
              openingSubtitle: s.openingSubtitle,
              unsentDrafts: s.unsentDrafts,
              wouldHaveTold: s.wouldHaveTold,
              ifYouWereHere: s.ifYouWereHere,
              keepsakeNote: s.keepsakeNote,
              goodnightLine: s.goodnightLine,
              musicTrack: s.musicTrack,
            }}
            mode="published"
            cardId={payload.i}
            onShare={() => {
              if (typeof navigator !== 'undefined' && navigator.share) {
                void navigator.share({ title: `${payload.t} — You Were Supposed To Be Here`, url: window.location.href }).catch(() => {});
              } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
                void navigator.clipboard.writeText(window.location.href);
              }
            }}
          />
        </Suspense>
      );
    }
    if (payload.k === 'ourlittleworld' && payload.ourlittleworld) {
      const olw = payload.ourlittleworld;
      return (
        <Suspense fallback={<PageSkeleton />}>
          <registeredTemplate.ExperienceComponent
            manifest={registeredTemplate.manifest}
            data={{
              recipientName: payload.t,
              senderName: payload.f,
              theme: olw.theme,
              openingLine: olw.openingLine,
              moments: olw.moments,
              chats: olw.chats,
              cassetteTitle: olw.cassetteTitle,
              cassetteNote: olw.cassetteNote,
              secretNote: olw.secretNote,
              afterHoursNote: olw.afterHoursNote,
              musicTrack: olw.musicTrack,
            }}
            mode="published"
            cardId={payload.i}
            onShare={() => {
              if (typeof navigator !== 'undefined' && navigator.share) {
                void navigator.share({ title: `${payload.t}'s Our Little World`, url: window.location.href }).catch(() => {});
              } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
                void navigator.clipboard.writeText(window.location.href);
              }
            }}
          />
        </Suspense>
      );
    }
    if (payload.k === 'littleworld' && payload.littleworld) {
      const lw = payload.littleworld;
      return (
        <Suspense fallback={<PageSkeleton />}>
          <registeredTemplate.ExperienceComponent
            manifest={registeredTemplate.manifest}
            data={{
              recipientName: payload.t,
              senderName: payload.f,
              theme: lw.theme,
              tagline: lw.tagline,
              memories: lw.memories,
              letterTitle: lw.letterTitle,
              letterBody: lw.letterBody,
              songTitle: lw.songTitle,
              songArtist: lw.songArtist,
              songNote: lw.songNote,
              giftSurprise: lw.giftSurprise,
              secretHint: lw.secretHint,
              secretMessage: lw.secretMessage,
              musicTrack: lw.musicTrack,
            }}
            mode="published"
            cardId={payload.i}
            onShare={() => {
              if (typeof navigator !== 'undefined' && navigator.share) {
                void navigator.share({ title: `${payload.t}'s Little World`, url: window.location.href }).catch(() => {});
              } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
                void navigator.clipboard.writeText(window.location.href);
              }
            }}
          />
        </Suspense>
      );
    }
    if (payload.k === 'dilsefm' && payload.dilsefm) {
      const fm = payload.dilsefm;
      return (
        <Suspense fallback={<PageSkeleton />}>
          <registeredTemplate.ExperienceComponent
            manifest={registeredTemplate.manifest}
            data={{
              recipientName: payload.t,
              senderName: payload.f,
              rjName: fm.rjName,
              theme: fm.theme,
              stations: fm.stations,
              secretMessage: fm.secretMessage,
              musicTrack: fm.musicTrack,
            }}
            mode="published"
            cardId={payload.i}
            onShare={() => {
              if (typeof navigator !== 'undefined' && navigator.share) {
                void navigator.share({ title: `${payload.t}'s Dil Se FM`, url: window.location.href }).catch(() => {});
              } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
                void navigator.clipboard.writeText(window.location.href);
              }
            }}
          />
        </Suspense>
      );
    }
    if (payload.k === 'bestieworld' && payload.bestieworld) {
      const bw = payload.bestieworld;
      return (
        <Suspense fallback={<PageSkeleton />}>
          <registeredTemplate.ExperienceComponent
            manifest={registeredTemplate.manifest}
            data={{
              recipientName: payload.t,
              senderName: payload.f,
              theme: bw.theme,
              welcomeLine: bw.welcomeLine,
              memories: bw.memories,
              quiz: bw.quiz,
              jarNotes: bw.jarNotes,
              closingMessage: bw.closingMessage,
              musicTrack: bw.musicTrack,
            }}
            mode="published"
            cardId={payload.i}
            onShare={() => {
              if (typeof navigator !== 'undefined' && navigator.share) {
                void navigator.share({ title: `${payload.t}'s Bestie World`, url: window.location.href }).catch(() => {});
              } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
                void navigator.clipboard.writeText(window.location.href);
              }
            }}
          />
        </Suspense>
      );
    }
    if (payload.k === 'missionmanana' && payload.missionmanana) {
      const mm = payload.missionmanana;
      return (
        <Suspense fallback={<PageSkeleton />}>
          <registeredTemplate.ExperienceComponent
            manifest={registeredTemplate.manifest}
            data={{
              recipientName: payload.t,
              senderName: payload.f,
              theme: mm.theme,
              doorSign: mm.doorSign,
              mistakeLine: mm.mistakeLine,
              couponTitle: mm.couponTitle,
              couponNote: mm.couponNote,
              promises: mm.promises,
              maafiLetter: mm.maafiLetter,
              musicTrack: mm.musicTrack,
            }}
            mode="published"
            cardId={payload.i}
            onShare={() => {
              if (typeof navigator !== 'undefined' && navigator.share) {
                void navigator.share({ title: `${payload.t}'s Mission Manana`, url: window.location.href }).catch(() => {});
              } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
                void navigator.clipboard.writeText(window.location.href);
              }
            }}
          />
        </Suspense>
      );
    }
    if (payload.k === 'bdaycountdown' && payload.bdaycountdown) {
      const bc = payload.bdaycountdown;
      return (
        <Suspense fallback={<PageSkeleton />}>
          <registeredTemplate.ExperienceComponent
            manifest={registeredTemplate.manifest}
            data={{
              recipientName: payload.t,
              senderName: payload.f,
              birthdayDate: bc.birthdayDate,
              theme: bc.theme,
              introLine: bc.introLine,
              days: bc.days,
              finaleTitle: bc.finaleTitle,
              finaleLetter: bc.finaleLetter,
              musicTrack: bc.musicTrack,
            }}
            mode="published"
            cardId={payload.i}
            onShare={() => {
              if (typeof navigator !== 'undefined' && navigator.share) {
                void navigator.share({ title: `${payload.t}'s Birthday Countdown`, url: window.location.href }).catch(() => {});
              } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
                void navigator.clipboard.writeText(window.location.href);
              }
            }}
          />
        </Suspense>
      );
    }
    if (payload.k === 'midnightbday' && payload.midnightbday) {
      const mb = payload.midnightbday;
      return (
        <Suspense fallback={<PageSkeleton />}>
          <registeredTemplate.ExperienceComponent
            manifest={registeredTemplate.manifest}
            data={{
              recipientName: payload.t,
              senderName: payload.f,
              age: mb.age,
              theme: mb.theme,
              alarmSubtitle: mb.alarmSubtitle,
              wishes: mb.wishes,
              cakeWishPrompt: mb.cakeWishPrompt,
              letterTitle: mb.letterTitle,
              letterBody: mb.letterBody,
              memories: mb.memories,
              prizes: mb.prizes,
              finaleNote: mb.finaleNote,
              musicTrack: mb.musicTrack,
            }}
            mode="published"
            cardId={payload.i}
            onShare={() => {
              if (typeof navigator !== 'undefined' && navigator.share) {
                void navigator.share({ title: `${payload.t}'s Midnight Birthday Bash`, url: window.location.href }).catch(() => {});
              } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
                void navigator.clipboard.writeText(window.location.href);
              }
            }}
          />
        </Suspense>
      );
    }
    if (payload.k === 'photopuzzle' && payload.photopuzzle) {
      const pp = payload.photopuzzle;
      return (
        <Suspense fallback={<PageSkeleton />}>
          <registeredTemplate.ExperienceComponent
            manifest={registeredTemplate.manifest}
            data={{
              recipientName: payload.t,
              senderName: payload.f,
              theme: pp.theme,
              gridSize: pp.gridSize,
              photoUrl: pp.photoUrl,
              placeDate: pp.placeDate,
              introLine: pp.introLine,
              storyNote: pp.storyNote,
              question: pp.question,
              yesLabel: pp.yesLabel,
              noLabel: pp.noLabel,
              finalReply: pp.finalReply,
              musicTrack: pp.musicTrack,
            }}
            mode="published"
            cardId={payload.i}
            onShare={() => {
              if (typeof navigator !== 'undefined' && navigator.share) {
                void navigator.share({ title: `${payload.t}'s Photo Puzzle`, url: window.location.href }).catch(() => {});
              } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
                void navigator.clipboard.writeText(window.location.href);
              }
            }}
          />
        </Suspense>
      );
    }
    if (payload.k === 'openwhen' && payload.openwhen) {
      const ow = payload.openwhen;
      return (
        <Suspense fallback={<PageSkeleton />}>
          <registeredTemplate.ExperienceComponent
            manifest={registeredTemplate.manifest}
            data={{
              recipientName: payload.t,
              senderName: payload.f,
              theme: ow.theme,
              introNote: ow.introNote,
              closingNote: ow.closingNote,
              musicTrack: ow.musicTrack,
              letters: ow.letters,
            }}
            mode="published"
            cardId={payload.i}
            onShare={() => {
              if (typeof navigator !== 'undefined' && navigator.share) {
                void navigator.share({ title: `${payload.t}'s Open When Letters`, url: window.location.href }).catch(() => {});
              } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
                void navigator.clipboard.writeText(window.location.href);
              }
            }}
          />
        </Suspense>
      );
    }
    if (payload.k === 'boardexam' && payload.boardexam) {
      const be = payload.boardexam;
      return (
        <Suspense fallback={<PageSkeleton />}>
          <registeredTemplate.ExperienceComponent
            manifest={registeredTemplate.manifest}
            data={{
              recipientName: payload.t,
              senderName: payload.f,
              examTitle: be.examTitle,
              examYear: be.examYear,
              introNote: be.introNote,
              musicTrack: be.musicTrack,
              stickers: be.stickers,
              questions: be.questions,
              certificateTitle: be.certificateTitle,
              passMessage: be.passMessage,
              hugTokenReward: be.hugTokenReward,
            }}
            mode="published"
            cardId={payload.i}
            onShare={() => {
              if (typeof navigator !== 'undefined' && navigator.share) {
                void navigator.share({ title: `${payload.t}'s ${be.examTitle}`, url: window.location.href }).catch(() => {});
              } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
                void navigator.clipboard.writeText(window.location.href);
              }
            }}
          />
        </Suspense>
      );
    }
    const sl = payload.starlight;
    return (
      <Suspense fallback={<PageSkeleton />}>
        <registeredTemplate.ExperienceComponent
          manifest={registeredTemplate.manifest}
          data={{
            recipientName: payload.t,
            senderName: payload.f,
            age: sl?.age ?? null,
            cake: sl?.cake ?? 'strawberry-blush',
            balloons: sl?.balloons ?? ['Wish #1', 'Wish #2', 'Wish #3', 'Wish #4', 'Wish #5'],
            photos: (sl?.photos ?? []).map((p, idx) => ({ id: `ph_${idx}`, url: p.url, caption: p.caption })),
            letter: sl?.letter ?? payload.m,
          }}
          mode="published"
          cardId={payload.i}
          onShare={() => {
            if (typeof navigator !== 'undefined' && navigator.share) {
              void navigator.share({ title: `${payload.t}'s Starlight Keepsake`, url: window.location.href }).catch(() => {});
            } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
              void navigator.clipboard.writeText(window.location.href);
            }
          }}
        />
      </Suspense>
    );
  }

  return (
    <div className={`recipient-stage ${themeTokens.isDark ? 'dark-stage' : ''}`} style={themeStyle}>
      {payload.th === 'photo' && payload.p && (
        <div
          className="photo-theme-backdrop"
          style={{ backgroundImage: `url(${payload.p})` }}
          aria-hidden="true"
        />
      )}
      <FloatingDoodlesLayer />
      <ConfettiBurst active={confetti} />

      {/* Top Progress + Sound Control */}
      <div className="stage-top">
        <div className="step-bars" aria-label="Progress">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className={`step-bar ${i <= stepIndex ? 'active' : ''}`} />
          ))}
        </div>

        <button
          type="button"
          className="sound-toggle"
          onClick={() => {
            const next = !muted;
            setMuted(next);
            sound.setMuted(next);
          }}
          aria-label={muted ? 'Unmute sound' : 'Mute sound'}
        >
          {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
        </button>
      </div>

      {/* Screen Container */}
      <main className="stage-main">
        {loadingServer ? (
          <div className="game-card" style={{ gap: 14 }}>
            <div className="skeleton-block" style={{ width: 90, height: 22 }} />
            <div className="skeleton-block" style={{ width: '80%', height: 32 }} />
            <div className="skeleton-block" style={{ width: 260, height: 170, borderRadius: 18 }} />
            <div className="skeleton-block" style={{ width: '60%', height: 16 }} />
          </div>
        ) : (
          <>
            {step === 'envelope' && (
          <WaxSealEnvelope
            toName={payload.t}
            fromName={payload.f}
            headline={tpl.envelopeTitle[lang]}
            subline={tpl.envelopeSubtitle[lang]}
            lang={lang}
            passcode={serverId ? undefined : payload.pc}
            passcodeHint={payload.pq}
            isLocked={Boolean(serverId && serverPayload?.locked)}
            onVerifyPasscode={serverId && serverPayload?.locked ? handleVerifyServerPasscode : undefined}
            onOpen={handleOpenEnvelope}
          />
        )}

        {step === 'game' && renderGame()}

        {step === 'letter' && (
          <LetterReveal
            toName={payload.t}
            fromName={payload.f}
            message={payload.m}
            persona={payload.s}
            photoDataUrl={payload.p}
            lang={lang}
            onContinue={() => {
              if (payload.k === 'sorry') {
                setStep('ending');
              } else {
                handleFinishLetter();
              }
            }}
            continueLabel={
              payload.k === 'sorry'
                ? lang === 'hinglish'
                  ? 'Aage chalo →'
                  : 'Continue →'
                : lang === 'hinglish'
                ? 'Surprise dekho ✨'
                : 'See Final Surprise ✨'
            }
          />
        )}

        {step === 'ending' && (
          <div className="ending-card">
            {payload.k === 'sorry' && !confetti ? (
              <>
                <PersonaAvatar
                  persona={payload.s}
                  mood={noClicks > 0 ? 'sorry' : 'happy'}
                  size={84}
                />
                <h2 className="game-title">
                  {noClicks === 0
                    ? lang === 'hinglish'
                      ? 'To… maaf kiya? 🥺'
                      : 'So… am I forgiven? 🥺'
                    : noClicks === 1
                    ? lang === 'hinglish'
                      ? `${payload.f} ka mood off 🥺`
                      : `${payload.f} is getting sad 🥺`
                    : lang === 'hinglish'
                    ? 'Pakka nahi maanoge? 🥺'
                    : 'Pretty please? 🥺'}
                </h2>
                <div className="ending-yes-no">
                  <button
                    type="button"
                    className="btn primary"
                    onClick={() => {
                      sound.playCelebration();
                      setConfetti(true);
                    }}
                  >
                    {lang === 'hinglish' ? 'Haan 🤍' : 'Yes 🤍'}
                  </button>
                  <button
                    type="button"
                    className="btn outline"
                    onClick={() => {
                      sound.playTap();
                      setNoClicks((n) => n + 1);
                    }}
                  >
                    {lang === 'hinglish' ? 'Nahi 😤' : 'No 😤'}
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="cert-stamp">
                  {payload.k === 'sorry'
                    ? 'MAAF ✓'
                    : payload.k === 'bday'
                    ? 'BIRTHDAY VIP 🎂'
                    : payload.k === 'thanks'
                    ? 'BEST HUMAN 🏆'
                    : 'DIL SE 💌'}
                </div>
                <PersonaAvatar persona={payload.s} mood="love" size={82} />
                <h2 className="game-title">
                  {payload.k === 'sorry'
                    ? lang === 'hinglish'
                      ? `${payload.f} ko maaf kiya gaya!`
                      : `${payload.f} is officially forgiven!`
                    : lang === 'hinglish'
                    ? `${payload.t} & ${payload.f} ✨`
                    : `Made for ${payload.t} & ${payload.f} ✨`}
                </h2>
                <p className="game-sub">
                  {payload.k === 'sorry'
                    ? lang === 'hinglish'
                      ? '…is baar 😌 Agli baar double chocolate lagegi!'
                      : '…this time 😌 Next time costs double chocolate!'
                    : lang === 'hinglish'
                    ? 'Ye moment hamesha yaad rahega 🤍'
                    : 'A little digital keepsake to keep forever 🤍'}
                </p>

                <div className="ending-ctas">
                  <button
                    type="button"
                    className="btn soft full"
                    onClick={() => {
                      sound.playFlip();
                      downloadKeepsakePng(payload);
                    }}
                  >
                    <Download size={15} />
                    <span>{lang === 'hinglish' ? 'Keepsake PNG Save Karo 📸' : 'Save Keepsake Card 📸'}</span>
                  </button>
                  <Link to="/" className="btn primary full link-btn">
                    {lang === 'hinglish' ? 'Reply / Apna Card Banao 💌' : 'Send a Reply / Create Yours 💌'}
                  </Link>
                  <button
                    type="button"
                    className="btn soft full"
                    onClick={() => {
                      setConfetti(false);
                      setNoClicks(0);
                      setStep('envelope');
                    }}
                  >
                    {lang === 'hinglish' ? 'Dobara Khelo 🔁' : 'Replay Experience 🔁'}
                  </button>
                </div>

                <CoupleKeepsakeHub
                  payload={payload}
                  onCelebrate={() => setConfetti(true)}
                />
              </>
            )}
          </div>
        )}
          </>
        )}
      </main>
    </div>
  );
};
