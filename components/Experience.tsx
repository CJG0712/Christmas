import React, { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Stars, Environment, Lightformer } from '@react-three/drei';
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing';
import ParticleTree from './ParticleTree';
import PhotoGallery from './PhotoGallery';
import Ornaments from './Ornaments';
import Snowfall from './Snowfall';
import Ground from './Ground';
import GarlandLights from './GarlandLights';
import { AppMode, AudioData, HandData, SceneConfig, ThemePalette } from '../types';
import * as THREE from 'three';

interface Props {
  mode: AppMode;
  audioRef: React.MutableRefObject<AudioData>;
  handRef: React.MutableRefObject<HandData>;
  config: SceneConfig;
  theme: ThemePalette;
  images: string[];
  onFpsUpdate?: (fps: number) => void;
  onPinchGrab?: () => void;
}

const SceneContent: React.FC<Props> = ({
  mode,
  audioRef,
  handRef,
  config,
  theme,
  images,
  onFpsUpdate,
  onPinchGrab,
}) => {
  const rotationGroup = useRef<THREE.Group>(null);
  const spinYRef = useRef(0);
  const fpsFramesRef = useRef(0);
  const fpsLastTimeRef = useRef(performance.now());

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);

    // Lightweight 1-second live FPS reporter for the studio telemetry bar
    fpsFramesRef.current++;
    const now = performance.now();
    if (now - fpsLastTimeRef.current >= 1000) {
      const fps = Math.round((fpsFramesRef.current * 1000) / (now - fpsLastTimeRef.current));
      onFpsUpdate?.(fps);
      fpsFramesRef.current = 0;
      fpsLastTimeRef.current = now;
    }

    if (!rotationGroup.current) return;

    const hand = handRef.current;
    // Pause rotation drift while actively pinching a photo so spotlight stays rock-steady
    const handSteerX = hand.isPresent && !hand.isPinching ? (hand.x - 0.5) * 1.1 : 0;
    const handSteerY = hand.isPresent && !hand.isPinching ? (hand.y - 0.5) * 0.42 : 0;

    if (mode === AppMode.TREE) {
      spinYRef.current += dt * 0.14;
      const targetY = spinYRef.current + handSteerX * 0.85;
      rotationGroup.current.rotation.y = THREE.MathUtils.lerp(rotationGroup.current.rotation.y, targetY, dt * 3.5);
      rotationGroup.current.rotation.x = THREE.MathUtils.lerp(rotationGroup.current.rotation.x, handSteerY * 0.35, dt * 3.5);
    } else if (mode === AppMode.GALAXY) {
      spinYRef.current += dt * 0.09;
      const targetY = spinYRef.current + handSteerX * 1.45;
      rotationGroup.current.rotation.y = THREE.MathUtils.lerp(rotationGroup.current.rotation.y, targetY, dt * 3.2);
      rotationGroup.current.rotation.x = THREE.MathUtils.lerp(rotationGroup.current.rotation.x, handSteerY * 0.62, dt * 3.2);
    } else {
      // Front-facing romantic formations (RING_TEXT, HEART, 520, 1314, 5201314)
      const twoPi = Math.PI * 2;
      const nearestZero = Math.round(rotationGroup.current.rotation.y / twoPi) * twoPi;
      spinYRef.current = nearestZero;
      const targetY = nearestZero + handSteerX * 0.55;
      const targetX = handSteerY * 0.28;
      rotationGroup.current.rotation.y = THREE.MathUtils.lerp(rotationGroup.current.rotation.y, targetY, dt * 4.2);
      rotationGroup.current.rotation.x = THREE.MathUtils.lerp(rotationGroup.current.rotation.x, targetX, dt * 4.2);
    }
  });

  return (
    <group ref={rotationGroup}>
      <ParticleTree
        mode={mode}
        audioRef={audioRef}
        count={config.particleCount}
        theme={theme}
        treeBrightness={config.treeBrightness}
        nebulaBrightness={config.nebulaBrightness}
        sparkleIntensity={config.sparkleIntensity}
      />
      <Ornaments
        mode={mode}
        audioRef={audioRef}
        ornamentCount={config.ornamentCount}
        visible={config.showOrnaments}
        theme={theme}
      />
      <GarlandLights mode={mode} audioRef={audioRef} theme={theme} visible={config.showGarland} />
      <Ground mode={mode} audioRef={audioRef} theme={theme} visible={config.showGroundRings} />
      <PhotoGallery
        mode={mode}
        images={images}
        theme={theme}
        handRef={handRef}
        showPhotoGlow={config.showPhotoGlow}
        onPinchGrab={onPinchGrab}
      />
    </group>
  );
};

const Experience: React.FC<Props> = ({
  mode,
  audioRef,
  handRef,
  config,
  theme,
  images,
  onFpsUpdate,
  onPinchGrab,
}) => {
  const lite = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('lite');

  return (
    <div
      className="w-full h-screen relative"
      style={{
        background: `radial-gradient(ellipse at 50% 35%, ${theme.bgGradientTop} 0%, ${theme.bg} 72%, #01030a 100%)`,
      }}
    >
      <Canvas
        camera={{ position: [0, 0.7, 26.2], fov: 42 }}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.04 }}
        dpr={[1, 2]}
      >
        <color attach="background" args={[theme.bg]} />
        <fog attach="fog" args={[theme.bg, 22, 62]} />

        <ambientLight intensity={0.42} color="#b8dcff" />
        <directionalLight position={[-12, 16, 8]} intensity={0.85} color="#cce8ff" />
        <pointLight position={[10, 6, 12]} intensity={14} distance={45} decay={2} color="#38bdf8" />
        <pointLight position={[-10, -4, 10]} intensity={8} distance={36} decay={2} color="#6366f1" />

        <Environment resolution={256}>
          <group>
            <Lightformer intensity={3.2} position={[0, 6, 10]} scale={[12, 6, 1]} color="#dff4ff" />
            <Lightformer intensity={2.2} position={[-9, 3, -6]} rotation-y={Math.PI / 3} scale={[8, 5, 1]} color="#38bdf8" />
            <Lightformer intensity={1.8} position={[9, 4, -4]} rotation-y={-Math.PI / 3} scale={[7, 5, 1]} color="#818cf8" />
            <Lightformer intensity={1.1} position={[0, 10, 0]} rotation-x={Math.PI / 2} scale={[10, 10, 1]} color="#ffffff" />
            <Lightformer intensity={0.9} position={[0, -7, 0]} rotation-x={-Math.PI / 2} scale={[12, 12, 1]} color="#1e40af" />
          </group>
        </Environment>

        <SceneContent
          mode={mode}
          audioRef={audioRef}
          handRef={handRef}
          config={config}
          theme={theme}
          images={images}
          onFpsUpdate={onFpsUpdate}
          onPinchGrab={onPinchGrab}
        />

        <Snowfall
          count={lite ? 420 : config.snowCount}
          theme={theme}
          showSnow={config.showSnow}
          nebulaBrightness={config.nebulaBrightness}
        />
        <Stars radius={120} depth={55} count={lite ? 1400 : 3800} factor={3.2} saturation={0.15} fade speed={0.45} />

        {!lite && (
          <EffectComposer enableNormalPass={false}>
            <Bloom
              luminanceThreshold={0.56}
              mipmapBlur
              intensity={config.bloomIntensity / 100}
              radius={0.55}
            />
            <Vignette eskil={false} offset={0.22} darkness={0.76} />
          </EffectComposer>
        )}

        <OrbitControls
          enableZoom={true}
          enablePan={false}
          enableRotate={true}
          maxDistance={42}
          minDistance={9}
          maxPolarAngle={Math.PI * 0.62}
          minPolarAngle={Math.PI * 0.22}
          dampingFactor={0.06}
          enableDamping={true}
          autoRotate={false}
        />
      </Canvas>
    </div>
  );
};

export default Experience;
