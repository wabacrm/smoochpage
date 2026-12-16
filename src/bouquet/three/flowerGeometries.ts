import * as THREE from 'three';

const geometryCache = new Map<string, THREE.BufferGeometry>();

function cached(key: string, factory: () => THREE.BufferGeometry): THREE.BufferGeometry {
  const existing = geometryCache.get(key);
  if (existing) return existing;
  const geom = factory();
  geometryCache.set(key, geom);
  return geom;
}

/**
 * Creates a cupped, tapered petal BufferGeometry (shared across roses, tulips, peonies, and lotus).
 */
export function getCuppedPetalGeometry(pointed = false): THREE.BufferGeometry {
  return cached(pointed ? 'petal_pointed' : 'petal_cupped', () => {
    const geom = new THREE.PlaneGeometry(0.16, 0.24, 6, 8);
    const pos = geom.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i); // -0.12 .. +0.12
      const v = (y + 0.12) / 0.24; // 0 (base) .. 1 (tip)
      // Taper width at base and tip
      const widthScale = pointed
        ? Math.sin(v * Math.PI) * 0.95 + 0.08
        : Math.sin(Math.pow(v, 0.72) * Math.PI) * 1.1 + 0.15;
      const nx = x * widthScale;
      // Cup curvature inward + subtle outward curl at tip
      const cupZ = -Math.pow(nx / 0.1, 2) * 0.032 + Math.sin(v * Math.PI) * 0.038 - (v > 0.75 ? Math.pow(v - 0.75, 2) * 0.22 : 0);
      pos.setXYZ(i, nx, v * 0.24, cupZ);
    }
    geom.computeVertexNormals();
    return geom;
  });
}

export function getLeafGeometry(): THREE.BufferGeometry {
  return cached('botanical_leaf', () => {
    const geom = new THREE.PlaneGeometry(0.11, 0.26, 4, 6);
    const pos = geom.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const v = (y + 0.13) / 0.26;
      const widthScale = Math.sin(v * Math.PI) * 1.15 + 0.05;
      const archZ = Math.sin(v * Math.PI) * 0.04 - Math.pow(v, 2) * 0.03;
      pos.setXYZ(i, x * widthScale, v * 0.26, archZ);
    }
    geom.computeVertexNormals();
    return geom;
  });
}

/**
 * Generates a fluted/pleated Korean-style wrapping cone with scalloped top rim.
 */
export function getPleatedWrapGeometry(topR: number, botR: number, height: number, layerIndex: number): THREE.BufferGeometry {
  const key = `wrap_${topR.toFixed(2)}_${botR.toFixed(2)}_${height.toFixed(2)}_${layerIndex}`;
  return cached(key, () => {
    const radialSegs = 48;
    const heightSegs = 8;
    const geom = new THREE.CylinderGeometry(topR, botR, height, radialSegs, heightSegs, true);
    const pos = geom.attributes.position;
    const halfH = height / 2;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const yNorm = Math.max(0, (y + halfH) / height); // 0 at bottom, 1 at top
      const angle = Math.atan2(z, x);
      const pleat = Math.sin(angle * 14 + layerIndex * 0.7) * 0.055 * yNorm;
      const r = Math.hypot(x, z);
      if (r > 0.001) {
        const scale = (r + pleat) / r;
        pos.setX(i, x * scale);
        pos.setZ(i, z * scale);
      }
      // Subtle top rim scallop
      if (yNorm > 0.85) {
        pos.setY(i, y + Math.cos(angle * 7 + layerIndex) * 0.045 * ((yNorm - 0.85) / 0.15));
      }
    }
    geom.computeVertexNormals();
    return geom;
  });
}

export function getHeartExtrudeGeometry(): THREE.BufferGeometry {
  return cached('addon_heart_3d', () => {
    const s = new THREE.Shape();
    s.moveTo(0, 0.03);
    s.bezierCurveTo(0, 0.06, -0.05, 0.06, -0.05, 0.02);
    s.bezierCurveTo(-0.05, -0.02, 0, -0.045, 0, -0.07);
    s.bezierCurveTo(0, -0.045, 0.05, -0.02, 0.05, 0.02);
    s.bezierCurveTo(0.05, 0.06, 0, 0.06, 0, 0.03);
    const geom = new THREE.ExtrudeGeometry(s, {
      depth: 0.022,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.008,
      bevelThickness: 0.008,
    });
    geom.center();
    return geom;
  });
}
