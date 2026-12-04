import React, { useMemo, useRef, useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { ThemePalette } from '../types';
import { TREE_HEIGHT } from '../constants';
import { createSculptedReindeerGeometries, ReindeerGeometrySet } from '../lib/reindeerGeometry';

interface Props {
  colorBurstId: number;
  theme: ThemePalette;
  accentColor: string;
  secondaryColor: string;
  alwaysRun?: boolean;
}

const CELEBRATION_DURATION = 16.0;
const WHITE_COLOR = new THREE.Color('#ffffff');
const WARM_GOLD_COLOR = new THREE.Color('#ffe5a8');
const GROUND_Y = -TREE_HEIGHT / 2 - 0.26;

/**
 * Celestial Crystal-Velvet Stag Shader:
 * - Warm sculpted pearlescent coat (preserving golden-fawn back -> snow-ivory belly vertex colors)
 * - Radiant Fresnel rim luminescence in starlight gold + exact target theme color (harmonizes 100% with the glowing tree!)
 * - Built-in analytical ray-vs-evergreen-cone occlusion so behind-the-tree stags vanish naturally behind dense pine boughs (ZERO clipping!)
 */
const STAG_VERTEX_SHADER = /* glsl */ `
  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying vec3 vColor;

  void main() {
    vColor = color;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const STAG_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uThemeColor;
  uniform vec3 uWarmRim;
  uniform float uOpacity;
  uniform float uFrontBoost;
  uniform float uTime;
  uniform float uIsAntler;

  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying vec3 vColor;

  void main() {
    vec3 ro = cameraPosition;
    vec3 toFrag = vWorldPos - ro;
    float distToFrag = length(toFrag);
    vec3 rd = toFrag / max(distToFrag, 0.0001);

    // Analytical ray-vs-tree-cone occlusion test (prevents behind-tree stag from visually clipping through translucent particles)
    float denom = max(rd.x * rd.x + rd.z * rd.z, 0.0001);
    float tAxis = -(ro.x * rd.x + ro.z * rd.z) / denom;
    float treeOcclude = 0.0;
    if (tAxis > 0.0 && tAxis < distToFrag - 1.2) {
      vec3 closest = ro + rd * tAxis;
      if (closest.y > -7.5 && closest.y < 7.6) {
        float hNorm = clamp((closest.y + 7.5) / 15.0, 0.0, 1.0);
        float coneR = (1.0 - hNorm) * 5.4;
        float radialDist = length(closest.xz);
        treeOcclude = 1.0 - smoothstep(coneR * 0.56, coneR * 1.04, radialDist);
      }
    }

    float finalAlpha = uOpacity * (1.0 - treeOcclude * 0.88);
    if (finalAlpha < 0.02) discard;

    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(cameraPosition - vWorldPos);

    // Studio key light from tree crown + gentle moonlight fill
    vec3 L1 = normalize(vec3(-0.35, 0.82, 0.55));
    vec3 L2 = normalize(vec3(0.55, 0.25, -0.45));
    float diff1 = max(dot(N, L1), 0.0);
    float diff2 = max(dot(N, L2), 0.0);

    // Velvet wrap diffuse lighting for plush organic storybook feel
    float wrapDiff = clamp((dot(N, L1) + 0.55) / 1.55, 0.0, 1.0);
    float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
    float fresnel = pow(max(0.001, 1.0 - ndotv), 2.15);

    // Soft specular silk highlight
    vec3 H = normalize(L1 + V);
    float spec = pow(max(0.001, dot(N, H)), 24.0) * 0.42;

    // Rich sculpted storybook chestnut-gold back & ivory-cream belly contrast (below bloom washout!)
    vec3 baseCoat = mix(vColor, mix(vColor, uThemeColor, 0.16), 0.35);
    vec3 litCoat = baseCoat * (0.44 + 0.50 * wrapDiff + 0.18 * diff2);

    // Radiant crystal-starlight rim glow along antlers, arched neck, and leaping legs
    vec3 rimCol = mix(uWarmRim, uThemeColor, 0.50);
    vec3 finalCol = litCoat + rimCol * (fresnel * (0.78 + 0.38 * uFrontBoost) + spec * 0.85);

    // Royal antlers glow extra luminous like sculpted starlight gold jewelry
    if (uIsAntler > 0.5) {
      float shimmer = 0.90 + 0.10 * sin(uTime * 3.5 + vWorldPos.y * 2.5);
      finalCol = mix(finalCol, mix(uWarmRim, uThemeColor, 0.32) * 1.38 * shimmer, 0.60);
      finalCol = clamp(finalCol, vec3(0.0), vec3(1.62));
    } else {
      finalCol *= mix(0.84, 1.02, uFrontBoost);
      finalCol = clamp(finalCol, vec3(0.0), vec3(1.18));
    }

    gl_FragColor = vec4(finalCol, finalAlpha);
  }
`;

/**
 * Flowing 3D Crimson-Velvet Christmas Scarf Ribbon Shader:
 * Real 3D wind-wave cloth undulation streaming behind the running stag!
 */
const SCARF_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uPhase;

  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec3 pos = position;
    float trail = uv.y; // 0 at neck -> 1 at trailing tassel tip

    // Flowing silk wave propagating smoothly backward from the neck
    float waveX = sin(trail * 7.5 - uTime * 9.5 + uPhase) * 0.17 * trail;
    float waveY = cos(trail * 5.8 - uTime * 8.2 + uPhase * 1.3) * 0.13 * trail;
    // Slight outward centrifugal trail drift on turns
    pos.x += waveX - 0.10 * trail * trail;
    pos.y += waveY + 0.08 * trail;

    vec4 wp = modelMatrix * vec4(pos, 1.0);
    vWorldPos = wp.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SCARF_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uThemeColor;
  uniform float uOpacity;
  uniform float uFrontBoost;

  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;

  void main() {
    vec3 ro = cameraPosition;
    vec3 toFrag = vWorldPos - ro;
    float distToFrag = length(toFrag);
    vec3 rd = toFrag / max(distToFrag, 0.0001);

    float denom = max(rd.x * rd.x + rd.z * rd.z, 0.0001);
    float tAxis = -(ro.x * rd.x + ro.z * rd.z) / denom;
    float treeOcclude = 0.0;
    if (tAxis > 0.0 && tAxis < distToFrag - 1.2) {
      vec3 closest = ro + rd * tAxis;
      if (closest.y > -7.5 && closest.y < 7.6) {
        float hNorm = clamp((closest.y + 7.5) / 15.0, 0.0, 1.0);
        float coneR = (1.0 - hNorm) * 5.4;
        treeOcclude = 1.0 - smoothstep(coneR * 0.56, coneR * 1.04, length(closest.xz));
      }
    }

    float finalAlpha = uOpacity * (1.0 - treeOcclude * 0.88);
    if (finalAlpha < 0.02) discard;

    // Delicate knitted fringe notches at the very tip (vUv.y > 0.90)
    if (vUv.y > 0.89) {
      float fringe = fract(vUv.x * 6.0);
      if (fringe > 0.55) discard;
    }

    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float fresnel = pow(max(0.001, 1.0 - abs(dot(N, V))), 1.9);

    // Rich festive ruby-crimson velvet with delicate woven rib texture & warm golden-theme rim shimmer
    float knitRib = 0.92 + 0.08 * sin(vUv.y * 52.0);
    vec3 crimson = vec3(0.84, 0.14, 0.22) * knitRib;
    vec3 warmGold = vec3(1.0, 0.88, 0.65);
    vec3 col = crimson * (0.72 + 0.35 * uFrontBoost) + mix(warmGold, uThemeColor, 0.4) * fresnel * 0.55;
    col = clamp(col, vec3(0.0), vec3(1.5));

    gl_FragColor = vec4(col, finalAlpha);
  }
`;

/** Parametric 3D heart outline tube + translucent inner heart shape */
function createHeartGeometries() {
  const curvePts: THREE.Vector3[] = [];
  const segs = 72;
  for (let i = 0; i <= segs; i++) {
    const t = (i / segs) * Math.PI * 2;
    const x = 16 * Math.pow(Math.sin(t), 3) * 0.082;
    const y =
      (13 * Math.cos(t) -
        5 * Math.cos(2 * t) -
        2 * Math.cos(3 * t) -
        Math.cos(4 * t)) *
      0.082;
    const z = Math.sin(t * 2) * 0.06;
    curvePts.push(new THREE.Vector3(x, y, z));
  }
  const curve = new THREE.CatmullRomCurve3(curvePts, true);
  const tubeGeo = new THREE.TubeGeometry(curve, 120, 0.072, 10, true);
  const outerHaloGeo = new THREE.TubeGeometry(curve, 96, 0.145, 8, true);

  const shape = new THREE.Shape();
  for (let i = 0; i <= segs; i++) {
    const t = (i / segs) * Math.PI * 2;
    const x = 16 * Math.pow(Math.sin(t), 3) * 0.078;
    const y =
      (13 * Math.cos(t) -
        5 * Math.cos(2 * t) -
        2 * Math.cos(3 * t) -
        Math.cos(4 * t)) *
      0.078;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const fillGeo = new THREE.ShapeGeometry(shape, 48);

  const sparkleCount = 44;
  const sparklePositions = new Float32Array(sparkleCount * 3);
  for (let i = 0; i < sparkleCount; i++) {
    const t = (i / sparkleCount) * Math.PI * 2;
    const jitter = 1 + Math.sin(i * 19.3) * 0.14;
    const x = 16 * Math.pow(Math.sin(t), 3) * 0.088 * jitter;
    const y =
      (13 * Math.cos(t) -
        5 * Math.cos(2 * t) -
        2 * Math.cos(3 * t) -
        Math.cos(4 * t)) *
      0.088 *
      jitter;
    const z = Math.cos(i * 7.7) * 0.24;
    sparklePositions[i * 3] = x;
    sparklePositions[i * 3 + 1] = y;
    sparklePositions[i * 3 + 2] = z;
  }
  const sparkleGeo = new THREE.BufferGeometry();
  sparkleGeo.setAttribute('position', new THREE.BufferAttribute(sparklePositions, 3));

  return { tubeGeo, outerHaloGeo, fillGeo, sparkleGeo };
}

function createBurstHeartTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  const halo = ctx.createRadialGradient(cx, cy, 4, cx, cy, size * 0.48);
  halo.addColorStop(0, 'rgba(255,255,255,0.88)');
  halo.addColorStop(0.42, 'rgba(255,255,255,0.34)');
  halo.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(cx, cy + 4);
  ctx.beginPath();
  ctx.moveTo(0, 26);
  ctx.bezierCurveTo(-38, -2, -35, -32, -16, -32);
  ctx.bezierCurveTo(-5, -32, 0, -21, 0, -14);
  ctx.bezierCurveTo(0, -21, 5, -32, 16, -32);
  ctx.bezierCurveTo(35, -32, 38, -2, 0, 26);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = '#ffffff';
  ctx.shadowBlur = 14;
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createSparkleDotTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.28, 'rgba(255,255,255,0.72)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createGroundHaloTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 4, half, half, half);
  grad.addColorStop(0, 'rgba(255,255,255,0.68)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.28)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

interface StagOrbitSpec {
  id: number;
  radius: number; // Guaranteed >= +2.6 world units outside tree boughs, ribbons, gifts, and hanging photos!
  baseY: number;
  leapAmp: number;
  speed: number;
  startAngle: number;
  scale: number;
  gaitSpeed: number; // gallop cycles per second
  gaitOffset: number;
}

/**
 * Two majestic, gracefully proportioned Celestial Royal Stags soaring in harmony around the Christmas tree:
 * Clean, balanced, Disney-level composition with zero clutter and mathematically guaranteed ZERO clipping!
 */
const STAG_ORBITS: StagOrbitSpec[] = [
  // Grand Lead Royal Stag soaring cleanly along the foreground lower-mid sky
  {
    id: 0,
    radius: 8.95,
    baseY: -4.15,
    leapAmp: 0.96,
    speed: 0.50,
    startAngle: 0.95,
    scale: 1.56,
    gaitSpeed: 1.38,
    gaitOffset: 0.0,
  },
  // Graceful Companion Stag soaring slightly higher on the opposite side of the tree
  {
    id: 1,
    radius: 9.45,
    baseY: -2.45,
    leapAmp: 1.05,
    speed: 0.47,
    startAngle: 3.85,
    scale: 1.40,
    gaitSpeed: 1.32,
    gaitOffset: 2.8,
  },
];

// Authentic 6-keyframe Disney galloping kinematics matching the user's 6-frame reference sheet!
// [frontUpperX, frontKneeX, hindUpperX, hindHockX, bodyPitchX, verticalLift]
// Note: for +Z-facing stag, negative rotX swings leg FORWARD (+Z), positive rotX swings leg BACKWARD (-Z)
const GALLOP_KEYFRAMES: [number, number, number, number, number, number][] = [
  [-0.92, 0.14, 0.88, -0.18, 0.03, 0.88],  // 0: Full extended airborne leap!
  [-0.58, 0.24, 0.42, 0.22, 0.10, 0.36],   // 1: Front reaching gracefully down
  [0.18, 0.88, -0.36, 0.65, 0.04, 0.06],   // 2: Mid-stride gather beneath belly
  [-0.36, 1.42, -0.78, 0.84, -0.06, 0.30], // 3: Tucked coiled power gather!
  [-0.52, 1.05, 0.86, -0.16, -0.20, 0.74], // 4: Explosive hind-leg launch upward!
  [-0.86, 0.35, 0.96, -0.24, -0.10, 1.00], // 5: High soaring crest!
];

function sampleGallopPose(cycleFloat: number): [number, number, number, number, number, number] {
  const n = GALLOP_KEYFRAMES.length;
  const f = ((cycleFloat % n) + n) % n;
  const i0 = Math.floor(f);
  const i1 = (i0 + 1) % n;
  const u = f - i0;
  // Smooth cubic Hermite interpolation -> velvety fluid 60fps Disney stride!
  const s = u * u * (3 - 2 * u);
  const k0 = GALLOP_KEYFRAMES[i0];
  const k1 = GALLOP_KEYFRAMES[i1];
  return [
    k0[0] + (k1[0] - k0[0]) * s,
    k0[1] + (k1[1] - k0[1]) * s,
    k0[2] + (k1[2] - k0[2]) * s,
    k0[3] + (k1[3] - k0[3]) * s,
    k0[4] + (k1[4] - k0[4]) * s,
    k0[5] + (k1[5] - k0[5]) * s,
  ];
}

interface SideHeartSpec {
  pos: [number, number, number];
  rot: [number, number, number];
  scale: number;
  phase: number;
  delay: number;
}

const SIDE_HEARTS: SideHeartSpec[] = [
  { pos: [-8.75, 2.55, -1.0], rot: [0.04, 0.24, 0.08], scale: 1.12, phase: 0.0, delay: 0.0 },
  { pos: [8.75, 2.85, -1.0], rot: [0.04, -0.24, -0.08], scale: 1.12, phase: 1.2, delay: 0.04 },
  { pos: [-7.75, -0.95, -0.6], rot: [0.0, 0.26, -0.08], scale: 0.62, phase: 2.4, delay: 0.08 },
  { pos: [7.85, -0.65, -0.6], rot: [0.0, -0.26, 0.08], scale: 0.62, phase: 3.6, delay: 0.11 },
  { pos: [-9.75, 5.55, -2.2], rot: [-0.05, 0.18, 0.12], scale: 0.58, phase: 4.5, delay: 0.14 },
  { pos: [9.65, 5.35, -2.2], rot: [-0.05, -0.18, -0.12], scale: 0.58, phase: 5.4, delay: 0.17 },
];

interface SculptedStagActorProps {
  cfg: StagOrbitSpec;
  geos: ReindeerGeometrySet;
  trailTex: THREE.CanvasTexture;
  groundHaloTex: THREE.CanvasTexture;
  activeColor: THREE.Color;
  elapsedRef: React.MutableRefObject<number>;
  envelopeRef: React.MutableRefObject<number>;
}

/**
 * True 360° Sculpted Organic Crystal-Velvet Christmas Stag:
 * - Seamless lofted body/chest/neck/head + multi-tined golden antlers + 2-segment articulated legs (knee & hock bend!)
 * - Twin dynamic 3D cloth-rippling crimson Christmas scarf ribbons streaming behind the neck
 * - Zero flatness from ANY angle, silky C∞ circular banking around the tree, ZERO clipping (穿模)!
 */
const SculptedStagActor: React.FC<SculptedStagActorProps> = ({
  cfg,
  geos,
  trailTex,
  groundHaloTex,
  activeColor,
  elapsedRef,
  envelopeRef,
}) => {
  const { camera } = useThree();
  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const flUpperRef = useRef<THREE.Group>(null);
  const flLowerRef = useRef<THREE.Group>(null);
  const frUpperRef = useRef<THREE.Group>(null);
  const frLowerRef = useRef<THREE.Group>(null);
  const blUpperRef = useRef<THREE.Group>(null);
  const blLowerRef = useRef<THREE.Group>(null);
  const brUpperRef = useRef<THREE.Group>(null);
  const brLowerRef = useRef<THREE.Group>(null);
  const tailRef = useRef<THREE.Mesh>(null);
  const groundRef = useRef<THREE.Mesh>(null);
  const trailGroupRef = useRef<THREE.Group>(null);
  const coatStarsRef = useRef<THREE.Points>(null);

  const TRAIL_DOTS = 22;

  const { coatMat, antlerMat, scarfUpperMat, scarfLowerMat, collarMat } = useMemo(() => {
    const makeStagMat = (isAntler: number) =>
      new THREE.ShaderMaterial({
        vertexShader: STAG_VERTEX_SHADER,
        fragmentShader: STAG_FRAGMENT_SHADER,
        uniforms: {
          uThemeColor: { value: new THREE.Color('#7dd3fc') },
          uWarmRim: { value: WARM_GOLD_COLOR.clone() },
          uOpacity: { value: 0 },
          uFrontBoost: { value: 0.5 },
          uTime: { value: 0 },
          uIsAntler: { value: isAntler },
        },
        vertexColors: true,
        transparent: true,
        depthTest: true,
        depthWrite: true,
        toneMapped: false,
      });

    const makeScarfMat = (phase: number) =>
      new THREE.ShaderMaterial({
        vertexShader: SCARF_VERTEX_SHADER,
        fragmentShader: SCARF_FRAGMENT_SHADER,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: phase },
          uThemeColor: { value: new THREE.Color('#7dd3fc') },
          uOpacity: { value: 0 },
          uFrontBoost: { value: 0.5 },
        },
        transparent: true,
        depthTest: true,
        depthWrite: true,
        side: THREE.DoubleSide,
        toneMapped: false,
      });

    const collar = new THREE.MeshStandardMaterial({
      color: '#c81e2e',
      emissive: '#991b1b',
      emissiveIntensity: 0.45,
      roughness: 0.48,
      metalness: 0.12,
      transparent: true,
      opacity: 1,
    });

    return {
      coatMat: makeStagMat(0.0),
      antlerMat: makeStagMat(1.0),
      scarfUpperMat: makeScarfMat(0.0),
      scarfLowerMat: makeScarfMat(2.1),
      collarMat: collar,
    };
  }, []);

  useEffect(() => {
    return () => {
      coatMat.dispose();
      antlerMat.dispose();
      scarfUpperMat.dispose();
      scarfLowerMat.dispose();
      collarMat.dispose();
    };
  }, [coatMat, antlerMat, scarfUpperMat, scarfLowerMat, collarMat]);

  const camDirXZ = useMemo(() => new THREE.Vector2(), []);

  useFrame((state) => {
    const env = envelopeRef.current;
    if (!rootRef.current) return;

    if (env <= 0.005) {
      rootRef.current.visible = false;
      if (groundRef.current) groundRef.current.visible = false;
      if (trailGroupRef.current) trailGroupRef.current.visible = false;
      return;
    }

    rootRef.current.visible = true;
    if (groundRef.current) groundRef.current.visible = true;
    if (trailGroupRef.current) trailGroupRef.current.visible = true;

    const t = elapsedRef.current;
    const globalT = state.clock.getElapsedTime();

    // Smooth counter-clockwise circular orbit strictly outside the Christmas tree (ZERO clipping!)
    const angle = cfg.startAngle + t * cfg.speed;
    const x = Math.cos(angle) * cfg.radius;
    const z = Math.sin(angle) * cfg.radius;

    // 6-keyframe Disney gallop stride (left & right pair slightly offset for lifelike asymmetric lead!)
    const cycleFloat = (globalT * cfg.gaitSpeed * 6.0 + cfg.gaitOffset) % 6.0;
    const [flU, flK, blU, blK, bodyPitch, lift] = sampleGallopPose(cycleFloat);
    const [frU, frK, brU, brK] = sampleGallopPose(cycleFloat + 0.48);

    const orbitalWave = Math.sin(angle * 2.0 + cfg.gaitOffset) * 0.42;
    const y = cfg.baseY + orbitalWave + lift * cfg.leapAmp;

    // Exact 3D tangent orientation for +Z-facing sculpted stag (100% smooth C∞ turn around all 360°!)
    const vx = -Math.sin(angle) * cfg.radius * cfg.speed;
    const vz = Math.cos(angle) * cfg.radius * cfg.speed;
    const yaw = Math.atan2(vx, vz);

    // Camera-relative depth along tree axis (works from ANY 360° OrbitControls angle!)
    camDirXZ.set(camera.position.x, camera.position.z);
    const camLen = Math.max(camDirXZ.length(), 0.001);
    camDirXZ.divideScalar(camLen);
    const depthTowardCam = x * camDirXZ.x + z * camDirXZ.y;
    const depthNorm = THREE.MathUtils.clamp((depthTowardCam / cfg.radius + 1.0) * 0.5, 0, 1);
    const isBehindTree = depthTowardCam < 0;

    // Dynamic front/back renderOrder relative to ParticleTree (renderOrder = 2)
    const stagOrder = isBehindTree ? -4 : 6;
    rootRef.current.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.Points).isPoints) {
        obj.renderOrder = stagOrder;
      }
    });

    rootRef.current.position.set(x, y, z);
    rootRef.current.rotation.set(0, yaw, 0);

    // Graceful inward curve banking (rotZ = +0.12 leans dorsal spine inward toward -X = tree center!) + gallop pitch!
    if (bodyRef.current) {
      bodyRef.current.rotation.set(bodyPitch, 0, 0.12);
    }

    const popScale = cfg.scale * (0.65 + 0.35 * env) * (0.95 + 0.12 * depthNorm);
    rootRef.current.scale.setScalar(popScale);

    // Drive articulated 2-segment legs (upper thigh/shoulder + knee/hock hinge!)
    if (flUpperRef.current) flUpperRef.current.rotation.x = flU;
    if (flLowerRef.current) flLowerRef.current.rotation.x = flK;
    if (frUpperRef.current) frUpperRef.current.rotation.x = frU;
    if (frLowerRef.current) frLowerRef.current.rotation.x = frK;
    if (blUpperRef.current) blUpperRef.current.rotation.x = blU;
    if (blLowerRef.current) blLowerRef.current.rotation.x = blK;
    if (brUpperRef.current) brUpperRef.current.rotation.x = brU;
    if (brLowerRef.current) brLowerRef.current.rotation.x = brK;

    if (tailRef.current) {
      tailRef.current.rotation.x = Math.sin(globalT * 8.0 + cfg.gaitOffset) * 0.18;
    }

    // Update shader uniforms
    for (const m of [coatMat, antlerMat]) {
      m.uniforms.uThemeColor.value.copy(activeColor);
      m.uniforms.uOpacity.value = env;
      m.uniforms.uFrontBoost.value = depthNorm;
      m.uniforms.uTime.value = globalT;
    }
    for (const m of [scarfUpperMat, scarfLowerMat]) {
      m.uniforms.uTime.value = globalT + cfg.gaitOffset;
      m.uniforms.uThemeColor.value.copy(activeColor);
      m.uniforms.uOpacity.value = env;
      m.uniforms.uFrontBoost.value = depthNorm;
    }
    collarMat.opacity = env;

    if (coatStarsRef.current) {
      const pm = coatStarsRef.current.material as THREE.PointsMaterial;
      pm.color.copy(activeColor).lerp(WHITE_COLOR, 0.55);
      pm.opacity = (0.48 + 0.25 * Math.sin(globalT * 3.2 + cfg.gaitOffset)) * env * (isBehindTree ? 0.45 : 1.0);
    }

    // Grounded snow-reflection halo gliding beneath the leaping stag
    if (groundRef.current) {
      groundRef.current.position.set(x, GROUND_Y + 0.08, z);
      const heightAboveGround = Math.max(0.5, y - GROUND_Y);
      const shadowScale = (2.1 + heightAboveGround * 0.22) * env;
      groundRef.current.scale.set(shadowScale * 1.45, shadowScale * 0.85, 1);
      groundRef.current.renderOrder = isBehindTree ? -6 : 3;
      const mat = groundRef.current.material as THREE.MeshBasicMaterial;
      mat.color.copy(activeColor).lerp(WARM_GOLD_COLOR, 0.4);
      mat.opacity = THREE.MathUtils.clamp(0.46 - heightAboveGround * 0.05, 0.12, 0.46) * env;
    }

    // Long luminous 3D comet-dust starlight trail curving behind the running stag
    if (trailGroupRef.current) {
      trailGroupRef.current.children.forEach((child, idx) => {
        const lag = (idx + 1) * 0.082;
        const aLag = angle - lag * cfg.speed;
        const tx = Math.cos(aLag) * cfg.radius + Math.sin(globalT * 3.8 + idx * 1.1) * 0.22;
        const tz = Math.sin(aLag) * cfg.radius + Math.cos(globalT * 3.2 + idx * 0.9) * 0.22;
        const [, , , , , lagLift] = sampleGallopPose(cycleFloat - lag * cfg.gaitSpeed * 6.0);
        const ty =
          cfg.baseY +
          Math.sin(aLag * 2.0 + cfg.gaitOffset) * 0.42 +
          lagLift * cfg.leapAmp +
          0.12 +
          Math.sin(idx * 0.75) * 0.28;

        child.position.set(tx, ty, tz);
        const trailDepth = tx * camDirXZ.x + tz * camDirXZ.y;
        child.renderOrder = trailDepth < 0 ? -5 : 7;

        const frac = 1 - idx / TRAIL_DOTS;
        const fade = frac * frac * env;
        const dotScale = (0.44 + 0.18 * Math.sin(globalT * 6.5 + idx)) * (0.35 + 0.65 * frac) * (0.85 + 0.28 * depthNorm);
        child.scale.set(dotScale, dotScale, 1);

        const sp = child as THREE.Sprite;
        const mat = sp.material as THREE.SpriteMaterial;
        if (idx < 4) {
          mat.color.copy(WHITE_COLOR).lerp(activeColor, 0.4);
        } else if (idx % 3 === 0) {
          mat.color.copy(WARM_GOLD_COLOR);
        } else {
          mat.color.copy(activeColor);
        }
        mat.opacity = fade * (trailDepth < 0 ? 0.42 : 0.90);
      });
    }
  });

  return (
    <>
      <group ref={rootRef} visible={false}>
        <group ref={bodyRef}>
          {/* Seamless Sculpted Organic Body -> Chest -> Arched Neck -> Head -> Muzzle */}
          <mesh geometry={geos.bodyNeckHead} material={coatMat} />

          {/* Sweeping Golden-Crystal Royal Antlers */}
          <mesh geometry={geos.antlers} material={antlerMat} />

          {/* Alert Sculpted Leaf Ears & Fluffy Plume Tail */}
          <mesh geometry={geos.earLeft} material={coatMat} />
          <mesh geometry={geos.earRight} material={coatMat} />
          <mesh ref={tailRef} geometry={geos.tail} material={coatMat} />

          {/* Expressive Glossy Dark Eyes & Delicate Nose Tip */}
          <mesh position={[-0.088, 0.99, 0.90]}>
            <sphereGeometry args={[0.024, 10, 10]} />
            <meshBasicMaterial color="#120b09" />
          </mesh>
          <mesh position={[0.088, 0.99, 0.90]}>
            <sphereGeometry args={[0.024, 10, 10]} />
            <meshBasicMaterial color="#120b09" />
          </mesh>
          <mesh position={[-0.095, 1.00, 0.916]}>
            <sphereGeometry args={[0.008, 6, 6]} />
            <meshBasicMaterial color="#ffffff" toneMapped={false} />
          </mesh>
          <mesh position={[0.095, 1.00, 0.916]}>
            <sphereGeometry args={[0.008, 6, 6]} />
            <meshBasicMaterial color="#ffffff" toneMapped={false} />
          </mesh>
          <mesh position={[0, 0.915, 1.18]}>
            <sphereGeometry args={[0.028, 10, 10]} />
            <meshStandardMaterial color="#2b1914" roughness={0.22} metalness={0.3} />
          </mesh>

          {/* Iconic Crimson-Velvet Knitted Christmas Scarf Collar + Twin Flowing 3D Silk Ribbons */}
          <group position={[0, 0.42, 0.56]}>
            <mesh rotation={[Math.PI * 0.36, 0, 0]} geometry={geos.scarfCollar} material={collarMat} />
            <mesh position={[0, 0.04, -0.08]} geometry={geos.scarfRibbonUpper} material={scarfUpperMat} />
            <mesh position={[0, -0.02, -0.06]} geometry={geos.scarfRibbonLower} material={scarfLowerMat} />
          </group>

          {/* Articulated 2-Segment Front Legs (Shoulder -> Knee Hinge -> Lower Cannon + Hoof) */}
          <group ref={flUpperRef} position={[-0.145, 0.14, 0.36]}>
            <mesh geometry={geos.frontUpperLeg} material={coatMat} />
            <group ref={flLowerRef} position={[0, -0.43, 0]}>
              <mesh geometry={geos.frontLowerLeg} material={coatMat} />
            </group>
          </group>

          <group ref={frUpperRef} position={[0.145, 0.14, 0.36]}>
            <mesh geometry={geos.frontUpperLeg} material={coatMat} />
            <group ref={frLowerRef} position={[0, -0.43, 0]}>
              <mesh geometry={geos.frontLowerLeg} material={coatMat} />
            </group>
          </group>

          {/* Articulated 2-Segment Hind Legs (Hip -> Hock Hinge -> Lower Cannon + Hoof) */}
          <group ref={blUpperRef} position={[-0.145, 0.22, -0.52]}>
            <mesh geometry={geos.hindUpperLeg} material={coatMat} />
            <group ref={blLowerRef} position={[0, -0.45, -0.06]}>
              <mesh geometry={geos.hindLowerLeg} material={coatMat} />
            </group>
          </group>

          <group ref={brUpperRef} position={[0.145, 0.22, -0.52]}>
            <mesh geometry={geos.hindUpperLeg} material={coatMat} />
            <group ref={brLowerRef} position={[0, -0.45, -0.06]}>
              <mesh geometry={geos.hindLowerLeg} material={coatMat} />
            </group>
          </group>

          {/* Shimmering Celestial Starlight Micro-Particles Tracing the Stag's Coat & Antlers */}
          <points ref={coatStarsRef} geometry={geos.coatStarPoints}>
            <pointsMaterial
              map={trailTex}
              size={0.14}
              color="#ffffff"
              transparent
              opacity={0.65}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </points>
        </group>
      </group>

      {/* Grounded Snow-Reflection Starlight Pool under the Leaping Stag */}
      <mesh ref={groundRef} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial
          map={groundHaloTex}
          color="#fde68a"
          transparent
          opacity={0.38}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {/* Flowing 3D Starlight Comet Wake Following the Stag Around the Christmas Tree */}
      <group ref={trailGroupRef} visible={false}>
        {Array.from({ length: TRAIL_DOTS }).map((_, idx) => (
          <sprite key={idx} scale={[0.3, 0.3, 1]}>
            <spriteMaterial
              map={trailTex}
              color="#7dd3fc"
              transparent
              opacity={0.78}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </sprite>
        ))}
      </group>
    </>
  );
};

interface BurstHeartItem {
  side: -1 | 1;
  baseX: number;
  baseY: number;
  baseZ: number;
  vx: number;
  vy: number;
  scale: number;
  phase: number;
}

/**
 * Color-Change Celebration Ensemble:
 * 1. Two majestic organic sculpted 3D Celestial Crystal-Velvet Stags with twin 3D wind-rippling crimson Christmas scarves
 *    soaring 360° around the Christmas tree with authentic 2-segment galloping kinematics and ZERO clipping
 * 2. Sculpted 3D luminous hearts framing both sides of the tree, strictly color-matched to the new theme
 * 3. Expanding color-wave halo ring & rising color-matched mini heart shower
 */
const ChristmasReindeer: React.FC<Props> = ({
  colorBurstId,
  theme,
  accentColor,
  secondaryColor,
  alwaysRun = false,
}) => {
  const reindeerGeos = useMemo(() => createSculptedReindeerGeometries(), []);
  const { tubeGeo, outerHaloGeo, fillGeo, sparkleGeo } = useMemo(() => createHeartGeometries(), []);
  const burstHeartTex = useMemo(() => createBurstHeartTexture(), []);
  const sparkleTex = useMemo(() => createSparkleDotTexture(), []);
  const groundHaloTex = useMemo(() => createGroundHaloTexture(), []);

  useEffect(() => {
    return () => {
      Object.values(reindeerGeos).forEach((g) => g.dispose());
      tubeGeo.dispose();
      outerHaloGeo.dispose();
      fillGeo.dispose();
      sparkleGeo.dispose();
      burstHeartTex.dispose();
      sparkleTex.dispose();
      groundHaloTex.dispose();
    };
  }, [reindeerGeos, tubeGeo, outerHaloGeo, fillGeo, sparkleGeo, burstHeartTex, sparkleTex, groundHaloTex]);

  const elapsedRef = useRef(999);
  const reindeerClockRef = useRef(0);
  const reindeerEnvRef = useRef(0);
  const heartEnvRef = useRef(0);
  const lastBurstIdRef = useRef(0);

  const activeColorRef = useRef(new THREE.Color(accentColor));
  const targetColorRef = useRef(new THREE.Color(accentColor));
  const secondaryColorRef = useRef(new THREE.Color(secondaryColor));

  const heartsRootRef = useRef<THREE.Group>(null);
  const shockRingRef = useRef<THREE.Mesh>(null);
  const burstGroupRef = useRef<THREE.Group>(null);

  const BURST_HEART_COUNT = 28;
  const burstItems = useMemo<BurstHeartItem[]>(() => {
    return Array.from({ length: BURST_HEART_COUNT }).map((_, i) => {
      const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
      const band = (i % 7) / 6;
      return {
        side,
        baseX: side * (5.6 + band * 5.2),
        baseY: -4.2 + (i % 5) * 1.85,
        baseZ: -2.4 + Math.sin(i * 1.7) * 2.4,
        vx: side * (0.22 + (i % 3) * 0.14),
        vy: 0.65 + (i % 4) * 0.24,
        scale: 0.55 + (i % 4) * 0.22,
        phase: i * 0.9,
      };
    });
  }, []);

  useEffect(() => {
    targetColorRef.current.set(accentColor);
    secondaryColorRef.current.set(secondaryColor || theme.ringColor);
    activeColorRef.current.lerp(targetColorRef.current, 0.65);
    if (colorBurstId > 0 && colorBurstId !== lastBurstIdRef.current) {
      lastBurstIdRef.current = colorBurstId;
      elapsedRef.current = 0;
    }
  }, [colorBurstId, accentColor, secondaryColor, theme.ringColor]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const globalT = state.clock.getElapsedTime();

    activeColorRef.current.lerp(targetColorRef.current, 1 - Math.exp(-dt * 10.0));

    if (elapsedRef.current < CELEBRATION_DURATION + 0.2) {
      elapsedRef.current += dt;
    }

    const t = elapsedRef.current;
    let burstEnv = 0;
    if (t >= 0 && t < CELEBRATION_DURATION) {
      const fadeIn = THREE.MathUtils.smoothstep(t, 0.0, 0.45);
      const fadeOut = 1 - THREE.MathUtils.smoothstep(t, CELEBRATION_DURATION - 2.2, CELEBRATION_DURATION);
      burstEnv = fadeIn * fadeOut;
    }
    heartEnvRef.current = burstEnv;

    const targetReindeerEnv = alwaysRun ? 1.0 : burstEnv;
    reindeerEnvRef.current = THREE.MathUtils.lerp(reindeerEnvRef.current, targetReindeerEnv, 1 - Math.exp(-dt * 5.5));
    if (reindeerEnvRef.current > 0.005) {
      reindeerClockRef.current += dt;
    }

    // 1. Animate Color-Matched 3D Sculpted Side Hearts
    const env = heartEnvRef.current;
    if (heartsRootRef.current) {
      heartsRootRef.current.visible = env > 0.005;
      if (env > 0.005) {
        heartsRootRef.current.children.forEach((heartGroup, idx) => {
          const spec = SIDE_HEARTS[idx];
          if (!spec) return;
          const localIn = THREE.MathUtils.smoothstep(t - spec.delay, 0, 0.40);
          const localEnv = localIn * env;
          const pulse = 1 + Math.sin(globalT * 2.8 + spec.phase) * 0.065;
          const s = spec.scale * localEnv * pulse;

          heartGroup.position.set(
            spec.pos[0] + Math.sin(globalT * 0.8 + spec.phase) * 0.22,
            spec.pos[1] + Math.cos(globalT * 1.15 + spec.phase) * 0.34,
            spec.pos[2]
          );
          heartGroup.rotation.set(
            spec.rot[0],
            spec.rot[1] + Math.sin(globalT * 0.9 + spec.phase) * 0.16,
            spec.rot[2] + Math.cos(globalT * 1.2 + spec.phase) * 0.05
          );
          heartGroup.scale.setScalar(Math.max(0.001, s));

          const [tubeMesh, haloMesh, fillMesh, sparklePts] = heartGroup.children as [
            THREE.Mesh,
            THREE.Mesh,
            THREE.Mesh,
            THREE.Points
          ];
          if (tubeMesh?.material) {
            const m = tubeMesh.material as THREE.MeshBasicMaterial;
            m.color.copy(activeColorRef.current).lerp(WHITE_COLOR, 0.35);
            m.opacity = 0.94 * localEnv;
          }
          if (haloMesh?.material) {
            const m = haloMesh.material as THREE.MeshBasicMaterial;
            m.color.copy(activeColorRef.current);
            m.opacity = 0.42 * localEnv;
          }
          if (fillMesh?.material) {
            const m = fillMesh.material as THREE.MeshBasicMaterial;
            m.color.copy(activeColorRef.current).lerp(secondaryColorRef.current, 0.3);
            m.opacity = (0.16 + 0.07 * Math.sin(globalT * 3.0 + spec.phase)) * localEnv;
          }
          if (sparklePts?.material) {
            const m = sparklePts.material as THREE.PointsMaterial;
            m.color.copy(activeColorRef.current).lerp(WHITE_COLOR, 0.45);
            m.opacity = 0.86 * localEnv;
            sparklePts.rotation.z = Math.sin(globalT * 0.6 + spec.phase) * 0.08;
          }
        });
      }
    }

    // 2. Expanding Color-Transformation Ring Pulse
    if (shockRingRef.current) {
      const waveProgress = THREE.MathUtils.clamp(t / 2.2, 0, 1);
      shockRingRef.current.visible = t >= 0 && t < 2.2;
      if (shockRingRef.current.visible) {
        const radiusScale = 0.8 + waveProgress * 12.5;
        shockRingRef.current.scale.set(radiusScale, radiusScale, 1);
        const m = shockRingRef.current.material as THREE.MeshBasicMaterial;
        m.color.copy(activeColorRef.current);
        m.opacity = (1 - waveProgress) * (1 - waveProgress) * 0.78;
      }
    }

    // 3. Rising Color-Matched Mini Heart Shower
    if (burstGroupRef.current) {
      burstGroupRef.current.visible = env > 0.005;
      if (env > 0.005) {
        burstGroupRef.current.children.forEach((child, idx) => {
          const item = burstItems[idx];
          if (!item) return;
          const cycleT = (t * 0.85 + idx * 0.28) % 5.2;
          const life = cycleT / 5.2;
          const fade =
            THREE.MathUtils.smoothstep(life, 0, 0.16) *
            (1 - THREE.MathUtils.smoothstep(life, 0.65, 1.0)) *
            env;
          const px = item.baseX + item.vx * cycleT + Math.sin(globalT * 1.8 + item.phase) * 0.45;
          const py = item.baseY + item.vy * cycleT;
          const pz = item.baseZ + Math.cos(globalT * 1.4 + item.phase) * 0.35;

          child.position.set(px, py, pz);
          const sc = item.scale * (0.7 + 0.4 * Math.sin(life * Math.PI));
          child.scale.set(sc, sc, 1);

          const sp = child as THREE.Sprite;
          const mat = sp.material as THREE.SpriteMaterial;
          mat.color.copy(activeColorRef.current).lerp(secondaryColorRef.current, (idx % 3) * 0.18);
          mat.opacity = fade * 0.88;
        });
      }
    }
  });

  return (
    <group>
      {/* 1. Two Sculpted Organic 3D Celestial Crystal-Velvet Stags Soaring 360° Around the Tree */}
      {STAG_ORBITS.map((cfg) => (
        <SculptedStagActor
          key={cfg.id}
          cfg={cfg}
          geos={reindeerGeos}
          trailTex={sparkleTex}
          groundHaloTex={groundHaloTex}
          activeColor={activeColorRef.current}
          elapsedRef={reindeerClockRef}
          envelopeRef={reindeerEnvRef}
        />
      ))}

      {/* 2. Sculpted 3D Color-Matched Luminous Hearts Flanking Both Sides of the Tree */}
      <group ref={heartsRootRef} visible={false}>
        {SIDE_HEARTS.map((spec, idx) => (
          <group key={idx} position={spec.pos} rotation={spec.rot}>
            <mesh geometry={tubeGeo}>
              <meshBasicMaterial
                color={accentColor}
                transparent
                opacity={0.92}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
                toneMapped={false}
              />
            </mesh>
            <mesh geometry={outerHaloGeo}>
              <meshBasicMaterial
                color={accentColor}
                transparent
                opacity={0.38}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
                toneMapped={false}
              />
            </mesh>
            <mesh geometry={fillGeo}>
              <meshBasicMaterial
                color={accentColor}
                transparent
                opacity={0.18}
                side={THREE.DoubleSide}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
                toneMapped={false}
              />
            </mesh>
            <points geometry={sparkleGeo}>
              <pointsMaterial
                map={sparkleTex}
                size={0.34}
                color={accentColor}
                transparent
                opacity={0.85}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
                toneMapped={false}
              />
            </points>
          </group>
        ))}
      </group>

      {/* 3. Expanding Color-Transformation Ring Pulse */}
      <mesh ref={shockRingRef} position={[0, -6.2, 0]} rotation={[Math.PI / 2, 0, 0]} visible={false}>
        <torusGeometry args={[1, 0.045, 12, 96]} />
        <meshBasicMaterial
          color={accentColor}
          transparent
          opacity={0}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {/* 4. Rising Color-Matched Mini Heart Shower */}
      <group ref={burstGroupRef} visible={false}>
        {burstItems.map((item, idx) => (
          <sprite key={idx} scale={[item.scale, item.scale, 1]}>
            <spriteMaterial
              map={burstHeartTex}
              color={accentColor}
              transparent
              opacity={0.8}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </sprite>
        ))}
      </group>
    </group>
  );
};

export default ChristmasReindeer;
