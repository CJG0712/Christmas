import React, { useRef, useMemo, useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Image } from '@react-three/drei';
import * as THREE from 'three';
import { AppMode, HandData, ThemePalette } from '../types';
import { TREE_HEIGHT, TREE_RADIUS_BASE } from '../constants';

interface Props {
  mode: AppMode;
  images: string[];
  theme: ThemePalette;
  accentColor: string;
  handRef: React.MutableRefObject<HandData>;
  showPhotoGlow: boolean;
  carouselOpen: boolean;
  activePhotoIndex: number;
  carouselDragOffsetRef: React.MutableRefObject<number>;
  carouselDraggingRef: React.MutableRefObject<boolean>;
  onSelectPhoto: (index: number) => void;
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

/** Shortest circular signed distance from `from` to `to` on a ring of length `n` */
function wrappedDelta(from: number, to: number, n: number): number {
  if (n <= 1) return 0;
  let d = (((to - from) % n) + n) % n;
  if (d > n / 2) d -= n;
  return d;
}

/**
 * Silky 3D Cover-Flow Polaroid Memory Gallery
 * Supports:
 * 1. Smooth 1:1 left/right pointer, touch, wheel, keyboard & hand-wave Cover-Flow swipe browsing
 * 2. Hand-raycast PINCH (👌) to grab & zoom hovered photo cleanly (strictly non-conflicting!)
 * 3. Direct click on any 3D photo to fly smoothly into Cover-Flow Spotlight
 */
const PhotoGallery: React.FC<Props> = ({
  mode,
  images,
  theme,
  accentColor,
  handRef,
  showPhotoGlow,
  carouselOpen,
  activePhotoIndex,
  carouselDragOffsetRef,
  carouselDraggingRef,
  onSelectPhoto,
  onPinchGrab,
}) => {
  const { camera } = useThree();
  const groupRef = useRef<THREE.Group>(null);

  const pinchedIndexRef = useRef<number>(-1);
  const hoveredIndexRef = useRef<number>(-1);

  // Continuous spring-driven visual scroll state for C1-smooth Cover-Flow swiping
  const visualScrollRef = useRef<number>(activePhotoIndex);
  const scrollVelRef = useRef<number>(0);

  // Reusable math scratch objects (zero per-frame GC allocation)
  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const pointer = useMemo(() => new THREE.Vector2(), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const parentWorldQuat = useMemo(() => new THREE.Quaternion(), []);
  const parentInvQuat = useMemo(() => new THREE.Quaternion(), []);
  const camRight = useMemo(() => new THREE.Vector3(), []);
  const camUp = useMemo(() => new THREE.Vector3(), []);
  const camForward = useMemo(() => new THREE.Vector3(), []);
  const worldTarget = useMemo(() => new THREE.Vector3(), []);
  const localTarget = useMemo(() => new THREE.Vector3(), []);
  const tiltQuat = useMemo(() => new THREE.Quaternion(), []);
  const finalQuat = useMemo(() => new THREE.Quaternion(), []);
  const relQuat = useMemo(() => new THREE.Quaternion(), []);
  const yAxis = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const targetRotEuler = useMemo(() => new THREE.Euler(), []);
  const projVec = useMemo(() => new THREE.Vector3(), []);

  // Keep visualScrollRef within valid range if photo count shrinks
  useEffect(() => {
    const n = Math.max(images.length, 1);
    visualScrollRef.current = ((visualScrollRef.current % n) + n) % n;
  }, [images.length]);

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

      // 3. RING_TEXT / LOVE_520 / LOVE_1314 outer starlight orbit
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

      // 5. LOVE_5201314 Grand Finale curved showcase arc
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
    const n = Math.max(photoConfigs.length, 1);

    // 1. Hand-raycast hover + PINCH (👌) grab-to-zoom (disabled while Cover-Flow swipe carousel is open so no fighting)
    const hand = handRef.current;
    if (hand.isPresent && !carouselOpen) {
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
          if (hoveredIndexRef.current !== -1) {
            pinchedIndexRef.current = hoveredIndexRef.current;
            onPinchGrab?.();
          } else if (photoGroups.length > 0) {
            let bestIdx = -1;
            let bestDist = Infinity;
            photoGroups.forEach((pg, idx) => {
              pg.getWorldPosition(projVec);
              projVec.project(camera);
              if (projVec.z < 1) {
                const d = Math.hypot(projVec.x - pointer.x, projVec.y - pointer.y);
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

    // 2. Silky critically-damped Cover-Flow spring physics
    // When not actively dragging, smoothly decay any residual dragOffset to 0 so release handoff is C1-continuous!
    if (!carouselDraggingRef.current) {
      carouselDragOffsetRef.current *= Math.exp(-dt * 14);
      if (Math.abs(carouselDragOffsetRef.current) < 0.0008) {
        carouselDragOffsetRef.current = 0;
      }
    }

    const desiredCenter = activePhotoIndex + (carouselOpen ? carouselDragOffsetRef.current : 0);
    const prevScroll = visualScrollRef.current;
    const diff = wrappedDelta(prevScroll, desiredCenter, n);

    if (carouselDraggingRef.current && carouselOpen) {
      // Ultra-responsive 1:1 follow during active finger/mouse swipe
      visualScrollRef.current = (((prevScroll + diff * (1 - Math.exp(-dt * 24))) % n) + n) % n;
      scrollVelRef.current = diff / Math.max(dt, 0.016);
    } else {
      // Critically-damped spring snap for silky inertia glide
      const stiffness = 68;
      const damping = 15.2;
      scrollVelRef.current += (diff * stiffness - scrollVelRef.current * damping) * dt;
      visualScrollRef.current = (((prevScroll + scrollVelRef.current * dt) % n) + n) % n;
    }

    // Precompute camera basis vectors & parent inverse rotation once per frame
    camRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
    camUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
    camForward.set(0, 0, -1).applyQuaternion(camera.quaternion);
    groupRef.current.getWorldQuaternion(parentWorldQuat);
    parentInvQuat.copy(parentWorldQuat).invert();

    const followSpeed = carouselOpen
      ? carouselDraggingRef.current
        ? 1 - Math.exp(-dt * 20)
        : 1 - Math.exp(-dt * 10.5)
      : 1 - Math.exp(-dt * 4.8);

    const bankingTilt = THREE.MathUtils.clamp(-scrollVelRef.current * 0.035, -0.22, 0.22);

    groupRef.current.children.forEach((child, i) => {
      if (child.name !== 'photo_container') return;
      const cfg = photoConfigs[i];
      if (!cfg) return;

      const isPinchSpotlight = !carouselOpen && pinchedIndexRef.current === i;
      const isHovered = !carouselOpen && hoveredIndexRef.current === i && !isPinchSpotlight;

      let targetScale = 1.0;

      if (carouselOpen) {
        // Silky 3D Cover-Flow Carousel right in front of the glowing scene!
        const rel = wrappedDelta(visualScrollRef.current, i, n);
        const absRel = Math.abs(rel);
        const sign = rel < 0 ? -1 : 1;

        // Smooth curved arc spacing: hero card cleanly framed between top bar & filmstrip, full left/right neighbors visible
        const nearPart = Math.min(absRel, 1.0);
        const farPart = Math.max(0, absRel - 1.0);
        const xOff = sign * (nearPart * 3.75 + farPart * 2.45);
        const zDist = 9.7 + nearPart * 2.35 + farPart * 1.5;
        const yOff = 0.32 - Math.min(absRel, 2.5) * 0.12 + Math.sin(t * 1.45 + i) * 0.04;

        worldTarget
          .copy(camera.position)
          .addScaledVector(camForward, zDist)
          .addScaledVector(camRight, xOff)
          .addScaledVector(camUp, yOff);

        localTarget.copy(worldTarget);
        groupRef.current!.worldToLocal(localTarget);

        // Compute smooth camera-facing quaternion + Cover-Flow inward 3D angle + swipe banking
        dummy.position.copy(worldTarget);
        dummy.lookAt(camera.position);
        const coverYaw = -THREE.MathUtils.clamp(rel, -1.65, 1.65) * 0.42 + bankingTilt * (absRel < 1.2 ? 1 : 0.4);
        tiltQuat.setFromAxisAngle(yAxis, coverYaw);
        finalQuat.copy(dummy.quaternion).multiply(tiltQuat);
        relQuat.copy(parentInvQuat).multiply(finalQuat);
        targetRotEuler.setFromQuaternion(relQuat);

        targetScale =
          absRel < 1.0
            ? THREE.MathUtils.lerp(2.22, 1.42, absRel)
            : Math.max(0.45, 1.42 - farPart * 0.32);

        // Hide distant wrapped-around cards cleanly behind the curve
        child.visible = absRel < Math.max(2.6, Math.min(3.5, n * 0.48));
      } else if (isPinchSpotlight) {
        child.visible = true;
        worldTarget.copy(camera.position).addScaledVector(camForward, 7.2);
        localTarget.copy(worldTarget);
        groupRef.current!.worldToLocal(localTarget);

        dummy.position.copy(worldTarget);
        dummy.lookAt(camera.position);
        relQuat.copy(parentInvQuat).multiply(dummy.quaternion);
        targetRotEuler.setFromQuaternion(relQuat);
        targetScale = 2.65;
      } else {
        child.visible = true;
        if (mode === AppMode.TREE) {
          localTarget.copy(cfg.treePos);
          localTarget.y += Math.sin(t * 1.1 + i) * 0.12;
          targetRotEuler.copy(cfg.treeRot);
          targetScale = isHovered ? 1.08 : 0.86;
        } else if (mode === AppMode.GALAXY) {
          localTarget.copy(cfg.galaxyPos);
          localTarget.y += Math.sin(t * 0.9 + i * 1.3) * 0.25;
          targetRotEuler.copy(cfg.galaxyRot);
          targetScale = isHovered ? 1.32 : 1.12;
        } else if (mode === AppMode.HEART) {
          localTarget.copy(cfg.heartPos);
          localTarget.y += Math.sin(t * 1.2 + i * 0.7) * 0.06;
          targetRotEuler.copy(cfg.heartRot);
          targetScale = isHovered ? 1.36 : 1.18;
        } else if (mode === AppMode.LOVE_5201314) {
          localTarget.copy(cfg.finalePos);
          localTarget.y += Math.sin(t * 1.1 + i * 0.8) * 0.08;
          targetRotEuler.copy(cfg.finaleRot);
          targetScale = isHovered ? 1.32 : 1.14;
        } else {
          const orbitAngle = t * 0.11;
          const c = Math.cos(orbitAngle);
          const s = Math.sin(orbitAngle);
          localTarget.set(
            cfg.ringPos.x * c - cfg.ringPos.z * s,
            cfg.ringPos.y + Math.sin(t * 1.2 + i) * 0.15,
            cfg.ringPos.x * s + cfg.ringPos.z * c
          );
          targetRotEuler.copy(cfg.ringRot);
          targetScale = isHovered ? 1.12 : 0.92;
        }
      }

      child.position.lerp(localTarget, followSpeed);

      if (Math.abs(child.rotation.y - targetRotEuler.y) > Math.PI) {
        if (targetRotEuler.y > child.rotation.y) child.rotation.y += Math.PI * 2;
        else child.rotation.y -= Math.PI * 2;
      }
      child.rotation.x = THREE.MathUtils.lerp(child.rotation.x, targetRotEuler.x, followSpeed);
      child.rotation.y = THREE.MathUtils.lerp(child.rotation.y, targetRotEuler.y, followSpeed);
      child.rotation.z = THREE.MathUtils.lerp(child.rotation.z, targetRotEuler.z, followSpeed);

      const newScale = THREE.MathUtils.lerp(child.scale.x, targetScale, followSpeed);
      child.scale.setScalar(newScale);
    });
  });

  return (
    <group ref={groupRef}>
      {photoConfigs.map((cfg, i) => {
        const isActiveCard = carouselOpen && i === activePhotoIndex;
        return (
          <group
            key={cfg.url}
            name="photo_container"
            userData={{ index: i }}
            position={cfg.treePos}
            rotation={cfg.treeRot}
            onClick={(e) => {
              e.stopPropagation();
              onSelectPhoto(i);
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
                emissive={isActiveCard ? accentColor : '#bae6fd'}
                emissiveIntensity={isActiveCard ? 0.45 : showPhotoGlow ? 0.3 : 0.08}
              />
            </mesh>

            {showPhotoGlow && (
              <mesh position={[0, -0.07, -0.045]}>
                <planeGeometry args={[isActiveCard ? 1.44 : 1.38, isActiveCard ? 1.64 : 1.58]} />
                <meshBasicMaterial
                  color={isActiveCard ? accentColor : theme.ringColor}
                  transparent
                  opacity={isActiveCard ? 0.48 : 0.28}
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
        );
      })}
    </group>
  );
};

export default PhotoGallery;
