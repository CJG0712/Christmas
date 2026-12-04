import React, { useMemo, useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { AppMode, AudioData, ThemePalette } from '../types';
import { TREE_HEIGHT, TREE_RADIUS_BASE } from '../constants';
import { buildParticleTargets } from '../lib/particleTargets';

interface Props {
  mode: AppMode;
  audioRef: React.MutableRefObject<AudioData>;
  count: number;
  theme: ThemePalette;
  treeColor1: string;
  treeColor2: string;
  treeBrightness: number;
  nebulaBrightness: number;
  sparkleIntensity: number;
  finaleLabel: string;
  finaleSubtitle: string;
}

function createStarburstTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  ctx.clearRect(0, 0, size, size);
  const halo = ctx.createRadialGradient(half, half, 0, half, half, half);
  halo.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  halo.addColorStop(0.14, 'rgba(245, 250, 255, 0.92)');
  halo.addColorStop(0.32, 'rgba(210, 232, 255, 0.52)');
  halo.addColorStop(0.62, 'rgba(180, 215, 255, 0.14)');
  halo.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  const drawRay = (angle: number, len: number, width: number, alpha: number) => {
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(angle);
    const grad = ctx.createLinearGradient(-len, 0, len, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.5, `rgba(255,255,255,${alpha})`);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, 0, len, width, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  drawRay(0, half * 0.96, 2.6, 0.96);
  drawRay(Math.PI / 2, half * 0.96, 2.6, 0.96);
  drawRay(Math.PI / 4, half * 0.72, 1.8, 0.68);
  drawRay(-Math.PI / 4, half * 0.72, 1.8, 0.68);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/** Smooth luminous helical silk ribbon wrapping the 3D tree */
function createSpiralRibbonGeometry(): THREE.TubeGeometry {
  const pts: THREE.Vector3[] = [];
  const steps = 180;
  const turns = 4.6;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const h = t * (TREE_HEIGHT * 0.93) - TREE_HEIGHT / 2;
    const cone = Math.pow(1 - t, 1.05);
    const r = cone * TREE_RADIUS_BASE * 1.05 + 0.16;
    const angle = t * turns * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(angle) * r, h, Math.sin(angle) * r));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, 220, 0.048, 8, false);
}

const VERTEX_SHADER = /* glsl */ `
  attribute float aTone;
  attribute float aSize;
  attribute float aPhase;
  attribute float aSpeed;
  attribute float aSparkle;
  attribute float aIsText;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uBeat;
  uniform float uHeartMode;
  uniform float uRingSwirl;
  uniform float uTextMode;
  uniform float uFinaleMode;
  uniform float uBrightness;
  uniform float uSparkleGain;
  uniform vec3 uColorCore;
  uniform vec3 uColorMid;
  uniform vec3 uColorDeep;
  uniform vec3 uColorAccent;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vSparkle;
  varying float vSparkleGain;

  void main() {
    vec3 pos = position;

    float wave = sin(uTime * aSpeed + aPhase);
    float isSteadyText = uTextMode * aIsText;
    float driftAmp = mix(0.055, 0.012, isSteadyText);
    pos.y += wave * driftAmp;
    pos.x += cos(uTime * aSpeed * 0.7 + aPhase) * driftAmp * 0.55;

    if (uRingSwirl > 0.01 && aIsText < 0.5) {
      float ang = uTime * 0.16 * uRingSwirl;
      float c = cos(ang);
      float s = sin(ang);
      vec2 rot = vec2(pos.x * c - pos.z * s, pos.x * s + pos.z * c);
      pos.x = mix(pos.x, rot.x, uRingSwirl);
      pos.z = mix(pos.z, rot.y, uRingSwirl);
    }

    float pulseStrength = max(uHeartMode, uFinaleMode * (1.0 - aIsText) * 0.65);
    if (pulseStrength > 0.01) {
      float cycle = fract(uTime * 0.85);
      float pulse1 = exp(-pow((cycle - 0.14) * 14.0, 2.0));
      float pulse2 = exp(-pow((cycle - 0.30) * 16.0, 2.0)) * 0.62;
      float beatScale = 1.0 + (pulse1 + pulse2) * (0.068 + uBeat * 0.035) * pulseStrength;
      vec3 center = vec3(0.0, mix(2.2, 1.65, uFinaleMode), 0.0);
      pos = center + (pos - center) * beatScale;
    }

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    vec3 col;
    if (aTone < 0.24) {
      col = mix(uColorCore, uColorMid, aTone / 0.24);
    } else if (aTone < 0.78) {
      col = mix(uColorMid, uColorDeep, (aTone - 0.24) / 0.54);
    } else {
      col = mix(uColorDeep, uColorAccent, (aTone - 0.78) / 0.22);
    }

    if (isSteadyText > 0.01) {
      vec3 textTint = mix(uColorCore, uColorMid, 0.30);
      col = mix(col, textTint, isSteadyText);
    }

    if (uHeartMode > 0.01) {
      float distFromHeart = length(pos - vec3(0.0, 2.2, 0.0));
      float rim = smoothstep(1.2, 4.3, distFromHeart);
      vec3 heartCol = mix(uColorDeep, uColorMid, 0.45 + rim * 0.45);
      col = mix(col, mix(heartCol, uColorCore, rim * 0.36), uHeartMode * 0.75);
    }

    if (uFinaleMode > 0.01 && aIsText < 0.5) {
      float blend = (0.5 + 0.5 * sin(aPhase + uTime * 0.9)) * 0.36 * uFinaleMode;
      col = mix(col, uColorAccent, blend);
    }

    float twinkle = 0.58 + 0.42 * sin(uTime * aSpeed * 1.45 + aPhase);
    float sWave = max(0.001, sin(uTime * aSpeed * 1.8 + aPhase));
    float sparkleFlash = aSparkle > 0.5
      ? pow(sWave, 6.5) * 0.92 * uSparkleGain
      : 0.0;
    float beatBoost = 1.0 + uBeat * (aSparkle > 0.5 ? 0.65 : 0.25);

    float baseAlpha = mix(0.20, 0.46, isSteadyText);
    vColor = col * (0.86 * uBrightness + sparkleFlash * 0.78 + uBeat * 0.22);
    vAlpha = clamp((baseAlpha + 0.20 * twinkle) * (0.82 + 0.22 * uBrightness) * (1.0 + sparkleFlash * 0.42), 0.08, 0.80);
    vSparkle = aSparkle;
    vSparkleGain = uSparkleGain;

    float textSizeScale = mix(1.0, 0.58, isSteadyText);
    float basePt = aSize * textSizeScale * (1.0 + sparkleFlash * 0.45) * beatBoost;
    gl_PointSize = clamp(basePt * uPixelRatio * (78.0 / max(-mvPosition.z, 1.0)), 1.3, 24.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vSparkle;
  varying float vSparkleGain;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    float core = exp(-d * d * 42.0);
    float halo = smoothstep(0.5, 0.08, d) * 0.25;
    float alpha = (core + halo) * vAlpha;

    if (vSparkle > 0.5 && vSparkleGain > 0.02) {
      float rayX = exp(-abs(uv.y) * 34.0) * smoothstep(0.5, 0.0, abs(uv.x));
      float rayY = exp(-abs(uv.x) * 34.0) * smoothstep(0.5, 0.0, abs(uv.y));
      alpha += (rayX + rayY) * 0.54 * vAlpha * vSparkleGain;
    }

    vec3 finalColor = mix(vColor, vec3(0.96, 0.98, 1.0), core * 0.28);
    gl_FragColor = vec4(finalColor, clamp(alpha, 0.0, 0.90));
  }
`;

const ParticleTree: React.FC<Props> = ({
  mode,
  audioRef,
  count,
  theme,
  treeColor1,
  treeColor2,
  treeBrightness,
  nebulaBrightness,
  sparkleIntensity,
  finaleLabel,
  finaleSubtitle,
}) => {
  const pointsRef = useRef<THREE.Points>(null);
  const starGroupRef = useRef<THREE.Group>(null);
  const starLightRef = useRef<THREE.PointLight>(null);
  const starSpriteRef = useRef<THREE.Sprite>(null);
  const crownCoreRef = useRef<THREE.Mesh>(null);
  const crownOuterRef = useRef<THREE.Mesh>(null);
  const crownHaloRef = useRef<THREE.Mesh>(null);
  const silkRibbonRef = useRef<THREE.Mesh>(null);

  const targets = useMemo(
    () => buildParticleTargets(count, finaleLabel, finaleSubtitle),
    [count, finaleLabel, finaleSubtitle]
  );
  const starTexture = useMemo(() => createStarburstTexture(), []);
  const ribbonGeo = useMemo(() => createSpiralRibbonGeometry(), []);

  useEffect(() => {
    return () => {
      starTexture.dispose();
      ribbonGeo.dispose();
    };
  }, [starTexture, ribbonGeo]);

  // Preserve current particle positions across live slogan/subtitle edits so text morphs fluidly in place!
  const currentPositions = useMemo(() => new Float32Array(targets.tree), [count]);

  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(currentPositions, 3));
    geo.setAttribute('aTone', new THREE.BufferAttribute(targets.tone, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(targets.size, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(targets.phase, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(targets.speed, 1));
    geo.setAttribute('aSparkle', new THREE.BufferAttribute(targets.sparkle, 1));
    geo.setAttribute('aIsText', new THREE.BufferAttribute(targets.isText, 1));
    return geo;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPositions, count]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uBeat: { value: 0 },
      uHeartMode: { value: 0 },
      uRingSwirl: { value: 0 },
      uTextMode: { value: 0 },
      uFinaleMode: { value: 0 },
      uBrightness: { value: 1.0 },
      uSparkleGain: { value: 1.0 },
      uColorCore: { value: new THREE.Color(theme.particleCore) },
      uColorMid: { value: new THREE.Color(treeColor1) },
      uColorDeep: { value: new THREE.Color(treeColor2) },
      uColorAccent: { value: new THREE.Color(theme.particleAccent) },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  useEffect(() => {
    uniforms.uColorCore.value.set(theme.particleCore);
    uniforms.uColorMid.value.set(treeColor1);
    uniforms.uColorDeep.value.set(treeColor2);
    uniforms.uColorAccent.value.set(theme.particleAccent);
  }, [theme, treeColor1, treeColor2, uniforms]);

  const starScaleRef = useRef(1);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.getElapsedTime();
    const beat = audioRef.current.averageFrequency / 255;

    const isTextFormation =
      mode === AppMode.RING_TEXT ||
      mode === AppMode.LOVE_520 ||
      mode === AppMode.LOVE_1314 ||
      mode === AppMode.LOVE_5201314;

    const targetBrightness =
      mode === AppMode.TREE ? treeBrightness / 100 : nebulaBrightness / 100;

    uniforms.uTime.value = t;
    uniforms.uBeat.value = THREE.MathUtils.lerp(uniforms.uBeat.value, beat, dt * 8);
    uniforms.uHeartMode.value = THREE.MathUtils.lerp(
      uniforms.uHeartMode.value,
      mode === AppMode.HEART ? 1 : 0,
      dt * 4.2
    );
    uniforms.uRingSwirl.value = THREE.MathUtils.lerp(
      uniforms.uRingSwirl.value,
      mode === AppMode.RING_TEXT ? 1 : 0,
      dt * 4.2
    );
    uniforms.uTextMode.value = THREE.MathUtils.lerp(
      uniforms.uTextMode.value,
      isTextFormation ? 1 : 0,
      dt * 4.4
    );
    uniforms.uFinaleMode.value = THREE.MathUtils.lerp(
      uniforms.uFinaleMode.value,
      mode === AppMode.LOVE_5201314 ? 1 : 0,
      dt * 4.0
    );
    uniforms.uBrightness.value = THREE.MathUtils.lerp(uniforms.uBrightness.value, targetBrightness, dt * 5);
    uniforms.uSparkleGain.value = THREE.MathUtils.lerp(
      uniforms.uSparkleGain.value,
      sparkleIntensity / 100,
      dt * 6
    );

    const targetArr =
      mode === AppMode.TREE
        ? targets.tree
        : mode === AppMode.GALAXY
        ? targets.galaxy
        : mode === AppMode.RING_TEXT
        ? targets.ringText
        : mode === AppMode.HEART
        ? targets.heart
        : mode === AppMode.LOVE_520
        ? targets.love520
        : mode === AppMode.LOVE_1314
        ? targets.love1314
        : targets.love5201314;

    const posAttr = geometry.attributes.position as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const lerpSpeed = 1 - Math.exp(-dt * 3.8);
    const len = count * 3;

    for (let i = 0; i < len; i++) {
      arr[i] += (targetArr[i] - arr[i]) * lerpSpeed;
    }
    posAttr.needsUpdate = true;

    const targetTreeDeco = mode === AppMode.TREE ? 1 : 0;
    starScaleRef.current = THREE.MathUtils.lerp(starScaleRef.current, targetTreeDeco, dt * 4.8);
    const p = starScaleRef.current;

    if (starGroupRef.current) {
      starGroupRef.current.visible = p > 0.01;
      const breath = 1 + Math.sin(t * 2.5) * 0.09 + beat * 0.28;
      starGroupRef.current.scale.setScalar(p * breath);
    }
    if (crownCoreRef.current) {
      crownCoreRef.current.rotation.y = t * 0.7;
      crownCoreRef.current.rotation.z = Math.sin(t * 0.9) * 0.15;
    }
    if (crownOuterRef.current) {
      crownOuterRef.current.rotation.y = -t * 0.45;
      crownOuterRef.current.rotation.x = t * 0.25;
    }
    if (crownHaloRef.current) {
      crownHaloRef.current.rotation.z = t * 0.55;
      crownHaloRef.current.rotation.x = Math.PI * 0.36 + Math.sin(t * 0.8) * 0.15;
    }
    if (starSpriteRef.current) {
      const spriteScale = (4.1 + Math.sin(t * 2.8) * 0.38 + beat * 1.15) * (0.75 + 0.25 * (treeBrightness / 100));
      starSpriteRef.current.scale.set(spriteScale, spriteScale, 1);
    }
    if (starLightRef.current) {
      starLightRef.current.intensity =
        (7 + beat * 14 + Math.sin(t * 2.2) * 1.2) * p * (treeBrightness / 100);
    }
    if (silkRibbonRef.current) {
      silkRibbonRef.current.visible = p > 0.02;
      const mat = silkRibbonRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = (0.42 + Math.sin(t * 2.1) * 0.08 + beat * 0.15) * p;
    }
  });

  return (
    <group>
      {/* Radiant Multi-Layered Diamond Starburst Crown */}
      <group ref={starGroupRef} position={[0, TREE_HEIGHT / 2 + 0.72, 0]}>
        <pointLight ref={starLightRef} distance={30} decay={2} color={treeColor1} intensity={7} />
        <mesh ref={crownCoreRef}>
          <octahedronGeometry args={[0.42, 0]} />
          <meshBasicMaterial color="#ffffff" toneMapped={false} />
        </mesh>
        <mesh ref={crownOuterRef} scale={[0.74, 0.74, 0.74]}>
          <octahedronGeometry args={[0.92, 0]} />
          <meshStandardMaterial
            color={theme.starColor}
            emissive={treeColor1}
            emissiveIntensity={1.65}
            metalness={0.9}
            roughness={0.1}
            transparent
            opacity={0.78}
            toneMapped={false}
          />
        </mesh>
        {/* Delicate tilted orbital crystal halo around apex star */}
        <mesh ref={crownHaloRef}>
          <torusGeometry args={[1.08, 0.024, 12, 64]} />
          <meshBasicMaterial
            color={theme.starColor}
            transparent
            opacity={0.72}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
        <sprite ref={starSpriteRef} scale={[4.1, 4.1, 1]}>
          <spriteMaterial
            map={starTexture}
            color={treeColor1}
            transparent
            opacity={0.96}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            toneMapped={false}
          />
        </sprite>
      </group>

      {/* Luminous 3D Helical Silk Light Ribbon */}
      <mesh ref={silkRibbonRef} geometry={ribbonGeo} renderOrder={2}>
        <meshBasicMaterial
          color={treeColor1}
          transparent
          opacity={0.44}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      <points ref={pointsRef} geometry={geometry} frustumCulled={false} renderOrder={2}>
        <shaderMaterial
          vertexShader={VERTEX_SHADER}
          fragmentShader={FRAGMENT_SHADER}
          uniforms={uniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  );
};

export default ParticleTree;
