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
  TWO_HAND_HEART = 'TWO_HAND_HEART',
}

export type ThemeId =
  | 'glacier'
  | 'tiffany'
  | 'sakura'
  | 'champagne'
  | 'emerald'
  | 'lavender'
  | 'aurora'
  | 'crimson';

export interface ThemePalette {
  id: ThemeId;
  name: string;
  subtitle: string;
  swatch: [string, string, string];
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
  x: number;
  y: number;
  gesture: Gesture;
  isPresent: boolean;
  isPinching: boolean;
}

export interface AudioData {
  averageFrequency: number;
  bassFrequency: number;
  frequencyData: Uint8Array;
}

export interface TelemetryData {
  fps: number | null;
  latencyMs: number | null;
}

export interface SceneConfig {
  theme: ThemeId;
  cameraScale: number;       // 60 - 160 (%)
  photoCount: number;        // 1 - 12
  boxCount: number;          // 0 - 120 (independent gift box count)
  baubleCount: number;       // 0 - 220 (independent bauble count)
  particleCount: number;     // 8000 - 26000
  treeBrightness: number;    // 50 - 160 (%)
  nebulaBrightness: number;  // 50 - 160 (%)
  bloomIntensity: number;    // 30 - 160 (%)
  sparkleIntensity: number;  // 0 - 160 (%)
  snowCount: number;
  // Full independent color controls
  treeColor1: string;
  treeColor2: string;
  auroraColor: string;
  boxColor1: string;
  boxColor2: string;
  ribbonColor: string;
  baubleColor: string;
  // Scene detail toggles
  showGroundRings: boolean;
  showSnow: boolean;
  showGarland: boolean;
  showOrnaments: boolean;
  showPhotoGlow: boolean;
  showRomanticOverlay: boolean; // 小爱心 + 若隐若现 I Love You
  reindeerAlwaysRun: boolean;   // 常驻奔跑圣诞小鹿
  enableChimes: boolean;
  finaleLabel: string;          // 5201314 场景主标语（3D 粒子主字）
  finaleSubtitle: string;       // 5201314 场景副标语/祝福语（3D 粒子副字）
  loveMessage: string;          // 5201314 场景浪漫祝福寄语
}
