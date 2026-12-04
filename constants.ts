import { AppMode, Gesture, SceneConfig, ThemeId, ThemePalette } from './types';

export const PARTICLE_COUNT = 22000;
export const TREE_HEIGHT = 15.0;
export const TREE_RADIUS_BASE = 5.75;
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

/**
 * 8 Curated Trending Color Palettes covering the most popular luxury Christmas tree aesthetics
 */
export const THEMES: Record<ThemeId, ThemePalette> = {
  glacier: {
    id: 'glacier',
    name: '冰川星河',
    subtitle: 'Sapphire Frost',
    swatch: ['#f0f9ff', '#38bdf8', '#1d4ed8'],
    bg: '#020612',
    bgGradientTop: '#091a3a',
    particleCore: '#f4faff',
    particleMid: '#7dd3fc',
    particleDeep: '#2563eb',
    particleAccent: '#a5b4fc',
    starColor: '#ddf5ff',
    ringColor: '#56ccf2',
    boxColor1: '#1d4ed8',
    boxColor2: '#0ea5e9',
    ribbonColor: '#eaf6ff',
    baubleColor: '#bae6fd',
    uiAccent: '#93d5ff',
    auroraA: '#1e40af',
    auroraB: '#38bdf8',
  },
  tiffany: {
    id: 'tiffany',
    name: '蒂芙尼蓝',
    subtitle: 'Tiffany Snow',
    swatch: ['#f0fdfa', '#2dd4bf', '#0f766e'],
    bg: '#020b10',
    bgGradientTop: '#07242c',
    particleCore: '#f0fdfa',
    particleMid: '#5eead4',
    particleDeep: '#0d9488',
    particleAccent: '#bae6fd',
    starColor: '#ccfbf1',
    ringColor: '#2dd4bf',
    boxColor1: '#0d9488',
    boxColor2: '#14b8a6',
    ribbonColor: '#ffffff',
    baubleColor: '#99f6e4',
    uiAccent: '#5eead4',
    auroraA: '#0f766e',
    auroraB: '#38bdf8',
  },
  sakura: {
    id: 'sakura',
    name: '樱花粉梦',
    subtitle: 'Sakura Rose',
    swatch: ['#fff1f7', '#f472b6', '#be185d'],
    bg: '#0b0410',
    bgGradientTop: '#240b2c',
    particleCore: '#fff5f9',
    particleMid: '#f9a8d4',
    particleDeep: '#db2777',
    particleAccent: '#ddd6fe',
    starColor: '#ffe4f2',
    ringColor: '#f472b6',
    boxColor1: '#be185d',
    boxColor2: '#ec4899',
    ribbonColor: '#fff1f5',
    baubleColor: '#fbcfe8',
    uiAccent: '#f9a8d4',
    auroraA: '#9d174d',
    auroraB: '#c084fc',
  },
  champagne: {
    id: 'champagne',
    name: '香槟流金',
    subtitle: 'Champagne Gold',
    swatch: ['#fffbeb', '#fbbf24', '#b45309'],
    bg: '#0a0704',
    bgGradientTop: '#241809',
    particleCore: '#fffdf2',
    particleMid: '#fcd34d',
    particleDeep: '#d97706',
    particleAccent: '#fde68a',
    starColor: '#fef3c7',
    ringColor: '#fbbf24',
    boxColor1: '#991b1b',
    boxColor2: '#b45309',
    ribbonColor: '#fef3c7',
    baubleColor: '#fde68a',
    uiAccent: '#fcd34d',
    auroraA: '#92400e',
    auroraB: '#f59e0b',
  },
  emerald: {
    id: 'emerald',
    name: '经典森绿',
    subtitle: 'Royal Pine',
    swatch: ['#fef3c7', '#10b981', '#065f46'],
    bg: '#030b08',
    bgGradientTop: '#08241b',
    particleCore: '#ecfdf5',
    particleMid: '#34d399',
    particleDeep: '#047857',
    particleAccent: '#fcd34d',
    starColor: '#fef08a',
    ringColor: '#34d399',
    boxColor1: '#b91c1c',
    boxColor2: '#047857',
    ribbonColor: '#fde68a',
    baubleColor: '#f87171',
    uiAccent: '#6ee7b7',
    auroraA: '#065f46',
    auroraB: '#34d399',
  },
  lavender: {
    id: 'lavender',
    name: '梦幻星紫',
    subtitle: 'Starry Violet',
    swatch: ['#faf5ff', '#a78bfa', '#5b21b6'],
    bg: '#060412',
    bgGradientTop: '#1b103a',
    particleCore: '#faf5ff',
    particleMid: '#c4b5fd',
    particleDeep: '#6d28d9',
    particleAccent: '#93c5fd',
    starColor: '#ede9fe',
    ringColor: '#a78bfa',
    boxColor1: '#5b21b6',
    boxColor2: '#7c3aed',
    ribbonColor: '#f5f3ff',
    baubleColor: '#ddd6fe',
    uiAccent: '#c4b5fd',
    auroraA: '#4c1d95',
    auroraB: '#818cf8',
  },
  aurora: {
    id: 'aurora',
    name: '北境极光',
    subtitle: 'Nordic Aurora',
    swatch: ['#ecfeff', '#38bdf8', '#7c3aed'],
    bg: '#020814',
    bgGradientTop: '#081d34',
    particleCore: '#ecfeff',
    particleMid: '#5eead4',
    particleDeep: '#2563eb',
    particleAccent: '#c084fc',
    starColor: '#cffafe',
    ringColor: '#38bdf8',
    boxColor1: '#1e3a8a',
    boxColor2: '#0d9488',
    ribbonColor: '#e0f2fe',
    baubleColor: '#a5f3fc',
    uiAccent: '#7dd3fc',
    auroraA: '#0ea5e9',
    auroraB: '#a855f7',
  },
  crimson: {
    id: 'crimson',
    name: '绯红雪夜',
    subtitle: 'Velvet Ruby',
    swatch: ['#fff1f2', '#fb7185', '#9f1239'],
    bg: '#0c0307',
    bgGradientTop: '#2a0915',
    particleCore: '#fff1f2',
    particleMid: '#fda4af',
    particleDeep: '#e11d48',
    particleAccent: '#fde68a',
    starColor: '#ffe4e6',
    ringColor: '#fb7185',
    boxColor1: '#9f1239',
    boxColor2: '#e11d48',
    ribbonColor: '#fef2f2',
    baubleColor: '#fecdd3',
    uiAccent: '#fda4af',
    auroraA: '#881337',
    auroraB: '#fb7185',
  },
};

export const THEME_LIST: ThemePalette[] = [
  THEMES.glacier,
  THEMES.tiffany,
  THEMES.sakura,
  THEMES.champagne,
  THEMES.emerald,
  THEMES.lavender,
  THEMES.aurora,
  THEMES.crimson,
];

/**
 * Balanced, romantic default settings (moderate ornaments, rich bokeh starlight, luminous aurora backdrop)
 */
export const createDefaultConfig = (liteMode = false): SceneConfig => {
  const t = THEMES.glacier;
  return {
    theme: 'glacier',
    cameraScale: 100,
    photoCount: 8,
    boxCount: liteMode ? 22 : 36,
    baubleCount: liteMode ? 44 : 76,
    particleCount: liteMode ? 8000 : PARTICLE_COUNT,
    treeBrightness: 108,
    nebulaBrightness: 112,
    bloomIntensity: 78,
    sparkleIntensity: 115,
    snowCount: liteMode ? 500 : 1650,
    treeColor1: t.particleMid,
    treeColor2: t.particleDeep,
    auroraColor: t.auroraB,
    boxColor1: t.boxColor1,
    boxColor2: t.boxColor2,
    ribbonColor: t.ribbonColor,
    baubleColor: t.baubleColor,
    showGroundRings: true,
    showSnow: true,
    showGarland: true,
    showOrnaments: true,
    showPhotoGlow: true,
    showRomanticOverlay: true,
    reindeerAlwaysRun: false,
    enableChimes: true,
    finaleLabel: '小故，5201314',
    finaleSubtitle: 'PYQ · I Love You',
    loveMessage: '小故，岁岁常欢愉，年年皆胜意 · 5201314',
  };
};

export const MODE_META: Record<
  AppMode,
  { label: string; shortLabel: string; gestureLabel: string; gestureKey: string }
> = {
  [AppMode.TREE]: {
    label: '星河圣诞树',
    shortLabel: '圣诞树',
    gestureLabel: '握拳 · 星河圣诞树',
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
    label: '星心回忆墙',
    shortLabel: '蓝心相册',
    gestureLabel: '四指比 4 · 星心回忆墙',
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
  [Gesture.TWO_HAND_HEART]: '双手比心 · 切换主题色',
};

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
