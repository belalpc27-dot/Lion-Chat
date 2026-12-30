import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { GRID_COLS, GRID_ROWS, OrbTier } from './SkyThroneConfig.ts';

export interface SkyThroneBurstTarget {
  col: number;
  row: number;
  color: string;
}

export interface SkyThroneLightningTarget {
  col: number;
  row: number;
  tier: OrbTier;
}

export interface SkyThroneOrbTrailTarget {
  col: number;
  row: number;
  tier: OrbTier;
  value: number;
}

export interface SkyThroneVfxHandle {
  burstCells: (targets: SkyThroneBurstTarget[]) => void;
  scatterBurst: (col: number, row: number) => void;
  columnSlam: (col: number, isHeavy?: boolean) => void;
  strikeLightning: (targets: SkyThroneLightningTarget[], durationMs?: number) => void;
  launchOrbTrails: (targets: SkyThroneOrbTrailTarget[]) => void;
  winPopup: (text: string, color?: string, scale?: number) => void;
  bigExplosionCenter: (color?: string) => void;
  coinFountain: (count?: number) => void;
  clear: () => void;
}

type ParticleShape = 'shard' | 'streak' | 'bokeh' | 'dust' | 'star' | 'coin';

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  rot: number;
  vRot: number;
  tumble: number;
  vTumble: number;
  gravity: number;
  drag: number;
  shape: ParticleShape;
};

type Shockwave = {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  lineWidth: number;
  color: string;
  life: number;
  maxLife: number;
};

type BoltSegment = Array<[number, number]>;

type LightningAnim = {
  targetCol: number;
  targetRow: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  color: string;
  coreColor: string;
  mainPts: BoltSegment;
  branches: BoltSegment[];
  arcPts: BoltSegment[];
  life: number;
  maxLife: number;
  seed: number;
};

type OrbProjectile = {
  startX: number;
  startY: number;
  ctrlX: number;
  ctrlY: number;
  endX: number;
  endY: number;
  color: string;
  value: number;
  life: number;
  maxLife: number;
  trail: Array<[number, number]>;
};

type FloatingText = {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
};

type AmbientMote = {
  x: number;
  y: number;
  r: number;
  vy: number;
  driftAmp: number;
  driftSpeed: number;
  alpha: number;
  phase: number;
};

const TIER_COLORS: Record<OrbTier, { glow: string; core: string }> = {
  green: { glow: '#34D399', core: '#ECFDF5' },
  blue: { glow: '#38BDF8', core: '#E0F2FE' },
  purple: { glow: '#C084FC', core: '#F3E8FF' },
  gold: { glow: '#FACC15', core: '#FEF9C3' },
};

const MAX_PARTICLES_NORMAL = 150;
const MAX_PARTICLES_PERF = 64;
const MAX_SHOCKWAVES = 18;
const MAX_LIGHTNINGS = 8;

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return `rgba(${r},${g},${b},${alpha})`;
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r},${g},${b},${alpha})`;
  }
  return `rgba(253,224,71,${alpha})`;
}

/**
 * Generates a realistic midpoint-displaced jagged lightning path ONCE per strike
 * so the bolt holds its ionized channel instead of flickering randomly like static.
 */
function buildFractalPath(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  depth: number,
  spread: number
): BoltSegment {
  if (depth <= 0) {
    return [
      [x1, y1],
      [x2, y2],
    ];
  }
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  // Displace mainly perpendicular to the segment direction for authentic forked arcs
  const nx = -dy / len;
  const ny = dx / len;
  const offset = (Math.random() - 0.5) * 2 * spread;
  const mx = (x1 + x2) * 0.5 + nx * offset;
  const my = (y1 + y2) * 0.5 + ny * offset;
  const left = buildFractalPath(x1, y1, mx, my, depth - 1, spread * 0.52);
  const right = buildFractalPath(mx, my, x2, y2, depth - 1, spread * 0.52);
  return [...left.slice(0, -1), ...right];
}

function strokePath(
  ctx: CanvasRenderingContext2D,
  pts: BoltSegment,
  jitterX = 0,
  jitterY = 0
): void {
  if (pts.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  const lastIdx = pts.length - 1;
  for (let i = 1; i < pts.length; i++) {
    // Keep start & end pinned cleanly while letting mid channel shimmer subtly
    const pin = i === lastIdx ? 0 : Math.sin((i / lastIdx) * Math.PI);
    ctx.lineTo(pts[i][0] + jitterX * pin, pts[i][1] + jitterY * pin);
  }
  ctx.stroke();
}

/**
 * Draws a tapered lightning channel (thicker near sky origin, razor-sharp at impact)
 * using 3 smooth progressive segments so the bolt looks genuinely atmospheric and cinematic.
 */
function strokeTaperedBolt(
  ctx: CanvasRenderingContext2D,
  pts: BoltSegment,
  baseWidth: number,
  jitterX = 0,
  jitterY = 0
): void {
  const n = pts.length;
  if (n < 2) return;
  const bands = 3;
  const step = Math.max(1, Math.floor((n - 1) / bands));
  for (let b = 0; b < bands; b++) {
    const start = b * step;
    const end = b === bands - 1 ? n - 1 : Math.min(n - 1, (b + 1) * step);
    if (end <= start) continue;
    // Taper from 1.25x at sky down to 0.58x at struck cell
    const taper = 1.22 - b * 0.32;
    ctx.lineWidth = Math.max(0.7, baseWidth * taper);
    ctx.beginPath();
    const p0Pin = start === 0 ? 0 : Math.sin((start / (n - 1)) * Math.PI);
    ctx.moveTo(pts[start][0] + jitterX * p0Pin, pts[start][1] + jitterY * p0Pin);
    for (let i = start + 1; i <= end; i++) {
      const pin = i === n - 1 ? 0 : Math.sin((i / (n - 1)) * Math.PI);
      ctx.lineTo(pts[i][0] + jitterX * pin, pts[i][1] + jitterY * pin);
    }
    ctx.stroke();
  }
}

/**
 * Lazily caches tiny 64x64 offscreen radial glow stamps so Canvas2D never
 * allocates createRadialGradient inside the animation loop.
 */
function createGlowSprite(color: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const gctx = c.getContext('2d');
  if (gctx) {
    const grad = gctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.22, hexToRgba(color, 0.92));
    grad.addColorStop(0.55, hexToRgba(color, 0.32));
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, 64, 64);
  }
  return c;
}

function createDustSprite(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 48;
  c.height = 48;
  const gctx = c.getContext('2d');
  if (gctx) {
    const grad = gctx.createRadialGradient(24, 24, 0, 24, 24, 24);
    grad.addColorStop(0, 'rgba(254,243,199,0.75)');
    grad.addColorStop(0.45, 'rgba(245,198,92,0.34)');
    grad.addColorStop(1, 'rgba(245,198,92,0)');
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, 48, 48);
  }
  return c;
}

export const SkyThroneVfxCanvas = forwardRef<
  SkyThroneVfxHandle,
  { isPerformanceMode?: boolean; isFreeSpins?: boolean }
>(({ isPerformanceMode = false, isFreeSpins = false }, ref) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const shockwavesRef = useRef<Shockwave[]>([]);
  const lightningsRef = useRef<LightningAnim[]>([]);
  const projectilesRef = useRef<OrbProjectile[]>([]);
  const textsRef = useRef<FloatingText[]>([]);
  const motesRef = useRef<AmbientMote[]>([]);
  const sizeRef = useRef<{ w: number; h: number }>({ w: 360, h: 320 });
  const glowCacheRef = useRef<Map<string, HTMLCanvasElement>>(new Map());
  const dustSpriteRef = useRef<HTMLCanvasElement | null>(null);
  const perfRef = useRef(isPerformanceMode);
  perfRef.current = isPerformanceMode;
  const fsRef = useRef(isFreeSpins);
  fsRef.current = isFreeSpins;

  const getGlowSprite = (color: string): HTMLCanvasElement => {
    let sp = glowCacheRef.current.get(color);
    if (!sp) {
      if (glowCacheRef.current.size > 16) {
        const firstKey = glowCacheRef.current.keys().next().value;
        if (firstKey) glowCacheRef.current.delete(firstKey);
      }
      sp = createGlowSprite(color);
      glowCacheRef.current.set(color, sp);
    }
    return sp;
  };

  const pushParticle = (p: Particle) => {
    const cap = perfRef.current ? MAX_PARTICLES_PERF : MAX_PARTICLES_NORMAL;
    const arr = particlesRef.current;
    if (arr.length >= cap) {
      // Replace oldest particle instead of growing unboundedly
      arr.shift();
    }
    arr.push(p);
  };

  const pushShockwave = (sw: Shockwave) => {
    const arr = shockwavesRef.current;
    if (arr.length >= MAX_SHOCKWAVES) {
      arr.shift();
    }
    arr.push(sw);
  };

  const getCellCenter = (col: number, row: number): { x: number; y: number } => {
    const { w, h } = sizeRef.current;
    return {
      x: ((col + 0.5) / GRID_COLS) * w,
      y: ((row + 0.5) / GRID_ROWS) * h,
    };
  };

  useImperativeHandle(ref, () => ({
    burstCells(targets) {
      const perf = perfRef.current;
      const cellSize = Math.min(sizeRef.current.w / GRID_COLS, sizeRef.current.h / GRID_ROWS);
      // Scale particle density gracefully when many cells explode simultaneously
      const densityScale = targets.length > 10 ? 0.52 : targets.length > 6 ? 0.72 : 1;
      const mult = (perf ? 0.45 : 1) * densityScale;

      for (const t of targets) {
        const { x, y } = getCellCenter(t.col, t.row);
        pushShockwave({
          x,
          y,
          radius: 4,
          maxRadius: cellSize * 0.9,
          lineWidth: 4,
          color: t.color,
          life: 0,
          maxLife: 0.34,
        });

        // Soft glowing core flash stamp via short-lived bokeh
        pushParticle({
          x,
          y,
          vx: 0,
          vy: 0,
          size: cellSize * 0.95,
          color: t.color,
          alpha: 0.95,
          life: 0,
          maxLife: 0.22,
          rot: 0,
          vRot: 0,
          tumble: 0,
          vTumble: 0,
          gravity: 0,
          drag: 1,
          shape: 'bokeh',
        });

        // Tumbling 3D crystal shards
        const shardCount = Math.max(2, Math.round(6 * mult));
        for (let i = 0; i < shardCount; i++) {
          const ang = (Math.PI * 2 * i) / shardCount + (Math.random() - 0.5) * 0.5;
          const spd = 85 + Math.random() * 175;
          pushParticle({
            x,
            y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 52,
            size: 5 + Math.random() * 5.5,
            color: i % 3 === 0 ? '#FFFBEB' : t.color,
            alpha: 1,
            life: 0,
            maxLife: 0.45 + Math.random() * 0.26,
            rot: Math.random() * Math.PI * 2,
            vRot: (Math.random() - 0.5) * 12,
            tumble: Math.random() * Math.PI,
            vTumble: 8 + Math.random() * 10,
            gravity: 400,
            drag: 0.965,
            shape: 'shard',
          });
        }

        // Velocity-aligned plasma sparks (motion blur feel)
        const sparkCount = Math.max(2, Math.round(5 * mult));
        for (let i = 0; i < sparkCount; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 120 + Math.random() * 230;
          pushParticle({
            x,
            y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 20,
            size: 2.2 + Math.random() * 2.2,
            color: i % 2 === 0 ? '#FEF08A' : t.color,
            alpha: 1,
            life: 0,
            maxLife: 0.28 + Math.random() * 0.2,
            rot: 0,
            vRot: 0,
            tumble: 0,
            vTumble: 0,
            gravity: 190,
            drag: 0.935,
            shape: 'streak',
          });
        }
      }
    },

    scatterBurst(col, row) {
      const { x, y } = getCellCenter(col, row);
      const cellSize = Math.min(sizeRef.current.w / GRID_COLS, sizeRef.current.h / GRID_ROWS);
      pushShockwave({
        x,
        y,
        radius: 6,
        maxRadius: cellSize * 1.55,
        lineWidth: 5,
        color: '#FDE047',
        life: 0,
        maxLife: 0.52,
      });
      pushShockwave({
        x,
        y,
        radius: 3,
        maxRadius: cellSize * 1.05,
        lineWidth: 3,
        color: '#FFFBEB',
        life: 0,
        maxLife: 0.34,
      });
      pushParticle({
        x,
        y,
        vx: 0,
        vy: 0,
        size: cellSize * 1.65,
        color: '#FDE047',
        alpha: 0.9,
        life: 0,
        maxLife: 0.36,
        rot: 0,
        vRot: 0,
        tumble: 0,
        vTumble: 0,
        gravity: 0,
        drag: 1,
        shape: 'bokeh',
      });
      const n = perfRef.current ? 8 : 16;
      for (let i = 0; i < n; i++) {
        const ang = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.16;
        const spd = 85 + Math.random() * 140;
        pushParticle({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: 3.2 + Math.random() * 3.8,
          color: i % 2 === 0 ? '#FEF08A' : '#FFFFFF',
          alpha: 1,
          life: 0,
          maxLife: 0.48 + Math.random() * 0.24,
          rot: Math.random() * Math.PI,
          vRot: (Math.random() - 0.5) * 6,
          tumble: 0,
          vTumble: 0,
          gravity: 30,
          drag: 0.94,
          shape: i % 3 === 0 ? 'streak' : 'star',
        });
      }
    },

    columnSlam(col, isHeavy = false) {
      if (perfRef.current && !isHeavy) return;
      const { w, h } = sizeRef.current;
      const colW = w / GRID_COLS;
      const baseX = (col + 0.5) * colW;
      const baseY = h - 4;
      const dustCount = isHeavy ? 6 : 3;
      for (let i = 0; i < dustCount; i++) {
        pushParticle({
          x: baseX + (Math.random() - 0.5) * colW * 0.78,
          y: baseY,
          vx: (Math.random() - 0.5) * (isHeavy ? 95 : 52),
          vy: -(22 + Math.random() * (isHeavy ? 54 : 30)),
          size: isHeavy ? 18 + Math.random() * 14 : 12 + Math.random() * 9,
          color: '#FEF3C7',
          alpha: isHeavy ? 0.65 : 0.42,
          life: 0,
          maxLife: 0.36 + Math.random() * 0.22,
          rot: 0,
          vRot: 0,
          tumble: 0,
          vTumble: 0,
          gravity: -15,
          drag: 0.92,
          shape: 'dust',
        });
      }
      if (isHeavy) {
        for (let i = 0; i < 5; i++) {
          pushParticle({
            x: baseX + (Math.random() - 0.5) * colW * 0.7,
            y: baseY,
            vx: (Math.random() - 0.5) * 145,
            vy: -(60 + Math.random() * 95),
            size: 2.2 + Math.random() * 2.2,
            color: '#FDE047',
            alpha: 0.95,
            life: 0,
            maxLife: 0.32 + Math.random() * 0.2,
            rot: 0,
            vRot: 0,
            tumble: 0,
            vTumble: 0,
            gravity: 260,
            drag: 0.95,
            shape: 'streak',
          });
        }
      }
    },

    strikeLightning(targets, durationMs = 660) {
      const { w, h } = sizeRef.current;
      const dur = Math.max(0.45, durationMs / 1000);
      const originX = w * 0.5;
      const originY = -20;

      for (let i = 0; i < targets.length; i++) {
        if (lightningsRef.current.length >= MAX_LIGHTNINGS) {
          lightningsRef.current.shift();
        }
        const t = targets[i];
        const pal = TIER_COLORS[t.tier] || TIER_COLORS.gold;
        const { x: endX, y: endY } = getCellCenter(t.col, t.row);
        const startX = originX + (Math.random() - 0.5) * 18;
        const startY = originY;

        // Pre-compute main jagged bolt channel ONCE (authentic physical path)
        const mainPts = buildFractalPath(startX, startY, endX, endY, 4, Math.min(34, w * 0.095));

        // 2–3 realistic angled side forks branching from upper/mid nodes
        const branches: BoltSegment[] = [];
        const branchCount = perfRef.current ? 1 : 3;
        for (let b = 0; b < branchCount; b++) {
          const anchorRatio = 0.22 + b * 0.22 + (Math.random() - 0.5) * 0.08;
          const idx = Math.max(1, Math.min(mainPts.length - 3, Math.floor(anchorRatio * mainPts.length)));
          const anchor = mainPts[idx];
          if (anchor) {
            const side = b % 2 === 0 ? 1 : -1;
            const bx = anchor[0] + side * (26 + Math.random() * 48);
            const by = Math.min(h - 6, anchor[1] + 28 + Math.random() * 58);
            branches.push(buildFractalPath(anchor[0], anchor[1], bx, by, 3, 14));
          }
        }

        // Small crackling crown arcs hugging the impact cell
        const arcPts: BoltSegment[] = [];
        const arcCount = perfRef.current ? 1 : 3;
        for (let a = 0; a < arcCount; a++) {
          const a0 = Math.random() * Math.PI * 2;
          const r = 18 + Math.random() * 20;
          const sx = endX + Math.cos(a0) * 6;
          const sy = endY + Math.sin(a0) * 6;
          const ex = endX + Math.cos(a0 + (Math.random() - 0.5) * 0.9) * r;
          const ey = endY + Math.sin(a0 + (Math.random() - 0.5) * 0.9) * r;
          arcPts.push(buildFractalPath(sx, sy, ex, ey, 2, 7));
        }

        lightningsRef.current.push({
          targetCol: t.col,
          targetRow: t.row,
          startX,
          startY,
          endX,
          endY,
          color: pal.glow,
          coreColor: pal.core,
          mainPts,
          branches,
          arcPts,
          life: 0,
          maxLife: dur,
          seed: Math.random() * 100,
        });

        // Electric ground shockwave rings
        pushShockwave({
          x: endX,
          y: endY,
          radius: 4,
          maxRadius: Math.min(w, h) * 0.28,
          lineWidth: 5.5,
          color: pal.glow,
          life: 0,
          maxLife: 0.44,
        });
        pushShockwave({
          x: endX,
          y: endY,
          radius: 2,
          maxRadius: Math.min(w, h) * 0.17,
          lineWidth: 2.5,
          color: '#FFFFFF',
          life: 0,
          maxLife: 0.28,
        });

        // Impact plasma burst flash
        pushParticle({
          x: endX,
          y: endY,
          vx: 0,
          vy: 0,
          size: 86,
          color: pal.glow,
          alpha: 1,
          life: 0,
          maxLife: 0.3,
          rot: 0,
          vRot: 0,
          tumble: 0,
          vTumble: 0,
          gravity: 0,
          drag: 1,
          shape: 'bokeh',
        });

        // Velocity-aligned electric sparks radiating from impact
        const sparkCount = perfRef.current ? 8 : 16;
        for (let s = 0; s < sparkCount; s++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 125 + Math.random() * 265;
          pushParticle({
            x: endX,
            y: endY,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 35,
            size: 2.2 + Math.random() * 2.4,
            color: s % 3 === 0 ? '#FFFFFF' : pal.glow,
            alpha: 1,
            life: 0,
            maxLife: 0.3 + Math.random() * 0.24,
            rot: 0,
            vRot: 0,
            tumble: 0,
            vTumble: 0,
            gravity: 240,
            drag: 0.94,
            shape: s % 4 === 0 ? 'star' : 'streak',
          });
        }
      }
    },

    launchOrbTrails(targets) {
      const { w, h } = sizeRef.current;
      const endX = w * 0.5;
      const endY = h * 0.45;
      for (const t of targets) {
        const pal = TIER_COLORS[t.tier] || TIER_COLORS.gold;
        const { x, y } = getCellCenter(t.col, t.row);
        projectilesRef.current.push({
          startX: x,
          startY: y,
          ctrlX: (x + endX) * 0.5 + (x < endX ? -48 : 48),
          ctrlY: Math.min(y, endY) - 62,
          endX,
          endY,
          color: pal.glow,
          value: t.value,
          life: 0,
          maxLife: 0.44,
          trail: [[x, y]],
        });
      }
    },

    winPopup(text, color = '#FEF08A', scale = 1) {
      const { w, h } = sizeRef.current;
      textsRef.current.push({
        x: w * 0.5,
        y: h * 0.48,
        vy: -44,
        text,
        color,
        life: 0,
        maxLife: 1.05,
        scale,
      });
    },

    bigExplosionCenter(color = '#FDE047') {
      const { w, h } = sizeRef.current;
      const x = w * 0.5;
      const y = h * 0.45;
      pushShockwave({
        x,
        y,
        radius: 10,
        maxRadius: Math.max(w, h) * 0.54,
        lineWidth: 7.5,
        color,
        life: 0,
        maxLife: 0.54,
      });
      pushShockwave({
        x,
        y,
        radius: 5,
        maxRadius: Math.max(w, h) * 0.34,
        lineWidth: 3.5,
        color: '#FFFFFF',
        life: 0,
        maxLife: 0.34,
      });
      pushParticle({
        x,
        y,
        vx: 0,
        vy: 0,
        size: Math.min(w, h) * 0.58,
        color,
        alpha: 0.9,
        life: 0,
        maxLife: 0.38,
        rot: 0,
        vRot: 0,
        tumble: 0,
        vTumble: 0,
        gravity: 0,
        drag: 1,
        shape: 'bokeh',
      });

      const n = perfRef.current ? 14 : 26;
      for (let i = 0; i < n; i++) {
        const ang = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.25;
        const spd = 115 + Math.random() * 245;
        const isShard = i % 3 === 1;
        pushParticle({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 35,
          size: isShard ? 5 + Math.random() * 5 : 2.5 + Math.random() * 2.8,
          color: i % 3 === 0 ? '#FFFBEB' : i % 2 === 0 ? color : '#F59E0B',
          alpha: 1,
          life: 0,
          maxLife: 0.5 + Math.random() * 0.34,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 10,
          tumble: Math.random() * Math.PI,
          vTumble: 9 + Math.random() * 8,
          gravity: isShard ? 340 : 140,
          drag: 0.955,
          shape: isShard ? 'shard' : i % 2 === 0 ? 'streak' : 'star',
        });
      }
    },

    coinFountain(count = 20) {
      const { w, h } = sizeRef.current;
      const n = perfRef.current ? Math.min(10, count) : Math.min(28, count);
      const originX = w * 0.5;
      const originY = h * 0.72;
      for (let i = 0; i < n; i++) {
        const spread = (Math.random() - 0.5) * 280;
        const up = -(210 + Math.random() * 210);
        pushParticle({
          x: originX + (Math.random() - 0.5) * 44,
          y: originY,
          vx: spread,
          vy: up,
          size: 7.5 + Math.random() * 4.5,
          color: i % 4 === 0 ? '#FEF9C3' : '#FACC15',
          alpha: 1,
          life: 0,
          maxLife: 0.95 + Math.random() * 0.55,
          rot: Math.random() * Math.PI,
          vRot: (Math.random() - 0.5) * 4,
          tumble: Math.random() * Math.PI * 2,
          vTumble: 8 + Math.random() * 9,
          gravity: 480,
          drag: 0.992,
          shape: 'coin',
        });
      }
    },

    clear() {
      particlesRef.current = [];
      shockwavesRef.current = [];
      lightningsRef.current = [];
      projectilesRef.current = [];
      textsRef.current = [];
    },
  }));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const isNative = document.documentElement.classList.contains('is-native-webview');
    dustSpriteRef.current = createDustSprite();

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      const w = Math.max(120, rect.width);
      const h = Math.max(120, rect.height);
      const dpr = Math.min(isNative ? 1.5 : 2, window.devicePixelRatio || 1);
      sizeRef.current = { w, h };
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    // Pre-warm common glow stamps so first strike has zero stutter
    getGlowSprite('#FDE047');
    getGlowSprite('#FACC15');
    getGlowSprite('#38BDF8');
    getGlowSprite('#C084FC');
    getGlowSprite('#34D399');

    // Subtle sunlit golden temple dust motes
    motesRef.current = Array.from({ length: 14 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 4 + Math.random() * 6,
      vy: 0.016 + Math.random() * 0.026,
      driftAmp: 0.008 + Math.random() * 0.014,
      driftSpeed: 0.7 + Math.random() * 0.8,
      alpha: 0.14 + Math.random() * 0.28,
      phase: Math.random() * Math.PI * 2,
    }));

    let rafId = 0;
    let lastTs = performance.now();
    let lastIdleDrawAt = 0;
    let isHidden = typeof document !== 'undefined' ? document.hidden : false;
    const goldDustStamp = getGlowSprite('#FEF08A');
    const popupGradCache = new Map<string, CanvasGradient>();

    const getPopupGradient = (color: string) => {
      let grad = popupGradCache.get(color);
      if (!grad) {
        grad = ctx.createLinearGradient(0, -15, 0, 15);
        grad.addColorStop(0, '#FFFFFF');
        grad.addColorStop(0.28, '#FEF08A');
        grad.addColorStop(0.62, color);
        grad.addColorStop(1, '#B45309');
        popupGradCache.set(color, grad);
      }
      return grad;
    };

    const frame = (ts: number) => {
      if (isHidden) {
        rafId = 0;
        return;
      }

      const hasActiveFx =
        particlesRef.current.length > 0 ||
        shockwavesRef.current.length > 0 ||
        lightningsRef.current.length > 0 ||
        projectilesRef.current.length > 0 ||
        textsRef.current.length > 0;

      // When completely idle (ambient dust motes only), pace smoothly at ~30fps
      // and snap immediately back to full 60fps whenever any VFX is active.
      if (!hasActiveFx && ts - lastIdleDrawAt < 32) {
        rafId = requestAnimationFrame(frame);
        return;
      }
      lastIdleDrawAt = ts;

      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      const { w, h } = sizeRef.current;

      ctx.clearRect(0, 0, w, h);

      // 1. Soft ambient sunlit golden dust motes (skipped in performance mode when idle)
      if (!perfRef.current) {
        const speedMult = fsRef.current ? 1.85 : 1;
        const alphaMult = fsRef.current ? 1.35 : 0.9;
        ctx.save();
        for (const m of motesRef.current) {
          m.y -= m.vy * dt * speedMult;
          const xOffset = Math.sin(ts * 0.001 * m.driftSpeed + m.phase) * m.driftAmp;
          if (m.y < -0.06) {
            m.y = 1.06;
            m.x = Math.random();
          }
          const twinkle = 0.55 + 0.45 * Math.sin(ts * 0.0022 + m.phase);
          ctx.globalAlpha = Math.min(0.8, m.alpha * alphaMult * twinkle);
          const sz = m.r * 2;
          ctx.drawImage(goldDustStamp, (m.x + xOffset) * w - m.r, m.y * h - m.r, sz, sz);
        }
        ctx.restore();
      }

      if (!hasActiveFx) {
        rafId = requestAnimationFrame(frame);
        return;
      }

      // 2. Additive Luminous VFX Layer
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // Feathered luminous shockwaves
      shockwavesRef.current = shockwavesRef.current.filter((sw) => {
        sw.life += dt;
        if (sw.life >= sw.maxLife) return false;
        const p = sw.life / sw.maxLife;
        const ease = 1 - Math.pow(1 - p, 3);
        const r = sw.radius + (sw.maxRadius - sw.radius) * ease;
        const fade = Math.pow(1 - p, 1.35);

        // Soft outer halo ring
        ctx.strokeStyle = sw.color;
        ctx.globalAlpha = fade * 0.34;
        ctx.lineWidth = Math.max(1.5, sw.lineWidth * (2.6 - p * 1.4));
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, r, 0, Math.PI * 2);
        ctx.stroke();

        // Crisp luminous leading edge
        ctx.strokeStyle = '#FFFBEB';
        ctx.globalAlpha = fade * 0.85;
        ctx.lineWidth = Math.max(0.8, sw.lineWidth * 0.55 * (1 - p * 0.65));
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, r, 0, Math.PI * 2);
        ctx.stroke();
        return true;
      });

      // Authentic persistent-channel celestial lightning with double return-stroke flash
      lightningsRef.current = lightningsRef.current.filter((ln) => {
        ln.life += dt;
        if (ln.life >= ln.maxLife) return false;
        const p = ln.life / ln.maxLife;

        // Realistic double return-stroke brightness envelope
        let env: number;
        if (p < 0.08) {
          env = 0.65 + (p / 0.08) * 0.35;
        } else if (p < 0.16) {
          env = 1.0 - ((p - 0.08) / 0.08) * 0.58;
        } else if (p < 0.27) {
          env = 0.42 + ((p - 0.16) / 0.11) * 0.55;
        } else {
          env = 0.97 * Math.pow(1 - (p - 0.27) / 0.73, 1.7);
        }

        // Tiny subtle ionization shimmer (max ±1.8px) instead of chaotic random path replacement
        const jx = Math.sin(ts * 0.085 + ln.seed) * 1.8;
        const jy = Math.cos(ts * 0.072 + ln.seed * 1.3) * 1.2;

        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Main bolt: wide atmospheric bloom -> tapered colored plasma -> pure white ionized core
        const fadeW = 1 - p * 0.38;
        ctx.globalAlpha = env * 0.28;
        ctx.strokeStyle = ln.color;
        strokeTaperedBolt(ctx, ln.mainPts, 19 * fadeW, jx, jy);

        ctx.globalAlpha = env * 0.86;
        ctx.strokeStyle = ln.color;
        strokeTaperedBolt(ctx, ln.mainPts, 6.4 * fadeW, jx, jy);

        ctx.globalAlpha = env;
        ctx.strokeStyle = ln.coreColor;
        strokeTaperedBolt(ctx, ln.mainPts, 2.3 * fadeW, jx, jy);

        // Secondary crisp forked branches
        for (let b = 0; b < ln.branches.length; b++) {
          const br = ln.branches[b];
          ctx.globalAlpha = env * 0.44;
          ctx.strokeStyle = ln.color;
          ctx.lineWidth = 3.0 * fadeW;
          strokePath(ctx, br, jx * 0.65, jy * 0.65);

          ctx.globalAlpha = env * 0.88;
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.1 * fadeW;
          strokePath(ctx, br, jx * 0.65, jy * 0.65);
        }

        // Crackling impact crown arcs
        for (let a = 0; a < ln.arcPts.length; a++) {
          ctx.globalAlpha = env * 0.78;
          ctx.strokeStyle = ln.coreColor;
          ctx.lineWidth = 1.5;
          strokePath(ctx, ln.arcPts[a], -jx, jy);
        }

        // Pre-rendered corona glow stamps at origin crown & struck target cell
        const glowStamp = getGlowSprite(ln.color);
        const endSize = (104 + Math.sin(ts * 0.055 + ln.seed) * 12) * (1 - p * 0.32);
        ctx.globalAlpha = env * 0.96;
        ctx.drawImage(glowStamp, ln.endX - endSize * 0.5, ln.endY - endSize * 0.5, endSize, endSize);

        // Sharp inner white-hot impact flash diamond on first 30% of strike
        if (p < 0.32) {
          const starScale = (1 - p / 0.32) * 26;
          ctx.globalAlpha = env * (1 - p / 0.32);
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.moveTo(ln.endX, ln.endY - starScale * 1.45);
          ctx.lineTo(ln.endX + starScale * 0.22, ln.endY - starScale * 0.22);
          ctx.lineTo(ln.endX + starScale * 1.45, ln.endY);
          ctx.lineTo(ln.endX + starScale * 0.22, ln.endY + starScale * 0.22);
          ctx.lineTo(ln.endX, ln.endY + starScale * 1.45);
          ctx.lineTo(ln.endX - starScale * 0.22, ln.endY + starScale * 0.22);
          ctx.lineTo(ln.endX - starScale * 1.45, ln.endY);
          ctx.lineTo(ln.endX - starScale * 0.22, ln.endY - starScale * 0.22);
          ctx.closePath();
          ctx.fill();
        }

        const topSize = 78 * (1 - p * 0.42);
        ctx.globalAlpha = env * 0.68;
        ctx.drawImage(glowStamp, ln.startX - topSize * 0.5, Math.max(-20, ln.startY) - topSize * 0.3, topSize, topSize);

        return true;
      });

      // Flying multiplier comet orbs with smooth tapered luminous ribbon trails
      projectilesRef.current = projectilesRef.current.filter((pr) => {
        pr.life += dt;
        if (pr.life >= pr.maxLife) {
          pushShockwave({
            x: pr.endX,
            y: pr.endY,
            radius: 4,
            maxRadius: 68,
            lineWidth: 5,
            color: pr.color,
            life: 0,
            maxLife: 0.34,
          });
          pushParticle({
            x: pr.endX,
            y: pr.endY,
            vx: 0,
            vy: 0,
            size: 72,
            color: pr.color,
            alpha: 0.95,
            life: 0,
            maxLife: 0.28,
            rot: 0,
            vRot: 0,
            tumble: 0,
            vTumble: 0,
            gravity: 0,
            drag: 1,
            shape: 'bokeh',
          });
          return false;
        }
        const t = pr.life / pr.maxLife;
        const ease = t * t * (3 - 2 * t);
        const inv = 1 - ease;
        const x = inv * inv * pr.startX + 2 * inv * ease * pr.ctrlX + ease * ease * pr.endX;
        const y = inv * inv * pr.startY + 2 * inv * ease * pr.ctrlY + ease * ease * pr.endY;

        pr.trail.push([x, y]);
        if (pr.trail.length > 10) pr.trail.shift();

        // Tapered glowing comet ribbon (zero extra particle allocations!)
        ctx.lineCap = 'round';
        for (let i = 1; i < pr.trail.length; i++) {
          const frac = i / pr.trail.length;
          ctx.strokeStyle = pr.color;
          ctx.globalAlpha = frac * 0.72;
          ctx.lineWidth = frac * 9;
          ctx.beginPath();
          ctx.moveTo(pr.trail[i - 1][0], pr.trail[i - 1][1]);
          ctx.lineTo(pr.trail[i][0], pr.trail[i][1]);
          ctx.stroke();

          ctx.strokeStyle = '#FFFFFF';
          ctx.globalAlpha = frac * 0.85;
          ctx.lineWidth = frac * 3.2;
          ctx.stroke();
        }

        // Glowing comet head via pre-rendered sprite stamp
        const glowStamp = getGlowSprite(pr.color);
        ctx.globalAlpha = 1;
        ctx.drawImage(glowStamp, x - 34, y - 34, 68, 68);

        // Crisp glowing multiplier value riding the comet orb
        if (pr.value > 0) {
          ctx.save();
          ctx.globalCompositeOperation = 'source-over';
          ctx.font = '900 13px system-ui, -apple-system, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.lineWidth = 3.2;
          ctx.lineJoin = 'round';
          ctx.strokeStyle = 'rgba(20, 6, 36, 0.95)';
          ctx.strokeText(`${pr.value}x`, x, y);
          ctx.fillStyle = '#FFFFFF';
          ctx.fillText(`${pr.value}x`, x, y);
          ctx.restore();
        }
        return true;
      });

      // Additive particles (streaks, bokeh, stars, shards)
      const normalCoins: Particle[] = [];
      const normalDust: Particle[] = [];

      particlesRef.current = particlesRef.current.filter((p) => {
        p.life += dt;
        if (p.life >= p.maxLife) return false;
        const ratio = p.life / p.maxLife;
        p.vy += p.gravity * dt;
        const dragStep = Math.pow(p.drag, dt * 60);
        p.vx *= dragStep;
        p.vy *= dragStep;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vRot * dt;
        p.tumble += p.vTumble * dt;

        if (p.shape === 'coin') {
          normalCoins.push(p);
          return true;
        }
        if (p.shape === 'dust') {
          normalDust.push(p);
          return true;
        }

        const alpha = (1 - Math.pow(ratio, 1.45)) * p.alpha;
        if (alpha <= 0.01) return true;

        if (p.shape === 'bokeh') {
          const sp = getGlowSprite(p.color);
          const sz = p.size * (0.72 + ratio * 0.52);
          ctx.globalAlpha = Math.max(0, alpha);
          ctx.drawImage(sp, p.x - sz * 0.5, p.y - sz * 0.5, sz, sz);
        } else if (p.shape === 'streak') {
          const spd = Math.hypot(p.vx, p.vy);
          const ang = Math.atan2(p.vy, p.vx);
          const len = Math.max(p.size * 2.4, Math.min(26, spd * 0.068));
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(ang);
          ctx.globalAlpha = Math.max(0, alpha);
          ctx.strokeStyle = p.color;
          ctx.lineWidth = p.size * (1 - ratio * 0.35);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-len, 0);
          ctx.lineTo(len * 0.3, 0);
          ctx.stroke();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = Math.max(0.8, p.size * 0.45 * (1 - ratio * 0.4));
          ctx.beginPath();
          ctx.moveTo(-len * 0.55, 0);
          ctx.lineTo(len * 0.3, 0);
          ctx.stroke();
          ctx.restore();
        } else if (p.shape === 'shard') {
          const s = p.size * (1 - ratio * 0.25);
          const flip = Math.max(0.22, Math.abs(Math.cos(p.tumble)));
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.scale(flip, 1);
          ctx.globalAlpha = Math.max(0, alpha);
          // Colored crystalline facet
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.moveTo(0, -s * 1.15);
          ctx.lineTo(s * 0.68, -s * 0.1);
          ctx.lineTo(s * 0.18, s * 0.95);
          ctx.lineTo(-s * 0.58, s * 0.22);
          ctx.closePath();
          ctx.fill();
          // Bright specular facet highlight
          ctx.fillStyle = 'rgba(255,255,255,0.75)';
          ctx.beginPath();
          ctx.moveTo(0, -s * 1.15);
          ctx.lineTo(s * 0.68, -s * 0.1);
          ctx.lineTo(0, 0);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        } else if (p.shape === 'star') {
          const s = p.size * (1 - ratio * 0.42);
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.globalAlpha = Math.max(0, alpha);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.moveTo(0, -s * 1.8);
          ctx.lineTo(s * 0.28, -s * 0.28);
          ctx.lineTo(s * 1.8, 0);
          ctx.lineTo(s * 0.28, s * 0.28);
          ctx.lineTo(0, s * 1.8);
          ctx.lineTo(-s * 0.28, s * 0.28);
          ctx.lineTo(-s * 1.8, 0);
          ctx.lineTo(-s * 0.28, -s * 0.28);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        return true;
      });

      ctx.restore();

      // 3. Soft translucent marble dust clouds (normal blending)
      const dustStamp = dustSpriteRef.current;
      if (normalDust.length > 0 && dustStamp) {
        ctx.save();
        for (const p of normalDust) {
          const ratio = p.life / p.maxLife;
          const sz = p.size * (0.7 + ratio * 1.05);
          ctx.globalAlpha = Math.max(0, (1 - ratio) * p.alpha);
          ctx.drawImage(dustStamp, p.x - sz * 0.5, p.y - sz * 0.5, sz, sz);
        }
        ctx.restore();
      }

      // 4. Studio-grade 3D extruded tumbling gold coins with embossed diamond crest (normal blending)
      if (normalCoins.length > 0) {
        const coinGlow = getGlowSprite('#FDE047');
        ctx.save();
        for (const p of normalCoins) {
          const ratio = p.life / p.maxLife;
          const alpha = ratio > 0.7 ? (1 - ratio) / 0.3 : 1;
          const cosT = Math.cos(p.tumble);
          const spinScale = Math.max(0.14, Math.abs(cosT));
          const edgeOffset = Math.sin(p.tumble) * (p.size * 0.28);
          const r = p.size;

          ctx.save();
          ctx.globalAlpha = Math.max(0, alpha * 0.26);
          ctx.drawImage(coinGlow, p.x - r * 1.9, p.y - r * 1.9, r * 3.8, r * 3.8);
          ctx.restore();

          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.globalAlpha = Math.max(0, alpha);

          // 3D extruded bronze coin thickness edge
          ctx.fillStyle = '#78350F';
          ctx.beginPath();
          ctx.ellipse(edgeOffset, 0, r * spinScale, r, 0, 0, Math.PI * 2);
          ctx.fill();

          // Warm amber milled rim
          ctx.fillStyle = '#B45309';
          ctx.beginPath();
          ctx.ellipse(edgeOffset * 0.35, 0, r * spinScale, r, 0, 0, Math.PI * 2);
          ctx.fill();

          // Front brushed gold face
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.ellipse(0, 0, r * 0.88 * spinScale, r * 0.88, 0, 0, Math.PI * 2);
          ctx.fill();

          // Recessed inner milled ring & embossed diamond emblem when facing camera
          if (spinScale > 0.35) {
            ctx.save();
            ctx.scale(spinScale, 1);
            ctx.strokeStyle = 'rgba(146, 64, 14, 0.58)';
            ctx.lineWidth = Math.max(0.8, r * 0.11);
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.65, 0, Math.PI * 2);
            ctx.stroke();

            ctx.fillStyle = '#D97706';
            ctx.beginPath();
            ctx.moveTo(0, -r * 0.36);
            ctx.lineTo(r * 0.26, 0);
            ctx.lineTo(0, r * 0.36);
            ctx.lineTo(-r * 0.26, 0);
            ctx.closePath();
            ctx.fill();

            // Specular gleam bar
            ctx.fillStyle = 'rgba(255,255,255,0.78)';
            ctx.beginPath();
            ctx.ellipse(-r * 0.24, -r * 0.28, r * 0.28, r * 0.16, -0.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
          ctx.restore();
        }
        ctx.restore();
      }

      // 5. Luxury Metallic Gilded Floating Payout Popups
      if (textsRef.current.length > 0) {
        const popupGlow = getGlowSprite('#FDE047');
        textsRef.current = textsRef.current.filter((ft) => {
          ft.life += dt;
          if (ft.life >= ft.maxLife) return false;
          const p = ft.life / ft.maxLife;
          ft.y += ft.vy * dt * (1 - p * 0.62);
          // Silky elastic pop-in settle
          const pop =
            p < 0.13
              ? 0.46 + (p / 0.13) * 0.72
              : p < 0.26
              ? 1.18 - ((p - 0.13) / 0.13) * 0.18
              : 1;
          const alpha = p > 0.66 ? 1 - (p - 0.66) / 0.34 : 1;

          ctx.save();
          ctx.globalAlpha = Math.max(0, alpha);
          ctx.translate(ft.x, ft.y);
          ctx.scale(pop * ft.scale, pop * ft.scale);

          // Soft ambient golden flare behind popup
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = Math.max(0, alpha * 0.48 * (1 - p * 0.6));
          ctx.drawImage(popupGlow, -68, -32, 136, 64);
          ctx.restore();

          ctx.font = '800 28px "Outfit", "Plus Jakarta Sans", system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';

          ctx.lineJoin = 'round';

          // Soft elevated drop shadow using crisp offset stroke (avoids costly software shadowBlur on mobile GPUs)
          ctx.lineWidth = 5.4;
          ctx.strokeStyle = 'rgba(18, 4, 32, 0.52)';
          ctx.strokeText(ft.text, 0, 3.5);

          // Thin razor-crisp dark obsidian bevel stroke (replaces clunky thick brown outline)
          ctx.lineWidth = 3.2;
          ctx.strokeStyle = 'rgba(32, 10, 4, 0.94)';
          ctx.strokeText(ft.text, 0, 0);

          // Cached brushed 24K sunlit metallic gradient face
          ctx.fillStyle = getPopupGradient(ft.color);
          ctx.fillText(ft.text, 0, 0);
          ctx.restore();
          return true;
        });
      }

      rafId = requestAnimationFrame(frame);
    };

    const onVisibilityChange = () => {
      isHidden = document.hidden;
      if (isHidden) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (!rafId) {
        lastTs = performance.now();
        lastIdleDrawAt = 0;
        rafId = requestAnimationFrame(frame);
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    if (!isHidden) {
      rafId = requestAnimationFrame(frame);
    }
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      ro.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-30 w-full h-full"
    />
  );
});

SkyThroneVfxCanvas.displayName = 'SkyThroneVfxCanvas';
