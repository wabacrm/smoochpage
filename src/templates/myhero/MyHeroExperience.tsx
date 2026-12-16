import React, { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type * as THREE from 'three';
import { sound } from '../../utils/sound';
import type { TemplateManifest } from '../types';
import {
  MYHERO_DEFAULT_DATA,
  MYHERO_THEME_TOKENS,
  type MyHeroData,
} from './manifest';
import './myhero.css';

interface Props {
  manifest: TemplateManifest;
  data: Partial<MyHeroData>;
  mode: 'preview' | 'published';
  cardId?: string;
  onShare?: () => void;
}

const TrophyScene: React.FC<{
  stageColor: string;
  trophyColor: string;
  accentColor: string;
  chaiBoost: boolean;
}> = ({ stageColor, trophyColor, accentColor, chaiBoost }) => {
  const trophyRef = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (trophyRef.current) {
      const t = clock.getElapsedTime();
      trophyRef.current.rotation.y = t * (chaiBoost ? 1.8 : 0.7);
      trophyRef.current.position.y = Math.sin(t * 2) * 0.06;
    }
  });

  return (
    <>
      <ambientLight intensity={0.85} />
      <directionalLight position={[4, 6, 4]} intensity={1.2} />
      <pointLight position={[0, 2.4, 1.5]} intensity={chaiBoost ? 2.0 : 1.0} color={trophyColor} />

      <mesh position={[0, -0.75, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[2.6, 2.8, 0.25, 32]} />
        <meshStandardMaterial color={stageColor} roughness={0.6} />
      </mesh>

      <group ref={trophyRef} position={[0, 0, 0]}>
        <mesh position={[0, -0.45, 0]}>
          <boxGeometry args={[0.7, 0.35, 0.7]} />
          <meshStandardMaterial color="#18181B" metalness={0.3} roughness={0.4} />
        </mesh>
        <mesh position={[0, -0.05, 0]}>
          <cylinderGeometry args={[0.14, 0.22, 0.55, 16]} />
          <meshStandardMaterial color={trophyColor} metalness={0.7} roughness={0.25} />
        </mesh>
        <mesh position={[0, 0.55, 0]}>
          <cylinderGeometry args={[0.58, 0.24, 0.75, 24]} />
          <meshStandardMaterial color={trophyColor} metalness={0.75} roughness={0.2} />
        </mesh>
        <mesh position={[0, 1.12, 0]}>
          <octahedronGeometry args={[0.24, 0]} />
          <meshStandardMaterial color={accentColor} emissive={trophyColor} emissiveIntensity={0.6} />
        </mesh>
      </group>

      <OrbitControls enablePan={false} enableZoom={false} />
    </>
  );
};

export const MyHeroExperience: React.FC<Props> = ({ data, mode, onShare }) => {
  const merged: MyHeroData = {
    ...MYHERO_DEFAULT_DATA,
    ...data,
    medals:
      Array.isArray(data.medals) && data.medals.length > 0
        ? data.medals
        : MYHERO_DEFAULT_DATA.medals,
  };

  const tokens = MYHERO_THEME_TOKENS[merged.theme] ?? MYHERO_THEME_TOKENS.rooftop;
  const [onStage, setOnStage] = useState(false);
  const [medalIdx, setMedalIdx] = useState(0);
  const [chaiCharged, setChaiCharged] = useState(false);
  const [skyActive, setSkyActive] = useState(false);
  const [muted, setMuted] = useState(merged.musicTrack === 'silent');

  useEffect(() => {
    sound.setMuted(muted);
    return () => sound.stopAmbient();
  }, [muted]);

  const activeMedal = merged.medals[medalIdx] ?? merged.medals[0];

  return (
    <div
      className="mhr-root"
      data-testid="myhero-experience"
      style={{ background: tokens.bg, color: tokens.ink }}
    >
      <div className="mhr-hud">
        <span style={{ fontWeight: 800, fontSize: 13 }}>
          🏆 {merged.awardTitle} · {merged.recipientName} {mode === 'preview' ? '· Preview' : ''}
        </span>
        <div style={{ display: 'flex', gap: 6 }}>
          <button type="button" className="mhr-btn" onClick={() => setMuted((m) => !m)}>
            {muted ? '🔇' : '🔊'}
          </button>
          {onShare && (
            <button type="button" className="mhr-btn" onClick={onShare}>
              Share
            </button>
          )}
        </div>
      </div>

      {!onStage ? (
        <div
          style={{
            minHeight: 430,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            padding: '28px 18px',
            gap: 12,
          }}
        >
          <div style={{ fontSize: 44 }}>🏆✨</div>
          <h1 style={{ margin: 0, fontSize: 28, fontWeight: 800 }}>
            {merged.recipientName}, Tonight Is For You
          </h1>
          <p style={{ margin: 0, maxWidth: 400, fontSize: 14, opacity: 0.85, lineHeight: 1.55 }}>
            {merged.awardLine}
          </p>
          <button
            type="button"
            className="mhr-btn"
            style={{ background: tokens.accent, color: '#18181B', border: 'none', padding: '12px 24px', fontSize: 14 }}
            onClick={() => {
              setOnStage(true);
              sound.playCelebration();
            }}
          >
            Walk on stage →
          </button>
        </div>
      ) : (
        <>
          {skyActive && (
            <div
              style={{
                margin: '10px 14px 0',
                padding: '8px 12px',
                borderRadius: 10,
                background: 'rgba(250, 204, 21, 0.16)',
                border: '1px solid rgba(250, 204, 21, 0.45)',
                textAlign: 'center',
                fontSize: 12,
                fontWeight: 800,
                letterSpacing: '0.08em',
                color: '#FDE047',
              }}
            >
              🛸 DRONE SKYWRITING: {merged.skyMessage}
            </div>
          )}

          <div className="mhr-canvas-wrap">
            <Canvas camera={{ position: [0, 1.4, 4.0], fov: 45 }}>
              <TrophyScene
                stageColor={tokens.stage}
                trophyColor={tokens.trophy}
                accentColor={tokens.accent}
                chaiBoost={chaiCharged}
              />
            </Canvas>
          </div>

          <div className="mhr-medals">
            {merged.medals.map((m, idx) => (
              <button
                key={m.id}
                type="button"
                className="mhr-medal-btn"
                style={{
                  borderColor: medalIdx === idx ? tokens.trophy : 'rgba(255,255,255,0.16)',
                }}
                onClick={() => {
                  setMedalIdx(idx);
                  sound.playTap();
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 800 }}>🥇 {m.title}</div>
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap', padding: '0 14px 12px' }}>
            <button
              type="button"
              className="mhr-btn"
              onClick={() => {
                setChaiCharged((v) => !v);
                sound.playCelebration();
              }}
            >
              {chaiCharged ? '☕ Chai Charged! 100%' : '☕ Chai Recharge'}
            </button>
            <button
              type="button"
              className="mhr-btn"
              onClick={() => {
                setSkyActive((v) => !v);
                sound.playTap();
              }}
            >
              🛸 Drone Skywriting
            </button>
            <button
              type="button"
              className="mhr-btn"
              onClick={() => {
                setOnStage(false);
                sound.playTap();
              }}
            >
              Fold it back
            </button>
          </div>

          <div className="mhr-card">
            <div style={{ fontSize: 11, fontWeight: 700, color: '#FDE047', textTransform: 'uppercase' }}>
              {activeMedal.title}
            </div>
            <p style={{ margin: '4px 0 10px', fontSize: 13, opacity: 0.9 }}>{activeMedal.detail}</p>
            <p style={{ margin: 0, fontSize: 13, lineHeight: 1.55, borderTop: '1px solid rgba(255,255,255,0.14)', paddingTop: 10 }}>
              “{merged.letterBody}” — <strong>{merged.senderName}</strong>
            </p>
          </div>
        </>
      )}
    </div>
  );
};
