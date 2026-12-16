import React, { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type * as THREE from 'three';
import { sound } from '../../utils/sound';
import type { TemplateManifest } from '../types';
import {
  MUSEUM3D_DEFAULT_DATA,
  MUSEUM3D_THEME_TOKENS,
  type Museum3DData,
  type Museum3DDance,
} from './manifest';
import './museum3d.css';

interface Props {
  manifest: TemplateManifest;
  data: Partial<Museum3DData>;
  mode: 'preview' | 'published';
  cardId?: string;
  onShare?: () => void;
}

const DanceCouple: React.FC<{ dance: Museum3DDance; accent: string; frame: string }> = ({
  dance,
  accent,
  frame,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const g = groupRef.current;
    if (!g) return;
    const t = clock.getElapsedTime();
    if (dance === 'twirl') {
      g.rotation.y = t * 1.8;
      g.position.y = Math.sin(t * 2) * 0.08;
    } else if (dance === 'bhangra') {
      g.position.y = Math.abs(Math.sin(t * 5)) * 0.25;
      g.rotation.z = Math.sin(t * 5) * 0.12;
    } else if (dance === 'heart') {
      g.scale.setScalar(1 + Math.sin(t * 4) * 0.08);
      g.rotation.y = Math.sin(t * 1.2) * 0.4;
    } else {
      g.rotation.y = Math.sin(t * 1.1) * 0.35;
      g.position.y = Math.sin(t * 2) * 0.04;
    }
  });

  return (
    <group ref={groupRef} position={[0, -0.35, 0]}>
      <mesh position={[-0.22, 0.55, 0]}>
        <capsuleGeometry args={[0.14, 0.5, 8, 16]} />
        <meshStandardMaterial color={accent} roughness={0.4} />
      </mesh>
      <mesh position={[0.22, 0.55, 0]}>
        <capsuleGeometry args={[0.14, 0.5, 8, 16]} />
        <meshStandardMaterial color={frame} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.85, 0.95, 0.12, 28]} />
        <meshStandardMaterial color={frame} metalness={0.35} roughness={0.35} />
      </mesh>
    </group>
  );
};

const GalleryScene: React.FC<{
  floorColor: string;
  wallColor: string;
  frameColor: string;
  accent: string;
  activeFloorIdx: number;
  dance: Museum3DDance;
  showDance: boolean;
}> = ({ floorColor, wallColor, frameColor, accent, activeFloorIdx, dance, showDance }) => {
  const rigRef = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (rigRef.current && !showDance) {
      rigRef.current.rotation.y = Math.sin(clock.getElapsedTime() * 0.25) * 0.18;
    }
  });

  return (
    <>
      <ambientLight intensity={0.85} />
      <directionalLight position={[4, 6, 5]} intensity={1.1} />
      <pointLight position={[0, 3, 2]} intensity={0.7} color="#FFE7BA" />

      <group ref={rigRef}>
        <mesh position={[0, -0.5, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[10, 8]} />
          <meshStandardMaterial color={floorColor} roughness={0.7} />
        </mesh>
        <mesh position={[0, 1.3, -2.6]}>
          <boxGeometry args={[8.5, 3.6, 0.2]} />
          <meshStandardMaterial color={wallColor} roughness={0.85} />
        </mesh>

        {[-2.2, 0, 2.2].map((x, idx) => {
          const isCurrent = idx === activeFloorIdx;
          return (
            <group key={x} position={[x, 1.35, -2.42]}>
              <mesh>
                <boxGeometry args={[1.55, 1.9, 0.08]} />
                <meshStandardMaterial
                  color={isCurrent ? accent : frameColor}
                  metalness={0.4}
                  roughness={0.35}
                />
              </mesh>
              <mesh position={[0, 0, 0.05]}>
                <planeGeometry args={[1.3, 1.65]} />
                <meshStandardMaterial color={isCurrent ? '#FFF8EE' : '#EFE6D8'} />
              </mesh>
            </group>
          );
        })}

        {showDance && <DanceCouple dance={dance} accent={accent} frame={frameColor} />}
      </group>

      <OrbitControls enablePan={false} minDistance={3.2} maxDistance={7.5} maxPolarAngle={Math.PI / 2.1} />
    </>
  );
};

export const Museum3DExperience: React.FC<Props> = ({ data, mode, onShare }) => {
  const merged: Museum3DData = {
    ...MUSEUM3D_DEFAULT_DATA,
    ...data,
    floors:
      Array.isArray(data.floors) && data.floors.length > 0
        ? data.floors
        : MUSEUM3D_DEFAULT_DATA.floors,
  };

  const tokens = MUSEUM3D_THEME_TOKENS[merged.theme] ?? MUSEUM3D_THEME_TOKENS.ivory;
  const [entered, setEntered] = useState(false);
  const [floorIdx, setFloorIdx] = useState(0);
  const [showDance, setShowDance] = useState(false);
  const [dance, setDance] = useState<Museum3DDance>(merged.defaultDance || 'sway');
  const [showLetter, setShowLetter] = useState(false);
  const [muted, setMuted] = useState(merged.musicTrack === 'silent');

  useEffect(() => {
    sound.setMuted(muted);
    return () => sound.stopAmbient();
  }, [muted]);

  const currentFloor = merged.floors[floorIdx] ?? merged.floors[0];

  return (
    <div
      className="m3d-root"
      data-testid="museum3d-experience"
      style={{ background: tokens.bg, color: tokens.ink }}
    >
      <div className="m3d-hud">
        <span style={{ fontWeight: 800, fontSize: 13 }}>
          🏛️ The Museum of {merged.recipientName} {mode === 'preview' ? '· Preview' : ''}
        </span>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            className="m3d-btn"
            onClick={() => setMuted((m) => !m)}
          >
            {muted ? '🔇' : '🔊'} Music
          </button>
          {onShare && (
            <button type="button" className="m3d-btn" onClick={onShare}>
              Share
            </button>
          )}
        </div>
      </div>

      {!entered ? (
        <div className="m3d-gate">
          <div style={{ fontSize: 12, letterSpacing: '0.2em', textTransform: 'uppercase', color: tokens.accent, fontWeight: 700 }}>
            Private Exhibition · Curated by {merged.senderName}
          </div>
          <h1 style={{ fontSize: 30, margin: 0, lineHeight: 1.15 }}>
            The Museum of {merged.recipientName}
          </h1>
          <p style={{ maxWidth: 420, fontSize: 14, lineHeight: 1.6, opacity: 0.85, margin: 0 }}>
            {merged.welcomeLine}
          </p>
          <button
            type="button"
            className="m3d-btn m3d-btn-primary"
            style={{ background: tokens.accent, padding: '12px 24px', fontSize: 14 }}
            onClick={() => {
              setEntered(true);
              sound.playCelebration();
            }}
          >
            Open the gate →
          </button>
        </div>
      ) : (
        <>
          <div className="m3d-canvas-wrap">
            <Canvas camera={{ position: [0, 1.5, 5.2], fov: 46 }}>
              <GalleryScene
                floorColor={tokens.floor}
                wallColor={tokens.wall}
                frameColor={tokens.frame}
                accent={tokens.accent}
                activeFloorIdx={floorIdx}
                dance={dance}
                showDance={showDance}
              />
            </Canvas>
          </div>

          <div className="m3d-controls">
            {merged.floors.map((fl, idx) => (
              <button
                key={fl.id}
                type="button"
                className="m3d-btn"
                style={{
                  background: !showDance && floorIdx === idx ? tokens.accent : 'transparent',
                  color: !showDance && floorIdx === idx ? '#fff' : tokens.ink,
                  borderColor: tokens.frame,
                }}
                onClick={() => {
                  setShowDance(false);
                  setFloorIdx(idx);
                  sound.playTap();
                }}
              >
                {fl.label}
              </button>
            ))}
            <button
              type="button"
              className="m3d-btn"
              style={{
                background: showDance ? tokens.accent : 'transparent',
                color: showDance ? '#fff' : tokens.ink,
                borderColor: tokens.frame,
              }}
              onClick={() => {
                setShowDance((d) => !d);
                sound.playTap();
              }}
            >
              💃 Dance Hall
            </button>
            <button
              type="button"
              className="m3d-btn"
              style={{ borderColor: tokens.frame }}
              onClick={() => {
                setShowLetter((v) => !v);
                sound.playTap();
              }}
            >
              ✉️ Curator’s Letter
            </button>
          </div>

          {showDance && (
            <div className="m3d-controls" style={{ paddingTop: 0 }}>
              {(['sway', 'twirl', 'bhangra', 'heart'] as Museum3DDance[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  className="m3d-btn"
                  style={{
                    background: dance === d ? tokens.frame : 'transparent',
                    color: dance === d ? '#fff' : tokens.ink,
                  }}
                  onClick={() => setDance(d)}
                >
                  {d === 'sway' ? 'Slow sway' : d === 'twirl' ? 'Twirl' : d === 'bhangra' ? 'Bhangra' : 'Make a heart'}
                </button>
              ))}
            </div>
          )}

          <div className="m3d-plaque" style={{ background: tokens.wall }}>
            {showLetter ? (
              <>
                <div style={{ fontSize: 11, fontWeight: 700, color: tokens.accent, textTransform: 'uppercase' }}>
                  Curator’s Final Note · From {merged.senderName}
                </div>
                <p style={{ margin: '6px 0 0', fontSize: 14, lineHeight: 1.6 }}>
                  {merged.letterBody}
                </p>
              </>
            ) : (
              <>
                <div style={{ fontSize: 11, fontWeight: 700, color: tokens.accent, textTransform: 'uppercase' }}>
                  {currentFloor.label}
                </div>
                <p style={{ margin: '6px 0 0', fontSize: 14, lineHeight: 1.5 }}>
                  {currentFloor.caption}
                </p>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
};
