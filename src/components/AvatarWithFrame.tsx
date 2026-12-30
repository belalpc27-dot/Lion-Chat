import React, { useEffect, useRef, useState } from 'react';
import SVGA from 'svgaplayerweb';
import { User as UserIcon } from 'lucide-react';
import { getStoreFrameById, FrameMotionType } from '../data/storeCatalog.ts';
import { ensureSvgaZipGlobals } from '../utils/svgaZipPolyfill.ts';
import { AlphaVideoCanvas } from './AlphaVideoCanvas.tsx';
import { CustomFrameArtwork } from './CustomFrameArtwork.tsx';
import { shouldPauseMediaForElement, subscribeMediaPause } from '../utils/perfPause.ts';
import { getAdaptiveMaxDim } from '../utils/deviceTier.ts';

ensureSvgaZipGlobals();

const MAX_SVGA_FRAME_CACHE = 24;
const svgaFrameEntityCache = new Map<string, any>();
const svgaFrameInFlight = new Map<string, Promise<any>>();

function loadCachedSvgaFrame(svgaUrl: string, svgaLib: any): Promise<any> {
  const existing = svgaFrameEntityCache.get(svgaUrl);
  if (existing) {
    svgaFrameEntityCache.delete(svgaUrl);
    svgaFrameEntityCache.set(svgaUrl, existing);
    return Promise.resolve(existing);
  }

  const pending = svgaFrameInFlight.get(svgaUrl);
  if (pending) return pending;

  const promise = new Promise<any>((resolve, reject) => {
    ensureSvgaZipGlobals();
    const parser = new svgaLib.Parser();
    parser.load(
      svgaUrl,
      (videoItem: any) => {
        if (svgaFrameEntityCache.size >= MAX_SVGA_FRAME_CACHE) {
          const oldestKey = svgaFrameEntityCache.keys().next().value;
          if (oldestKey) svgaFrameEntityCache.delete(oldestKey);
        }
        svgaFrameEntityCache.set(svgaUrl, videoItem);
        resolve(videoItem);
      },
      (err: any) => reject(err || new Error(`Failed SVGA frame ${svgaUrl}`))
    );
  });

  svgaFrameInFlight.set(svgaUrl, promise);
  promise.finally(() => svgaFrameInFlight.delete(svgaUrl));
  return promise;
}

import royalCrownImg from '../assets/images/frame_royal_crown_1795374422662.jpg';
import imperialDragonImg from '../assets/images/frame_imperial_dragon_1795374422880.jpg';
import phoenixWingsImg from '../assets/images/frame_phoenix_wings_1795374423326.jpg';
import angelHaloImg from '../assets/images/frame_angel_halo_1795374424411.jpg';
import goldenLionImg from '../assets/images/frame_golden_lion_1795374424925.jpg';
import cyberGalaxyImg from '../assets/images/frame_cyber_galaxy_1795374425277.jpg';
import celestialAstrolabeImg from '../assets/images/frame_celestial_astrolabe_1795374971120.jpg';
import emeraldVortexImg from '../assets/images/frame_emerald_vortex_1795374971044.jpg';

export const FRAME_ASSET_MAP: Record<string, string> = {
  royal_crown: royalCrownImg,
  imperial_dragon: imperialDragonImg,
  phoenix_wings: phoenixWingsImg,
  angel_halo: angelHaloImg,
  golden_lion: goldenLionImg,
  cyber_galaxy: cyberGalaxyImg,
  celestial_astrolabe: celestialAstrolabeImg,
  emerald_vortex: emeraldVortexImg,
};

const KEY_ALL_BLACK_FRAMES = new Set([
  'cyber_galaxy',
  'celestial_astrolabe',
  'emerald_vortex',
]);

const TALL_TOP_FRAMES = new Set(['royal_crown']);

export interface CutoutFrameMetrics {
  dataUrl: string;
  leftWingUrl?: string;
  rightWingUrl?: string;
  outerRingUrl?: string;
  scaleRatio: number;
}

const cutoutMetricsCache = new Map<string, CutoutFrameMetrics>();
const inFlightCutoutPromises = new Map<string, Promise<CutoutFrameMetrics>>();

function canvasToDataUrl(w: number, h: number, buf: Uint8ClampedArray): string {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  const imgData = ctx.createImageData(w, h);
  imgData.data.set(buf);
  ctx.putImageData(imgData, 0, 0);
  return c.toDataURL('image/png');
}

const cutoutJobQueue: Array<() => void> = [];
let cutoutJobRunning = false;

function runNextCutoutJob() {
  if (cutoutJobRunning || cutoutJobQueue.length === 0) return;
  cutoutJobRunning = true;
  const job = cutoutJobQueue.shift()!;
  const exec = () => {
    try {
      job();
    } finally {
      cutoutJobRunning = false;
      runNextCutoutJob();
    }
  };
  const win = typeof window !== 'undefined' ? (window as any) : null;
  if (win && typeof win.requestIdleCallback === 'function') {
    win.requestIdleCallback(exec, { timeout: 120 });
  } else {
    setTimeout(exec, 16);
  }
}

function enqueueCutoutWork(fn: () => void) {
  cutoutJobQueue.push(fn);
  runNextCutoutJob();
}

function buildCutoutFrameMetrics(
  frameId: string,
  srcUrl: string,
  fallbackScale: number
): Promise<CutoutFrameMetrics> {
  const cached = cutoutMetricsCache.get(frameId);
  if (cached) return Promise.resolve(cached);

  const existingPromise = inFlightCutoutPromises.get(frameId);
  if (existingPromise) return existingPromise;

  const promise = new Promise<CutoutFrameMetrics>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      enqueueCutoutWork(() => {
      try {
        const srcSize = getAdaptiveMaxDim(360, 280, 240);
        const srcCanvas = document.createElement('canvas');
        srcCanvas.width = srcSize;
        srcCanvas.height = srcSize;
        const srcCtx = srcCanvas.getContext('2d');
        if (!srcCtx) {
          resolve({ dataUrl: srcUrl, scaleRatio: fallbackScale });
          return;
        }
        srcCtx.drawImage(img, 0, 0, srcSize, srcSize);
        const srcData = srcCtx.getImageData(0, 0, srcSize, srcSize);
        const d = srcData.data;
        const total = srcSize * srcSize;
        const visited = new Uint8Array(total);
        const queue = new Int32Array(total);
        let head = 0;
        let tail = 0;

        const isDarkBg = (i4: number) => d[i4] < 24 && d[i4 + 1] < 24 && d[i4 + 2] < 24;

        // Pass 1: Flood-fill outer pure-black backdrop
        const pushOuter = (p: number) => {
          if (visited[p]) return;
          if (isDarkBg(p * 4)) {
            visited[p] = 1;
            queue[tail++] = p;
          }
        };
        for (let x = 0; x < srcSize; x++) {
          pushOuter(x);
          pushOuter((srcSize - 1) * srcSize + x);
        }
        for (let y = 0; y < srcSize; y++) {
          pushOuter(y * srcSize);
          pushOuter(y * srcSize + (srcSize - 1));
        }
        while (head < tail) {
          const p = queue[head++];
          d[p * 4 + 3] = 0;
          const px = p % srcSize;
          const py = (p / srcSize) | 0;
          if (px > 0) pushOuter(p - 1);
          if (px < srcSize - 1) pushOuter(p + 1);
          if (py > 0) pushOuter(p - srcSize);
          if (py < srcSize - 1) pushOuter(p + srcSize);
        }

        // Pass 2: Symmetric inner circle detection (zero tilt, zero drift)
        let seedX = srcSize / 2;
        let seedY = TALL_TOP_FRAMES.has(frameId) ? Math.round(srcSize * 0.57) : srcSize / 2;

        const yCenters: number[] = [];
        for (let sx = seedX - 18; sx <= seedX + 18; sx += 6) {
          let yTop = seedY;
          while (yTop > 30 && isDarkBg((yTop * srcSize + sx) * 4)) yTop--;
          let yBot = seedY;
          while (yBot < srcSize - 30 && isDarkBg((yBot * srcSize + sx) * 4)) yBot++;
          if (yBot - yTop > 90 && yBot - yTop < srcSize * 0.85) {
            yCenters.push((yTop + yBot) / 2);
          }
        }
        if (yCenters.length > 0) {
          yCenters.sort((a, b) => a - b);
          seedY = yCenters[Math.floor(yCenters.length / 2)];
        }

        const xCenters: number[] = [];
        for (let sy = Math.round(seedY) - 18; sy <= Math.round(seedY) + 18; sy += 6) {
          if (sy < 20 || sy >= srcSize - 20) continue;
          let xL = Math.round(seedX);
          while (xL > 20 && isDarkBg((sy * srcSize + xL) * 4)) xL--;
          let xR = Math.round(seedX);
          while (xR < srcSize - 20 && isDarkBg((sy * srcSize + xR) * 4)) xR++;
          if (xR - xL > 90 && xR - xL < srcSize * 0.85) {
            xCenters.push((xL + xR) / 2);
          }
        }
        if (xCenters.length > 0) {
          xCenters.sort((a, b) => a - b);
          seedX = xCenters[Math.floor(xCenters.length / 2)];
        }

        const innerRadii: number[] = [];
        const outerRadii: number[] = [];
        const maxRay = Math.min(srcSize - 4, Math.round(srcSize * 0.65));

        for (let a = 0; a < 72; a++) {
          const rad = (a * 5 * Math.PI) / 180;
          const dx = Math.cos(rad);
          const dy = Math.sin(rad);
          let rIn = -1;
          let rOut = 0;
          for (let r = 28; r < maxRay; r++) {
            const px = Math.round(seedX + dx * r);
            const py = Math.round(seedY + dy * r);
            if (px < 1 || px >= srcSize - 1 || py < 1 || py >= srcSize - 1) break;
            const p = py * srcSize + px;
            if (!visited[p]) {
              const i4 = p * 4;
              if (Math.max(d[i4], d[i4 + 1], d[i4 + 2]) > 26) {
                if (rIn < 0) rIn = r;
                rOut = r;
              }
            }
          }
          if (rIn > 32) innerRadii.push(rIn);
          if (rOut > 50) outerRadii.push(rOut);
        }

        innerRadii.sort((a, b) => a - b);
        outerRadii.sort((a, b) => a - b);

        const rHoleSrc =
          innerRadii.length > 10
            ? Math.max(40, innerRadii[Math.floor(innerRadii.length * 0.28)] - 1.5)
            : srcSize * 0.24;
        const rOuterMax =
          outerRadii.length > 10
            ? Math.max(rHoleSrc + 28, outerRadii[Math.floor(outerRadii.length * 0.97)] + 2)
            : srcSize * 0.48;

        const keyAllBlack = KEY_ALL_BLACK_FRAMES.has(frameId);
        const rHoleLimitSq = (rHoleSrc - 1) * (rHoleSrc - 1);
        for (let y = 0; y < srcSize; y++) {
          const dyS = y - seedY;
          const dySSq = dyS * dyS;
          for (let x = 0; x < srcSize; x++) {
            const p = y * srcSize + x;
            if (visited[p]) continue;
            const dxS = x - seedX;
            const i4 = p * 4;
            if (dxS * dxS + dySSq < rHoleLimitSq) {
              d[i4 + 3] = 0;
              visited[p] = 1;
            } else if (keyAllBlack && d[i4] < 15 && d[i4 + 1] < 15 && d[i4 + 2] < 15) {
              d[i4 + 3] = 0;
              visited[p] = 1;
            }
          }
        }

        for (let y = 1; y < srcSize - 1; y++) {
          for (let x = 1; x < srcSize - 1; x++) {
            const p = y * srcSize + x;
            if (visited[p]) continue;
            if (visited[p - 1] || visited[p + 1] || visited[p - srcSize] || visited[p + srcSize]) {
              const i4 = p * 4;
              const lum = Math.max(d[i4], d[i4 + 1], d[i4 + 2]);
              if (lum < 54) {
                d[i4 + 3] = Math.min(255, Math.max(30, ((lum - 14) / 40) * 255)) | 0;
              }
            }
          }
        }

        // Pass 3: Polar-normalize onto centered 320x320 buffers (+ articulated parts for animated frames!)
        const outSize = 320;
        const outCenter = outSize / 2;
        const rAvatarOut = TALL_TOP_FRAMES.has(frameId) ? 109 : 114;
        const rEdgeOut = 158;
        const outBand = rEdgeOut - rAvatarOut;
        const srcBand = Math.max(12, rOuterMax - rHoleSrc);

        const needWings = frameId === 'phoenix_wings';
        const needDualRings = frameId === 'celestial_astrolabe' || frameId === 'emerald_vortex';

        const baseBuf = new Uint8ClampedArray(outSize * outSize * 4);
        const leftWingBuf = needWings ? new Uint8ClampedArray(outSize * outSize * 4) : null;
        const rightWingBuf = needWings ? new Uint8ClampedArray(outSize * outSize * 4) : null;
        const outerRingBuf = needDualRings ? new Uint8ClampedArray(outSize * outSize * 4) : null;

        const rMinSq = (rAvatarOut - 0.8) * (rAvatarOut - 0.8);
        const rMaxSq = (rEdgeOut + 0.5) * (rEdgeOut + 0.5);

        for (let oy = 0; oy < outSize; oy++) {
          const dy = oy - outCenter;
          const dySq = dy * dy;
          for (let ox = 0; ox < outSize; ox++) {
            const dx = ox - outCenter;
            const rSq = dx * dx + dySq;
            if (rSq < rMinSq || rSq > rMaxSq) continue;
            const rOut = Math.sqrt(rSq);

            const t = Math.max(0, Math.min(1, (rOut - rAvatarOut) / outBand));
            const rSrc = rHoleSrc + t * srcBand;
            const ux = rOut > 0.001 ? dx / rOut : 1;
            const uy = rOut > 0.001 ? dy / rOut : 0;

            const sx = seedX + ux * rSrc;
            const sy = seedY + uy * rSrc;
            if (sx < 0 || sx >= srcSize - 1 || sy < 0 || sy >= srcSize - 1) continue;

            const x0 = sx | 0;
            const y0 = sy | 0;
            const fx = sx - x0;
            const fy = sy - y0;

            const idx00 = (y0 * srcSize + x0) * 4;
            const idx10 = idx00 + 4;
            const idx01 = idx00 + srcSize * 4;
            const idx11 = idx01 + 4;

            const w00 = (1 - fx) * (1 - fy);
            const w10 = fx * (1 - fy);
            const w01 = (1 - fx) * fy;
            const w11 = fx * fy;

            let a = d[idx00 + 3] * w00 + d[idx10 + 3] * w10 + d[idx01 + 3] * w01 + d[idx11 + 3] * w11;
            if (rOut < rAvatarOut + 0.8) {
              a *= Math.max(0, Math.min(1, (rOut - (rAvatarOut - 0.8)) / 1.6));
            }
            if (a < 3) continue;

            const aSum =
              d[idx00 + 3] * w00 +
              d[idx10 + 3] * w10 +
              d[idx01 + 3] * w01 +
              d[idx11 + 3] * w11;
            if (aSum <= 0.01) continue;

            const invA = 1 / aSum;
            const rCol =
              ((d[idx00] * d[idx00 + 3] * w00 +
                d[idx10] * d[idx10 + 3] * w10 +
                d[idx01] * d[idx01 + 3] * w01 +
                d[idx11] * d[idx11 + 3] * w11) *
                invA) |
              0;
            const gCol =
              ((d[idx00 + 1] * d[idx00 + 3] * w00 +
                d[idx10 + 1] * d[idx10 + 3] * w10 +
                d[idx01 + 1] * d[idx01 + 3] * w01 +
                d[idx11 + 1] * d[idx11 + 3] * w11) *
                invA) |
              0;
            const bCol =
              ((d[idx00 + 2] * d[idx00 + 3] * w00 +
                d[idx10 + 2] * d[idx10 + 3] * w10 +
                d[idx01 + 2] * d[idx01 + 3] * w01 +
                d[idx11 + 2] * d[idx11 + 3] * w11) *
                invA) |
              0;

            const oIdx = (oy * outSize + ox) * 4;
            const alphaByte = Math.min(255, Math.max(0, Math.round(a)));

            if (needWings && leftWingBuf && rightWingBuf) {
              // Inner circular ring (r <= 129), top ruby (uy < -0.68), and bottom tail (uy > 0.54) stay fixed on baseBuf!
              // Left & Right wing feathers (outer arc r >= 125) go cleanly to leftWingBuf & rightWingBuf so they flap smoothly!
              const radBlend = clamp01((rOut - 125) / 6);
              const topBlend = clamp01((-0.68 - uy) / 0.14);
              const botBlend = clamp01((uy - 0.54) / 0.14);
              const sideBlend = clamp01((Math.abs(ux) - 0.34) / 0.14);
              const wingWeight = radBlend * sideBlend * (1 - topBlend) * (1 - botBlend);
              const baseWeight = 1 - wingWeight;

              if (baseWeight > 0.02) {
                baseBuf[oIdx] = rCol;
                baseBuf[oIdx + 1] = gCol;
                baseBuf[oIdx + 2] = bCol;
                baseBuf[oIdx + 3] = Math.round(alphaByte * baseWeight);
              }
              if (wingWeight > 0.02) {
                const target = ux < 0 ? leftWingBuf : rightWingBuf;
                target[oIdx] = rCol;
                target[oIdx + 1] = gCol;
                target[oIdx + 2] = bCol;
                target[oIdx + 3] = Math.round(alphaByte * wingWeight);
              }
            } else if (needDualRings && outerRingBuf) {
              // Concentric mechanical split: inner ring vs outer ring rotate independently!
              const splitR = frameId === 'celestial_astrolabe' ? 137 : 133;
              const outerWeight = clamp01((rOut - (splitR - 3)) / 6);
              const innerWeight = 1 - outerWeight;
              if (innerWeight > 0.02) {
                baseBuf[oIdx] = rCol;
                baseBuf[oIdx + 1] = gCol;
                baseBuf[oIdx + 2] = bCol;
                baseBuf[oIdx + 3] = Math.round(alphaByte * innerWeight);
              }
              if (outerWeight > 0.02) {
                outerRingBuf[oIdx] = rCol;
                outerRingBuf[oIdx + 1] = gCol;
                outerRingBuf[oIdx + 2] = bCol;
                outerRingBuf[oIdx + 3] = Math.round(alphaByte * outerWeight);
              }
            } else {
              baseBuf[oIdx] = rCol;
              baseBuf[oIdx + 1] = gCol;
              baseBuf[oIdx + 2] = bCol;
              baseBuf[oIdx + 3] = alphaByte;
            }
          }
        }

        const scaleRatio = outSize / (rAvatarOut * 2);
        const metrics: CutoutFrameMetrics = {
          dataUrl: canvasToDataUrl(outSize, outSize, baseBuf) || srcUrl,
          leftWingUrl: leftWingBuf ? canvasToDataUrl(outSize, outSize, leftWingBuf) : undefined,
          rightWingUrl: rightWingBuf ? canvasToDataUrl(outSize, outSize, rightWingBuf) : undefined,
          outerRingUrl: outerRingBuf ? canvasToDataUrl(outSize, outSize, outerRingBuf) : undefined,
          scaleRatio,
        };
        cutoutMetricsCache.set(frameId, metrics);
        resolve(metrics);
      } catch {
        resolve({ dataUrl: srcUrl, scaleRatio: fallbackScale });
      }
      });
    };
    img.onerror = () => resolve({ dataUrl: srcUrl, scaleRatio: fallbackScale });
    img.src = srcUrl;
  });

  inFlightCutoutPromises.set(frameId, promise);
  promise.finally(() => inFlightCutoutPromises.delete(frameId));
  return promise;
}

function clamp01(v: number) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function useCutoutFrameMetrics(frameId?: string | null): CutoutFrameMetrics | null {
  const frameMeta = getStoreFrameById(frameId);
  const preCutoutUrl = frameMeta?.preCutoutUrl;
  const rawUrl = preCutoutUrl || (frameId ? FRAME_ASSET_MAP[frameId] : undefined);
  const fallbackScale = frameMeta?.fallbackScaleRatio || 1.40;

  const [metrics, setMetrics] = useState<CutoutFrameMetrics | null>(() => {
    if (!frameId || !rawUrl) return null;
    if (preCutoutUrl) {
      return { dataUrl: preCutoutUrl, scaleRatio: fallbackScale };
    }
    return cutoutMetricsCache.get(frameId) || null;
  });

  useEffect(() => {
    if (!frameId || !rawUrl) {
      setMetrics(null);
      return;
    }
    if (preCutoutUrl) {
      setMetrics({ dataUrl: preCutoutUrl, scaleRatio: fallbackScale });
      return;
    }
    const existing = cutoutMetricsCache.get(frameId);
    if (existing) {
      setMetrics(existing);
      return;
    }
    let cancelled = false;
    buildCutoutFrameMetrics(frameId, rawUrl, fallbackScale).then((resolved) => {
      if (!cancelled) {
        setMetrics(resolved);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [frameId, rawUrl, preCutoutUrl, fallbackScale]);

  return metrics;
}

const OrbitalCometEffects: React.FC<{
  motionType: FrameMotionType;
  size: number;
  boxSize: number;
}> = React.memo(({ motionType, size, boxSize }) => {
  if (motionType === 'galaxy_orbit') {
    const orbitR = Math.round(size * 0.62);
    return (
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div
          style={{ width: orbitR * 2, height: orbitR * 2, '--lion-dur': '4.8s' } as React.CSSProperties}
          className="relative lion-spin-cw"
        >
          <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible">
            <defs>
              <linearGradient id="galaxyComet1" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#22D3EE" stopOpacity="0" />
                <stop offset="100%" stopColor="#A5F3FC" stopOpacity="1" />
              </linearGradient>
              <linearGradient id="galaxyComet2" x1="1" y1="1" x2="0" y2="1">
                <stop offset="0%" stopColor="#C084FC" stopOpacity="0" />
                <stop offset="100%" stopColor="#F0ABFC" stopOpacity="1" />
              </linearGradient>
            </defs>
            <path
              d="M 18 18 A 45 45 0 0 1 82 18"
              fill="none"
              stroke="url(#galaxyComet1)"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <circle cx="82" cy="18" r="3" fill="#E0F2FE" />
            <path
              d="M 82 82 A 45 45 0 0 1 18 82"
              fill="none"
              stroke="url(#galaxyComet2)"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <circle cx="18" cy="82" r="2.8" fill="#F5D0FE" />
          </svg>
        </div>
      </div>
    );
  }

  if (motionType === 'emerald_vortex') {
    const orbitR = Math.round(size * 0.63);
    return (
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div
          style={{ width: orbitR * 2, height: orbitR * 2, '--lion-dur': '4.5s' } as React.CSSProperties}
          className="relative lion-spin-ccw"
        >
          <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible">
            <defs>
              <linearGradient id="emArc" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#10B981" stopOpacity="0" />
                <stop offset="100%" stopColor="#6EE7B7" stopOpacity="1" />
              </linearGradient>
            </defs>
            <path
              d="M 20 16 A 46 46 0 0 1 80 16"
              fill="none"
              stroke="url(#emArc)"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <circle cx="80" cy="16" r="2.8" fill="#A7F3D0" />
            <path
              d="M 80 84 A 46 46 0 0 1 20 84"
              fill="none"
              stroke="url(#emArc)"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <circle cx="20" cy="84" r="2.8" fill="#FDE68A" />
          </svg>
        </div>
      </div>
    );
  }

  if (motionType === 'phoenix_ember') {
    const riseY = `${-Math.round(boxSize * 0.42)}px`;
    return (
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        {[
          { left: '8%', top: '62%', delay: '0s' },
          { left: '88%', top: '62%', delay: '0.55s' },
          { left: '16%', top: '48%', delay: '1.1s' },
          { left: '82%', top: '48%', delay: '1.6s' },
        ].map((sp, i) => (
          <span
            key={i}
            style={{ left: sp.left, top: sp.top, animationDelay: sp.delay, '--ember-rise-y': riseY } as React.CSSProperties}
            className="absolute w-1.5 h-1.5 rounded-full bg-amber-300 shadow-[0_0_8px_#F59E0B] lion-ember-rise"
          />
        ))}
      </div>
    );
  }

  if (motionType === 'amethyst_wing_aura') {
    return (
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        {[
          { left: '4%', top: '38%', delay: '0s' },
          { left: '92%', top: '38%', delay: '0.45s' },
          { left: '14%', top: '76%', delay: '0.9s' },
          { left: '84%', top: '76%', delay: '1.35s' },
        ].map((sp, i) => (
          <span
            key={i}
            style={{ left: sp.left, top: sp.top, animationDelay: sp.delay }}
            className="absolute w-1.5 h-1.5 rounded-full bg-purple-200 shadow-[0_0_8px_#C084FC] lion-aura-twinkle"
          />
        ))}
      </div>
    );
  }

  // astrolabe_spin twinkling star sparkles on orbital ring
  return (
    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
      {[
        { top: '6%', left: '50%', delay: '0s' },
        { top: '50%', left: '94%', delay: '0.7s' },
        { top: '92%', left: '50%', delay: '1.4s' },
        { top: '50%', left: '6%', delay: '2.1s' },
      ].map((st, idx) => (
        <span
          key={idx}
          style={{ top: st.top, left: st.left, animationDelay: st.delay }}
          className="absolute -ml-1 -mt-1 w-2 h-2 bg-cyan-200 rotate-45 shadow-[0_0_8px_#38BDF8] lion-star-twinkle"
        />
      ))}
    </div>
  );
});

const SvgaFrameCanvas: React.FC<{
  svgaUrl: string;
  previewUrl?: string;
  alt: string;
  animated: boolean;
}> = React.memo(({ svgaUrl, previewUrl, alt, animated }) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [svgaReady, setSvgaReady] = useState(false);

  useEffect(() => {
    setSvgaReady(false);
    if (!animated || !svgaUrl || !hostRef.current) return;

    let cancelled = false;
    let rafId = 0;
    let readyWatchRaf = 0;
    ensureSvgaZipGlobals();
    const svgaLib = (SVGA as any)?.Parser ? (SVGA as any) : (window as any).SVGA;
    if (!svgaLib) return;

    const host = hostRef.current;
    host.innerHTML = '';
    host.setAttribute('dir', 'ltr');
    host.style.direction = 'ltr';
    host.style.textAlign = 'left';

    let player: any = null;
    const syncCanvasElement = () => {
      const innerCanvas = host.querySelector('canvas');
      if (!innerCanvas) return;
      // Scale smoothly via native CSS object-fit: contain without per-frame CSS matrix()
      // or per-frame canvas.width reassignment that stalls mobile GPU compositors.
      innerCanvas.style.position = 'absolute';
      innerCanvas.style.left = '0px';
      innerCanvas.style.top = '0px';
      innerCanvas.style.right = 'auto';
      innerCanvas.style.bottom = 'auto';
      innerCanvas.style.margin = '0';
      innerCanvas.style.width = '100%';
      innerCanvas.style.height = '100%';
      innerCanvas.style.maxWidth = 'none';
      innerCanvas.style.maxHeight = 'none';
      innerCanvas.style.objectFit = 'contain';
      innerCanvas.style.transform = 'translateZ(0)';
      (innerCanvas.style as any).webkitTransform = 'translateZ(0)';
      innerCanvas.style.transformOrigin = '50% 50%';
      innerCanvas.style.display = 'block';
    };

    try {
      player = new svgaLib.Player(host);
      player.loops = 0;
      player.clearsAfterStop = false;
      player.setContentMode('AspectFit');
      // Patch _resize so svgaplayerweb never reassigns canvas.width/height on every frame
      // (which destroys the GPU backing surface 20-60x/sec on mobile) and never overrides
      // clean CSS width:100%/height:100% scaling with transform: matrix(...).
      player._resize = function () {
        if (!this._drawingCanvas || !this._videoItem?.videoSize) return;
        const w = Math.max(1, Math.round(this._videoItem.videoSize.width || 300));
        const h = Math.max(1, Math.round(this._videoItem.videoSize.height || 300));
        if (this._drawingCanvas.width !== w) this._drawingCanvas.width = w;
        if (this._drawingCanvas.height !== h) this._drawingCanvas.height = h;
        this._globalTransform = undefined;
        syncCanvasElement();
      };
      syncCanvasElement();
    } catch {
      return;
    }

    const syncPlaybackState = () => {
      if (cancelled || !player || !player._videoItem) return;
      const shouldPause = shouldPauseMediaForElement(host);
      try {
        if (shouldPause) {
          if (player._animator && player._animator.mRunning) {
            player.pauseAnimation();
          }
        } else if (!player._animator || !player._animator.mRunning) {
          player.startAnimation();
        }
      } catch {
        // ignore
      }
    };

    const unsubscribePause = subscribeMediaPause(syncPlaybackState);
    document.addEventListener('visibilitychange', syncPlaybackState);
    window.addEventListener('focus', syncPlaybackState);
    window.addEventListener('pageshow', syncPlaybackState);

    let settleTimer = 0;
    loadCachedSvgaFrame(svgaUrl, svgaLib)
      .then((videoItem) => {
        if (cancelled) return;
        try {
          player.setVideoItem(videoItem);
          syncCanvasElement();
          if (shouldPauseMediaForElement(host)) {
            player.stepToFrame(0, false);
          } else {
            player.startAnimation();
          }

          const startedAt = performance.now();
          const waitForPrepared = () => {
            if (cancelled) return;
            syncCanvasElement();
            const isPrepared = player?._renderer?._prepared !== false;
            if (isPrepared || performance.now() - startedAt > 1200) {
              setSvgaReady(true);
              syncPlaybackState();
              return;
            }
            readyWatchRaf = requestAnimationFrame(waitForPrepared);
          };
          rafId = requestAnimationFrame(waitForPrepared);

          settleTimer = window.setTimeout(() => {
            if (cancelled) return;
            syncCanvasElement();
            syncPlaybackState();
          }, 220);
        } catch {
          // keep previewUrl visible
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      cancelAnimationFrame(readyWatchRaf);
      clearTimeout(settleTimer);
      unsubscribePause();
      document.removeEventListener('visibilitychange', syncPlaybackState);
      window.removeEventListener('focus', syncPlaybackState);
      window.removeEventListener('pageshow', syncPlaybackState);
      try {
        player?.stopAnimation(true);
        player?.clear();
      } catch {
        // ignore
      }
      if (host) host.innerHTML = '';
    };
  }, [svgaUrl, animated]);

  return (
    <div className="relative w-full h-full pointer-events-none select-none overflow-visible">
      {previewUrl && (!animated || !svgaReady) && (
        <img
          src={previewUrl}
          alt={alt}
          draggable={false}
          className="w-full h-full object-contain max-w-none drop-shadow-[0_2px_8px_rgba(0,0,0,0.45)]"
        />
      )}
      {animated && (
        <div
          ref={hostRef}
          dir="ltr"
          style={{ direction: 'ltr', textAlign: 'left', transform: 'translateZ(0)' }}
          className={`absolute inset-0 w-full h-full pointer-events-none overflow-visible transition-opacity duration-200 ${
            svgaReady ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
    </div>
  );
});

interface FrameOverlayProps {
  frameId?: string | null;
  size: number;
  className?: string;
  animated?: boolean;
}

export const FrameOverlay: React.FC<FrameOverlayProps> = React.memo(({
  frameId,
  size,
  className = '',
  animated = true,
}) => {
  const frameMeta = getStoreFrameById(frameId);
  const metrics = useCutoutFrameMetrics(
    frameMeta?.svgaUrl || frameMeta?.alphaVideoUrl || frameMeta?.customArtworkId ? null : frameMeta?.id
  );
  if (!frameId || !frameMeta) return null;

  if (frameMeta.customArtworkId) {
    const boxSize = Math.round(size * frameMeta.fallbackScaleRatio);
    const tx = frameMeta.offsetXRatio ? Math.round(boxSize * frameMeta.offsetXRatio * 10) / 10 : 0;
    const ty = frameMeta.offsetYRatio ? Math.round(boxSize * frameMeta.offsetYRatio * 10) / 10 : 0;
    return (
      <div
        style={{
          width: boxSize,
          height: boxSize,
          transform: tx || ty ? `translate(${tx}px, ${ty}px)` : undefined,
        }}
        className={`relative pointer-events-none select-none flex items-center justify-center shrink-0 overflow-visible ${className}`}
      >
        <CustomFrameArtwork
          artworkId={frameMeta.customArtworkId}
          animated={animated && frameMeta.isAnimated}
        />
      </div>
    );
  }

  if (frameMeta.alphaVideoUrl) {
    const boxSize = Math.round(size * frameMeta.fallbackScaleRatio);
    const tx = frameMeta.offsetXRatio ? Math.round(boxSize * frameMeta.offsetXRatio * 10) / 10 : 0;
    const ty = frameMeta.offsetYRatio ? Math.round(boxSize * frameMeta.offsetYRatio * 10) / 10 : 0;
    return (
      <div
        style={{
          width: boxSize,
          height: boxSize,
          transform: tx || ty ? `translate(${tx}px, ${ty}px)` : undefined,
        }}
        className={`relative pointer-events-none select-none flex items-center justify-center shrink-0 overflow-visible ${className}`}
      >
        <AlphaVideoCanvas
          videoUrl={frameMeta.alphaVideoUrl}
          posterUrl={frameMeta.previewUrl}
          alt={frameMeta.name}
          animated={animated && frameMeta.isAnimated}
          loop={true}
          muted={true}
          className="w-full h-full"
        />
      </div>
    );
  }

  if (frameMeta.svgaUrl) {
    const boxSize = Math.round(size * frameMeta.fallbackScaleRatio);
    const tx = frameMeta.offsetXRatio ? Math.round(boxSize * frameMeta.offsetXRatio * 10) / 10 : 0;
    const ty = frameMeta.offsetYRatio ? Math.round(boxSize * frameMeta.offsetYRatio * 10) / 10 : 0;
    return (
      <div
        style={{
          width: boxSize,
          height: boxSize,
          transform: tx || ty ? `translate(${tx}px, ${ty}px)` : undefined,
        }}
        className={`relative pointer-events-none select-none flex items-center justify-center shrink-0 overflow-visible ${className}`}
      >
        <SvgaFrameCanvas
          svgaUrl={frameMeta.svgaUrl}
          previewUrl={frameMeta.previewUrl}
          alt={frameMeta.name}
          animated={animated && frameMeta.isAnimated}
        />
      </div>
    );
  }

  if (!metrics) return null;

  const boxSize = Math.round(size * metrics.scaleRatio);
  const shouldAnimate = animated && frameMeta.isAnimated && !!frameMeta.motionType;
  const tx = frameMeta.offsetXRatio ? Math.round(boxSize * frameMeta.offsetXRatio * 10) / 10 : 0;
  const ty = frameMeta.offsetYRatio ? Math.round(boxSize * frameMeta.offsetYRatio * 10) / 10 : 0;

  return (
    <div
      style={{
        width: boxSize,
        height: boxSize,
        transform: tx || ty ? `translate(${tx}px, ${ty}px)` : undefined,
      }}
      className={`relative pointer-events-none select-none flex items-center justify-center shrink-0 overflow-visible ${className}`}
    >
      {/* Articulated Wing Flapping for Phoenix Wings (steady center bezel + independently flapping wings!) */}
      {frameId === 'phoenix_wings' && metrics.leftWingUrl && metrics.rightWingUrl ? (
        <>
          <img
            src={metrics.leftWingUrl}
            alt=""
            draggable={false}
            decoding="async"
            style={{ transformOrigin: '36% 52%' }}
            className={`absolute inset-0 w-full h-full object-contain max-w-none ${shouldAnimate ? 'lion-wing-l' : ''}`}
          />
          <img
            src={metrics.rightWingUrl}
            alt=""
            draggable={false}
            decoding="async"
            style={{ transformOrigin: '64% 52%' }}
            className={`absolute inset-0 w-full h-full object-contain max-w-none ${shouldAnimate ? 'lion-wing-r' : ''}`}
          />
          <img
            src={metrics.dataUrl}
            alt={frameMeta.name}
            draggable={false}
            decoding="async"
            className="relative z-10 w-full h-full object-contain max-w-none"
          />
        </>
      ) : (frameId === 'celestial_astrolabe' || frameId === 'emerald_vortex') && metrics.outerRingUrl ? (
        /* Concentric Counter-Rotating Mechanical Rings */
        <>
          <img
            src={metrics.outerRingUrl}
            alt=""
            draggable={false}
            decoding="async"
            style={{ '--lion-dur': frameId === 'celestial_astrolabe' ? '18s' : '14s' } as React.CSSProperties}
            className={`absolute inset-0 w-full h-full object-contain max-w-none ${
              shouldAnimate
                ? frameId === 'celestial_astrolabe'
                  ? 'lion-spin-ccw'
                  : 'lion-spin-cw'
                : ''
            }`}
          />
          <img
            src={metrics.dataUrl}
            alt={frameMeta.name}
            draggable={false}
            decoding="async"
            style={{ '--lion-dur': frameId === 'celestial_astrolabe' ? '12s' : '20s' } as React.CSSProperties}
            className={`relative z-10 w-full h-full object-contain max-w-none ${
              shouldAnimate
                ? frameId === 'celestial_astrolabe'
                  ? 'lion-spin-cw'
                  : 'lion-spin-ccw'
                : ''
            }`}
          />
        </>
      ) : frameId === 'cyber_galaxy' ? (
        <img
          src={metrics.dataUrl}
          alt={frameMeta.name}
          draggable={false}
          decoding="async"
          style={{ '--lion-dur': '18s' } as React.CSSProperties}
          className={`relative z-10 w-full h-full object-contain max-w-none ${shouldAnimate ? 'lion-spin-cw' : ''}`}
        />
      ) : (
        <img
          src={metrics.dataUrl}
          alt={frameMeta.name}
          draggable={false}
          decoding="async"
          className="w-full h-full object-contain max-w-none drop-shadow-[0_2px_6px_rgba(0,0,0,0.28)]"
        />
      )}

      {shouldAnimate && frameMeta.motionType && (
        <OrbitalCometEffects
          motionType={frameMeta.motionType}
          size={size}
          boxSize={boxSize}
        />
      )}
    </div>
  );
});

interface AvatarWithFrameProps {
  src?: string;
  name?: string;
  frameId?: string | null;
  size?: number;
  className?: string;
  avatarClassName?: string;
  animated?: boolean;
}

export const AvatarWithFrame: React.FC<AvatarWithFrameProps> = React.memo(({
  src,
  name = '',
  frameId,
  size = 56,
  className = '',
  avatarClassName = 'border border-amber-400/50 bg-black/40',
  animated = true,
}) => {
  const [imgErr, setImgErr] = useState(false);
  const frameMeta = frameId ? getStoreFrameById(frameId) : undefined;
  const innerAvatarSize = frameMeta?.avatarScaleRatio
    ? Math.max(16, Math.round(size * frameMeta.avatarScaleRatio))
    : size;

  return (
    <div
      style={{ width: size, height: size }}
      className={`relative inline-flex items-center justify-center shrink-0 overflow-visible ${className}`}
    >
      <div
        style={{ width: innerAvatarSize, height: innerAvatarSize }}
        className={`rounded-full overflow-hidden flex items-center justify-center shrink-0 ${
          frameId ? 'bg-black/30' : avatarClassName
        }`}
      >
        {src && !imgErr ? (
          <img
            src={src}
            alt={name}
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImgErr(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <UserIcon size={Math.round(innerAvatarSize * 0.48)} className="text-amber-300" />
        )}
      </div>

      {frameId && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20 overflow-visible">
          <FrameOverlay frameId={frameId} size={size} animated={animated} />
        </div>
      )}
    </div>
  );
});
