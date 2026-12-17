import React, { Component, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import {
  getAddonById,
  getVarietyById,
  HANDLE_FINISHES,
  HANDLE_SHAPES,
  RIBBON_STYLES,
  STUDIO_SCENES,
  WRAP_MATERIALS,
} from '../catalog/bouquetCatalog';
import {
  getCuppedPetalGeometry,
  getHeartExtrudeGeometry,
  getLeafGeometry,
  getPleatedWrapGeometry,
} from '../three/flowerGeometries';
import type { BouquetConfig, FlowerInstance } from '../types';

export type CameraPreset = 'front' | 'top' | 'angle';

interface BouquetStage3DProps {
  config: BouquetConfig;
  cameraPreset?: CameraPreset;
  autoRotate?: boolean;
  interactive?: boolean;
  selectedInstanceId?: string | null;
  emptyHint?: string;
  onSelectFlower?: (flower: FlowerInstance) => void;
}

class WebGLErrorBoundary extends Component<
  { children: React.ReactNode; fallback: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

/** Deterministic arrangement preserving slotIndex / instanceId association. */
export function computeFlowerPosition(
  slotIndex: number,
  total: number,
  autoArrange = true
): { pos: [number, number, number]; rot: [number, number, number] } {
  const safeTotal = Math.max(1, total);
  const t = (slotIndex + 0.5) / safeTotal;
  const angle = autoArrange ? slotIndex * 2.399963229728653 : (slotIndex / safeTotal) * Math.PI * 2;
  const radius = autoArrange ? Math.sqrt(t) * 1.2 : 0.35 + ((slotIndex % 3) / 2) * 0.85;
  const x = Math.cos(angle) * radius;
  const z = Math.sin(angle) * radius;
  const domeLift = (1 - Math.min(1, radius / 1.38)) * 0.44;
  const y = 0.84 + domeLift + ((slotIndex % 3) - 1) * 0.035;
  const tiltX = (z / 1.42) * 0.42;
  const tiltZ = (-x / 1.42) * 0.42;
  return { pos: [x, y, z], rot: [tiltX, angle * 0.35, tiltZ] };
}

const SculptedFlowerHead: React.FC<{
  geometryType: 'lotus' | 'rose' | 'tulip' | 'peony' | 'orchid' | 'dahlia' | 'wildflower';
  petalColor: string;
  centerColor: string;
  selected?: boolean;
}> = ({ geometryType, petalColor, centerColor, selected = false }) => {
  const cuppedPetal = useMemo(() => getCuppedPetalGeometry(false), []);
  const pointedPetal = useMemo(() => getCuppedPetalGeometry(true), []);

  const ringCounts = useMemo(() => {
    if (geometryType === 'lotus') return { outer: 8, inner: 6 };
    if (geometryType === 'tulip') return { outer: 6, inner: 0 };
    if (geometryType === 'orchid') return { outer: 5, inner: 0 };
    if (geometryType === 'dahlia') return { outer: 12, inner: 8 };
    if (geometryType === 'peony') return { outer: 10, inner: 7 };
    if (geometryType === 'wildflower') return { outer: 8, inner: 0 };
    return { outer: 8, inner: 5 };
  }, [geometryType]);

  const geom = geometryType === 'lotus' || geometryType === 'dahlia' ? pointedPetal : cuppedPetal;

  return (
    <group>
      {selected && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <ringGeometry args={[0.21, 0.25, 24]} />
          <meshBasicMaterial color="#E495A8" side={THREE.DoubleSide} />
        </mesh>
      )}

      {geometryType === 'wildflower' ? (
        <group>
          {[0, 1, 2, 3, 4].map((tier) => (
            <mesh key={tier} position={[0, tier * 0.072, 0]} castShadow>
              <dodecahedronGeometry args={[0.075 - tier * 0.008, 0]} />
              <meshStandardMaterial color={tier % 2 === 0 ? petalColor : centerColor} roughness={0.52} />
            </mesh>
          ))}
        </group>
      ) : (
        <>
          {/* Outer sculpted petal ring */}
          {Array.from({ length: ringCounts.outer }).map((_, i) => {
            const a = (i / ringCounts.outer) * Math.PI * 2;
            const tilt =
              geometryType === 'tulip'
                ? 0.36
                : geometryType === 'lotus'
                  ? 0.92
                  : geometryType === 'orchid'
                    ? 1.15
                    : 0.85;
            const scale: [number, number, number] =
              geometryType === 'dahlia'
                ? [0.72, 1.05, 1]
                : geometryType === 'orchid'
                  ? [1.15, 0.92, 1]
                  : [1.05, 1, 1];
            return (
              <group key={`o_${i}`} rotation={[0, a, 0]}>
                <mesh
                  geometry={geom}
                  position={[0, 0.01, 0.04]}
                  rotation={[tilt, 0, 0]}
                  scale={scale}
                  castShadow
                >
                  <meshStandardMaterial color={petalColor} roughness={0.38} side={THREE.DoubleSide} />
                </mesh>
              </group>
            );
          })}

          {/* Inner sculpted petal ring */}
          {Array.from({ length: ringCounts.inner }).map((_, i) => {
            const a = (i / ringCounts.inner) * Math.PI * 2 + 0.32;
            return (
              <group key={`in_${i}`} rotation={[0, a, 0]}>
                <mesh
                  geometry={geom}
                  position={[0, 0.035, 0.02]}
                  rotation={[0.45, 0, 0]}
                  scale={[0.78, 0.78, 0.85]}
                  castShadow
                >
                  <meshStandardMaterial color={petalColor} roughness={0.34} side={THREE.DoubleSide} />
                </mesh>
              </group>
            );
          })}

          {/* Botanical center / seed pod */}
          <mesh position={[0, 0.09, 0]} castShadow>
            <cylinderGeometry
              args={[
                geometryType === 'lotus' ? 0.068 : 0.048,
                geometryType === 'lotus' ? 0.042 : 0.048,
                0.065,
                12,
              ]}
            />
            <meshStandardMaterial color={centerColor} roughness={0.55} />
          </mesh>
        </>
      )}
    </group>
  );
};

const FlowerMesh: React.FC<{
  flower: FlowerInstance;
  index: number;
  total: number;
  autoArrange: boolean;
  selected: boolean;
  onSelect?: (flower: FlowerInstance) => void;
}> = ({ flower, index, total, autoArrange, selected, onSelect }) => {
  const variety = getVarietyById(flower.varietyId);
  const leafGeom = useMemo(() => getLeafGeometry(), []);
  if (!variety) return null;
  const shade = variety.shades[flower.shade] ?? variety.shades.medium;
  const { pos, rot } = computeFlowerPosition(index, total, autoArrange);

  const headVec = new THREE.Vector3(pos[0], pos[1], pos[2]);
  const baseVec = new THREE.Vector3(pos[0] * 0.12, -0.75, pos[2] * 0.12);
  const mid = headVec.clone().add(baseVec).multiplyScalar(0.5);
  const len = headVec.distanceTo(baseVec);
  const dir = headVec.clone().sub(baseVec).normalize();
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);

  return (
    <group>
      {/* Stem */}
      <mesh position={mid} quaternion={quat}>
        <cylinderGeometry args={[0.017, 0.022, len, 8]} />
        <meshStandardMaterial color="#3B693D" roughness={0.68} />
      </mesh>
      {/* Attached stem leaf */}
      <mesh
        geometry={leafGeom}
        position={[mid.x * 1.05, mid.y + 0.12, mid.z * 1.05]}
        rotation={[0.55, index * 1.1, 0.3]}
      >
        <meshStandardMaterial color="#4B7B4D" roughness={0.62} side={THREE.DoubleSide} />
      </mesh>
      {/* Bloom head */}
      <group
        position={pos}
        rotation={rot}
        onClick={(e) => {
          if (onSelect) {
            e.stopPropagation();
            onSelect(flower);
          }
        }}
      >
        <SculptedFlowerHead
          geometryType={variety.geometryType}
          petalColor={shade.hex}
          centerColor={shade.centerHex}
          selected={selected}
        />
      </group>
    </group>
  );
};

const AddonMesh: React.FC<{
  addonId: string;
  colorHex: string;
  accentHex?: string;
  idx: number;
}> = ({ addonId, colorHex, accentHex, idx }) => {
  const leafGeom = useMemo(() => getLeafGeometry(), []);
  const heartGeom = useMemo(() => getHeartExtrudeGeometry(), []);
  const a = idx * 1.85 + 0.35;
  const isGreenery = addonId === 'eucalyptus' || addonId === 'fern' || addonId === 'olive-branch';
  const r = isGreenery ? 1.24 : 0.94;
  const x = Math.cos(a) * r;
  const z = Math.sin(a) * r;
  const y = isGreenery ? 0.86 : 1.08 + (idx % 2) * 0.06;

  if (addonId === 'hearts') {
    return (
      <mesh geometry={heartGeom} position={[x, y, z]} rotation={[0.15, -a, 0]} castShadow>
        <meshStandardMaterial color={colorHex} roughness={0.28} metalness={0.1} />
      </mesh>
    );
  }
  if (addonId === 'butterflies') {
    return (
      <group position={[x, y + 0.12, z]} rotation={[0.2, a, 0]}>
        <mesh position={[-0.045, 0, 0]} rotation={[0, 0, 0.45]} scale={[1.1, 0.85, 0.1]}>
          <sphereGeometry args={[0.055, 8, 8]} />
          <meshStandardMaterial color={colorHex} roughness={0.3} />
        </mesh>
        <mesh position={[0.045, 0, 0]} rotation={[0, 0, -0.45]} scale={[1.1, 0.85, 0.1]}>
          <sphereGeometry args={[0.055, 8, 8]} />
          <meshStandardMaterial color={accentHex || colorHex} roughness={0.3} />
        </mesh>
      </group>
    );
  }
  if (addonId === 'pearls') {
    return (
      <mesh position={[x, y, z]} castShadow>
        <sphereGeometry args={[0.048, 12, 12]} />
        <meshStandardMaterial color={colorHex} roughness={0.14} metalness={0.28} />
      </mesh>
    );
  }
  if (addonId === 'crystals') {
    return (
      <mesh position={[x, y, z]} rotation={[0.4, a, 0.2]} castShadow>
        <octahedronGeometry args={[0.062, 0]} />
        <meshStandardMaterial color={colorHex} roughness={0.08} metalness={0.55} />
      </mesh>
    );
  }
  if (addonId === 'babys-breath') {
    return (
      <group position={[x, y, z]}>
        {[0, 1, 2].map((b) => (
          <mesh key={b} position={[(b - 1) * 0.05, (b % 2) * 0.04, 0]}>
            <sphereGeometry args={[0.032, 8, 8]} />
            <meshStandardMaterial color="#FFFFFF" roughness={0.5} />
          </mesh>
        ))}
      </group>
    );
  }
  return (
    <mesh geometry={leafGeom} position={[x, y, z]} rotation={[0.45, a, 0.25]} scale={[1.25, 1.35, 1]} castShadow>
      <meshStandardMaterial color={colorHex} roughness={0.65} side={THREE.DoubleSide} />
    </mesh>
  );
};

const BouquetSceneContent: React.FC<{
  config: BouquetConfig;
  cameraPreset: CameraPreset;
  autoRotate: boolean;
  selectedInstanceId?: string | null;
  onSelectFlower?: (flower: FlowerInstance) => void;
}> = ({ config, cameraPreset, autoRotate, selectedInstanceId, onSelectFlower }) => {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera, size } = useThree();

  const targetPos = useMemo(() => {
    if (cameraPreset === 'top') return new THREE.Vector3(0, 4.4, 1.3);
    if (cameraPreset === 'angle') return new THREE.Vector3(2.8, 2.3, 3.6);
    return new THREE.Vector3(0, 1.35, 4.35);
  }, [cameraPreset]);

  const transitioningRef = useRef(false);
  const fitRef = useRef(1);
  useEffect(() => {
    transitioningRef.current = true;
  }, [targetPos]);

  const groupRef = useRef<THREE.Group | null>(null);

  // Auto-fit: pull the camera back until the whole bouquet (any size, any rotation) fits the stage,
  // so tall or wide bouquets are never cropped in the studio, the preview or the shared link.
  const fitKey = JSON.stringify([config.flowers, config.wraps, config.handle, config.ribbon, config.addons, config.studio]);
  useEffect(() => {
    const group = groupRef.current;
    const cam = camera as THREE.PerspectiveCamera;
    if (!group) return;
    group.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(group);
    if (box.isEmpty()) {
      fitRef.current = 1;
      return;
    }
    const t = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const aspect = Math.max(0.2, size.width / Math.max(1, size.height));
    // Extents measured from the orbit target (origin), so the view centre never drifts off the bouquet.
    const maxAbsY = Math.max(Math.abs(box.max.y), Math.abs(box.min.y));
    const radiusXZ = Math.max(
      Math.hypot(box.max.x, box.max.z),
      Math.hypot(box.min.x, box.min.z),
      Math.hypot(box.max.x, box.min.z),
      Math.hypot(box.min.x, box.max.z)
    );
    const needVertical = (maxAbsY * 1.22) / t;
    const needHorizontal = (radiusXZ * 1.18) / (t * aspect);
    const needed = Math.min(16, Math.max(needVertical, needHorizontal));
    const base = Math.max(0.5, targetPos.length());
    fitRef.current = Math.min(4, Math.max(1, needed / base));
    if (controlsRef.current) {
      controlsRef.current.maxDistance = Math.max(7.5, needed * 1.1);
    }
    transitioningRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey, cameraPreset, size.width, size.height]);

  useFrame((_state, delta) => {
    if (transitioningRef.current) {
      const goal = targetPos.clone().multiplyScalar(fitRef.current);
      camera.position.lerp(goal, Math.min(1, delta * 6));
      controlsRef.current?.update();
      if (camera.position.distanceTo(goal) < 0.03) {
        camera.position.copy(goal);
        transitioningRef.current = false;
      }
    }
    if (autoRotate && groupRef.current) {
      groupRef.current.rotation.y += delta * 0.28;
    }
  });

  const handleShape = HANDLE_SHAPES.find((s) => s.id === config.handle.shapeId) ?? HANDLE_SHAPES[0];
  const handleFinish = HANDLE_FINISHES.find((f) => f.id === config.handle.finishId) ?? HANDLE_FINISHES[0];
  const handleHeight = 0.85 * Math.max(0.75, Math.min(1.35, config.handle.proportion || 1));
  const ribbonStyle = RIBBON_STYLES.find((r) => r.id === config.ribbon.styleId) ?? RIBBON_STYLES[0];
  const ribbonRoughness = ribbonStyle.id.includes('velvet') ? 0.85 : ribbonStyle.id.includes('metallic') ? 0.2 : 0.34;

  const addonMarkers = useMemo(() => {
    const out: Array<{ key: string; addonId: string; colorHex: string; accentHex?: string; idx: number }> = [];
    let idx = 0;
    for (const a of config.addons) {
      const cat = getAddonById(a.addonId);
      if (!cat) continue;
      for (let i = 0; i < Math.min(12, a.quantity); i++) {
        out.push({ key: `${a.addonId}_${i}`, addonId: a.addonId, colorHex: cat.colorHex, accentHex: cat.accentHex, idx: idx++ });
      }
    }
    return out;
  }, [config.addons]);

  return (
    <>
      <ambientLight intensity={0.85} />
      <hemisphereLight args={['#FFFDF8', '#D7C4BA', 0.68]} />
      <directionalLight position={[4, 6, 4]} intensity={1.18} castShadow shadow-mapSize-width={1024} shadow-mapSize-height={1024} />
      <directionalLight position={[-4, 3, -3]} intensity={0.48} color="#FFE9F0" />

      <group ref={groupRef} position={[0, -0.35, 0]}>
        {config.flowers.map((f, idx) => (
          <FlowerMesh
            key={f.instanceId}
            flower={f}
            index={idx}
            total={config.flowers.length}
            autoArrange={config.autoArrange}
            selected={selectedInstanceId === f.instanceId}
            onSelect={onSelectFlower}
          />
        ))}

        {addonMarkers.map((m) => (
          <AddonMesh key={m.key} addonId={m.addonId} colorHex={m.colorHex} accentHex={m.accentHex} idx={m.idx} />
        ))}

        {/* Concentric Pleated Wrapping Layers (up to 3) */}
        {config.wraps.map((wrap, idx) => {
          const mat = WRAP_MATERIALS.find((m) => m.id === wrap.materialId) ?? WRAP_MATERIALS[0];
          const topR = 1.48 + idx * 0.16;
          const botR = 0.28 + idx * 0.04;
          const h = 1.48 - idx * 0.06;
          const wrapGeom = getPleatedWrapGeometry(topR, botR, h, idx);
          return (
            <mesh
              key={`wrap_${wrap.layerIndex}_${idx}`}
              geometry={wrapGeom}
              position={[0, 0.18 - idx * 0.03, 0]}
              castShadow
              receiveShadow
            >
              <meshStandardMaterial
                color={wrap.colorHex}
                transparent={mat.opacity < 0.98}
                opacity={mat.opacity}
                roughness={mat.roughness}
                metalness={mat.metalness}
                side={THREE.DoubleSide}
              />
            </mesh>
          );
        })}

        {/* Handle */}
        {config.handle.styleId !== 'minimal-bare' && (
          <mesh position={[0, -0.58 - (handleHeight - 0.85) * 0.4, 0]} castShadow>
            <cylinderGeometry args={[handleShape.topRadius, handleShape.bottomRadius, handleHeight, 24]} />
            <meshStandardMaterial color={config.handle.colorHex} roughness={handleFinish.roughness} />
          </mesh>
        )}

        {/* Visible Stem Tips below handle */}
        {[0, 1, 2, 3, 4].map((i) => {
          const a = (i / 5) * Math.PI * 2;
          return (
            <mesh key={`stemtip_${i}`} position={[Math.cos(a) * 0.08, -1.06, Math.sin(a) * 0.08]}>
              <cylinderGeometry args={[0.022, 0.02, 0.24, 8]} />
              <meshStandardMaterial color="#3B693D" roughness={0.75} />
            </mesh>
          );
        })}

        {/* Ribbon Collar + Bow + Tails */}
        <group position={[0, -0.18, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <torusGeometry args={[0.37, 0.048, 12, 32]} />
            <meshStandardMaterial color={config.ribbon.colorHex} roughness={ribbonRoughness} />
          </mesh>
          {config.ribbon.bowId !== 'minimal-knot' && (
            <group position={[0, 0.01, 0.39]}>
              <mesh position={[-0.14, 0.05, 0]} rotation={[0, 0, 0.35]} scale={[1.3, 0.75, 0.55]} castShadow>
                <torusGeometry args={[0.1, 0.036, 10, 20]} />
                <meshStandardMaterial color={config.ribbon.colorHex} roughness={ribbonRoughness} />
              </mesh>
              <mesh position={[0.14, 0.05, 0]} rotation={[0, 0, -0.35]} scale={[1.3, 0.75, 0.55]} castShadow>
                <torusGeometry args={[0.1, 0.036, 10, 20]} />
                <meshStandardMaterial color={config.ribbon.colorHex} roughness={ribbonRoughness} />
              </mesh>
              {config.ribbon.bowId === 'double-loop' && (
                <>
                  <mesh position={[-0.11, 0.11, -0.02]} rotation={[0, 0, 0.65]} scale={[1.1, 0.65, 0.5]}>
                    <torusGeometry args={[0.08, 0.03, 8, 16]} />
                    <meshStandardMaterial color={config.ribbon.colorHex} roughness={ribbonRoughness} />
                  </mesh>
                  <mesh position={[0.11, 0.11, -0.02]} rotation={[0, 0, -0.65]} scale={[1.1, 0.65, 0.5]}>
                    <torusGeometry args={[0.08, 0.03, 8, 16]} />
                    <meshStandardMaterial color={config.ribbon.colorHex} roughness={ribbonRoughness} />
                  </mesh>
                </>
              )}
              <mesh
                position={[-0.08, config.ribbon.bowId === 'long-tails' ? -0.58 : -0.45, 0.02]}
                rotation={[0.05, 0, -0.14]}
                castShadow
              >
                <boxGeometry args={[0.07, config.ribbon.bowId === 'long-tails' ? 1.08 : 0.82, 0.015]} />
                <meshStandardMaterial color={config.ribbon.colorHex} roughness={ribbonRoughness} />
              </mesh>
              <mesh
                position={[0.08, config.ribbon.bowId === 'long-tails' ? -0.58 : -0.45, 0.02]}
                rotation={[0.05, 0, 0.14]}
                castShadow
              >
                <boxGeometry args={[0.07, config.ribbon.bowId === 'long-tails' ? 1.08 : 0.82, 0.015]} />
                <meshStandardMaterial color={config.ribbon.colorHex} roughness={ribbonRoughness} />
              </mesh>
            </group>
          )}
        </group>
      </group>

      <ContactShadows position={[0, -1.6, 0]} opacity={0.35} scale={6} blur={2.4} far={3} />
      <OrbitControls
        ref={controlsRef}
        enableDamping
        dampingFactor={0.07}
        enablePan={false}
        minDistance={2.8}
        maxDistance={7.5}
        minPolarAngle={0.25}
        maxPolarAngle={Math.PI * 0.62}
      />
    </>
  );
};

/** Soft falling flower-petal confetti drawn over the 3D stage. Decorative only, never blocks touches. */
const PETAL_COUNT = 14;
export const FallingPetals: React.FC<{ color: string }> = ({ color }) => {
  const petals = useMemo(
    () =>
      Array.from({ length: PETAL_COUNT }, (_, i) => ({
        key: i,
        left: (i * 53) % 100,
        delay: -((i * 1.7) % 9),
        duration: 9 + ((i * 2.3) % 6),
        size: 8 + ((i * 3) % 7),
        drift: (i % 2 ? 1 : -1) * (14 + ((i * 5) % 20)),
      })),
    []
  );
  return (
    <div className="bq-petals" aria-hidden="true">
      {petals.map((p) => (
        <span
          key={p.key}
          className="bq-petal"
          style={{
            left: `${p.left}%`,
            width: p.size,
            height: p.size * 1.35,
            background: color,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
            ['--bq-drift' as string]: `${p.drift}px`,
          }}
        />
      ))}
    </div>
  );
};

export const BouquetStage3D: React.FC<BouquetStage3DProps> = ({
  config,
  cameraPreset = 'front',
  autoRotate = false,
  interactive = true,
  selectedInstanceId = null,
  emptyHint = 'Add a flower from the Flower World and watch it bloom into place.',
  onSelectFlower,
}) => {
  const scene = STUDIO_SCENES[config.studio] ?? STUDIO_SCENES.soft_ivory;
  const [reducedMotion, setReducedMotion] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      if (typeof window.matchMedia === 'function') {
        setReducedMotion(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      }
      setIsMobile(window.innerWidth <= 768);
    }
  }, []);

  const fallbackUI = (
    <div className="bq-webgl-fallback" style={{ background: scene.bgHex }}>
      <div className="bq-webgl-fallback-card">
        <strong>3D Studio Preview</strong>
        <p>
          {config.flowers.length} flowers arranged in {scene.name} with {config.wraps.length} wrap layer(s).
        </p>
      </div>
    </div>
  );

  return (
    <div
      className="bq-stage-wrap"
      style={{
        background: scene.bgHex,
        pointerEvents: interactive ? 'auto' : 'none',
      }}
    >
      <div
        className="bq-stage-halo"
        style={{
          background: scene.haloHex,
          borderColor: scene.isDark ? 'rgba(255,255,255,0.12)' : 'rgba(29,34,59,0.09)',
        }}
        aria-hidden="true"
      />

      <WebGLErrorBoundary fallback={fallbackUI}>
        <Suspense fallback={fallbackUI}>
          <Canvas
            shadows
            dpr={isMobile ? [1, 1.5] : [1, 2]}
            camera={{ position: [0, 1.35, 4.35], fov: 38 }}
            gl={{ antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: true }}
          >
            <BouquetSceneContent
              config={config}
              cameraPreset={cameraPreset}
              autoRotate={autoRotate && !reducedMotion}
              selectedInstanceId={selectedInstanceId}
              onSelectFlower={onSelectFlower}
            />
          </Canvas>
        </Suspense>
      </WebGLErrorBoundary>
      {!reducedMotion && <FallingPetals color={scene.isDark ? '#f4c2d0' : '#e495a8'} />}

      {config.flowers.length === 0 && (
        <div className={`bq-empty-overlay ${scene.isDark ? 'dark' : ''}`}>
          <h3>Your bouquet starts here.</h3>
          <p>{emptyHint}</p>
        </div>
      )}
    </div>
  );
};
