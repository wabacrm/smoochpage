import React, { Component, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type * as THREE from 'three';
import { Eye, Mail, RotateCcw, Share2, Volume2, VolumeX } from 'lucide-react';
import { triggerHaptic } from '../../creative/haptics';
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
  onReplay?: () => void;
}

function hasWebGL(): boolean {
  try {
    if (typeof document === 'undefined') return false;
    const c = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch {
    return false;
  }
}

class CanvasBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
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

// Condensation wipe overlay counting newly cleared CELLS (8x6 = 48 cells; >=55% clears the rest)
const CondensationWipeCanvas: React.FC<{ onCleared: () => void; cleared: boolean }> = ({
  onCleared,
  cleared,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const clearedCellsRef = useRef<Set<number>>(new Set());
  const COLS = 8;
  const ROWS = 6;
  const TOTAL = COLS * ROWS;

  useEffect(() => {
    const c = canvasRef.current;
    if (!c || cleared) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    clearedCellsRef.current.clear();
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = 'rgba(226, 232, 240, 0.92)';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = 'rgba(51, 65, 85, 0.85)';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Wipe condensation to view', c.width / 2, c.height / 2);
  }, [cleared]);

  const wipeAt = (clientX: number, clientY: number) => {
    const c = canvasRef.current;
    if (!c || cleared) return;
    const rect = c.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * c.width;
    const y = ((clientY - rect.top) / rect.height) * c.height;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.arc(x, y, 28, 0, Math.PI * 2);
      ctx.fill();
    }
    const cellX = Math.min(COLS - 1, Math.max(0, Math.floor(((clientX - rect.left) / rect.width) * COLS)));
    const cellY = Math.min(ROWS - 1, Math.max(0, Math.floor(((clientY - rect.top) / rect.height) * ROWS)));
    clearedCellsRef.current.add(cellY * COLS + cellX);
    if (clearedCellsRef.current.size / TOTAL >= 0.55) {
      onCleared();
    }
  };

  if (cleared) return null;

  return (
    <canvas
      ref={canvasRef}
      width={320}
      height={240}
      className="m3d-fog-canvas"
      data-testid="m3d-fog-canvas"
      onPointerDown={(e) => {
        drawingRef.current = true;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        wipeAt(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (!drawingRef.current) return;
        wipeAt(e.clientX, e.clientY);
      }}
      onPointerUp={() => { drawingRef.current = false; }}
      onPointerCancel={() => { drawingRef.current = false; }}
    />
  );
};

export const Museum3DExperience: React.FC<Props> = ({ data, mode, onShare, onReplay }) => {
  const isDemo = mode !== 'published';
  const recipient = (data.recipientName ?? (isDemo ? MUSEUM3D_DEFAULT_DATA.recipientName : '')).trim();
  const sender = (data.senderName ?? (isDemo ? MUSEUM3D_DEFAULT_DATA.senderName : '')).trim();
  const welcomeLine = (data.welcomeLine ?? (isDemo ? MUSEUM3D_DEFAULT_DATA.welcomeLine : '')).trim();
  const letterBody = (data.letterBody ?? (isDemo ? MUSEUM3D_DEFAULT_DATA.letterBody : '')).trim();
  const floors = useMemo(() => {
    if (Array.isArray(data.floors) && data.floors.length > 0) return data.floors;
    return isDemo ? MUSEUM3D_DEFAULT_DATA.floors : [];
  }, [data.floors, isDemo]);

  const tokens = MUSEUM3D_THEME_TOKENS[data.theme || 'ivory'] ?? MUSEUM3D_THEME_TOKENS.ivory;
  const webglAvailable = useMemo(() => hasWebGL(), []);

  const [entered, setEntered] = useState(false);
  const [floorIdx, setFloorIdx] = useState(0);
  const [openedFloors, setOpenedFloors] = useState<number[]>([]);
  const [showDance, setShowDance] = useState(false);
  const [dance, setDance] = useState<Museum3DDance>(data.defaultDance || 'sway');
  const [showLetter, setShowLetter] = useState(false);
  const [muted, setMuted] = useState(data.musicTrack === 'silent');
  const [announcement, setAnnouncement] = useState('');

  const knobRef = useRef<HTMLDivElement | null>(null);
  const tearRef = useRef<{ pointerId: number | null; startX: number; dx: number }>({
    pointerId: null,
    startX: 0,
    dx: 0,
  });

  useEffect(() => {
    sound.setMuted(muted);
    return () => sound.stopAmbient();
  }, [muted]);

  const markFloorOpened = useCallback((idx: number) => {
    setOpenedFloors((prev) => (prev.includes(idx) ? prev : [...prev, idx]));
    if (!muted) sound.playFlip();
    triggerHaptic('pop');
    setAnnouncement(`Exhibit ${idx + 1} stamped on ticket.`);
  }, [muted]);

  const enterGallery = () => {
    if (entered) return;
    setEntered(true);
    if (!muted) sound.playWaxBreak();
    triggerHaptic('celebrate');
    setAnnouncement('Admission ticket torn. Welcome to the gallery.');
  };

  const resetAll = () => {
    sound.stopAmbient();
    setEntered(false);
    setFloorIdx(0);
    setOpenedFloors([]);
    setShowDance(false);
    setShowLetter(false);
    if (knobRef.current) knobRef.current.style.transform = 'translateX(0px)';
    onReplay?.();
  };

  const currentFloor = floors[floorIdx];
  const isCurrentOpened = openedFloors.includes(floorIdx);

  const fallbackGallery = (
    <div
      className={`m3d-fallback-stage ${showDance ? 'is-dancing' : ''}`}
      style={{ background: tokens.wall }}
      data-testid="m3d-2d-fallback"
    >
      <div className="m3d-spot m3d-spot-a" aria-hidden="true" />
      <div className="m3d-spot m3d-spot-b" aria-hidden="true" />
      <div style={{ position: 'relative', zIndex: 2, textAlign: 'center', fontFamily: 'Cormorant Garamond, Georgia, serif', padding: '0 16px' }}>
        <div style={{ fontSize: 12, letterSpacing: '0.14em', textTransform: 'uppercase', opacity: 0.75 }}>
          {showDance ? `Dance Hall · ${dance}` : currentFloor?.label || 'Gallery Wing'}
        </div>
        <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>
          {recipient ? `The Museum of ${recipient}` : 'Private Gallery'}
        </div>
      </div>
    </div>
  );

  return (
    <div
      className="m3d-root"
      data-testid="museum3d-experience"
      style={{
        background: tokens.bg,
        color: tokens.ink,
        ['--m3d-accent' as string]: tokens.accent,
        ['--m3d-frame' as string]: tokens.frame,
      }}
    >
      <div className="m3d-sr-only" aria-live="polite">{announcement}</div>

      <div className="m3d-hud">
        <span style={{ fontWeight: 800, fontSize: 13 }}>
          {recipient ? `The Museum of ${recipient}` : 'Private Museum'}
        </span>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            className="m3d-btn"
            aria-label={muted ? 'Unmute music' : 'Mute music'}
            onClick={() => setMuted((m) => !m)}
          >
            {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>
          {onShare && (
            <button type="button" className="m3d-btn" onClick={onShare}>
              <Share2 size={14} /> Share
            </button>
          )}
        </div>
      </div>

      {!entered ? (
        <div className="m3d-gate" data-testid="m3d-gate">
          <div className="m3d-ticket-card" style={{ background: tokens.wall }}>
            <div className="m3d-ticket-top">
              <div style={{ fontSize: 11, letterSpacing: '0.18em', textTransform: 'uppercase', color: tokens.accent, fontWeight: 800 }}>
                Private Admission · {floors.length} {floors.length === 1 ? 'Floor' : 'Floors'}
              </div>
              <h1 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 30, margin: '8px 0 6px', lineHeight: 1.15 }}>
                {recipient ? `The Museum of ${recipient}` : 'Private Gallery'}
              </h1>
              {welcomeLine && (
                <p style={{ fontSize: 13.5, lineHeight: 1.55, opacity: 0.85, margin: 0, overflowWrap: 'anywhere' }}>
                  {welcomeLine}
                </p>
              )}
              {sender && (
                <div style={{ fontSize: 12, fontWeight: 700, color: tokens.accent, marginTop: 10 }}>
                  Curated by {sender}
                </div>
              )}
            </div>
            <div className="m3d-ticket-perf">
              <div className="m3d-tear-track">
                <div
                  ref={knobRef}
                  role="button"
                  tabIndex={0}
                  data-haptics="custom"
                  data-testid="m3d-tear-knob"
                  aria-label="Drag along perforation to tear admission ticket"
                  className="m3d-tear-knob"
                  onPointerDown={(e) => {
                    tearRef.current = { pointerId: e.pointerId, startX: e.clientX, dx: 0 };
                    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ }
                    e.currentTarget.classList.add('is-dragging');
                  }}
                  onPointerMove={(e) => {
                    if (tearRef.current.pointerId !== e.pointerId) return;
                    const dx = Math.max(0, Math.min(200, e.clientX - tearRef.current.startX));
                    tearRef.current.dx = dx;
                    if (knobRef.current) knobRef.current.style.transform = `translateX(${dx}px)`;
                  }}
                  onPointerUp={(e) => {
                    if (tearRef.current.pointerId !== e.pointerId) return;
                    const dx = tearRef.current.dx;
                    tearRef.current.pointerId = null;
                    knobRef.current?.classList.remove('is-dragging');
                    if (dx >= 120) enterGallery();
                    else if (knobRef.current) knobRef.current.style.transform = 'translateX(0px)';
                  }}
                  onPointerCancel={() => {
                    tearRef.current.pointerId = null;
                    knobRef.current?.classList.remove('is-dragging');
                    if (knobRef.current) knobRef.current.style.transform = 'translateX(0px)';
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      enterGallery();
                    }
                  }}
                >
                  ✂
                </div>
                <span className="m3d-tear-label">Tear ticket to enter</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            className="m3d-btn m3d-btn-primary"
            data-testid="m3d-enter-btn"
            style={{ background: tokens.accent }}
            onClick={enterGallery}
          >
            Tear ticket & enter →
          </button>
        </div>
      ) : (
        <>
          <div className="m3d-stub-bar" data-testid="m3d-ticket-stub">
            <span style={{ fontWeight: 700, opacity: 0.75 }}>Ticket Stamps:</span>
            {floors.map((fl, idx) => (
              <span
                key={fl.id || idx}
                className={`m3d-stamp-pill ${openedFloors.includes(idx) ? 'is-stamped' : ''}`}
              >
                L{idx + 1} {openedFloors.includes(idx) ? '✓' : '·'}
              </span>
            ))}
          </div>

          <div className="m3d-canvas-wrap">
            {webglAvailable ? (
              <CanvasBoundary fallback={fallbackGallery}>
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
              </CanvasBoundary>
            ) : (
              fallbackGallery
            )}
          </div>

          <div className="m3d-controls">
            {floors.map((fl, idx) => (
              <button
                key={fl.id || idx}
                type="button"
                className="m3d-btn"
                data-testid={`m3d-floor-${idx}`}
                style={{
                  background: !showDance && !showLetter && floorIdx === idx ? tokens.accent : 'transparent',
                  color: !showDance && !showLetter && floorIdx === idx ? '#fff' : tokens.ink,
                  borderColor: tokens.frame,
                }}
                onClick={() => {
                  setShowDance(false);
                  setShowLetter(false);
                  setFloorIdx(idx);
                  if (!muted) sound.playTap();
                }}
              >
                {fl.label}
              </button>
            ))}
            <button
              type="button"
              className="m3d-btn"
              data-testid="m3d-dance-btn"
              style={{
                background: showDance ? tokens.accent : 'transparent',
                color: showDance ? '#fff' : tokens.ink,
                borderColor: tokens.frame,
              }}
              onClick={() => {
                setShowLetter(false);
                setShowDance((d) => !d);
              }}
            >
              Dance Hall
            </button>
            <button
              type="button"
              className="m3d-btn"
              data-testid="m3d-letter-btn"
              style={{
                background: showLetter ? tokens.accent : 'transparent',
                color: showLetter ? '#fff' : tokens.ink,
                borderColor: tokens.frame,
              }}
              onClick={() => {
                setShowDance(false);
                setShowLetter(true);
              }}
            >
              <Mail size={14} /> Letter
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
                  {d === 'sway' ? 'Slow sway' : d === 'twirl' ? 'Twirl' : d === 'bhangra' ? 'Bhangra' : 'Heart'}
                </button>
              ))}
            </div>
          )}

          <div className="m3d-exhibit" style={{ background: tokens.wall }} data-testid="m3d-exhibit">
            {showLetter ? (
              <div data-testid="m3d-letter-view">
                <div style={{ fontSize: 11, fontWeight: 800, color: tokens.accent, textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                  Curator’s Letter {sender ? `· From ${sender}` : ''}
                </div>
                <div style={{ margin: '8px 0 12px', fontSize: 11.5, opacity: 0.78 }}>
                  Collected ticket stamps: {openedFloors.length}/{floors.length}
                </div>
                <p style={{ margin: 0, fontSize: 15, lineHeight: 1.7, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                  {letterBody || 'Thank you for visiting.'}
                </p>
                <div className="m3d-controls" style={{ paddingBottom: 0, marginTop: 12 }}>
                  <button type="button" className="m3d-btn" onClick={resetAll} data-testid="m3d-replay">
                    <RotateCcw size={14} /> Replay
                  </button>
                </div>
              </div>
            ) : currentFloor ? (
              <div>
                <div style={{ fontSize: 11, fontWeight: 800, color: tokens.accent, textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                  {currentFloor.label}
                </div>

                {/* Varied gesture per floor: Floor 1 = condensation wipe, Floor 2 = curtain, Floor 3+ = brass plaque */}
                {floorIdx === 0 && currentFloor.photoUrl ? (
                  <>
                    <div className="m3d-frame">
                      <img src={currentFloor.photoUrl} alt={currentFloor.label} />
                      <CondensationWipeCanvas
                        cleared={isCurrentOpened}
                        onCleared={() => markFloorOpened(floorIdx)}
                      />
                    </div>
                    {!isCurrentOpened && (
                      <div style={{ textAlign: 'center', marginBottom: 8 }}>
                        <button
                          type="button"
                          className="m3d-btn"
                          data-testid="m3d-reveal-floor"
                          onClick={() => markFloorOpened(floorIdx)}
                        >
                          <Eye size={14} /> Reveal
                        </button>
                      </div>
                    )}
                  </>
                ) : floorIdx === 1 && currentFloor.photoUrl ? (
                  <>
                    <div className="m3d-frame">
                      <img src={currentFloor.photoUrl} alt={currentFloor.label} />
                      <div className={`m3d-curtain left ${isCurrentOpened ? 'is-open' : ''}`} />
                      <div className={`m3d-curtain right ${isCurrentOpened ? 'is-open' : ''}`} />
                    </div>
                    {!isCurrentOpened && (
                      <div style={{ textAlign: 'center', marginBottom: 8 }}>
                        <button
                          type="button"
                          className="m3d-btn m3d-btn-primary"
                          style={{ background: tokens.accent }}
                          data-testid="m3d-reveal-floor"
                          onClick={() => markFloorOpened(floorIdx)}
                        >
                          Draw curtain
                        </button>
                      </div>
                    )}
                  </>
                ) : !isCurrentOpened ? (
                  <button
                    type="button"
                    className="m3d-plaque-flip"
                    data-testid="m3d-reveal-floor"
                    onClick={() => markFloorOpened(floorIdx)}
                  >
                    Tap brass plaque to uncover {currentFloor.label}
                  </button>
                ) : currentFloor.photoUrl ? (
                  <div className="m3d-frame">
                    <img src={currentFloor.photoUrl} alt={currentFloor.label} />
                  </div>
                ) : null}

                {isCurrentOpened && (
                  <p style={{ margin: '8px 0 0', fontSize: 14.5, lineHeight: 1.6, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                    {currentFloor.caption}
                  </p>
                )}
              </div>
            ) : (
              <p style={{ margin: 0, fontSize: 14 }}>No exhibits added yet. Open the Curator’s Letter to read your note.</p>
            )}
          </div>
        </>
      )}
    </div>
  );
};
