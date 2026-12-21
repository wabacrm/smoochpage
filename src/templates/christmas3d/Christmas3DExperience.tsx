import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { sound } from '../../utils/sound';
import type { TemplateManifest } from '../types';
import {
  CHRISTMAS3D_DEFAULT_DATA,
  CHRISTMAS3D_THEME_TOKENS,
  type Christmas3DData,
  type Christmas3DTheme,
} from './manifest';
import './christmas3d.css';

interface Props {
  manifest: TemplateManifest;
  data: Partial<Christmas3DData>;
  mode: 'preview' | 'published';
  cardId?: string;
  onShare?: () => void;
}

type CameraMode = 'town' | 'tree' | 'train' | 'sleigh' | 'gallery';

const CAMERA_PRESETS: Record<CameraMode, { pos: [number, number, number]; target: [number, number, number] }> = {
  town: { pos: [0, 4.8, 16.4], target: [0, 2.2, -0.5] },
  tree: { pos: [3.6, 2.8, 8.2], target: [0, 2.4, 0] },
  train: { pos: [6.2, 2.5, 7.6], target: [0, 0.8, 0] },
  sleigh: { pos: [-7.5, 6.8, 13.5], target: [0, 4.2, -1.5] },
  gallery: { pos: [-5.2, 2.0, 4.2], target: [-6.8, 1.6, -2.5] },
};

/* ---------- GLSL Aurora Sky Dome ---------- */
const AuroraSky: React.FC<{
  top: string;
  horizon: string;
  auroraA: string;
  auroraB: string;
}> = ({ top, horizon, auroraA, auroraB }) => {
  const matRef = useRef<THREE.ShaderMaterial>(null);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uTop: { value: new THREE.Color(top) },
      uHorizon: { value: new THREE.Color(horizon) },
      uAuroraA: { value: new THREE.Color(auroraA) },
      uAuroraB: { value: new THREE.Color(auroraB) },
    }),
    []
  );

  useEffect(() => {
    uniforms.uTop.value.set(top);
    uniforms.uHorizon.value.set(horizon);
    uniforms.uAuroraA.value.set(auroraA);
    uniforms.uAuroraB.value.set(auroraB);
  }, [top, horizon, auroraA, auroraB, uniforms]);

  useFrame(({ clock }) => {
    if (matRef.current) matRef.current.uniforms.uTime.value = clock.getElapsedTime();
  });

  return (
    <mesh scale={[-1, 1, 1]}>
      <sphereGeometry args={[52, 32, 20]} />
      <shaderMaterial
        ref={matRef}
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
          uniform float uTime;
          uniform vec3 uTop;
          uniform vec3 uHorizon;
          uniform vec3 uAuroraA;
          uniform vec3 uAuroraB;
          varying vec3 vPos;
          void main() {
            vec3 dir = normalize(vPos);
            float h = clamp(dir.y * 1.15 + 0.12, 0.0, 1.0);
            vec3 col = mix(uHorizon, uTop, pow(h, 0.72));
            float wave1 = sin(dir.x * 5.0 + uTime * 0.25 + sin(dir.z * 3.5) * 1.2);
            float wave2 = cos(dir.z * 4.2 - uTime * 0.18 + dir.x * 2.0);
            float band = smoothstep(0.14, 0.42, dir.y) * smoothstep(0.88, 0.36, dir.y);
            float curtain = pow(max(0.0, wave1 * 0.55 + wave2 * 0.45), 2.4) * band;
            vec3 aCol = mix(uAuroraA, uAuroraB, clamp(dir.x * 0.5 + 0.5, 0.0, 1.0));
            col += aCol * curtain * 0.52;
            gl_FragColor = vec4(col, 1.0);
          }
        `}
      />
    </mesh>
  );
};

/* ---------- Twinkling Stars ---------- */
const Starfield: React.FC = () => {
  const ref = useRef<THREE.Points>(null);
  const geo = useMemo(() => {
    const count = 420;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 32 + Math.random() * 14;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.18 + Math.random() * 0.8);
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.cos(phi);
      pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);

  useFrame(({ clock }) => {
    if (ref.current) {
      const m = ref.current.material as THREE.PointsMaterial;
      m.opacity = 0.72 + Math.sin(clock.getElapsedTime() * 2.1) * 0.2;
    }
  });

  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial color="#fff8d6" size={0.28} transparent opacity={0.85} sizeAttenuation depthWrite={false} />
    </points>
  );
};

/* ---------- Falling Snowflakes ---------- */
const Snowfall: React.FC = () => {
  const ref = useRef<THREE.Points>(null);
  const { geo, speeds } = useMemo(() => {
    const count = 520;
    const pos = new Float32Array(count * 3);
    const spd = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 34;
      pos[i * 3 + 1] = Math.random() * 16;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 34;
      spd[i] = 0.65 + Math.random() * 1.15;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return { geo: g, speeds: spd };
  }, []);

  useFrame(({ clock }, delta) => {
    if (!ref.current) return;
    const attr = ref.current.geometry.attributes.position as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    const t = clock.getElapsedTime();
    for (let i = 0; i < speeds.length; i++) {
      arr[i * 3 + 1] -= speeds[i] * Math.min(delta, 0.05);
      arr[i * 3] += Math.sin(t * 0.6 + i) * 0.006;
      if (arr[i * 3 + 1] < -0.2) arr[i * 3 + 1] = 15 + Math.random() * 2;
    }
    attr.needsUpdate = true;
  });

  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial color="#ffffff" size={0.14} transparent opacity={0.85} depthWrite={false} />
    </points>
  );
};

/* ---------- Fireworks / Sky Crackers ---------- */
const SkyFireworks: React.FC<{ burstKey: number; accent: string; gold: string }> = ({
  burstKey,
  accent,
  gold,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const startTime = useRef(-10);

  const bursts = useMemo(
    () => [
      { origin: new THREE.Vector3(-4.5, 7.6, -6.5), color: gold, count: 48 },
      { origin: new THREE.Vector3(4.8, 8.2, -5.8), color: '#fb7185', count: 48 },
      { origin: new THREE.Vector3(0.2, 9.2, -7.8), color: '#67e8f9', count: 52 },
      { origin: new THREE.Vector3(-1.8, 7.0, -4.5), color: accent, count: 42 },
    ],
    [gold, accent]
  );

  const particleData = useMemo(() => {
    return bursts.map((b) => {
      const dirs: THREE.Vector3[] = [];
      for (let i = 0; i < b.count; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const speed = 1.6 + Math.random() * 2.1;
        dirs.push(
          new THREE.Vector3(
            Math.sin(phi) * Math.cos(theta) * speed,
            Math.cos(phi) * speed,
            Math.sin(phi) * Math.sin(theta) * speed
          )
        );
      }
      const pos = new Float32Array(b.count * 3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      return { geo, dirs, origin: b.origin, color: b.color };
    });
  }, [bursts]);

  useEffect(() => {
    if (burstKey > 0) startTime.current = -1;
  }, [burstKey]);

  useFrame(({ clock }) => {
    if (burstKey === 0) return;
    if (startTime.current === -1) startTime.current = clock.getElapsedTime();
    const age = clock.getElapsedTime() - startTime.current;
    particleData.forEach((b, bi) => {
      const localAge = age - bi * 0.24;
      const attr = b.geo.attributes.position as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < b.dirs.length; i++) {
        if (localAge <= 0 || localAge > 3.2) {
          arr[i * 3] = 0;
          arr[i * 3 + 1] = -99;
          arr[i * 3 + 2] = 0;
        } else {
          const d = b.dirs[i];
          const drag = 1 - Math.exp(-localAge * 1.4);
          arr[i * 3] = b.origin.x + d.x * drag * 1.65;
          arr[i * 3 + 1] = b.origin.y + d.y * drag * 1.65 - 0.52 * localAge * localAge;
          arr[i * 3 + 2] = b.origin.z + d.z * drag * 1.65;
        }
      }
      attr.needsUpdate = true;
    });
  });

  if (burstKey === 0) return null;
  return (
    <group ref={groupRef}>
      {particleData.map((b, i) => (
        <points key={i} geometry={b.geo}>
          <pointsMaterial color={b.color} size={0.28} transparent opacity={0.95} depthWrite={false} />
        </points>
      ))}
    </group>
  );
};

/* ---------- Hero Multi-Tier Christmas Tree ---------- */
const GrandTree: React.FC<{ treeColor: string; accent: string; gold: string }> = ({
  treeColor,
  accent,
  gold,
}) => {
  const starRef = useRef<THREE.Mesh>(null);
  const bulbsRef = useRef<THREE.Group>(null);

  const starGeo = useMemo(() => {
    const shape = new THREE.Shape();
    const outer = 0.42;
    const inner = 0.18;
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03 });
    g.center();
    return g;
  }, []);

  const ornaments = useMemo(() => {
    const colors = [accent, gold, '#e2e8f0', '#38bdf8', '#fb7185'];
    const items: Array<{ pos: [number, number, number]; color: string; r: number }> = [];
    const tiers = [
      { y: 1.05, rad: 1.78, count: 14 },
      { y: 1.95, rad: 1.42, count: 12 },
      { y: 2.8, rad: 1.06, count: 10 },
      { y: 3.55, rad: 0.72, count: 8 },
      { y: 4.18, rad: 0.4, count: 6 },
    ];
    tiers.forEach((t, ti) => {
      for (let i = 0; i < t.count; i++) {
        const a = (i / t.count) * Math.PI * 2 + ti * 0.42;
        items.push({
          pos: [Math.cos(a) * t.rad, t.y + Math.sin(i * 1.7) * 0.12, Math.sin(a) * t.rad],
          color: colors[(i + ti) % colors.length],
          r: 0.09 + (i % 3) * 0.015,
        });
      }
    });
    return items;
  }, [accent, gold]);

  const fairyLights = useMemo(() => {
    const pts: Array<[number, number, number]> = [];
    for (let i = 0; i < 64; i++) {
      const f = i / 63;
      const angle = f * Math.PI * 10;
      const y = 0.85 + f * 3.7;
      const rad = (1 - f * 0.82) * 1.92;
      pts.push([Math.cos(angle) * rad, y, Math.sin(angle) * rad]);
    }
    return pts;
  }, []);

  const gifts = useMemo(
    () => [
      { pos: [1.05, 0.28, 0.95] as [number, number, number], s: [0.56, 0.56, 0.56] as [number, number, number], c: accent, r: 0.3 },
      { pos: [-1.15, 0.24, 0.78] as [number, number, number], s: [0.64, 0.48, 0.5] as [number, number, number], c: '#2563eb', r: -0.4 },
      { pos: [0.25, 0.22, 1.38] as [number, number, number], s: [0.46, 0.44, 0.46] as [number, number, number], c: gold, r: 0.6 },
      { pos: [-0.6, 0.34, -1.1] as [number, number, number], s: [0.68, 0.68, 0.56] as [number, number, number], c: '#db2777', r: 0.2 },
      { pos: [1.22, 0.2, -0.7] as [number, number, number], s: [0.48, 0.4, 0.48] as [number, number, number], c: '#10b981', r: -0.2 },
    ],
    [accent, gold]
  );

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (starRef.current) {
      starRef.current.rotation.y = t * 1.1;
      const s = 1 + Math.sin(t * 3.5) * 0.08;
      starRef.current.scale.setScalar(s);
    }
    if (bulbsRef.current) {
      bulbsRef.current.children.forEach((child, idx) => {
        const mesh = child as THREE.Mesh;
        const mat = mesh.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = 1.1 + Math.sin(t * 4.2 + idx * 0.55) * 0.75;
      });
    }
  });

  return (
    <group position={[0, 0, 0]}>
      {/* Snow mound pedestal */}
      <mesh position={[0, 0.08, 0]} receiveShadow>
        <cylinderGeometry args={[2.35, 2.75, 0.16, 32]} />
        <meshStandardMaterial color="#e8f1fb" roughness={0.88} />
      </mesh>
      {/* Trunk */}
      <mesh position={[0, 0.55, 0]} castShadow>
        <cylinderGeometry args={[0.26, 0.34, 1.1, 14]} />
        <meshStandardMaterial color="#5c3317" roughness={0.9} />
      </mesh>
      {/* Layered boughs + frosted tips */}
      {[
        { y: 1.38, r: 1.95, h: 1.45 },
        { y: 2.25, r: 1.56, h: 1.32 },
        { y: 3.05, r: 1.18, h: 1.18 },
        { y: 3.78, r: 0.82, h: 1.02 },
        { y: 4.38, r: 0.48, h: 0.82 },
      ].map((t, i) => (
        <group key={i} position={[0, t.y, 0]}>
          <mesh castShadow receiveShadow>
            <coneGeometry args={[t.r, t.h, 18]} />
            <meshStandardMaterial color={treeColor} roughness={0.72} />
          </mesh>
          <mesh position={[0, t.h * 0.16, 0]}>
            <coneGeometry args={[t.r * 0.72, t.h * 0.62, 18]} />
            <meshStandardMaterial color="#eaf4ff" roughness={0.95} transparent opacity={0.34} />
          </mesh>
        </group>
      ))}
      {/* Star topper */}
      <mesh ref={starRef} geometry={starGeo} position={[0, 4.95, 0]}>
        <meshStandardMaterial color={gold} emissive={gold} emissiveIntensity={1.6} metalness={0.6} roughness={0.2} />
      </mesh>
      <pointLight position={[0, 4.95, 0]} color={gold} intensity={2.4} distance={10} />
      <pointLight position={[0, 2.2, 1.6]} color="#ffe5b4" intensity={1.8} distance={8} />
      {/* Ornaments */}
      {ornaments.map((o, i) => (
        <mesh key={i} position={o.pos}>
          <sphereGeometry args={[o.r, 12, 12]} />
          <meshStandardMaterial color={o.color} metalness={0.75} roughness={0.18} />
        </mesh>
      ))}
      {/* Fairy lights spiral */}
      <group ref={bulbsRef}>
        {fairyLights.map((p, i) => (
          <mesh key={i} position={p}>
            <sphereGeometry args={[0.048, 8, 8]} />
            <meshStandardMaterial
              color={i % 2 === 0 ? '#fef08a' : '#fecaca'}
              emissive={i % 2 === 0 ? '#facc15' : '#fb7185'}
              emissiveIntensity={1.4}
            />
          </mesh>
        ))}
      </group>
      {/* Gifts */}
      {gifts.map((g, i) => (
        <group key={i} position={g.pos} rotation={[0, g.r, 0]}>
          <mesh castShadow>
            <boxGeometry args={g.s} />
            <meshStandardMaterial color={g.c} roughness={0.45} />
          </mesh>
          <mesh position={[0, 0, 0]}>
            <boxGeometry args={[g.s[0] + 0.03, g.s[1] + 0.03, 0.08]} />
            <meshStandardMaterial color={gold} metalness={0.5} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0, 0]}>
            <boxGeometry args={[0.08, g.s[1] + 0.03, g.s[2] + 0.03]} />
            <meshStandardMaterial color={gold} metalness={0.5} roughness={0.25} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

/* ---------- Express Train + Dual Rails + Sleepers ---------- */
const WonderlandTrain: React.FC<{ accent: string; gold: string; speedMult: number }> = ({
  accent,
  gold,
  speedMult,
}) => {
  const trainGroup = useRef<THREE.Group>(null);
  const smokeRef = useRef<THREE.Group>(null);
  const R = 3.55;

  const sleepers = useMemo(() => {
    const out: Array<{ pos: [number, number, number]; rot: number }> = [];
    const n = 48;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      out.push({ pos: [Math.cos(a) * R, 0.03, Math.sin(a) * R], rot: -a });
    }
    return out;
  }, []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime() * speedMult;
    if (trainGroup.current) {
      trainGroup.current.rotation.y = -t * 0.42;
    }
    if (smokeRef.current) {
      smokeRef.current.children.forEach((child, i) => {
        const p = (t * 1.4 + i * 0.35) % 1.4;
        child.position.y = 1.0 + p * 0.85;
        child.position.z = -p * 0.45;
        const s = 0.09 + p * 0.14;
        child.scale.setScalar(s);
      });
    }
  });

  const renderCar = (angleOffset: number, isEngine: boolean, color: string) => {
    const x = Math.cos(angleOffset) * R;
    const z = Math.sin(angleOffset) * R;
    const rotY = -angleOffset + Math.PI / 2;
    return (
      <group key={angleOffset} position={[x, 0.14, z]} rotation={[0, rotY, 0]}>
        {isEngine ? (
          <>
            {/* Chassis */}
            <mesh position={[0, 0.14, 0]} castShadow>
              <boxGeometry args={[0.56, 0.18, 1.05]} />
              <meshStandardMaterial color="#1f2937" roughness={0.6} />
            </mesh>
            {/* Boiler */}
            <mesh position={[0, 0.42, 0.16]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.24, 0.24, 0.72, 16]} />
              <meshStandardMaterial color={color} metalness={0.35} roughness={0.35} />
            </mesh>
            {/* Brass ring */}
            <mesh position={[0, 0.42, 0.5]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.255, 0.255, 0.06, 16]} />
              <meshStandardMaterial color={gold} metalness={0.8} roughness={0.2} />
            </mesh>
            {/* Cab */}
            <mesh position={[0, 0.54, -0.28]} castShadow>
              <boxGeometry args={[0.56, 0.62, 0.44]} />
              <meshStandardMaterial color={color} roughness={0.4} />
            </mesh>
            <mesh position={[0, 0.88, -0.28]}>
              <boxGeometry args={[0.64, 0.06, 0.54]} />
              <meshStandardMaterial color={gold} metalness={0.6} roughness={0.3} />
            </mesh>
            {/* Lit headlamp */}
            <mesh position={[0, 0.44, 0.55]}>
              <sphereGeometry args={[0.09, 10, 10]} />
              <meshStandardMaterial color="#fff7cc" emissive="#fde047" emissiveIntensity={2.2} />
            </mesh>
            {/* Smokestack */}
            <mesh position={[0, 0.78, 0.32]}>
              <cylinderGeometry args={[0.1, 0.07, 0.36, 12]} />
              <meshStandardMaterial color="#111827" roughness={0.5} />
            </mesh>
            {/* Steam puffs */}
            <group ref={smokeRef} position={[0, 0, 0.32]}>
              {[0, 1, 2, 3].map((s) => (
                <mesh key={s}>
                  <sphereGeometry args={[1, 8, 8]} />
                  <meshStandardMaterial color="#f1f5f9" transparent opacity={0.55} depthWrite={false} />
                </mesh>
              ))}
            </group>
          </>
        ) : (
          <>
            <mesh position={[0, 0.12, 0]} castShadow>
              <boxGeometry args={[0.54, 0.14, 0.92]} />
              <meshStandardMaterial color="#1f2937" />
            </mesh>
            <mesh position={[0, 0.45, 0]} castShadow>
              <boxGeometry args={[0.52, 0.52, 0.88]} />
              <meshStandardMaterial color={color} roughness={0.45} />
            </mesh>
            <mesh position={[0, 0.74, 0]}>
              <boxGeometry args={[0.58, 0.07, 0.94]} />
              <meshStandardMaterial color="#eef4fb" roughness={0.9} />
            </mesh>
            {/* Glowing passenger windows */}
            {[-0.24, 0.24].map((wz, wi) => (
              <mesh key={wi} position={[0.27, 0.48, wz]}>
                <boxGeometry args={[0.02, 0.22, 0.24]} />
                <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.6} />
              </mesh>
            ))}
            {[-0.24, 0.24].map((wz, wi) => (
              <mesh key={`l${wi}`} position={[-0.27, 0.48, wz]}>
                <boxGeometry args={[0.02, 0.22, 0.24]} />
                <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.6} />
              </mesh>
            ))}
          </>
        )}
      </group>
    );
  };

  return (
    <group>
      {/* Steel rails */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.055, 0]}>
        <torusGeometry args={[R - 0.18, 0.025, 8, 96]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.25} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.055, 0]}>
        <torusGeometry args={[R + 0.18, 0.025, 8, 96]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.25} />
      </mesh>
      {/* Wooden sleepers */}
      {sleepers.map((s, i) => (
        <mesh key={i} position={s.pos} rotation={[0, s.rot, 0]}>
          <boxGeometry args={[0.52, 0.04, 0.11]} />
          <meshStandardMaterial color="#5c3a21" roughness={0.95} />
        </mesh>
      ))}
      <group ref={trainGroup}>
        {renderCar(0, true, accent)}
        {renderCar(-0.34, false, '#0f766e')}
        {renderCar(-0.66, false, gold)}
      </group>
    </group>
  );
};

/* ---------- Cozy Alpine Village Cabins & Lamps ---------- */
const AlpineCabin: React.FC<{
  position: [number, number, number];
  rotationY: number;
  wall?: string;
  roof?: string;
}> = ({ position, rotationY, wall = '#7c4a2d', roof = '#4c1d24' }) => (
  <group position={position} rotation={[0, rotationY, 0]}>
    <mesh position={[0, 0.8, 0]} castShadow receiveShadow>
      <boxGeometry args={[2.1, 1.6, 1.75]} />
      <meshStandardMaterial color={wall} roughness={0.85} />
    </mesh>
    {/* Roof */}
    <mesh position={[0, 2.02, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
      <coneGeometry args={[1.9, 1.15, 4]} />
      <meshStandardMaterial color={roof} roughness={0.75} />
    </mesh>
    {/* Snow blanket on roof */}
    <mesh position={[0, 2.15, 0]} rotation={[0, Math.PI / 4, 0]}>
      <coneGeometry args={[1.62, 0.96, 4]} />
      <meshStandardMaterial color="#f1f5f9" roughness={0.92} />
    </mesh>
    {/* Chimney */}
    <mesh position={[0.55, 2.35, -0.3]}>
      <boxGeometry args={[0.32, 0.72, 0.32]} />
      <meshStandardMaterial color="#64748b" roughness={0.9} />
    </mesh>
    {/* Warm glowing windows */}
    {[-0.55, 0.55].map((wx, i) => (
      <mesh key={i} position={[wx, 0.92, 0.885]}>
        <boxGeometry args={[0.42, 0.44, 0.04]} />
        <meshStandardMaterial color="#fde68a" emissive="#f59e0b" emissiveIntensity={1.65} />
      </mesh>
    ))}
    {/* Door */}
    <mesh position={[0, 0.48, 0.885]}>
      <boxGeometry args={[0.44, 0.92, 0.05]} />
      <meshStandardMaterial color="#451a03" roughness={0.85} />
    </mesh>
  </group>
);

const StreetLamp: React.FC<{ position: [number, number, number] }> = ({ position }) => (
  <group position={position}>
    <mesh position={[0, 1.05, 0]} castShadow>
      <cylinderGeometry args={[0.045, 0.075, 2.1, 8]} />
      <meshStandardMaterial color="#1f2937" metalness={0.6} roughness={0.4} />
    </mesh>
    <mesh position={[0, 2.15, 0]}>
      <sphereGeometry args={[0.16, 12, 12]} />
      <meshStandardMaterial color="#fef9c3" emissive="#fbbf24" emissiveIntensity={2.0} />
    </mesh>
    <pointLight position={[0, 2.15, 0]} color="#fde68a" intensity={1.1} distance={6} />
  </group>
);

const Snowman: React.FC<{ position: [number, number, number]; rotY?: number }> = ({
  position,
  rotY = 0,
}) => (
  <group position={position} rotation={[0, rotY, 0]}>
    <mesh position={[0, 0.36, 0]} castShadow>
      <sphereGeometry args={[0.38, 14, 14]} />
      <meshStandardMaterial color="#f8fafc" roughness={0.9} />
    </mesh>
    <mesh position={[0, 0.88, 0]} castShadow>
      <sphereGeometry args={[0.27, 14, 14]} />
      <meshStandardMaterial color="#f8fafc" roughness={0.9} />
    </mesh>
    <mesh position={[0, 1.28, 0]} castShadow>
      <sphereGeometry args={[0.2, 14, 14]} />
      <meshStandardMaterial color="#f8fafc" roughness={0.9} />
    </mesh>
    {/* Scarf */}
    <mesh position={[0, 1.08, 0]} rotation={[Math.PI / 2, 0, 0]}>
      <torusGeometry args={[0.19, 0.045, 8, 16]} />
      <meshStandardMaterial color="#dc2626" roughness={0.8} />
    </mesh>
    {/* Carrot nose */}
    <mesh position={[0, 1.28, 0.24]} rotation={[Math.PI / 2, 0, 0]}>
      <coneGeometry args={[0.04, 0.22, 8]} />
      <meshStandardMaterial color="#f97316" />
    </mesh>
    {/* Hat */}
    <mesh position={[0, 1.46, 0]}>
      <cylinderGeometry args={[0.24, 0.24, 0.04, 14]} />
      <meshStandardMaterial color="#1e293b" />
    </mesh>
    <mesh position={[0, 1.62, 0]}>
      <cylinderGeometry args={[0.15, 0.16, 0.28, 14]} />
      <meshStandardMaterial color="#1e293b" />
    </mesh>
  </group>
);

/* ---------- Flying Santa Sleigh + Reindeer ---------- */
const SantaSleigh: React.FC<{ accent: string; gold: string; speedMult: number }> = ({
  accent,
  gold,
  speedMult,
}) => {
  const ref = useRef<THREE.Group>(null);
  const curve = useMemo(
    () =>
      new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3(-9, 5.2, -5.5),
          new THREE.Vector3(-3, 6.2, -8.5),
          new THREE.Vector3(6, 5.6, -6.2),
          new THREE.Vector3(9.5, 4.9, 1.5),
          new THREE.Vector3(4.5, 5.8, 7.5),
          new THREE.Vector3(-5.5, 6.1, 6.2),
        ],
        true
      ),
    []
  );

  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = (clock.getElapsedTime() * 0.048 * speedMult) % 1;
    const p = curve.getPointAt(t);
    const next = curve.getPointAt((t + 0.02) % 1);
    ref.current.position.copy(p);
    ref.current.lookAt(next);
  });

  return (
    <group ref={ref}>
      {/* Sleigh */}
      <mesh position={[0, 0.15, -0.5]}>
        <boxGeometry args={[0.92, 0.42, 1.35]} />
        <meshStandardMaterial color={accent} metalness={0.3} roughness={0.35} />
      </mesh>
      <mesh position={[0.42, -0.1, -0.5]}>
        <boxGeometry args={[0.06, 0.08, 1.7]} />
        <meshStandardMaterial color={gold} metalness={0.8} roughness={0.2} />
      </mesh>
      <mesh position={[-0.42, -0.1, -0.5]}>
        <boxGeometry args={[0.06, 0.08, 1.7]} />
        <meshStandardMaterial color={gold} metalness={0.8} roughness={0.2} />
      </mesh>
      {/* Santa silhouette */}
      <mesh position={[0, 0.56, -0.45]}>
        <capsuleGeometry args={[0.22, 0.24, 6, 12]} />
        <meshStandardMaterial color="#b91c1c" />
      </mesh>
      <mesh position={[0, 0.9, -0.45]}>
        <sphereGeometry args={[0.17, 10, 10]} />
        <meshStandardMaterial color="#fde68a" />
      </mesh>
      {/* Lead Reindeer */}
      {[1.15, 2.2].map((dz, i) => (
        <group key={i} position={[0, 0.1 + Math.sin(i) * 0.08, dz]}>
          <mesh>
            <capsuleGeometry args={[0.16, 0.36, 5, 10]} />
            <meshStandardMaterial color="#92400e" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.26, 0.24]}>
            <sphereGeometry args={[0.12, 8, 8]} />
            <meshStandardMaterial color="#78350f" />
          </mesh>
          {i === 1 && (
            <mesh position={[0, 0.26, 0.37]}>
              <sphereGeometry args={[0.05, 8, 8]} />
              <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={2.5} />
            </mesh>
          )}
        </group>
      ))}
    </group>
  );
};

/* ---------- Instanced Pine Forest ---------- */
const PineForest: React.FC<{ treeColor: string }> = ({ treeColor }) => {
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const coneRef = useRef<THREE.InstancedMesh>(null);

  const trees = useMemo(() => {
    const out: Array<{ x: number; z: number; s: number; r: number }> = [];
    for (let i = 0; i < 42; i++) {
      const a = (i / 42) * Math.PI * 2 + (i % 3) * 0.09;
      const dist = 9.5 + (i % 4) * 2.2;
      out.push({ x: Math.cos(a) * dist, z: Math.sin(a) * dist, s: 0.72 + (i % 5) * 0.18, r: i });
    }
    return out;
  }, []);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    trees.forEach((t, i) => {
      dummy.position.set(t.x, 0.35 * t.s, t.z);
      dummy.scale.set(t.s, t.s, t.s);
      dummy.rotation.set(0, t.r, 0);
      dummy.updateMatrix();
      trunkRef.current?.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x, 1.45 * t.s, t.z);
      dummy.scale.set(t.s, t.s, t.s);
      dummy.updateMatrix();
      coneRef.current?.setMatrixAt(i, dummy.matrix);
    });
    if (trunkRef.current) trunkRef.current.instanceMatrix.needsUpdate = true;
    if (coneRef.current) coneRef.current.instanceMatrix.needsUpdate = true;
  }, [trees]);

  return (
    <>
      <instancedMesh ref={trunkRef} args={[undefined, undefined, trees.length]}>
        <cylinderGeometry args={[0.14, 0.2, 0.7, 7]} />
        <meshStandardMaterial color="#4a2c17" roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={coneRef} args={[undefined, undefined, trees.length]}>
        <coneGeometry args={[0.85, 2.2, 8]} />
        <meshStandardMaterial color={treeColor} roughness={0.78} />
      </instancedMesh>
    </>
  );
};

/* ---------- Memory Pavilion (Golden Framed Winter Cards) ---------- */
const MemoryPavilion: React.FC<{ stops: string[]; gold: string }> = ({ stops, gold }) => {
  const frameTex = useMemo(() => {
    return stops.slice(0, 3).map((label, i) => {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 192;
      const ctx = c.getContext('2d');
      if (ctx) {
        const g = ctx.createLinearGradient(0, 0, 256, 192);
        const palettes = [
          ['#3b0f26', '#881337'],
          ['#0f2d3f', '#1d4ed8'],
          ['#1a3b2c', '#047857'],
        ];
        g.addColorStop(0, palettes[i % 3][0]);
        g.addColorStop(1, palettes[i % 3][1]);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 256, 192);
        ctx.fillStyle = '#fde68a';
        ctx.font = 'bold 20px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText(`Stop ${i + 1}`, 128, 66);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 16px sans-serif';
        const parts = label.split('·');
        ctx.fillText((parts[0] || label).trim().slice(0, 22), 128, 108);
        if (parts[1]) {
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.font = '14px sans-serif';
          ctx.fillText(parts[1].trim().slice(0, 24), 128, 136);
        }
      }
      return new THREE.CanvasTexture(c);
    });
  }, [stops]);

  return (
    <group position={[-6.8, 0, -2.5]} rotation={[0, 0.72, 0]}>
      <mesh position={[0, 0.08, 0]} receiveShadow>
        <boxGeometry args={[4.4, 0.16, 2.8]} />
        <meshStandardMaterial color="#7f1d1d" roughness={0.8} />
      </mesh>
      {/* Back wall */}
      <mesh position={[0, 1.65, -1.25]}>
        <boxGeometry args={[4.2, 3.0, 0.18]} />
        <meshStandardMaterial color="#3b1d14" roughness={0.8} />
      </mesh>
      {/* Roof */}
      <mesh position={[0, 3.25, -0.1]}>
        <boxGeometry args={[4.6, 0.2, 3.0]} />
        <meshStandardMaterial color="#f1f5f9" roughness={0.9} />
      </mesh>
      {/* 3 Framed Stop Posters */}
      {frameTex.map((tex, i) => (
        <group key={i} position={[(i - 1) * 1.28, 1.72, -1.12]}>
          <mesh>
            <boxGeometry args={[1.08, 0.84, 0.06]} />
            <meshStandardMaterial color={gold} metalness={0.75} roughness={0.22} />
          </mesh>
          <mesh position={[0, 0, 0.04]}>
            <planeGeometry args={[0.96, 0.72]} />
            <meshBasicMaterial map={tex} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

/* ---------- Walkable Stylized Couple Figures ---------- */
const WalkableCouple: React.FC<{
  joyRef: React.MutableRefObject<{ x: number; y: number }>;
  accent: string;
  speedMult: number;
  dancing: boolean;
}> = ({ joyRef, accent, speedMult, dancing }) => {
  const ref = useRef<THREE.Group>(null);
  const pos = useRef(new THREE.Vector3(0, 0, 5.2));

  useFrame(({ clock }, delta) => {
    if (!ref.current) return;
    const t = clock.getElapsedTime();
    const jx = joyRef.current.x;
    const jy = joyRef.current.y;
    const mag = Math.hypot(jx, jy);
    if (mag > 0.08) {
      const spd = 2.6 * speedMult * Math.min(delta, 0.05);
      pos.current.x = THREE.MathUtils.clamp(pos.current.x + jx * spd, -7.2, 7.2);
      pos.current.z = THREE.MathUtils.clamp(pos.current.z + jy * spd, -7.2, 7.2);
      ref.current.rotation.y = Math.atan2(jx, jy);
    } else if (dancing) {
      ref.current.rotation.y = t * 2.1;
    }
    ref.current.position.x = pos.current.x;
    ref.current.position.z = pos.current.z;
    ref.current.position.y =
      mag > 0.08
        ? Math.abs(Math.sin(t * 10)) * 0.09
        : dancing
          ? Math.abs(Math.sin(t * 6.5)) * 0.16
          : 0;
  });

  const renderPerson = (dx: number, coat: string, beanie: string) => (
    <group position={[dx, 0, 0]}>
      <mesh position={[0, 0.42, 0]} castShadow>
        <capsuleGeometry args={[0.17, 0.36, 6, 12]} />
        <meshStandardMaterial color={coat} roughness={0.65} />
      </mesh>
      <mesh position={[0, 0.88, 0]} castShadow>
        <sphereGeometry args={[0.16, 12, 12]} />
        <meshStandardMaterial color="#fde6d2" roughness={0.7} />
      </mesh>
      <mesh position={[0, 1.0, 0]}>
        <sphereGeometry args={[0.165, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
        <meshStandardMaterial color={beanie} roughness={0.8} />
      </mesh>
      <mesh position={[0, 1.15, 0]}>
        <sphereGeometry args={[0.05, 8, 8]} />
        <meshStandardMaterial color="#f8fafc" />
      </mesh>
    </group>
  );

  return (
    <group ref={ref} position={[0, 0, 5.2]}>
      {renderPerson(-0.22, accent, '#fef08a')}
      {renderPerson(0.22, '#1d4ed8', '#fb7185')}
    </group>
  );
};

/* ---------- Smooth Camera Rig + Snapshot Hook ---------- */
const CameraRig: React.FC<{
  mode: CameraMode;
  zoomOffset: number;
  controlsRef: React.RefObject<any>;
  glReadyRef: React.MutableRefObject<(() => string) | null>;
}> = ({ mode, zoomOffset, controlsRef, glReadyRef }) => {
  const { camera, gl, scene } = useThree();
  const desiredPos = useRef(new THREE.Vector3(...CAMERA_PRESETS.town.pos));
  const desiredTarget = useRef(new THREE.Vector3(...CAMERA_PRESETS.town.target));
  const transitioning = useRef(true);

  useEffect(() => {
    const p = CAMERA_PRESETS[mode];
    const v = new THREE.Vector3(...p.pos);
    const t = new THREE.Vector3(...p.target);
    const dir = v.clone().sub(t).normalize();
    desiredPos.current.copy(v).addScaledVector(dir, zoomOffset);
    desiredTarget.current.copy(t);
    transitioning.current = true;
  }, [mode, zoomOffset]);

  useEffect(() => {
    glReadyRef.current = () => {
      gl.render(scene, camera);
      return gl.domElement.toDataURL('image/png');
    };
  }, [gl, scene, camera, glReadyRef]);

  useFrame(() => {
    if (!transitioning.current) return;
    camera.position.lerp(desiredPos.current, 0.065);
    if (controlsRef.current) {
      controlsRef.current.target.lerp(desiredTarget.current, 0.075);
      controlsRef.current.update();
    }
    if (camera.position.distanceTo(desiredPos.current) < 0.08) {
      transitioning.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enablePan={false}
      minDistance={3.2}
      maxDistance={18.5}
      maxPolarAngle={Math.PI / 2.04}
      onStart={() => {
        transitioning.current = false;
      }}
    />
  );
};

/* ---------- Virtual Joystick Control ---------- */
const WalkJoystick: React.FC<{ joyRef: React.MutableRefObject<{ x: number; y: number }> }> = ({
  joyRef,
}) => {
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const padRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const update = (clientX: number, clientY: number) => {
    if (!padRef.current) return;
    const rect = padRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.34;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    joyRef.current = { x: dx / maxR, y: dy / maxR };
  };

  return (
    <div
      ref={padRef}
      className="x3d-joy"
      aria-label="Walk joystick"
      onPointerDown={(e) => {
        dragging.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        update(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (dragging.current) update(e.clientX, e.clientY);
      }}
      onPointerUp={() => {
        dragging.current = false;
        setKnob({ x: 0, y: 0 });
        joyRef.current = { x: 0, y: 0 };
      }}
      onPointerCancel={() => {
        dragging.current = false;
        setKnob({ x: 0, y: 0 });
        joyRef.current = { x: 0, y: 0 };
      }}
    >
      <div
        className="x3d-joy-knob"
        style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
      />
    </div>
  );
};

/* ---------- Main Experience Component ---------- */
const THEME_ORDER: Christmas3DTheme[] = ['snowfall', 'evergreen', 'midnight', 'candycane'];

export const Christmas3DExperience: React.FC<Props> = ({ data, mode, onShare }) => {
  const merged: Christmas3DData = {
    ...CHRISTMAS3D_DEFAULT_DATA,
    ...data,
    stops:
      Array.isArray(data.stops) && data.stops.length > 0
        ? data.stops
        : CHRISTMAS3D_DEFAULT_DATA.stops,
  };

  const [themeKey, setThemeKey] = useState<Christmas3DTheme>(
    CHRISTMAS3D_THEME_TOKENS[merged.theme] ? merged.theme : 'snowfall'
  );
  useEffect(() => {
    if (CHRISTMAS3D_THEME_TOKENS[merged.theme]) setThemeKey(merged.theme);
  }, [merged.theme]);

  const tokens = CHRISTMAS3D_THEME_TOKENS[themeKey];
  const [opened, setOpened] = useState(false);
  const [camMode, setCamMode] = useState<CameraMode>('town');
  const [zoomOffset, setZoomOffset] = useState(0);
  const [speedMult, setSpeedMult] = useState(1);
  const [dancing, setDancing] = useState(false);
  const [burstKey, setBurstKey] = useState(0);
  const [showLetter, setShowLetter] = useState(false);
  const [hugCount, setHugCount] = useState(0);
  const [muted, setMuted] = useState(merged.musicTrack === 'silent');
  const [flash, setFlash] = useState(false);
  const [snapshotUrl, setSnapshotUrl] = useState<string | null>(null);
  const [webglError, setWebglError] = useState(false);

  const controlsRef = useRef<any>(null);
  const joyRef = useRef({ x: 0, y: 0 });
  const snapFnRef = useRef<(() => string) | null>(null);

  useEffect(() => {
    sound.setMuted(muted);
    return () => sound.stopAmbient();
  }, [muted]);

  // Keyboard walking support on desktop
  useEffect(() => {
    const keys = new Set<string>();
    const sync = () => {
      let x = 0;
      let y = 0;
      if (keys.has('arrowleft') || keys.has('a')) x -= 1;
      if (keys.has('arrowright') || keys.has('d')) x += 1;
      if (keys.has('arrowup') || keys.has('w')) y -= 1;
      if (keys.has('arrowdown') || keys.has('s')) y += 1;
      joyRef.current = { x, y };
    };
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'w', 'a', 's', 'd'].includes(k)) {
        keys.add(k);
        sync();
      }
    };
    const up = (e: KeyboardEvent) => {
      keys.delete(e.key.toLowerCase());
      sync();
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  const takeSnapshot = () => {
    sound.playTap();
    setFlash(true);
    setTimeout(() => setFlash(false), 450);
    try {
      const url = snapFnRef.current?.();
      if (url) setSnapshotUrl(url);
    } catch {
      /* ignore snapshot failure */
    }
  };

  const cycleTheme = () => {
    const next = THEME_ORDER[(THEME_ORDER.indexOf(themeKey) + 1) % THEME_ORDER.length];
    setThemeKey(next);
    sound.playTap();
  };

  const stopCaptions: Record<CameraMode, string> = {
    town: merged.stops[0] ?? 'North Pole Station · Snowy Village',
    tree: merged.stops[1] ?? 'Pinewood Square · Glowing Tree',
    train: 'Wonderland Express · Circling the square',
    sleigh: merged.stops[2] ?? 'Starlight Sky · Santa’s Sleigh',
    gallery: merged.stops[3] ?? 'Memory Pavilion · Our Story',
  };

  return (
    <div
      className="x3d-root"
      data-testid="christmas3d-experience"
      style={{ background: tokens.bg, color: tokens.ink }}
    >
      <div className="x3d-canvas-stage">
        {webglError ? (
          <div className="x3d-fallback">
            <div style={{ fontSize: 42 }}>🎄❄️</div>
            <h2 style={{ margin: 0 }}>Merry Christmas, {merged.recipientName}!</h2>
            <p style={{ maxWidth: 360, opacity: 0.85 }}>{merged.letterBody}</p>
          </div>
        ) : (
          <Canvas
            shadows="soft"
            dpr={[1, 1.5]}
            gl={{ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' }}
            camera={{ position: CAMERA_PRESETS.town.pos, fov: 46, near: 0.1, far: 120 }}
            onCreated={({ gl }) => {
              gl.domElement.addEventListener('webglcontextlost', () => setWebglError(true));
            }}
          >
            <fog attach="fog" args={[tokens.fog, 14, 46]} />
            <hemisphereLight args={['#bfd8ff', '#1e293b', 0.72]} />
            <directionalLight
              position={[8, 12, 7]}
              intensity={1.15}
              color="#fff5e0"
              castShadow
              shadow-mapSize={[512, 512]}
            />

            <AuroraSky
              top={tokens.skyTop}
              horizon={tokens.skyHorizon}
              auroraA={tokens.auroraA}
              auroraB={tokens.auroraB}
            />
            <Starfield />
            <Snowfall />
            <SkyFireworks burstKey={burstKey} accent={tokens.accent} gold={tokens.gold} />

            {/* Ground snow expanse */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
              <circleGeometry args={[32, 48]} />
              <meshStandardMaterial color={tokens.snow} roughness={0.92} />
            </mesh>

            {/* Centerpiece Christmas Tree */}
            <GrandTree treeColor={tokens.tree} accent={tokens.accent} gold={tokens.gold} />

            {/* Express Train on Dual Rails */}
            <WonderlandTrain accent={tokens.accent} gold={tokens.gold} speedMult={speedMult} />

            {/* Cozy Alpine Cabins */}
            <AlpineCabin position={[6.8, 0, -2.8]} rotationY={-0.65} wall="#7c4a2d" roof="#6b1d28" />
            <AlpineCabin position={[0.4, 0, -7.8]} rotationY={0.05} wall="#6c3f28" roof="#1e3a5f" />
            <AlpineCabin position={[-7.2, 0, 4.4]} rotationY={1.15} wall="#784732" roof="#4b2e1e" />

            {/* Warm Village Lamps */}
            <StreetLamp position={[4.6, 0, 2.2]} />
            <StreetLamp position={[-4.6, 0, 2.2]} />
            <StreetLamp position={[2.8, 0, -4.4]} />
            <StreetLamp position={[-2.8, 0, -4.4]} />

            {/* Snowmen */}
            <Snowman position={[2.8, 0, 4.8]} rotY={-0.45} />
            <Snowman position={[-3.2, 0, 4.3]} rotY={0.5} />

            {/* Memory Pavilion */}
            <MemoryPavilion stops={merged.stops} gold={tokens.gold} />

            {/* Flying Santa Sleigh */}
            <SantaSleigh accent={tokens.accent} gold={tokens.gold} speedMult={speedMult} />

            {/* Instanced Pine Forest */}
            <PineForest treeColor={tokens.tree} />

            {/* Walkable Couple */}
            <WalkableCouple joyRef={joyRef} accent={tokens.accent} speedMult={speedMult} dancing={dancing} />

            <CameraRig
              mode={camMode}
              zoomOffset={zoomOffset}
              controlsRef={controlsRef}
              glReadyRef={snapFnRef}
            />
          </Canvas>
        )}

        {/* Top HUD */}
        <div className="x3d-hud-top">
          <span className="x3d-badge">
            🎄 Merry Christmas, {merged.recipientName}
            {mode === 'preview' ? ' · Preview' : ''}
          </span>
          <div className="x3d-actions">
            <button type="button" className="x3d-icon-btn" onClick={cycleTheme} title="Switch theme">
              🎨
            </button>
            <button
              type="button"
              className="x3d-icon-btn"
              onClick={() => setSpeedMult((s) => (s === 1 ? 2 : s === 2 ? 3 : 1))}
              title="Walk & train speed"
            >
              {speedMult}x
            </button>
            <button
              type="button"
              className="x3d-icon-btn"
              onClick={() => setMuted((m) => !m)}
              title="Toggle sound"
            >
              {muted ? '🔇' : '🔊'}
            </button>
            {onShare && (
              <button type="button" className="x3d-icon-btn" onClick={onShare}>
                Share
              </button>
            )}
          </div>
        </div>

        {/* Welcome Overlay */}
        {!opened && (
          <div className="x3d-intro">
            <span className="x3d-intro-pill">✨ 3D Snowy Village</span>
            <h1 className="x3d-intro-title">
              A Christmas Surprise
              <br />
              for <em>{merged.recipientName}</em>
            </h1>
            <p className="x3d-intro-sub">{merged.introLine}</p>
            <button
              type="button"
              className="x3d-cta"
              style={{ background: tokens.accent }}
              onClick={() => {
                setOpened(true);
                setBurstKey((k) => k + 1);
                sound.playCelebration();
              }}
            >
              Open your gift →
            </button>
          </div>
        )}

        {/* Joystick & Side Controls */}
        {opened && (
          <>
            <WalkJoystick joyRef={joyRef} />
            <div className="x3d-side-controls">
              <button
                type="button"
                className="x3d-icon-btn"
                onClick={() => setZoomOffset((z) => Math.max(-2.6, z - 1.1))}
                title="Zoom in"
              >
                +
              </button>
              <button
                type="button"
                className="x3d-icon-btn"
                onClick={() => setZoomOffset((z) => Math.min(4.2, z + 1.1))}
                title="Zoom out"
              >
                −
              </button>
              <button
                type="button"
                className="x3d-icon-btn"
                onClick={takeSnapshot}
                title="Polaroid snapshot"
              >
                📸
              </button>
            </div>
          </>
        )}

        {/* Bottom Dock */}
        {opened && (
          <div className="x3d-hud-bottom">
            <div className="x3d-stop-caption">{stopCaptions[camMode]}</div>
            <div className="x3d-dock">
              {(['town', 'tree', 'train', 'sleigh', 'gallery'] as CameraMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`x3d-btn ${camMode === m ? 'is-active' : ''}`}
                  style={camMode === m ? { background: tokens.accent } : undefined}
                  onClick={() => {
                    setCamMode(m);
                    sound.playTap();
                  }}
                >
                  {m === 'town'
                    ? '🏘 Village'
                    : m === 'tree'
                      ? '🎄 Tree'
                      : m === 'train'
                        ? '🚂 Train'
                        : m === 'sleigh'
                          ? '🦌 Sleigh'
                          : '🖼️ Pavilion'}
                </button>
              ))}
              <button
                type="button"
                className={`x3d-btn ${dancing ? 'is-active' : ''}`}
                style={dancing ? { background: '#ec4899' } : undefined}
                onClick={() => {
                  setDancing((d) => !d);
                  sound.playTap();
                }}
              >
                💃 {dancing ? 'Dancing!' : 'Dance'}
              </button>
              <button
                type="button"
                className="x3d-btn"
                onClick={() => {
                  setBurstKey((k) => k + 1);
                  sound.playCelebration();
                }}
              >
                🎆 Fireworks
              </button>
              <button
                type="button"
                className="x3d-btn"
                onClick={() => {
                  setShowLetter(true);
                  sound.playTap();
                }}
              >
                ✉️ Letter
              </button>
            </div>
          </div>
        )}

        {/* Flash */}
        {flash && <div className="x3d-flash" />}

        {/* Letter Modal */}
        {showLetter && (
          <div className="x3d-modal-backdrop" onClick={() => setShowLetter(false)}>
            <div className="x3d-letter-card" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                className="x3d-modal-close"
                onClick={() => setShowLetter(false)}
                aria-label="Close letter"
              >
                ×
              </button>
              <div className="x3d-letter-kicker">Christmas Letter</div>
              <h2 className="x3d-letter-title">Dear {merged.recipientName},</h2>
              <p className="x3d-letter-body">{merged.letterBody}</p>
              <div className="x3d-letter-sign">With warmth, {merged.senderName}</div>
              <button
                type="button"
                className="x3d-cta"
                style={{ width: '100%', justifyContent: 'center', background: tokens.accent }}
                onClick={() => {
                  setHugCount((c) => c + 1);
                  setBurstKey((k) => k + 1);
                  sound.playCelebration();
                }}
              >
                {hugCount > 0
                  ? `🤗 Christmas Hug Sent! (${hugCount})`
                  : '🤗 Send a Christmas hug back'}
              </button>
            </div>
          </div>
        )}

        {/* Polaroid Snapshot Modal */}
        {snapshotUrl && (
          <div className="x3d-modal-backdrop" onClick={() => setSnapshotUrl(null)}>
            <div className="x3d-polaroid" onClick={(e) => e.stopPropagation()}>
              <img src={snapshotUrl} alt="Christmas snapshot" />
              <div className="x3d-polaroid-cap">
                Merry Christmas, {merged.recipientName} ✨
              </div>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
                <a
                  href={snapshotUrl}
                  download={`christmas-${merged.recipientName.toLowerCase()}.png`}
                  className="x3d-btn"
                  style={{ background: '#23181b', color: '#fff', textDecoration: 'none' }}
                >
                  Save Photo
                </a>
                <button
                  type="button"
                  className="x3d-btn"
                  style={{ background: '#f1f5f9', color: '#23181b' }}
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
