import React, { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type * as THREE from 'three';
import { sound } from '../../utils/sound';
import type { TemplateManifest } from '../types';
import {
  DREAMYBDAY_DEFAULT_DATA,
  DREAMYBDAY_THEME_TOKENS,
  type DreamyBdayData,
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
}> = ({ cakeColor, icingColor, accentColor, candlesLit }) => {
  const cakeRef = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (cakeRef.current) {
      cakeRef.current.rotation.y = clock.getElapsedTime() * 0.45;
    }
  });

  return (
    <>
      <ambientLight intensity={0.9} />
      <directionalLight position={[3, 5, 4]} intensity={1.1} />
      <group ref={cakeRef} position={[0, -0.35, 0]}>
        <mesh position={[0, 0.25, 0]}>
          <cylinderGeometry args={[1.15, 1.2, 0.7, 32]} />
          <meshStandardMaterial color={cakeColor} roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.65, 0]}>
          <cylinderGeometry args={[1.18, 1.18, 0.14, 32]} />
          <meshStandardMaterial color={icingColor} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.95, 0]}>
          <cylinderGeometry args={[0.72, 0.75, 0.5, 28]} />
          <meshStandardMaterial color={accentColor} roughness={0.45} />
        </mesh>
        {[-0.28, 0, 0.28].map((x) => (
          <group key={x} position={[x, 1.38, 0]}>
            <mesh>
              <cylinderGeometry args={[0.04, 0.04, 0.35, 10]} />
              <meshStandardMaterial color="#FFFBEB" />
            </mesh>
            {candlesLit && (
              <mesh position={[0, 0.24, 0]}>
                <sphereGeometry args={[0.07, 10, 10]} />
                <meshStandardMaterial color="#FACC15" emissive="#F59E0B" emissiveIntensity={1.6} />
              </mesh>
            )}
          </group>
        ))}
      </group>
      <OrbitControls enablePan={false} enableZoom={false} />
    </>
  );
};

export const DreamyBdayExperience: React.FC<Props> = ({ data, mode, onShare }) => {
  const merged: DreamyBdayData = {
    ...DREAMYBDAY_DEFAULT_DATA,
    ...data,
    wishes:
      Array.isArray(data.wishes) && data.wishes.length > 0
        ? data.wishes
        : DREAMYBDAY_DEFAULT_DATA.wishes,
    coupons:
      Array.isArray(data.coupons) && data.coupons.length > 0
        ? data.coupons
        : DREAMYBDAY_DEFAULT_DATA.coupons,
  };

  const tokens = DREAMYBDAY_THEME_TOKENS[merged.theme] ?? DREAMYBDAY_THEME_TOKENS.blush;
  const [step, setStep] = useState<number>(0); // 0=keypad, 1=cake, 2=letter, 3=balloons, 4=coupons
  const [candlesLit, setCandlesLit] = useState(true);
  const [popped, setPopped] = useState<number[]>([]);
  const [claimed, setClaimed] = useState<number[]>([]);
  const [muted, setMuted] = useState(merged.musicTrack === 'silent');

  useEffect(() => {
    sound.setMuted(muted);
    return () => sound.stopAmbient();
  }, [muted]);

  return (
    <div
      className="dbd-root"
      data-testid="dreamybday-experience"
      style={{ background: tokens.bg, color: tokens.ink }}
    >
      <div className="dbd-topbar" style={{ maxWidth: 440, width: '100%', margin: '0 auto 12px' }}>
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

      <div className="dbd-card" style={{ background: tokens.card, color: tokens.ink }}>
        {step === 0 && (
          <div style={{ textAlign: 'center', padding: '18px 8px' }}>
            <div style={{ fontSize: 38 }}>🔐🎂</div>
            <h1 style={{ fontSize: 24, margin: '8px 0 6px', fontWeight: 800 }}>
              A little surprise is waiting
            </h1>
            <p style={{ fontSize: 13, opacity: 0.8, margin: '0 0 18px' }}>
              Prepared for {merged.recipientName}
              {merged.age ? ` · Turning ${merged.age}` : ''} by {merged.senderName}
            </p>
            <button
              type="button"
              className="dbd-btn dbd-btn-primary"
              style={{ background: tokens.accent, padding: '12px 24px' }}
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
              {candlesLit ? 'Make a wish!' : 'Wish locked in ✨'}
            </h2>
            <div className="dbd-canvas-wrap" style={{ background: 'rgba(219, 39, 119, 0.08)' }}>
              <Canvas camera={{ position: [0, 1.8, 3.8], fov: 45 }}>
                <CakeScene
                  cakeColor={tokens.cake}
                  icingColor={tokens.icing}
                  accentColor={tokens.accent}
                  candlesLit={candlesLit}
                />
              </Canvas>
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="dbd-btn dbd-btn-primary"
                style={{ background: tokens.accent }}
                onClick={() => {
                  setCandlesLit(false);
                  sound.playCelebration();
                }}
              >
                {candlesLit ? '💨 Blow the candles' : '🎉 Candles blown!'}
              </button>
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
            <h2 style={{ fontSize: 20, margin: '4px 0 10px', fontWeight: 800 }}>
              Dear {merged.recipientName},
            </h2>
            <p style={{ fontSize: 14, lineHeight: 1.65, margin: '0 0 14px' }}>{merged.letterBody}</p>
            <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 14 }}>
              — {merged.senderName}
            </div>
            <button
              type="button"
              className="dbd-btn dbd-btn-primary"
              style={{ background: tokens.accent, width: '100%' }}
              onClick={() => {
                setStep(3);
                sound.playTap();
              }}
            >
              Pop the balloons! ›
            </button>
          </div>
        )}

        {step === 3 && (
          <div style={{ textAlign: 'center' }}>
            <h2 style={{ fontSize: 20, margin: '0 0 6px', fontWeight: 800 }}>
              Why you’re amazing
            </h2>
            <p style={{ fontSize: 12, opacity: 0.75, margin: 0 }}>
              Tap each balloon to reveal a birthday note ({popped.length}/{merged.wishes.length})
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
                      background: isPopped ? 'rgba(219, 39, 119, 0.14)' : tokens.accent,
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
                setStep(4);
                sound.playTap();
              }}
            >
              Open Gift Coupons ›
            </button>
          </div>
        )}

        {step === 4 && (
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
                      padding: '10px 12px',
                      borderRadius: 12,
                      border: `1.5px dashed ${tokens.accent}`,
                      background: isClaimed ? 'rgba(219, 39, 119, 0.12)' : 'transparent',
                      color: tokens.ink,
                      fontWeight: 700,
                      fontSize: 13,
                      cursor: 'pointer',
                    }}
                  >
                    {isClaimed ? `✅ Claimed: ${c}` : `🎟️ Tap to grab: ${c}`}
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
                setCandlesLit(true);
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
