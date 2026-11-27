import React, { useMemo, useRef, useLayoutEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TREE_HEIGHT, TREE_RADIUS_BASE } from '../constants';
import { AppMode, AudioData, ThemePalette } from '../types';

interface Props {
  mode: AppMode;
  audioRef: React.MutableRefObject<AudioData>;
  theme: ThemePalette;
  visible: boolean;
  count?: number;
}

/**
 * Twin Helical Sapphire & Diamond Fairy Lights
 * Wraps the Christmas tree gracefully in TREE mode and softly dissolves during other modes
 */
const GarlandLights: React.FC<Props> = ({ mode, audioRef, theme, visible, count = 260 }) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const colorObj = useMemo(() => new THREE.Color(), []);
  const presenceRef = useRef(1);

  const { positions, phases, toneWeights } = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    const toneWeights = new Float32Array(count);

    const TURNS = 5.2;
    for (let i = 0; i < count; i++) {
      const strand = i % 2;
      const ratio = i / count;
      const h = (ratio - 0.5) * (TREE_HEIGHT * 0.92);
      const coneRatio = 1 - (h + TREE_HEIGHT / 2) / TREE_HEIGHT;
      const r = Math.pow(Math.max(coneRatio, 0), 1.05) * TREE_RADIUS_BASE * 1.03 + 0.16;
      const angle = ratio * TURNS * Math.PI * 2 + strand * Math.PI;

      positions[i * 3] = Math.cos(angle) * r;
      positions[i * 3 + 1] = h;
      positions[i * 3 + 2] = Math.sin(angle) * r;
      phases[i] = Math.random() * Math.PI * 2;
      toneWeights[i] = Math.random();
    }
    return { positions, phases, toneWeights };
  }, [count]);

  const paletteColors = useMemo(() => {
    return {
      core: new THREE.Color(theme.particleCore),
      mid: new THREE.Color(theme.ringColor),
      accent: new THREE.Color(theme.particleAccent),
    };
  }, [theme]);

  useLayoutEffect(() => {
    if (!meshRef.current) return;
    for (let i = 0; i < count; i++) {
      dummy.position.set(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]);
      dummy.scale.setScalar(0.085);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
      meshRef.current.setColorAt(i, paletteColors.core);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
    if (meshRef.current.instanceColor) meshRef.current.instanceColor.needsUpdate = true;
  }, [positions, count, dummy, paletteColors]);

  useFrame((state, delta) => {
    if (!meshRef.current) return;
    const dt = Math.min(delta, 0.05);
    const targetPresence = visible && mode === AppMode.TREE ? 1 : 0;
    presenceRef.current = THREE.MathUtils.lerp(presenceRef.current, targetPresence, dt * 4.5);

    const p = presenceRef.current;
    meshRef.current.visible = p > 0.015;
    if (!meshRef.current.visible) return;

    const t = state.clock.getElapsedTime();
    const beat = audioRef.current.averageFrequency / 255;

    for (let i = 0; i < count; i++) {
      const w = toneWeights[i];
      const baseCol = w < 0.55 ? paletteColors.core : w < 0.85 ? paletteColors.mid : paletteColors.accent;
      const twinkle = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.4 + phases[i]));
      const chase = 0.78 + 0.32 * Math.sin(t * 3.8 - i * 0.14);
      const boost = (1 + beat * 1.45) * twinkle * chase * p;

      colorObj.setRGB(baseCol.r * boost, baseCol.g * boost, baseCol.b * boost);
      meshRef.current.setColorAt(i, colorObj);

      const s = 0.088 * p * (0.85 + 0.35 * twinkle + beat * 0.45);
      dummy.position.set(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }

    meshRef.current.instanceColor!.needsUpdate = true;
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} key={count}>
      <sphereGeometry args={[1, 8, 8]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
};

export default GarlandLights;
