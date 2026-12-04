import * as THREE from 'three';

interface LoftStation {
  pos: THREE.Vector3;
  rx: number;        // lateral half-width
  ry: number;        // vertical half-height
  dorsalPinch?: number; // subtle narrowing along spine ridge
  bellyBias?: number;   // 0 = full coat, 1 = extra cream belly highlight
}

/**
 * Build a watertight, seamlessly sculpted organic 3D surface by lofting elliptical cross-sections
 * along a smooth Catmull-Rom anatomical spine, complete with vertex coat shading (amber back -> ivory belly).
 */
function buildOrganicLoft(
  stations: LoftStation[],
  spineSteps = 44,
  radialSegs = 24
): THREE.BufferGeometry {
  const pts = stations.map((s) => s.pos);
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);

  // Sample interpolated scalar profiles along [0..1]
  const sampleProfile = (t: number, getter: (s: LoftStation) => number): number => {
    const f = t * (stations.length - 1);
    const i0 = Math.min(stations.length - 1, Math.floor(f));
    const i1 = Math.min(stations.length - 1, i0 + 1);
    const u = f - i0;
    const smooth = u * u * (3 - 2 * u);
    return getter(stations[i0]) + (getter(stations[i1]) - getter(stations[i0])) * smooth;
  };

  const ringCount = spineSteps + 1;
  const cols = radialSegs + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const worldUp = new THREE.Vector3(0, 1, 0);
  const tangent = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const p = new THREE.Vector3();

  // Warm storybook chestnut-champagne back & soft pearl-ivory chest/belly
  const coatBack = new THREE.Color('#d89c68');
  const coatMid = new THREE.Color('#e8be90');
  const coatBelly = new THREE.Color('#fff6e8');
  const tempColor = new THREE.Color();

  for (let i = 0; i < ringCount; i++) {
    const t = i / spineSteps;
    curve.getPoint(t, p);
    curve.getTangent(t, tangent).normalize();

    // Keep lateral axis cleanly aligned with world X for bilateral symmetry
    right.set(1, 0, 0);
    up.crossVectors(tangent, right).normalize();
    // Ensure `up` generally faces dorsal (+Y / backward-upward along neck)
    if (up.y < 0 && Math.abs(tangent.y) < 0.85) {
      up.negate();
    }
    right.crossVectors(up, tangent).normalize();

    const rx = Math.max(0.004, sampleProfile(t, (s) => s.rx));
    const ry = Math.max(0.004, sampleProfile(t, (s) => s.ry));
    const pinch = sampleProfile(t, (s) => s.dorsalPinch ?? 0.08);
    const bellyBias = sampleProfile(t, (s) => s.bellyBias ?? 0.5);

    for (let j = 0; j < cols; j++) {
      const a = (j / radialSegs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a); // +1 = dorsal top, -1 = ventral belly/chest

      // Subtle organic ribcage/spine sculpting (slightly narrower along dorsal ridge, fuller lower chest)
      const widthMod = 1.0 - pinch * Math.max(0, sa);
      const lx = ca * rx * widthMod;
      const ly = sa * ry;

      const vx = p.x + right.x * lx + up.x * ly;
      const vy = p.y + right.y * lx + up.y * ly;
      const vz = p.z + right.z * lx + up.z * ly;

      positions.push(vx, vy, vz);
      uvs.push(j / radialSegs, t);

      // Natural deer coat shading: warm golden-fawn on dorsal back, luminous ivory-cream on belly/throat/chest
      const ventralMask = THREE.MathUtils.smoothstep(-sa, -0.15, 0.75) * bellyBias;
      const crownShade = THREE.MathUtils.smoothstep(sa, -0.2, 0.85);
      tempColor.copy(coatMid).lerp(coatBack, crownShade * 0.65).lerp(coatBelly, ventralMask);
      colors.push(tempColor.r, tempColor.g, tempColor.b);
    }
  }

  for (let i = 0; i < spineSteps; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * cols + j;
      const b = (i + 1) * cols + j;
      const c = (i + 1) * cols + (j + 1);
      const d = i * cols + (j + 1);
      // Outward-facing CCW winding: (d - a) x (b - a) = (+up) x (+tangent) = +right (outward!)
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Smooth variable-radius tapered organic tube along a 3D spline (for curved antlers, graceful legs, tail)
 */
export function buildTaperedSplineTube(
  points: [number, number, number][],
  rStart: number,
  rEnd: number,
  tubularSegs = 18,
  radialSegs = 10,
  colorHexStart = '#e6bd8d',
  colorHexEnd = '#fff5e4'
): THREE.BufferGeometry {
  const vecs = points.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  const curve = new THREE.CatmullRomCurve3(vecs, false, 'centripetal', 0.5);
  const frames = curve.computeFrenetFrames(tubularSegs, false);

  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const cols = radialSegs + 1;
  const c0 = new THREE.Color(colorHexStart);
  const c1 = new THREE.Color(colorHexEnd);
  const ct = new THREE.Color();
  const pt = new THREE.Vector3();

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    curve.getPointAt(t, pt);
    // Smooth rounded cap taper at very end
    const tipRound = i === tubularSegs ? 0.25 : 1.0;
    const radius = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(t, 0.85)) * tipRound;
    const N = frames.normals[i];
    const B = frames.binormals[i];
    ct.copy(c0).lerp(c1, t);

    for (let j = 0; j <= radialSegs; j++) {
      const a = (j / radialSegs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const vx = pt.x + radius * (ca * N.x + sa * B.x);
      const vy = pt.y + radius * (ca * N.y + sa * B.y);
      const vz = pt.z + radius * (ca * N.z + sa * B.z);
      positions.push(vx, vy, vz);
      uvs.push(j / radialSegs, t);
      colors.push(ct.r, ct.g, ct.b);
    }
  }

  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * cols + j;
      const b = (i + 1) * cols + j;
      const c = (i + 1) * cols + (j + 1);
      const d = i * cols + (j + 1);
      // Outward-facing CCW winding: (d - a) x (b - a) = B x T = +N (outward!)
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Merge multiple BufferGeometries sharing position, normal, uv, color into a single draw call */
function mergeGeometriesSimple(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  let totalIdx = 0;
  for (const g of geos) {
    totalVerts += g.attributes.position.count;
    totalIdx += g.index ? g.index.count : g.attributes.position.count;
  }

  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  const uv = new Float32Array(totalVerts * 2);
  const col = new Float32Array(totalVerts * 3);
  const idx = new Uint32Array(totalIdx);

  let vOff = 0;
  let iOff = 0;
  for (const g of geos) {
    const count = g.attributes.position.count;
    pos.set(g.attributes.position.array as Float32Array, vOff * 3);
    norm.set(g.attributes.normal.array as Float32Array, vOff * 3);
    uv.set(g.attributes.uv.array as Float32Array, vOff * 2);
    col.set(g.attributes.color.array as Float32Array, vOff * 3);
    if (g.index) {
      const srcIdx = g.index.array;
      for (let k = 0; k < srcIdx.length; k++) {
        idx[iOff + k] = srcIdx[k] + vOff;
      }
      iOff += srcIdx.length;
    } else {
      for (let k = 0; k < count; k++) {
        idx[iOff + k] = vOff + k;
      }
      iOff += count;
    }
    vOff += count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  merged.setAttribute('color', new THREE.BufferAttribute(col, 3));
  merged.setIndex(new THREE.BufferAttribute(idx, 1));
  return merged;
}

export interface ReindeerGeometrySet {
  bodyNeckHead: THREE.BufferGeometry;
  antlers: THREE.BufferGeometry;
  earLeft: THREE.BufferGeometry;
  earRight: THREE.BufferGeometry;
  tail: THREE.BufferGeometry;
  frontUpperLeg: THREE.BufferGeometry;
  frontLowerLeg: THREE.BufferGeometry;
  hindUpperLeg: THREE.BufferGeometry;
  hindLowerLeg: THREE.BufferGeometry;
  scarfCollar: THREE.BufferGeometry;
  scarfRibbonUpper: THREE.BufferGeometry;
  scarfRibbonLower: THREE.BufferGeometry;
  coatStarPoints: THREE.BufferGeometry;
}

/**
 * Create the complete sculpted organic 3D Christmas Stag anatomy (facing +Z, graceful Disney proportions):
 * Zero blocky primitives, zero hard seams, with articulated 2-segment legs & twin flowing 3D silk scarf ribbons!
 */
export function createSculptedReindeerGeometries(): ReindeerGeometrySet {
  // 1. Seamless sculpted body -> deep athletic chest -> arched neck -> noble head -> slender muzzle
  const bodyNeckHead = buildOrganicLoft(
    [
      { pos: new THREE.Vector3(0, 0.24, -0.78), rx: 0.03, ry: 0.03, dorsalPinch: 0.0, bellyBias: 0.6 },
      { pos: new THREE.Vector3(0, 0.27, -0.66), rx: 0.21, ry: 0.26, dorsalPinch: 0.08, bellyBias: 0.72 },
      { pos: new THREE.Vector3(0, 0.23, -0.44), rx: 0.22, ry: 0.27, dorsalPinch: 0.10, bellyBias: 0.82 },
      { pos: new THREE.Vector3(0, 0.16, -0.16), rx: 0.17, ry: 0.21, dorsalPinch: 0.12, bellyBias: 0.90 }, // slender waist
      { pos: new THREE.Vector3(0, 0.15, 0.16), rx: 0.21, ry: 0.28, dorsalPinch: 0.10, bellyBias: 0.95 }, // deep ribcage
      { pos: new THREE.Vector3(0, 0.20, 0.42), rx: 0.23, ry: 0.31, dorsalPinch: 0.12, bellyBias: 1.0 },  // proud brisket
      { pos: new THREE.Vector3(0, 0.42, 0.56), rx: 0.155, ry: 0.20, dorsalPinch: 0.14, bellyBias: 0.92 }, // lower neck
      { pos: new THREE.Vector3(0, 0.72, 0.66), rx: 0.115, ry: 0.14, dorsalPinch: 0.14, bellyBias: 0.88 }, // arched upper neck
      { pos: new THREE.Vector3(0, 0.96, 0.73), rx: 0.138, ry: 0.155, dorsalPinch: 0.08, bellyBias: 0.75 }, // cranium & cheeks
      { pos: new THREE.Vector3(0, 0.97, 0.89), rx: 0.102, ry: 0.112, dorsalPinch: 0.10, bellyBias: 0.82 }, // brow / eyes
      { pos: new THREE.Vector3(0, 0.93, 1.04), rx: 0.068, ry: 0.074, dorsalPinch: 0.08, bellyBias: 0.92 }, // slender nasal bridge
      { pos: new THREE.Vector3(0, 0.91, 1.15), rx: 0.044, ry: 0.048, dorsalPinch: 0.04, bellyBias: 0.96 }, // gentle muzzle
      { pos: new THREE.Vector3(0, 0.90, 1.19), rx: 0.012, ry: 0.012, dorsalPinch: 0.0, bellyBias: 0.5 },   // nose tip
    ],
    52,
    26
  );

  // 2. Majestic sweeping multi-tined curved royal antlers (left & right mirrored cleanly)
  const antlerParts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    // Sweeping main beam arching backward, outward, then gracefully up & forward
    antlerParts.push(
      buildTaperedSplineTube(
        [
          [side * 0.065, 1.07, 0.72],
          [side * 0.15, 1.24, 0.64],
          [side * 0.29, 1.46, 0.52],
          [side * 0.36, 1.66, 0.58],
          [side * 0.32, 1.82, 0.72],
        ],
        0.028,
        0.008,
        20,
        8,
        '#f5d28c',
        '#fff9e6'
      )
    );
    // Forward brow tine
    antlerParts.push(
      buildTaperedSplineTube(
        [
          [side * 0.14, 1.23, 0.64],
          [side * 0.17, 1.32, 0.80],
          [side * 0.13, 1.44, 0.93],
        ],
        0.019,
        0.006,
        12,
        7,
        '#f5d28c',
        '#fff9e6'
      )
    );
    // Mid-beam graceful upward bez tine
    antlerParts.push(
      buildTaperedSplineTube(
        [
          [side * 0.25, 1.40, 0.54],
          [side * 0.29, 1.56, 0.68],
          [side * 0.24, 1.71, 0.80],
        ],
        0.017,
        0.005,
        12,
        7,
        '#f5d28c',
        '#fff9e6'
      )
    );
    // Outer sweeping crown fork
    antlerParts.push(
      buildTaperedSplineTube(
        [
          [side * 0.32, 1.55, 0.54],
          [side * 0.44, 1.68, 0.46],
          [side * 0.49, 1.80, 0.50],
        ],
        0.015,
        0.005,
        10,
        6,
        '#f5d28c',
        '#fff9e6'
      )
    );
  }
  const antlers = mergeGeometriesSimple(antlerParts);

  // 3. Sculpted leaf-shaped alert deer ears
  const makeEar = (side: -1 | 1) =>
    buildOrganicLoft(
      [
        { pos: new THREE.Vector3(side * 0.10, 1.03, 0.67), rx: 0.024, ry: 0.032, bellyBias: 0.5 },
        { pos: new THREE.Vector3(side * 0.20, 1.09, 0.60), rx: 0.044, ry: 0.068, bellyBias: 0.95 },
        { pos: new THREE.Vector3(side * 0.29, 1.13, 0.54), rx: 0.028, ry: 0.048, bellyBias: 0.9 },
        { pos: new THREE.Vector3(side * 0.35, 1.15, 0.50), rx: 0.006, ry: 0.008, bellyBias: 0.5 },
      ],
      12,
      12
    );
  const earLeft = makeEar(-1);
  const earRight = makeEar(1);

  // 4. Fluffy upturned deer plume tail (pearlescent ivory)
  const tail = buildTaperedSplineTube(
    [
      [0, 0.28, -0.73],
      [0, 0.36, -0.84],
      [0, 0.46, -0.92],
      [0, 0.52, -0.95],
    ],
    0.095,
    0.018,
    12,
    10,
    '#f3dfc6',
    '#ffffff'
  );

  // 5. Two-segment articulated slender deer legs (pivot at top joint [0,0,0], hanging downward along -Y)
  const frontUpperLeg = buildTaperedSplineTube(
    [
      [0, 0.04, 0.0],
      [0, -0.18, 0.02],
      [0, -0.44, 0.0],
    ],
    0.105,
    0.046,
    12,
    10,
    '#dfa874',
    '#edd0aa'
  );

  const frontLowerLeg = mergeGeometriesSimple([
    buildTaperedSplineTube(
      [
        [0, 0.02, 0.0],
        [0, -0.22, -0.01],
        [0, -0.44, 0.01],
        [0, -0.50, 0.045],
      ],
      0.045,
      0.027,
      14,
      10,
      '#ebd0aa',
      '#f7e6ce'
    ),
    // Sculpted pointed dark hoof tip
    buildTaperedSplineTube(
      [
        [0, -0.48, 0.035],
        [0, -0.55, 0.075],
      ],
      0.032,
      0.022,
      6,
      8,
      '#47352c',
      '#241914'
    ),
  ]);

  const hindUpperLeg = buildTaperedSplineTube(
    [
      [0, 0.06, 0.04],
      [0, -0.18, 0.06],
      [0, -0.46, -0.06], // graceful deer hock angle!
    ],
    0.135,
    0.052,
    14,
    10,
    '#d99d68',
    '#ebd0aa'
  );

  const hindLowerLeg = mergeGeometriesSimple([
    buildTaperedSplineTube(
      [
        [0, 0.02, 0.0],
        [0, -0.25, 0.02],
        [0, -0.48, 0.04],
        [0, -0.54, 0.07],
      ],
      0.048,
      0.028,
      14,
      10,
      '#ebd0aa',
      '#f7e6ce'
    ),
    buildTaperedSplineTube(
      [
        [0, -0.52, 0.06],
        [0, -0.59, 0.095],
      ],
      0.033,
      0.022,
      6,
      8,
      '#47352c',
      '#241914'
    ),
  ]);

  // 6. Iconic Knitted Crimson Christmas Scarf Collar + Twin Sinuous 3D Flowing Ribbons (from reference!)
  const scarfCollar = new THREE.TorusGeometry(0.195, 0.068, 14, 32);
  scarfCollar.scale(1.0, 1.18, 1.12);

  // Create subdivided 3D ribbons extending backward along -Z from neck collar so shader ripples them organically!
  const buildScarfRibbon = (length: number, width: number, yDrop: number, xOffset: number) => {
    const segLen = 28;
    const segW = 3;
    const geo = new THREE.PlaneGeometry(width, length, segW, segLen);
    // Remap plane so u=0..1 runs across width, v=0 (neck) -> 1 (tassel tip along -Z!)
    const posAttr = geo.attributes.position as THREE.BufferAttribute;
    const uvAttr = geo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      const px = posAttr.getX(i); // -w/2 .. +w/2
      const py = posAttr.getY(i); // -len/2 .. +len/2
      const t = 0.5 - py / length; // 0 at neck -> 1 at trailing tail tip
      const flare = 1.0 + t * 0.35; // scarf widens gracefully toward fringe end
      const nx = xOffset + Math.sin(t * 2.4) * 0.06;
      const ny = yDrop + px * flare * 0.72 + Math.sin(t * 3.5) * 0.06;
      const nz = -t * length;
      posAttr.setXYZ(i, nx + px * 0.45, ny, nz);
      uvAttr.setXY(i, (px / width) + 0.5, t);
    }
    geo.computeVertexNormals();
    return geo;
  };

  const scarfRibbonUpper = buildScarfRibbon(1.42, 0.16, 0.06, -0.05);
  const scarfRibbonLower = buildScarfRibbon(1.26, 0.14, -0.06, 0.06);

  // 7. Celestial Starlight Micro-Particles hugging the sculpted reindeer body & antlers
  const bodyPos = bodyNeckHead.attributes.position as THREE.BufferAttribute;
  const antlerPos = antlers.attributes.position as THREE.BufferAttribute;
  const starCount = 220;
  const starArr = new Float32Array(starCount * 3);
  const starPhase = new Float32Array(starCount);
  for (let i = 0; i < starCount; i++) {
    const useAntler = i < 55;
    const src = useAntler ? antlerPos : bodyPos;
    const pick = Math.floor(((i * 97 + 13) % src.count));
    const jitter = 0.055;
    starArr[i * 3] = src.getX(pick) + Math.sin(i * 17.3) * jitter;
    starArr[i * 3 + 1] = src.getY(pick) + Math.cos(i * 11.7) * jitter;
    starArr[i * 3 + 2] = src.getZ(pick) + Math.sin(i * 7.9) * jitter;
    starPhase[i] = (i / starCount) * Math.PI * 2;
  }
  const coatStarPoints = new THREE.BufferGeometry();
  coatStarPoints.setAttribute('position', new THREE.BufferAttribute(starArr, 3));
  coatStarPoints.setAttribute('aPhase', new THREE.BufferAttribute(starPhase, 1));

  return {
    bodyNeckHead,
    antlers,
    earLeft,
    earRight,
    tail,
    frontUpperLeg,
    frontLowerLeg,
    hindUpperLeg,
    hindLowerLeg,
    scarfCollar,
    scarfRibbonUpper,
    scarfRibbonLower,
    coatStarPoints,
  };
}
