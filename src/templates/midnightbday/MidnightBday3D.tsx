import React, { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const HeartMesh: React.FC<{ hit: boolean }> = ({ hit }) => {
  const meshRef = useRef<THREE.Mesh>(null);
  const geometry = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.75);
    shape.bezierCurveTo(0.1, -0.75, 1.05, -0.15, 1.05, 0.45);
    shape.bezierCurveTo(1.05, 0.92, 0.55, 1.15, 0, 0.65);
    shape.bezierCurveTo(-0.55, 1.15, -1.05, 0.92, -1.05, 0.45);
    shape.bezierCurveTo(-1.05, -0.15, -0.1, -0.75, 0, -0.75);

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.36,
      bevelEnabled: true,
      bevelSegments: 6,
      steps: 2,
      bevelSize: 0.16,
      bevelThickness: 0.18,
    });
    geo.center();
    return geo;
  }, []);

  useFrame(({ clock }) => {
    if (!meshRef.current) return;
    const t = clock.getElapsedTime();
    const baseScale = hit ? 1.28 : 1 + Math.sin(t * 2.6) * 0.05;
    meshRef.current.scale.setScalar(baseScale);
    meshRef.current.rotation.y = Math.sin(t * 1.1) * 0.32;
    meshRef.current.position.y = Math.sin(t * 1.8) * 0.08;
  });

  return (
    <mesh ref={meshRef} geometry={geometry}>
      <meshPhysicalMaterial
        color="#EC4899"
        emissive="#9D174D"
        emissiveIntensity={hit ? 0.55 : 0.2}
        roughness={0.14}
        metalness={0.08}
        clearcoat={1}
        clearcoatRoughness={0.1}
      />
    </mesh>
  );
};

export const Heart3DStage: React.FC<{ hit: boolean; dpr?: [number, number] }> = ({
  hit,
  dpr = [1, 1.5],
}) => (
  <div style={{ width: '100%', height: "min(220px, 32dvh)", maxWidth: 340, margin: '0 auto' }}>
    <Canvas dpr={dpr} camera={{ position: [0, 0, 4.1], fov: 42 }}>
      <ambientLight intensity={0.9} />
      <directionalLight position={[3, 4, 5]} intensity={1.4} color="#FFF1F2" />
      <pointLight position={[-3, -2, 3]} intensity={1.1} color="#F472B6" />
      <HeartMesh hit={hit} />
    </Canvas>
  </div>
);

const CakeModel: React.FC<{ candlesLit: boolean; sliced: boolean }> = ({ candlesLit, sliced }) => {
  const cakeRef = useRef<THREE.Group>(null);
  const baseTier = useRef<THREE.Group>(null);
  const topTier = useRef<THREE.Group>(null);
  const candles = useRef<THREE.Group>(null);
  const sliceRef = useRef<THREE.Group>(null);
  const wedge = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0,0);
    shape.absarc(0,0,.55,-Math.PI/2-.56,-Math.PI/2+.56,false);
    shape.closePath();
    return shape;
  }, []);

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    // Drop each layer separately with a damped landing.
    [baseTier, topTier, candles].forEach((ref, index) => {
      const part = ref.current;
      if (!part) return;
      const age = t - index * .32;
      part.visible = age >= 0;
      part.position.y = age < 0 ? 2 : 1.5 * Math.exp(-7*age) * Math.cos(9*age);
      part.scale.setScalar(Math.min(1, Math.max(.01,age * 4)));
    });
    if (cakeRef.current) {
      cakeRef.current.rotation.y = Math.sin(t * 0.38) * 0.36;
    }
    if (sliceRef.current) {
      const tz = sliced ? .48 : 0;
      const ty = sliced ? .08 : 0;
      sliceRef.current.position.z += (tz - sliceRef.current.position.z) * Math.min(1, delta * 5);
      sliceRef.current.position.y += (ty - sliceRef.current.position.y) * Math.min(1, delta * 5);
    }
  });

  const frostingPearls = useMemo(() => {
    return Array.from({ length: 14 }).map((_, i) => {
      const a = (i / 14) * Math.PI * 2;
      return [Math.cos(a) * 1.14, 0.56, Math.sin(a) * 1.14] as [number, number, number];
    });
  }, []);

  const candlePositions: [number, number][] = [
    [-0.36, 0.1],
    [-0.18, -0.14],
    [0, 0.12],
    [0.18, -0.14],
    [0.36, 0.1],
  ];

  return (
    <group ref={cakeRef} position={[0, -0.61, 0]}>
      {/* Porcelain Pedestal */}
      <mesh position={[0, -0.2, 0]}>
        <cylinderGeometry args={[0.42, 0.62, 0.32, 28]} />
        <meshStandardMaterial color="#F8FAFC" roughness={0.22} metalness={0.08} />
      </mesh>
      <mesh position={[0, -0.02, 0]}>
        <cylinderGeometry args={[1.54, 1.4, 0.1, 40]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.2} metalness={0.08} />
      </mesh>

      <group ref={baseTier}>
      <mesh position={[0, 0.32, 0]}>
        <cylinderGeometry args={[1.18, 1.22, 0.64, 36]} />
        <meshStandardMaterial color="#F472B6" roughness={0.45} />
      </mesh>
      <mesh position={[0, 0.65, 0]}>
        <cylinderGeometry args={[1.21, 1.21, 0.12, 36]} />
        <meshStandardMaterial color="#FFF8F4" roughness={0.3} />
      </mesh>
      {frostingPearls.map((pos, idx) => (
        <mesh key={idx} position={pos}>
          <sphereGeometry args={[0.11, 12, 12]} />
          <meshStandardMaterial color="#FFF8F4" roughness={0.3} />
        </mesh>
      ))}

      </group>
      <group ref={topTier}>
      <mesh position={[0, 0.96, 0]}>
        <cylinderGeometry args={[0.78, 0.82, 0.52, 32]} />
        <meshStandardMaterial color="#EC4899" roughness={0.4} />
      </mesh>
      <mesh position={[0, 1.24, 0]}>
        <cylinderGeometry args={[0.8, 0.8, 0.1, 32]} />
        <meshStandardMaterial color="#FFF8F4" roughness={0.28} />
      </mesh>

      </group>
      <group ref={candles}>
      {frostingPearls.map(([x,,z], i) => <mesh key={i} position={[x*.6,1.31,z*.6]}>
        <sphereGeometry args={[.087,12,12]}/>
        <meshStandardMaterial color={i%2 ? '#dc1148' : '#ffe6b5'} roughness={.24}/>
      </mesh>)}
      {candlePositions.map(([cx, cz], i) => (
        <group key={i} position={[cx, 1.46, cz]}>
          <mesh>
            <cylinderGeometry args={[0.04, 0.04, 0.36, 12]} />
            <meshStandardMaterial color={i % 2 === 0 ? '#FEF3C7' : '#FBCFE8'} />
          </mesh>
          {candlesLit && (
            <mesh position={[0, 0.29, 0]} scale={[1,1.8,1]}>
              <sphereGeometry args={[0.068, 12, 12]} />
              <meshStandardMaterial color="#FACC15" emissive="#F97316" emissiveIntensity={2.1} />
            </mesh>
          )}
        </group>
      ))}

      </group>
      {/* Interactive Cut Slice */}
      <group ref={sliceRef} visible={sliced}>
        <group position={[.23,.1,.58]} rotation={[0,-.5,0]}>
          {['#cc326a','#fff1ce','#d72d6c','#fff5df'].map((color,i)=>(
            <mesh key={color} position={[0,i*.17,0]} rotation={[-Math.PI/2,0,0]}>
              <extrudeGeometry args={[wedge,{depth:.17,bevelEnabled:false}]}/>
              <meshStandardMaterial color={color}/>
            </mesh>
          ))}
          <mesh position={[0,.75,.39]}>
            <sphereGeometry args={[.095,16,16]}/>
            <meshStandardMaterial color="#d80e4a"/>
          </mesh>
        </group>
      </group>
    </group>
  );
};

export const Cake3DStage: React.FC<{
  candlesLit: boolean;
  sliced: boolean;
  dpr?: [number, number];
}> = ({ candlesLit, sliced, dpr = [1, 1.5] }) => (
  <div style={{ width: '100%', aspectRatio: "1.18", margin: '0 auto' }}>
    <Canvas dpr={dpr} camera={{ position: [0, 1.95, 4.55], fov: 34 }}>
      <ambientLight intensity={0.85} />
      <directionalLight position={[4, 6, 4]} intensity={1.25} color="#FFF8F4" />
      <pointLight
        position={[0, 2.3, 1.4]}
        intensity={candlesLit ? 1.8 : 0.45}
        color="#FDE047"
      />
      <CakeModel candlesLit={candlesLit} sliced={sliced} />
    </Canvas>
  </div>
);
