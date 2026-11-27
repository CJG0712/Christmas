import { AppMode, Gesture, SceneConfig, ThemeId, ThemePalette } from './types';

export const PARTICLE_COUNT = 16000;
export const TREE_HEIGHT = 14.8;
export const TREE_RADIUS_BASE = 5.6;
export const CAMERA_FOV = 42;

export const LOVE_SEQUENCE = ['5', '2', '0', '1', '3', '1', '4'] as const;

export const DIGIT_TO_GESTURE: Record<(typeof LOVE_SEQUENCE)[number], Gesture> = {
  '0': Gesture.FIST,
  '1': Gesture.ONE,
  '2': Gesture.TWO,
  '3': Gesture.THREE,
  '4': Gesture.FOUR,
  '5': Gesture.FIVE,
};

export const GESTURE_TO_DIGIT: Partial<Record<Gesture, (typeof LOVE_SEQUENCE)[number]>> = {
  [Gesture.FIST]: '0',
  [Gesture.ONE]: '1',
  [Gesture.TWO]: '2',
  [Gesture.THREE]: '3',
  [Gesture.FOUR]: '4',
  [Gesture.FIVE]: '5',
};

export const DIGIT_GESTURE_HINT: Record<(typeof LOVE_SEQUENCE)[number], string> = {
  '5': '五指张开（比 5）',
  '2': '食指与中指伸直（剪刀手比 2）',
  '0': '五指收拢握拳（比 0）',
  '1': '仅伸直食指（比 1）',
  '3': '食指+中指+无名指伸直（比 3）',
  '4': '四指伸直、拇指内扣（比 4）',
};

export const THEMES: Record<ThemeId, ThemePalette> = {
  glacier: {
    id: 'glacier',
    name: '冰川星河',
    subtitle: 'Sapphire Frost',
    bg: '#030714',
    bgGradientTop: '#08152e',
    particleCore: '#f2f9ff',
    particleMid: '#7dd3fc',
    particleDeep: '#2563eb',
    particleAccent: '#a5b4fc',
    starColor: '#d8f3ff',
    ringColor: '#56ccf2',
    boxColor1: '#1d4ed8',
    boxColor2: '#0ea5e9',
    ribbonColor: '#e8f4ff',
    baubleColor: '#bae6fd',
    uiAccent: '#93d5ff',
    auroraA: '#1d4ed8',
    auroraB: '#38bdf8',
  },
  aurora: {
    id: 'aurora',
    name: '极光午夜',
    subtitle: 'Nordic Aurora',
    bg: '#020916',
    bgGradientTop: '#071b2e',
    particleCore: '#effcff',
    particleMid: '#5eead4',
    particleDeep: '#2563eb',
    particleAccent: '#c4b5fd',
    starColor: '#ccfbf1',
    ringColor: '#38bdf8',
    boxColor1: '#1e3a8a',
    boxColor2: '#0d9488',
    ribbonColor: '#e0f2fe',
    baubleColor: '#99f6e4',
    uiAccent: '#7dd3fc',
    auroraA: '#0ea5e9',
    auroraB: '#818cf8',
  },
  moonlight: {
    id: 'moonlight',
    name: '月光银雪',
    subtitle: 'Silver Moon',
    bg: '#040612',
    bgGradientTop: '#0d132b',
    particleCore: '#ffffff',
    particleMid: '#cbd5f5',
    particleDeep: '#3b82f6',
    particleAccent: '#ddd6fe',
    starColor: '#f8fafc',
    ringColor: '#93c5fd',
    boxColor1: '#312e81',
    boxColor2: '#2563eb',
    ribbonColor: '#f8fafc',
    baubleColor: '#e2e8f0',
    uiAccent: '#bfdbfe',
    auroraA: '#4f46e5',
    auroraB: '#93c5fd',
  },
};

export const createDefaultConfig = (liteMode = false): SceneConfig => ({
  theme: 'glacier',
  cameraScale: 100,
  photoCount: 8,
  ornamentCount: liteMode ? 80 : 160,
  particleCount: liteMode ? 6000 : PARTICLE_COUNT,
  treeBrightness: 105,
  nebulaBrightness: 100,
  bloomIntensity: 74,
  sparkleIntensity: 100,
  snowCount: liteMode ? 450 : 1400,
  showGroundRings: true,
  showSnow: true,
  showGarland: true,
  showOrnaments: true,
  showPhotoGlow: true,
  enableChimes: true,
  loveMessage: '岁岁常欢愉，年年皆胜意 · 5201314',
});

export const MODE_META: Record<
  AppMode,
  { label: string; shortLabel: string; gestureLabel: string; gestureKey: string }
> = {
  [AppMode.TREE]: {
    label: '冰蓝圣诞树',
    shortLabel: '圣诞树',
    gestureLabel: '握拳 · 冰蓝圣诞树',
    gestureKey: '0',
  },
  [AppMode.GALAXY]: {
    label: '漫天星河',
    shortLabel: '星河',
    gestureLabel: '五指张开 · 漫天星河',
    gestureKey: '5',
  },
  [AppMode.RING_TEXT]: {
    label: '星环祝福',
    shortLabel: '星环祝福',
    gestureLabel: '剪刀手 · Merry Christmas',
    gestureKey: '2',
  },
  [AppMode.HEART]: {
    label: '蓝心回忆墙',
    shortLabel: '蓝心相册',
    gestureLabel: '四指比 4 · 蓝心回忆墙',
    gestureKey: '4',
  },
  [AppMode.LOVE_520]: {
    label: '520 星光宣言',
    shortLabel: '520',
    gestureLabel: '单指比 1 · 520 浪漫星光',
    gestureKey: '1',
  },
  [AppMode.LOVE_1314]: {
    label: '1314 永恒星轨',
    shortLabel: '1314',
    gestureLabel: '三指比 3 · 1314 一生一世',
    gestureKey: '3',
  },
  [AppMode.LOVE_5201314]: {
    label: '5201314 终极告白',
    shortLabel: '5201314',
    gestureLabel: '爱你手势 · 5201314 专属告白',
    gestureKey: 'ILY',
  },
};

export const GESTURE_TO_MODE: Partial<Record<Gesture, AppMode>> = {
  [Gesture.FIST]: AppMode.TREE,
  [Gesture.FIVE]: AppMode.GALAXY,
  [Gesture.TWO]: AppMode.RING_TEXT,
  [Gesture.FOUR]: AppMode.HEART,
  [Gesture.ONE]: AppMode.LOVE_520,
  [Gesture.THREE]: AppMode.LOVE_1314,
};

export const GESTURE_LABEL_CN: Record<Gesture, string> = {
  [Gesture.IDLE]: '等待手部入画',
  [Gesture.FIST]: '握拳（0）',
  [Gesture.ONE]: '单指（1）',
  [Gesture.TWO]: '剪刀手（2）',
  [Gesture.THREE]: '三指（3）',
  [Gesture.FOUR]: '四指（4）',
  [Gesture.FIVE]: '五指张开（5）',
  [Gesture.PINCH]: '捏合 · 放大照片',
  [Gesture.LOVE_SIGN]: '爱你手势 · 5201314',
};

// Romantic winter sapphire Polaroid art placeholders (offline SVG data URIs)
const generateWinterMemoryCard = (
  title: string,
  subtitle: string,
  bgTop: string,
  bgBottom: string,
  accent: string,
  motif: 'star' | 'moon' | 'snowflake' | 'aurora'
) => {
  const motifSvg =
    motif === 'moon'
      ? `<circle cx="212" cy="145" r="46" fill="${accent}" opacity="0.9"/>
         <circle cx="230" cy="133" r="42" fill="${bgTop}"/>
         <circle cx="130" cy="120" r="2.2" fill="#ffffff" opacity="0.85"/>
         <circle cx="278" cy="182" r="1.8" fill="#ffffff" opacity="0.7"/>
         <circle cx="156" cy="202" r="1.6" fill="#bae6fd" opacity="0.8"/>`
      : motif === 'snowflake'
      ? `<g transform="translate(200,152)" stroke="${accent}" stroke-width="2.2" stroke-linecap="round" opacity="0.92">
           <line x1="0" y1="-52" x2="0" y2="52"/><line x1="-45" y1="-26" x2="45" y2="26"/><line x1="-45" y1="26" x2="45" y2="-26"/>
           <circle cx="0" cy="0" r="10" fill="none" stroke-width="1.6"/>
           <polyline points="-10,-38 0,-28 10,-38" fill="none"/><polyline points="-10,38 0,28 10,38" fill="none"/>
           <polyline points="-38,-10 -28,0 -38,10" fill="none"/><polyline points="38,-10 28,0 38,10" fill="none"/>
         </g>`
      : motif === 'aurora'
      ? `<path d="M20 190 Q110 95 200 155 T380 120" fill="none" stroke="${accent}" stroke-width="26" stroke-linecap="round" opacity="0.28"/>
         <path d="M20 196 Q125 112 215 162 T380 132" fill="none" stroke="#e0f2fe" stroke-width="4" stroke-linecap="round" opacity="0.78"/>
         <path d="M0 245 L105 182 L190 226 L295 168 L400 245 Z" fill="#07122a" opacity="0.88"/>`
      : `<g transform="translate(200,150)">
           <circle cx="0" cy="0" r="58" fill="${accent}" opacity="0.14"/>
           <path d="M0 -48 Q4 -4 48 0 Q4 4 0 48 Q-4 4 -48 0 Q-4 -4 0 -48 Z" fill="#f0f9ff"/>
           <path d="M-26 -26 Q-2 -2 0 -2 Q-2 2 -26 26 Q-2 2 26 26 Q2 2 26 -26 Q2 -2 -26 -26 Z" fill="${accent}" opacity="0.45"/>
         </g>`;

  const svg = `
  <svg width="400" height="400" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="0.4" y2="1">
        <stop offset="0%" stop-color="${bgTop}"/>
        <stop offset="100%" stop-color="${bgBottom}"/>
      </linearGradient>
    </defs>
    <rect width="400" height="400" fill="url(#g)"/>
    <circle cx="82" cy="76" r="1.8" fill="#ffffff" opacity="0.7"/>
    <circle cx="318" cy="92" r="2.2" fill="#e0f2fe" opacity="0.8"/>
    <circle cx="294" cy="240" r="1.5" fill="#bae6fd" opacity="0.7"/>
    <circle cx="96" cy="222" r="1.7" fill="#ffffff" opacity="0.6"/>
    ${motifSvg}
    <rect x="22" y="22" width="356" height="356" fill="none" stroke="${accent}" stroke-opacity="0.28" stroke-width="1.5"/>
    <text x="200" y="302" font-family="Georgia, serif" font-style="italic" font-size="25" fill="#f0f9ff" text-anchor="middle" letter-spacing="2">${title}</text>
    <text x="200" y="336" font-family="Georgia, serif" font-size="13" fill="${accent}" text-anchor="middle" letter-spacing="4" opacity="0.85">${subtitle}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
};

export const GALLERY_IMAGES = [
  generateWinterMemoryCard('Starlight Eve', 'DECEMBER 24', '#081838', '#04091a', '#7dd3fc', 'star'),
  generateWinterMemoryCard('First Snowfall', 'WINTER WISH', '#0a1f44', '#050b1d', '#bae6fd', 'snowflake'),
  generateWinterMemoryCard('Blue Aurora', 'MIDNIGHT SKY', '#091b3b', '#040c1f', '#38bdf8', 'aurora'),
  generateWinterMemoryCard('Silver Moon', 'SILENT NIGHT', '#0e1738', '#040714', '#c4b5fd', 'moon'),
  generateWinterMemoryCard('Frozen Waltz', 'STARRY NIGHT', '#071c3a', '#030817', '#67e8f9', 'snowflake'),
  generateWinterMemoryCard('Sapphire Dream', 'ALWAYS WITH YOU', '#0c1d46', '#04091b', '#93c5fd', 'star'),
  generateWinterMemoryCard('Winter Glow', '520 · 1314', '#081a38', '#030816', '#7dd3fc', 'aurora'),
  generateWinterMemoryCard('Under The Stars', 'MERRY CHRISTMAS', '#0d193d', '#040815', '#a5b4fc', 'moon'),
];
