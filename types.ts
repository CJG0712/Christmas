declare global {
  namespace JSX {
    interface IntrinsicElements {
      ambientLight: any;
      color: any;
      fog: any;
      group: any;
      instancedMesh: any;
      mesh: any;
      meshBasicMaterial: any;
      meshStandardMaterial: any;
      octahedronGeometry: any;
      planeGeometry: any;
      pointLight: any;
      ringGeometry: any;
      sphereGeometry: any;
      boxGeometry: any;
      cylinderGeometry: any;
      [elemName: string]: any;
    }
  }
}

export enum AppMode {
  TREE = 'TREE',
  GALAXY = 'GALAXY',
  RING_TEXT = 'RING_TEXT',
  HEART = 'HEART',
  LOVE_520 = 'LOVE_520',
  LOVE_1314 = 'LOVE_1314',
  LOVE_5201314 = 'LOVE_5201314',
}

/**
 * Strictly disjoint 8-gesture taxonomy (verified mutually exclusive in 21-landmark space):
 * - FIST       [0,0,0,0,0] -> TREE / digit 0
 * - ONE        [0,1,0,0,0] -> LOVE_520 / digit 1
 * - TWO        [0,1,1,0,0] -> RING_TEXT ("Merry Christmas") / digit 2
 * - THREE      [0,1,1,1,0] -> LOVE_1314 / digit 3
 * - FOUR       [0,1,1,1,1] (thumb tucked) -> HEART + Photo Wall / digit 4
 * - FIVE       [1,1,1,1,1] (all spread) -> GALAXY / digit 5
 * - PINCH      (thumb+index touching, >=2 of M/R/P extended) -> Grab & zoom hovered 3D photo
 * - LOVE_SIGN  [1,1,0,0,1] (ILY: thumb+index+pinky) -> Enter/toggle 5201314 Love Sequence
 */
export enum Gesture {
  IDLE = 'IDLE',
  FIST = 'FIST',
  ONE = 'ONE',
  TWO = 'TWO',
  THREE = 'THREE',
  FOUR = 'FOUR',
  FIVE = 'FIVE',
  PINCH = 'PINCH',
  LOVE_SIGN = 'LOVE_SIGN',
}

export type ThemeId = 'glacier' | 'aurora' | 'moonlight';

export interface ThemePalette {
  id: ThemeId;
  name: string;
  subtitle: string;
  bg: string;
  bgGradientTop: string;
  particleCore: string;
  particleMid: string;
  particleDeep: string;
  particleAccent: string;
  starColor: string;
  ringColor: string;
  boxColor1: string;
  boxColor2: string;
  ribbonColor: string;
  baubleColor: string;
  uiAccent: string;
  auroraA: string;
  auroraB: string;
}

export interface HandData {
  x: number; // Normalized 0-1 (mirrored screen space)
  y: number; // Normalized 0-1
  gesture: Gesture;
  isPresent: boolean;
  isPinching: boolean;
}

export interface AudioData {
  averageFrequency: number; // 0-255
  bassFrequency: number;    // 0-255
  frequencyData: Uint8Array;
}

export interface TelemetryData {
  fps: number | null;
  latencyMs: number | null;
}

export interface SceneConfig {
  theme: ThemeId;
  cameraScale: number;       // 60 - 160 (%)
  photoCount: number;        // 1 - 12 visible cards
  ornamentCount: number;     // 0 - 180 total gifts + baubles
  particleCount: number;     // 6000 - 20000
  treeBrightness: number;    // 50 - 160 (%)
  nebulaBrightness: number;  // 50 - 160 (%)
  bloomIntensity: number;    // 30 - 160 (%) mapped to EffectComposer Bloom
  sparkleIntensity: number;  // 0 - 160 (%)
  snowCount: number;
  // Scene detail toggles (mirroring reference studio panel)
  showGroundRings: boolean;  // 树下冰环
  showSnow: boolean;         // 前景星尘
  showGarland: boolean;      // 枝头水晶
  showOrnaments: boolean;    // 节日挂饰
  showPhotoGlow: boolean;    // 照片炫光
  enableChimes: boolean;     // 轻铃音
  // Custom romantic dedication
  loveMessage: string;
}
