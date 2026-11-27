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
    gl_PointSize = clamp(aSize * uPixelRatio * (145.0 / max(-mvPos.z, 1.0)), 1.5, 22.0);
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
    gl_FragColor = vec4(mix(uColor, vec3(1.0), core * 0.7), (soft * 0.65 + core * 0.45) * vAlpha);
  }
`;

const AURORA_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const AURORA_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying vec2 vUv;

  void main() {
    float x = vUv.x;
    float y = vUv.y;
    float wave1 = sin(x * 5.0 + uTime * 0.22) * 0.14 + sin(x * 11.0 - uTime * 0.16) * 0.06;
    float wave2 = cos(x * 4.2 - uTime * 0.18 + 1.4) * 0.16 + sin(x * 8.5 + uTime * 0.14) * 0.05;

    float band1 = exp(-pow((y - (0.58 + wave1)) * 5.4, 2.0));
    float band2 = exp(-pow((y - (0.44 + wave2)) * 6.2, 2.0));

    float edgeFade = smoothstep(0.0, 0.22, x) * smoothstep(1.0, 0.78, x);
    float vFade = smoothstep(0.05, 0.4, y) * smoothstep(0.98, 0.6, y);

    vec3 col = uColorA * band1 + uColorB * band2 * 0.85;
    float alpha = (band1 * 0.16 + band2 * 0.13) * edgeFade * vFade;

    gl_FragColor = vec4(col, alpha);
  }
`;

/**
 * Multi-depth soft bokeh Snowfall + subtle Midnight Aurora Veil
 */
const Snowfall: React.FC<{
  count?: number;
  theme: ThemePalette;
  showSnow: boolean;
  nebulaBrightness: number;
}> = ({ count = 1400, theme, showSnow, nebulaBrightness }) => {
  const pointsRef = useRef<THREE.Points>(null);
  const AREA_RADIUS = 28;
  const TOP = 17;
  const BOTTOM = -10;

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

      sizes[i] = 0.55 + Math.pow(Math.random(), 2.2) * 1.95;
      alphas[i] = 0.35 + Math.random() * 0.55;
      flakes.push({
        speed: 0.45 + Math.random() * 1.05,
        driftPhase: Math.random() * Math.PI * 2,
        driftAmp: 0.18 + Math.random() * 0.55,
      });
    }
    return { positions, sizes, alphas, flakes };
  }, [count]);

  const snowUniforms = useMemo(
    () => ({
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uColor: { value: new THREE.Color('#dbeeff') },
    }),
    []
  );

  const auroraUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(theme.auroraA) },
      uColorB: { value: new THREE.Color(theme.auroraB) },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  useEffect(() => {
    const gain = nebulaBrightness / 100;
    auroraUniforms.uColorA.value.set(theme.auroraA).multiplyScalar(gain);
    auroraUniforms.uColorB.value.set(theme.auroraB).multiplyScalar(gain);
  }, [theme, nebulaBrightness, auroraUniforms]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.getElapsedTime();
    auroraUniforms.uTime.value = t;

    if (!pointsRef.current) return;
    const pos = pointsRef.current.geometry.attributes.position as THREE.BufferAttribute;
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
  });

  return (
    <group>
      {/* Distant midnight aurora curtain */}
      <mesh position={[0, 5.5, -24]} rotation={[0.06, 0, 0]}>
        <planeGeometry args={[58, 22, 1, 1]} />
        <shaderMaterial
          vertexShader={AURORA_VERTEX}
          fragmentShader={AURORA_FRAGMENT}
          uniforms={auroraUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Soft circular bokeh snowfall */}
      {showSnow && (
        <points ref={pointsRef} frustumCulled={false}>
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
      )}
    </group>
  );
};

export default Snowfall;
