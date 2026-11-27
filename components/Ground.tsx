import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { AppMode, AudioData, ThemePalette } from '../types';
import { TREE_HEIGHT, TREE_RADIUS_BASE } from '../constants';

interface Props {
  mode: AppMode;
  audioRef: React.MutableRefObject<AudioData>;
  theme: ThemePalette;
  accentColor: string;
  visible: boolean;
}

/** Procedural soft radial frosted-ice glow disc texture */
function createDaisGlowTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(186, 230, 253, 0.58)');
  grad.addColorStop(0.26, 'rgba(56, 189, 248, 0.42)');
  grad.addColorStop(0.46, 'rgba(37, 99, 235, 0.24)');
  grad.addColorStop(0.62, 'rgba(125, 211, 252, 0.48)');
  grad.addColorStop(0.67, 'rgba(224, 242, 254, 0.72)');
  grad.addColorStop(0.71, 'rgba(56, 189, 248, 0.22)');
  grad.addColorStop(0.84, 'rgba(186, 230, 253, 0.55)');
  grad.addColorStop(0.88, 'rgba(255, 255, 255, 0.85)');
  grad.addColorStop(0.92, 'rgba(56, 189, 248, 0.16)');
  grad.addColorStop(1.0, 'rgba(3, 7, 20, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Triple Concentric Frosted-Ice Holographic Pedestal Rings
 * Iconic glowing sapphire-cyan ice dais beneath the tree (dissolves gracefully in other modes)
 */
const Ground: React.FC<Props> = ({ mode, audioRef, theme, accentColor, visible }) => {
  const groupRef = useRef<THREE.Group>(null);
  const outerRingRef = useRef<THREE.Mesh>(null);
  const midRingRef = useRef<THREE.Mesh>(null);
  const innerRingRef = useRef<THREE.Mesh>(null);
  const ticksRef = useRef<THREE.Group>(null);

  const daisTexture = useMemo(() => createDaisGlowTexture(), []);
  const groundY = -TREE_HEIGHT / 2 - 0.35;
  const presenceRef = useRef(1);

  const tickAngles = useMemo(() => Array.from({ length: 48 }, (_, i) => (i / 48) * Math.PI * 2), []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.getElapsedTime();
    const beat = audioRef.current.averageFrequency / 255;

    const target = visible && mode === AppMode.TREE ? 1 : 0;
    presenceRef.current = THREE.MathUtils.lerp(presenceRef.current, target, dt * 4.2);
    const p = presenceRef.current;

    if (groupRef.current) {
      groupRef.current.visible = p > 0.01;
      const scale = 0.65 + 0.35 * p;
      groupRef.current.scale.set(scale, 1, scale);
    }

    if (outerRingRef.current) {
      const mat = outerRingRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = (0.72 + Math.sin(t * 1.8) * 0.12 + beat * 0.18) * p;
    }
    if (midRingRef.current) {
      const mat = midRingRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = (0.62 + Math.cos(t * 2.2) * 0.14 + beat * 0.2) * p;
    }
    if (innerRingRef.current) {
      const mat = innerRingRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = (0.78 + Math.sin(t * 2.6 + 1.1) * 0.12) * p;
    }
    if (ticksRef.current) {
      ticksRef.current.rotation.y = t * 0.16;
    }
  });

  return (
    <group ref={groupRef} position={[0, groundY, 0]}>
      {/* Frosted ice radial reflection plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <circleGeometry args={[TREE_RADIUS_BASE * 1.48, 96]} />
        <meshBasicMaterial
          map={daisTexture}
          color={accentColor}
          transparent
          opacity={0.92}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {/* Outer crisp diamond halo torus */}
      <mesh ref={outerRingRef} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
        <torusGeometry args={[TREE_RADIUS_BASE * 1.24, 0.065, 16, 128]} />
        <meshBasicMaterial
          color={theme.particleCore}
          transparent
          opacity={0.82}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {/* Middle luminous halo */}
      <mesh ref={midRingRef} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.08, 0]}>
        <torusGeometry args={[TREE_RADIUS_BASE * 0.94, 0.055, 16, 128]} />
        <meshBasicMaterial
          color={accentColor}
          transparent
          opacity={0.72}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {/* Inner energy ring */}
      <mesh ref={innerRingRef} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
        <torusGeometry args={[TREE_RADIUS_BASE * 0.56, 0.038, 12, 96]} />
        <meshBasicMaterial
          color={theme.starColor}
          transparent
          opacity={0.78}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {/* Rotating delicate ice-crystal ticks between outer & middle rings */}
      <group ref={ticksRef} position={[0, 0.06, 0]}>
        {tickAngles.map((a, idx) => {
          const r = TREE_RADIUS_BASE * 1.09;
          const isMajor = idx % 4 === 0;
          return (
            <mesh
              key={idx}
              position={[Math.cos(a) * r, 0, Math.sin(a) * r]}
              rotation={[-Math.PI / 2, 0, -a]}
            >
              <planeGeometry args={[isMajor ? 0.36 : 0.16, isMajor ? 0.05 : 0.03]} />
              <meshBasicMaterial
                color={isMajor ? '#f0f9ff' : theme.ringColor}
                transparent
                opacity={isMajor ? 0.72 : 0.35}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
                toneMapped={false}
              />
            </mesh>
          );
        })}
      </group>
    </group>
  );
};

export default Ground;
