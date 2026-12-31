import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { sound } from '../../utils/sound';
import type { TemplateManifest } from '../types';
import {
  NEWYEAR3D_DEFAULT_DATA,
  NEWYEAR3D_THEME_TOKENS,
  type NewYear3DData,
  type NewYear3DTheme,
} from './manifest';
import './newyear3d.css';

interface Props {
  manifest: TemplateManifest;
  data: Partial<NewYear3DData>;
  mode: 'preview' | 'published';
  paused?: boolean;
  cardId?: string;
  onShare?: () => void;
}

type CamPreset = 'terrace' | 'marquee' | 'skyline' | 'cheers';

const CAM_PRESETS: Record<CamPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  terrace: { pos: [0, 4.2, 15.6], target: [0, 2.2, -2.0] },
  marquee: { pos: [0, 3.0, 8.8], target: [0, 2.8, -3.2] },
  skyline: { pos: [-8.5, 5.8, 11.8], target: [0, 2.2, -6] },
  cheers: { pos: [2.8, 2.1, 4.8], target: [0, 1.1, 1.2] },
};

/* ---------- Midnight Sky Dome ---------- */
const MidnightSky: React.FC<{ top: string; horizon: string; glow: string }> = ({
  top,
  horizon,
  glow,
}) => {
  const sky = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(() => ({
    uTop: { value: new THREE.Color(top) },
    uHorizon: { value: new THREE.Color(horizon) },
    uGlow: { value: new THREE.Color(glow) },
    uTime: { value: 0 },
  }), [top, horizon, glow]);

  useFrame(({ clock }) => {
    if (sky.current) sky.current.uniforms.uTime.value = clock.elapsedTime;
  });

  return (
    <mesh scale={[-1, 1, 1]}>
      <sphereGeometry args={[62, 32, 20]} />
      <shaderMaterial
        ref={sky}
        side={THREE.BackSide}
        depthWrite={false}
        uniforms={uniforms}
        vertexShader={`
          varying vec3 vPos;
          void main() {
            vPos = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `}
        fragmentShader={`
          uniform vec3 uTop;
          uniform vec3 uHorizon;
          uniform vec3 uGlow;
          uniform float uTime;
          varying vec3 vPos;
          void main() {
            vec3 d = normalize(vPos);
            float h = clamp(d.y * 1.1 + 0.14, 0.0, 1.0);
            vec3 col = mix(uHorizon, uTop, pow(h, 0.72));
            float shimmer = sin(d.x * 4.5 + uTime * 0.25) * cos(d.z * 3.8 - uTime * 0.18);
            float band = smoothstep(0.08, 0.35, d.y) * smoothstep(0.75, 0.28, d.y);
            col += uGlow * max(0.0, shimmer) * band * 0.22;
            gl_FragColor = vec4(col, 1.0);
          }
        `}
      />
    </mesh>
  );
};

// Deterministic scatter keeps the skyline stable when the preview remounts.
function scatter(index: number) {
  const n = Math.sin(index * 127.1 + 311.7) * 43758.5453;
  return n - Math.floor(n);
}

/* ---------- Twinkling Stars ---------- */
const StarDome: React.FC = () => {
  const geo = useMemo(() => {
    const n = 480;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const r = 38 + scatter(i * 3 + 0) * 18;
      const th = scatter(i * 3 + 1) * Math.PI * 2;
      const ph = Math.acos(0.12 + scatter(i * 3 + 2) * 0.88);
      pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      pos[i * 3 + 1] = r * Math.cos(ph);
      pos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);
  return (
    <points geometry={geo}>
      <pointsMaterial color="#fef9c3" size={0.3} transparent opacity={0.88} depthWrite={false} />
    </points>
  );
};

/* ---------- Instanced City Skyline ---------- */
const CitySkyline: React.FC<{ gold: string; glow: string }> = ({ gold, glow }) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  const winRef = useRef<THREE.InstancedMesh>(null);

  const buildings = useMemo(() => {
    const list: Array<{ x: number; z: number; w: number; h: number; d: number }> = [];
    for (let i = 0; i < 48; i++) {
      const angle = Math.PI * 0.1 + (i / 47) * Math.PI * 0.8;
      const dist = 16 + (i % 4) * 4.5;
      const x = Math.cos(angle) * dist * 1.45;
      const z = -Math.sin(angle) * dist - 4;
      const w = 1.4 + (i % 3) * 0.75;
      const d = 1.4 + ((i + 1) % 3) * 0.65;
      const h = 4.5 + ((i * 7) % 11) * 0.95;
      list.push({ x, z, w, h, d });
    }
    return list;
  }, []);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    buildings.forEach((b, i) => {
      dummy.position.set(b.x, b.h / 2 - 4, b.z);
      dummy.scale.set(b.w, b.h, b.d);
      dummy.updateMatrix();
      ref.current?.setMatrixAt(i, dummy.matrix);

      dummy.position.set(b.x, b.h - 3.9, b.z);
      dummy.scale.set(b.w * 0.7, 0.16, b.d * 0.7);
      dummy.updateMatrix();
      winRef.current?.setMatrixAt(i, dummy.matrix);
    });
    if (ref.current) ref.current.instanceMatrix.needsUpdate = true;
    if (winRef.current) winRef.current.instanceMatrix.needsUpdate = true;
  }, [buildings]);

  return (
    <group>
      <instancedMesh ref={ref} args={[undefined, undefined, buildings.length]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#0b1024" roughness={0.6} metalness={0.3} />
      </instancedMesh>
      <instancedMesh ref={winRef} args={[undefined, undefined, buildings.length]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color={gold} emissive={glow} emissiveIntensity={1.6} />
      </instancedMesh>
    </group>
  );
};

/* A line of glowing letters, drawn on a canvas. drei's <Text> needs a blob worker and a font from a CDN. The site's
   security policy blocks both, and the whole gift then waits behind its loading screen forever. */
const Sign: React.FC<{
  text: string; size: number; spacing: number; y: number; color: string; glow: string; strength: number;
}> = ({ text, size, spacing, y, color, glow, strength }) => {
  const { texture, width, height } = useMemo(() => {
    const em = 200;
    const canvas = document.createElement('canvas');
    const c = canvas.getContext('2d')!;
    const font = `600 ${em}px "DM Sans", system-ui, sans-serif`;
    c.font = font;
    const letters = [...text];
    const gap = spacing * em;
    const widths = letters.map((l) => c.measureText(l).width);
    const total = widths.reduce((sum, w) => sum + w, 0) + gap * Math.max(0, letters.length - 1);
    canvas.width = Math.ceil(total + em * 0.2);
    canvas.height = Math.ceil(em * 1.2);
    c.font = font;
    c.fillStyle = '#fff';
    c.textBaseline = 'middle';
    let x = em * 0.1;
    letters.forEach((l, i) => {
      c.fillText(l, x, canvas.height / 2);
      x += widths[i] + gap;
    });
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    return { texture: map, width: (canvas.width / em) * size, height: (canvas.height / em) * size };
  }, [text, size, spacing]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh position={[0, y, 0.02]}>
      <planeGeometry args={[width, height]} />
      <meshStandardMaterial
        map={texture}
        color={color}
        emissive={glow}
        emissiveMap={texture}
        emissiveIntensity={strength}
        transparent
        depthWrite={false}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
};

/* ---------- Giant Glowing 2027 Marquee ---------- */
const YearMarquee: React.FC<{ year: string; gold: string; accent: string }> = ({
  year,
  gold,
  accent,
}) => {
  const pulseRef = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (pulseRef.current) {
      pulseRef.current.position.y = 3.25 + Math.sin(clock.getElapsedTime() * 1.4) * 0.08;
    }
  });
  return (
    <group ref={pulseRef} position={[0, 3.25, -3.6]}>
      {/* Open sleek neon arch rails — lets skyline & fireworks shine right through! */}
      <mesh position={[0, 1.02, -0.08]}>
        <boxGeometry args={[5.4, 0.06, 0.06]} />
        <meshStandardMaterial color={gold} emissive={gold} emissiveIntensity={1.2} metalness={0.8} roughness={0.2} />
      </mesh>
      <mesh position={[0, -0.96, -0.08]}>
        <boxGeometry args={[5.4, 0.06, 0.06]} />
        <meshStandardMaterial color={gold} emissive={gold} emissiveIntensity={1.2} metalness={0.8} roughness={0.2} />
      </mesh>
      {/* Left/Right support poles down to terrace */}
      {[-2.65, 2.65].map((px, i) => (
        <mesh key={i} position={[px, -1.75, -0.08]}>
          <cylinderGeometry args={[0.045, 0.055, 5.6, 8]} />
          <meshStandardMaterial color={gold} metalness={0.85} roughness={0.22} />
        </mesh>
      ))}
      <Sign text={year} size={1.48} spacing={0.08} y={0.14} color="#fef9c3" glow={gold} strength={1.55} />
      <Sign text="HAPPY NEW YEAR" size={0.26} spacing={0.22} y={-0.68} color="#ffe4e6" glow={accent} strength={1.35} />
      <pointLight position={[0, 0.2, 2.4]} color={gold} intensity={2.4} distance={12} />
    </group>
  );
};

/* ---------- Champagne Coupe Tower + Rising Fizz ---------- */
const ChampagneTower: React.FC<{ gold: string; fizzBoost: number }> = ({ gold, fizzBoost }) => {
  const bubbleRef = useRef<THREE.Points>(null);
  const startFizz = useRef(-10);

  const geo = useMemo(() => {
    const n = 90;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (scatter(i * 3 + 3) - 0.5) * 0.9;
      pos[i * 3 + 1] = scatter(i * 3 + 4) * 1.6;
      pos[i * 3 + 2] = (scatter(i * 3 + 5) - 0.5) * 0.9;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);

  useEffect(() => {
    if (fizzBoost > 0) startFizz.current = -1;
  }, [fizzBoost]);

  useFrame(({ clock }, delta) => {
    if (!bubbleRef.current) return;
    if (startFizz.current === -1) startFizz.current = clock.getElapsedTime();
    const boost = clock.getElapsedTime() - startFizz.current < 2.2 ? 3.2 : 1;
    const attr = bubbleRef.current.geometry.attributes.position as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    for (let i = 0; i < 90; i++) {
      arr[i * 3 + 1] += (0.45 + (i % 5) * 0.15) * boost * Math.min(delta, 0.05);
      if (arr[i * 3 + 1] > 1.9 + boost * 0.35) arr[i * 3 + 1] = 0.2;
    }
    attr.needsUpdate = true;
  });

  const glassPositions: Array<[number, number, number]> = [
    [-0.36, 0.32, -0.32], [0.36, 0.32, -0.32], [-0.36, 0.32, 0.32], [0.36, 0.32, 0.32],
    [0, 0.72, -0.22], [0, 0.72, 0.22], [-0.22, 0.72, 0], [0.22, 0.72, 0],
    [0, 1.12, 0],
  ];

  return (
    <group position={[0, 0.1, 1.35]}>
      {/* Pedestal table */}
      <mesh position={[0, 0.1, 0]}>
        <cylinderGeometry args={[0.92, 0.92, 0.2, 24]} />
        <meshStandardMaterial color="#1f172a" metalness={0.55} roughness={0.3} />
      </mesh>
      {glassPositions.map((p, i) => (
        <group key={i} position={p}>
          <mesh>
            <cylinderGeometry args={[0.17, 0.05, 0.28, 12]} />
            <meshStandardMaterial
              color="#fff8d6"
              transparent
              opacity={0.42}
              metalness={0.35}
              roughness={0.08}
            />
          </mesh>
          <mesh position={[0, 0.04, 0]}>
            <cylinderGeometry args={[0.14, 0.05, 0.15, 12]} />
            <meshStandardMaterial color={gold} emissive={gold} emissiveIntensity={0.75} metalness={0.3} roughness={0.2} />
          </mesh>
        </group>
      ))}
      <points ref={bubbleRef} geometry={geo}>
        <pointsMaterial color="#fef08a" size={0.065} transparent opacity={0.9} depthWrite={false} />
      </points>
    </group>
  );
};

/* ---------- Floating Sky Lanterns ---------- */
const WishLanterns: React.FC<{ count: number; gold: string }> = ({ count, gold }) => {
  const ref = useRef<THREE.Group>(null);
  const seeds = useMemo(
    () =>
      Array.from({ length: Math.min(20, count + 6) }, (_, i) => ({
        x: Math.sin(i * 2.1) * 7.5,
        z: -4 - (i % 6) * 2.4,
        speed: 0.42 + (i % 4) * 0.14,
        phase: i * 1.9,
      })),
    [count]
  );

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    ref.current?.children.forEach((child, i) => {
      const s = seeds[i];
      if (!s) return;
      child.position.y = 0.8 + ((t * s.speed + s.phase) % 14);
      child.position.x = s.x + Math.sin(t * 0.5 + i) * 0.55;
    });
  });

  return (
    <group ref={ref}>
      {seeds.map((s, i) => (
        <mesh key={i} position={[s.x, 2, s.z]}>
          <cylinderGeometry args={[0.18, 0.13, 0.34, 8]} />
          <meshStandardMaterial
            color="#fff7ed"
            emissive={i % 2 === 0 ? gold : '#fb923c'}
            emissiveIntensity={1.65}
          />
        </mesh>
      ))}
    </group>
  );
};

/* Soft round spark, shared by every burst */
let spark: THREE.Texture | null = null;
function sparkTexture() {
  if (spark) return spark;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, '#fff');
  r.addColorStop(0.22, '#fff');
  r.addColorStop(0.45, 'rgba(255,255,255,0.35)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  spark = new THREE.CanvasTexture(c);
  return spark;
}

/* ---------- Multi-Color Fireworks Show ---------- */
const RooftopFireworks: React.FC<{ burstKey: number; gold: string; accent: string; glow: string }> = ({
  burstKey,
  gold,
  accent,
  glow,
}) => {
  const startTime = useRef(-10);
  const fireworks = useRef<THREE.Group>(null);
  const bursts = useMemo(
    () => [
      { origin: new THREE.Vector3(-5.2, 7.6, -7.8), color: gold, count: 56 },
      { origin: new THREE.Vector3(5.4, 8.2, -7.2), color: accent, count: 56 },
      { origin: new THREE.Vector3(0.0, 9.2, -9.2), color: glow, count: 64 },
      { origin: new THREE.Vector3(-2.4, 7.0, -6.2), color: '#fde047', count: 48 },
      { origin: new THREE.Vector3(2.8, 7.4, -6.8), color: '#f9a8d4', count: 48 },
    ],
    [gold, accent, glow]
  );

  const data = useMemo(
    () =>
      bursts.map((b) => {
        const dirs = Array.from({ length: b.count }, () => {
          const th = Math.random() * Math.PI * 2;
          const ph = Math.acos(2 * Math.random() - 1);
          const sp = 1.8 + Math.random() * 2.4;
          return new THREE.Vector3(
            Math.sin(ph) * Math.cos(th) * sp,
            Math.cos(ph) * sp,
            Math.sin(ph) * Math.sin(th) * sp
          );
        });
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b.count * 3), 3));
        return { geo, dirs, origin: b.origin, color: b.color };
      }),
    [bursts]
  );

  useEffect(() => {
    if (burstKey > 0) startTime.current = -1;
  }, [burstKey]);

  useFrame(({ clock }) => {
    if (burstKey === 0) return;
    if (startTime.current === -1) startTime.current = clock.getElapsedTime();
    const age = clock.getElapsedTime() - startTime.current;
    const group = fireworks.current;
    if (!group || (!group.visible && age > 4.5)) return;
    group.visible = age <= 4.5;
    group.children.forEach((child, bi) => {
      const local = age - bi * 0.22;
      child.visible = local > 0 && local <= 3.6;
      if (!child.visible) return;
      const b = data[bi];
      const attr = (child as THREE.Points).geometry.attributes.position as THREE.BufferAttribute;
      const drag = (1 - Math.exp(-local * 1.35)) * 1.85;
      const y = b.origin.y - 0.52 * local * local;
      for (let i = 0; i < b.dirs.length; i++) {
        const dir = b.dirs[i];
        attr.setXYZ(i, b.origin.x + dir.x * drag, y + dir.y * drag, b.origin.z + dir.z * drag);
      }
      attr.needsUpdate = true;
    });
  });

  if (burstKey === 0) return null;
  return (
    <group ref={fireworks}>
      {data.map((b, i) => (
        <points key={i} geometry={b.geo} frustumCulled={false}>
          <pointsMaterial
            color={b.color}
            map={sparkTexture()}
            size={0.62}
            transparent
            opacity={1}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            fog={false}
            toneMapped={false}
          />
        </points>
      ))}
    </group>
  );
};

/* ---------- Rooftop Terrace & String Lights ---------- */
const RooftopDeck: React.FC<{ gold: string; accent: string }> = ({ gold, accent }) => {
  const stringBulbs = useMemo(() => {
    const out: Array<[number, number, number]> = [];
    for (let i = 0; i < 16; i++) {
      const f = i / 15;
      const x = -5.4 + f * 10.8;
      const sag = Math.sin(f * Math.PI) * 0.65;
      out.push([x, 4.35 - sag, 3.2]);
    }
    return out;
  }, []);

  return (
    <group>
      {/* Deck floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <boxGeometry args={[12.5, 9.5, 0.2]} />
        <meshStandardMaterial color="#2a3052" roughness={0.55} metalness={0.25} />
      </mesh>
      {/* Gold trim border */}
      <mesh position={[0, 0.08, 4.72]}>
        <boxGeometry args={[12.6, 0.14, 0.14]} />
        <meshStandardMaterial color={gold} metalness={0.8} roughness={0.2} />
      </mesh>
      {/* Left/right string light poles */}
      {[-5.5, 5.5].map((px, i) => (
        <mesh key={i} position={[px, 2.2, 3.2]}>
          <cylinderGeometry args={[0.06, 0.08, 4.4, 8]} />
          <meshStandardMaterial color="#334155" metalness={0.6} />
        </mesh>
      ))}
      {stringBulbs.map((p, i) => (
        <mesh key={i} position={p}>
          <sphereGeometry args={[0.08, 8, 8]} />
          <meshStandardMaterial color="#fef9c3" emissive={gold} emissiveIntensity={1.9} />
        </mesh>
      ))}
      {/* Festive balloon clusters */}
      {[[-4.2, 0, -0.8], [4.2, 0, -0.8]].map((bp, bi) => (
        <group key={bi} position={bp as [number, number, number]}>
          <mesh position={[0, 1.5, 0]}>
            <sphereGeometry args={[0.38, 14, 14]} />
            <meshStandardMaterial color={bi === 0 ? gold : accent} metalness={0.65} roughness={0.2} />
          </mesh>
          <mesh position={[0.42, 1.9, 0.15]}>
            <sphereGeometry args={[0.32, 14, 14]} />
            <meshStandardMaterial color={bi === 0 ? accent : gold} metalness={0.65} roughness={0.2} />
          </mesh>
          <mesh position={[-0.36, 1.85, -0.1]}>
            <sphereGeometry args={[0.28, 14, 14]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.75} roughness={0.18} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

/* ---------- Camera Rig ---------- */
const CameraRig: React.FC<{
  preset: CamPreset;
  zoomOffset: number;
  snapRef: React.MutableRefObject<(() => string) | null>;
}> = ({ preset, zoomOffset, snapRef }) => {
  const { camera, gl, scene } = useThree();
  const controlsRef = useRef<any>(null);
  const desired = useRef(new THREE.Vector3(...CAM_PRESETS.terrace.pos));
  const target = useRef(new THREE.Vector3(...CAM_PRESETS.terrace.target));
  const active = useRef(true);

  useEffect(() => {
    const p = CAM_PRESETS[preset];
    const v = new THREE.Vector3(...p.pos);
    const t = new THREE.Vector3(...p.target);
    const dir = v.clone().sub(t).normalize();
    desired.current.copy(v).addScaledVector(dir, zoomOffset);
    target.current.copy(t);
    active.current = true;
  }, [preset, zoomOffset]);

  useEffect(() => {
    snapRef.current = () => {
      gl.render(scene, camera);
      return gl.domElement.toDataURL('image/png');
    };
  }, [gl, scene, camera, snapRef]);

  useFrame(() => {
    if (!active.current) return;
    camera.position.lerp(desired.current, 0.065);
    if (controlsRef.current) {
      controlsRef.current.target.lerp(target.current, 0.075);
      controlsRef.current.update();
    }
    if (camera.position.distanceTo(desired.current) < 0.08) active.current = false;
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enablePan={false}
      minDistance={3}
      maxDistance={18}
      maxPolarAngle={Math.PI / 2.04}
      onStart={() => {
        active.current = false;
      }}
    />
  );
};

function getCountdown(targetYear: number) {
  const target = new Date(`${targetYear}-01-01T00:00:00`).getTime();
  const diff = Math.max(0, target - Date.now());
  return {
    days: Math.floor(diff / 86400000),
    hours: Math.floor((diff / 3600000) % 24),
    mins: Math.floor((diff / 60000) % 60),
    secs: Math.floor((diff / 1000) % 60),
    arrived: diff === 0,
  };
}

const THEME_ORDER: NewYear3DTheme[] = ['midnight', 'champagne', 'aurora'];

export const NewYear3DExperience: React.FC<Props> = ({ data, mode, onShare, paused = false }) => {
  const merged: NewYear3DData = {
    ...NEWYEAR3D_DEFAULT_DATA,
    ...data,
    memories:
      Array.isArray(data.memories) && data.memories.length > 0
        ? data.memories
        : NEWYEAR3D_DEFAULT_DATA.memories,
  };

  const [themeChoice, setThemeChoice] = useState<{base: NewYear3DTheme; choice: NewYear3DTheme} | null>(null);
  const base = NEWYEAR3D_THEME_TOKENS[merged.theme] ? merged.theme : 'midnight';
  const themeKey = themeChoice?.base === base ? themeChoice.choice : base;
  const tokens = NEWYEAR3D_THEME_TOKENS[themeKey];
  const [opened, setOpened] = useState(false);
  const [preset, setPreset] = useState<CamPreset>('terrace');
  const [zoomOffset, setZoomOffset] = useState(0);
  const [burstKey, setBurstKey] = useState(0);
  const [fizzBoost, setFizzBoost] = useState(0);
  const [lanternCount, setLanternCount] = useState(4);
  const [wishText, setWishText] = useState(merged.wishPrompt);
  const [modal, setModal] = useState<null | 'strip' | 'wish' | 'letter'>(null);
  const [cheersCount, setCheersCount] = useState(0);
  const [muted, setMuted] = useState(merged.musicTrack === 'silent');
  const [snapshotUrl, setSnapshotUrl] = useState<string | null>(null);
  const [cd, setCd] = useState(() => getCountdown(Number(merged.year) || 2027));
  const snapRef = useRef<(() => string) | null>(null);

  useEffect(() => {
    const id = setInterval(() => setCd(getCountdown(Number(merged.year) || 2027)), 1000);
    return () => clearInterval(id);
  }, [merged.year]);

  useEffect(() => {
    sound.setMuted(muted);
    return () => sound.stopAmbient();
  }, [muted]);

  const launchFireworks = () => {
    setBurstKey((k) => k + 1);
    sound.playCelebration();
  };

  const takeSnapshot = () => {
    sound.playTap();
    try {
      const url = snapRef.current?.();
      if (url) setSnapshotUrl(url);
    } catch {
      /* ignore */
    }
  };

  return (
    <div
      className="ny3d-root"
      data-testid="newyear3d-experience"
      style={{ background: tokens.bg, color: tokens.ink }}
    >
      <div className="ny3d-stage">
        <Canvas
          frameloop={paused ? 'never' : 'always'}
          dpr={[1, mode === 'preview' ? 1.15 : 1.5]}
          gl={{ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' }}
          camera={{ position: CAM_PRESETS.terrace.pos, fov: 46, near: 0.1, far: 140 }}
        >
          <fog attach="fog" args={[tokens.fog, 16, 56]} />
          <hemisphereLight args={['#dbeafe', '#1e293b', 0.95]} />
          <directionalLight position={[6, 12, 8]} intensity={1.35} color="#fef3c7" />
          <pointLight position={[0, 3.2, 2.8]} color={tokens.gold} intensity={2.2} distance={14} />

          <MidnightSky top={tokens.skyTop} horizon={tokens.skyHorizon} glow={tokens.glow} />
          <StarDome />
          <CitySkyline gold={tokens.gold} glow={tokens.glow} />
          <YearMarquee year={merged.year} gold={tokens.gold} accent={tokens.accent} />
          <RooftopDeck gold={tokens.gold} accent={tokens.accent} />
          <ChampagneTower gold={tokens.gold} fizzBoost={fizzBoost} />
          <WishLanterns count={lanternCount} gold={tokens.gold} />
          <RooftopFireworks
            burstKey={burstKey}
            gold={tokens.gold}
            accent={tokens.accent}
            glow={tokens.glow}
          />
          <CameraRig preset={preset} zoomOffset={zoomOffset} snapRef={snapRef} />
        </Canvas>

        {/* Top HUD */}
        <div className="ny3d-hud-top">
          <span className="ny3d-badge">
            🎆 {merged.year} Party · {merged.recipientName}
            {mode === 'preview' ? ' · Preview' : ''}
          </span>
          <div className="ny3d-actions">
            <button
              type="button"
              className="ny3d-icon-btn"
              onClick={() => {
                setThemeChoice({ base, choice: THEME_ORDER[(THEME_ORDER.indexOf(themeKey) + 1) % THEME_ORDER.length] });
                sound.playTap();
              }}
              title="Switch theme"
            >
              🎨
            </button>
            <button
              type="button"
              className="ny3d-icon-btn"
              onClick={() => setMuted((m) => !m)}
              title="Toggle sound"
            >
              {muted ? '🔇' : '🔊'}
            </button>
            {onShare && (
              <button type="button" className="ny3d-icon-btn" onClick={onShare}>
                Share
              </button>
            )}
          </div>
        </div>

        {/* Countdown Intro Gate */}
        {!opened && (
          <div className="ny3d-intro">
            <span className="ny3d-pill">✨ Private 3D Rooftop Party</span>
            <h1 className="ny3d-title">
              Happy New Year <em>{merged.year}</em>
            </h1>
            <p className="ny3d-sub">{merged.introLine}</p>
            {!cd.arrived && (
              <div className="ny3d-countdown">
                {[
                  [cd.days, 'Days'],
                  [cd.hours, 'Hrs'],
                  [cd.mins, 'Min'],
                  [cd.secs, 'Sec'],
                ].map(([val, lbl]) => (
                  <div key={String(lbl)} className="ny3d-cd-box">
                    <div className="ny3d-cd-num">{String(val).padStart(2, '0')}</div>
                    <div className="ny3d-cd-lbl">{lbl}</div>
                  </div>
                ))}
              </div>
            )}
            <button
              type="button"
              className="ny3d-cta"
              onClick={() => {
                setOpened(true);
                launchFireworks();
              }}
            >
              Enter the Rooftop →
            </button>
          </div>
        )}

        {/* Right Controls */}
        {opened && (
          <div className="ny3d-side-controls">
            <button
              type="button"
              className="ny3d-icon-btn"
              onClick={() => setZoomOffset((z) => Math.max(-2.4, z - 1))}
            >
              +
            </button>
            <button
              type="button"
              className="ny3d-icon-btn"
              onClick={() => setZoomOffset((z) => Math.min(4.2, z + 1))}
            >
              −
            </button>
            <button type="button" className="ny3d-icon-btn" onClick={takeSnapshot} title="Snapshot">
              📸
            </button>
          </div>
        )}

        {/* Bottom Dock */}
        {opened && (
          <div className="ny3d-hud-bottom">
            <div className="ny3d-caption">
              Tap Fireworks or release a glowing lantern for {merged.year} ✨
            </div>
            <div className="ny3d-dock">
              {(['terrace', 'marquee', 'skyline', 'cheers'] as CamPreset[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  className={`ny3d-btn ${preset === p ? 'is-active' : ''}`}
                  onClick={() => {
                    setPreset(p);
                    if (p === 'cheers') setFizzBoost((f) => f + 1);
                    sound.playTap();
                  }}
                >
                  {p === 'terrace'
                    ? '🌃 Rooftop'
                    : p === 'marquee'
                      ? `✨ ${merged.year}`
                      : p === 'skyline'
                        ? '🏙 Skyline'
                        : '🥂 Toast'}
                </button>
              ))}
              <button type="button" className="ny3d-btn" onClick={launchFireworks}>
                🎆 Fireworks
              </button>
              <button type="button" className="ny3d-btn" onClick={() => setModal('wish')}>
                🏮 Wish
              </button>
              <button type="button" className="ny3d-btn" onClick={() => setModal('strip')}>
                🎞 Strip
              </button>
              <button type="button" className="ny3d-btn" onClick={() => setModal('letter')}>
                ✉️ Letter
              </button>
            </div>
          </div>
        )}

        {/* Memory Strip Modal */}
        {modal === 'strip' && (
          <div className="ny3d-modal-backdrop" onClick={() => setModal(null)}>
            <div className="ny3d-card" onClick={(e) => e.stopPropagation()}>
              <button type="button" className="ny3d-close" onClick={() => setModal(null)}>
                ×
              </button>
              <div style={{ fontSize: 11, fontWeight: 800, color: '#fde047', letterSpacing: '0.08em' }}>
                PHOTO BOOTH · {merged.year}
              </div>
              <h2 style={{ margin: '4px 0 6px', fontFamily: 'Playfair Display, serif' }}>
                Our Year Together
              </h2>
              <div className="ny3d-strip">
                {merged.memories.slice(0, 3).map((m, i) => (
                  <div key={i} className="ny3d-strip-frame">
                    <div style={{ fontSize: 10, opacity: 0.75, marginBottom: 4 }}>FRAME 0{i + 1}</div>
                    {m}
                  </div>
                ))}
                <div style={{ textAlign: 'center', fontSize: 11, fontWeight: 700, color: '#475569' }}>
                  {merged.senderName} & {merged.recipientName} · {merged.year}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Wish Lantern Modal */}
        {modal === 'wish' && (
          <div className="ny3d-modal-backdrop" onClick={() => setModal(null)}>
            <div className="ny3d-card" onClick={(e) => e.stopPropagation()}>
              <button type="button" className="ny3d-close" onClick={() => setModal(null)}>
                ×
              </button>
              <div style={{ fontSize: 11, fontWeight: 800, color: '#fde047', letterSpacing: '0.08em' }}>
                SKY LANTERN · {merged.year}
              </div>
              <h2 style={{ margin: '4px 0 6px', fontFamily: 'Playfair Display, serif' }}>
                Make a New Year Wish
              </h2>
              <input
                type="text"
                className="ny3d-wish-input"
                value={wishText}
                onChange={(e) => setWishText(e.target.value)}
                placeholder="Write your wish for 2027..."
              />
              <button
                type="button"
                className="ny3d-cta"
                style={{ width: '100%', justifyContent: 'center' }}
                onClick={() => {
                  setLanternCount((c) => c + 3);
                  launchFireworks();
                  setModal(null);
                }}
              >
                🏮 Release Lantern into the Sky
              </button>
            </div>
          </div>
        )}

        {/* Letter Modal */}
        {modal === 'letter' && (
          <div className="ny3d-modal-backdrop" onClick={() => setModal(null)}>
            <div className="ny3d-card" onClick={(e) => e.stopPropagation()}>
              <button type="button" className="ny3d-close" onClick={() => setModal(null)}>
                ×
              </button>
              <div style={{ fontSize: 11, fontWeight: 800, color: '#fde047', letterSpacing: '0.08em' }}>
                NEW YEAR LETTER · {merged.year}
              </div>
              <h2 style={{ margin: '4px 0 10px', fontFamily: 'Playfair Display, serif' }}>
                Cheers, {merged.recipientName}
              </h2>
              <p style={{ margin: '0 0 14px', fontSize: 14, lineHeight: 1.65, opacity: 0.92 }}>
                {merged.letterBody}
              </p>
              <div style={{ fontStyle: 'italic', color: '#fde68a', marginBottom: 14 }}>
                — With love, {merged.senderName}
              </div>
              <button
                type="button"
                className="ny3d-cta"
                style={{ width: '100%', justifyContent: 'center' }}
                onClick={() => {
                  setCheersCount((c) => c + 1);
                  setFizzBoost((f) => f + 1);
                  launchFireworks();
                }}
              >
                {cheersCount > 0 ? `🥂 Cheers Sent! (${cheersCount})` : '🥂 Send a Cheers Back'}
              </button>
            </div>
          </div>
        )}

        {/* Snapshot Polaroid */}
        {snapshotUrl && (
          <div className="ny3d-modal-backdrop" onClick={() => setSnapshotUrl(null)}>
            <div className="ny3d-polaroid" onClick={(e) => e.stopPropagation()}>
              <img src={snapshotUrl} alt="New Year rooftop snapshot" />
              <div style={{ fontFamily: 'Caveat, cursive', fontSize: 20, fontWeight: 700, marginBottom: 8 }}>
                Happy {merged.year}, {merged.recipientName} 🥂
              </div>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
                <a
                  href={snapshotUrl}
                  download={`new-year-${merged.year}-${merged.recipientName.toLowerCase()}.png`}
                  className="ny3d-btn"
                  style={{ background: '#0b0e1f', color: '#fff', textDecoration: 'none' }}
                >
                  Save Photo
                </a>
                <button
                  type="button"
                  className="ny3d-btn"
                  style={{ background: '#e2e8f0', color: '#0b0e1f' }}
                  onClick={() => setSnapshotUrl(null)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
