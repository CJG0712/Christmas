import React, { useMemo, useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ThemePalette } from '../types';

interface Props {
  theme: ThemePalette;
  auroraColor: string;
  nebulaBrightness: number;
}

/** Deep twilight nebula sky dome shader with soft Milky Way band */
const SKY_VERTEX = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAGMENT = /* glsl */ `
  uniform vec3 uBg;
  uniform vec3 uZenith;
  uniform vec3 uAurora;
  uniform vec3 uAccent;
  uniform float uTime;
  uniform float uGain;
  varying vec3 vWorldDir;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p *= 2.04;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 d = normalize(vWorldDir);
    float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);

    // Rich midnight horizon-to-zenith gradient
    vec3 col = mix(uBg * 0.72, uZenith, smoothstep(0.18, 0.78, h));

    // Diagonal Milky Way cosmic nebula band
    float bandCoord = d.x * 0.58 + d.y * 0.81;
    float milkyBand = exp(-pow((bandCoord - 0.12) * 3.1, 2.0));
    vec2 nebUv = vec2(atan(d.z, d.x) * 2.2, d.y * 4.5);
    float cloud = fbm(nebUv + vec2(uTime * 0.012, -uTime * 0.008));
    float cloudDetail = fbm(nebUv * 2.1 - vec2(uTime * 0.015, 0.0));

    vec3 nebula = mix(uAurora, uAccent, cloudDetail) * milkyBand * cloud * 0.34 * uGain;
    col += nebula;

    // Soft distant horizon mist glow
    float horizonGlow = exp(-pow((d.y + 0.06) * 5.2, 2.0));
    col += uAurora * horizonGlow * 0.14 * uGain;

    gl_FragColor = vec4(col, 1.0);
  }
`;

/** Multi-curtain flowing Nordic Aurora Borealis ribbon shader */
const AURORA_CURTAIN_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 p = position;
    float sway = sin(uv.x * 6.2831 * 1.5 + uTime * 0.32 + uSeed) * 1.4
               + cos(uv.x * 6.2831 * 3.0 - uTime * 0.24 + uSeed * 2.0) * 0.65;
    p.z += sway;
    p.y += sin(uv.x * 6.2831 * 2.0 + uTime * 0.2 + uSeed) * 0.7;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const AURORA_CURTAIN_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;
  uniform float uGain;
  uniform vec3 uColorLow;
  uniform vec3 uColorHigh;
  varying vec2 vUv;

  float hash(float n) { return fract(sin(n) * 43758.5453); }
  float noise1D(float x) {
    float i = floor(x);
    float f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(hash(i), hash(i + 1.0), f);
  }

  void main() {
    float x = vUv.x;
    float y = vUv.y;

    // Vertical luminous aurora pillars / silk folds (safe clamp prevents D3D11 pow(0, frac) NaN!)
    float fold1 = noise1D(x * 16.0 + uTime * 0.28 + uSeed);
    float fold2 = noise1D(x * 34.0 - uTime * 0.42 + uSeed * 1.7);
    float rays = pow(clamp(0.45 * fold1 + 0.55 * fold2, 0.001, 1.0), 1.65);

    // Bright lower curtain edge tapering softly upward into the night sky
    float verticalProfile = smoothstep(0.0, 0.26, y) * pow(clamp(1.0 - y, 0.001, 1.0), 1.45);
    float edgeMask = smoothstep(0.0, 0.18, x) * smoothstep(1.0, 0.82, x);

    vec3 col = mix(uColorLow, uColorHigh, smoothstep(0.15, 0.82, y));
    float alpha = clamp(verticalProfile * (0.28 + 0.95 * rays) * edgeMask * 0.36 * uGain, 0.0, 0.85);

    gl_FragColor = vec4(clamp(col * (1.1 + rays * 0.7), 0.0, 3.0), alpha);
  }
`;

/** Procedural soft moon glow texture */
function createMoonTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  // Ethereal halo
  const halo = ctx.createRadialGradient(half, half, 12, half, half, half);
  halo.addColorStop(0.0, 'rgba(255, 255, 255, 0.95)');
  halo.addColorStop(0.16, 'rgba(235, 246, 255, 0.88)');
  halo.addColorStop(0.24, 'rgba(186, 230, 253, 0.36)');
  halo.addColorStop(0.55, 'rgba(125, 211, 252, 0.08)');
  halo.addColorStop(1.0, 'rgba(125, 211, 252, 0.0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // Subtle crescent cutout shadow for romantic poetic moon silhouette
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  ctx.arc(half + 13, half - 10, 22, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.68)';
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/** Procedural shooting star streak texture */
function createMeteorTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 32;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, h / 2, w, h / 2);
  grad.addColorStop(0.0, 'rgba(255,255,255,0)');
  grad.addColorStop(0.65, 'rgba(186,230,253,0.45)');
  grad.addColorStop(0.92, 'rgba(255,255,255,0.95)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(w * 0.55, h / 2, w * 0.45, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Cinematic Multi-Layered Night Sky Backdrop:
 * 1. Deep Cosmic Nebula & Milky Way Sky Dome
 * 2. Three curved silk-draped Aurora Borealis Curtains
 * 3. Ethereal Glowing Winter Crescent Moon Halo
 * 4. Periodic Diagonal Shooting Stars (流星)
 */
const NightSkyBackdrop: React.FC<Props> = ({ theme, auroraColor, nebulaBrightness }) => {
  const meteor1Ref = useRef<THREE.Mesh>(null);
  const meteor2Ref = useRef<THREE.Mesh>(null);

  const moonTex = useMemo(() => createMoonTexture(), []);
  const meteorTex = useMemo(() => createMeteorTexture(), []);

  useEffect(() => {
    return () => {
      moonTex.dispose();
      meteorTex.dispose();
    };
  }, [moonTex, meteorTex]);

  const skyUniforms = useMemo(
    () => ({
      uBg: { value: new THREE.Color(theme.bg) },
      uZenith: { value: new THREE.Color(theme.bgGradientTop) },
      uAurora: { value: new THREE.Color(auroraColor) },
      uAccent: { value: new THREE.Color(theme.particleAccent) },
      uTime: { value: 0 },
      uGain: { value: nebulaBrightness / 100 },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const curtainAUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSeed: { value: 1.2 },
      uGain: { value: nebulaBrightness / 100 },
      uColorLow: { value: new THREE.Color(auroraColor) },
      uColorHigh: { value: new THREE.Color(theme.particleAccent) },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const curtainBUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSeed: { value: 4.7 },
      uGain: { value: nebulaBrightness / 100 },
      uColorLow: { value: new THREE.Color(theme.auroraA) },
      uColorHigh: { value: new THREE.Color(auroraColor) },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  useEffect(() => {
    const gain = nebulaBrightness / 100;
    skyUniforms.uBg.value.set(theme.bg);
    skyUniforms.uZenith.value.set(theme.bgGradientTop);
    skyUniforms.uAurora.value.set(auroraColor);
    skyUniforms.uAccent.value.set(theme.particleAccent);
    skyUniforms.uGain.value = gain;

    curtainAUniforms.uColorLow.value.set(auroraColor);
    curtainAUniforms.uColorHigh.value.set(theme.particleAccent);
    curtainAUniforms.uGain.value = gain;

    curtainBUniforms.uColorLow.value.set(theme.auroraA);
    curtainBUniforms.uColorHigh.value.set(auroraColor);
    curtainBUniforms.uGain.value = gain * 0.85;
  }, [theme, auroraColor, nebulaBrightness, skyUniforms, curtainAUniforms, curtainBUniforms]);

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    skyUniforms.uTime.value = t;
    curtainAUniforms.uTime.value = t;
    curtainBUniforms.uTime.value = t;

    // Periodic graceful diagonal shooting stars
    const animateMeteor = (
      mesh: THREE.Mesh | null,
      period: number,
      offset: number,
      startX: number,
      startY: number,
      vx: number,
      vy: number
    ) => {
      if (!mesh) return;
      const cycle = (t + offset) % period;
      const activeDur = 1.45;
      if (cycle < activeDur) {
        const p = cycle / activeDur;
        mesh.visible = true;
        mesh.position.set(startX + vx * p, startY + vy * p, -32);
        const mat = mesh.material as THREE.MeshBasicMaterial;
        mat.opacity = Math.sin(p * Math.PI) * 0.92;
      } else {
        mesh.visible = false;
      }
    };

    animateMeteor(meteor1Ref.current, 7.5, 1.2, -22, 16, 36, -15);
    animateMeteor(meteor2Ref.current, 11.2, 5.8, 20, 18, -32, -14);
  });

  return (
    <group>
      {/* 1. Deep Cosmic Twilight & Milky Way Sky Dome */}
      <mesh>
        <sphereGeometry args={[72, 32, 24]} />
        <shaderMaterial
          vertexShader={SKY_VERTEX}
          fragmentShader={SKY_FRAGMENT}
          uniforms={skyUniforms}
          side={THREE.BackSide}
          depthWrite={false}
        />
      </mesh>

      {/* 2. Curved Multi-Layer Flowing Aurora Borealis Curtains */}
      <mesh position={[0, 7.5, -24]} rotation={[0.08, 0, -0.05]}>
        <planeGeometry args={[68, 21, 64, 8]} />
        <shaderMaterial
          vertexShader={AURORA_CURTAIN_VERTEX}
          fragmentShader={AURORA_CURTAIN_FRAGMENT}
          uniforms={curtainAUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          side={THREE.DoubleSide}
        />
      </mesh>

      <mesh position={[3, 4.5, -31]} rotation={[-0.05, 0.14, 0.08]}>
        <planeGeometry args={[76, 24, 64, 8]} />
        <shaderMaterial
          vertexShader={AURORA_CURTAIN_VERTEX}
          fragmentShader={AURORA_CURTAIN_FRAGMENT}
          uniforms={curtainBUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* 3. Ethereal Winter Crescent Moon Halo (upper-left sky) */}
      <sprite position={[-12.8, 7.6, -26]} scale={[8.8, 8.8, 1]}>
        <spriteMaterial
          map={moonTex}
          color={theme.starColor}
          transparent
          opacity={0.74}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>

      {/* 4. Periodic Shooting Stars */}
      <mesh ref={meteor1Ref} visible={false} rotation={[0, 0, -0.39]}>
        <planeGeometry args={[8.5, 0.48]} />
        <meshBasicMaterial
          map={meteorTex}
          color={theme.starColor}
          transparent
          opacity={0}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </mesh>

      <mesh ref={meteor2Ref} visible={false} rotation={[0, 0, Math.PI + 0.41]}>
        <planeGeometry args={[7.2, 0.42]} />
        <meshBasicMaterial
          map={meteorTex}
          color={theme.particleAccent}
          transparent
          opacity={0}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
};

export default NightSkyBackdrop;
