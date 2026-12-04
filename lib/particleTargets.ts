import { TREE_HEIGHT, TREE_RADIUS_BASE } from '../constants';

export interface ParticleTargets {
  tree: Float32Array;
  galaxy: Float32Array;
  ringText: Float32Array;
  heart: Float32Array;
  love520: Float32Array;
  love1314: Float32Array;
  love5201314: Float32Array;
  tone: Float32Array;
  size: Float32Array;
  phase: Float32Array;
  speed: Float32Array;
  sparkle: Float32Array;
  isText: Float32Array;
}

function createRng(seed = 20261225) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

interface TextLineSpec {
  text: string;
  fontSize: number;
  fontStyle: string;
  fontFamily: string;
  yRatio: number;
}

function sampleTextPoints(
  lines: TextLineSpec[],
  targetCount: number,
  worldWidth: number,
  worldHeight: number,
  offsetY: number,
  rand: () => number
): Float32Array {
  const out = new Float32Array(targetCount * 3);
  if (typeof document === 'undefined') return out;

  const width = 1024;
  const height = 440;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return out;

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const maxLineWidth = width * 0.90;
  for (const line of lines) {
    const cleanText = line.text.trim();
    if (!cleanText) continue;
    let sizePx = line.fontSize;
    ctx.font = `${line.fontStyle} ${sizePx}px ${line.fontFamily}`;
    const measured = ctx.measureText(cleanText).width;
    if (measured > maxLineWidth && measured > 1) {
      sizePx = Math.max(30, Math.floor(sizePx * (maxLineWidth / measured)));
      ctx.font = `${line.fontStyle} ${sizePx}px ${line.fontFamily}`;
    }
    ctx.fillText(cleanText, width / 2, height * line.yRatio);
  }

  const img = ctx.getImageData(0, 0, width, height).data;
  const candidates: number[] = [];

  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 2) {
      if (img[(y * width + x) * 4] > 95) {
        candidates.push(x, y);
      }
    }
  }

  const totalCandidates = candidates.length / 2;
  if (totalCandidates === 0) return out;

  const scaleX = worldWidth / width;
  const scaleY = worldHeight / height;

  for (let i = 0; i < targetCount; i++) {
    const idx = Math.floor(rand() * totalCandidates) * 2;
    const px = candidates[idx];
    const py = candidates[idx + 1];

    out[i * 3] = (px - width / 2 + (rand() - 0.5) * 1.1) * scaleX;
    out[i * 3 + 1] = (height / 2 - py + (rand() - 0.5) * 1.1) * scaleY + offsetY;
    out[i * 3 + 2] = (rand() - 0.5) * 0.18;
  }

  return out;
}

/**
 * Build 7 cinema-grade sculpted 3D particle formations (22,000+ particles):
 * 1. TREE         — 11-tier scalloped evergreen fir + twin silk aurora spirals + rising dais wisps
 * 2. GALAXY       — 4-arm luminous barred spiral galaxy with radiant core + outer tilted halo ring
 * 3. RING_TEXT    — Double-band Saturn starlight ring (Cassini gap) framing "Merry Christmas"
 * 4. HEART        — Nested double-shell volumetric crystal heart + layered feathered angel wings
 * 5. LOVE_520     — Radiant "520 / I LOVE YOU" cradled in a twin 3D heart ribbon
 * 6. LOVE_1314    — Radiant "1314 / FOREVER WITH YOU" inside a twisted 3D Möbius ∞ star ribbon
 * 7. LOVE_5201314 — Grand Finale: "520 · 1314 / FOREVER LOVE" + soaring double heart arch + crown + wings
 */
export function buildParticleTargets(
  count: number,
  finaleLabel = '小故，5201314',
  finaleSubtitle = 'PYQ · I Love You'
): ParticleTargets {
  const rand = createRng(12252026);

  const tree = new Float32Array(count * 3);
  const galaxy = new Float32Array(count * 3);
  const ringText = new Float32Array(count * 3);
  const heart = new Float32Array(count * 3);
  const love520 = new Float32Array(count * 3);
  const love1314 = new Float32Array(count * 3);
  const love5201314 = new Float32Array(count * 3);

  const tone = new Float32Array(count);
  const size = new Float32Array(count);
  const phase = new Float32Array(count);
  const speed = new Float32Array(count);
  const sparkle = new Float32Array(count);
  const isText = new Float32Array(count);

  const TIERS = 11;
  const textParticleCount = Math.min(Math.floor(count * 0.26), 5400);

  const merryPts = sampleTextPoints(
    [
      {
        text: 'Merry',
        fontSize: 118,
        fontStyle: 'italic 600',
        fontFamily: '"Snell Roundhand", "Segoe Script", "Didot", Georgia, serif',
        yRatio: 0.34,
      },
      {
        text: 'Christmas',
        fontSize: 124,
        fontStyle: 'italic 600',
        fontFamily: '"Snell Roundhand", "Segoe Script", "Didot", Georgia, serif',
        yRatio: 0.68,
      },
    ],
    textParticleCount,
    11.4,
    5.0,
    0.25,
    rand
  );

  const pts520 = sampleTextPoints(
    [
      {
        text: '520',
        fontSize: 202,
        fontStyle: 'italic 600',
        fontFamily: '"Didot", "Bodoni MT", Georgia, serif',
        yRatio: 0.44,
      },
      {
        text: 'I Love You',
        fontSize: 68,
        fontStyle: 'italic 500',
        fontFamily: '"Snell Roundhand", "Segoe Script", "Brush Script MT", Georgia, serif',
        yRatio: 0.80,
      },
    ],
    textParticleCount,
    11.4,
    5.4,
    0.65,
    rand
  );

  const pts1314 = sampleTextPoints(
    [
      {
        text: '1314',
        fontSize: 186,
        fontStyle: 'italic 600',
        fontFamily: '"Didot", "Bodoni MT", Georgia, serif',
        yRatio: 0.44,
      },
      {
        text: 'I Love You Forever',
        fontSize: 58,
        fontStyle: 'italic 500',
        fontFamily: '"Snell Roundhand", "Segoe Script", "Brush Script MT", Georgia, serif',
        yRatio: 0.80,
      },
    ],
    textParticleCount,
    12.8,
    5.4,
    0.55,
    rand
  );

  const safeMain = finaleLabel.trim() || '小故，5201314';
  const safeSub = finaleSubtitle.trim();
  const hasCjkMain = /[\u4e00-\u9fff]/.test(safeMain);
  const hasCjkSub = /[\u4e00-\u9fff]/.test(safeSub);

  const finaleLines: TextLineSpec[] = [
    {
      text: safeMain,
      fontSize: hasCjkMain ? 116 : 124,
      fontStyle: hasCjkMain ? '600' : 'italic 600',
      fontFamily: hasCjkMain
        ? '"Kaiti SC", "STKaiti", "KaiTi", "Songti SC", "Didot", Georgia, serif'
        : '"Didot", "Bodoni MT", "Palatino Linotype", Georgia, serif',
      yRatio: safeSub ? 0.42 : 0.52,
    },
  ];
  if (safeSub) {
    finaleLines.push({
      text: safeSub,
      fontSize: hasCjkSub ? 56 : 58,
      fontStyle: hasCjkSub ? '500' : 'italic 500',
      fontFamily: hasCjkSub
        ? '"Kaiti SC", "STKaiti", "KaiTi", "Songti SC", Georgia, serif'
        : '"Snell Roundhand", "Segoe Script", "Kaiti SC", "STKaiti", Georgia, serif',
      yRatio: 0.77,
    });
  }

  const pts5201314 = sampleTextPoints(
    finaleLines,
    textParticleCount,
    14.6,
    5.6,
    1.65,
    rand
  );

  // Nested double-shell 3D volumetric crystal heart
  const heartCoreCount = Math.floor(count * 0.62);
  const heartCoords = new Float32Array(heartCoreCount * 3);
  let filled = 0;
  let guard = 0;
  while (filled < heartCoreCount && guard < heartCoreCount * 45) {
    guard++;
    const x = (rand() * 2 - 1) * 1.32;
    const zDepth = (rand() * 2 - 1) * 0.84;
    const yUp = (rand() * 2 - 1) * 1.35;

    const a = x * x + (9 / 4) * zDepth * zDepth + yUp * yUp - 1;
    const val = a * a * a - x * x * yUp * yUp * yUp - (9 / 80) * zDepth * zDepth * yUp * yUp * yUp;

    if (val <= 0) {
      const isOuterShell = val > -0.042;
      const isInnerCore = val < -0.18 && rand() < 0.25;
      if (isOuterShell || isInnerCore || rand() < 0.18) {
        const scale = 3.95;
        heartCoords[filled * 3] = x * scale;
        heartCoords[filled * 3 + 1] = yUp * scale + 2.2;
        heartCoords[filled * 3 + 2] = zDepth * scale * 0.88;
        filled++;
      }
    }
  }

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    const u = i / count;

    // ---------------------------------------------------------
    // 1. TREE: 11-tier sculpted evergreen + twin silk aurora ribbons + rising dais mist
    // ---------------------------------------------------------
    if (u < 0.16) {
      // Twin luminous helical aurora ribbons
      const ribbonIdx = i % 2;
      const t = rand();
      const h = t * (TREE_HEIGHT * 0.95) - TREE_HEIGHT / 2;
      const coneRatio = 1 - t;
      const baseR = Math.pow(coneRatio, 1.05) * TREE_RADIUS_BASE * 1.04 + 0.18;
      const turns = 4.8;
      const angle = t * turns * Math.PI * 2 + ribbonIdx * Math.PI + (rand() - 0.5) * 0.15;
      const spread = (rand() - 0.5) * 0.2;

      tree[i3] = Math.cos(angle) * (baseR + spread);
      tree[i3 + 1] = h + (rand() - 0.5) * 0.16;
      tree[i3 + 2] = Math.sin(angle) * (baseR + spread);

      tone[i] = 0.04 + rand() * 0.22;
      size[i] = 0.92 + rand() * 1.15;
      sparkle[i] = rand() < 0.42 ? 1.0 : 0.0;
    } else if (u < 0.87) {
      // 11 sculpted scalloped evergreen fir bough tiers
      const hNorm = Math.pow(rand(), 1.35);
      const tierFloat = hNorm * TIERS;
      const tierFrac = tierFloat % 1;
      const tierIdx = Math.floor(tierFloat);

      const angle = rand() * Math.PI * 2;
      const lobes = 0.88 + 0.15 * Math.cos(angle * (tierIdx < 5 ? 8 : 6) + tierIdx * 1.85);
      const tierFlare = 1.0 - tierFrac * 0.36;
      const maxR = Math.pow(1 - hNorm, 1.04) * TREE_RADIUS_BASE * tierFlare * lobes;

      const radialBias =
        rand() < 0.65 ? 0.7 + 0.32 * Math.pow(rand(), 0.52) : 0.1 + 0.9 * Math.sqrt(rand());
      const r = maxR * radialBias;
      const droop = -0.32 * Math.pow(radialBias, 1.65) * (1 - hNorm * 0.6);

      tree[i3] = Math.cos(angle) * r;
      tree[i3 + 1] = hNorm * TREE_HEIGHT - TREE_HEIGHT / 2 + droop + (rand() - 0.5) * 0.24;
      tree[i3 + 2] = Math.sin(angle) * r;

      tone[i] = radialBias > 0.78 ? rand() * 0.4 : 0.4 + rand() * 0.6;
      size[i] = 0.58 + Math.pow(rand(), 2.0) * 1.5;
      sparkle[i] = radialBias > 0.83 && rand() < 0.28 ? 1.0 : 0.0;
    } else {
      // Rising stardust wisps & concentric frosted floor dust around the tree dais
      const angle = rand() * Math.PI * 2;
      if (rand() < 0.55) {
        const ringPick = rand();
        const r =
          ringPick < 0.5
            ? TREE_RADIUS_BASE * (0.52 + rand() * 0.9)
            : TREE_RADIUS_BASE * (1.15 + rand() * 0.55);
        tree[i3] = Math.cos(angle) * r;
        tree[i3 + 1] = -TREE_HEIGHT / 2 - 0.22 + Math.pow(rand(), 2.2) * 2.2;
        tree[i3 + 2] = Math.sin(angle) * r;
      } else {
        const hNorm = rand();
        const r = (1 - hNorm) * TREE_RADIUS_BASE + 1.2 + rand() * 4.5;
        tree[i3] = Math.cos(angle) * r;
        tree[i3 + 1] = hNorm * TREE_HEIGHT - TREE_HEIGHT / 2 + (rand() - 0.5) * 1.4;
        tree[i3 + 2] = Math.sin(angle) * r;
      }
      tone[i] = 0.15 + rand() * 0.82;
      size[i] = 0.45 + rand() * 0.95;
      sparkle[i] = rand() < 0.2 ? 1.0 : 0.0;
    }

    // ---------------------------------------------------------
    // 2. GALAXY: 4-arm barred spiral galaxy + luminous core + outer orbital dust ring
    // ---------------------------------------------------------
    if (u < 0.14) {
      // Radiant galactic core bulge
      const phi = Math.acos(2 * rand() - 1);
      const theta = rand() * Math.PI * 2;
      const r = Math.pow(rand(), 1.6) * 2.9;
      galaxy[i3] = r * Math.sin(phi) * Math.cos(theta) * 1.4;
      galaxy[i3 + 1] = r * Math.cos(phi) * 0.72;
      galaxy[i3 + 2] = r * Math.sin(phi) * Math.sin(theta) * 1.1;
    } else if (u < 0.88) {
      // 4 sweeping logarithmic spiral arms
      const arm = i % 4;
      const radiusNorm = Math.pow(rand(), 0.74);
      const radius = 1.2 + radiusNorm * 14.8;
      const spinAngle = radius * 0.44;
      const armAngle = (arm / 4) * Math.PI * 2;
      const spread = 0.32 + radiusNorm * 1.65;

      const gx = Math.cos(armAngle + spinAngle) * radius + (rand() - 0.5) * spread * 2.1;
      const gz = Math.sin(armAngle + spinAngle) * radius + (rand() - 0.5) * spread * 2.1;
      const gy =
        (rand() - 0.5) * (3.8 * Math.exp(-radiusNorm * 1.55) + 0.75) +
        Math.sin(radius * 0.38 + arm) * 0.4;

      const tilt = 0.34;
      galaxy[i3] = gx;
      galaxy[i3 + 1] = gy * Math.cos(tilt) - gz * Math.sin(tilt);
      galaxy[i3 + 2] = gy * Math.sin(tilt) + gz * Math.cos(tilt);
    } else {
      // Outer tilted diamond starlight halo ring
      const a = rand() * Math.PI * 2;
      const r = 13.5 + (rand() - 0.5) * 3.0;
      const gx = Math.cos(a) * r;
      const gz = Math.sin(a) * r;
      const gy = (rand() - 0.5) * 1.6;
      const tilt = -0.32;
      galaxy[i3] = gx;
      galaxy[i3 + 1] = gy * Math.cos(tilt) - gz * Math.sin(tilt);
      galaxy[i3 + 2] = gy * Math.sin(tilt) + gz * Math.cos(tilt);
    }

    // ---------------------------------------------------------
    // 3. RING_TEXT: Double-band Saturn Starlight Ring (Cassini gap) + "Merry Christmas"
    // ---------------------------------------------------------
    if (i < textParticleCount) {
      isText[i] = 1.0;
      ringText[i3] = merryPts[i3];
      ringText[i3 + 1] = merryPts[i3 + 1];
      ringText[i3 + 2] = merryPts[i3 + 2];
    } else {
      isText[i] = 0.0;
      const angle = rand() * Math.PI * 2;
      // Inner luminous diamond ring (7.8..9.6) + Cassini gap + Outer starlight ring (10.5..13.4)
      const isInnerBand = rand() < 0.44;
      const bandSpread = (rand() + rand()) / 2 - 0.5;
      const ringRadiusX = isInnerBand ? 8.7 + bandSpread * 1.8 : 11.9 + bandSpread * 2.8;
      const ringRadiusZ = isInnerBand ? 6.2 + bandSpread * 1.3 : 8.5 + bandSpread * 2.1;
      const ringThicknessY = (rand() - 0.5) * (isInnerBand ? 0.55 : 1.05);

      const rx = Math.cos(angle) * ringRadiusX;
      const ry = ringThicknessY;
      const rz = Math.sin(angle) * ringRadiusZ;

      const tiltX = 0.46;
      const tiltZ = -0.05;
      const y1 = ry * Math.cos(tiltX) - rz * Math.sin(tiltX);
      const z1 = ry * Math.sin(tiltX) + rz * Math.cos(tiltX);
      ringText[i3] = rx * Math.cos(tiltZ) - y1 * Math.sin(tiltZ);
      ringText[i3 + 1] = rx * Math.sin(tiltZ) + y1 * Math.cos(tiltZ) + 0.15;
      ringText[i3 + 2] = z1 - 0.85;
    }

    // ---------------------------------------------------------
    // 4. HEART: Nested Double-Shell Crystal Heart + Feathered Angel Stardust Wings
    // ---------------------------------------------------------
    if (i < filled) {
      heart[i3] = heartCoords[i3];
      heart[i3 + 1] = heartCoords[i3 + 1];
      heart[i3 + 2] = heartCoords[i3 + 2];
    } else {
      // Multi-tiered feathered angel wings fanning outward from behind the heart
      const side = i % 2 === 0 ? 1 : -1;
      const featherLayer = i % 3; // 3 sweeping feather tiers
      const wT = Math.pow(rand(), 0.72);
      const spreadX = side * (3.5 + wT * (10.6 - featherLayer * 1.4));
      const archLift = Math.sin(wT * Math.PI * 0.92) * (4.2 - featherLayer * 1.1);
      const archY = 2.4 + archLift - wT * (1.8 + featherLayer * 1.2) + (rand() - 0.5) * (1.6 + wT * 1.6);
      const depthZ = -1.6 - wT * 1.4 + (rand() - 0.5) * (2.6 + wT * 2.4);

      heart[i3] = spreadX + (rand() - 0.5) * 1.1;
      heart[i3 + 1] = archY;
      heart[i3 + 2] = depthZ;
    }

    // ---------------------------------------------------------
    // 5. LOVE_520: "520 / I LOVE YOU" + Twin Interlocking 3D Heart Halo
    // ---------------------------------------------------------
    if (i < textParticleCount) {
      love520[i3] = pts520[i3];
      love520[i3 + 1] = pts520[i3 + 1];
      love520[i3 + 2] = pts520[i3 + 2];
    } else {
      const t = rand() * Math.PI * 2;
      const hx = 16 * Math.pow(Math.sin(t), 3);
      const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      const isOuter = rand() < 0.45;
      const layer = isOuter ? 0.74 + (rand() - 0.5) * 0.1 : 0.56 + (rand() - 0.5) * 0.08;
      love520[i3] = hx * layer + (rand() - 0.5) * 0.5;
      love520[i3 + 1] = hy * layer + 0.95 + (rand() - 0.5) * 0.5;
      love520[i3 + 2] = Math.sin(t * 3) * 1.1 + (isOuter ? -2.2 : -1.1) + (rand() - 0.5) * 1.1;
    }

    // ---------------------------------------------------------
    // 6. LOVE_1314: "1314 / FOREVER WITH YOU" + 3D Twisted Möbius ∞ Infinity Ribbon
    // ---------------------------------------------------------
    if (i < textParticleCount) {
      love1314[i3] = pts1314[i3];
      love1314[i3 + 1] = pts1314[i3 + 1];
      love1314[i3 + 2] = pts1314[i3 + 2];
    } else {
      const t = rand() * Math.PI * 2;
      const denom = 1 + Math.sin(t) * Math.sin(t);
      const bandWidth = (rand() - 0.5) * 2.6;
      const infScale = 13.0 + bandWidth * 0.65;
      const lx = (infScale * Math.cos(t)) / denom;
      const ly = (infScale * 0.64 * Math.sin(t) * Math.cos(t)) / denom;
      const lz = Math.sin(t * 2) * 2.5 + Math.cos(t) * bandWidth * 0.45 - 1.9;

      love1314[i3] = lx + (rand() - 0.5) * 0.6;
      love1314[i3 + 1] = ly + 0.45 + (rand() - 0.5) * 0.6;
      love1314[i3 + 2] = lz + (rand() - 0.5) * 0.9;
    }

    // ---------------------------------------------------------
    // 7. LOVE_5201314: Grand Finale — "520 · 1314" + Double Heart Arch + Crown + Angel Wings
    // ---------------------------------------------------------
    if (i < textParticleCount) {
      love5201314[i3] = pts5201314[i3];
      love5201314[i3 + 1] = pts5201314[i3 + 1];
      love5201314[i3 + 2] = pts5201314[i3 + 2];
    } else if (u < 0.72) {
      const t = rand() * Math.PI * 2;
      const hx = 16 * Math.pow(Math.sin(t), 3);
      const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      const isOuter = i % 2 === 0;
      const scale = isOuter ? 0.70 + (rand() - 0.5) * 0.07 : 0.56 + (rand() - 0.5) * 0.06;

      love5201314[i3] = hx * scale + (rand() - 0.5) * 0.5;
      love5201314[i3 + 1] = hy * scale + 1.65 + (rand() - 0.5) * 0.5;
      love5201314[i3 + 2] = (isOuter ? -2.4 : -1.0) + (rand() - 0.5) * 1.4;
    } else {
      // Sweeping diamond aurora wings
      const side = i % 2 === 0 ? 1 : -1;
      const wT = Math.pow(rand(), 0.76);
      love5201314[i3] = side * (6.2 + wT * 10.2) + (rand() - 0.5) * 1.3;
      love5201314[i3 + 1] = 1.9 + Math.sin(wT * Math.PI) * 4.2 - wT * 2.2 + (rand() - 0.5) * 2.0;
      love5201314[i3 + 2] = -2.5 + (rand() - 0.5) * 4.0;
    }

    phase[i] = rand() * Math.PI * 2;
    speed[i] = 0.8 + rand() * 2.4;
  }

  return {
    tree,
    galaxy,
    ringText,
    heart,
    love520,
    love1314,
    love5201314,
    tone,
    size,
    phase,
    speed,
    sparkle,
    isText,
  };
}
