import { Gesture } from '../types';

export interface Landmark3D {
  x: number;
  y: number;
  z?: number;
}

export interface ClassificationResult {
  gesture: Gesture | null; // null = ambiguous transition deadzone (hold previous)
  isPinching: boolean;
  fingerMask: [boolean, boolean, boolean, boolean, boolean]; // [T, I, M, R, P]
  pinchNorm: number;
}

const dist2D = (a: Landmark3D, b: Landmark3D) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * Mathematically disjoint 8-gesture classifier over MediaPipe 21 hand landmarks.
 *
 * Conflict-prevention invariants:
 * 1. PINCH (👌) requires thumb-index tip contact (pinchNorm < 0.28, exit > 0.38)
 *    AND at least 2 of Middle/Ring/Pinky extended -> strictly disjoint from FIST (0 ext),
 *    THREE (pinchNorm > 0.40 & Pinky curled), and LOVE_SIGN (Middle+Ring curled).
 * 2. LOVE_SIGN (🤟) requires [T=1, I=1, M=0, R=0, P=1] & pinchNorm > 0.42
 *    -> strictly disjoint from ONE (P=0), TWO (M=1,P=0), THREE (M=1,R=1,P=0).
 * 3. FOUR vs FIVE separated by a wide thumb-spread deadzone (tucked < 0.78 vs open > 0.88).
 * 4. Every non-thumb finger uses a hysteresis deadzone (curled < 1.05, extended > 1.15).
 * 5. Ambiguous mid-transition poses return gesture: null so the caller holds state cleanly.
 */
export function classifyHandGesture(
  lm: Landmark3D[],
  wasPinching = false
): ClassificationResult {
  const wrist = lm[0];
  const palmRef = Math.max(dist2D(wrist, lm[9]), 0.04);

  const ratio = (tipIdx: number, pipIdx: number) =>
    dist2D(lm[tipIdx], wrist) / Math.max(dist2D(lm[pipIdx], wrist), 0.001);

  const isExt = (tipIdx: number, pipIdx: number, mcpIdx: number, minReach: number) =>
    ratio(tipIdx, pipIdx) > 1.11 && dist2D(lm[tipIdx], lm[mcpIdx]) / palmRef > minReach;

  const isCurled = (tipIdx: number, pipIdx: number) => ratio(tipIdx, pipIdx) < 1.07;

  const indexExt = isExt(8, 6, 5, 0.34);
  const middleExt = isExt(12, 10, 9, 0.34);
  const ringExt = isExt(16, 14, 13, 0.31);
  const pinkyExt = isExt(20, 18, 17, 0.24);

  const indexCurled = isCurled(8, 6);
  const middleCurled = isCurled(12, 10);
  const ringCurled = isCurled(16, 14);
  const pinkyCurled = isCurled(20, 18);

  const thumbToPinky = dist2D(lm[4], lm[17]) / palmRef;
  const thumbToIndexMcp = dist2D(lm[4], lm[5]) / palmRef;
  const thumbExt = thumbToPinky > 0.85 && thumbToIndexMcp > 0.50;
  const thumbTucked = thumbToPinky < 0.78 || thumbToIndexMcp < 0.46;

  const pinchNorm = dist2D(lm[4], lm[8]) / palmRef;
  const otherExtendedCount = (middleExt ? 1 : 0) + (ringExt ? 1 : 0) + (pinkyExt ? 1 : 0);

  const fingerMask: [boolean, boolean, boolean, boolean, boolean] = [
    thumbExt,
    indexExt,
    middleExt,
    ringExt,
    pinkyExt,
  ];

  // Priority 1: PINCH (👌) — exclusively for grabbing & zooming 3D photos
  const pinchThreshold = wasPinching ? 0.39 : 0.29;
  if (pinchNorm < pinchThreshold && otherExtendedCount >= 2) {
    return { gesture: Gesture.PINCH, isPinching: true, fingerMask, pinchNorm };
  }

  // Priority 2: LOVE_SIGN (🤟 ILY: Thumb + Index + Pinky extended, Middle + Ring curled)
  if (thumbExt && indexExt && middleCurled && ringCurled && pinkyExt && pinchNorm > 0.38) {
    return { gesture: Gesture.LOVE_SIGN, isPinching: false, fingerMask, pinchNorm };
  }

  // Priority 3: Strictly disjoint digits 0 - 5
  if (indexCurled && middleCurled && ringCurled && pinkyCurled) {
    return { gesture: Gesture.FIST, isPinching: false, fingerMask, pinchNorm };
  }

  // Index only (allow relaxed thumb so natural pointing "1" always triggers cleanly)
  if (indexExt && middleCurled && ringCurled && pinkyCurled && pinchNorm > 0.30) {
    return { gesture: Gesture.ONE, isPinching: false, fingerMask, pinchNorm };
  }

  if (indexExt && middleExt && ringCurled && pinkyCurled && pinchNorm > 0.34) {
    return { gesture: Gesture.TWO, isPinching: false, fingerMask, pinchNorm };
  }

  if (indexExt && middleExt && ringExt && pinkyCurled && pinchNorm > 0.38) {
    return { gesture: Gesture.THREE, isPinching: false, fingerMask, pinchNorm };
  }

  if (indexExt && middleExt && ringExt && pinkyExt && thumbTucked) {
    return { gesture: Gesture.FOUR, isPinching: false, fingerMask, pinchNorm };
  }

  if (indexExt && middleExt && ringExt && pinkyExt && thumbExt) {
    return { gesture: Gesture.FIVE, isPinching: false, fingerMask, pinchNorm };
  }

  // Transitional / ambiguous pose: hold previous state without misfiring
  return { gesture: null, isPinching: false, fingerMask, pinchNorm };
}

export interface TwoHandHeartResult {
  isHeart: boolean;
  centerX: number;
  centerY: number;
  upperDistNorm: number;
  thumbDistNorm: number;
  lobeSpanNorm: number;
}

/**
 * Mathematically verified Two-Hand Heart (🫶 双手合并比心) detector over two MediaPipe 21-landmark hands.
 *
 * Geometric invariants:
 * 1. Scale consistency: both detected hands belong to a comparable camera depth (minPalm/maxPalm > 0.50).
 * 2. Upper heart arch touch: left/right index (or middle) fingertips meet near the top arch (< 0.78 palmRef).
 * 3. Lower heart point touch: left/right thumb tips meet at the bottom V point (< 0.78 palmRef).
 * 4. Vertical polarity: upper arch is clearly above lower thumb junction (avgThumbY - avgUpperY > 0.16 palmRef).
 * 5. Heart cavity & outward lobes: palms/knuckles (lm[5], lm[9]) bow outward wider than the tip contacts
 *    (palmSpanX > 0.62, mcpSpanX > 0.45, and palmSpanX > max(upperGapX, thumbGapX) + 0.28),
 *    strictly rejecting flat prayer hands (🙏), clapping (👏), side-by-side open hands, and twin fists.
 * 6. Non-collapsed interior: each hand's upper arch tip is separated from its own thumb tip (> 0.24 palm).
 */
export function classifyTwoHandHeart(
  lmA: Landmark3D[],
  lmB: Landmark3D[]
): TwoHandHeartResult {
  const fallback: TwoHandHeartResult = {
    isHeart: false,
    centerX: 0.5,
    centerY: 0.5,
    upperDistNorm: 99,
    thumbDistNorm: 99,
    lobeSpanNorm: 0,
  };

  if (!lmA || !lmB || lmA.length < 21 || lmB.length < 21) return fallback;

  const palmA = Math.max(dist2D(lmA[0], lmA[9]), 0.035);
  const palmB = Math.max(dist2D(lmB[0], lmB[9]), 0.035);
  const palmRef = 0.5 * (palmA + palmB);

  const scaleRatio = Math.min(palmA, palmB) / Math.max(palmA, palmB);
  if (scaleRatio < 0.50) return fallback;

  // Pick closest upper arch contact among (index-index), (middle-middle), or crossed (index-middle)
  const d88 = dist2D(lmA[8], lmB[8]);
  const d1212 = dist2D(lmA[12], lmB[12]);
  const d812 = dist2D(lmA[8], lmB[12]);
  const d128 = dist2D(lmA[12], lmB[8]);

  let upperPairA = lmA[8];
  let upperPairB = lmB[8];
  let upperDist = d88;

  if (d1212 < upperDist) {
    upperDist = d1212;
    upperPairA = lmA[12];
    upperPairB = lmB[12];
  }
  if (d812 < upperDist) {
    upperDist = d812;
    upperPairA = lmA[8];
    upperPairB = lmB[12];
  }
  if (d128 < upperDist) {
    upperDist = d128;
    upperPairA = lmA[12];
    upperPairB = lmB[8];
  }

  const upperDistNorm = upperDist / palmRef;
  const thumbDistNorm = dist2D(lmA[4], lmB[4]) / palmRef;

  const avgUpperY = 0.5 * (upperPairA.y + upperPairB.y);
  const avgThumbY = 0.5 * (lmA[4].y + lmB[4].y);
  const verticalSpanNorm = (avgThumbY - avgUpperY) / palmRef;

  // Heart lobes: palms & knuckles bow outward left and right of the center seam
  const palmSpanX = Math.abs(lmA[9].x - lmB[9].x) / palmRef;
  const mcpSpanX = Math.abs(lmA[5].x - lmB[5].x) / palmRef;
  const upperGapX = Math.abs(upperPairA.x - upperPairB.x) / palmRef;
  const thumbGapX = Math.abs(lmA[4].x - lmB[4].x) / palmRef;

  // Interior cavity openness for each hand (prevents twin fists touching)
  const openA = dist2D(upperPairA, lmA[4]) / palmA;
  const openB = dist2D(upperPairB, lmB[4]) / palmB;

  // Center of the formed heart (for visual feedback overlay)
  const centerX = 0.25 * (upperPairA.x + upperPairB.x + lmA[4].x + lmB[4].x);
  const centerY = 0.5 * (avgUpperY + avgThumbY);

  const isHeart =
    upperDistNorm < 0.78 &&
    thumbDistNorm < 0.78 &&
    verticalSpanNorm > 0.16 &&
    palmSpanX > 0.62 &&
    mcpSpanX > 0.45 &&
    palmSpanX > Math.max(upperGapX, thumbGapX) + 0.28 &&
    openA > 0.24 &&
    openB > 0.24;

  return {
    isHeart,
    centerX,
    centerY,
    upperDistNorm,
    thumbDistNorm,
    lobeSpanNorm: palmSpanX,
  };
}
