import React, { useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import SVGA from 'svgaplayerweb';
import { GiftItem } from './GiftSheet.tsx';
import { preloadLuckyVisualAssets } from './GiftSvgArt.tsx';
import { CoinEmblem3D } from './CoinEmblem3D.tsx';
import { ensureSvgaZipGlobals } from '../utils/svgaZipPolyfill.ts';
import { useAppI18n } from '../utils/i18n.tsx';

ensureSvgaZipGlobals();

const LUCKY_GYRO_SVGA_URL = '/svga/lucky_gyro_sphere.svga?v=3';
const DYNAMIC_SVGA_KEYS = new Set(['avatar', 'digit01', 'digit02']);

let cachedGyroVideoItem: any = null;
let gyroSvgaInFlight: Promise<any> | null = null;
let cachedStaticBitmaps: Map<string, ImageBitmap> | null = null;
let staticBitmapsInFlight: Promise<Map<string, ImageBitmap>> | null = null;
const avatarCanvasCache = new Map<string, HTMLCanvasElement>();

type BezierOp = { cmd: string; args: number[] };
const parsedBezierCache = new Map<string, BezierOp[]>();

function compileBezierOps(d: string): BezierOp[] {
  const cached = parsedBezierCache.get(d);
  if (cached) return cached;
  const ops: BezierOp[] = [];
  const parts = d.replace(/([MLHVCSQRZmlhvcsqrz])/g, '|||$1 ').replace(/,/g, ' ').split('|||');
  for (let idx = 0; idx < parts.length; idx++) {
    const seg = parts[idx];
    if (!seg) continue;
    const cmd = seg.charAt(0);
    if ('MLHVCSQRZmlhvcsqrz'.indexOf(cmd) < 0) continue;
    const rawArgs = seg.slice(1).trim();
    const args = rawArgs ? rawArgs.split(/\s+/).map(Number) : [];
    ops.push({ cmd, args });
  }
  if (parsedBezierCache.size > 256) parsedBezierCache.clear();
  parsedBezierCache.set(d, ops);
  return ops;
}

function base64ToBlob(b64: string, mime: string): Blob {
  const bin = atob(b64);
  const len = bin.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

function prewarmStaticBitmaps(videoItem: any): Promise<Map<string, ImageBitmap>> {
  if (cachedStaticBitmaps) return Promise.resolve(cachedStaticBitmaps);
  if (staticBitmapsInFlight) return staticBitmapsInFlight;
  if (typeof createImageBitmap !== 'function' || !videoItem?.images) {
    return Promise.resolve(new Map());
  }

  const entries = Object.entries(videoItem.images as Record<string, string>);
  staticBitmapsInFlight = Promise.all(
    entries.map(async ([key, val]) => {
      if (key.endsWith('.matte') || DYNAMIC_SVGA_KEYS.has(key) || typeof val !== 'string') return null;
      const isPng = val.indexOf('iVBO') === 0;
      const isJpg = val.indexOf('/9j/') === 0;
      if (!isPng && !isJpg) return null;
      try {
        const blob = base64ToBlob(val, isPng ? 'image/png' : 'image/jpeg');
        const bmp = await createImageBitmap(blob);
        return [key, bmp] as const;
      } catch {
        return null;
      }
    })
  )
    .then((results) => {
      const map = new Map<string, ImageBitmap>();
      for (const r of results) {
        if (r) map.set(r[0], r[1]);
      }
      cachedStaticBitmaps = map;
      return map;
    })
    .finally(() => {
      staticBitmapsInFlight = null;
    });

  return staticBitmapsInFlight;
}

function loadGyroSphereSvga(svgaLib: any): Promise<any> {
  if (cachedGyroVideoItem) return Promise.resolve(cachedGyroVideoItem);
  if (gyroSvgaInFlight) return gyroSvgaInFlight;
  gyroSvgaInFlight = new Promise<any>((resolve, reject) => {
    try {
      ensureSvgaZipGlobals();
      const parser = new svgaLib.Parser();
      parser.load(
        LUCKY_GYRO_SVGA_URL,
        (videoItem: any) => {
          // Upgrade choppy 20 FPS native cadence to snappy 30 FPS while preserving full 1150x1180 resolution
          if (videoItem && Number(videoItem.FPS) < 30) {
            videoItem.FPS = 30;
          }
          cachedGyroVideoItem = videoItem;
          prewarmStaticBitmaps(videoItem).catch(() => {});
          resolve(videoItem);
        },
        (err: any) => reject(err || new Error('Failed to load lucky_gyro_sphere.svga'))
      );
    } catch (err) {
      reject(err);
    }
  }).finally(() => {
    gyroSvgaInFlight = null;
  });
  return gyroSvgaInFlight;
}

function buildRoundedAvatarCanvas(
  imgEl: HTMLImageElement | null,
  fallbackInitial: string
): HTMLCanvasElement | null {
  const size = 100;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const cx = size / 2;
  const cy = size / 2;
  const outerR = size / 2 - 2;
  const innerR = outerR - 3;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
  ctx.clip();

  if (imgEl && imgEl.naturalWidth > 0) {
    const iw = imgEl.naturalWidth;
    const ih = imgEl.naturalHeight;
    const s = Math.max((innerR * 2) / iw, (innerR * 2) / ih);
    const dw = iw * s;
    const dh = ih * s;
    ctx.drawImage(imgEl, cx - dw / 2, cy - dh / 2, dw, dh);
  } else {
    const bg = ctx.createRadialGradient(cx, cy - 12, 6, cx, cy, innerR);
    bg.addColorStop(0, '#92400E');
    bg.addColorStop(1, '#1C0F04');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    ctx.fillStyle = '#FEF08A';
    ctx.font = 'bold 38px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(fallbackInitial || '👑', cx, cy + 2);
  }
  ctx.restore();

  const ringGrad = ctx.createLinearGradient(0, 0, size, size);
  ringGrad.addColorStop(0, '#FFFBEB');
  ringGrad.addColorStop(0.35, '#FDE047');
  ringGrad.addColorStop(0.7, '#F59E0B');
  ringGrad.addColorStop(1, '#FEF08A');
  ctx.beginPath();
  ctx.arc(cx, cy, outerR - 1, 0, Math.PI * 2);
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = ringGrad;
  ctx.stroke();

  return canvas;
}

function prewarmAvatarCanvas(
  avatarUrl: string,
  fallbackInitial: string,
  onReady?: (canvas: HTMLCanvasElement) => void
) {
  const cleanUrl = (avatarUrl || '').trim();
  if (!cleanUrl) return;
  const cached = avatarCanvasCache.get(cleanUrl);
  if (cached) {
    onReady?.(cached);
    return;
  }
  const avImg = new Image();
  // Do NOT set crossOrigin = 'anonymous': we pass HTMLCanvasElement directly to SVGA drawImage
  // (never calling toDataURL/getImageData), so omitting crossOrigin prevents CORS blocks on external avatars.
  avImg.referrerPolicy = 'no-referrer';
  avImg.onload = () => {
    try {
      const realCanvas = buildRoundedAvatarCanvas(avImg, fallbackInitial);
      if (realCanvas) {
        if (avatarCanvasCache.size >= 24) {
          const oldest = avatarCanvasCache.keys().next().value;
          if (oldest !== undefined) avatarCanvasCache.delete(oldest);
        }
        avatarCanvasCache.set(cleanUrl, realCanvas);
        onReady?.(realCanvas);
      }
    } catch {
      // Fallback already shown
    }
  };
  avImg.src = cleanUrl;
}

function buildDigit01WinAmountCanvas(winCoins: number): HTMLCanvasElement | null {
  const w = 112;
  const h = 65;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const text = Math.max(0, Math.round(winCoins)).toLocaleString('en-US');
  let fontSize = 23;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  while (fontSize > 11) {
    ctx.font = `900 ${fontSize}px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    if (ctx.measureText(text).width <= w - 6) break;
    fontSize -= 1;
  }

  ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
  ctx.shadowBlur = 3;
  ctx.shadowOffsetY = 1.5;

  const grad = ctx.createLinearGradient(0, h / 2 - fontSize / 2, 0, h / 2 + fontSize / 2);
  grad.addColorStop(0, '#FFFFFF');
  grad.addColorStop(0.65, '#FEF9C3');
  grad.addColorStop(1, '#FDE047');
  ctx.fillStyle = grad;
  ctx.fillText(text, w / 2, h / 2 + 1);

  return canvas;
}

function buildDigit02MultiplierCanvas(multiplier: number): HTMLCanvasElement | null {
  const w = 166;
  const h = 37;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const text = `Times ${multiplier}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 19px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

  ctx.shadowColor = 'rgba(0, 0, 0, 0.92)';
  ctx.shadowBlur = 3;
  ctx.shadowOffsetY = 1;

  const grad = ctx.createLinearGradient(0, 7, 0, h - 7);
  grad.addColorStop(0, '#FFFFFF');
  grad.addColorStop(0.55, '#FEF08A');
  grad.addColorStop(1, '#F59E0B');
  ctx.fillStyle = grad;
  ctx.fillText(text, w / 2, h / 2 + 1);

  return canvas;
}

export interface ActiveLuckyComboState {
  gift: GiftItem;
  quantity: number;
  targetRecipient: { id: number | string; name: string; avatar?: string } | 'all';
  comboCount: number;
  totalWon: number;
  pulseKey: number;
  durationMs: number;
}

export interface LuckyWinPopup {
  id: string;
  multiplier: number;
  winCoins: number;
  expiresAt?: number;
  giftId?: string;
  senderId?: number | string;
}

export interface LuckyJackpotNotice {
  id: string;
  senderName: string;
  senderAvatar?: string;
  giftId: string;
  giftName: string;
  multiplier: number;
  winCoins: number;
  isGlobal?: boolean;
}

interface LuckyComboOverlayProps {
  activeCombo: ActiveLuckyComboState | null;
  jackpotNotice: LuckyJackpotNotice | null;
  onComboTap: () => void;
  onDismissCombo: () => void;
  isLowPerformanceMode?: boolean;
  currentUserName?: string;
  currentUserAvatar?: string;
}

const RING_SIZE = 84;
const RING_RADIUS = 39;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const MEGA_BURST_VECTORS = [
  { tx: '-86px', ty: '-90px', delay: '0s', dur: '1.3s' },
  { tx: '86px', ty: '-90px', delay: '0.06s', dur: '1.35s' },
  { tx: '-105px', ty: '-18px', delay: '0.1s', dur: '1.28s' },
  { tx: '105px', ty: '-18px', delay: '0.04s', dur: '1.38s' },
  { tx: '-76px', ty: '82px', delay: '0.12s', dur: '1.4s' },
  { tx: '76px', ty: '82px', delay: '0.08s', dur: '1.36s' },
];

const LuckyComboOverlayInner: React.FC<LuckyComboOverlayProps> = ({
  activeCombo,
  jackpotNotice,
  onComboTap,
  onDismissCombo,
  isLowPerformanceMode = false,
  currentUserName,
  currentUserAvatar,
}) => {
  const { dir } = useAppI18n();
  const progressCircleRef = useRef<SVGCircleElement | null>(null);
  const progressAnimRef = useRef<Animation | null>(null);
  const shockwaveRef = useRef<HTMLDivElement | null>(null);
  const shockwaveAnimRef = useRef<Animation | null>(null);
  const countBadgeRef = useRef<HTMLSpanElement | null>(null);
  const countAnimRef = useRef<Animation | null>(null);
  const gyroHostRef = useRef<HTMLDivElement | null>(null);

  const gyroPlayerRef = useRef<any>(null);
  const gyroReadyRef = useRef<boolean>(false);
  const gyroFinishedRef = useRef<boolean>(false);
  const gyroAvatarKeyRef = useRef<string | null>(null);
  const latestJackpotRef = useRef<LuckyJackpotNotice | null>(null);
  const currentUserNameRef = useRef<string | undefined>(currentUserName);
  const currentUserAvatarRef = useRef<string | undefined>(currentUserAvatar);

  const pulseKey = activeCombo?.pulseKey ?? 0;
  const durationMs = activeCombo?.durationMs ?? 4200;
  latestJackpotRef.current = jackpotNotice;
  currentUserNameRef.current = currentUserName;
  currentUserAvatarRef.current = currentUserAvatar;

  // Proactively pre-warm current user's avatar canvas so 5x+ jackpots show their real photo on frame 1
  useEffect(() => {
    if (currentUserAvatar) {
      const initial = Array.from((currentUserName || '').trim())[0]?.toUpperCase() || '👑';
      prewarmAvatarCanvas(currentUserAvatar, initial);
    }
  }, [currentUserAvatar, currentUserName]);

  const applyJackpotImagesToPlayer = (
    player: any,
    notice: LuckyJackpotNotice,
    isCancelled: () => boolean
  ) => {
    const digit01Canvas = buildDigit01WinAmountCanvas(notice.winCoins);
    const digit02Canvas = buildDigit02MultiplierCanvas(notice.multiplier);
    if (digit01Canvas) player.setImage(digit01Canvas, 'digit01');
    if (digit02Canvas) player.setImage(digit02Canvas, 'digit02');

    const fallbackSelfAvatar =
      currentUserNameRef.current && notice.senderName === currentUserNameRef.current
        ? currentUserAvatarRef.current
        : '';
    const avatarKey = (notice.senderAvatar || fallbackSelfAvatar || '').trim();
    const fallbackInitial =
      Array.from((notice.senderName || '').trim())[0]?.toUpperCase() || '👑';
    const cacheTag = `${avatarKey}::${fallbackInitial}`;

    if (cacheTag !== gyroAvatarKeyRef.current) {
      gyroAvatarKeyRef.current = cacheTag;

      const cachedAv = avatarKey ? avatarCanvasCache.get(avatarKey) : undefined;
      if (cachedAv) {
        player.setImage(cachedAv, 'avatar');
      } else {
        const fallbackCanvas = buildRoundedAvatarCanvas(null, fallbackInitial);
        if (fallbackCanvas) player.setImage(fallbackCanvas, 'avatar');

        if (avatarKey) {
          prewarmAvatarCanvas(avatarKey, fallbackInitial, (realCanvas) => {
            if (isCancelled() || gyroPlayerRef.current !== player) return;
            if (gyroAvatarKeyRef.current !== cacheTag) return;
            player.setImage(realCanvas, 'avatar');
            // In lucky_gyro_sphere.svga, avatar is only visible on frames 1..36 (alpha=0 after frame 36).
            // If avatar finished downloading late while jackpot is still active, jump back into visible range.
            if (latestJackpotRef.current) {
              const curFrame = typeof player._currentFrame === 'number' ? player._currentFrame : 0;
              if (gyroFinishedRef.current || curFrame >= 33) {
                gyroFinishedRef.current = false;
                try {
                  player.stepToFrame(6, true);
                } catch {}
              } else if (!player._forwardAnimating && typeof player._update === 'function') {
                try {
                  player._update();
                } catch {}
              }
            }
          });
        }
      }
    }
  };

  // Mount ONE persistent warm SVGA player for the lifetime of the room HUD (zero PNG re-decoding on jackpots)
  useEffect(() => {
    preloadLuckyVisualAssets();
    const host = gyroHostRef.current;
    const svgaLib = (SVGA as any)?.Parser ? (SVGA as any) : (window as any).SVGA;
    if (!host || !svgaLib) return;

    let cancelled = false;
    host.innerHTML = '';
    host.setAttribute('dir', 'ltr');
    host.style.direction = 'ltr';
    host.style.textAlign = 'left';

    const player = new svgaLib.Player(host);
    player.loops = 1;
    player.clearsAfterStop = false;
    player.setContentMode('AspectFit');

    // Keep full native SVGA resolution rounded to integers so floating-point videoSize values
    // (e.g. 643.2203369140625) never trigger canvas.width wipes on every frame.
    player._resize = function () {
      const canvas = this._drawingCanvas as HTMLCanvasElement | undefined;
      const videoSize = this._videoItem?.videoSize;
      if (!canvas || !videoSize || !videoSize.width || !videoSize.height) return;
      const targetW = Math.max(1, Math.round(videoSize.width));
      const targetH = Math.max(1, Math.round(videoSize.height));
      let resized = false;
      if (canvas.width !== targetW) {
        canvas.width = targetW;
        resized = true;
      }
      if (canvas.height !== targetH) {
        canvas.height = targetH;
        resized = true;
      }
      if (resized || canvas.style.width !== '100%') {
        canvas.style.position = 'absolute';
        canvas.style.left = '0px';
        canvas.style.top = '0px';
        canvas.style.right = 'auto';
        canvas.style.bottom = 'auto';
        canvas.style.margin = '0';
        canvas.style.width = '100%';
        canvas.style.height = '100%';
        canvas.style.display = 'block';
        canvas.style.transform = '';
        canvas.style.willChange = 'transform';
        canvas.style.backfaceVisibility = 'hidden';
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
        }
      }
      this._globalTransform = undefined;
    };

    // Eliminate per-frame regex/split SVG path parsing while preserving identical Canvas2D clip/fill/stroke paths
    if (player._renderer && typeof player._renderer.drawBezier === 'function') {
      player._renderer.drawBezier = function (ctx: CanvasRenderingContext2D, pathObj: any) {
        ctx.save();
        if (typeof this.resetShapeStyles === 'function') {
          this.resetShapeStyles(ctx, pathObj);
        }
        if (pathObj?._transform) {
          const tf = pathObj._transform;
          ctx.transform(tf.a, tf.b, tf.c, tf.d, tf.tx, tf.ty);
        }
        const state = { x: 0, y: 0, x1: 0, y1: 0, x2: 0, y2: 0, hasCurve: false };
        ctx.beginPath();
        const ops = compileBezierOps(pathObj?._d || '');
        for (let k = 0; k < ops.length; k++) {
          const { cmd, args } = ops[k];
          switch (cmd) {
            case 'M':
              state.x = args[0];
              state.y = args[1];
              state.hasCurve = false;
              ctx.moveTo(state.x, state.y);
              break;
            case 'm':
              state.x += args[0];
              state.y += args[1];
              state.hasCurve = false;
              ctx.moveTo(state.x, state.y);
              break;
            case 'L':
              state.x = args[0];
              state.y = args[1];
              state.hasCurve = false;
              ctx.lineTo(state.x, state.y);
              break;
            case 'l':
              state.x += args[0];
              state.y += args[1];
              state.hasCurve = false;
              ctx.lineTo(state.x, state.y);
              break;
            case 'H':
              state.x = args[0];
              state.hasCurve = false;
              ctx.lineTo(state.x, state.y);
              break;
            case 'h':
              state.x += args[0];
              state.hasCurve = false;
              ctx.lineTo(state.x, state.y);
              break;
            case 'V':
              state.y = args[0];
              state.hasCurve = false;
              ctx.lineTo(state.x, state.y);
              break;
            case 'v':
              state.y += args[0];
              state.hasCurve = false;
              ctx.lineTo(state.x, state.y);
              break;
            case 'C':
              state.x1 = args[0];
              state.y1 = args[1];
              state.x2 = args[2];
              state.y2 = args[3];
              state.x = args[4];
              state.y = args[5];
              state.hasCurve = true;
              ctx.bezierCurveTo(state.x1, state.y1, state.x2, state.y2, state.x, state.y);
              break;
            case 'c':
              state.x1 = state.x + args[0];
              state.y1 = state.y + args[1];
              state.x2 = state.x + args[2];
              state.y2 = state.y + args[3];
              state.x += args[4];
              state.y += args[5];
              state.hasCurve = true;
              ctx.bezierCurveTo(state.x1, state.y1, state.x2, state.y2, state.x, state.y);
              break;
            case 'S':
              if (state.hasCurve) {
                state.x1 = state.x - state.x2 + state.x;
                state.y1 = state.y - state.y2 + state.y;
                state.x2 = args[0];
                state.y2 = args[1];
                state.x = args[2];
                state.y = args[3];
                ctx.bezierCurveTo(state.x1, state.y1, state.x2, state.y2, state.x, state.y);
              } else {
                state.x1 = state.x;
                state.y1 = state.y;
                state.x2 = args[0];
                state.y2 = args[1];
                state.x = args[2];
                state.y = args[3];
                state.hasCurve = true;
                ctx.bezierCurveTo(state.x1, state.y1, state.x2, state.y2, state.x, state.y);
              }
              break;
            case 's':
              if (state.hasCurve) {
                state.x1 = state.x - state.x2 + state.x;
                state.y1 = state.y - state.y2 + state.y;
                state.x2 = state.x + args[0];
                state.y2 = state.y + args[1];
                state.x += args[2];
                state.y += args[3];
                ctx.bezierCurveTo(state.x1, state.y1, state.x2, state.y2, state.x, state.y);
              } else {
                state.x1 = state.x;
                state.y1 = state.y;
                state.x2 = state.x + args[0];
                state.y2 = state.y + args[1];
                state.x += args[2];
                state.y += args[3];
                state.hasCurve = true;
                ctx.bezierCurveTo(state.x1, state.y1, state.x2, state.y2, state.x, state.y);
              }
              break;
            case 'Q':
              state.x1 = args[0];
              state.y1 = args[1];
              state.x = args[2];
              state.y = args[3];
              state.hasCurve = false;
              ctx.quadraticCurveTo(state.x1, state.y1, state.x, state.y);
              break;
            case 'q':
              state.x1 = state.x + args[0];
              state.y1 = state.y + args[1];
              state.x += args[2];
              state.y += args[3];
              state.hasCurve = false;
              ctx.quadraticCurveTo(state.x1, state.y1, state.x, state.y);
              break;
            case 'Z':
            case 'z':
              state.hasCurve = false;
              ctx.closePath();
              break;
          }
        }
        if (pathObj?._styles?.fill) ctx.fill();
        if (pathObj?._styles?.stroke) ctx.stroke();
        ctx.restore();
      };
    }

    if (typeof player.onFinished === 'function') {
      player.onFinished(() => {
        gyroFinishedRef.current = true;
      });
    }

    gyroPlayerRef.current = player;
    gyroReadyRef.current = false;
    gyroFinishedRef.current = false;
    gyroAvatarKeyRef.current = null;

    loadGyroSphereSvga(svgaLib)
      .then(async (videoItem) => {
        if (cancelled || !hostRefAlive(host)) return;
        const bitmaps = await prewarmStaticBitmaps(videoItem).catch(() => null);
        if (cancelled || !hostRefAlive(host)) return;
        player.setVideoItem(videoItem);
        if (bitmaps && bitmaps.size > 0) {
          bitmaps.forEach((bmp, key) => {
            try {
              player.setImage(bmp, key);
            } catch {}
          });
        }
        gyroReadyRef.current = true;
        const noticeNow = latestJackpotRef.current;
        if (noticeNow) {
          applyJackpotImagesToPlayer(player, noticeNow, () => cancelled);
          gyroFinishedRef.current = false;
          player._currentFrame = 2;
          player.stepToFrame(2, true);
          player._currentFrame = 2;
          try { player._update?.(); } catch {}
        } else {
          player.pauseAnimation();
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      gyroReadyRef.current = false;
      gyroFinishedRef.current = false;
      gyroAvatarKeyRef.current = null;
      if (gyroPlayerRef.current === player) {
        gyroPlayerRef.current = null;
      }
      try {
        player.stopAnimation(true);
        player.clear();
      } catch {}
      if (host) host.innerHTML = '';
    };
  }, []);

  // Trigger / update the already-warm SVGA player cleanly whenever jackpotNotice opens or updates
  useEffect(() => {
    const player = gyroPlayerRef.current;
    if (!player || !gyroReadyRef.current) return;

    if (!jackpotNotice) {
      gyroFinishedRef.current = false;
      try {
        player.pauseAnimation();
      } catch {}
      return;
    }

    let cancelled = false;
    applyJackpotImagesToPlayer(player, jackpotNotice, () => cancelled);

    const curFrame = typeof player._currentFrame === 'number' ? player._currentFrame : 0;
    const isAnimating = Boolean(player._forwardAnimating);

    // If stopped/hidden, or past frame 22 (since avatar/digits fade out after frame 34), or mega jackpot:
    // start smoothly from frame 2 where the sphere + avatar + numbers are immediately visible.
    if (!isAnimating || gyroFinishedRef.current || curFrame >= 22 || curFrame < 2 || jackpotNotice.multiplier >= 50) {
      gyroFinishedRef.current = false;
      try {
        player.stepToFrame(2, true);
        player._currentFrame = 2;
        player._update?.();
      } catch {
        try {
          player.startAnimation();
        } catch {}
      }
    }

    return () => {
      cancelled = true;
    };
  }, [jackpotNotice?.id]);

  useEffect(() => {
    if (!pulseKey) {
      progressAnimRef.current?.cancel();
      progressAnimRef.current = null;
      return;
    }

    const circleEl = progressCircleRef.current;
    if (circleEl && typeof circleEl.animate === 'function') {
      progressAnimRef.current?.cancel();
      progressAnimRef.current = circleEl.animate(
        [
          { strokeDashoffset: 0 },
          { strokeDashoffset: RING_CIRCUMFERENCE }
        ],
        {
          duration: durationMs,
          easing: 'linear',
          fill: 'forwards'
        }
      );
    }

    if (!isLowPerformanceMode) {
      const ringEl = shockwaveRef.current;
      if (ringEl && typeof ringEl.animate === 'function') {
        shockwaveAnimRef.current?.cancel();
        shockwaveAnimRef.current = ringEl.animate(
          [
            { transform: 'scale(0.92)', opacity: 0.78 },
            { transform: 'scale(1.38)', opacity: 0 }
          ],
          {
            duration: 320,
            easing: 'ease-out',
            fill: 'forwards'
          }
        );
      }

      const badgeEl = countBadgeRef.current;
      if (badgeEl && typeof badgeEl.animate === 'function') {
        countAnimRef.current?.cancel();
        countAnimRef.current = badgeEl.animate(
          [
            { transform: 'scale(1.22)' },
            { transform: 'scale(1)' }
          ],
          {
            duration: 130,
            easing: 'ease-out'
          }
        );
      }
    }
  }, [pulseKey, durationMs, isLowPerformanceMode]);

  useEffect(() => {
    return () => {
      progressAnimRef.current?.cancel();
      shockwaveAnimRef.current?.cancel();
      countAnimRef.current?.cancel();
    };
  }, []);

  const hasJackpot = Boolean(jackpotNotice);
  const isMegaJackpot = Boolean(jackpotNotice && jackpotNotice.multiplier >= 50);

  return (
    <>
      {/* 1. PERSISTENT GOLDEN GYRO SPHERE SVGA STAGE (full native resolution, GPU ImageBitmap textures, zero PNG decode hitch) */}
      <div
        aria-hidden={!hasJackpot}
        style={{
          paddingTop: 'calc(0.75rem + var(--safe-top, env(safe-area-inset-top, 0px)))',
        }}
        className={`fixed inset-0 z-[59] overflow-hidden flex items-start justify-center pointer-events-none select-none transition-opacity duration-150 ease-out ${
          hasJackpot ? 'opacity-100 visible' : 'opacity-0 invisible'
        }`}
        dir={dir}
      >
        <div className="relative flex flex-col items-center justify-center w-full">
          <div className="relative w-[min(92vw,370px)] aspect-[1150/1180] sm:w-[420px] shrink-0 flex items-center justify-center pointer-events-none">
            {isMegaJackpot && !isLowPerformanceMode && jackpotNotice && (
              <div key={`${jackpotNotice.id}-coins`} className="absolute inset-0 flex items-center justify-center pointer-events-none">
                {MEGA_BURST_VECTORS.map((vec, idx) => (
                  <div
                    key={idx}
                    style={
                      {
                        '--tx': vec.tx,
                        '--ty': vec.ty,
                        '--delay': vec.delay,
                        '--dur': vec.dur,
                      } as React.CSSProperties
                    }
                    className="absolute lucky-coin-burst"
                  >
                    <CoinEmblem3D className="w-5 h-5" />
                  </div>
                ))}
              </div>
            )}

            <div
              ref={gyroHostRef}
              dir="ltr"
              style={{ direction: 'ltr', textAlign: 'left' }}
              className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
            />
          </div>

          {jackpotNotice && (
            <div className="-mt-[min(20vw,80px)] sm:-mt-[86px] relative z-20 flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-black/80 border border-amber-300/35 text-[9.5px] font-bold text-amber-100 shadow">
              {jackpotNotice.isGlobal && (
                <span className="text-rose-300 font-black">عالمي ·</span>
              )}
              <span data-no-translate="true" className="truncate max-w-[90px]">{jackpotNotice.senderName}</span>
              <span className="text-amber-300/60" aria-hidden="true">·</span>
              <span className="truncate max-w-[90px] text-amber-200">{jackpotNotice.giftName}</span>
            </div>
          )}
        </div>
      </div>

      {/* 2. CLEAN SKY-BLUE LUCKY COMBO ORB BUTTON (Cleared right of Rocket / Lucky Bag stack) */}
      <AnimatePresence>
        {activeCombo && (
          <motion.div
            key="lucky-combo-orb-container"
            initial={{ opacity: 0, scale: 0.72, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.72, y: 16 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            style={{
              bottom: 'calc(68px + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))',
            }}
            className="fixed left-[68px] z-[58] flex items-center justify-center select-none pointer-events-auto"
            dir="ltr"
          >
            <div className="relative flex items-center justify-center">
              {!isLowPerformanceMode && (
                <div
                  ref={shockwaveRef}
                  className="absolute inset-0 rounded-full border-2 border-white/80 pointer-events-none opacity-0 will-change-transform"
                />
              )}

              <button
                type="button"
                onClick={onComboTap}
                className="relative w-[84px] h-[84px] rounded-full flex items-center justify-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white active:scale-92 transition-transform duration-75 touch-manipulation"
                aria-label={`كومبو ×${activeCombo.comboCount}`}
              >
                <div
                  style={{
                    background: 'linear-gradient(180deg, #62DCFF 0%, #28BCFC 56%, #149DF0 100%)',
                    boxShadow:
                      'inset 0 2px 6px rgba(255, 255, 255, 0.48), 0 6px 20px rgba(14, 165, 233, 0.45)',
                  }}
                  className="relative z-10 w-[72px] h-[72px] rounded-full flex flex-col items-center justify-center overflow-hidden"
                >
                  <div className="flex flex-col items-center justify-center -rotate-[6deg] leading-none">
                    <span className="text-[18.5px] font-black italic text-white leading-[0.95] tracking-tight [text-shadow:0_2px_0_rgba(2,132,199,0.55),0_4px_10px_rgba(3,105,161,0.35)]">
                      Combo
                    </span>
                    <span
                      ref={countBadgeRef}
                      className="text-[16px] font-black italic text-white leading-none tabular-nums mt-0.5 will-change-transform [text-shadow:0_2px_0_rgba(2,132,199,0.55),0_3px_8px_rgba(3,105,161,0.3)]"
                    >
                      x{activeCombo.comboCount}
                    </span>
                  </div>
                </div>

                <svg
                  width={RING_SIZE}
                  height={RING_SIZE}
                  viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
                  className="absolute inset-0 z-20 -rotate-90 pointer-events-none"
                >
                  <circle
                    cx={RING_SIZE / 2}
                    cy={RING_SIZE / 2}
                    r={RING_RADIUS}
                    fill="none"
                    stroke="rgba(255,255,255,0.22)"
                    strokeWidth="4.5"
                  />
                  <circle
                    ref={progressCircleRef}
                    cx={RING_SIZE / 2}
                    cy={RING_SIZE / 2}
                    r={RING_RADIUS}
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="4.5"
                    strokeLinecap="round"
                    strokeDasharray={RING_CIRCUMFERENCE}
                    strokeDashoffset={0}
                  />
                </svg>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

function hostRefAlive(el: HTMLDivElement): boolean {
  return Boolean(el && el.isConnected);
}

export const LuckyComboOverlay = React.memo(LuckyComboOverlayInner);
