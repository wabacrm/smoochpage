import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

/**
 * Original Three.js 3D Cherry-Blossom Valley & Falling Petals Hero Backdrop
 * Inspired by the airy, alive feel of cutiepage.in's hero — built cleanly
 * with procedural geometry + instanced tumbling petals in SmoochPage's
 * blush/rose/cream palette.
 */
export const SakuraValleyHeroCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(dpr);
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0xfff2f7, 0.032);

    const camera = new THREE.PerspectiveCamera(44, 1, 0.1, 80);
    camera.position.set(0, 2.35, 9.8);
    camera.lookAt(0, 1.35, -6);

    // Soft sunlit lighting
    const hemi = new THREE.HemisphereLight(0xfff7fa, 0xf2c6d7, 1.45);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff1e6, 1.25);
    sun.position.set(8, 14, 6);
    scene.add(sun);

    // ------------------------------------------------------------
    // Rolling pastel valley hills
    // ------------------------------------------------------------
    const hillMatFar = new THREE.MeshStandardMaterial({
      color: 0xe6d4f0,
      roughness: 0.92,
      metalness: 0,
    });
    const hillMatMid = new THREE.MeshStandardMaterial({
      color: 0xf0d6e4,
      roughness: 0.9,
      metalness: 0,
    });
    const hillMatNear = new THREE.MeshStandardMaterial({
      color: 0xf5dce6,
      roughness: 0.94,
      metalness: 0,
    });

    const addHill = (
      x: number,
      y: number,
      z: number,
      sx: number,
      sy: number,
      sz: number,
      mat: THREE.Material
    ) => {
      const geo = new THREE.SphereGeometry(1, 32, 20);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      mesh.scale.set(sx, sy, sz);
      scene.add(mesh);
      return mesh;
    };

    // Far dreamy hills
    addHill(-11, -3.6, -24, 14, 6.2, 8, hillMatFar);
    addHill(10, -3.2, -26, 16, 6.8, 9, hillMatFar);
    addHill(0, -4.4, -22, 12, 5.4, 7, hillMatMid);

    // Mid rolling meadows
    addHill(-8.5, -3.4, -12, 10, 4.1, 6, hillMatMid);
    addHill(9.5, -3.1, -13, 11, 4.4, 6.5, hillMatMid);

    // Soft foreground meadow
    addHill(0, -4.7, -4, 18, 4.2, 8, hillMatNear);

    // ------------------------------------------------------------
    // Stylized blooming cherry-blossom trees (left & right framing)
    // ------------------------------------------------------------
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7c535f, roughness: 0.9 });
    const blossomMats = [
      new THREE.MeshStandardMaterial({ color: 0xffb6d4, roughness: 0.78 }),
      new THREE.MeshStandardMaterial({ color: 0xffcfe3, roughness: 0.75 }),
      new THREE.MeshStandardMaterial({ color: 0xfc94be, roughness: 0.8 }),
    ];

    const addSakuraTree = (x: number, y: number, z: number, scale: number) => {
      const group = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.22, 2.2, 8), trunkMat);
      trunk.position.y = 1.05;
      trunk.rotation.z = x < 0 ? -0.14 : 0.14;
      group.add(trunk);

      const puffs: [number, number, number, number][] = [
        [0, 2.55, 0, 1.15],
        [-0.85, 2.15, 0.25, 0.82],
        [0.85, 2.2, -0.2, 0.86],
        [0.2, 3.05, -0.3, 0.78],
        [-0.35, 2.8, 0.55, 0.7],
      ];
      puffs.forEach(([px, py, pz, r], idx) => {
        const crown = new THREE.Mesh(
          new THREE.IcosahedronGeometry(r, 1),
          blossomMats[idx % blossomMats.length]
        );
        crown.position.set(px, py, pz);
        crown.scale.set(1.15, 0.82, 1.05);
        group.add(crown);
      });

      group.position.set(x, y, z);
      group.scale.setScalar(scale);
      scene.add(group);
      return group;
    };

    const trees = [
      addSakuraTree(-6.2, -0.8, -5.5, 1.12),
      addSakuraTree(6.4, -0.7, -6.2, 1.18),
      addSakuraTree(-9.2, -0.5, -10.8, 1.0),
      addSakuraTree(9.4, -0.4, -11.5, 0.95),
    ];

    // ------------------------------------------------------------
    // Instanced 3D tumbling sakura petals (shader-driven!)
    // ------------------------------------------------------------
    const petalCount = window.innerWidth < 768 ? 50 : 96;

    // 8-point cupped petal contour fanned from center
    const baseGeo = new THREE.BufferGeometry();
    const contour: [number, number][] = [
      [0, 1.0],
      [0.62, 0.58],
      [0.88, 0.0],
      [0.58, -0.64],
      [0, -1.0],
      [-0.58, -0.64],
      [-0.88, 0.0],
      [-0.62, 0.58],
    ];
    const verts: number[] = [];
    for (let i = 0; i < contour.length; i++) {
      const [x1, y1] = contour[i];
      const [x2, y2] = contour[(i + 1) % contour.length];
      verts.push(0, 0, -0.1);
      verts.push(x1, y1, 0.22 * y1 * y1);
      verts.push(x2, y2, 0.22 * y2 * y2);
    }
    baseGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));

    const instGeo = new THREE.InstancedBufferGeometry();
    instGeo.copy(baseGeo as unknown as THREE.InstancedBufferGeometry);
    instGeo.instanceCount = petalCount;

    const seeds = new Float32Array(petalCount * 4);
    let s = 2027;
    const rand = () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
    for (let i = 0; i < petalCount; i++) {
      seeds[i * 4 + 0] = rand();
      seeds[i * 4 + 1] = rand();
      seeds[i * 4 + 2] = rand();
      seeds[i * 4 + 3] = rand();
    }
    instGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));

    const petalMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uPetal: { value: 0.09 },
        uEye: { value: new THREE.Vector3() },
      },
      vertexShader: `
        attribute vec4 aSeed;
        uniform float uTime;
        uniform float uPetal;
        uniform vec3 uEye;
        varying vec3 vColor;

        void main() {
          vec3 box = vec3(19.0, 9.5, 14.0);
          vec3 low = vec3(-9.5, -2.5, -9.0);

          vec3 base = aSeed.xyz * box + low;
          vec3 vel = vec3(0.45, -0.52 - 0.24 * aSeed.w, 0.18) * (0.7 + 0.5 * aSeed.w);
          vec3 q = base + vel * uTime;
          q.x += sin(uTime * 0.9 + aSeed.w * 40.0) * 0.6;
          q.z += cos(uTime * 0.7 + aSeed.x * 28.0) * 0.35;
          q = mod(q - low, box) + low;

          float a = uTime * (1.1 + aSeed.w * 2.1) + aSeed.x * 30.0;
          float b = uTime * (0.8 + aSeed.z * 1.4) + aSeed.y * 20.0;

          vec3 p = position * uPetal * (0.7 + 0.75 * aSeed.w);
          mat2 r1 = mat2(cos(a), -sin(a), sin(a), cos(a));
          mat2 r2 = mat2(cos(b), -sin(b), sin(b), cos(b));
          p.xy = r1 * p.xy;
          p.yz = r2 * p.yz;

          vec3 world = q + p;
          if (distance(world, uEye) < 0.8) {
            gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
            return;
          }

          // Oscillate between SmoochPage blush pink and soft white as it tumbles
          vColor = mix(vec3(0.98, 0.62, 0.78), vec3(1.0, 0.93, 0.96), 0.5 + 0.5 * sin(b));
          gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        void main() {
          gl_FragColor = vec4(vColor, 0.92);
        }
      `,
    });

    const petals = new THREE.Mesh(instGeo, petalMat);
    petals.frustumCulled = false;
    scene.add(petals);

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const w = parent.clientWidth || window.innerWidth;
      const h = parent.clientHeight || 680;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    window.addEventListener('resize', resize);

    let pointerX = 0;
    let pointerY = 0;
    const onMove = (e: MouseEvent) => {
      pointerX = (e.clientX / window.innerWidth - 0.5) * 0.65;
      pointerY = (e.clientY / window.innerHeight - 0.5) * 0.25;
    };
    window.addEventListener('mousemove', onMove, { passive: true });

    let raf = 0;
    const clock = new THREE.Clock();

    const renderFrame = () => {
      const t = prefersReduced ? 0 : clock.getElapsedTime();
      petalMat.uniforms.uTime.value = t;
      petalMat.uniforms.uEye.value.copy(camera.position);

      // Gentle camera breathing + subtle pointer parallax
      camera.position.x += (pointerX + Math.sin(t * 0.22) * 0.28 - camera.position.x) * 0.035;
      camera.position.y += (2.35 - pointerY + Math.cos(t * 0.18) * 0.08 - camera.position.y) * 0.035;
      camera.lookAt(0, 1.35, -6);

      // Subtle tree sway
      trees.forEach((tr, i) => {
        tr.rotation.z = Math.sin(t * 0.6 + i * 1.4) * 0.018;
      });

      renderer.render(scene, camera);
      if (!prefersReduced && isVisible) {
        raf = requestAnimationFrame(renderFrame);
      }
    };

    let isVisible = true;
    const observer =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              const nowVisible = entries.some((e) => e.isIntersecting);
              if (nowVisible === isVisible) return;
              isVisible = nowVisible;
              if (isVisible && !prefersReduced) {
                cancelAnimationFrame(raf);
                raf = requestAnimationFrame(renderFrame);
              } else {
                cancelAnimationFrame(raf);
              }
            },
            { threshold: 0.01 }
          )
        : null;
    observer?.observe(canvas);

    renderFrame();
    setReady(true);

    return () => {
      observer?.disconnect();
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', onMove);
      baseGeo.dispose();
      instGeo.dispose();
      petalMat.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 overflow-hidden z-0"
      style={{
        background:
          'linear-gradient(180deg, #CFE7FA 0%, #E7EEF9 34%, #FBE8F0 72%, #FFFBF7 100%)',
      }}
    >
      <canvas
        ref={canvasRef}
        className="block h-full w-full transition-opacity duration-[900ms] ease-out"
        style={{ opacity: ready ? 1 : 0 }}
      />
      {/* Cutiepage-style soft scrim so dark berry hero typography stays super crisp */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(255,251,247,0.72) 0%, rgba(255,251,247,0.28) 46%, rgba(255,251,247,0.88) 100%)',
        }}
      />
    </div>
  );
};
