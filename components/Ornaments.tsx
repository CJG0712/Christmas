import React, { useLayoutEffect, useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TREE_HEIGHT, TREE_RADIUS_BASE } from '../constants';
import { AppMode, AudioData, ThemePalette } from '../types';

interface Props {
  mode: AppMode;
  audioRef: React.MutableRefObject<AudioData>;
  ornamentCount: number;
  visible: boolean;
  theme: ThemePalette;
}

interface OrnamentItem {
  treePos: THREE.Vector3;
  galaxyPos: THREE.Vector3;
  ringPos: THREE.Vector3;
  heartPos: THREE.Vector3;
  currentPos: THREE.Vector3;
  type: number;
  baseScale: number;
  rotation: THREE.Euler;
  orbitSpeed: number;
  isPedestalGift?: boolean;
}

const Ornaments: React.FC<Props> = ({ mode, audioRef, ornamentCount, visible, theme }) => {
  const boxCount = Math.max(0, Math.round(ornamentCount * 0.42));
  const baubleCount = Math.max(0, ornamentCount - boxCount);

  const boxBodyRef = useRef<THREE.InstancedMesh>(null);
  const ribbonARef = useRef<THREE.InstancedMesh>(null);
  const ribbonBRef = useRef<THREE.InstancedMesh>(null);
  const baubleRef = useRef<THREE.InstancedMesh>(null);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const ribbonDummy = useMemo(() => new THREE.Object3D(), []);

  const boxes = useMemo<OrnamentItem[]>(() => {
    const groundY = -TREE_HEIGHT / 2;
    const pedestalQuota = Math.min(26, Math.floor(boxCount * 0.36));
    return Array.from({ length: boxCount }).map((_, idx) => {
      const isPedestalGift = idx < pedestalQuota;
      let treePos: THREE.Vector3;
      let baseScale: number;

      if (isPedestalGift) {
        const angle = (idx / Math.max(pedestalQuota, 1)) * Math.PI * 2 + (idx % 2) * 0.14;
        const ringLayer = idx % 3;
        const r = TREE_RADIUS_BASE * (0.42 + ringLayer * 0.24) + (Math.random() - 0.5) * 0.45;
        baseScale = 0.55 + Math.random() * 0.45;
        treePos = new THREE.Vector3(Math.cos(angle) * r, groundY + baseScale * 0.42 - 0.15, Math.sin(angle) * r);
      } else {
        const h = Math.random() * (TREE_HEIGHT * 0.84) - TREE_HEIGHT / 2 + 0.5;
        const ratio = (h + TREE_HEIGHT / 2) / TREE_HEIGHT;
        const maxR = (1 - ratio) * TREE_RADIUS_BASE;
        const r = maxR * (0.68 + Math.random() * 0.34);
        const angle = Math.random() * Math.PI * 2;
        baseScale = 0.26 + Math.random() * 0.24;
        treePos = new THREE.Vector3(Math.cos(angle) * r, h, Math.sin(angle) * r);
      }

      const gAngle = Math.random() * Math.PI * 2;
      const gRadius = 2.5 + Math.random() * 12.5;
      const galaxyPos = new THREE.Vector3(Math.cos(gAngle) * gRadius, (Math.random() - 0.5) * 7.5, Math.sin(gAngle) * gRadius);

      const rAngle = (idx / Math.max(boxCount, 1)) * Math.PI * 2;
      const rRadius = 12.6 + (Math.random() - 0.5) * 2.6;
      const ringPos = new THREE.Vector3(
        Math.cos(rAngle) * rRadius,
        (Math.random() - 0.5) * 3.4,
        Math.sin(rAngle) * rRadius * 0.65 - 2.8
      );

      const hAngle = Math.random() * Math.PI * 2;
      const hRadius = 12.0 + Math.random() * 6.5;
      const heartPos = new THREE.Vector3(
        Math.cos(hAngle) * hRadius,
        (Math.random() - 0.5) * 9.0 + 1.0,
        -6.8 - Math.random() * 6.0
      );

      return {
        treePos,
        galaxyPos,
        ringPos,
        heartPos,
        currentPos: treePos.clone(),
        type: idx % 3,
        baseScale,
        rotation: isPedestalGift
          ? new THREE.Euler(0, Math.random() * Math.PI * 2, 0)
          : new THREE.Euler(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI),
        orbitSpeed: 0.12 + Math.random() * 0.25,
        isPedestalGift,
      };
    });
  }, [boxCount]);

  const baubles = useMemo<OrnamentItem[]>(() => {
    return Array.from({ length: baubleCount }).map((_, idx) => {
      const h = Math.random() * (TREE_HEIGHT * 0.9) - TREE_HEIGHT / 2 + 0.3;
      const ratio = (h + TREE_HEIGHT / 2) / TREE_HEIGHT;
      const maxR = (1 - ratio) * TREE_RADIUS_BASE;
      const r = maxR * (0.72 + Math.random() * 0.32);
      const angle = Math.random() * Math.PI * 2;

      const treePos = new THREE.Vector3(Math.cos(angle) * r, h, Math.sin(angle) * r);

      const gAngle = Math.random() * Math.PI * 2;
      const gRadius = 1.8 + Math.random() * 13.5;
      const galaxyPos = new THREE.Vector3(Math.cos(gAngle) * gRadius, (Math.random() - 0.5) * 8.5, Math.sin(gAngle) * gRadius);

      const rAngle = (idx / Math.max(baubleCount, 1)) * Math.PI * 2;
      const rRadius = 11.4 + (Math.random() - 0.5) * 2.8;
      const ringPos = new THREE.Vector3(
        Math.cos(rAngle) * rRadius,
        (Math.random() - 0.5) * 3.2,
        Math.sin(rAngle) * rRadius * 0.65 - 2.4
      );

      const hAngle = Math.random() * Math.PI * 2;
      const hRadius = 10.5 + Math.random() * 7.0;
      const heartPos = new THREE.Vector3(
        Math.cos(hAngle) * hRadius,
        (Math.random() - 0.5) * 9.0 + 1.5,
        -5.8 - Math.random() * 6.5
      );

      return {
        treePos,
        galaxyPos,
        ringPos,
        heartPos,
        currentPos: treePos.clone(),
        type: idx % 3,
        baseScale: 0.14 + Math.random() * 0.16,
        rotation: new THREE.Euler(Math.random() * Math.PI, Math.random() * Math.PI, 0),
        orbitSpeed: 0.18 + Math.random() * 0.3,
      };
    });
  }, [baubleCount]);

  useLayoutEffect(() => {
    if (boxBodyRef.current) {
      const c1 = new THREE.Color(theme.boxColor1);
      const c2 = new THREE.Color(theme.boxColor2);
      const c3 = new THREE.Color(theme.particleAccent);
      boxes.forEach((b, i) => {
        boxBodyRef.current!.setColorAt(i, b.type === 0 ? c1 : b.type === 1 ? c2 : c3);
      });
      if (boxBodyRef.current.instanceColor) boxBodyRef.current.instanceColor.needsUpdate = true;
    }
  }, [boxes, theme]);

  useLayoutEffect(() => {
    if (baubleRef.current) {
      const c1 = new THREE.Color(theme.baubleColor);
      const c2 = new THREE.Color('#ffffff');
      const c3 = new THREE.Color(theme.ringColor);
      baubles.forEach((b, i) => {
        baubleRef.current!.setColorAt(i, b.type === 0 ? c1 : b.type === 1 ? c2 : c3);
      });
      if (baubleRef.current.instanceColor) baubleRef.current.instanceColor.needsUpdate = true;
    }
  }, [baubles, theme]);

  useFrame((state, delta) => {
    if (!visible) return;
    const dt = Math.min(delta, 0.05);
    const t = state.clock.getElapsedTime();
    const beat = audioRef.current.averageFrequency / 255;
    const speed = 1 - Math.exp(-dt * 3.4);

    const isQuietBackdropMode =
      mode === AppMode.HEART ||
      mode === AppMode.LOVE_520 ||
      mode === AppMode.LOVE_1314 ||
      mode === AppMode.LOVE_5201314;

    if (boxBodyRef.current && ribbonARef.current && ribbonBRef.current && boxCount > 0) {
      const modeScaleFactor =
        mode === AppMode.TREE ? 1.0 : mode === AppMode.GALAXY ? 1.12 : mode === AppMode.RING_TEXT ? 0.52 : 0.38;

      for (let i = 0; i < boxes.length; i++) {
        const b = boxes[i];
        const target =
          mode === AppMode.TREE
            ? b.treePos
            : mode === AppMode.GALAXY
            ? b.galaxyPos
            : mode === AppMode.RING_TEXT
            ? b.ringPos
            : b.heartPos;

        b.currentPos.lerp(target, speed);
        dummy.position.copy(b.currentPos);

        if (mode === AppMode.GALAXY) {
          dummy.position.y += Math.sin(t * 0.9 + i) * 0.14;
          dummy.rotation.set(b.rotation.x + t * b.orbitSpeed, b.rotation.y + t * b.orbitSpeed, b.rotation.z);
        } else if (mode === AppMode.TREE && b.isPedestalGift) {
          dummy.rotation.set(0, b.rotation.y + Math.sin(t * 0.4 + i) * 0.04, 0);
        } else {
          dummy.rotation.set(b.rotation.x + t * 0.18, b.rotation.y + t * 0.24, b.rotation.z);
        }

        const s = b.baseScale * modeScaleFactor * (1 + beat * 0.24);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        boxBodyRef.current.setMatrixAt(i, dummy.matrix);

        ribbonDummy.position.copy(dummy.position);
        ribbonDummy.rotation.copy(dummy.rotation);
        ribbonDummy.scale.set(s * 1.03, s * 1.03, s * 0.2);
        ribbonDummy.updateMatrix();
        ribbonARef.current.setMatrixAt(i, ribbonDummy.matrix);

        ribbonDummy.scale.set(s * 0.2, s * 1.03, s * 1.03);
        ribbonDummy.updateMatrix();
        ribbonBRef.current.setMatrixAt(i, ribbonDummy.matrix);
      }

      boxBodyRef.current.instanceMatrix.needsUpdate = true;
      ribbonARef.current.instanceMatrix.needsUpdate = true;
      ribbonBRef.current.instanceMatrix.needsUpdate = true;
    }

    if (baubleRef.current && baubleCount > 0) {
      const baubleModeScale =
        mode === AppMode.TREE ? 1.0 : mode === AppMode.GALAXY ? 1.05 : isQuietBackdropMode ? 0.42 : 0.52;

      for (let i = 0; i < baubles.length; i++) {
        const b = baubles[i];
        const target =
          mode === AppMode.TREE
            ? b.treePos
            : mode === AppMode.GALAXY
            ? b.galaxyPos
            : mode === AppMode.RING_TEXT
            ? b.ringPos
            : b.heartPos;

        b.currentPos.lerp(target, speed);
        dummy.position.copy(b.currentPos);
        dummy.rotation.set(b.rotation.x, b.rotation.y + t * 0.45, 0);

        const s = b.baseScale * baubleModeScale * (1 + beat * 0.35);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        baubleRef.current.setMatrixAt(i, dummy.matrix);
      }
      baubleRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  if (!visible || ornamentCount === 0) return null;

  return (
    <group>
      {boxCount > 0 && (
        <>
          <instancedMesh key={`box-body-${boxCount}`} ref={boxBodyRef} args={[undefined, undefined, boxCount]}>
            <boxGeometry args={[1, 1, 1]} />
            <meshStandardMaterial
              metalness={0.55}
              roughness={0.22}
              envMapIntensity={1.8}
              emissive={theme.auroraA}
              emissiveIntensity={0.22}
            />
          </instancedMesh>
          <instancedMesh key={`rib-a-${boxCount}`} ref={ribbonARef} args={[undefined, undefined, boxCount]}>
            <boxGeometry args={[1, 1, 1]} />
            <meshStandardMaterial
              color={theme.ribbonColor}
              metalness={0.92}
              roughness={0.14}
              emissive="#bae6fd"
              emissiveIntensity={0.35}
              envMapIntensity={2.2}
            />
          </instancedMesh>
          <instancedMesh key={`rib-b-${boxCount}`} ref={ribbonBRef} args={[undefined, undefined, boxCount]}>
            <boxGeometry args={[1, 1, 1]} />
            <meshStandardMaterial
              color={theme.ribbonColor}
              metalness={0.92}
              roughness={0.14}
              emissive="#bae6fd"
              emissiveIntensity={0.35}
              envMapIntensity={2.2}
            />
          </instancedMesh>
        </>
      )}

      {baubleCount > 0 && (
        <instancedMesh key={`bauble-${baubleCount}`} ref={baubleRef} args={[undefined, undefined, baubleCount]}>
          <icosahedronGeometry args={[0.75, 1]} />
          <meshStandardMaterial
            metalness={0.95}
            roughness={0.08}
            envMapIntensity={2.4}
            emissive={theme.ringColor}
            emissiveIntensity={0.28}
          />
        </instancedMesh>
      )}
    </group>
  );
};

export default Ornaments;
