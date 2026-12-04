import React, { useMemo, useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ThemePalette } from '../types';

interface Props {
  colorBurstId: number;
  theme: ThemePalette;
  accentColor: string;
  secondaryColor: string;
}

const CELEBRATION_DURATION = 14.0; // seconds of lively reindeer run & matching side hearts per color switch
const WHITE_COLOR = new THREE.Color('#ffffff');
const GOLD_ANTLER_COLOR = new THREE.Color('#fde68a');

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

  // Inner soft silhouette fill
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

  // Sparkle points lining the heart silhouette
  const sparkleCount = 44;
  const sparklePositions = new Float32Array(sparkleCount * 3);
  for (let i = 0; i < sparkleCount; i++) {
    const t = (i / sparkleCount) * Math.PI * 2;
    const jitter = 1 + (Math.sin(i * 19.3) * 0.14);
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

/** Crisp luminous heart sprite texture for celebration bursts */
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

/** Soft starburst sparkle dot texture for reindeer trails & heart halos */
function createSparkleDotTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.3, 'rgba(255,255,255,0.75)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

interface ReindeerConfig {
  id: number;
  isRudolph: boolean;
  rx: number;
  rz: number;
  baseY: number;
  leapAmp: number;
  speed: number;
  startAngle: number;
  scale: number;
  gaitPhase: number;
}

const REINDEER_CONFIGS: ReindeerConfig[] = [
  // Lead reindeer Rudolph with glowing ruby nose — sweeps dramatically across front & flanks
  { id: 0, isRudolph: true, rx: 8.2, rz: 5.2, baseY: -4.45, leapAmp: 0.72, speed: 0.68, startAngle: -0.35, scale: 1.22, gaitPhase: 0.0 },
  // Left-wing companion reindeer
  { id: 1, isRudolph: false, rx: 9.1, rz: 5.9, baseY: -3.55, leapAmp: 0.85, speed: 0.64, startAngle: 1.25, scale: 1.08, gaitPhase: 1.7 },
  // Right-wing companion reindeer
  { id: 2, isRudolph: false, rx: 7.5, rz: 4.8, baseY: -4.85, leapAmp: 0.62, speed: 0.72, startAngle: 2.85, scale: 1.04, gaitPhase: 3.1 },
  // High starlight leaping reindeer
  { id: 3, isRudolph: false, rx: 9.6, rz: 6.2, baseY: -2.55, leapAmp: 0.95, speed: 0.61, startAngle: 4.45, scale: 0.98, gaitPhase: 4.6 },
];

interface SideHeartSpec {
  pos: [number, number, number];
  rot: [number, number, number];
  scale: number;
  phase: number;
  delay: number;
}

const SIDE_HEARTS: SideHeartSpec[] = [
  // Symmetrical Hero Glowing Hearts framing left & right of the Christmas Tree
  { pos: [-8.35, 2.05, -0.7], rot: [0.04, 0.24, 0.08], scale: 1.14, phase: 0.0, delay: 0.0 },
  { pos: [8.35, 2.35, -0.7], rot: [0.04, -0.24, -0.08], scale: 1.14, phase: 1.2, delay: 0.04 },
  // Lower flanking companion hearts
  { pos: [-6.65, -1.25, 1.45], rot: [0.0, 0.28, -0.10], scale: 0.68, phase: 2.4, delay: 0.08 },
  { pos: [6.75, -0.95, 1.35], rot: [0.0, -0.28, 0.10], scale: 0.68, phase: 3.6, delay: 0.11 },
  // Upper floating twin starlight hearts
  { pos: [-9.55, 5.15, -2.2], rot: [-0.05, 0.18, 0.12], scale: 0.60, phase: 4.5, delay: 0.14 },
  { pos: [9.45, 4.95, -2.2], rot: [-0.05, -0.18, -0.12], scale: 0.60, phase: 5.4, delay: 0.17 },
];

interface ArticulatedReindeerProps {
  cfg: ReindeerConfig;
  trailTex: THREE.CanvasTexture;
  activeColor: THREE.Color;
  elapsedRef: React.MutableRefObject<number>;
  envelopeRef: React.MutableRefObject<number>;
}

/**
 * Iconic sculpted 3D Christmas Reindeer facing +Z:
 * Warm champagne-ivory coat, golden branching antlers, festive red collar + jingle bell,
 * glowing Rudolph nose (for lead), fluffy white tail, 4 articulated galloping legs, and color-matched hoof sparkle trail!
 */
const ArticulatedReindeer: React.FC<ArticulatedReindeerProps> = ({
  cfg,
  trailTex,
  activeColor,
  elapsedRef,
  envelopeRef,
}) => {
  const rootRef = useRef<THREE.Group>(null);
  const bodyGroupRef = useRef<THREE.Group>(null);
  const flLegRef = useRef<THREE.Group>(null);
  const frLegRef = useRef<THREE.Group>(null);
  const blLegRef = useRef<THREE.Group>(null);
  const brLegRef = useRef<THREE.Group>(null);
  const tailRef = useRef<THREE.Mesh>(null);
  const headRef = useRef<THREE.Group>(null);
  const trailGroupRef = useRef<THREE.Group>(null);
  const coatMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const antlerMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const TRAIL_DOTS = 10;

  useFrame((state) => {
    const env = envelopeRef.current;
    if (!rootRef.current) return;

    if (env <= 0.005) {
      rootRef.current.visible = false;
      if (trailGroupRef.current) trailGroupRef.current.visible = false;
      return;
    }

    rootRef.current.visible = true;
    if (trailGroupRef.current) trailGroupRef.current.visible = true;

    const t = elapsedRef.current;
    const globalT = state.clock.getElapsedTime();
    const angle = cfg.startAngle + t * cfg.speed;

    // Elliptical bounding trajectory around the Christmas tree
    const x = Math.cos(angle) * cfg.rx;
    const z = Math.sin(angle) * cfg.rz;
    const gait = globalT * 9.5 + cfg.gaitPhase;
    const leapWave = Math.sin(angle * 2.0 + cfg.gaitPhase) * 0.55;
    const boundHop = Math.abs(Math.sin(gait * 0.5)) * cfg.leapAmp;
    const y = cfg.baseY + leapWave + boundHop;

    // Exact forward tangent vector for +Z-facing reindeer
    const vx = -Math.sin(angle) * cfg.rx * cfg.speed;
    const vz = Math.cos(angle) * cfg.rz * cfg.speed;
    const yaw = Math.atan2(vx, vz);

    // Pitch nose upward while climbing leap, downward while landing
    const dySign = Math.cos(gait * 0.5) * Math.sign(Math.sin(gait * 0.5) || 1);
    const pitch = -dySign * 0.16;

    rootRef.current.position.set(x, y, z);
    rootRef.current.rotation.set(pitch, yaw, Math.sin(gait * 0.5) * 0.06);
    const s = cfg.scale * (0.55 + 0.45 * env);
    rootRef.current.scale.setScalar(s);

    // Quadruped galloping leg articulation
    const frontL = Math.sin(gait) * 0.68;
    const frontR = Math.sin(gait + 0.55) * 0.68;
    const backL = Math.sin(gait + Math.PI) * 0.72;
    const backR = Math.sin(gait + Math.PI + 0.55) * 0.72;

    if (flLegRef.current) flLegRef.current.rotation.x = frontL;
    if (frLegRef.current) frLegRef.current.rotation.x = frontR;
    if (blLegRef.current) blLegRef.current.rotation.x = backL;
    if (brLegRef.current) brLegRef.current.rotation.x = backR;

    if (headRef.current) {
      headRef.current.rotation.x = -0.06 + Math.sin(gait * 0.5 + 0.4) * 0.08;
    }
    if (tailRef.current) {
      tailRef.current.rotation.x = 0.45 + Math.sin(gait * 2.0) * 0.25;
    }

    // Subtle theme-harmonized emissive sheen on coat & antlers
    if (coatMatRef.current) {
      coatMatRef.current.emissive.copy(activeColor);
      coatMatRef.current.emissiveIntensity = 0.28 * env;
    }
    if (antlerMatRef.current) {
      antlerMatRef.current.emissive.copy(activeColor).lerp(GOLD_ANTLER_COLOR, 0.45);
      antlerMatRef.current.emissiveIntensity = 0.95 * env;
    }

    // Starlight fairy-dust trail following right behind the running reindeer
    if (trailGroupRef.current) {
      trailGroupRef.current.children.forEach((child, idx) => {
        const lag = (idx + 1) * 0.095;
        const aLag = angle - lag * cfg.speed;
        const tx = Math.cos(aLag) * cfg.rx + Math.sin(globalT * 4 + idx * 1.3) * 0.14;
        const tz = Math.sin(aLag) * cfg.rz + Math.cos(globalT * 3.5 + idx) * 0.14;
        const ty =
          cfg.baseY +
          Math.sin(aLag * 2.0 + cfg.gaitPhase) * 0.55 +
          Math.abs(Math.sin((gait - lag * 9.5) * 0.5)) * cfg.leapAmp -
          0.22 +
          idx * 0.03;
        child.position.set(tx, ty, tz);
        const fade = (1 - idx / TRAIL_DOTS) * env;
        const dotScale = (0.34 + 0.14 * Math.sin(globalT * 6 + idx)) * fade;
        child.scale.set(dotScale, dotScale, 1);
        const sp = child as THREE.Sprite;
        const mat = sp.material as THREE.SpriteMaterial;
        mat.color.copy(activeColor).lerp(WHITE_COLOR, idx < 3 ? 0.55 : 0.18);
        mat.opacity = fade * 0.85;
      });
    }
  });

  return (
    <>
      <group ref={rootRef} visible={false}>
        <group ref={bodyGroupRef}>
          {/* Torso & Chest */}
          <mesh position={[0, 0.08, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <capsuleGeometry args={[0.31, 0.78, 8, 16]} />
            <meshStandardMaterial
              ref={coatMatRef}
              color="#e6c79c"
              roughness={0.34}
              metalness={0.22}
              emissive="#7dd3fc"
              emissiveIntensity={0.22}
            />
          </mesh>

          {/* Soft Cream Belly Highlight */}
          <mesh position={[0, -0.08, 0.04]} scale={[0.78, 0.55, 1.35]}>
            <sphereGeometry args={[0.32, 12, 10]} />
            <meshStandardMaterial color="#fff7eb" roughness={0.42} metalness={0.1} />
          </mesh>

          {/* Festive Christmas Collar + Golden Jingle Bell */}
          <mesh position={[0, 0.28, 0.48]} rotation={[0.58, 0, 0]}>
            <torusGeometry args={[0.23, 0.042, 10, 24]} />
            <meshStandardMaterial
              color="#dc2626"
              emissive="#ef4444"
              emissiveIntensity={0.65}
              roughness={0.32}
              metalness={0.25}
            />
          </mesh>
          <mesh position={[0, 0.14, 0.67]}>
            <sphereGeometry args={[0.075, 12, 12]} />
            <meshStandardMaterial
              color="#fde047"
              emissive="#facc15"
              emissiveIntensity={1.1}
              metalness={0.85}
              roughness={0.18}
            />
          </mesh>

          {/* Graceful Upward Neck */}
          <mesh position={[0, 0.48, 0.55]} rotation={[0.32, 0, 0]}>
            <cylinderGeometry args={[0.14, 0.21, 0.66, 12]} />
            <meshStandardMaterial color="#e6c79c" roughness={0.34} metalness={0.2} />
          </mesh>

          {/* Head, Snout, Ears, Nose & Branching Golden Christmas Antlers */}
          <group ref={headRef} position={[0, 0.80, 0.72]}>
            {/* Cranium */}
            <mesh scale={[0.85, 0.88, 1.05]}>
              <sphereGeometry args={[0.22, 14, 12]} />
              <meshStandardMaterial color="#ebd0aa" roughness={0.34} metalness={0.18} />
            </mesh>
            {/* Tapering Snout */}
            <mesh position={[0, -0.05, 0.24]} rotation={[Math.PI / 2 + 0.12, 0, 0]}>
              <cylinderGeometry args={[0.09, 0.14, 0.30, 12]} />
              <meshStandardMaterial color="#f3dec0" roughness={0.38} />
            </mesh>

            {/* Iconic Glowing Nose (Rudolph bright ruby red; companions warm starlight gold) */}
            <mesh position={[0, -0.03, 0.40]}>
              <sphereGeometry args={[cfg.isRudolph ? 0.082 : 0.058, 12, 12]} />
              <meshStandardMaterial
                color={cfg.isRudolph ? '#ff3b5c' : '#fde68a'}
                emissive={cfg.isRudolph ? '#ff1f4b' : '#fbbf24'}
                emissiveIntensity={cfg.isRudolph ? 2.6 : 1.1}
                toneMapped={false}
              />
            </mesh>

            {/* Cute Expressive Eyes */}
            <mesh position={[-0.14, 0.05, 0.12]}>
              <sphereGeometry args={[0.036, 8, 8]} />
              <meshStandardMaterial color="#0f172a" roughness={0.1} metalness={0.4} />
            </mesh>
            <mesh position={[0.14, 0.05, 0.12]}>
              <sphereGeometry args={[0.036, 8, 8]} />
              <meshStandardMaterial color="#0f172a" roughness={0.1} metalness={0.4} />
            </mesh>

            {/* Perked Ears */}
            <mesh position={[-0.17, 0.16, -0.05]} rotation={[0.1, 0, 0.65]} scale={[0.55, 1.0, 0.4]}>
              <coneGeometry args={[0.12, 0.26, 8]} />
              <meshStandardMaterial color="#e6c79c" roughness={0.4} />
            </mesh>
            <mesh position={[0.17, 0.16, -0.05]} rotation={[0.1, 0, -0.65]} scale={[0.55, 1.0, 0.4]}>
              <coneGeometry args={[0.12, 0.26, 8]} />
              <meshStandardMaterial color="#e6c79c" roughness={0.4} />
            </mesh>

            {/* Iconic Branching Golden Christmas Antlers (Left & Right) */}
            {([-1, 1] as const).map((side) => (
              <group key={side} position={[side * 0.10, 0.19, -0.02]} rotation={[-0.22, 0, -side * 0.34]}>
                {/* Main antler beam */}
                <mesh position={[0, 0.30, 0]}>
                  <cylinderGeometry args={[0.022, 0.036, 0.62, 8]} />
                  <meshStandardMaterial
                    ref={side === 1 ? antlerMatRef : undefined}
                    color="#fef3c7"
                    emissive="#fde68a"
                    emissiveIntensity={0.9}
                    metalness={0.65}
                    roughness={0.22}
                    toneMapped={false}
                  />
                </mesh>
                {/* Forward brow tine */}
                <mesh position={[side * 0.02, 0.24, 0.12]} rotation={[0.85, 0, -side * 0.18]}>
                  <cylinderGeometry args={[0.014, 0.024, 0.28, 6]} />
                  <meshStandardMaterial color="#fef3c7" emissive="#fde68a" emissiveIntensity={0.85} toneMapped={false} />
                </mesh>
                {/* Upper outer crown fork */}
                <mesh position={[side * 0.12, 0.48, -0.04]} rotation={[-0.2, 0, -side * 0.68]}>
                  <cylinderGeometry args={[0.014, 0.022, 0.32, 6]} />
                  <meshStandardMaterial color="#fef3c7" emissive="#fde68a" emissiveIntensity={0.85} toneMapped={false} />
                </mesh>
                {/* Upper inner crown tine */}
                <mesh position={[-side * 0.06, 0.56, 0.04]} rotation={[0.35, 0, side * 0.36]}>
                  <cylinderGeometry args={[0.012, 0.02, 0.24, 6]} />
                  <meshStandardMaterial color="#fef3c7" emissive="#fde68a" emissiveIntensity={0.85} toneMapped={false} />
                </mesh>
              </group>
            ))}
          </group>

          {/* Fluffy White Tail */}
          <mesh ref={tailRef} position={[0, 0.26, -0.62]} rotation={[0.55, 0, 0]} scale={[0.8, 1.25, 0.75]}>
            <sphereGeometry args={[0.13, 10, 10]} />
            <meshStandardMaterial color="#ffffff" emissive="#f8fafc" emissiveIntensity={0.45} roughness={0.4} />
          </mesh>

          {/* 4 Articulated Animated Galloping Legs */}
          {[
            { ref: flLegRef, pos: [-0.18, -0.08, 0.36] as [number, number, number] },
            { ref: frLegRef, pos: [0.18, -0.08, 0.36] as [number, number, number] },
            { ref: blLegRef, pos: [-0.18, -0.08, -0.38] as [number, number, number] },
            { ref: brLegRef, pos: [0.18, -0.08, -0.38] as [number, number, number] },
          ].map((leg, i) => (
            <group key={i} ref={leg.ref} position={leg.pos}>
              <mesh position={[0, -0.34, 0]}>
                <cylinderGeometry args={[0.042, 0.068, 0.68, 8]} />
                <meshStandardMaterial color="#d9b584" roughness={0.38} metalness={0.18} />
              </mesh>
              {/* Dark Hoof */}
              <mesh position={[0, -0.70, 0.02]}>
                <cylinderGeometry args={[0.046, 0.054, 0.09, 8]} />
                <meshStandardMaterial color="#1e1b18" roughness={0.3} metalness={0.35} />
              </mesh>
            </group>
          ))}
        </group>
      </group>

      {/* Luminous Color-Matched Fairy-Dust Trail Behind This Reindeer */}
      <group ref={trailGroupRef} visible={false}>
        {Array.from({ length: TRAIL_DOTS }).map((_, idx) => (
          <sprite key={idx} scale={[0.25, 0.25, 1]}>
            <spriteMaterial
              map={trailTex}
              color="#7dd3fc"
              transparent
              opacity={0.75}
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
 * 1. Four iconic Christmas reindeer galloping around the Christmas tree with golden antlers & sparkle trails
 * 2. Sculpted 3D luminous hearts framing both sides of the Christmas tree, strictly color-matched to the new theme
 * 3. Expanding color-wave halo ring & rising color-matched mini heart shower
 */
const ChristmasReindeer: React.FC<Props> = ({
  colorBurstId,
  theme,
  accentColor,
  secondaryColor,
}) => {
  const { tubeGeo, outerHaloGeo, fillGeo, sparkleGeo } = useMemo(() => createHeartGeometries(), []);
  const burstHeartTex = useMemo(() => createBurstHeartTexture(), []);
  const sparkleTex = useMemo(() => createSparkleDotTexture(), []);

  useEffect(() => {
    return () => {
      tubeGeo.dispose();
      outerHaloGeo.dispose();
      fillGeo.dispose();
      sparkleGeo.dispose();
      burstHeartTex.dispose();
      sparkleTex.dispose();
    };
  }, [tubeGeo, outerHaloGeo, fillGeo, sparkleGeo, burstHeartTex, sparkleTex]);

  const elapsedRef = useRef(999);
  const envelopeRef = useRef(0);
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

  // Trigger fresh celebration whenever theme color changes
  useEffect(() => {
    targetColorRef.current.set(accentColor);
    secondaryColorRef.current.set(secondaryColor || theme.ringColor);
    // Immediately jump 65% toward the new color so reindeer trails & side hearts match right on frame 1
    activeColorRef.current.lerp(targetColorRef.current, 0.65);
    if (colorBurstId > 0 && colorBurstId !== lastBurstIdRef.current) {
      lastBurstIdRef.current = colorBurstId;
      elapsedRef.current = 0;
    }
  }, [colorBurstId, accentColor, secondaryColor, theme.ringColor]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const globalT = state.clock.getElapsedTime();

    // Snappy color glide so all hearts & trails closely match the new target color
    activeColorRef.current.lerp(targetColorRef.current, 1 - Math.exp(-dt * 10.0));

    if (elapsedRef.current < CELEBRATION_DURATION + 0.2) {
      elapsedRef.current += dt;
    }

    const t = elapsedRef.current;
    // Fast joyful fade-in (0 -> 0.42s), vibrant hold (0.42s -> 11.8s), graceful fade-out (11.8s -> 14.0s)
    let env = 0;
    if (t >= 0 && t < CELEBRATION_DURATION) {
      const fadeIn = THREE.MathUtils.smoothstep(t, 0.0, 0.42);
      const fadeOut = 1 - THREE.MathUtils.smoothstep(t, CELEBRATION_DURATION - 2.2, CELEBRATION_DURATION);
      env = fadeIn * fadeOut;
    }
    envelopeRef.current = env;

    // 1. Animate Color-Matched 3D Sculpted Side Hearts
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

          // Synchronize tube core, outer halo, soft fill, and sparkle ring with target theme color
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

    // 2. Animate Expanding Color-Transformation Halo Shockwave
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

    // 3. Animate Rising Color-Matched Mini Heart Shower Beside Tree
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
          mat.color
            .copy(activeColorRef.current)
            .lerp(secondaryColorRef.current, (idx % 3) * 0.18);
          mat.opacity = fade * 0.88;
        });
      }
    }
  });

  return (
    <group>
      {/* 1. Four Iconic Christmas Reindeer Running Around the Tree */}
      {REINDEER_CONFIGS.map((cfg) => (
        <ArticulatedReindeer
          key={cfg.id}
          cfg={cfg}
          trailTex={sparkleTex}
          activeColor={activeColorRef.current}
          elapsedRef={elapsedRef}
          envelopeRef={envelopeRef}
        />
      ))}

      {/* 2. Sculpted 3D Color-Matched Luminous Hearts Flanking the Christmas Tree */}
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

      {/* 3. Expanding Color-Transformation Ring Pulse Around Tree Base */}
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

      {/* 4. Rising Color-Matched Mini Heart Shower Framing Left & Right of Tree */}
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
