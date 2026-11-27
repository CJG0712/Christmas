import React, { useMemo, useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ThemePalette } from '../types';

interface Snowflake {
  speed: number;
  driftPhase: number;
  driftAmp: number;
}

const SNOW_VERTEX = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  uniform float uPixelRatio;
  varying float vAlpha;

  void main() {
    vAlpha = aAlpha;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = clamp(aSize * uPixelRatio * (150.0 / max(-mvPos.z, 1.0)), 1.4, 24.0);
  }
`;

const SNOW_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;
    float soft = smoothstep(0.5, 0.05, d);
    float core = exp(-d * d * 18.0);
    gl_FragColor = vec4(mix(uColor, vec3(1.0), core * 0.72), (soft * 0.6 + core * 0.45) * vAlpha);
  }
`;

/**
 * Multi-depth soft bokeh Snowfall + gently rising ambient Fireflies / Diamond Motes
 */
const Snowfall: React.FC<{
  count?: number;
  theme: ThemePalette;
  accentColor: string;
  showSnow: boolean;
}> = ({ count = 1650, theme, accentColor, showSnow }) => {
  const snowRef = useRef<THREE.Points>(null);
  const motesRef = useRef<THREE.Points>(null);
  const AREA_RADIUS = 29;
  const TOP = 18;
  const BOTTOM = -10.5;
  const MOTE_COUNT = 220;

  const { positions, sizes, alphas, flakes } = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const alphas = new Float32Array(count);
    const flakes: Snowflake[] = [];

    for (let i = 0; i < count; i++) {
      const r = Math.sqrt(Math.random()) * AREA_RADIUS;
      const angle = Math.random() * Math.PI * 2;
      positions[i * 3] = Math.cos(angle) * r;
      positions[i * 3 + 1] = BOTTOM + Math.random() * (TOP - BOTTOM);
      positions[i * 3 + 2] = Math.sin(angle) * r;

      sizes[i] = 0.52 + Math.pow(Math.random(), 2.3) * 2.0;
      alphas[i] = 0.32 + Math.random() * 0.58;
      flakes.push({
        speed: 0.42 + Math.random() * 1.0,
        driftPhase: Math.random() * Math.PI * 2,
        driftAmp: 0.16 + Math.random() * 0.52,
      });
    }
    return { positions, sizes, alphas, flakes };
  }, [count]);

  // Gently rising warm/diamond romantic air fireflies around the tree
  const { motePos, moteSizes, moteAlphas, moteSpecs } = useMemo(() => {
    const motePos = new Float32Array(MOTE_COUNT * 3);
    const moteSizes = new Float32Array(MOTE_COUNT);
    const moteAlphas = new Float32Array(MOTE_COUNT);
    const moteSpecs: Snowflake[] = [];
    for (let i = 0; i < MOTE_COUNT; i++) {
      const r = 3.5 + Math.random() * 15;
      const a = Math.random() * Math.PI * 2;
      motePos[i * 3] = Math.cos(a) * r;
      motePos[i * 3 + 1] = BOTTOM + Math.random() * (TOP - BOTTOM);
      motePos[i * 3 + 2] = Math.sin(a) * r;
      moteSizes[i] = 1.1 + Math.random() * 1.6;
      moteAlphas[i] = 0.25 + Math.random() * 0.5;
      moteSpecs.push({
        speed: 0.22 + Math.random() * 0.45,
        driftPhase: Math.random() * Math.PI * 2,
        driftAmp: 0.28 + Math.random() * 0.5,
      });
    }
    return { motePos, moteSizes, moteAlphas, moteSpecs };
  }, []);

  const snowUniforms = useMemo(
    () => ({
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uColor: { value: new THREE.Color(theme.particleCore) },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const moteUniforms = useMemo(
    () => ({
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uColor: { value: new THREE.Color(accentColor) },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  useEffect(() => {
    snowUniforms.uColor.value.set(theme.particleCore);
    moteUniforms.uColor.value.set(accentColor);
  }, [theme, accentColor, snowUniforms, moteUniforms]);

  useFrame((state, delta) => {
    if (!showSnow) return;
    const dt = Math.min(delta, 0.05);
    const t = state.clock.getElapsedTime();

    if (snowRef.current) {
      const pos = snowRef.current.geometry.attributes.position as THREE.BufferAttribute;
      const arr = pos.array as Float32Array;
      for (let i = 0; i < count; i++) {
        const ix = i * 3;
        arr[ix + 1] -= flakes[i].speed * dt;
        arr[ix] += Math.sin(t * 0.7 + flakes[i].driftPhase) * flakes[i].driftAmp * dt;
        arr[ix + 2] += Math.cos(t * 0.55 + flakes[i].driftPhase) * flakes[i].driftAmp * dt;

        if (arr[ix + 1] < BOTTOM) {
          const r = Math.sqrt(Math.random()) * AREA_RADIUS;
          const angle = Math.random() * Math.PI * 2;
          arr[ix] = Math.cos(angle) * r;
          arr[ix + 1] = TOP;
          arr[ix + 2] = Math.sin(angle) * r;
        }
      }
      pos.needsUpdate = true;
    }

    if (motesRef.current) {
      const pos = motesRef.current.geometry.attributes.position as THREE.BufferAttribute;
      const arr = pos.array as Float32Array;
      for (let i = 0; i < MOTE_COUNT; i++) {
        const ix = i * 3;
        arr[ix + 1] += moteSpecs[i].speed * dt;
        arr[ix] += Math.cos(t * 0.5 + moteSpecs[i].driftPhase) * moteSpecs[i].driftAmp * dt;
        arr[ix + 2] += Math.sin(t * 0.45 + moteSpecs[i].driftPhase) * moteSpecs[i].driftAmp * dt;
        if (arr[ix + 1] > TOP) {
          arr[ix + 1] = BOTTOM;
        }
      }
      pos.needsUpdate = true;
    }
  });

  if (!showSnow) return null;

  return (
    <group>
      <points ref={snowRef} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
          <bufferAttribute attach="attributes-aSize" args={[sizes, 1]} />
          <bufferAttribute attach="attributes-aAlpha" args={[alphas, 1]} />
        </bufferGeometry>
        <shaderMaterial
          vertexShader={SNOW_VERTEX}
          fragmentShader={SNOW_FRAGMENT}
          uniforms={snowUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>

      <points ref={motesRef} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[motePos, 3]} />
          <bufferAttribute attach="attributes-aSize" args={[moteSizes, 1]} />
          <bufferAttribute attach="attributes-aAlpha" args={[moteAlphas, 1]} />
        </bufferGeometry>
        <shaderMaterial
          vertexShader={SNOW_VERTEX}
          fragmentShader={SNOW_FRAGMENT}
          uniforms={moteUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  );
};

export default Snowfall;
