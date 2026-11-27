import React, { useEffect, useRef, useState } from 'react';

interface Props {
  onFinished: () => void;
  soundBlocked?: boolean;
}

/**
 * Sapphire Starlight Frost Intro Animation
 * 2D Canvas perspective particle assembly melting seamlessly into the 3D Ice-Blue Christmas Tree
 */

const TAU = 2 * Math.PI;
const TREE_HEIGHT = 453;
const ASSEMBLED = 3.6;
const HOLD_SECONDS = 1.4;
const FADE_MS = 1100;

// Sapphire -> Glacier Cyan -> Frost Ice -> Diamond Silver-White
const palette = [
  [37, 99, 235],
  [56, 189, 248],
  [125, 211, 252],
  [196, 228, 255],
  [244, 250, 255],
];
const ink = palette.map((c) => c.join(','));

const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (v: number) => v * v * (3 - 2 * v);
const smooth = (a: number, b: number, x: number) => ease(clamp((x - a) / (b - a)));

let randomState = 1225;
function random() {
  randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0;
  return randomState / 4294967296;
}
const bell = () => random() + random() + random() - 1.5;
const choose = (weights: number[]) => {
  let chance = random();
  for (let i = 0; i < weights.length; i++) {
    chance -= weights[i];
    if (chance < 0) return i;
  }
  return weights.length - 1;
};

const BRANCH_TIERS = 10;
const WRAP_TURNS = 4.25;
const WRAP_OFFSET = 0.42;

function envelope(height: number) {
  return 180 * Math.pow(1 - clamp(height), 1.14) + 2;
}

function branchRadius(height: number, angle: number) {
  const fringe = 0.01 * Math.sin(angle * 5 + height * 40) + 0.006 * Math.sin(angle * 9 - height * 63);
  const tier = clamp((height + fringe) * BRANCH_TIERS, 0, BRANCH_TIERS - 0.001);
  const taper = 1 - (tier % 1) * 0.26;
  const twigs =
    0.96 +
    0.044 * Math.cos(7 * angle + Math.floor(tier) * 2.38) +
    0.027 * Math.cos(13 * angle - Math.floor(tier) * 1.52);
  return envelope(height) * taper * twigs;
}

function ribbonAngle(height: number, spin: number) {
  return height * TAU * WRAP_TURNS + spin + WRAP_OFFSET;
}

interface TreePoint {
  x: number;
  z: number;
  y: number;
  kind: number;
  brightness: number;
  size: number;
  tint: number;
  phaseSin: number;
  phaseCos: number;
  delay: number;
  origin: number;
  distance: number;
  lift: number;
}

const tree: TreePoint[] = [];
function addTreePoint(
  angle: number,
  radius: number,
  y: number,
  kind: number,
  brightness: number,
  size: number,
  tint: number
) {
  const phase = random() * TAU;
  tree.push({
    x: Math.cos(angle) * radius,
    z: Math.sin(angle) * radius,
    y,
    kind,
    brightness,
    size,
    tint,
    phaseSin: Math.sin(phase),
    phaseCos: Math.cos(phase),
    delay: random() * 0.85,
    origin: random() * TAU,
    distance: 230 + random() * 360,
    lift: (random() - 0.5) * 520,
  });
}

for (let i = 0; i < 3200; i++) {
  const height = Math.pow(random(), 1.65);
  const angle = random() * TAU;
  const radius = branchRadius(height, angle) * (0.14 + 0.84 * Math.sqrt(random()));
  addTreePoint(
    angle,
    radius,
    height * TREE_HEIGHT + bell() * 9,
    0,
    0.16 + random() * 0.34,
    0.68 + Math.pow(random(), 2) * 1.45,
    choose([0.42, 0.34, 0.16, 0.07, 0.01])
  );
}

for (let i = 0; i < 11000; i++) {
  const height = Math.pow(random(), 1.45);
  const angle = random() * TAU;
  const tips = 0.5 + 0.5 * Math.cos(angle * 7 + height * 89);
  const radius = branchRadius(height, angle) * (0.64 + 0.38 * Math.pow(random(), 0.57)) + bell() * 7;
  const y = height * TREE_HEIGHT + bell() * (8 - 3 * height);
  const size = 0.62 + Math.pow(random(), 2.2) * (1.7 + tips * 0.65);
  const brightness = (0.28 + 0.54 * random()) * (0.76 + 0.24 * tips);
  addTreePoint(angle, radius, y, 2, brightness, size, choose([0.04, 0.18, 0.34, 0.36, 0.08]));
}

for (let i = 0; i < 1300; i++) {
  const height = Math.pow(random(), 1.28);
  const angle = ribbonAngle(height, 0) + bell() * 0.4;
  const radius = envelope(height) * 1.036 + bell() * (6 - 2.5 * height);
  addTreePoint(
    angle,
    radius,
    height * TREE_HEIGHT + bell() * 7 + 3,
    1,
    0.36 + random() * 0.52,
    0.65 + Math.pow(random(), 2.5) * 1.4,
    choose([0.02, 0.08, 0.22, 0.34, 0.34])
  );
}

const stars = Array.from({ length: 240 }, () => ({
  x: random(),
  y: random(),
  phase: random() * TAU,
  size: 0.55 + Math.pow(random(), 5) * 1.65,
  strength: 0.22 + random() * 0.58,
  tint: choose([0.1, 0.15, 0.24, 0.28, 0.23]),
}));

const dust = Array.from({ length: 1800 }, () => ({
  angle: random() * TAU,
  radius: 26 + 520 * Math.pow(random(), 1.12),
  height: -12 + 20 * random(),
  size: 0.4 + Math.pow(random(), 3) * 1.6,
  phase: random() * TAU,
  strength: 0.14 + 0.52 * random(),
  tint: choose([0.28, 0.32, 0.24, 0.14, 0.02]),
}));

const flakes = Array.from({ length: 220 }, () => ({
  x: random(),
  y: random(),
  phase: random() * TAU,
  speed: 0.022 + Math.pow(random(), 1.6) * 0.06,
  sway: 0.008 + 0.024 * random(),
  size: 0.65 + Math.pow(random(), 2.5) * 2.2,
  strength: 0.3 + random() * 0.42,
}));

const IntroOverlay: React.FC<Props> = ({ onFinished, soundBlocked }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dismissRef = useRef<() => void>(() => {});
  const [fading, setFading] = useState(false);
  const [hintVisible, setHintVisible] = useState(false);
  const finishedRef = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      onFinished();
      return;
    }

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const stackedLayout = window.matchMedia('(orientation: portrait), (max-width: 650px)');

    const shadeSteps = 8;
    const buckets: number[][] = Array.from({ length: palette.length * shadeSteps }, () => []);
    const bucketColors = buckets.map(
      (_, i) =>
        'rgba(' +
        ink[Math.floor(i / shadeSteps)] +
        ',' +
        Math.pow(((i % shadeSteps) + 1) / shadeSteps, 1.3) +
        ')'
    );
    const opacitySteps = Array.from({ length: 257 }, (_, i) =>
      clamp(Math.round(Math.pow(i / 256, 1 / 1.3) * shadeSteps) - 1, 0, shadeSteps - 1)
    );

    let width = 0,
      height = 0,
      ratio = 1,
      compact = false;
    let centerX = 0,
      baseY = 0,
      scale = 1,
      verticalScale = 1;
    let background: HTMLCanvasElement | null = null;
    let playhead = reducedMotion.matches ? ASSEMBLED : 0;
    let lastTime = 0;
    let frame = 0;
    let pointerX = 0,
      pointerY = 0,
      driftX = 0,
      driftY = 0;
    let dismissed = false;
    let hintTimer = 0;

    function point(x: number, y: number, size: number, opacity: number, tint: number) {
      if (opacity < 0.035 || x < -15 || x > width + 15 || y < -15 || y > height + 15) return;
      const step = opacitySteps[Math.min(256, Math.round(opacity * 256))];
      buckets[tint * shadeSteps + step].push(x, y, size);
    }

    function paintPoints() {
      for (let i = 0; i < buckets.length; i++) {
        const batch = buckets[i];
        if (!batch.length) continue;
        ctx.fillStyle = bucketColors[i];
        for (let j = 0; j < batch.length; j += 3) {
          const size = batch[j + 2];
          ctx.fillRect(batch[j] - size / 2, batch[j + 1] - size / 2, size, size);
        }
        batch.length = 0;
      }
    }

    function makeGlow(tint: number) {
      const layer = document.createElement('canvas');
      layer.width = layer.height = 96;
      const brush = layer.getContext('2d')!;
      const glow = brush.createRadialGradient(48, 48, 0, 48, 48, 48);
      glow.addColorStop(0, 'rgba(244,251,255,.96)');
      glow.addColorStop(0.12, 'rgba(' + ink[tint] + ',.72)');
      glow.addColorStop(0.3, 'rgba(' + ink[tint] + ',.25)');
      glow.addColorStop(0.6, 'rgba(' + ink[tint] + ',.06)');
      glow.addColorStop(1, 'rgba(' + ink[tint] + ',0)');
      brush.fillStyle = glow;
      brush.fillRect(0, 0, 96, 96);
      return layer;
    }

    const sapphireGlow = makeGlow(1);
    const diamondGlow = makeGlow(4);

    function haze(
      brush: CanvasRenderingContext2D,
      x: number,
      y: number,
      radiusX: number,
      radiusY: number,
      stops: [number, string][]
    ) {
      brush.save();
      brush.translate(x, y);
      brush.scale(radiusX, radiusY);
      const gradient = brush.createRadialGradient(0, 0, 0, 0, 0, 1);
      for (const [offset, color] of stops) gradient.addColorStop(offset, color);
      brush.fillStyle = gradient;
      brush.fillRect(-1, -1, 2, 2);
      brush.restore();
    }

    function resize() {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      if (!width || !height) return;
      compact = stackedLayout.matches;
      ratio = Math.min(window.devicePixelRatio || 1, compact ? 1.5 : 1.85);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      centerX = width * 0.5;
      const greetingEl = document.querySelector('.intro-greeting');
      const greetingTop = greetingEl ? greetingEl.getBoundingClientRect().top : height * 0.74;
      const availableTop = height * (compact ? 0.11 : 0.07);
      baseY = greetingTop - Math.max(18, height * 0.03);
      scale = Math.max(0.12, Math.min((baseY - availableTop) / 515, width / (compact ? 440 : 740), 2.0));
      verticalScale = compact ? Math.min((baseY - availableTop) / 500, scale * 1.18) : scale;

      background = document.createElement('canvas');
      background.width = canvas.width;
      background.height = canvas.height;
      const brush = background.getContext('2d', { alpha: false })!;
      brush.setTransform(ratio, 0, 0, ratio, 0, 0);

      const night = brush.createLinearGradient(0, 0, width * 0.25, height);
      night.addColorStop(0, '#091836');
      night.addColorStop(0.52, '#040b1d');
      night.addColorStop(1, '#020510');
      brush.fillStyle = night;
      brush.fillRect(0, 0, width, height);

      // Sapphire nebula halo behind crown + frosted ice glow at base
      haze(brush, centerX, baseY - 260 * scale, 390 * scale, 390 * scale, [
        [0, '#1e40af88'],
        [0.42, '#0c235766'],
        [0.75, '#07143330'],
        [1, '#03071400'],
      ]);
      haze(brush, centerX, baseY + 4 * scale, 470 * scale, 105 * scale, [
        [0, '#38bdf87a'],
        [0.45, '#1d4ed844'],
        [1, '#03071400'],
      ]);

      // Slanted Nordic aurora curtains
      for (const [loc, slant, spread, hex] of [
        [0.22, -0.34, 0.14, '#38bdf826'],
        [0.42, -0.18, 0.18, '#60a5fa22'],
        [0.68, 0.28, 0.16, '#818cf820'],
        [0.82, 0.16, 0.2, '#38bdf81c'],
      ] as [number, number, number, string][]) {
        brush.save();
        brush.translate(width * loc, height * 0.12);
        brush.rotate(slant);
        haze(brush, 0, 0, Math.max(48, width * spread), height * 0.56, [
          [0, hex],
          [0.55, '#1d4ed812'],
          [1, '#03071400'],
        ]);
        brush.restore();
      }
      render();
    }

    const projection = { x: 0, y: 0, depth: 1 };
    function project(x: number, y: number, z: number) {
      const cameraDepth = 0.9922 * z - 0.125 * (y - 220);
      const factor = 935 / (935 - cameraDepth);
      projection.x = centerX + (x + driftX) * scale * factor;
      projection.y = baseY - (y * 0.9922 + z * 0.125 - driftY) * verticalScale * factor;
      projection.depth = factor;
      return projection;
    }

    function glow(sprite: HTMLCanvasElement, x: number, y: number, size: number, opacity: number) {
      ctx.globalAlpha = clamp(opacity);
      ctx.drawImage(sprite, x - size / 2, y - size / 2, size, size);
      ctx.globalAlpha = 1;
    }

    function cross(x: number, y: number, size: number, opacity: number, color: string) {
      ctx.globalAlpha = clamp(opacity);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x - size, y);
      ctx.quadraticCurveTo(x - 0.68, y - 0.55, x, y - size);
      ctx.quadraticCurveTo(x + 0.68, y - 0.55, x + size, y);
      ctx.quadraticCurveTo(x + 0.68, y + 0.55, x, y + size);
      ctx.quadraticCurveTo(x - 0.68, y + 0.55, x - size, y);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    function drawGround(time: number, unit: number, presence: number) {
      const orbit = time * 0.13;
      const stride = compact ? 2 : 1;
      for (let i = 0; i < dust.length; i += stride) {
        const mote = dust[i];
        const angle = mote.angle + orbit * (1.8 - mote.radius * 0.002) + mote.radius * 0.008;
        const r = mote.radius + 8 * Math.sin(angle * 2 + mote.phase);
        const pos = project(Math.cos(angle) * r, mote.height, Math.sin(angle) * r);
        const light = (0.64 + 0.36 * Math.sin(time * 2.6 + mote.phase)) * mote.strength;
        const fade = Math.max(0.18, 1 - mote.radius / 620);
        point(pos.x, pos.y, mote.size * unit * pos.depth, light * fade * presence, mote.tint);
      }
      paintPoints();

      // Concentric glowing frosted ice pedestal rings
      const ring = project(0, 1, 0);
      for (const [rad, alpha, lw] of [
        [155, 0.55, 2.2],
        [218, 0.72, 2.6],
        [286, 0.42, 1.5],
      ]) {
        ctx.strokeStyle = `rgba(125,211,252,${alpha * presence})`;
        ctx.lineWidth = lw * unit;
        ctx.beginPath();
        ctx.ellipse(ring.x, ring.y, rad * scale, rad * scale * 0.21, 0, 0, TAU);
        ctx.stroke();
      }
    }

    function drawRibbon(time: number, unit: number, spin: number) {
      const reveal = smooth(1.0, 3.3, time);
      if (reveal === 0) return;
      for (const front of [false, true]) {
        ctx.beginPath();
        let connected = false;
        for (let i = 0; i <= Math.ceil(420 * reveal); i++) {
          const h = i / 420;
          const theta = ribbonAngle(h, spin);
          const radius = envelope(h) * 1.036;
          const z = Math.sin(theta) * radius;
          if ((z >= 0) !== front) {
            connected = false;
            continue;
          }
          const pos = project(Math.cos(theta) * radius, h * TREE_HEIGHT + 3, z);
          if (connected) ctx.lineTo(pos.x, pos.y);
          else ctx.moveTo(pos.x, pos.y);
          connected = true;
        }
        ctx.lineCap = 'round';
        for (const [w, color] of [
          [13.0, 'rgba(56,189,248,.05)'],
          [5.5, 'rgba(125,211,252,.15)'],
          [2.2, 'rgba(224,242,254,.32)'],
          [0.9, 'rgba(255,255,255,.55)'],
        ] as [number, string][]) {
          ctx.globalAlpha = (front ? 0.9 : 0.4) * Math.min(1, reveal * 3);
          ctx.lineWidth = w * unit;
          ctx.strokeStyle = color;
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    }

    function drawTopper(time: number, unit: number) {
      const reveal = smooth(2.3, 3.55, time);
      if (!reveal) return;
      const star = project(0, TREE_HEIGHT + 22, 4);
      const pulse = 0.82 + 0.18 * Math.sin(time * 2.8);
      const radius = 20 * unit;
      glow(sapphireGlow, star.x, star.y, radius * 11, reveal * 0.72);
      glow(diamondGlow, star.x, star.y, radius * 4.8, reveal * pulse);
      ctx.save();
      ctx.translate(star.x, star.y);
      ctx.rotate(Math.PI / 4);
      cross(0, 0, radius * 0.78, reveal * 0.55, '#bae6fd');
      ctx.restore();
      cross(star.x, star.y, radius, reveal * pulse, '#ffffff');
    }

    function drawTree(time: number, unit: number) {
      const spin = time * 0.18;
      const cosSpin = Math.cos(spin);
      const sinSpin = Math.sin(spin);
      const sinPulse = Math.sin(time * 2.7);
      const cosPulse = Math.cos(time * 2.7);
      const assembling = time < ASSEMBLED;
      const stride = compact ? 2 : 1;

      drawRibbon(time, unit, spin);

      for (let i = 0; i < tree.length; i += stride) {
        const flake = tree[i];
        let x = flake.x * cosSpin - flake.z * sinSpin;
        let z = flake.x * sinSpin + flake.z * cosSpin;
        const pulse = flake.phaseSin * cosPulse + flake.phaseCos * sinPulse;
        let altitude = flake.y + pulse * 0.85;
        let reveal = 1;

        if (assembling) {
          const delay = clamp(flake.y / TREE_HEIGHT) * 0.82 + flake.delay;
          const arrival = smooth(delay, delay + 1.9, time);
          const incoming = flake.origin + time * (1.1 + 0.5 * flake.delay);
          const orbit = (1 - arrival) * flake.distance * (0.85 + arrival * 0.25);
          x = x * arrival + Math.cos(incoming) * orbit;
          z = z * arrival + Math.sin(incoming) * orbit * 0.58;
          altitude = mix(215 + flake.lift, altitude, arrival);
          reveal = (0.22 + 0.78 * arrival) * smooth(0, 0.55, time);
        }

        const pos = project(x, altitude, z);
        const lit = clamp(0.76 + z / 250, 0.36, 1.15);
        const twinkle = 0.86 + 0.14 * pulse;
        point(pos.x, pos.y, flake.size * unit * pos.depth, flake.brightness * twinkle * lit * reveal, flake.tint);
      }
      paintPoints();
      drawTopper(time, unit);
    }

    function render() {
      if (!background) return;
      const unit = clamp(scale, 0.62, 1.46);
      const presence = 0.3 + smooth(0.25, 2.5, playhead) * 0.7;
      ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(background, 0, 0, width, height);
      ctx.globalCompositeOperation = 'lighter';

      for (const s of stars) {
        const pulse = 0.72 + 0.28 * Math.sin(playhead * 1.4 + s.phase);
        point(s.x * width + driftX * 0.16, s.y * height + driftY * 0.16, s.size * unit, pulse * s.strength, s.tint);
      }
      paintPoints();

      drawGround(playhead, unit, presence);
      drawTree(playhead, unit);

      for (const f of flakes) {
        const path = (f.y + playhead * f.speed) % 1;
        const swing = Math.sin(playhead * 0.82 + f.phase);
        const x = width * (f.x + swing * f.sway) + driftX * 0.4;
        const y = path * (height + 36) - 18;
        const fade = smooth(0, 0.08, path) * (1 - smooth(0.9, 1, path));
        point(x, y, f.size * unit, fade * f.strength, 4);
      }
      paintPoints();
      ctx.globalCompositeOperation = 'source-over';
    }

    function dismiss() {
      if (dismissed) return;
      dismissed = true;
      setFading(true);
      window.setTimeout(() => {
        if (!finishedRef.current) {
          finishedRef.current = true;
          onFinished();
        }
      }, FADE_MS);
    }
    dismissRef.current = dismiss;

    function tick(now: number) {
      frame = 0;
      if (document.hidden) return;
      const elapsed = lastTime ? Math.min((now - lastTime) / 1000, 0.064) : 0;
      lastTime = now;
      playhead += elapsed;
      const follow = 1 - Math.exp(-elapsed * 4);
      driftX = mix(driftX, pointerX, follow);
      driftY = mix(driftY, pointerY, follow);
      render();

      if (playhead >= ASSEMBLED && !hintVisible) setHintVisible(true);
      if (playhead >= ASSEMBLED + HOLD_SECONDS && !dismissed) {
        dismiss();
        return;
      }
      frame = requestAnimationFrame(tick);
    }

    function handleClick() {
      if (dismissed) return;
      if (playhead < ASSEMBLED) {
        playhead = ASSEMBLED;
        setHintVisible(true);
        render();
      } else {
        dismiss();
      }
    }

    function handlePointerMove(event: PointerEvent) {
      if (event.pointerType === 'touch' || reducedMotion.matches) return;
      pointerX = (event.clientX / width - 0.5) * 20;
      pointerY = (event.clientY / height - 0.5) * 10;
    }

    canvas.addEventListener('click', handleClick);
    canvas.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('resize', resize);
    resize();

    if (reducedMotion.matches) {
      render();
      hintTimer = window.setTimeout(dismiss, 1400);
    } else {
      frame = requestAnimationFrame(tick);
    }

    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.clearTimeout(hintTimer);
      canvas.removeEventListener('click', handleClick);
      canvas.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('resize', resize);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      className={`fixed inset-0 z-[100] transition-opacity duration-[1100ms] ease-out ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{ background: '#030714' }}
      aria-hidden={fading}
    >
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block" style={{ touchAction: 'manipulation' }} />

      <div
        className="absolute inset-0 pointer-events-none"
        style={{ background: 'radial-gradient(ellipse at 50% 44%, transparent 52%, rgba(2,5,16,0.68) 100%)' }}
      />

      <header
        className="intro-greeting absolute text-center pointer-events-none"
        style={{
          left: 'max(18px, env(safe-area-inset-left))',
          right: 'max(18px, env(safe-area-inset-right))',
          bottom: 'clamp(36px, 6.2vh, 84px)',
        }}
      >
        <h1
          className="font-display italic m-0"
          style={{
            fontWeight: 500,
            fontSize: 'clamp(36px, 5.2vw, 76px)',
            letterSpacing: '0.01em',
            lineHeight: 1.08,
            color: '#f0f8ff',
            textShadow: '0 2px 14px rgba(3, 7, 20, 0.9), 0 0 36px rgba(56, 189, 248, 0.45)',
          }}
        >
          Merry Christmas
        </h1>
        <p
          className="m-0 mt-2"
          style={{
            color: '#bae6fd',
            fontSize: 'clamp(12px, 1.05vw, 15px)',
            letterSpacing: '.26em',
            lineHeight: 1.65,
            textShadow: '0 2px 10px #030714',
          }}
        >
          蓝调星河入梦，愿今夜雪光温柔落于你肩。
        </p>
        <p
          className={`m-0 mt-3 text-[11px] tracking-[.26em] text-sky-200/75 transition-opacity duration-700 ${
            hintVisible ? 'opacity-100 shimmer' : 'opacity-0'
          }`}
        >
          {soundBlocked ? '点击任意处进入并开启音乐' : '点击任意处进入 3D 冰蓝星河圣诞树'}
        </p>
      </header>

      <button
        type="button"
        onClick={() => dismissRef.current()}
        className="absolute top-5 right-5 z-10 px-4 py-1.5 rounded-full border text-xs tracking-widest backdrop-blur-md transition-colors cursor-pointer"
        style={{
          borderColor: 'rgba(147, 213, 255, 0.28)',
          background: 'rgba(5, 11, 28, 0.55)',
          color: 'rgba(224, 242, 254, 0.85)',
        }}
      >
        跳过
      </button>
    </div>
  );
};

export default IntroOverlay;
