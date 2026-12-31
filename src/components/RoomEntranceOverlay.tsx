import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import SVGA from 'svgaplayerweb';
import { Crown, Sparkles } from 'lucide-react';
import { getStoreEntranceById, EntranceMotionScene, StoreEntranceItem } from '../data/storeCatalog.ts';
import { VIP_TIERS } from '../data/vipCatalog.ts';
import { AvatarWithFrame } from './AvatarWithFrame.tsx';
import { playGiftSceneSound, playAudioEffectUrl } from '../utils/giftSounds.ts';
import { ensureSvgaZipGlobals } from '../utils/svgaZipPolyfill.ts';
import { EntranceVideoCanvas, DEFAULT_VIDEO_EFFECT } from './EntranceVideoCanvas.tsx';
import { AlphaVideoCanvas } from './AlphaVideoCanvas.tsx';
import { configureSharpSvgaResize } from '../utils/svgaHighDpi.ts';
import { FullScreenEdgeVeil, SOFT_STAGE_EDGE_MASK, useIsPortraitViewport } from './FullScreenEdgeVeil.tsx';
import { useAppI18n } from '../utils/i18n.tsx';

ensureSvgaZipGlobals();

export interface ActiveRoomEntrance {
  id: string;
  entranceId: string;
  userId: number | string;
  userName: string;
  userAvatar?: string;
  equippedFrameId?: string | null;
  userLevel?: number;
}

interface RoomEntranceOverlayProps {
  entrance: ActiveRoomEntrance | null;
  customEntrances?: StoreEntranceItem[];
  previewItem?: StoreEntranceItem | null;
  zIndexClass?: string;
  onPlaybackStarted?: (durationMs: number) => void;
  onPlaybackFinished?: () => void;
}

const MAX_ENTRANCE_SVGA_CACHE = 10;
const MAX_ENTRANCE_SPRITE_CACHE = 24;
const entranceSvgaCache = new Map<string, any>();
const spriteImageCache = new Map<string, Promise<HTMLImageElement>>();

function setBoundedCache<T>(map: Map<string, T>, key: string, value: T, limit: number): void {
  if (map.has(key)) {
    map.delete(key);
  } else if (map.size >= limit) {
    const oldest = map.keys().next().value;
    if (oldest !== undefined) map.delete(oldest);
  }
  map.set(key, value);
}

function loadCachedImage(url: string): Promise<HTMLImageElement> {
  const existing = spriteImageCache.get(url);
  if (existing) {
    spriteImageCache.delete(url);
    spriteImageCache.set(url, existing);
    return existing;
  }
  const p = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load entrance image ${url}`));
    img.src = url;
  });
  setBoundedCache(spriteImageCache, url, p, MAX_ENTRANCE_SPRITE_CACHE);
  return p;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

interface MeshPoint {
  x: number;
  y: number;
  sx: number;
  sy: number;
}

/**
 * 60fps 2D Anatomical Triangle-Mesh Deformation Renderer.
 * Allows organic jaw-opening, breathing, wing-flapping, spine undulation, and mane billowing
 * directly on transparent PNG cutouts with 0.7px centroid expansion to eliminate triangle seams.
 */
function drawDeformedSpriteMesh(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cx: number,
  cy: number,
  drawW: number,
  drawH: number,
  cols: number,
  rows: number,
  warpFn: (u: number, v: number) => { dx: number; dy: number },
  flipX = false
) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;

  const grid: MeshPoint[][] = [];
  for (let r = 0; r <= rows; r++) {
    const rowPts: MeshPoint[] = [];
    const v = r / rows;
    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      const w = warpFn(u, v);
      const localX = ((flipX ? 1 - u : u) - 0.5) * drawW + (flipX ? -w.dx : w.dx);
      const localY = (v - 0.5) * drawH + w.dy;
      rowPts.push({
        x: cx + localX,
        y: cy + localY,
        sx: u * iw,
        sy: v * ih,
      });
    }
    grid.push(rowPts);
  }

  const drawTri = (p0: MeshPoint, p1: MeshPoint, p2: MeshPoint) => {
    const gx = (p0.x + p1.x + p2.x) / 3;
    const gy = (p0.y + p1.y + p2.y) / 3;
    const expand = (p: MeshPoint) => {
      const vx = p.x - gx;
      const vy = p.y - gy;
      const len = Math.hypot(vx, vy) || 1;
      return { x: p.x + (vx / len) * 0.72, y: p.y + (vy / len) * 0.72 };
    };
    const e0 = expand(p0);
    const e1 = expand(p1);
    const e2 = expand(p2);

    const du1 = p1.sx - p0.sx;
    const dv1 = p1.sy - p0.sy;
    const du2 = p2.sx - p0.sx;
    const dv2 = p2.sy - p0.sy;
    const det = du1 * dv2 - du2 * dv1;
    if (Math.abs(det) < 1e-6) return;

    const dx1 = p1.x - p0.x;
    const dy1 = p1.y - p0.y;
    const dx2 = p2.x - p0.x;
    const dy2 = p2.y - p0.y;

    const a = (dx1 * dv2 - dx2 * dv1) / det;
    const b = (dy1 * dv2 - dy2 * dv1) / det;
    const c = (du1 * dx2 - du2 * dx1) / det;
    const d = (du1 * dy2 - du2 * dy1) / det;
    const tx = p0.x - a * p0.sx - c * p0.sy;
    const ty = p0.y - b * p0.sx - d * p0.sy;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(e0.x, e0.y);
    ctx.lineTo(e1.x, e1.y);
    ctx.lineTo(e2.x, e2.y);
    ctx.closePath();
    ctx.clip();
    ctx.transform(a, b, c, d, tx, ty);
    ctx.drawImage(img, 0, 0);
    ctx.restore();
  };

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const p00 = grid[r][c];
      const p10 = grid[r][c + 1];
      const p01 = grid[r + 1][c];
      const p11 = grid[r + 1][c + 1];
      drawTri(p00, p10, p11);
      drawTri(p00, p11, p01);
    }
  }
}

/**
 * Renders rotating perspective wheel-spoke motion strictly clipped INSIDE the vehicle's actual rim ellipse.
 * Zero floating or misaligned wheel sprites outside fenders!
 */
function drawPerspectiveWheelSpin(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  rx: number,
  ry: number,
  tiltRad: number,
  spinAngle: number,
  rimColor: string,
  spokeCount = 7
) {
  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.rotate(tiltRad);
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.clip();

  ctx.globalCompositeOperation = 'lighter';
  // High-speed rim motion sheen
  for (let i = 0; i < spokeCount; i++) {
    const ang = spinAngle + (i * Math.PI * 2) / spokeCount;
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);
    const ex = cosA * rx * 0.94;
    const ey = sinA * ry * 0.94;

    const grad = ctx.createLinearGradient(0, 0, ex, ey);
    grad.addColorStop(0, 'rgba(255,255,255,0.42)');
    grad.addColorStop(0.5, rimColor);
    grad.addColorStop(1, 'rgba(255,255,255,0)');

    ctx.strokeStyle = grad;
    ctx.lineWidth = Math.max(1.8, rx * 0.14);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(ex, ey);
    ctx.stroke();
  }

  // Rim circular blur ring
  ctx.strokeStyle = rimColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 0.78, ry * 0.78, 0, spinAngle, spinAngle + Math.PI * 1.15);
  ctx.stroke();
  ctx.restore();
}

function drawHeadlightCone(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dirAngle: number,
  length: number,
  spread: number,
  colorInner: string,
  colorOuter: string,
  intensity: number
) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = intensity;

  const endX = x + Math.cos(dirAngle) * length;
  const endY = y + Math.sin(dirAngle) * length;
  const grad = ctx.createLinearGradient(x, y, endX, endY);
  grad.addColorStop(0, colorInner);
  grad.addColorStop(0.45, colorOuter);
  grad.addColorStop(1, 'rgba(0,0,0,0)');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(
    x + Math.cos(dirAngle - spread) * length,
    y + Math.sin(dirAngle - spread) * length
  );
  ctx.lineTo(
    x + Math.cos(dirAngle + spread) * length,
    y + Math.sin(dirAngle + spread) * length
  );
  ctx.closePath();
  ctx.fill();

  // Bright bulb flare core
  const flare = ctx.createRadialGradient(x, y, 1, x, y, 22);
  flare.addColorStop(0, 'rgba(255,255,255,0.92)');
  flare.addColorStop(0.35, colorInner);
  flare.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = flare;
  ctx.beginPath();
  ctx.arc(x, y, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawLightningBolt(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  segments: number,
  jitter: number,
  coreColor: string,
  glowColor: string,
  alpha: number
) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const px = x1 + (x2 - x1) * t + (Math.random() - 0.5) * jitter;
    const py = y1 + (y2 - y1) * t + (Math.random() - 0.5) * (jitter * 0.4);
    ctx.lineTo(px, py);
  }
  ctx.lineTo(x2, y2);
  ctx.shadowColor = glowColor;
  ctx.shadowBlur = 16;
  ctx.strokeStyle = glowColor;
  ctx.lineWidth = 4.2;
  ctx.stroke();
  ctx.strokeStyle = coreColor;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws a crisp 3D-shaded multi-stage aerospace Star Rocket directly on transparent canvas
 * so Star Rocket launch never fails on broken .matte SVGA chunks and renders at native retina crispness.
 */
function drawAerospaceRocket(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  tilt: number,
  engineGlow: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);

  // Side solid rocket boosters (left & right)
  [-24, 24].forEach((bx) => {
    const bGrad = ctx.createLinearGradient(bx - 8, 0, bx + 8, 0);
    bGrad.addColorStop(0, '#94A3B8');
    bGrad.addColorStop(0.35, '#F8FAFC');
    bGrad.addColorStop(0.75, '#CBD5E1');
    bGrad.addColorStop(1, '#475569');
    ctx.fillStyle = bGrad;
    ctx.beginPath();
    ctx.moveTo(bx - 7, 46);
    ctx.lineTo(bx - 7, -14);
    ctx.quadraticCurveTo(bx, -34, bx + 7, -14);
    ctx.lineTo(bx + 7, 46);
    ctx.closePath();
    ctx.fill();

    // Booster nozzle
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.moveTo(bx - 5, 46);
    ctx.lineTo(bx - 8, 56);
    ctx.lineTo(bx + 8, 56);
    ctx.lineTo(bx + 5, 46);
    ctx.closePath();
    ctx.fill();

    // Gold booster accent ring
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(bx - 7, -4, 14, 4);
  });

  // Swept aerodynamic delta fins
  ctx.fillStyle = '#B91C1C';
  ctx.beginPath();
  ctx.moveTo(-16, 18);
  ctx.lineTo(-34, 52);
  ctx.lineTo(-14, 44);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(16, 18);
  ctx.lineTo(34, 52);
  ctx.lineTo(14, 44);
  ctx.closePath();
  ctx.fill();

  // Main cylindrical fuselage with 3D metallic highlight
  const fGrad = ctx.createLinearGradient(-16, 0, 16, 0);
  fGrad.addColorStop(0, '#64748B');
  fGrad.addColorStop(0.28, '#FFFFFF');
  fGrad.addColorStop(0.62, '#E2E8F0');
  fGrad.addColorStop(1, '#334155');
  ctx.fillStyle = fGrad;
  ctx.beginPath();
  ctx.moveTo(-16, 48);
  ctx.lineTo(-16, -34);
  ctx.quadraticCurveTo(-15, -72, 0, -90);
  ctx.quadraticCurveTo(15, -72, 16, -34);
  ctx.lineTo(16, 48);
  ctx.closePath();
  ctx.fill();

  // Nose cone royal gold tip & band
  const noseGrad = ctx.createLinearGradient(-12, -90, 12, -55);
  noseGrad.addColorStop(0, '#FDE047');
  noseGrad.addColorStop(0.55, '#D97706');
  noseGrad.addColorStop(1, '#92400E');
  ctx.fillStyle = noseGrad;
  ctx.beginPath();
  ctx.moveTo(-12, -52);
  ctx.quadraticCurveTo(-8, -76, 0, -90);
  ctx.quadraticCurveTo(8, -76, 12, -52);
  ctx.closePath();
  ctx.fill();

  // Illuminated cyan cockpit porthole
  const glass = ctx.createRadialGradient(-2, -26, 1, 0, -24, 9);
  glass.addColorStop(0, '#E0F2FE');
  glass.addColorStop(0.45, '#38BDF8');
  glass.addColorStop(1, '#0C4A6E');
  ctx.fillStyle = glass;
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, -24, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Royal vertical stripe
  ctx.fillStyle = '#DC2626';
  ctx.fillRect(-3, -6, 6, 48);

  // Main center thruster bell
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.moveTo(-11, 48);
  ctx.lineTo(-15, 62);
  ctx.lineTo(15, 62);
  ctx.lineTo(11, 48);
  ctx.closePath();
  ctx.fill();

  // Volumetric Mach-diamond plasma exhaust plumes (center + twin boosters)
  if (engineGlow > 0.05) {
    ctx.globalCompositeOperation = 'lighter';
    const drawPlume = (px: number, py: number, len: number, rad: number) => {
      const pGrad = ctx.createLinearGradient(px, py, px, py + len);
      pGrad.addColorStop(0, 'rgba(255,255,255,0.98)');
      pGrad.addColorStop(0.22, 'rgba(125,211,252,0.92)');
      pGrad.addColorStop(0.55, 'rgba(251,146,60,0.68)');
      pGrad.addColorStop(1, 'rgba(239,68,68,0)');
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.moveTo(px - rad, py);
      ctx.quadraticCurveTo(px + rad * 0.25, py + len * 0.45, px, py + len);
      ctx.quadraticCurveTo(px - rad * 0.25, py + len * 0.45, px + rad, py);
      ctx.closePath();
      ctx.fill();

      // Supersonic shock diamonds inside exhaust
      for (let d = 0; d < 3; d++) {
        const dy = py + 14 + d * (len * 0.2);
        const dr = Math.max(2, rad * (0.55 - d * 0.14));
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.beginPath();
        ctx.moveTo(px, dy - dr * 1.4);
        ctx.lineTo(px + dr * 0.7, dy);
        ctx.lineTo(px, dy + dr * 1.4);
        ctx.lineTo(px - dr * 0.7, dy);
        ctx.closePath();
        ctx.fill();
      }
    };
    const flicker = 0.92 + Math.random() * 0.18;
    drawPlume(0, 62, 135 * engineGlow * flicker, 14);
    drawPlume(-24, 56, 86 * engineGlow * flicker, 8);
    drawPlume(24, 56, 86 * engineGlow * flicker, 8);
  }

  ctx.restore();
}

function runTransparentCutoutScene(
  canvas: HTMLCanvasElement,
  scene: EntranceMotionScene,
  spriteUrl: string,
  secondaryUrl: string | undefined,
  durationMs: number
): () => void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  let width = 390;
  let height = 800;
  const syncCanvasMetrics = () => {
    const rect = canvas.getBoundingClientRect();
    width = Math.max(300, Math.floor(rect.width || 390));
    height = Math.max(480, Math.floor(rect.height || 800));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const nextW = Math.floor(width * dpr);
    const nextH = Math.floor(height * dpr);
    if (canvas.width !== nextW || canvas.height !== nextH) {
      canvas.width = nextW;
      canvas.height = nextH;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  syncCanvasMetrics();

  let resizeObserver: ResizeObserver | null = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(syncCanvasMetrics);
    resizeObserver.observe(canvas);
  }
  window.addEventListener('resize', syncCanvasMetrics);

  let cancelled = false;
  let primaryImg: HTMLImageElement | null = null;
  let secondaryImg: HTMLImageElement | null = null;
  if (spriteUrl) {
    loadCachedImage(spriteUrl)
      .then((loaded) => {
        if (!cancelled) primaryImg = loaded;
      })
      .catch(() => {});
  }
  if (secondaryUrl) {
    loadCachedImage(secondaryUrl)
      .then((loaded) => {
        if (!cancelled) secondaryImg = loaded;
      })
      .catch(() => {});
  }

  interface Particle {
    x: number;
    y: number;
    vx: number;
    vy: number;
    r: number;
    grow: number;
    alpha: number;
    life: number;
    maxLife: number;
    color: string;
    soft?: boolean;
  }

  interface ShockRing {
    x: number;
    y: number;
    r: number;
    maxR: number;
    alpha: number;
    color: string;
    width: number;
    ellipseY?: number;
  }

  const particles: Particle[] = [];
  const rings: ShockRing[] = [];
  const trailPts: Array<{ x: number; y: number; alpha: number }> = [];
  const wingTrailL: Array<{ x: number; y: number; alpha: number }> = [];
  const wingTrailR: Array<{ x: number; y: number; alpha: number }> = [];
  let fired = 0;

  const spawn = (
    x: number,
    y: number,
    vx: number,
    vy: number,
    r: number,
    color: string,
    maxLife: number,
    grow = 0,
    soft = false
  ) => {
    if (particles.length > 180) return;
    particles.push({ x, y, vx, vy, r, grow, alpha: 1, life: 0, maxLife, color, soft });
  };

  let rafId = 0;
  const startTs = performance.now();

  const tick = (now: number) => {
    if (cancelled) return;
    const elapsed = now - startTs;
    const p = Math.min(1, elapsed / durationMs);
    ctx.clearRect(0, 0, width, height);

    const cx = width * 0.5;
    const cy = height * 0.54;

    if (scene === 'royal_lion') {
      // REALISTIC ANATOMICAL POUNCE -> PAW SLAMS -> CHEST INHALE -> OPEN-JAW LION ROAR
      let sx = cx;
      let sy = cy;
      let scale = 1;
      let opacity = 1;
      let camShakeX = 0;
      let camShakeY = 0;
      let roarIntensity = 0;
      let crouchAmt = 0;
      let jawOpen = 0;
      let inhaleAmt = 0;

      if (p < 0.28) {
        // Phase 1: Stalk & explosive forward pounce onto floor
        const t = easeOutCubic(p / 0.28);
        sx = cx + (1 - t) * 28;
        sy = cy + 60 - 65 * Math.sin(t * Math.PI * 0.7) - 10 * t;
        scale = 0.42 + 0.62 * t;
        crouchAmt = (1 - t) * 0.9;
        jawOpen = -0.35 * (1 - t);
        opacity = Math.min(1, p * 5);

        if (p > 0.16 && fired === 0) {
          fired = 1;
          rings.push({ x: cx + 32, y: cy + 92, r: 16, maxR: 160, alpha: 0.72, color: '#FDE047', width: 3, ellipseY: 0.42 });
          for (let i = 0; i < 14; i++) {
            spawn(cx + 30 + (Math.random() - 0.5) * 40, cy + 88, (Math.random() - 0.5) * 5, -Math.random() * 2.5, 10 + Math.random() * 14, 'rgba(245,200,110,0.42)', 28, 0.9, true);
          }
        }
        if (p > 0.24 && fired === 1) {
          fired = 2;
          rings.push({ x: cx - 32, y: cy + 96, r: 16, maxR: 185, alpha: 0.8, color: '#F59E0B', width: 3.5, ellipseY: 0.42 });
          for (let i = 0; i < 16; i++) {
            spawn(cx - 32 + (Math.random() - 0.5) * 45, cy + 90, (Math.random() - 0.5) * 5.5, -Math.random() * 2.8, 12 + Math.random() * 16, 'rgba(245,200,110,0.48)', 30, 1.0, true);
          }
        }
      } else if (p < 0.78) {
        // Phase 2: Deep inhale (0.28..0.35) -> Explosively rearing jaw roar (0.35..0.78)
        const t = (p - 0.28) / 0.50;
        if (t < 0.14) {
          const it = t / 0.14;
          inhaleAmt = Math.sin(it * Math.PI * 0.5);
          jawOpen = -0.25 * it;
          scale = 1.04 - 0.03 * it;
          sy = cy + 6 * it;
        } else {
          const rt = (t - 0.14) / 0.86;
          roarIntensity = Math.sin(Math.min(1, rt * 1.15) * Math.PI);
          jawOpen = roarIntensity * 0.95;
          scale = 1.01 + roarIntensity * 0.14;
          sy = cy - roarIntensity * 12;
          camShakeX = Math.sin(elapsed * 0.055) * 3.8 * roarIntensity;
          camShakeY = Math.cos(elapsed * 0.048) * 2.6 * roarIntensity;

          if (rt > 0.08 && fired === 2) {
            fired = 3;
            rings.push({ x: cx + 38, y: cy - 18, r: 22, maxR: width * 0.9, alpha: 0.88, color: '#FACC15', width: 4 });
          }
          if (rt > 0.28 && fired === 3) {
            fired = 4;
            rings.push({ x: cx + 38, y: cy - 18, r: 22, maxR: width * 0.95, alpha: 0.78, color: '#F59E0B', width: 3.2 });
          }
          if (rt > 0.52 && fired === 4) {
            fired = 5;
            rings.push({ x: cx + 38, y: cy - 18, r: 20, maxR: width * 0.85, alpha: 0.65, color: '#FDE047', width: 2.5 });
          }
          if (Math.random() > 0.35) {
            const ang = (Math.random() - 0.5) * 1.3;
            const spd = 4.5 + Math.random() * 5.5;
            spawn(cx + 38, cy - 18, Math.cos(ang) * spd, Math.sin(ang) * spd, 2.2 + Math.random() * 2.6, Math.random() > 0.4 ? '#FEF08A' : '#F59E0B', 26);
          }
        }
      } else {
        const t = easeInOutCubic((p - 0.78) / 0.22);
        scale = 1.04 + 0.12 * t;
        sy = cy - 14 * t;
        opacity = Math.max(0, 1 - t * 1.15);
      }

      const targetDim = Math.min(width * 0.82, height * 0.44, 315) * scale;
      if (primaryImg && opacity > 0.01) {
        const iw = primaryImg.naturalWidth || 1;
        const ih = primaryImg.naturalHeight || 1;
        const aspect = iw / ih;
        const drawW = aspect >= 1 ? targetDim : targetDim * aspect;
        const drawH = aspect >= 1 ? targetDim / aspect : targetDim;

        // Ground shadow ellipse directly under lion paws
        ctx.save();
        ctx.globalAlpha = opacity * 0.42;
        const shGrad = ctx.createRadialGradient(sx, sy + drawH * 0.44, 6, sx, sy + drawH * 0.44, drawW * 0.48);
        shGrad.addColorStop(0, 'rgba(0,0,0,0.85)');
        shGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = shGrad;
        ctx.beginPath();
        ctx.ellipse(sx, sy + drawH * 0.44, drawW * 0.48, drawH * 0.11, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.globalAlpha = opacity;
        drawDeformedSpriteMesh(ctx, primaryImg, sx + camShakeX, sy + camShakeY, drawW, drawH, 18, 18, (u, v) => {
          let dx = 0;
          let dy = 0;
          // Crouch compression on legs & lower torso
          if (crouchAmt > 0 && v > 0.45) {
            dy -= crouchAmt * (v - 0.45) * 34;
          }
          // Muscular chest swell on inhale / roar
          const dChest = Math.hypot(u - 0.46, v - 0.56);
          if (dChest < 0.34) {
            const w = Math.cos((dChest / 0.34) * Math.PI * 0.5);
            const swell = inhaleAmt * 9 + roarIntensity * 6;
            dx += (u - 0.46) * swell * w;
            dy += (v - 0.56) * swell * w;
          }
          // Head & muzzle lunge forward toward viewer + upward roar tilt
          const dHead = Math.hypot(u - 0.62, v - 0.34);
          if (dHead < 0.32) {
            const w = Math.pow(1 - dHead / 0.32, 1.3);
            dx += (u - 0.62) * roarIntensity * 14 * w;
            dy -= roarIntensity * 10 * w;
            // Mane hair outward shockwave ripple
            const ripple = Math.sin(elapsed * 0.032 - dHead * 18) * 4.5 * roarIntensity;
            if (dHead > 0.14) {
              const ang = Math.atan2(v - 0.34, u - 0.62);
              dx += Math.cos(ang) * (roarIntensity * 11 + ripple) * w;
              dy += Math.sin(ang) * (roarIntensity * 11 + ripple) * w;
            }
          }
          // Anatomical Lower Jaw articulation (hinges open at mouth region u:[0.54..0.77], v:[0.43..0.56])
          const jawWeightU = Math.max(0, 1 - Math.abs(u - 0.66) / 0.14);
          const jawWeightV = v > 0.41 && v < 0.60 ? Math.sin(((v - 0.41) / 0.19) * Math.PI) : 0;
          dy += jawOpen * 16 * jawWeightU * jawWeightV;
          return { dx, dy };
        });

        // Glowing amber lion eyes locked to exact eye coordinates (57%, 29%) & (73%, 30%)
        if (roarIntensity > 0.08 || inhaleAmt > 0.2) {
          const eyeGlow = Math.max(roarIntensity, inhaleAmt * 0.5);
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = opacity * eyeGlow * 0.85;
          [
            { ex: sx + camShakeX + (0.57 - 0.5) * drawW, ey: sy + camShakeY + (0.29 - 0.5) * drawH - roarIntensity * 7 },
            { ex: sx + camShakeX + (0.73 - 0.5) * drawW, ey: sy + camShakeY + (0.30 - 0.5) * drawH - roarIntensity * 7 },
          ].forEach(({ ex, ey }) => {
            const eg = ctx.createRadialGradient(ex, ey, 1, ex, ey, 14 * scale);
            eg.addColorStop(0, 'rgba(255,255,220,0.95)');
            eg.addColorStop(0.4, 'rgba(251,191,36,0.65)');
            eg.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = eg;
            ctx.beginPath();
            ctx.arc(ex, ey, 14 * scale, 0, Math.PI * 2);
            ctx.fill();
          });
        }

        // Translucent Acoustic Roar Blast Cones radiating straight out of open mouth (66%, 43%)
        if (roarIntensity > 0.12) {
          const mx = sx + camShakeX + (0.66 - 0.5) * drawW;
          const my = sy + camShakeY + (0.43 - 0.5) * drawH;
          ctx.globalCompositeOperation = 'lighter';
          for (let b = 0; b < 3; b++) {
            const phase = ((elapsed * 0.0024 + b * 0.33) % 1);
            const rLen = 30 + phase * 155;
            const rAlp = (1 - phase) * roarIntensity * opacity * 0.5;
            ctx.strokeStyle = `rgba(253, 224, 71, ${rAlp})`;
            ctx.lineWidth = 3.5 * (1 - phase * 0.5);
            ctx.beginPath();
            ctx.ellipse(mx + phase * 24, my + phase * 18, rLen * 0.72, rLen * 0.42, -0.15, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
        ctx.restore();
      }
    } else if (scene === 'sky_falcon') {
      // REAL ARTICULATED WING-FLAP RAPTOR SWOOP + AERODYNAMIC WINGTIP TRAILS
      let sx = cx;
      let sy = cy;
      let scale = 1;
      let pitch = 0;
      let opacity = 1;
      let flapSpeed = 0.015;
      let flapAmp = 1;

      if (p < 0.34) {
        const t = easeOutCubic(p / 0.34);
        sx = width * (1.25 - 0.75 * t);
        sy = height * (0.14 + 0.36 * t);
        scale = 0.38 + 0.68 * t;
        pitch = -0.24 * (1 - t);
        flapSpeed = 0.019;
        opacity = Math.min(1, p * 5);
      } else if (p < 0.76) {
        const t = (p - 0.34) / 0.42;
        sx = cx + Math.sin(t * Math.PI * 2) * 14;
        sy = cy - 18 + Math.sin(elapsed * 0.012) * 14;
        scale = 1.06 + Math.sin(t * Math.PI) * 0.08;
        pitch = Math.cos(elapsed * 0.008) * 0.06;
        flapSpeed = 0.014;
        flapAmp = 1.15;
        if (t > 0.25 && fired === 0) {
          fired = 1;
          rings.push({ x: sx, y: sy + 10, r: 24, maxR: width * 0.72, alpha: 0.75, color: '#FDE047', width: 3 });
        }
      } else {
        const t = easeInOutCubic((p - 0.76) / 0.24);
        sx = cx - width * 0.78 * t;
        sy = cy - 18 - height * 0.44 * t;
        scale = 1.06 - 0.42 * t;
        pitch = -0.28 * t;
        flapSpeed = 0.022;
        opacity = Math.max(0, 1 - t * 1.15);
      }

      const flapPhase = elapsed * flapSpeed;
      const stroke = Math.sin(flapPhase);
      const targetDim = Math.min(width * 0.84, height * 0.44, 320) * scale;

      if (primaryImg && opacity > 0.01) {
        const aspect = (primaryImg.naturalWidth || 1) / (primaryImg.naturalHeight || 1);
        const drawW = aspect >= 1 ? targetDim : targetDim * aspect;
        const drawH = aspect >= 1 ? targetDim / aspect : targetDim;

        // Track wingtip coordinates for aerodynamic vapor trails
        const lTipX = sx - drawW * 0.46;
        const lTipY = sy + drawH * (0.04 + stroke * 0.14 * flapAmp);
        const rTipX = sx + drawW * 0.42;
        const rTipY = sy - drawH * (0.38 - stroke * 0.22 * flapAmp);
        wingTrailL.push({ x: lTipX, y: lTipY, alpha: opacity * 0.7 });
        wingTrailR.push({ x: rTipX, y: rTipY, alpha: opacity * 0.7 });
        if (wingTrailL.length > 22) wingTrailL.shift();
        if (wingTrailR.length > 22) wingTrailR.shift();

        // Render wingtip air-condensation ribbons
        [wingTrailL, wingTrailR].forEach((trail) => {
          if (trail.length < 3) return;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          for (let i = 1; i < trail.length; i++) {
            const frac = i / trail.length;
            ctx.strokeStyle = `rgba(254, 240, 138, ${frac * trail[i].alpha * 0.55})`;
            ctx.lineWidth = frac * 3.2;
            ctx.beginPath();
            ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
            ctx.lineTo(trail[i].x, trail[i].y);
            ctx.stroke();
          }
          ctx.restore();
        });

        ctx.save();
        ctx.globalAlpha = opacity;
        ctx.translate(sx, sy);
        ctx.rotate(pitch);
        drawDeformedSpriteMesh(ctx, primaryImg, 0, 0, drawW, drawH, 20, 16, (u, v) => {
          let dx = 0;
          let dy = 0;
          // Left wing (u < 0.40) hinged around shoulder (0.40, 0.52)
          if (u < 0.40) {
            const arm = (0.40 - u) / 0.40;
            const lagStroke = Math.sin(flapPhase - arm * 0.65) * flapAmp;
            dy += lagStroke * arm * 34;
            dx += Math.abs(lagStroke) * arm * 9;
          }
          // Right towering wing (u > 0.53) hinged around shoulder (0.53, 0.48)
          if (u > 0.53) {
            const arm = (u - 0.53) / 0.47;
            const lagStroke = Math.sin(flapPhase - arm * 0.65) * flapAmp;
            dy += lagStroke * arm * 42;
            dx -= Math.abs(lagStroke) * arm * 12;
          }
          // Tail fan spread (bottom-right u > 0.60, v > 0.72)
          if (u > 0.60 && v > 0.72) {
            const tw = (v - 0.72) / 0.28;
            dy += Math.cos(flapPhase) * tw * 10;
          }
          return { dx, dy };
        });
        ctx.restore();

        if (Math.random() > 0.55) {
          spawn(sx + (Math.random() - 0.5) * 140, sy + (Math.random() - 0.5) * 60, -1.5, 1.8 + Math.random() * 1.5, 2.2, '#FDE047', 34);
        }
      }
    } else if (scene === 'imperial_dragon') {
      // TRAVELING SERPENTINE SPINE WAVE + CONICAL FLAME BREATH FROM DRAGON MOUTH
      let sx = cx;
      let sy = cy;
      let scale = 1;
      let opacity = 1;
      let fireIntensity = 0;

      if (p < 0.30) {
        const t = easeOutCubic(p / 0.30);
        sx = width * (1.22 - 0.72 * t);
        sy = height * (0.28 + 0.24 * Math.sin(t * Math.PI * 0.85));
        scale = 0.46 + 0.6 * t;
        opacity = Math.min(1, p * 5);
      } else if (p < 0.78) {
        const t = (p - 0.30) / 0.48;
        sx = cx + Math.sin(t * Math.PI * 2) * 12;
        sy = cy + Math.cos(t * Math.PI * 2.5) * 10;
        scale = 1.06 + Math.sin(t * Math.PI) * 0.06;
        fireIntensity = Math.sin(Math.min(1, t * 1.2) * Math.PI);
        if (t > 0.15 && fired === 0) {
          fired = 1;
          rings.push({ x: sx - 90, y: sy - 20, r: 22, maxR: width * 0.75, alpha: 0.78, color: '#EF4444', width: 3.5 });
        }
      } else {
        const t = easeInOutCubic((p - 0.78) / 0.22);
        sx = cx - width * 0.85 * t;
        sy = cy - height * 0.28 * t;
        scale = 1.06 - 0.35 * t;
        opacity = Math.max(0, 1 - t * 1.15);
      }

      const targetDim = Math.min(width * 0.84, height * 0.44, 320) * scale;
      if (primaryImg && opacity > 0.01) {
        const aspect = (primaryImg.naturalWidth || 1) / (primaryImg.naturalHeight || 1);
        const drawW = aspect >= 1 ? targetDim : targetDim * aspect;
        const drawH = aspect >= 1 ? targetDim / aspect : targetDim;

        ctx.save();
        ctx.globalAlpha = opacity;
        drawDeformedSpriteMesh(ctx, primaryImg, sx, sy, drawW, drawH, 20, 18, (u, v) => {
          // Traveling sinusoidal wave from head (u=0.14, v=0.32) down serpentine body
          const distFromHead = Math.hypot(u - 0.14, v - 0.32);
          const wave = Math.sin(elapsed * 0.0085 - distFromHead * 9.5);
          const amp = Math.min(1, distFromHead * 1.35) * 13;
          // Jaw snap on fire roar
          const isJaw = u < 0.24 && v > 0.31 && v < 0.44;
          const jawDrop = isJaw ? fireIntensity * 8 : 0;
          return {
            dx: wave * amp * 0.45,
            dy: wave * amp + jawDrop,
          };
        });

        // Volumetric Fire Breath Cone erupting straight from dragon mouth (13%, 36%)
        if (fireIntensity > 0.15) {
          const mx = sx + (0.13 - 0.5) * drawW;
          const my = sy + (0.36 - 0.5) * drawH;
          ctx.globalCompositeOperation = 'lighter';
          const coneLen = 155 * fireIntensity;
          const fGrad = ctx.createLinearGradient(mx, my, mx - coneLen, my + coneLen * 0.32);
          fGrad.addColorStop(0, 'rgba(255,255,220,0.95)');
          fGrad.addColorStop(0.32, 'rgba(251,146,60,0.78)');
          fGrad.addColorStop(0.7, 'rgba(239,68,68,0.4)');
          fGrad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = fGrad;
          ctx.beginPath();
          ctx.moveTo(mx, my);
          ctx.lineTo(mx - coneLen, my - 22 * fireIntensity);
          ctx.lineTo(mx - coneLen * 0.92, my + 78 * fireIntensity);
          ctx.closePath();
          ctx.fill();

          for (let i = 0; i < 3; i++) {
            spawn(mx, my, -5 - Math.random() * 4, (Math.random() - 0.25) * 3, 2.8 + Math.random() * 3, Math.random() > 0.35 ? '#FDE047' : '#F97316', 24);
          }
        }
        ctx.restore();
      }
    } else if (scene === 'fire_horse') {
      // GALLOPING CHARGE -> DRAMATIC REAR-UP ON HIND LEGS + LIVING TORCH & HOOF FLAMES
      let sx = cx;
      let sy = cy + 15;
      let scale = 1;
      let rearPitch = 0;
      let opacity = 1;

      if (p < 0.30) {
        const t = easeOutCubic(p / 0.30);
        const gallopBob = Math.abs(Math.sin(t * Math.PI * 4)) * 12;
        sx = width * (-0.25 + 0.75 * t);
        sy = cy + 28 - gallopBob;
        scale = 0.52 + 0.52 * t;
        rearPitch = Math.sin(t * Math.PI * 4) * 0.04;
        opacity = Math.min(1, p * 5);
      } else if (p < 0.76) {
        const t = (p - 0.30) / 0.46;
        const rearCurve = Math.sin(t * Math.PI);
        sx = cx + t * 10;
        sy = cy + 16 - rearCurve * 16;
        scale = 1.04 + rearCurve * 0.06;
        rearPitch = -rearCurve * 0.14;
        if (t > 0.78 && fired === 0) {
          fired = 1;
          rings.push({ x: cx + 70, y: cy + 95, r: 22, maxR: width * 0.75, alpha: 0.85, color: '#F97316', width: 3.8, ellipseY: 0.45 });
        }
      } else {
        const t = easeInOutCubic((p - 0.76) / 0.24);
        sx = cx + 10 + width * 0.8 * t;
        sy = cy + 16 - Math.abs(Math.sin(t * Math.PI * 3)) * 10;
        scale = 1.04 - 0.2 * t;
        opacity = Math.max(0, 1 - t * 1.15);
      }

      const targetDim = Math.min(width * 0.82, height * 0.44, 315) * scale;
      if (primaryImg && opacity > 0.01) {
        const aspect = (primaryImg.naturalWidth || 1) / (primaryImg.naturalHeight || 1);
        const drawW = aspect >= 1 ? targetDim : targetDim * aspect;
        const drawH = aspect >= 1 ? targetDim / aspect : targetDim;

        ctx.save();
        ctx.globalAlpha = opacity;
        ctx.translate(sx, sy);
        ctx.rotate(rearPitch);
        drawDeformedSpriteMesh(ctx, primaryImg, 0, 0, drawW, drawH, 16, 16, (u, v) => {
          let dx = 0;
          let dy = 0;
          // Whip flaming horse tail & knight cloak (left half u < 0.45)
          if (u < 0.45) {
            const w = (0.45 - u) / 0.45;
            dy += Math.sin(elapsed * 0.016 - u * 10) * 9 * w;
          }
          // Front raised legs slight strike kick (u > 0.65, v > 0.5)
          if (u > 0.65 && v > 0.48) {
            const lw = (u - 0.65) / 0.35;
            dy += Math.sin(elapsed * 0.022) * 7 * lw;
          }
          return { dx, dy };
        });

        // Torch fire plume anchored strictly to knight's raised torch (u=0.25, v=0.17)
        const tx = (0.25 - 0.5) * drawW;
        const ty = (0.17 - 0.5) * drawH;
        const tGlobX = sx + tx * Math.cos(rearPitch) - ty * Math.sin(rearPitch);
        const tGlobY = sy + tx * Math.sin(rearPitch) + ty * Math.cos(rearPitch);
        for (let i = 0; i < 2; i++) {
          spawn(tGlobX + (Math.random() - 0.5) * 14, tGlobY, (Math.random() - 0.5) * 1.8, -2.5 - Math.random() * 2.5, 4 + Math.random() * 5, Math.random() > 0.4 ? '#FDE047' : '#F97316', 22, -0.1, true);
        }
        // Flaming front hooves sparks
        const hx = sx + (0.85 - 0.5) * drawW;
        const hy = sy + (0.62 - 0.5) * drawH;
        spawn(hx, hy, (Math.random() - 0.5) * 2.5, -1.8 - Math.random() * 2, 2.5, '#FB923C', 24);
        ctx.restore();
      }
    } else if (scene === 'thunder_pickup') {
      // BESPOKE OFF-ROAD CHARGE -> BRAKE SUSPENSION SQUAT -> 3/4 DRIFT WITH ACCURATE RIM-CLIPPED WHEEL SPIN & LIGHTNING
      let opacity = 1;
      const useFront = p < 0.34 && secondaryImg;

      if (useFront && secondaryImg) {
        const t = easeOutCubic(p / 0.34);
        const sx = cx;
        const squat = p > 0.25 ? Math.sin(((p - 0.25) / 0.09) * Math.PI) * 10 : 0;
        const sy = height * (0.42 + 0.14 * t) + squat;
        const scale = 0.28 + 0.72 * t;
        opacity = Math.min(1, p * 6);

        const drawW = Math.min(width * 0.84, height * 0.44, 330) * scale;
        const drawH = drawW * ((secondaryImg.naturalHeight || 230) / (secondaryImg.naturalWidth || 360));

        ctx.save();
        ctx.globalAlpha = opacity;
        // Ground contact shadow
        ctx.fillStyle = 'rgba(0,0,0,0.52)';
        ctx.beginPath();
        ctx.ellipse(sx, sy + drawH * 0.46, drawW * 0.44, drawH * 0.1, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.drawImage(secondaryImg, sx - drawW / 2, sy - drawH / 2, drawW, drawH);
        // Twin blinding LED headlights on front view
        drawHeadlightCone(ctx, sx - drawW * 0.26, sy - drawH * 0.12, Math.PI * 0.62, 130 * scale, 0.24, 'rgba(224,242,254,0.75)', 'rgba(250,204,21,0.2)', 0.75);
        drawHeadlightCone(ctx, sx + drawW * 0.26, sy - drawH * 0.12, Math.PI * 0.38, 130 * scale, 0.24, 'rgba(224,242,254,0.75)', 'rgba(250,204,21,0.2)', 0.75);
        ctx.restore();
      } else if (primaryImg) {
        const t2 = Math.max(0, (p - 0.34) / 0.66);
        let sx = cx;
        let sy = cy + 20;
        let scale = 1.02;
        let bodyPitch = 0;

        if (t2 < 0.62) {
          const dt = easeOutBack(Math.min(1, t2 / 0.45));
          sx = cx + (1 - dt) * 45 - Math.sin(t2 * Math.PI * 2) * 14;
          sy = cy + 22 + Math.sin(elapsed * 0.025) * 2.5;
          scale = 0.96 + 0.08 * dt;
          bodyPitch = -0.025 * (1 - dt);
        } else {
          const et = easeInOutCubic((t2 - 0.62) / 0.38);
          sx = cx - width * 0.98 * et;
          sy = cy + 22 + height * 0.12 * et;
          scale = 1.04 + 0.16 * et;
          bodyPitch = -0.04 * et;
          opacity = Math.max(0, 1 - Math.max(0, et - 0.35) * 1.6);
        }

        const drawW = Math.min(width * 0.88, height * 0.44, 355) * scale;
        const drawH = drawW * ((primaryImg.naturalHeight || 229) / (primaryImg.naturalWidth || 435));
        const topX = sx - drawW / 2;
        const topY = sy - drawH / 2;

        ctx.save();
        ctx.globalAlpha = opacity;
        // Ground contact shadow
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.beginPath();
        ctx.ellipse(sx, sy + drawH * 0.44, drawW * 0.46, drawH * 0.11, -0.08, 0, Math.PI * 2);
        ctx.fill();

        ctx.translate(sx, sy);
        ctx.rotate(bodyPitch);
        ctx.drawImage(primaryImg, -drawW / 2, -drawH / 2, drawW, drawH);

        // Pixel-exact wheel spin strictly clipped inside Thunder Pickup's 3 measured amber rim ellipses (435x229)
        const wheelSpin = -elapsed * 0.026;
        const rims = [
          { nx: 248 / 435, ny: 175 / 229, rx: 24 / 435, ry: 31 / 229, tilt: -0.14 },
          { nx: 95 / 435, ny: 174 / 229, rx: 19 / 435, ry: 22 / 229, tilt: -0.09 },
          { nx: 369 / 435, ny: 141 / 229, rx: 14 / 435, ry: 22 / 229, tilt: -0.07 },
        ];
        rims.forEach((rm) => {
          drawPerspectiveWheelSpin(
            ctx,
            (rm.nx - 0.5) * drawW,
            (rm.ny - 0.5) * drawH,
            rm.rx * drawW,
            rm.ry * drawH,
            rm.tilt,
            wheelSpin,
            'rgba(251, 146, 60, 0.72)'
          );
        });

        // LED Headlights in truck frame
        drawHeadlightCone(ctx, (61 / 435 - 0.5) * drawW, (80 / 229 - 0.5) * drawH, Math.PI * 0.88, 130 * scale, 0.22, 'rgba(254,249,195,0.85)', 'rgba(56,189,248,0.22)', 0.75);
        drawHeadlightCone(ctx, (190 / 435 - 0.5) * drawW, (77 / 229 - 0.5) * drawH, Math.PI * 0.84, 150 * scale, 0.22, 'rgba(254,249,195,0.85)', 'rgba(56,189,248,0.22)', 0.75);
        ctx.restore();

        // Sky-to-hood forked thunder lightning strikes & amber tire sparks
        if (t2 > 0.04 && t2 < 0.72) {
          if (Math.random() > 0.62) {
            drawLightningBolt(ctx, cx + (Math.random() - 0.5) * 140, 20, sx - 25, topY + drawH * 0.32, 9, 44, '#FFFFFF', '#FACC15', opacity * 0.9);
            drawLightningBolt(ctx, sx - 25, topY + drawH * 0.32, sx + 45, topY + drawH * 0.76, 6, 22, '#FEF08A', '#38BDF8', opacity * 0.85);
          }
          if (fired === 0) {
            fired = 1;
            rings.push({ x: sx, y: sy + 20, r: 24, maxR: width * 0.85, alpha: 0.85, color: '#FACC15', width: 3.5 });
          }
          spawn(sx + drawW * 0.36, sy + drawH * 0.35, 2.5 + Math.random() * 3.5, -1.5 - Math.random() * 2, 2.4, Math.random() > 0.4 ? '#FDE047' : '#FB923C', 24);
        }
      }
    } else if (scene === 'frost_pickup') {
      // COMPLETELY DIFFERENT ARCTIC S-CURVE DRIFT -> ICE CRYSTAL RING -> FRONT EXIT
      let opacity = 1;
      const useFront = p > 0.76 && secondaryImg;

      if (!useFront && primaryImg) {
        const t = Math.min(1, p / 0.76);
        let sx = cx;
        let sy = cy;
        let scale = 1;
        let driftTilt = 0;

        if (t < 0.42) {
          const st = easeOutCubic(t / 0.42);
          sx = width * (1.28 - 0.78 * st);
          sy = height * (0.28 + 0.27 * st);
          scale = 0.44 + 0.6 * st;
          driftTilt = 0.08 * (1 - st);
          opacity = Math.min(1, p * 5);
        } else {
          const ht = (t - 0.42) / 0.58;
          sx = cx - Math.sin(ht * Math.PI) * 18;
          sy = height * 0.55 + Math.sin(elapsed * 0.015) * 2.5;
          scale = 1.04;
          driftTilt = -Math.sin(ht * Math.PI) * 0.035;
          if (ht > 0.15 && fired === 0) {
            fired = 1;
            rings.push({ x: cx, y: sy, r: 22, maxR: width * 0.82, alpha: 0.85, color: '#38BDF8', width: 3.5 });
          }
        }

        const drawW = Math.min(width * 0.88, height * 0.44, 355) * scale;
        const drawH = drawW * ((primaryImg.naturalHeight || 229) / (primaryImg.naturalWidth || 435));

        // Record glowing icy tire drift ribbon behind truck
        trailPts.push({ x: sx + drawW * 0.25, y: sy + drawH * 0.34, alpha: opacity * 0.75 });
        if (trailPts.length > 26) trailPts.shift();
        if (trailPts.length > 2) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          for (let i = 1; i < trailPts.length; i++) {
            const frac = i / trailPts.length;
            ctx.strokeStyle = `rgba(125, 211, 252, ${frac * 0.55})`;
            ctx.lineWidth = frac * 10;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(trailPts[i - 1].x, trailPts[i - 1].y);
            ctx.lineTo(trailPts[i].x, trailPts[i].y);
            ctx.stroke();
          }
          ctx.restore();
        }

        ctx.save();
        ctx.globalAlpha = opacity;
        ctx.fillStyle = 'rgba(8,47,73,0.45)';
        ctx.beginPath();
        ctx.ellipse(sx, sy + drawH * 0.44, drawW * 0.46, drawH * 0.11, -0.06, 0, Math.PI * 2);
        ctx.fill();

        ctx.translate(sx, sy);
        ctx.rotate(driftTilt);
        ctx.drawImage(primaryImg, -drawW / 2, -drawH / 2, drawW, drawH);

        // Pixel-exact wheel spin strictly clipped inside Frost Pickup's 3 measured cyan rim ellipses (435x229)
        const wheelSpin = -elapsed * 0.025;
        const rims = [
          { nx: 229 / 435, ny: 175 / 229, rx: 25 / 435, ry: 32 / 229, tilt: -0.14 },
          { nx: 87 / 435, ny: 164 / 229, rx: 19 / 435, ry: 22 / 229, tilt: -0.09 },
          { nx: 373 / 435, ny: 132 / 229, rx: 14 / 435, ry: 22 / 229, tilt: -0.07 },
        ];
        rims.forEach((rm) => {
          drawPerspectiveWheelSpin(
            ctx,
            (rm.nx - 0.5) * drawW,
            (rm.ny - 0.5) * drawH,
            rm.rx * drawW,
            rm.ry * drawH,
            rm.tilt,
            wheelSpin,
            'rgba(56, 189, 248, 0.8)'
          );
        });

        drawHeadlightCone(ctx, (52 / 435 - 0.5) * drawW, (81 / 229 - 0.5) * drawH, Math.PI * 0.88, 145 * scale, 0.24, 'rgba(224,242,254,0.88)', 'rgba(34,211,238,0.28)', 0.78);
        drawHeadlightCone(ctx, (167 / 435 - 0.5) * drawW, (81 / 229 - 0.5) * drawH, Math.PI * 0.84, 165 * scale, 0.24, 'rgba(224,242,254,0.88)', 'rgba(34,211,238,0.28)', 0.78);
        ctx.restore();

        spawn(sx + drawW * 0.34, sy + drawH * 0.32, 2 + Math.random() * 2.5, -1.2 - Math.random() * 2.2, 5 + Math.random() * 8, 'rgba(186,230,253,0.42)', 26, 0.65, true);
      } else if (secondaryImg) {
        const et = easeInOutCubic((p - 0.76) / 0.24);
        const sx = cx;
        const sy = height * (0.55 + 0.14 * et);
        const scale = 0.96 + 0.38 * et;
        opacity = Math.max(0, 1 - et * 1.15);
        const drawW = Math.min(width * 0.84, height * 0.44, 330) * scale;
        const drawH = drawW * ((secondaryImg.naturalHeight || 230) / (secondaryImg.naturalWidth || 360));
        ctx.save();
        ctx.globalAlpha = opacity;
        ctx.drawImage(secondaryImg, sx - drawW / 2, sy - drawH / 2, drawW, drawH);
        drawHeadlightCone(ctx, sx - drawW * 0.26, sy - drawH * 0.12, Math.PI * 0.62, 165 * scale, 0.28, 'rgba(224,242,254,0.9)', 'rgba(34,211,238,0.3)', 0.85);
        drawHeadlightCone(ctx, sx + drawW * 0.26, sy - drawH * 0.12, Math.PI * 0.38, 165 * scale, 0.28, 'rgba(224,242,254,0.9)', 'rgba(34,211,238,0.3)', 0.85);
        ctx.restore();
      }
    } else if (scene === 'stealth_jet') {
      // BANKED SUPERSONIC JET FLYBY + WINGTIP CONTRAIL RIBBONS + MACH VAPOR CONE
      let sx = cx;
      let sy = cy;
      let scale = 1;
      let rot = 0;
      let opacity = 1;

      if (p < 0.30) {
        const t = easeOutCubic(p / 0.30);
        sx = width * (-0.28 + 0.78 * t);
        sy = height * (0.86 - 0.34 * t);
        scale = 0.44 + 0.58 * t;
        rot = -0.18 * (1 - t);
        opacity = Math.min(1, p * 6);
      } else if (p < 0.72) {
        const t = (p - 0.30) / 0.42;
        sx = cx + Math.sin(t * Math.PI * 2) * 10;
        sy = cy - 12 + Math.cos(t * Math.PI * 2) * 8;
        scale = 1.02 + Math.sin(t * Math.PI) * 0.08;
        rot = Math.sin(t * Math.PI * 2) * 0.08;
        if (t > 0.12 && fired === 0) {
          fired = 1;
          rings.push({ x: cx, y: cy, r: 22, maxR: width * 0.78, alpha: 0.88, color: '#22D3EE', width: 4 });
          rings.push({ x: cx, y: cy, r: 16, maxR: width * 0.65, alpha: 0.72, color: '#C084FC', width: 2.5 });
        }
      } else {
        const t = easeInOutCubic((p - 0.72) / 0.28);
        sx = cx + width * 0.88 * t;
        sy = cy - height * 0.6 * t;
        scale = 1.02 - 0.38 * t;
        rot = -0.24 * t;
        opacity = Math.max(0, 1 - t * 1.15);
      }

      if (primaryImg && opacity > 0.01) {
        const targetDim = Math.min(width * 0.8, height * 0.44, 305) * scale;
        const aspect = (primaryImg.naturalWidth || 1) / (primaryImg.naturalHeight || 1);
        const drawW = aspect >= 1 ? targetDim : targetDim * aspect;
        const drawH = aspect >= 1 ? targetDim / aspect : targetDim;

        // Wingtip contrail ribbons
        wingTrailL.push({ x: sx - drawW * 0.42, y: sy - drawH * 0.1, alpha: opacity * 0.6 });
        wingTrailR.push({ x: sx + drawW * 0.34, y: sy + drawH * 0.32, alpha: opacity * 0.6 });
        if (wingTrailL.length > 20) wingTrailL.shift();
        if (wingTrailR.length > 20) wingTrailR.shift();
        [wingTrailL, wingTrailR].forEach((tr) => {
          if (tr.length < 3) return;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          for (let i = 1; i < tr.length; i++) {
            const f = i / tr.length;
            ctx.strokeStyle = `rgba(186,230,253,${f * 0.55})`;
            ctx.lineWidth = f * 3;
            ctx.beginPath();
            ctx.moveTo(tr[i - 1].x, tr[i - 1].y);
            ctx.lineTo(tr[i].x, tr[i].y);
            ctx.stroke();
          }
          ctx.restore();
        });

        ctx.save();
        ctx.globalAlpha = opacity;
        ctx.translate(sx, sy);
        ctx.rotate(rot);
        ctx.drawImage(primaryImg, -drawW / 2, -drawH / 2, drawW, drawH);
        ctx.restore();

        for (let i = 0; i < 3; i++) {
          spawn(sx - 42 + (Math.random() - 0.5) * 16, sy + 44 + (Math.random() - 0.5) * 16, -4.5 - Math.random() * 3, 3.5 + Math.random() * 2.5, 2.5 + Math.random() * 3, Math.random() > 0.45 ? '#22D3EE' : '#D946EF', 24);
        }
      }
    } else if (scene === 'blue_yacht') {
      // NAUTICAL PITCH/ROLL OVER TRANSLUCENT SEA-FOAM V-WAKE & BOW WATER SPLASH
      let sx = cx;
      let sy = cy + 35;
      let scale = 1;
      let roll = 0;
      let opacity = 1;

      if (p < 0.34) {
        const t = easeOutCubic(p / 0.34);
        sx = width * (-0.32 + 0.82 * t);
        sy = cy + 38 + Math.sin(elapsed * 0.006) * 5;
        scale = 0.65 + 0.4 * t;
        roll = Math.sin(elapsed * 0.005) * 0.03;
        opacity = Math.min(1, p * 5);
      } else if (p < 0.74) {
        sx = cx + Math.sin((p - 0.34) * Math.PI * 2) * 12;
        sy = cy + 38 + Math.sin(elapsed * 0.006) * 6;
        scale = 1.05;
        roll = Math.sin(elapsed * 0.005) * 0.035;
      } else {
        const t = easeInOutCubic((p - 0.74) / 0.26);
        sx = cx + width * 0.9 * t;
        sy = cy + 38 + Math.sin(elapsed * 0.006) * 5;
        scale = 1.05 - 0.22 * t;
        opacity = Math.max(0, 1 - t * 1.15);
      }

      if (primaryImg && opacity > 0.01) {
        const targetDim = Math.min(width * 0.86, height * 0.44, 330) * scale;
        const aspect = (primaryImg.naturalWidth || 1) / (primaryImg.naturalHeight || 1);
        const drawW = aspect >= 1 ? targetDim : targetDim * aspect;
        const drawH = aspect >= 1 ? targetDim / aspect : targetDim;

        // Multi-layer foaming ocean V-wake directly below hull waterline (no solid box!)
        ctx.save();
        ctx.globalAlpha = opacity * 0.72;
        for (let wIdx = 0; wIdx < 4; wIdx++) {
          ctx.beginPath();
          const waveY = sy + drawH * 0.32 + wIdx * 9;
          for (let wx = sx - drawW * 0.56; wx <= sx + drawW * 0.56; wx += 12) {
            const wy = waveY + Math.sin(wx * 0.05 - elapsed * 0.009 + wIdx * 1.1) * 4.2;
            if (wx === sx - drawW * 0.56) ctx.moveTo(wx, wy);
            else ctx.lineTo(wx, wy);
          }
          ctx.strokeStyle = wIdx === 0 ? 'rgba(224,242,254,0.85)' : 'rgba(56,189,248,0.45)';
          ctx.lineWidth = wIdx === 0 ? 2.6 : 1.5;
          ctx.stroke();
        }
        ctx.restore();

        ctx.save();
        ctx.globalAlpha = opacity;
        ctx.translate(sx, sy);
        ctx.rotate(roll);
        ctx.drawImage(primaryImg, -drawW / 2, -drawH / 2, drawW, drawH);
        ctx.restore();

        spawn(sx + drawW * 0.28, sy + drawH * 0.34, -2.8 - Math.random() * 2, -1.6 - Math.random() * 1.4, 3 + Math.random() * 3.5, 'rgba(224,242,254,0.7)', 24, 0.3, true);
      }
    } else if (scene === 'star_rocket') {
      // 100% RELIABLE VOLUMETRIC SPACE ROCKET LAUNCH WITH MACH EXHAUST & BILLOWING LAUNCH SMOKE
      let sx = cx;
      let sy = height * 0.74;
      let scale = 1.08;
      let tilt = 0;
      let glow = 1;
      let opacity = 1;

      if (p < 0.26) {
        // Ignition pad buildup: intense engine spool shake & expanding white smoke clouds left/right
        const t = p / 0.26;
        sx = cx + Math.sin(elapsed * 0.08) * 3.2 * t;
        sy = height * 0.72 + Math.cos(elapsed * 0.07) * 2.4 * t;
        scale = 1.05 + 0.08 * t;
        glow = 0.4 + 0.8 * t;
        opacity = Math.min(1, p * 8);

        for (let i = 0; i < 3; i++) {
          const dir = i % 2 === 0 ? -1 : 1;
          spawn(
            cx + (Math.random() - 0.5) * 35,
            height * 0.79,
            dir * (1.8 + Math.random() * 3.6),
            -0.5 - Math.random() * 1.4,
            14 + Math.random() * 16,
            'rgba(226,232,240,0.48)',
            38,
            0.85,
            true
          );
        }
      } else if (p < 0.76) {
        // Vertical thrust acceleration up through room center with slight orbital bank
        const t = easeInOutCubic((p - 0.26) / 0.50);
        sx = cx + Math.sin(t * Math.PI) * 14 + Math.sin(elapsed * 0.06) * 2.2;
        sy = height * (0.72 - 0.34 * t);
        scale = 1.12 - 0.08 * t;
        tilt = Math.sin(t * Math.PI) * 0.05;
        glow = 1.15;

        if (t > 0.38 && fired === 0) {
          fired = 1;
          rings.push({ x: sx, y: sy + 20, r: 24, maxR: width * 0.82, alpha: 0.88, color: '#38BDF8', width: 4 });
          rings.push({ x: sx, y: sy + 20, r: 18, maxR: width * 0.65, alpha: 0.75, color: '#FACC15', width: 2.8 });
        }
        for (let i = 0; i < 3; i++) {
          spawn(sx + (Math.random() - 0.5) * 28, sy + 72, (Math.random() - 0.5) * 2.6, 3.8 + Math.random() * 3, 4 + Math.random() * 6, Math.random() > 0.4 ? 'rgba(254,240,138,0.65)' : 'rgba(186,230,253,0.55)', 30, 0.5, true);
        }
      } else {
        // Mach break & supersonic ascent out top of room
        const t = easeInOutCubic((p - 0.76) / 0.24);
        sx = cx + 14 * (1 - t);
        sy = height * (0.38 - 0.65 * t);
        scale = 1.04 - 0.38 * t;
        glow = 1.3;
        opacity = Math.max(0, 1 - t * 1.15);
        for (let i = 0; i < 3; i++) {
          spawn(sx + (Math.random() - 0.5) * 20, sy + 60, (Math.random() - 0.5) * 3, 5 + Math.random() * 3, 3.2, '#38BDF8', 24);
        }
      }

      if (opacity > 0.01) {
        ctx.save();
        ctx.globalAlpha = opacity;
        drawAerospaceRocket(ctx, sx, sy, scale, tilt, glow);
        ctx.restore();
      }
    }

    // Expanding shockwaves (grounded ellipses or radial sonic waves)
    for (let i = rings.length - 1; i >= 0; i--) {
      const rg = rings[i];
      rg.r += 7.8;
      rg.alpha *= 0.945;
      if (rg.r >= rg.maxR || rg.alpha <= 0.02) {
        rings.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = rg.alpha;
      ctx.strokeStyle = rg.color;
      ctx.lineWidth = rg.width;
      ctx.beginPath();
      if (rg.ellipseY) {
        ctx.ellipse(rg.x, rg.y, rg.r, rg.r * rg.ellipseY, 0, 0, Math.PI * 2);
      } else {
        ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Soft smoke & glowing spark particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.r = Math.max(0.8, pt.r + pt.grow);
      pt.life++;
      const a = Math.max(0, 1 - pt.life / pt.maxLife);
      if (pt.life >= pt.maxLife || a <= 0.02) {
        particles.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = a * (pt.soft ? 0.65 : 1);
      if (!pt.soft) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.shadowColor = pt.color;
        ctx.shadowBlur = 8;
      }
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (p < 1) {
      rafId = requestAnimationFrame(tick);
    }
  };

  rafId = requestAnimationFrame(tick);
  return () => {
    cancelled = true;
    cancelAnimationFrame(rafId);
    resizeObserver?.disconnect();
    window.removeEventListener('resize', syncCanvasMetrics);
  };
}

async function loadRawAvatarImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

async function getSvgaImageDimensions(
  videoItem: any,
  key: string
): Promise<{ width: number; height: number } | null> {
  const raw = videoItem?.images?.[key];
  if (!raw) return null;
  if (typeof raw !== 'string') {
    const w = raw.naturalWidth || raw.width || 0;
    const h = raw.naturalHeight || raw.height || 0;
    return w > 0 && h > 0 ? { width: w, height: h } : null;
  }
  const src = raw.startsWith('data:')
    ? raw
    : raw.startsWith('/9j/')
      ? `data:image/jpeg;base64,${raw}`
      : `data:image/png;base64,${raw}`;
  const img = await loadRawAvatarImage(src);
  if (!img) return null;
  const w = img.naturalWidth || img.width || 0;
  const h = img.naturalHeight || img.height || 0;
  return w > 0 && h > 0 ? { width: w, height: h } : null;
}

async function buildCircularAvatarCanvas(
  avatarUrl: string | undefined,
  userName: string,
  width: number,
  height: number
): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const cx = width / 2;
  const cy = height / 2;
  const r = Math.min(width, height) * 0.44;

  const img = avatarUrl ? await loadRawAvatarImage(avatarUrl) : null;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  if (img && img.width > 0 && img.height > 0) {
    const coverScale = Math.max((r * 2) / img.width, (r * 2) / img.height);
    const drawW = img.width * coverScale;
    const drawH = img.height * coverScale;
    ctx.drawImage(img, cx - drawW / 2, cy - drawH / 2, drawW, drawH);
  } else {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#FDE68A');
    grad.addColorStop(1, '#B45309');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const ch = (userName || 'V').trim().charAt(0).toUpperCase();
    ctx.fillStyle = '#1E140A';
    ctx.font = `900 ${Math.round(r * 0.9)}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ch, cx, cy + 1);
  }
  ctx.restore();

  // Subtle crisp rim so avatar nests cleanly into the SVGA socket
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
  ctx.lineWidth = Math.max(1.5, Math.min(width, height) * 0.025);
  ctx.stroke();

  return canvas;
}

function buildBannerNameCanvas(userName: string, width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const label = (userName || 'عضو VIP').trim();
  let fontSize = Math.round(height * 0.42);
  const minFont = Math.max(11, Math.round(height * 0.26));

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  try {
    (ctx as any).direction = 'rtl';
  } catch (_) {}

  while (fontSize > minFont) {
    ctx.font = `900 ${fontSize}px system-ui, -apple-system, "Segoe UI", Tahoma, sans-serif`;
    if (ctx.measureText(label).width <= width * 0.86) break;
    fontSize -= 1;
  }

  ctx.font = `900 ${fontSize}px system-ui, -apple-system, "Segoe UI", Tahoma, sans-serif`;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
  ctx.shadowBlur = Math.max(3, Math.round(height * 0.1));
  ctx.shadowOffsetY = 1;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(label, width / 2, height / 2 + 1, width * 0.92);

  return canvas;
}

function buildBannerEnterCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const fontSize = Math.max(10, Math.round(height * 0.68));
  ctx.font = `800 ${fontSize}px system-ui, -apple-system, "Segoe UI", Tahoma, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  try {
    (ctx as any).direction = 'rtl';
  } catch (_) {}
  ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
  ctx.shadowBlur = 2;
  ctx.fillStyle = '#FEF9C3';
  ctx.fillText('دخل الغرفة', width / 2, height / 2 + 1, width * 0.96);

  return canvas;
}

// Measured 21-frame motion curve for /vip-royal/v{1..8}/entry_bar.mp4 (640x140 @ 10fps, 2.1s)
// Each entry is [horizontalOffsetPxFromRest, opacity]
const VIP_ENTRY_BAR_KEYFRAMES: ReadonlyArray<readonly [number, number]> = [
  [-544, 0],
  [-497, 0.22],
  [-447, 0.39],
  [-397, 0.53],
  [-347, 0.65],
  [-297, 0.77],
  [-248, 0.86],
  [-198, 0.92],
  [-149, 0.98],
  [-99, 1],
  [-50, 1],
  [0, 1],
  [0, 1],
  [0, 1],
  [59, 1],
  [179, 0.96],
  [300, 0.64],
  [420, 0.41],
  [520, 0],
  [520, 0],
  [520, 0],
];

export const RoomEntranceOverlay: React.FC<RoomEntranceOverlayProps> = ({
  entrance,
  customEntrances = [],
  previewItem = null,
  zIndexClass = 'z-[10050]',
  onPlaybackStarted,
  onPlaybackFinished,
}) => {
  const { dir } = useAppI18n();
  const isPortrait = useIsPortraitViewport(0.68);
  const svgaHostRef = useRef<HTMLDivElement | null>(null);
  const bannerSvgaHostRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const vipBannerTextTrackRef = useRef<HTMLDivElement | null>(null);
  const [bannerSvgaReady, setBannerSvgaReady] = useState(false);
  const [bannerAspectRatio, setBannerAspectRatio] = useState<number>(5.6);
  const entranceMeta = previewItem || (entrance ? getStoreEntranceById(entrance.entranceId, customEntrances) : undefined);
  const vipTheme = entranceMeta?.vipLevel
    ? VIP_TIERS.find((t) => t.level === entranceMeta.vipLevel)?.theme
    : undefined;
  const veilAccentHex =
    vipTheme?.accentHex ||
    (entranceMeta?.stageTone === 'crimson'
      ? '#DC2626'
      : entranceMeta?.stageTone === 'emerald'
        ? '#10B981'
        : entranceMeta?.stageTone === 'sky'
          ? '#0EA5E9'
          : '#D4AF37');
  const veilSecondaryHex = vipTheme?.canopyTintHex || '#1E1038';

  const handleBannerFrameProgress = (currentTime: number, duration: number, ready: boolean) => {
    const trackEl = vipBannerTextTrackRef.current;
    if (!trackEl) return;
    if (!ready) {
      trackEl.style.transform = 'translate3d(0%, 0, 0)';
      trackEl.style.opacity = '1';
      return;
    }
    const frameStep = duration > 0.2 ? duration / VIP_ENTRY_BAR_KEYFRAMES.length : 0.1;
    const idx = Math.min(
      VIP_ENTRY_BAR_KEYFRAMES.length - 1,
      Math.max(0, Math.floor(currentTime / frameStep + 0.002))
    );
    const [dxPx, alpha] = VIP_ENTRY_BAR_KEYFRAMES[idx];
    const dxPct = (dxPx / 640) * 100;
    trackEl.style.transform = `translate3d(${dxPct.toFixed(3)}%, 0, 0)`;
    trackEl.style.opacity = String(alpha);
  };

  useEffect(() => {
    setBannerSvgaReady(false);
    setBannerAspectRatio(5.6);
    if (vipBannerTextTrackRef.current) {
      vipBannerTextTrackRef.current.style.transform = 'translate3d(0%, 0, 0)';
      vipBannerTextTrackRef.current.style.opacity = '1';
    }
    if (!entrance || !entranceMeta) return;

    const cleanups: Array<() => void> = [];

    // For custom videos or VIP Royal alpha-split videos, play native video audio unless muted
    if (entranceMeta.videoUrl || (entranceMeta.alphaVideoUrl && !entranceMeta.isEntryBanner)) {
      if (entranceMeta.videoEffect?.muteAudio) {
        if (entranceMeta.soundUrl) {
          cleanups.push(playAudioEffectUrl(entranceMeta.soundUrl, entranceMeta.soundScene));
        } else {
          playGiftSceneSound(entranceMeta.soundScene);
        }
      }
      return () => {
        cleanups.forEach((fn) => fn());
      };
    }

    if (entranceMeta.soundUrl) {
      cleanups.push(
        playAudioEffectUrl(
          entranceMeta.soundUrl,
          entranceMeta.isEntryBanner ? undefined : entranceMeta.soundScene
        )
      );
    } else if (entranceMeta.isEntryBanner) {
      cleanups.push(playAudioEffectUrl('/vip/sounds/vip_banner_chime.mp3'));
    } else {
      playGiftSceneSound(entranceMeta.soundScene);
    }

    // 1. Transparent Anatomical / Perspective Cutout Choreography Engine (NO video box!)
    if (entranceMeta.motionScene && canvasRef.current) {
      cleanups.push(
        runTransparentCutoutScene(
          canvasRef.current,
          entranceMeta.motionScene,
          entranceMeta.cutoutUrl || '',
          entranceMeta.secondaryUrl,
          entranceMeta.durationMs || 4700
        )
      );
    }

    // Helper to mount a transparent SVGA player into any host div
    const mountSvgaPlayer = (
      host: HTMLDivElement | null,
      svgaUrl: string | undefined,
      opts?: {
        overrides?: Record<string, string>;
        loops?: number;
        clearsAfterStop?: boolean;
        injectBannerSlots?: boolean;
        onStarted?: (videoItem: any) => void;
      }
    ) => {
      if (!svgaUrl || !host) return;
      ensureSvgaZipGlobals();

      let cancelled = false;
      const svgaLib = (SVGA as any)?.Parser ? (SVGA as any) : (window as any).SVGA;
      if (!svgaLib) return;

      host.innerHTML = '';
      host.setAttribute('dir', 'ltr');
      host.style.direction = 'ltr';
      host.style.textAlign = 'left';

      const player = new svgaLib.Player(host);
      player.loops = opts?.loops ?? 1;
      player.clearsAfterStop = opts?.clearsAfterStop ?? true;
      player.setContentMode('AspectFit');
      configureSharpSvgaResize(player, host, {
        maxDpr: 2.2,
        maxCanvasDim: 1360,
      });
      const syncSharpResize = () => {
        try {
          (player as any)?._resize?.();
        } catch (_) {}
      };

      const handleResize = () => {
        if (cancelled) return;
        syncSharpResize();
      };
      let ro: ResizeObserver | null = null;
      if (typeof ResizeObserver !== 'undefined') {
        ro = new ResizeObserver(handleResize);
        ro.observe(host);
      }
      window.addEventListener('resize', handleResize);
      syncSharpResize();

      const overridesEntries = Object.entries(opts?.overrides || {});
      const overridesPromise = Promise.all(
        overridesEntries.map(async ([key, url]) => [key, await loadCachedImage(url)] as const)
      ).catch(() => [] as const);

      const startItem = async (videoItem: any) => {
        const loadedOverrides = await overridesPromise;
        if (cancelled) return;
        try {
          player.clearDynamicObjects();
          player.setVideoItem(videoItem);
          const pickContentMode = () => {
            if (opts?.injectBannerSlots) return 'AspectFit';
            const vw = videoItem?.videoSize?.width || 0;
            const vh = videoItem?.videoSize?.height || 0;
            const cw = host.clientWidth || window.innerWidth || 390;
            const ch = host.clientHeight || window.innerHeight || 844;
            if (vw > 0 && vh > 0 && ch > 0) {
              const videoRatio = vw / vh;
              const viewRatio = cw / ch;
              const mismatch = Math.max(videoRatio / viewRatio, viewRatio / videoRatio);
              if (videoRatio <= 0.65 && viewRatio <= 0.68 && mismatch <= 1.32) {
                return 'AspectFill';
              }
            }
            return 'AspectFit';
          };
          player.setContentMode(pickContentMode());
          syncSharpResize();
          for (const [key, imgEl] of loadedOverrides) {
            player.setImage(imgEl, key);
          }

          if (opts?.injectBannerSlots) {
            const [tag1Size, tag2Size, enterSize] = await Promise.all([
              getSvgaImageDimensions(videoItem, 'tag1'),
              getSvgaImageDimensions(videoItem, 'tag2'),
              getSvgaImageDimensions(videoItem, 'enter'),
            ]);
            if (cancelled) return;

            if (tag1Size) {
              const avatarCanvas = await buildCircularAvatarCanvas(
                entrance.userAvatar,
                entrance.userName,
                tag1Size.width,
                tag1Size.height
              );
              if (cancelled) return;
              player.setImage(avatarCanvas, 'tag1');
            }
            if (tag2Size) {
              const nameCanvas = buildBannerNameCanvas(
                entrance.userName,
                tag2Size.width,
                tag2Size.height
              );
              player.setImage(nameCanvas, 'tag2');
            }
            if (enterSize && enterSize.width <= 110 && enterSize.height <= 32) {
              const enterCanvas = buildBannerEnterCanvas(enterSize.width, enterSize.height);
              player.setImage(enterCanvas, 'enter');
            }
          }

          player.startAnimation();
          opts?.onStarted?.(videoItem);
          requestAnimationFrame(() => {
            if (cancelled) return;
            try {
              player.setContentMode(pickContentMode());
              syncSharpResize();
            } catch (_) {}
          });
        } catch (_) {}
      };

      const cached = entranceSvgaCache.get(svgaUrl);
      if (cached) {
        setBoundedCache(entranceSvgaCache, svgaUrl, cached, MAX_ENTRANCE_SVGA_CACHE);
        startItem(cached);
      } else {
        const parser = new svgaLib.Parser();
        parser.load(
          svgaUrl,
          (videoItem: any) => {
            setBoundedCache(entranceSvgaCache, svgaUrl, videoItem, MAX_ENTRANCE_SVGA_CACHE);
            startItem(videoItem);
          },
          () => {}
        );
      }

      cleanups.push(() => {
        cancelled = true;
        ro?.disconnect();
        window.removeEventListener('resize', handleResize);
        try {
          player.stopAnimation(true);
          player.clear();
        } catch (_) {}
        if (host) host.innerHTML = '';
      });
    };

    // 2. Native Transparent SVGA Engine (full-stage ride)
    if (!entranceMeta.motionScene && !entranceMeta.isEntryBanner && entranceMeta.svgaUrl) {
      mountSvgaPlayer(svgaHostRef.current, entranceMeta.svgaUrl, {
        overrides: entranceMeta.spriteOverrides,
        loops: 1,
        clearsAfterStop: true,
      });
    }

    // 3. Compact Centered Room-Entry Banner Strip (عرض دخول رائع — مستمر بالتشغيل طوال مدة العرض)
    const bannerSvgaUrl = entranceMeta.isEntryBanner
      ? entranceMeta.svgaUrl
      : entranceMeta.entryBannerSvgaUrl;
    if (bannerSvgaUrl && bannerSvgaHostRef.current) {
      mountSvgaPlayer(bannerSvgaHostRef.current, bannerSvgaUrl, {
        loops: 0,
        clearsAfterStop: false,
        injectBannerSlots: true,
        onStarted: (videoItem) => {
          const vw = videoItem?.videoSize?.width;
          const vh = videoItem?.videoSize?.height;
          if (vw > 0 && vh > 0) {
            setBannerAspectRatio(vw / vh);
          }
          setBannerSvgaReady(true);
        },
      });
    }

    return () => {
      cleanups.forEach((fn) => fn());
    };
  }, [
    entrance?.id,
    entrance?.userName,
    entrance?.userAvatar,
    entranceMeta?.id,
    entranceMeta?.isEntryBanner,
    entranceMeta?.svgaUrl,
    entranceMeta?.entryBannerSvgaUrl,
    entranceMeta?.soundUrl,
  ]);

  const bannerAlphaVideoUrl = entranceMeta?.isEntryBanner
    ? entranceMeta.alphaVideoUrl
    : entranceMeta?.entryBannerAlphaVideoUrl;
  const hasCompactCenterBanner = Boolean(
    entranceMeta &&
      (entranceMeta.isEntryBanner ||
        entranceMeta.entryBannerSvgaUrl ||
        entranceMeta.entryBannerAlphaVideoUrl)
  );
  const compactBannerPreviewImg = entranceMeta?.isEntryBanner
    ? entranceMeta.previewImage
    : entranceMeta?.entryBannerImage;

  return (
    <AnimatePresence>
      {entrance && entranceMeta && (
        <motion.div
          key={entrance.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          className={`fixed inset-0 ${zIndexClass} pointer-events-none flex flex-col items-center justify-between overflow-hidden select-none`}
        >
          {/* Full-Stage Edge-to-Edge VIP Royal Video, Custom Video, SVGA Ride, or Cutout Canvas with Soft Edge Veil */}
          {!entranceMeta.isEntryBanner && (
            <>
              <FullScreenEdgeVeil
                accentHex={veilAccentHex}
                secondaryHex={veilSecondaryHex}
                strength={entranceMeta.vipLevel ? 1.05 : 0.92}
              />
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none overflow-hidden">
                <div
                  style={SOFT_STAGE_EDGE_MASK}
                  className="relative w-full h-full md:w-[min(100vw,calc(100dvh*0.64))] md:max-w-[560px] overflow-hidden flex items-center justify-center"
                >
                  {entranceMeta.alphaVideoUrl ? (
                    <div className="relative w-full h-full flex items-center justify-center overflow-hidden">
                      <AlphaVideoCanvas
                        videoUrl={entranceMeta.alphaVideoUrl}
                        loop={false}
                        muted={Boolean(entranceMeta.videoEffect?.muteAudio)}
                        fit={isPortrait ? 'cover' : 'contain'}
                        fadeEnvelope={true}
                        sharpen={0.28}
                        edgeSoftness={0.075}
                        className="w-full h-full"
                        onStarted={({ durationMs }) => onPlaybackStarted?.(durationMs)}
                        onFinished={() => onPlaybackFinished?.()}
                      />
                    </div>
                  ) : entranceMeta.videoUrl ? (
                    <div
                      className="relative w-full h-full flex items-center justify-center overflow-hidden"
                      style={{
                        transform: `scale(${entranceMeta.videoEffect?.scale ?? 1})`,
                      }}
                    >
                      <EntranceVideoCanvas
                        videoUrl={entranceMeta.videoUrl}
                        effect={entranceMeta.videoEffect || DEFAULT_VIDEO_EFFECT}
                        muted={Boolean(entranceMeta.videoEffect?.muteAudio)}
                        fit={isPortrait ? 'cover' : 'contain'}
                        className="w-full h-full"
                      />
                    </div>
                  ) : entranceMeta.motionScene ? (
                    <canvas
                      ref={canvasRef}
                      className="relative w-full h-full pointer-events-none"
                    />
                  ) : (
                    <div
                      ref={svgaHostRef}
                      dir="ltr"
                      style={{ direction: 'ltr', textAlign: 'left' }}
                      className="relative w-full h-full pointer-events-none overflow-hidden"
                    />
                  )}
                </div>
              </div>
            </>
          )}

          {/* Lower-Center VIP Room-Entry Banner Strip (~58% viewport, slightly below screen center):
              60fps crisp glide-in -> steady hold with metallic sheen -> smooth glide-out */}
          {hasCompactCenterBanner ? (
            <div
              dir="ltr"
              style={{
                top: 'max(55%, min(59.5%, calc(100% - 170px - var(--safe-bottom, 0px))))',
              }}
              className="fixed inset-x-0 -translate-y-1/2 z-30 flex justify-center pointer-events-none px-2"
            >
              {bannerAlphaVideoUrl && compactBannerPreviewImg ? (
                <motion.div
                  key={`${entrance.id}-vip-bar-smooth`}
                  initial={{ x: '84vw', opacity: 0, scale: 0.96 }}
                  animate={{
                    x: ['84vw', '0vw', '0vw', '-88vw'],
                    opacity: [0, 1, 1, 0],
                    scale: [0.96, 1, 1, 0.96],
                  }}
                  transition={{
                    duration: Math.max(2.6, (entranceMeta.durationMs || 5300) / 1000),
                    times: [0, 0.13, 0.87, 1],
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  style={{
                    width: 'min(92vw, 356px)',
                    aspectRatio: '404 / 100',
                    willChange: 'transform, opacity',
                  }}
                  className="relative flex items-center justify-center overflow-visible pointer-events-none"
                >
                  {/* Compensate for [144..545] transparent padding in 640x140 VIP entry_bar.webp so visible ribbon is razor-sharp & dead-center */}
                  <div
                    style={{
                      width: '159.6%',
                      aspectRatio: '640 / 140',
                      left: '-35.91%',
                      top: '50%',
                      transform: 'translateY(-50%)',
                    }}
                    className="absolute pointer-events-none"
                  >
                    <img
                      src={compactBannerPreviewImg}
                      alt={entranceMeta.name}
                      draggable={false}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain select-none"
                    />
                    {/* Subtle hardware-accelerated sheen sweep across visible ribbon */}
                    <div
                      style={{
                        left: '22.5%',
                        width: '62.7%',
                        top: '14%',
                        height: '72%',
                      }}
                      className="absolute overflow-hidden rounded-full pointer-events-none"
                    >
                      <motion.div
                        initial={{ x: '-120%' }}
                        animate={{ x: '230%' }}
                        transition={{
                          duration: 1.55,
                          delay: 0.45,
                          repeat: 1,
                          repeatDelay: 1.1,
                          ease: 'easeInOut',
                        }}
                        className="w-1/3 h-full bg-gradient-to-r from-transparent via-amber-100/25 to-transparent skew-x-[-22deg]"
                      />
                    </div>
                    {/* Pixel-locked Avatar + Arabic Entry Text inside the exact ribbon slot */}
                    <div
                      dir={dir}
                      style={{
                        left: '35.6%',
                        width: '34.4%',
                        top: '30.0%',
                        height: '38.6%',
                      }}
                      className="absolute z-20 flex items-center justify-center gap-1.5 px-1.5"
                    >
                      <div className="w-[22px] h-[22px] rounded-full border border-amber-200/90 overflow-hidden bg-black/60 shrink-0 shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
                        {entrance.userAvatar ? (
                          <img
                            src={entrance.userAvatar}
                            alt={entrance.userName}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Crown size={11} className="m-auto text-amber-300 mt-1" />
                        )}
                      </div>
                      <div className="min-w-0 flex flex-col justify-center leading-tight text-start">
                        <span className="text-[10px] font-black text-white truncate [text-shadow:0_1px_3px_rgba(0,0,0,0.98)]" data-no-translate="true">
                          {entrance.userName}
                        </span>
                        <span className="text-[8.5px] font-bold text-amber-100/95 truncate [text-shadow:0_1px_3px_rgba(0,0,0,0.98)]">
                          دخل الغرفة
                        </span>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  initial={bannerAlphaVideoUrl ? { opacity: 0, scale: 0.96 } : { x: 110, opacity: 0, scale: 0.92 }}
                  animate={bannerAlphaVideoUrl ? { opacity: 1, scale: 1 } : { x: 0, opacity: 1, scale: 1 }}
                  exit={bannerAlphaVideoUrl ? { opacity: 0, scale: 0.96 } : { x: -120, opacity: 0, scale: 0.92 }}
                  transition={bannerAlphaVideoUrl ? { duration: 0.16 } : { type: 'spring', stiffness: 270, damping: 24 }}
                  className={`w-full flex justify-center ${
                    bannerAlphaVideoUrl ? 'max-w-[390px]' : 'max-w-[310px]'
                  } pointer-events-none`}
                >
                  {bannerAlphaVideoUrl ? (
                    <div
                      style={{ aspectRatio: '640 / 140' }}
                      className="relative w-[92%] max-w-[356px] flex items-center justify-center overflow-hidden"
                    >
                      <AlphaVideoCanvas
                        videoUrl={bannerAlphaVideoUrl}
                        posterUrl={compactBannerPreviewImg}
                        alt={entranceMeta.name}
                        loop={false}
                        muted={true}
                        sharpen={0.34}
                        holdSegment={{
                          holdAtRatio: 11.5 / 21,
                          totalDurationMs: entranceMeta.durationMs || 5300,
                        }}
                        onFrameProgress={handleBannerFrameProgress}
                        className="w-full h-full"
                      />
                      <div
                        ref={vipBannerTextTrackRef}
                        style={{ willChange: 'transform, opacity' }}
                        className="absolute inset-0 z-20 pointer-events-none"
                      >
                        <div
                          dir={dir}
                          style={{
                            left: '35.6%',
                            width: '34.4%',
                            top: '30.0%',
                            height: '38.6%',
                          }}
                          className="absolute flex items-center justify-center gap-1.5 px-1.5"
                        >
                          <div className="w-[22px] h-[22px] rounded-full border border-amber-200/90 overflow-hidden bg-black/60 shrink-0 shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
                            {entrance.userAvatar ? (
                              <img
                                src={entrance.userAvatar}
                                alt={entrance.userName}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Crown size={11} className="m-auto text-amber-300 mt-1" />
                            )}
                          </div>
                          <div className="min-w-0 flex flex-col justify-center leading-tight text-start">
                            <span className="text-[10px] font-black text-white truncate [text-shadow:0_1px_3px_rgba(0,0,0,0.98)]" data-no-translate="true">
                              {entrance.userName}
                            </span>
                            <span className="text-[8.5px] font-bold text-amber-100/95 truncate [text-shadow:0_1px_3px_rgba(0,0,0,0.98)]">
                              دخل الغرفة
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div
                      style={{ aspectRatio: String(bannerAspectRatio) }}
                      className="relative w-full flex items-center justify-center"
                    >
                      {compactBannerPreviewImg && !bannerSvgaReady && (
                        <img
                          src={compactBannerPreviewImg}
                          alt={entranceMeta.name}
                          className="w-full h-full object-contain opacity-80"
                        />
                      )}
                      <div
                        ref={bannerSvgaHostRef}
                        dir="ltr"
                        style={{ direction: 'ltr', textAlign: 'left' }}
                        className="absolute inset-0 w-full h-full pointer-events-none overflow-hidden"
                      />
                    </div>
                  )}
                </motion.div>
              )}
            </div>
          ) : (
            /* Standard Top-Center Streamer Plaque for Non-VIP Store/Custom Entrances */
            <motion.div
              initial={{ x: 140, opacity: 0, scale: 0.92 }}
              animate={{ x: 0, opacity: 1, scale: 1 }}
              exit={{ x: -160, opacity: 0, scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 260, damping: 24 }}
              dir={dir}
              style={{
                marginTop: 'calc(3rem + var(--safe-top, env(safe-area-inset-top, 0px)))',
              }}
              className="relative z-20 mx-4 max-w-sm w-[calc(100%-2rem)]"
            >
              <div className="relative rounded-2xl p-[1.5px] bg-gradient-to-r from-[#F6D365] via-[#FFF3B0] to-[#D4AF37] shadow-[0_14px_40px_rgba(0,0,0,0.7)]">
                <div className="rounded-[15px] bg-[#140F0A]/[0.96] px-4 py-3 flex items-center gap-3.5 relative overflow-hidden">
                  <motion.div
                    initial={{ x: '120%' }}
                    animate={{ x: '-140%' }}
                    transition={{ duration: 1.8, repeat: 1, ease: 'easeInOut', delay: 0.2 }}
                    className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-amber-200/20 to-transparent skew-x-[-20deg] pointer-events-none"
                  />

                  <div className="w-12 h-12 flex items-center justify-center shrink-0">
                    <AvatarWithFrame
                      src={entrance.userAvatar}
                      name={entrance.userName}
                      frameId={entrance.equippedFrameId}
                      size={42}
                      avatarClassName="border-2 border-[#D4AF37] bg-black"
                    />
                  </div>
                  <div className="min-w-0 flex-1 text-start relative z-10">
                    <div className="flex items-center gap-1.5">
                      <Crown size={14} className="text-[#F6D365] shrink-0" />
                      <span className="text-sm font-black text-white truncate" data-no-translate="true">
                        {entrance.userName}
                      </span>
                    </div>
                    <p
                      className={`text-xs font-extrabold bg-gradient-to-l ${entranceMeta.accentGradient} bg-clip-text text-transparent truncate mt-0.5`}
                    >
                      {entranceMeta.bannerPhrase}
                    </p>
                  </div>
                  <Sparkles size={18} className="text-[#F6D365] shrink-0 opacity-85" />
                </div>
              </div>
            </motion.div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
