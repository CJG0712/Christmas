import React, { useMemo, useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { AppMode, ThemePalette } from '../types';

interface Props {
  mode: AppMode;
  theme: ThemePalette;
  accentColor: string;
  visible: boolean;
}

/** Procedural soft luminous mini heart sprite texture */
function createMiniHeartTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Soft outer glow halo
  const halo = ctx.createRadialGradient(cx, cy, 4, cx, cy, size * 0.48);
  halo.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
  halo.addColorStop(0.38, 'rgba(255, 220, 240, 0.34)');
  halo.addColorStop(1, 'rgba(255, 220, 240, 0.0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // Delicate crisp heart silhouette
  ctx.save();
  ctx.translate(cx, cy + 4);
  ctx.beginPath();
  ctx.moveTo(0, 24);
  ctx.bezierCurveTo(-36, -2, -34, -30, -16, -30);
  ctx.bezierCurveTo(-5, -30, 0, -20, 0, -14);
  ctx.bezierCurveTo(0, -20, 5, -30, 16, -30);
  ctx.bezierCurveTo(34, -30, 36, -2, 0, 24);
  ctx.closePath();

  const fillGrad = ctx.createLinearGradient(0, -30, 0, 26);
  fillGrad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
  fillGrad.addColorStop(1, 'rgba(230, 242, 255, 0.78)');
  ctx.fillStyle = fillGrad;
  ctx.shadowColor = 'rgba(255, 255, 255, 0.9)';
  ctx.shadowBlur = 12;
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/** Procedural ethereal calligraphic "I Love You" whisper texture */
function createILoveYouTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 320;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, w, h);

  // Subtle ambient backlight behind script
  const glow = ctx.createRadialGradient(w / 2, h / 2, 16, w / 2, h / 2, w * 0.42);
  glow.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
  glow.addColorStop(0.55, 'rgba(220, 240, 255, 0.05)');
  glow.addColorStop(1, 'rgba(220, 240, 255, 0.0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Delicate romantic calligraphic script (zero external webfont dependency)
  ctx.font = 'italic 500 116px "Snell Roundhand", "Segoe Script", "Brush Script MT", "Apple Chancery", "Didot", Georgia, serif';
  ctx.shadowColor = 'rgba(255, 255, 255, 0.85)';
  ctx.shadowBlur = 24;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.fillText('I Love You', w / 2, h * 0.48);

  // Fine poetic flourish underline + mini heart center dot
  ctx.shadowBlur = 10;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.48)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(w * 0.28, h * 0.76);
  ctx.quadraticCurveTo(w * 0.42, h * 0.72, w * 0.48, h * 0.76);
  ctx.moveTo(w * 0.52, h * 0.76);
  ctx.quadraticCurveTo(w * 0.58, h * 0.72, w * 0.72, h * 0.76);
  ctx.stroke();

  ctx.font = '18px Georgia, serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.fillText('♥', w / 2, h * 0.765);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

interface FloatingHeartItem {
  angle: number;
  radius: number;
  y: number;
  speed: number;
  swayPhase: number;
  scale: number;
  tintMix: number;
}

/**
 * Romantic Atmosphere Layer:
 * 1. Gently rising luminous mini 3D hearts floating around the scene
 * 2. Ethereal breathing calligraphic "I Love You" script (若隐若现) shimmering softly in the night sky
 */
const RomanticAtmosphere: React.FC<Props> = ({ mode, theme, accentColor, visible }) => {
  const heartsGroupRef = useRef<THREE.Group>(null);
  const whisperMeshRef = useRef<THREE.Mesh>(null);
  const whisperMesh2Ref = useRef<THREE.Mesh>(null);

  const heartTex = useMemo(() => createMiniHeartTexture(), []);
  const loveTex = useMemo(() => createILoveYouTexture(), []);

  useEffect(() => {
    return () => {
      heartTex.dispose();
      loveTex.dispose();
    };
  }, [heartTex, loveTex]);

  const HEART_COUNT = 26;
  const heartItems = useMemo<FloatingHeartItem[]>(() => {
    return Array.from({ length: HEART_COUNT }).map((_, i) => ({
      angle: (i / HEART_COUNT) * Math.PI * 2 + Math.random() * 0.4,
      radius: 5.8 + Math.random() * 11.5,
      y: -8.5 + Math.random() * 18,
      speed: 0.35 + Math.random() * 0.55,
      swayPhase: Math.random() * Math.PI * 2,
      scale: 0.42 + Math.random() * 0.52,
      tintMix: Math.random(),
    }));
  }, []);

  useFrame((state, delta) => {
    if (!visible) return;
    const dt = Math.min(delta, 0.05);
    const t = state.clock.getElapsedTime();

    const isRomanticPeak =
      mode === AppMode.HEART ||
      mode === AppMode.LOVE_520 ||
      mode === AppMode.LOVE_1314 ||
      mode === AppMode.LOVE_5201314;

    // Animate drifting luminous mini hearts
    if (heartsGroupRef.current) {
      const heartOpacityGain = isRomanticPeak ? 0.78 : 0.42;
      heartsGroupRef.current.children.forEach((child, idx) => {
        const item = heartItems[idx];
        if (!item) return;
        item.y += item.speed * dt;
        if (item.y > 10.5) item.y = -8.5;

        const a = item.angle + t * 0.06;
        const sway = Math.sin(t * 0.9 + item.swayPhase) * 0.65;
        child.position.set(
          Math.cos(a) * item.radius + sway,
          item.y,
          Math.sin(a) * item.radius - 2.2
        );

        const verticalFade =
          THREE.MathUtils.smoothstep(item.y, -8.5, -5.0) *
          (1 - THREE.MathUtils.smoothstep(item.y, 7.2, 10.5));
        const pulse = 0.62 + 0.38 * Math.sin(t * 2.0 + item.swayPhase);
        const s = item.scale * (0.9 + 0.16 * pulse) * (isRomanticPeak ? 1.15 : 0.85);
        child.scale.set(s, s, 1);

        const sprite = child as THREE.Sprite;
        (sprite.material as THREE.SpriteMaterial).opacity = verticalFade * pulse * heartOpacityGain;
      });
    }

    // Ethereal "若隐若现" breathing calligraphic "I Love You" in the night sky
    if (whisperMeshRef.current) {
      const breath = Math.pow(0.5 + 0.5 * Math.sin(t * 0.62), 2.0);
      const maxOp =
        mode === AppMode.LOVE_5201314 || mode === AppMode.HEART
          ? 0.42
          : mode === AppMode.TREE || mode === AppMode.GALAXY
          ? 0.28
          : 0.22;
      const mat = whisperMeshRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.04 + breath * maxOp;
      whisperMeshRef.current.position.y = 6.9 + Math.sin(t * 0.45) * 0.35;
      whisperMeshRef.current.position.x = -7.8 + Math.cos(t * 0.32) * 0.45;
    }

    if (whisperMesh2Ref.current) {
      const breath2 = Math.pow(0.5 + 0.5 * Math.sin(t * 0.55 + Math.PI), 2.0);
      const maxOp2 = isRomanticPeak ? 0.34 : 0.22;
      const mat2 = whisperMesh2Ref.current.material as THREE.MeshBasicMaterial;
      mat2.opacity = 0.03 + breath2 * maxOp2;
      whisperMesh2Ref.current.position.y = -4.2 + Math.cos(t * 0.42) * 0.3;
      whisperMesh2Ref.current.position.x = 8.4 + Math.sin(t * 0.28) * 0.4;
    }
  });

  if (!visible) return null;

  return (
    <group>
      {/* Floating Luminous Mini Hearts */}
      <group ref={heartsGroupRef}>
        {heartItems.map((item, idx) => (
          <sprite key={idx} scale={[item.scale, item.scale, 1]}>
            <spriteMaterial
              map={heartTex}
              color={item.tintMix > 0.45 ? accentColor : theme.particleAccent}
              transparent
              opacity={0.5}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              toneMapped={false}
            />
          </sprite>
        ))}
      </group>

      {/* Ethereal Breathing Calligraphic "I Love You" (Upper-Left Sky Whisper) */}
      <mesh ref={whisperMeshRef} position={[-7.8, 6.9, -14]} rotation={[0, 0.14, 0.05]}>
        <planeGeometry args={[12.5, 3.9]} />
        <meshBasicMaterial
          map={loveTex}
          color={theme.starColor}
          transparent
          opacity={0.22}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </mesh>

      {/* Secondary Counter-Phase Whisper (Lower-Right Twilight) */}
      <mesh ref={whisperMesh2Ref} position={[8.4, -4.2, -16]} rotation={[0, -0.16, -0.04]}>
        <planeGeometry args={[10.5, 3.3]} />
        <meshBasicMaterial
          map={loveTex}
          color={theme.particleAccent}
          transparent
          opacity={0.16}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
};

export default RomanticAtmosphere;
