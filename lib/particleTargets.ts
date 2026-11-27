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
  // 1 if this particle forms crisp typography in text-bearing modes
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
  font: string;
  yRatio: number;
}

/**
 * Sample high-resolution offscreen canvas typography into crisp 3D particle coordinates
 */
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

  for (const line of lines) {
    ctx.font = line.font;
    ctx.fillText(line.text, width / 2, height * line.yRatio);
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

    out[i * 3] = (px - width / 2 + (rand() - 0.5) * 1.15) * scaleX;
    out[i * 3 + 1] = (height / 2 - py + (rand() - 0.5) * 1.15) * scaleY + offsetY;
    out[i * 3 + 2] = (rand() - 0.5) * 0.2;
  }

  return out;
}

/**
 * Build all 7 sculpted 3D particle formations:
 * 1. TREE         — Layered 9-tier evergreen fir + twin helical ribbons
 * 2. GALAXY       — 3-arm logarithmic spiral galaxy nebula
 * 3. RING_TEXT    — "Merry Christmas" calligraphy + tilted Saturn starlight ring
 * 4. HEART        — Volumetric 3D parametric sapphire heart + stardust wings
 * 5. LOVE_520     — Radiant "520" particle sculpture + twin diamond orbital halos
 * 6. LOVE_1314    — Radiant "1314" particle sculpture + lemniscate (∞) eternal star ribbon
 * 7. LOVE_5201314 — Grand Finale: "520 · 1314" framed inside a soaring 3D heart constellation & aurora wings
 */
export function buildParticleTargets(count: number): ParticleTargets {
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

  const TIERS = 9;
  const textParticleCount = Math.min(Math.floor(count * 0.3), 4800);

  const merryPts = sampleTextPoints(
    [
      { text: 'Merry', font: 'italic 600 116px "Playfair Display", Georgia, serif', yRatio: 0.34 },
      { text: 'Christmas', font: 'italic 600 124px "Playfair Display", Georgia, serif', yRatio: 0.68 },
    ],
    textParticleCount,
    11.4,
    5.0,
    0.25,
    rand
  );

  const pts520 = sampleTextPoints(
    [
      { text: '520', font: 'italic 600 198px "Playfair Display", Georgia, serif', yRatio: 0.48 },
      { text: 'I LOVE YOU', font: '500 38px "Cormorant Garamond", Georgia, serif', yRatio: 0.80 },
    ],
    textParticleCount,
    11.2,
    5.2,
    0.65,
    rand
  );

  const pts1314 = sampleTextPoints(
    [
      { text: '1314', font: 'italic 600 184px "Playfair Display", Georgia, serif', yRatio: 0.47 },
      { text: 'FOREVER WITH YOU', font: '500 34px "Cormorant Garamond", Georgia, serif', yRatio: 0.79 },
    ],
    textParticleCount,
    12.4,
    5.2,
    0.55,
    rand
  );

  const pts5201314 = sampleTextPoints(
    [
      { text: '520 · 1314', font: 'italic 600 152px "Playfair Display", Georgia, serif', yRatio: 0.43 },
      { text: 'FOREVER LOVE', font: '600 44px "Cormorant Garamond", Georgia, serif', yRatio: 0.77 },
    ],
    textParticleCount,
    13.6,
    5.4,
    1.55,
    rand
  );

  // Volumetric 3D parametric heart core
  const heartCoreCount = Math.floor(count * 0.66);
  const heartCoords = new Float32Array(heartCoreCount * 3);
  let filled = 0;
  let guard = 0;
  while (filled < heartCoreCount && guard < heartCoreCount * 40) {
    guard++;
    const x = (rand() * 2 - 1) * 1.32;
    const zDepth = (rand() * 2 - 1) * 0.82;
    const yUp = (rand() * 2 - 1) * 1.35;

    const a = x * x + (9 / 4) * zDepth * zDepth + yUp * yUp - 1;
    const val = a * a * a - x * x * yUp * yUp * yUp - (9 / 80) * zDepth * zDepth * yUp * yUp * yUp;

    if (val <= 0 && (val > -0.055 || rand() < 0.34)) {
      const scale = 3.85;
      heartCoords[filled * 3] = x * scale;
      heartCoords[filled * 3 + 1] = yUp * scale + 2.15;
      heartCoords[filled * 3 + 2] = zDepth * scale * 0.85;
      filled++;
    }
  }

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    const u = i / count;

    // ---------------------------------------------------------
    // 1. TREE
    // ---------------------------------------------------------
    if (u < 0.14) {
      const ribbonIdx = i % 2;
      const t = rand();
      const h = t * (TREE_HEIGHT * 0.94) - TREE_HEIGHT / 2;
      const coneRatio = 1 - t;
      const baseR = Math.pow(coneRatio, 1.06) * TREE_RADIUS_BASE * 1.04 + 0.16;
      const turns = 4.6;
      const angle = t * turns * Math.PI * 2 + ribbonIdx * Math.PI + (rand() - 0.5) * 0.18;
      const spread = (rand() - 0.5) * 0.24;

      tree[i3] = Math.cos(angle) * (baseR + spread);
      tree[i3 + 1] = h + (rand() - 0.5) * 0.18;
      tree[i3 + 2] = Math.sin(angle) * (baseR + spread);

      tone[i] = 0.08 + rand() * 0.22;
      size[i] = 0.95 + rand() * 1.15;
      sparkle[i] = rand() < 0.35 ? 1.0 : 0.0;
    } else if (u < 0.88) {
      const hNorm = Math.pow(rand(), 1.38);
      const tierFloat = hNorm * TIERS;
      const tierFrac = tierFloat % 1;
      const tierIdx = Math.floor(tierFloat);

      const angle = rand() * Math.PI * 2;
      const lobes = 0.9 + 0.12 * Math.cos(angle * (tierIdx < 4 ? 7 : 5) + tierIdx * 1.9);
      const tierFlare = 1.0 - tierFrac * 0.34;
      const maxR = Math.pow(1 - hNorm, 1.05) * TREE_RADIUS_BASE * tierFlare * lobes;

      const radialBias =
        rand() < 0.62 ? 0.68 + 0.34 * Math.pow(rand(), 0.55) : 0.12 + 0.88 * Math.sqrt(rand());
      const r = maxR * radialBias;
      const droop = -0.28 * Math.pow(radialBias, 1.6) * (1 - hNorm * 0.65);

      tree[i3] = Math.cos(angle) * r;
      tree[i3 + 1] = hNorm * TREE_HEIGHT - TREE_HEIGHT / 2 + droop + (rand() - 0.5) * 0.26;
      tree[i3 + 2] = Math.sin(angle) * r;

      tone[i] = radialBias > 0.78 ? rand() * 0.42 : 0.42 + rand() * 0.58;
      size[i] = 0.62 + Math.pow(rand(), 2.0) * 1.55;
      sparkle[i] = radialBias > 0.84 && rand() < 0.24 ? 1.0 : 0.0;
    } else {
      const angle = rand() * Math.PI * 2;
      if (rand() < 0.45) {
        const r = TREE_RADIUS_BASE * (0.45 + rand() * 1.15);
        tree[i3] = Math.cos(angle) * r;
        tree[i3 + 1] = -TREE_HEIGHT / 2 - 0.15 + rand() * 1.1;
        tree[i3 + 2] = Math.sin(angle) * r;
      } else {
        const hNorm = rand();
        const r = (1 - hNorm) * TREE_RADIUS_BASE + 1.0 + rand() * 3.8;
        tree[i3] = Math.cos(angle) * r;
        tree[i3 + 1] = hNorm * TREE_HEIGHT - TREE_HEIGHT / 2 + (rand() - 0.5) * 1.2;
        tree[i3 + 2] = Math.sin(angle) * r;
      }
      tone[i] = 0.2 + rand() * 0.75;
      size[i] = 0.45 + rand() * 0.9;
      sparkle[i] = rand() < 0.15 ? 1.0 : 0.0;
    }

    // ---------------------------------------------------------
    // 2. GALAXY
    // ---------------------------------------------------------
    {
      const arm = i % 3;
      const radiusNorm = Math.pow(rand(), 0.72);
      const radius = 0.5 + radiusNorm * 14.2;
      const spinAngle = radius * 0.42;
      const armAngle = (arm / 3) * Math.PI * 2;
      const scatter = 0.35 + radiusNorm * 1.55;

      const gx = Math.cos(armAngle + spinAngle) * radius + (rand() - 0.5) * scatter * 2.2;
      const gz = Math.sin(armAngle + spinAngle) * radius + (rand() - 0.5) * scatter * 2.2;
      const gy =
        (rand() - 0.5) * (4.6 * Math.exp(-radiusNorm * 1.45) + 0.9) + Math.sin(radius * 0.35) * 0.45;

      const tilt = 0.28;
      galaxy[i3] = gx;
      galaxy[i3 + 1] = gy * Math.cos(tilt) - gz * Math.sin(tilt);
      galaxy[i3 + 2] = gy * Math.sin(tilt) + gz * Math.cos(tilt);
    }

    // ---------------------------------------------------------
    // 3. RING_TEXT ("Merry Christmas")
    // ---------------------------------------------------------
    if (i < textParticleCount) {
      isText[i] = 1.0;
      ringText[i3] = merryPts[i3];
      ringText[i3 + 1] = merryPts[i3 + 1];
      ringText[i3 + 2] = merryPts[i3 + 2];
    } else {
      isText[i] = 0.0;
      const angle = rand() * Math.PI * 2;
      const band = (rand() + rand() + rand()) / 3;
      const ringRadiusX = 9.4 + (band - 0.5) * 4.4 + (rand() - 0.5) * 1.1;
      const ringRadiusZ = 6.9 + (band - 0.5) * 3.2 + (rand() - 0.5) * 0.9;
      const ringThicknessY = (rand() - 0.5) * (1.05 - Math.abs(band - 0.5) * 0.9);

      const rx = Math.cos(angle) * ringRadiusX;
      const ry = ringThicknessY;
      const rz = Math.sin(angle) * ringRadiusZ;

      const tiltX = 0.46;
      const tiltZ = -0.05;
      const y1 = ry * Math.cos(tiltX) - rz * Math.sin(tiltX);
      const z1 = ry * Math.sin(tiltX) + rz * Math.cos(tiltX);
      ringText[i3] = rx * Math.cos(tiltZ) - y1 * Math.sin(tiltZ);
      ringText[i3 + 1] = rx * Math.sin(tiltZ) + y1 * Math.cos(tiltZ) + 0.15;
      ringText[i3 + 2] = z1 - 0.8;
    }

    // ---------------------------------------------------------
    // 4. HEART
    // ---------------------------------------------------------
    if (i < filled) {
      heart[i3] = heartCoords[i3];
      heart[i3 + 1] = heartCoords[i3 + 1];
      heart[i3 + 2] = heartCoords[i3 + 2];
    } else {
      const side = i % 2 === 0 ? 1 : -1;
      const wingT = Math.pow(rand(), 0.78);
      const spreadX = side * (3.6 + wingT * 9.8);
      const archY =
        2.0 + Math.sin(wingT * Math.PI) * 3.2 - wingT * 2.2 + (rand() - 0.5) * (2.6 + wingT * 2.2);
      const depthZ = -1.6 + (rand() - 0.5) * (4.2 + wingT * 3.5);

      heart[i3] = spreadX + (rand() - 0.5) * 1.8;
      heart[i3 + 1] = archY;
      heart[i3 + 2] = depthZ;
    }

    // ---------------------------------------------------------
    // 5. LOVE_520 ("520" + Twin Romantic Heart-Shaped Star Halo)
    // ---------------------------------------------------------
    if (i < textParticleCount) {
      love520[i3] = pts520[i3];
      love520[i3 + 1] = pts520[i3 + 1];
      love520[i3 + 2] = pts520[i3 + 2];
    } else {
      const t = rand() * Math.PI * 2;
      // Parametric heart outline framing "520" generously
      const hx = 16 * Math.pow(Math.sin(t), 3);
      const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      const layer = rand() < 0.72 ? 0.56 + (rand() - 0.5) * 0.11 : 0.72 + (rand() - 0.5) * 0.16;
      love520[i3] = hx * layer + (rand() - 0.5) * 0.65;
      love520[i3 + 1] = hy * layer + 0.85 + (rand() - 0.5) * 0.65;
      love520[i3 + 2] = (rand() - 0.5) * 2.8 - 1.4;
    }

    // ---------------------------------------------------------
    // 6. LOVE_1314 ("1314" + Lemniscate Infinity Ribbon ∞)
    // ---------------------------------------------------------
    if (i < textParticleCount) {
      love1314[i3] = pts1314[i3];
      love1314[i3 + 1] = pts1314[i3 + 1];
      love1314[i3 + 2] = pts1314[i3 + 2];
    } else {
      const t = rand() * Math.PI * 2;
      // Bernoulli lemniscate (infinity symbol ∞) behind & framing 1314
      const denom = 1 + Math.sin(t) * Math.sin(t);
      const infScale = 12.6 + (rand() - 0.5) * 2.1;
      const lx = (infScale * Math.cos(t)) / denom;
      const ly = (infScale * 0.62 * Math.sin(t) * Math.cos(t)) / denom;
      const lz = Math.sin(t * 2) * 2.2 - 1.8;

      love1314[i3] = lx + (rand() - 0.5) * 0.9;
      love1314[i3 + 1] = ly + 0.45 + (rand() - 0.5) * 0.9;
      love1314[i3 + 2] = lz + (rand() - 0.5) * 1.4;
    }

    // ---------------------------------------------------------
    // 7. LOVE_5201314 (Grand Finale: "520 · 1314" + Double Heart Arch + Angel Stardust Wings)
    // ---------------------------------------------------------
    if (i < textParticleCount) {
      love5201314[i3] = pts5201314[i3];
      love5201314[i3 + 1] = pts5201314[i3 + 1];
      love5201314[i3 + 2] = pts5201314[i3 + 2];
    } else if (u < 0.72) {
      // Grand overarching twin-layer heart frame cradling "520 · 1314"
      const t = rand() * Math.PI * 2;
      const hx = 16 * Math.pow(Math.sin(t), 3);
      const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      const isOuter = i % 2 === 0;
      const scale = isOuter ? 0.66 + (rand() - 0.5) * 0.08 : 0.54 + (rand() - 0.5) * 0.07;

      love5201314[i3] = hx * scale + (rand() - 0.5) * 0.6;
      love5201314[i3 + 1] = hy * scale + 1.5 + (rand() - 0.5) * 0.6;
      love5201314[i3 + 2] = (isOuter ? -2.2 : -1.0) + (rand() - 0.5) * 1.6;
    } else {
      // Sweeping diamond aurora stardust wings extending left and right
      const side = i % 2 === 0 ? 1 : -1;
      const wT = Math.pow(rand(), 0.8);
      love5201314[i3] = side * (6.2 + wT * 9.5) + (rand() - 0.5) * 1.6;
      love5201314[i3 + 1] = 1.6 + Math.sin(wT * Math.PI) * 3.8 - wT * 2.4 + (rand() - 0.5) * 2.4;
      love5201314[i3 + 2] = -2.4 + (rand() - 0.5) * 4.5;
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
