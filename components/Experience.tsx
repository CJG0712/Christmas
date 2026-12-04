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
import NightSkyBackdrop from './NightSkyBackdrop';
import RomanticAtmosphere from './RomanticAtmosphere';
import ChristmasReindeer from './ChristmasReindeer';
import { AppMode, AudioData, HandData, SceneConfig, ThemePalette } from '../types';
import * as THREE from 'three';

interface Props {
  mode: AppMode;
  audioRef: React.MutableRefObject<AudioData>;
  handRef: React.MutableRefObject<HandData>;
  config: SceneConfig;
  theme: ThemePalette;
  images: string[];
  colorBurstId: number;
  finaleLabel: string;
  finaleSubtitle: string;
  carouselOpen: boolean;
  activePhotoIndex: number;
  carouselDragOffsetRef: React.MutableRefObject<number>;
  carouselDraggingRef: React.MutableRefObject<boolean>;
  onSelectPhoto: (index: number) => void;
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
  finaleLabel,
  finaleSubtitle,
  carouselOpen,
  activePhotoIndex,
  carouselDragOffsetRef,
  carouselDraggingRef,
  onSelectPhoto,
  onFpsUpdate,
  onPinchGrab,
}) => {
  const rotationGroup = useRef<THREE.Group>(null);
  const spinYRef = useRef(0);
  const fpsFramesRef = useRef(0);
  const fpsLastTimeRef = useRef(performance.now());

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);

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
        treeColor1={config.treeColor1}
        treeColor2={config.treeColor2}
        treeBrightness={config.treeBrightness}
        nebulaBrightness={config.nebulaBrightness}
        sparkleIntensity={config.sparkleIntensity}
        finaleLabel={finaleLabel}
        finaleSubtitle={finaleSubtitle}
      />
      <Ornaments
        mode={mode}
        audioRef={audioRef}
        boxCount={config.boxCount}
        baubleCount={config.baubleCount}
        boxColor1={config.boxColor1}
        boxColor2={config.boxColor2}
        ribbonColor={config.ribbonColor}
        baubleColor={config.baubleColor}
        visible={config.showOrnaments}
        theme={theme}
      />
      <GarlandLights mode={mode} audioRef={audioRef} theme={theme} visible={config.showGarland} />
      <Ground
        mode={mode}
        audioRef={audioRef}
        theme={theme}
        accentColor={config.treeColor1}
        visible={config.showGroundRings}
      />
      <PhotoGallery
        mode={mode}
        images={images}
        theme={theme}
        accentColor={config.treeColor1}
        handRef={handRef}
        showPhotoGlow={config.showPhotoGlow}
        carouselOpen={carouselOpen}
        activePhotoIndex={activePhotoIndex}
        carouselDragOffsetRef={carouselDragOffsetRef}
        carouselDraggingRef={carouselDraggingRef}
        onSelectPhoto={onSelectPhoto}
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
  colorBurstId,
  finaleLabel,
  finaleSubtitle,
  carouselOpen,
  activePhotoIndex,
  carouselDragOffsetRef,
  carouselDraggingRef,
  onSelectPhoto,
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
        camera={{ position: [0, 1.35, 26.8], fov: 42 }}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.06 }}
        dpr={[1, 1.5]}
      >
        <color attach="background" args={[theme.bg]} />
        <fog attach="fog" args={[theme.bg, 26, 78]} />

        <ambientLight intensity={0.44} color={theme.particleCore} />
        <directionalLight position={[-12, 16, 8]} intensity={0.9} color={theme.starColor} />
        <pointLight position={[10, 6, 12]} intensity={14} distance={48} decay={2} color={config.treeColor1} />
        <pointLight position={[-10, -4, 10]} intensity={9} distance={40} decay={2} color={config.auroraColor} />

        {/* Dynamic theme-harmonized studio reflections */}
        <Environment resolution={256}>
          <group>
            <Lightformer intensity={3.4} position={[0, 6, 10]} scale={[12, 6, 1]} color={theme.particleCore} />
            <Lightformer intensity={2.4} position={[-9, 3, -6]} rotation-y={Math.PI / 3} scale={[8, 5, 1]} color={config.treeColor1} />
            <Lightformer intensity={2.0} position={[9, 4, -4]} rotation-y={-Math.PI / 3} scale={[7, 5, 1]} color={config.auroraColor} />
            <Lightformer intensity={1.2} position={[0, 10, 0]} rotation-x={Math.PI / 2} scale={[10, 10, 1]} color="#ffffff" />
            <Lightformer intensity={0.9} position={[0, -7, 0]} rotation-x={-Math.PI / 2} scale={[12, 12, 1]} color={config.treeColor2} />
          </group>
        </Environment>

        {/* Cinematic Night Sky Dome + Multi-Curtain Aurora + Moon Halo + Shooting Stars */}
        <NightSkyBackdrop
          theme={theme}
          auroraColor={config.auroraColor}
          nebulaBrightness={config.nebulaBrightness}
        />

        <RomanticAtmosphere
          mode={mode}
          theme={theme}
          accentColor={config.treeColor1}
          visible={config.showRomanticOverlay}
        />

        {/* Iconic Running Christmas Reindeer + Color-Matched Side Hearts on Theme Color Change */}
        <ChristmasReindeer
          colorBurstId={colorBurstId}
          theme={theme}
          accentColor={config.treeColor1}
          secondaryColor={config.auroraColor}
          alwaysRun={config.reindeerAlwaysRun}
        />

        <SceneContent
          mode={mode}
          audioRef={audioRef}
          handRef={handRef}
          config={config}
          theme={theme}
          images={images}
          colorBurstId={colorBurstId}
          finaleLabel={finaleLabel}
          finaleSubtitle={finaleSubtitle}
          carouselOpen={carouselOpen}
          activePhotoIndex={activePhotoIndex}
          carouselDragOffsetRef={carouselDragOffsetRef}
          carouselDraggingRef={carouselDraggingRef}
          onSelectPhoto={onSelectPhoto}
          onFpsUpdate={onFpsUpdate}
          onPinchGrab={onPinchGrab}
        />

        <Snowfall
          count={lite ? 500 : config.snowCount}
          theme={theme}
          accentColor={config.treeColor1}
          showSnow={config.showSnow}
        />
        <Stars radius={125} depth={60} count={lite ? 1600 : 4600} factor={3.4} saturation={0.2} fade speed={0.45} />

        {!lite && (
          <EffectComposer enableNormalPass={false}>
            <Bloom
              luminanceThreshold={0.55}
              mipmapBlur
              intensity={config.bloomIntensity / 100}
              radius={0.56}
            />
            <Vignette eskil={false} offset={0.22} darkness={0.72} />
          </EffectComposer>
        )}

        <OrbitControls
          enableZoom={!carouselOpen}
          enablePan={false}
          enableRotate={!carouselOpen}
          maxDistance={44}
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

export default React.memo(Experience);
