import React, { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type * as THREE from 'three';
import { sound } from '../../utils/sound';
import type { TemplateManifest } from '../types';
import {
  CHRISTMAS3D_DEFAULT_DATA,
  CHRISTMAS3D_THEME_TOKENS,
  type Christmas3DData,
} from './manifest';
import './christmas3d.css';

interface Props {
  manifest: TemplateManifest;
  data: Partial<Christmas3DData>;
  mode: 'preview' | 'published';
  cardId?: string;
  onShare?: () => void;
}

const WonderlandScene: React.FC<{
  snowColor: string;
  treeColor: string;
  accentColor: string;
  sparkleBoost: boolean;
}> = ({ snowColor, treeColor, accentColor, sparkleBoost }) => {
  const trainRef = useRef<THREE.Group>(null);
  const santaRef = useRef<THREE.Group>(null);
  const starRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (trainRef.current) {
      trainRef.current.rotation.y = t * 0.65;
    }
    if (santaRef.current) {
      santaRef.current.position.x = Math.sin(t * 0.7) * 2.5;
      santaRef.current.position.y = 2.4 + Math.sin(t * 2) * 0.18;
      santaRef.current.rotation.y = Math.cos(t * 0.7) > 0 ? 0.2 : Math.PI - 0.2;
    }
    if (starRef.current) {
      starRef.current.rotation.y = t * 1.4;
      const s = sparkleBoost ? 1.35 : 1 + Math.sin(t * 4) * 0.1;
      starRef.current.scale.setScalar(s);
    }
  });

  return (
    <>
      <ambientLight intensity={0.8} />
      <directionalLight position={[4, 6, 4]} intensity={1.1} />
      <pointLight position={[0, 2.5, 0]} intensity={sparkleBoost ? 2.2 : 1.1} color="#FDE047" />

      <mesh position={[0, -0.5, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[4.8, 36]} />
        <meshStandardMaterial color={snowColor} roughness={0.85} />
      </mesh>

      {/* Christmas Tree */}
      <group position={[0, -0.5, 0]}>
        <mesh position={[0, 0.3, 0]}>
          <cylinderGeometry args={[0.18, 0.22, 0.6, 12]} />
          <meshStandardMaterial color="#78350F" />
        </mesh>
        <mesh position={[0, 1.0, 0]}>
          <coneGeometry args={[1.05, 1.3, 18]} />
          <meshStandardMaterial color={treeColor} roughness={0.65} />
        </mesh>
        <mesh position={[0, 1.65, 0]}>
          <coneGeometry args={[0.78, 1.1, 18]} />
          <meshStandardMaterial color={treeColor} roughness={0.65} />
        </mesh>
        <mesh position={[0, 2.2, 0]}>
          <coneGeometry args={[0.48, 0.85, 18]} />
          <meshStandardMaterial color={treeColor} roughness={0.65} />
        </mesh>
        <mesh ref={starRef} position={[0, 2.75, 0]}>
          <octahedronGeometry args={[0.22, 0]} />
          <meshStandardMaterial color="#FACC15" emissive="#F59E0B" emissiveIntensity={0.8} />
        </mesh>
      </group>

      {/* Circling Toy Train */}
      <group ref={trainRef} position={[0, -0.32, 0]}>
        <mesh position={[2.1, 0, 0]}>
          <boxGeometry args={[0.5, 0.35, 0.3]} />
          <meshStandardMaterial color={accentColor} />
        </mesh>
        <mesh position={[2.0, 0.2, -0.45]}>
          <boxGeometry args={[0.4, 0.3, 0.28]} />
          <meshStandardMaterial color="#FACC15" />
        </mesh>
      </group>

      {/* Flying Santa Sleigh */}
      <group ref={santaRef} position={[0, 2.4, -1.2]}>
        <mesh>
          <boxGeometry args={[0.7, 0.25, 0.35]} />
          <meshStandardMaterial color={accentColor} />
        </mesh>
      </group>

      <OrbitControls enablePan={false} minDistance={3.4} maxDistance={7.2} maxPolarAngle={Math.PI / 2.1} />
    </>
  );
};

export const Christmas3DExperience: React.FC<Props> = ({ data, mode, onShare }) => {
  const merged: Christmas3DData = {
    ...CHRISTMAS3D_DEFAULT_DATA,
    ...data,
    stops:
      Array.isArray(data.stops) && data.stops.length > 0
        ? data.stops
        : CHRISTMAS3D_DEFAULT_DATA.stops,
  };

  const tokens = CHRISTMAS3D_THEME_TOKENS[merged.theme] ?? CHRISTMAS3D_THEME_TOKENS.snowfall;
  const [opened, setOpened] = useState(false);
  const [stopIdx, setStopIdx] = useState(0);
  const [crackers, setCrackers] = useState(false);
  const [showLetter, setShowLetter] = useState(false);
  const [hugCount, setHugCount] = useState(0);
  const [muted, setMuted] = useState(merged.musicTrack === 'silent');

  useEffect(() => {
    sound.setMuted(muted);
    return () => sound.stopAmbient();
  }, [muted]);

  return (
    <div
      className="x3d-root"
      data-testid="christmas3d-experience"
      style={{ background: tokens.bg, color: tokens.ink }}
    >
      <div className="x3d-hud">
        <span style={{ fontWeight: 800, fontSize: 13 }}>
          🎄 Merry Christmas, {merged.recipientName}! {mode === 'preview' ? '· Preview' : ''}
        </span>
        <div style={{ display: 'flex', gap: 6 }}>
          <button type="button" className="x3d-btn" onClick={() => setMuted((m) => !m)}>
            {muted ? '🔇' : '🔊'}
          </button>
          {onShare && (
            <button type="button" className="x3d-btn" onClick={onShare}>
              Share
            </button>
          )}
        </div>
      </div>

      {!opened ? (
        <div
          style={{
            minHeight: 440,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            padding: '28px 18px',
            gap: 14,
          }}
        >
          <div style={{ fontSize: 44 }}>🎁❄️</div>
          <h1 style={{ margin: 0, fontSize: 28, fontWeight: 800 }}>
            A Christmas Surprise for {merged.recipientName}
          </h1>
          <p style={{ margin: 0, maxWidth: 400, fontSize: 14, opacity: 0.85, lineHeight: 1.55 }}>
            {merged.introLine}
          </p>
          <button
            type="button"
            className="x3d-btn"
            style={{ background: tokens.accent, border: 'none', padding: '12px 24px', fontSize: 14 }}
            onClick={() => {
              setOpened(true);
              sound.playCelebration();
            }}
          >
            Open your gift →
          </button>
        </div>
      ) : (
        <>
          <div className="x3d-canvas-wrap" style={{ background: tokens.sky }}>
            <Canvas camera={{ position: [0, 1.9, 5.2], fov: 46 }}>
              <WonderlandScene
                snowColor={tokens.snow}
                treeColor={tokens.tree}
                accentColor={tokens.accent}
                sparkleBoost={crackers}
              />
            </Canvas>
          </div>

          <div className="x3d-controls">
            {merged.stops.map((_, idx) => (
              <button
                key={idx}
                type="button"
                className="x3d-btn"
                style={{
                  background: stopIdx === idx ? tokens.accent : 'rgba(255,255,255,0.08)',
                }}
                onClick={() => {
                  setStopIdx(idx);
                  setShowLetter(false);
                  sound.playTap();
                }}
              >
                Stop {idx + 1}
              </button>
            ))}
            <button
              type="button"
              className="x3d-btn"
              onClick={() => {
                setCrackers((c) => !c);
                sound.playCelebration();
              }}
            >
              ✨ Crackers
            </button>
            <button
              type="button"
              className="x3d-btn"
              onClick={() => {
                setShowLetter((v) => !v);
                sound.playTap();
              }}
            >
              ✉️ Letter
            </button>
          </div>

          <div className="x3d-card">
            {showLetter ? (
              <>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#FDE047' }}>
                  From {merged.senderName}
                </div>
                <p style={{ margin: '6px 0 12px', fontSize: 14, lineHeight: 1.6 }}>
                  {merged.letterBody}
                </p>
                <button
                  type="button"
                  className="x3d-btn"
                  style={{ background: tokens.accent, border: 'none', width: '100%', padding: '10px 14px' }}
                  onClick={() => {
                    setHugCount((c) => c + 1);
                    sound.playCelebration();
                  }}
                >
                  {hugCount > 0
                    ? `🤗 Christmas Hug Sent! (${hugCount})`
                    : '🤗 Send a Christmas hug back'}
                </button>
              </>
            ) : (
              <>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#FDE047', textTransform: 'uppercase' }}>
                  Wonderland Express · Stop {stopIdx + 1}
                </div>
                <div style={{ fontSize: 15, fontWeight: 700, marginTop: 4 }}>
                  {merged.stops[stopIdx]}
                </div>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
};
