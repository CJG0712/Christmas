import React, { useRef, useMemo, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Image } from '@react-three/drei';
import * as THREE from 'three';
import { AppMode, HandData, ThemePalette } from '../types';
import { TREE_HEIGHT, TREE_RADIUS_BASE } from '../constants';

interface Props {
  mode: AppMode;
  images: string[];
  theme: ThemePalette;
  handRef: React.MutableRefObject<HandData>;
  showPhotoGlow: boolean;
  onPinchGrab?: () => void;
}

interface PhotoTransform {
  treePos: THREE.Vector3;
  treeRot: THREE.Euler;
  galaxyPos: THREE.Vector3;
  galaxyRot: THREE.Euler;
  ringPos: THREE.Vector3;
  ringRot: THREE.Euler;
  heartPos: THREE.Vector3;
  heartRot: THREE.Euler;
  finalePos: THREE.Vector3;
  finaleRot: THREE.Euler;
}

/**
 * Silver-Frosted Polaroid Memory Gallery
 * Supports BOTH:
 * - Hand-raycast PINCH (👌) to grab & zoom the hovered photo right to the camera (strictly non-conflicting!)
 * - Mouse click to toggle spotlight zoom
 */
const PhotoGallery: React.FC<Props> = ({ mode, images, theme, handRef, showPhotoGlow, onPinchGrab }) => {
  const { camera } = useThree();
  const groupRef = useRef<THREE.Group>(null);
  const [clickedIndex, setClickedIndex] = useState<number | null>(null);

  const pinchedIndexRef = useRef<number>(-1);
  const hoveredIndexRef = useRef<number>(-1);
  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const pointer = useMemo(() => new THREE.Vector2(), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const parentWorldQuat = useMemo(() => new THREE.Quaternion(), []);

  const photoConfigs = useMemo(() => {
    const n = Math.max(images.length, 1);
    const topRowCount = Math.ceil(n / 2);
    const bottomRowCount = Math.floor(n / 2);

    return images.map((url, i): { url: string } & PhotoTransform => {
      // 1. TREE spiral
      const tNorm = (i + 0.5) / n;
      const tAngle = tNorm * Math.PI * 4.2 + 0.5;
      const tY = (tNorm - 0.5) * (TREE_HEIGHT * 0.72) - 0.2;
      const coneRatio = 1 - (tY + TREE_HEIGHT / 2) / TREE_HEIGHT;
      const tR = Math.max(2.1, coneRatio * TREE_RADIUS_BASE * 1.08 + 1.05);
      const treePos = new THREE.Vector3(Math.sin(tAngle) * tR, tY, Math.cos(tAngle) * tR);
      const treeRot = new THREE.Euler(0, tAngle, 0);

      // 2. GALAXY drift
      const gAngle = (i / n) * Math.PI * 2 + 0.4;
      const gRadius = 5.4 + (i % 3) * 2.5;
      const gY = ((i % 4) - 1.5) * 1.9;
      const galaxyPos = new THREE.Vector3(Math.cos(gAngle) * gRadius, gY, Math.sin(gAngle) * gRadius);
      const galaxyRot = new THREE.Euler(((i % 3) - 1) * 0.14, -gAngle + Math.PI / 2, ((i % 2) - 0.5) * 0.1);

      // 3. RING_TEXT / LOVE_520 / LOVE_1314 outer starlight orbit (cleanly clear of center calligraphy)
      const rAngle = (i / n) * Math.PI * 2 + 0.25;
      const rRx = 11.4;
      const rRz = 7.8;
      const rx = Math.cos(rAngle) * rRx;
      const rz = Math.sin(rAngle) * rRz;
      const tiltX = 0.46;
      const ringPos = new THREE.Vector3(
        rx,
        -rz * Math.sin(tiltX) + 0.25 + (i % 2 === 0 ? 0.35 : -0.35),
        rz * Math.cos(tiltX) - 0.8
      );
      const ringRot = new THREE.Euler(0, Math.atan2(rx, rz + 14) * 0.32, 0);

      // 4. HEART: Symmetrical curved 2-row floating gallery wall
      const isTopRow = i < topRowCount;
      const rowCount = isTopRow ? topRowCount : Math.max(bottomRowCount, 1);
      const colIdx = isTopRow ? i : i - topRowCount;
      const spread = rowCount > 1 ? colIdx / (rowCount - 1) - 0.5 : 0;
      const arcAngle = spread * Math.min(0.82, rowCount * 0.16);
      const arcRadius = 12.2;

      const hx = Math.sin(arcAngle) * arcRadius;
      const hz = Math.cos(arcAngle) * arcRadius - arcRadius + 3.6;
      const hy = isTopRow ? -1.75 : -3.85;
      const heartPos = new THREE.Vector3(hx, hy, hz);
      const heartRot = new THREE.Euler(-0.04, -arcAngle * 0.72, 0);

      // 5. LOVE_5201314 Grand Finale: Single sweeping romantic curved showcase arc beneath "520 · 1314"
      const fSpread = n > 1 ? i / (n - 1) - 0.5 : 0;
      const fAngle = fSpread * Math.min(1.18, n * 0.16);
      const fRadius = 13.5;
      const fx = Math.sin(fAngle) * fRadius;
      const fz = Math.cos(fAngle) * fRadius - fRadius + 3.2;
      const fy = -3.85 + Math.cos(fAngle * 1.8) * 0.55;
      const finalePos = new THREE.Vector3(fx, fy, fz);
      const finaleRot = new THREE.Euler(-0.05, -fAngle * 0.65, 0);

      return {
        url,
        treePos,
        treeRot,
        galaxyPos,
        galaxyRot,
        ringPos,
        ringRot,
        heartPos,
        heartRot,
        finalePos,
        finaleRot,
      };
    });
  }, [images]);

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    const dt = Math.min(delta, 0.05);
    const t = state.clock.getElapsedTime();
    const speed = 1 - Math.exp(-dt * 4.5);

    const hand = handRef.current;

    // Hand-raycast photo hover + PINCH (👌) grab-to-zoom
    if (hand.isPresent) {
      pointer.set(hand.x * 2 - 1, -(hand.y * 2) + 1);
      raycaster.setFromCamera(pointer, camera);

      const photoGroups = groupRef.current.children.filter((c) => c.name === 'photo_container');
      const intersects = raycaster.intersectObjects(photoGroups, true);

      if (intersects.length > 0) {
        let obj: THREE.Object3D | null = intersects[0].object;
        while (obj && obj.name !== 'photo_container') obj = obj.parent;
        const idx = obj ? Number(obj.userData.index) : -1;
        hoveredIndexRef.current = Number.isNaN(idx) ? -1 : idx;
      } else {
        hoveredIndexRef.current = -1;
      }

      if (hand.isPinching) {
        if (pinchedIndexRef.current === -1) {
          // If pointing directly at a photo, grab it; otherwise grab the photo closest to screen center!
          if (hoveredIndexRef.current !== -1) {
            pinchedIndexRef.current = hoveredIndexRef.current;
            onPinchGrab?.();
          } else if (photoGroups.length > 0) {
            let bestIdx = -1;
            let bestDist = Infinity;
            const proj = new THREE.Vector3();
            photoGroups.forEach((pg, idx) => {
              pg.getWorldPosition(proj);
              proj.project(camera);
              if (proj.z < 1) {
                const d = Math.hypot(proj.x - pointer.x, proj.y - pointer.y);
                if (d < bestDist && d < 0.55) {
                  bestDist = d;
                  bestIdx = idx;
                }
              }
            });
            if (bestIdx !== -1) {
              pinchedIndexRef.current = bestIdx;
              onPinchGrab?.();
            }
          }
        }
      } else {
        pinchedIndexRef.current = -1;
      }
    } else {
      hoveredIndexRef.current = -1;
      pinchedIndexRef.current = -1;
    }

    const activeSpotlight = pinchedIndexRef.current !== -1 ? pinchedIndexRef.current : clickedIndex;

    groupRef.current.children.forEach((child, i) => {
      if (child.name !== 'photo_container') return;
      const cfg = photoConfigs[i];
      if (!cfg) return;

      const isSpotlight = activeSpotlight === i;
      const isHovered = hoveredIndexRef.current === i && !isSpotlight;

      let targetPos: THREE.Vector3;
      let targetRot: THREE.Euler;
      let targetScale = 1.0;

      if (isSpotlight) {
        const forward = new THREE.Vector3(0, 0, -7.2);
        forward.applyQuaternion(camera.quaternion);
        const worldTarget = camera.position.clone().add(forward);
        targetPos = groupRef.current!.worldToLocal(worldTarget);

        const projectedWorld = groupRef.current!.localToWorld(targetPos.clone());
        dummy.position.copy(projectedWorld);
        dummy.lookAt(camera.position);
        groupRef.current!.getWorldQuaternion(parentWorldQuat);
        const relQuat = parentWorldQuat.clone().invert().multiply(dummy.quaternion);
        targetRot = new THREE.Euler().setFromQuaternion(relQuat);
        targetScale = 2.65;
      } else if (mode === AppMode.TREE) {
        targetPos = cfg.treePos.clone();
        targetPos.y += Math.sin(t * 1.1 + i) * 0.12;
        targetRot = cfg.treeRot;
        targetScale = isHovered ? 1.05 : 0.86;
      } else if (mode === AppMode.GALAXY) {
        targetPos = cfg.galaxyPos.clone();
        targetPos.y += Math.sin(t * 0.9 + i * 1.3) * 0.25;
        targetRot = cfg.galaxyRot;
        targetScale = isHovered ? 1.32 : 1.12;
      } else if (mode === AppMode.HEART) {
        targetPos = cfg.heartPos.clone();
        targetPos.y += Math.sin(t * 1.2 + i * 0.7) * 0.06;
        targetRot = cfg.heartRot;
        targetScale = isHovered ? 1.36 : 1.18;
      } else if (mode === AppMode.LOVE_5201314) {
        targetPos = cfg.finalePos.clone();
        targetPos.y += Math.sin(t * 1.1 + i * 0.8) * 0.08;
        targetRot = cfg.finaleRot;
        targetScale = isHovered ? 1.32 : 1.14;
      } else {
        // RING_TEXT, LOVE_520, LOVE_1314: graceful outer orbit clear of center calligraphy
        const orbitAngle = t * 0.11;
        const c = Math.cos(orbitAngle);
        const s = Math.sin(orbitAngle);
        targetPos = new THREE.Vector3(
          cfg.ringPos.x * c - cfg.ringPos.z * s,
          cfg.ringPos.y + Math.sin(t * 1.2 + i) * 0.15,
          cfg.ringPos.x * s + cfg.ringPos.z * c
        );
        targetRot = cfg.ringRot;
        targetScale = isHovered ? 1.12 : 0.92;
      }

      child.position.lerp(targetPos, speed);

      if (Math.abs(child.rotation.y - targetRot.y) > Math.PI) {
        if (targetRot.y > child.rotation.y) child.rotation.y += Math.PI * 2;
        else child.rotation.y -= Math.PI * 2;
      }
      child.rotation.x = THREE.MathUtils.lerp(child.rotation.x, targetRot.x, speed);
      child.rotation.y = THREE.MathUtils.lerp(child.rotation.y, targetRot.y, speed);
      child.rotation.z = THREE.MathUtils.lerp(child.rotation.z, targetRot.z, speed);

      const newScale = THREE.MathUtils.lerp(child.scale.x, targetScale, speed);
      child.scale.setScalar(newScale);
    });
  });

  return (
    <group ref={groupRef}>
      {photoConfigs.map((cfg, i) => (
        <group
          key={cfg.url}
          name="photo_container"
          userData={{ index: i }}
          position={cfg.treePos}
          rotation={cfg.treeRot}
          onClick={(e) => {
            e.stopPropagation();
            setClickedIndex((prev) => (prev === i ? null : i));
          }}
          onPointerOver={() => {
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'auto';
          }}
        >
          {/* Polaroid Pure Silver-White Backing Card */}
          <mesh position={[0, -0.07, -0.025]}>
            <boxGeometry args={[1.28, 1.48, 0.035]} />
            <meshStandardMaterial
              color="#eef6ff"
              metalness={0.25}
              roughness={0.32}
              emissive="#bae6fd"
              emissiveIntensity={showPhotoGlow ? 0.3 : 0.08}
            />
          </mesh>

          {showPhotoGlow && (
            <mesh position={[0, -0.07, -0.045]}>
              <planeGeometry args={[1.38, 1.58]} />
              <meshBasicMaterial
                color={theme.ringColor}
                transparent
                opacity={0.28}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
              />
            </mesh>
          )}

          <Image
            url={cfg.url}
            position={[0, 0.02, 0.005]}
            scale={[1.12, 1.12]}
            transparent
            opacity={0.98}
            side={THREE.DoubleSide}
          />
        </group>
      ))}
    </group>
  );
};

export default PhotoGallery;
