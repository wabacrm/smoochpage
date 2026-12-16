import React, { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type * as THREE from 'three';
import { sound } from '../../utils/sound';
import type { TemplateManifest } from '../types';
import {
  ALBUM3D_DEFAULT_DATA,
  ALBUM3D_THEME_TOKENS,
  type Album3DData,
} from './manifest';
import './album3d.css';

interface Props {
  manifest: TemplateManifest;
  data: Partial<Album3DData>;
  mode: 'preview' | 'published';
  cardId?: string;
  onShare?: () => void;
}

const AlbumBook3D: React.FC<{
  coverColor: string;
  pageColor: string;
  accentColor: string;
  pageIndex: number;
}> = ({ coverColor, pageColor, accentColor, pageIndex }) => {
  const leafRef = useRef<THREE.Mesh>(null);
  const targetAngle = (pageIndex % 2 === 0 ? -0.35 : 0.35);

  useFrame((_, delta) => {
    if (leafRef.current) {
      leafRef.current.rotation.y += (targetAngle - leafRef.current.rotation.y) * Math.min(1, delta * 5);
    }
  });

  return (
    <>
      <ambientLight intensity={0.9} />
      <directionalLight position={[3, 5, 4]} intensity={1.1} />
      <group rotation={[0.35, 0, 0]} position={[0, -0.1, 0]}>
        <mesh position={[-0.9, 0, 0]} rotation={[0, 0.14, 0]}>
          <boxGeometry args={[1.7, 2.2, 0.1]} />
          <meshStandardMaterial color={coverColor} roughness={0.6} />
        </mesh>
        <mesh position={[0.9, 0, 0]} rotation={[0, -0.14, 0]}>
          <boxGeometry args={[1.7, 2.2, 0.1]} />
          <meshStandardMaterial color={coverColor} roughness={0.6} />
        </mesh>
        <mesh position={[-0.86, 0.06, 0.06]} rotation={[0, 0.14, 0]}>
          <boxGeometry args={[1.55, 2.04, 0.04]} />
          <meshStandardMaterial color={pageColor} />
        </mesh>
        <mesh position={[0.86, 0.06, 0.06]} rotation={[0, -0.14, 0]}>
          <boxGeometry args={[1.55, 2.04, 0.04]} />
          <meshStandardMaterial color={pageColor} />
        </mesh>
        <mesh ref={leafRef} position={[0, 0.12, 0.15]}>
          <boxGeometry args={[1.45, 1.95, 0.025]} />
          <meshStandardMaterial color={accentColor} roughness={0.45} />
        </mesh>
      </group>
      <OrbitControls enablePan={false} enableZoom={false} />
    </>
  );
};

export const Album3DExperience: React.FC<Props> = ({ data, mode, onShare }) => {
  const merged: Album3DData = {
    ...ALBUM3D_DEFAULT_DATA,
    ...data,
    chapters:
      Array.isArray(data.chapters) && data.chapters.length > 0
        ? data.chapters
        : ALBUM3D_DEFAULT_DATA.chapters,
  };

  const tokens = ALBUM3D_THEME_TOKENS[merged.theme] ?? ALBUM3D_THEME_TOKENS.linen;
  const [opened, setOpened] = useState(false);
  const [pageIdx, setPageIdx] = useState(0); // 0..chapters.length-1, chapters.length = final letter
  const [muted, setMuted] = useState(merged.musicTrack === 'silent');

  useEffect(() => {
    sound.setMuted(muted);
    return () => sound.stopAmbient();
  }, [muted]);

  const totalPages = merged.chapters.length + 1;
  const isLetterPage = pageIdx === merged.chapters.length;
  const currentChapter = merged.chapters[pageIdx];

  return (
    <div
      className="a3d-root"
      data-testid="album3d-experience"
      style={{ background: tokens.bg, color: tokens.ink }}
    >
      <div className="a3d-hud">
        <span style={{ fontWeight: 800, fontSize: 13 }}>
          📖 {merged.albumTitle} {mode === 'preview' ? '· Preview' : ''}
        </span>
        <div style={{ display: 'flex', gap: 6 }}>
          <button type="button" className="a3d-btn" onClick={() => setMuted((m) => !m)}>
            {muted ? '🔇' : '🔊'}
          </button>
          {onShare && (
            <button type="button" className="a3d-btn" onClick={onShare}>
              Share
            </button>
          )}
        </div>
      </div>

      {!opened ? (
        <div
          style={{
            minHeight: 420,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            padding: '28px 18px',
            gap: 12,
          }}
        >
          <div style={{ fontSize: 11, letterSpacing: '0.18em', textTransform: 'uppercase', color: tokens.accent, fontWeight: 700 }}>
            A 3D Keepsake Album for {merged.recipientName}
          </div>
          <h1 style={{ fontSize: 28, margin: 0 }}>{merged.albumTitle}</h1>
          <div style={{ fontSize: 13, opacity: 0.78 }}>Curated by {merged.senderName}</div>
          <button
            type="button"
            className="a3d-btn"
            style={{ background: tokens.accent, color: '#fff', border: 'none', padding: '12px 24px', marginTop: 6 }}
            onClick={() => {
              setOpened(true);
              sound.playCelebration();
            }}
          >
            Open the album →
          </button>
        </div>
      ) : (
        <>
          <div className="a3d-canvas-wrap">
            <Canvas camera={{ position: [0, 0.2, 4.4], fov: 45 }}>
              <AlbumBook3D
                coverColor={tokens.cover}
                pageColor={tokens.page}
                accentColor={tokens.accent}
                pageIndex={pageIdx}
              />
            </Canvas>
          </div>

          <div className="a3d-controls">
            <button
              type="button"
              className="a3d-btn"
              disabled={pageIdx === 0}
              onClick={() => {
                setPageIdx((p) => Math.max(0, p - 1));
                sound.playTap();
              }}
            >
              ‹ Prev Page
            </button>
            <span style={{ fontSize: 12, fontWeight: 700, alignSelf: 'center' }}>
              Page {pageIdx + 1} / {totalPages}
            </span>
            <button
              type="button"
              className="a3d-btn"
              disabled={pageIdx === totalPages - 1}
              onClick={() => {
                setPageIdx((p) => Math.min(totalPages - 1, p + 1));
                sound.playTap();
              }}
            >
              Next Page ›
            </button>
          </div>

          <div className="a3d-spread" style={{ background: tokens.page }}>
            {isLetterPage ? (
              <>
                <div style={{ fontSize: 11, fontWeight: 700, color: tokens.accent, textTransform: 'uppercase' }}>
                  The Closing Letter · From {merged.senderName}
                </div>
                <p style={{ margin: '8px 0 0', fontSize: 14, lineHeight: 1.65 }}>
                  {merged.letterBody}
                </p>
              </>
            ) : (
              <>
                <div style={{ fontSize: 11, fontWeight: 700, color: tokens.accent, textTransform: 'uppercase' }}>
                  {currentChapter.dateLabel}
                </div>
                <h3 style={{ margin: '4px 0 6px', fontSize: 18 }}>{currentChapter.title}</h3>
                <p style={{ margin: 0, fontSize: 14, lineHeight: 1.55 }}>{currentChapter.note}</p>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
};
