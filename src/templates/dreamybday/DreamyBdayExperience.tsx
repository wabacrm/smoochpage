import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { sound } from '../../utils/sound';
import type { TemplateManifest } from '../types';
import {
  DREAMYBDAY_DEFAULT_DATA,
  DREAMYBDAY_THEME_TOKENS,
  type DreamyBdayData,
  type DreamyBdayPhoto,
} from './manifest';
import './dreamybday.css';

interface Props {
  manifest: TemplateManifest;
  data: Partial<DreamyBdayData>;
  mode: 'preview' | 'published';
  cardId?: string;
  onShare?: () => void;
}

const CakeScene: React.FC<{
  cakeColor: string;
  icingColor: string;
  accentColor: string;
  candlesLit: boolean;
  sliced: boolean;
}> = ({ cakeColor, icingColor, accentColor, candlesLit, sliced }) => {
  const cakeRef = useRef<THREE.Group>(null);
  const sliceRef = useRef<THREE.Group>(null);

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    if (cakeRef.current) {
      cakeRef.current.rotation.y = Math.sin(t * 0.4) * 0.35;
    }
    if (sliceRef.current) {
      const targetZ = sliced ? 1.15 : 0;
      const targetY = sliced ? 0.14 : 0;
      sliceRef.current.position.z += (targetZ - sliceRef.current.position.z) * Math.min(1, delta * 5);
      sliceRef.current.position.y += (targetY - sliceRef.current.position.y) * Math.min(1, delta * 5);
    }
  });

  const candleXs = [-0.36, -0.18, 0, 0.18, 0.36];

  return (
    <>
      <ambientLight intensity={0.95} />
      <directionalLight position={[3, 5, 4]} intensity={1.15} />
      <pointLight position={[0, 2.2, 1.5]} intensity={candlesLit ? 1.4 : 0.4} color="#FDE047" />
      <group ref={cakeRef} position={[0, -0.45, 0]}>
        {/* Porcelain Plate */}
        <mesh position={[0, -0.12, 0]}>
          <cylinderGeometry args={[1.5, 1.35, 0.1, 36]} />
          <meshStandardMaterial color="#FFFFFF" roughness={0.25} />
        </mesh>
        {/* Bottom Tier */}
        <mesh position={[0, 0.25, 0]}>
          <cylinderGeometry args={[1.18, 1.22, 0.65, 32]} />
          <meshStandardMaterial color={cakeColor} roughness={0.45} />
        </mesh>
        {/* Icing Rim */}
        <mesh position={[0, 0.6, 0]}>
          <cylinderGeometry args={[1.22, 1.22, 0.14, 32]} />
          <meshStandardMaterial color={icingColor} roughness={0.3} />
        </mesh>
        {/* Top Tier */}
        <mesh position={[0, 0.92, 0]}>
          <cylinderGeometry args={[0.76, 0.8, 0.52, 28]} />
          <meshStandardMaterial color={accentColor} roughness={0.4} />
        </mesh>
        {/* Top Icing */}
        <mesh position={[0, 1.2, 0]}>
          <cylinderGeometry args={[0.78, 0.78, 0.1, 28]} />
          <meshStandardMaterial color={icingColor} roughness={0.3} />
        </mesh>
        {/* 5 Candles */}
        {candleXs.map((x, i) => (
          <group key={x} position={[x, 1.42, (i % 2 === 0 ? 0.08 : -0.08)]}>
            <mesh>
              <cylinderGeometry args={[0.038, 0.038, 0.34, 10]} />
              <meshStandardMaterial color={i % 2 === 0 ? '#FFFBEB' : '#FBCFE8'} />
            </mesh>
            {candlesLit && (
              <mesh position={[0, 0.23, 0]}>
                <sphereGeometry args={[0.065, 10, 10]} />
                <meshStandardMaterial color="#FACC15" emissive="#F59E0B" emissiveIntensity={1.8} />
              </mesh>
            )}
          </group>
        ))}
        {/* Interactive Cut Slice */}
        <group ref={sliceRef} position={[0, 0, 0]}>
          <mesh position={[0, 0.45, 0.62]} rotation={[0, Math.PI / 2, 0]}>
            <cylinderGeometry args={[0.42, 0.42, 0.56, 3]} />
            <meshStandardMaterial color={icingColor} roughness={0.4} />
          </mesh>
        </group>
      </group>
      <OrbitControls enablePan={false} enableZoom={false} />
    </>
  );
};

function makePolaroidTexture(caption: string, index: number, accent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 300;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 256, 300);
    const grad = ctx.createLinearGradient(16, 16, 240, 232);
    const hues = ['#FBCFE8', '#DDD6FE', '#FDE68A', '#BAE6FD', '#FDE2E4', '#C7D2FE'];
    grad.addColorStop(0, hues[index % hues.length]);
    grad.addColorStop(1, '#FFF5F8');
    ctx.fillStyle = grad;
    ctx.fillRect(16, 16, 224, 212);
    ctx.fillStyle = accent;
    ctx.font = 'bold 48px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(['📸', '✨', '🎂', '💖', '🎈', '🌸'][index % 6], 128, 134);
    ctx.fillStyle = '#3B1024';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(caption.slice(0, 24), 128, 266);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

const PolaroidMesh: React.FC<{
  photo: DreamyBdayPhoto;
  index: number;
  total: number;
  accent: string;
}> = ({ photo, index, total, accent }) => {
  const [tex, setTex] = useState<THREE.Texture>(() => makePolaroidTexture(photo.caption, index, accent));

  useEffect(() => {
    let active = true;
    if (photo.url) {
      const loader = new THREE.TextureLoader();
      loader.load(
        photo.url,
        (loaded) => {
          if (active) setTex(loaded);
        },
        undefined,
        () => {
          if (active) setTex(makePolaroidTexture(photo.caption, index, accent));
        }
      );
    } else {
      setTex(makePolaroidTexture(photo.caption, index, accent));
    }
    return () => {
      active = false;
    };
  }, [photo.url, photo.caption, index, accent]);

  const angle = (index / Math.max(1, total)) * Math.PI * 2;
  const radius = 2.05;
  const x = Math.sin(angle) * radius;
  const z = Math.cos(angle) * radius;

  return (
    <group position={[x, 0, z]} rotation={[0, angle, 0]}>
      <mesh>
        <boxGeometry args={[1.15, 1.38, 0.05]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.06, 0.03]}>
        <planeGeometry args={[1.0, 1.08]} />
        <meshBasicMaterial map={tex} />
      </mesh>
    </group>
  );
};

const PhotoRingScene: React.FC<{
  photos: DreamyBdayPhoto[];
  activeIdx: number;
  accent: string;
}> = ({ photos, activeIdx, accent }) => {
  const ringRef = useRef<THREE.Group>(null);
  const targetRot = -(activeIdx / Math.max(1, photos.length)) * Math.PI * 2;

  useFrame((_, delta) => {
    if (ringRef.current) {
      ringRef.current.rotation.y += (targetRot - ringRef.current.rotation.y) * Math.min(1, delta * 5);
    }
  });

  return (
    <>
      <ambientLight intensity={1.0} />
      <directionalLight position={[3, 4, 5]} intensity={0.9} />
      <group ref={ringRef}>
        {photos.map((p, idx) => (
          <PolaroidMesh key={p.id} photo={p} index={idx} total={photos.length} accent={accent} />
        ))}
      </group>
      <OrbitControls enablePan={false} enableZoom={false} />
    </>
  );
};

export const DreamyBdayExperience: React.FC<Props> = ({ data, mode, onShare }) => {
  const merged: DreamyBdayData = useMemo(
    () => ({
      ...DREAMYBDAY_DEFAULT_DATA,
      ...data,
      photos:
        Array.isArray(data.photos) && data.photos.length > 0
          ? data.photos
          : DREAMYBDAY_DEFAULT_DATA.photos,
      capsules:
        Array.isArray(data.capsules) && data.capsules.length > 0
          ? data.capsules
          : DREAMYBDAY_DEFAULT_DATA.capsules,
      wishes:
        Array.isArray(data.wishes) && data.wishes.length > 0
          ? data.wishes
          : DREAMYBDAY_DEFAULT_DATA.wishes,
      coupons:
        Array.isArray(data.coupons) && data.coupons.length > 0
          ? data.coupons
          : DREAMYBDAY_DEFAULT_DATA.coupons,
    }),
    [data]
  );

  const tokens = DREAMYBDAY_THEME_TOKENS[merged.theme] ?? DREAMYBDAY_THEME_TOKENS.blush;
  const expectedPin = (merged.unlockPin || '1402').replace(/\D/g, '').slice(0, 4) || '1402';

  const [step, setStep] = useState<number>(0); // 0=keypad, 1=cake, 2=letter, 3=ring, 4=capsules+balloons, 5=coupons
  const [pinEntry, setPinEntry] = useState('');
  const [pinError, setPinError] = useState(false);
  const [candlesLit, setCandlesLit] = useState(true);
  const [cakeSliced, setCakeSliced] = useState(false);
  const [envelopeOpen, setEnvelopeOpen] = useState(false);
  const [photoIdx, setPhotoIdx] = useState(0);
  const [capsuleIdx, setCapsuleIdx] = useState(-1);
  const [popped, setPopped] = useState<number[]>([]);
  const [claimed, setClaimed] = useState<number[]>([]);
  const [muted, setMuted] = useState(merged.musicTrack === 'silent');

  useEffect(() => {
    sound.setMuted(muted);
    return () => sound.stopAmbient();
  }, [muted]);

  const handleDigit = (d: string) => {
    if (pinEntry.length >= 4) return;
    const next = pinEntry + d;
    setPinEntry(next);
    setPinError(false);
    sound.playTap();
    if (next.length === 4) {
      if (next === expectedPin) {
        sound.playCelebration();
        setTimeout(() => setStep(1), 220);
      } else {
        setPinError(true);
        setTimeout(() => setPinEntry(''), 450);
      }
    }
  };

  return (
    <div
      className="dbd-root"
      data-testid="dreamybday-experience"
      style={{ background: tokens.bg, color: tokens.ink }}
    >
      <div className="dbd-topbar">
        <span style={{ fontWeight: 800, fontSize: 13 }}>
          🎂 Happy Birthday, {merged.recipientName}! {mode === 'preview' ? '· Preview' : ''}
        </span>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            className="dbd-btn"
            style={{ color: tokens.ink, padding: '5px 10px' }}
            onClick={() => setMuted((m) => !m)}
          >
            {muted ? '🔇' : '🔊'}
          </button>
          {onShare && (
            <button
              type="button"
              className="dbd-btn"
              style={{ color: tokens.ink, padding: '5px 10px' }}
              onClick={onShare}
            >
              Share
            </button>
          )}
        </div>
      </div>

      <div className="dbd-progress" aria-hidden="true">
        {[0, 1, 2, 3, 4, 5].map((s) => (
          <div
            key={s}
            className="dbd-progress-seg"
            style={{ background: s <= step ? tokens.accent : undefined }}
          />
        ))}
      </div>

      <div className="dbd-card" style={{ background: tokens.card, color: tokens.ink }}>
        {step === 0 && (
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: tokens.accent, letterSpacing: '0.14em', textTransform: 'uppercase' }}>
              Birthday 3D · {merged.heroCaption}
            </div>
            <h1 style={{ fontSize: 24, margin: '6px 0 2px', fontWeight: 800 }}>
              A little surprise is waiting
            </h1>
            <p style={{ fontSize: 12.5, opacity: 0.78, margin: '0 0 8px' }}>
              For {merged.recipientName}{merged.age ? ` · Turning ${merged.age}` : ''} · Hint code: <strong>{expectedPin}</strong>
            </p>

            <div className="dbd-keypad-dots" style={{ color: pinError ? '#DC2626' : tokens.accent }}>
              {[0, 1, 2, 3].map((i) => (
                <span
                  key={i}
                  className="dbd-keypad-dot"
                  style={{
                    background: i < pinEntry.length ? (pinError ? '#DC2626' : tokens.accent) : 'transparent',
                    transform: i < pinEntry.length ? 'scale(1.1)' : 'scale(1)',
                  }}
                />
              ))}
            </div>

            <div className="dbd-keypad-grid">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '✓'].map((k) => (
                <button
                  key={k}
                  type="button"
                  className="dbd-key-btn"
                  onClick={() => {
                    if (k === '⌫') {
                      setPinEntry((p) => p.slice(0, -1));
                    } else if (k === '✓') {
                      setStep(1);
                      sound.playCelebration();
                    } else {
                      handleDigit(k);
                    }
                  }}
                >
                  {k}
                </button>
              ))}
            </div>

            <button
              type="button"
              className="dbd-btn dbd-btn-primary"
              style={{ background: tokens.accent, padding: '11px 24px' }}
              onClick={() => {
                setStep(1);
                sound.playCelebration();
              }}
            >
              Let’s begin →
            </button>
          </div>
        )}

        {step === 1 && (
          <div style={{ textAlign: 'center' }}>
            <h2 style={{ fontSize: 20, margin: '0 0 4px', fontWeight: 800 }}>
              {candlesLit ? 'Make a wish!' : cakeSliced ? 'Happy Birthday! 🎉' : 'Now cut a slice! 🔪'}
            </h2>
            <div className="dbd-canvas-wrap" style={{ background: tokens.soft }}>
              <Canvas camera={{ position: [0, 2.0, 4.0], fov: 44 }}>
                <CakeScene
                  cakeColor={tokens.cake}
                  icingColor={tokens.icing}
                  accentColor={tokens.accent}
                  candlesLit={candlesLit}
                  sliced={cakeSliced}
                />
              </Canvas>
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
              {candlesLit ? (
                <button
                  type="button"
                  className="dbd-btn dbd-btn-primary"
                  style={{ background: tokens.accent }}
                  onClick={() => {
                    setCandlesLit(false);
                    sound.playCelebration();
                  }}
                >
                  💨 Blow the candles
                </button>
              ) : (
                <button
                  type="button"
                  className="dbd-btn dbd-btn-primary"
                  style={{ background: tokens.accent }}
                  onClick={() => {
                    setCakeSliced(true);
                    sound.playCelebration();
                  }}
                >
                  {cakeSliced ? '🍰 Slice served!' : '🔪 Cut a slice'}
                </button>
              )}
              <button
                type="button"
                className="dbd-btn"
                style={{ color: tokens.ink }}
                onClick={() => {
                  setStep(2);
                  sound.playTap();
                }}
              >
                Continue ›
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: tokens.accent, textTransform: 'uppercase' }}>
              A Letter For You
            </div>
            {!envelopeOpen ? (
              <div style={{ textAlign: 'center', padding: '24px 8px' }}>
                <div style={{ fontSize: 52, marginBottom: 8 }}>💌</div>
                <h2 style={{ fontSize: 20, margin: '0 0 8px', fontWeight: 800 }}>
                  Wax-Sealed Birthday Note
                </h2>
                <p style={{ fontSize: 13, opacity: 0.78, margin: '0 0 16px' }}>
                  From {merged.senderName} to {merged.recipientName}
                </p>
                <button
                  type="button"
                  className="dbd-btn dbd-btn-primary"
                  style={{ background: tokens.accent, padding: '11px 22px' }}
                  onClick={() => {
                    setEnvelopeOpen(true);
                    sound.playCelebration();
                  }}
                >
                  Tap to open envelope ✨
                </button>
              </div>
            ) : (
              <>
                <h2 style={{ fontSize: 20, margin: '4px 0 10px', fontWeight: 800 }}>
                  Dear {merged.recipientName},
                </h2>
                <div className="dbd-sticky-row">
                  <span className="dbd-sticky" style={{ background: '#FEF08A', transform: 'rotate(-2deg)' }}>
                    ✨ {merged.stickyNote1}
                  </span>
                  <span className="dbd-sticky" style={{ background: '#FBCFE8', transform: 'rotate(2deg)' }}>
                    🎂 {merged.stickyNote2}
                  </span>
                </div>
                <p style={{ fontSize: 14, lineHeight: 1.65, margin: '10px 0 12px' }}>{merged.letterBody}</p>
                <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 14 }}>— {merged.senderName}</div>
                <button
                  type="button"
                  className="dbd-btn dbd-btn-primary"
                  style={{ background: tokens.accent, width: '100%' }}
                  onClick={() => {
                    setStep(3);
                    sound.playTap();
                  }}
                >
                  Our little memories ›
                </button>
              </>
            )}
          </div>
        )}

        {step === 3 && (
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: tokens.accent, textTransform: 'uppercase' }}>
              3D Photo Ring
            </div>
            <h2 style={{ fontSize: 20, margin: '4px 0', fontWeight: 800 }}>Our little memories</h2>
            <div className="dbd-canvas-wrap" style={{ background: tokens.soft }}>
              <Canvas camera={{ position: [0, 0.2, 4.3], fov: 44 }}>
                <PhotoRingScene
                  photos={merged.photos}
                  activeIdx={photoIdx}
                  accent={tokens.accent}
                />
              </Canvas>
            </div>
            <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 10 }}>
              “{merged.photos[photoIdx]?.caption || 'A favourite memory'}”
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginBottom: 12 }}>
              <button
                type="button"
                className="dbd-btn"
                style={{ color: tokens.ink }}
                onClick={() => {
                  setPhotoIdx((i) => (i - 1 + merged.photos.length) % merged.photos.length);
                  sound.playTap();
                }}
              >
                ‹
              </button>
              <span style={{ fontSize: 12, alignSelf: 'center', fontWeight: 700 }}>
                {photoIdx + 1} / {merged.photos.length}
              </span>
              <button
                type="button"
                className="dbd-btn"
                style={{ color: tokens.ink }}
                onClick={() => {
                  setPhotoIdx((i) => (i + 1) % merged.photos.length);
                  sound.playTap();
                }}
              >
                ›
              </button>
            </div>
            <button
              type="button"
              className="dbd-btn dbd-btn-primary"
              style={{ background: tokens.accent, width: '100%' }}
              onClick={() => {
                setStep(4);
                sound.playTap();
              }}
            >
              Pop the balloons! ›
            </button>
          </div>
        )}

        {step === 4 && (
          <div style={{ textAlign: 'center' }}>
            <h2 style={{ fontSize: 20, margin: '0 0 6px', fontWeight: 800 }}>
              Capsules & Balloons
            </h2>
            <div
              style={{
                padding: '12px',
                borderRadius: 14,
                background: tokens.soft,
                marginBottom: 12,
              }}
            >
              <button
                type="button"
                className="dbd-btn dbd-btn-primary"
                style={{ background: tokens.accent }}
                onClick={() => {
                  setCapsuleIdx((c) => (c + 1) % merged.capsules.length);
                  sound.playCelebration();
                }}
              >
                🎁 Grab a capsule
              </button>
              {capsuleIdx >= 0 && (
                <div style={{ marginTop: 8, fontSize: 13, fontWeight: 700 }}>
                  ✨ {merged.capsules[capsuleIdx]}
                </div>
              )}
            </div>

            <p style={{ fontSize: 12, opacity: 0.78, margin: 0 }}>
              Tap each balloon ({popped.length}/{merged.wishes.length})
            </p>
            <div className="dbd-balloon-row">
              {merged.wishes.map((w, idx) => {
                const isPopped = popped.includes(idx);
                return (
                  <button
                    key={idx}
                    type="button"
                    className="dbd-balloon"
                    style={{
                      background: isPopped ? tokens.soft : tokens.accent,
                      color: isPopped ? tokens.ink : '#fff',
                      width: isPopped ? '100%' : 56,
                      height: isPopped ? 'auto' : 68,
                      borderRadius: isPopped ? 12 : '50% 50% 46% 46%',
                      padding: isPopped ? '10px 12px' : 0,
                      fontSize: isPopped ? 13 : 20,
                    }}
                    onClick={() => {
                      if (!isPopped) {
                        setPopped((p) => [...p, idx]);
                        sound.playTap();
                      }
                    }}
                  >
                    {isPopped ? `🎈 ${w}` : '🎈'}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              className="dbd-btn dbd-btn-primary"
              style={{ background: tokens.accent, width: '100%' }}
              onClick={() => {
                setStep(5);
                sound.playTap();
              }}
            >
              Open Gift Coupons ›
            </button>
          </div>
        )}

        {step === 5 && (
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: tokens.accent, textTransform: 'uppercase' }}>
              A Gift For You
            </div>
            <h2 style={{ fontSize: 20, margin: '4px 0 10px', fontWeight: 800 }}>
              Redeemable Birthday Coupons
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
              {merged.coupons.map((c, idx) => {
                const isClaimed = claimed.includes(idx);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      if (!isClaimed) {
                        setClaimed((prev) => [...prev, idx]);
                        sound.playCelebration();
                      }
                    }}
                    style={{
                      textAlign: 'left',
                      padding: '12px 14px',
                      borderRadius: 14,
                      border: `1.5px dashed ${tokens.accent}`,
                      background: isClaimed ? tokens.soft : 'transparent',
                      color: tokens.ink,
                      fontWeight: 700,
                      fontSize: 13,
                      cursor: 'pointer',
                    }}
                  >
                    {isClaimed ? `✅ REDEEMED: ${c}` : `🎟️ Tap to redeem: ${c}`}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              className="dbd-btn"
              style={{ color: tokens.ink, width: '100%' }}
              onClick={() => {
                setStep(0);
                setPinEntry('');
                setCandlesLit(true);
                setCakeSliced(false);
                setEnvelopeOpen(false);
              }}
            >
              ↺ Watch again
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
