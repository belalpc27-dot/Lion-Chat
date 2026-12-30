import React, { useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import SVGA from 'svgaplayerweb';
import { getGiftImageUrl } from './GiftSvgArt.tsx';
import type { ShowcaseSceneType } from './GiftSheet.tsx';
import { ensureSvgaZipGlobals } from '../utils/svgaZipPolyfill.ts';
import { playGiftSceneSound } from '../utils/giftSounds.ts';
import { AlphaVideoCanvas, ALPHA_VIDEO_GIFT_SCENE_URLS } from './AlphaVideoCanvas.tsx';
import { configureSharpSvgaResize } from '../utils/svgaHighDpi.ts';
import { FullScreenEdgeVeil, SOFT_STAGE_EDGE_MASK, useIsPortraitViewport } from './FullScreenEdgeVeil.tsx';

ensureSvgaZipGlobals();

export interface ActiveGiftShowcase {
  id: string;
  giftId: string;
  scene: ShowcaseSceneType;
  durationMs: number;
}

interface GiftFullScreenShowcaseProps {
  showcase: ActiveGiftShowcase | null;
  isLowPerformanceMode?: boolean;
  zIndexClass?: string;
}

const SVGA_SCENE_URLS: Partial<Record<ShowcaseSceneType, string>> = {
  posche_svga: '/svga/posche.svga',
  dragon_svga: '/svga/dragon.svga',
  kingset_svga: '/svga/kingset.svga',
  rose_svga: '/svga/rose.svga',
  rocket_svga: '/svga/rocket.svga',
  angel_svga: '/svga/angel.svga',
  angel_wings_svga: '/svga/entrances/angel_wings.svga',
  moto_cruiser_svga: '/svga/entrances/cruiser_moto.svga',
  yacht_svga: '/svga/gifts/golden_yacht.svga',
  jet_svga: '/svga/gifts/stealth_jet.svga',
  castle_svga: '/svga/gifts/dream_castle.svga',
  lion_svga: '/svga/gifts/lion_king.svga',
  velvet_rose_svga: '/svga/gifts/velvet_rose.svga',
  diamond_ring_svga: '/svga/gifts/diamond_ring.svga',
  carriage_svga: '/svga/gifts/horse_carriage.svga',
  rolls_royce_svga: '/svga/gifts/rolls_royce.svga',
  bugatti_svga: '/svga/gifts/bugatti_chiron.svga',
  whale_svga: '/svga/gifts/deep_sea_whale.svga',
  fireworks_svga: '/svga/gifts/golden_fireworks.svga',
  balloon_arch_svga: '/svga/gifts/sovereign_crown.svga',
  cloud_bear_svga: '/svga/gifts/aeroplane.svga',
  wedding_dress_svga: '/svga/gifts/emerald_jewel.svga',
  moon_lotus_svga: '/svga/gifts/phoenix_fire.svga',
  magic_book_svga: '/svga/gifts/magic_book.svga',
  dream_wedding_svga: '/svga/gifts/dream_wedding.svga',
  cupid_arrow_svga: '/svga/gifts/cupid_arrow.svga',
  pearl_necklace_svga: '/svga/gifts/pearl_necklace.svga',
  teddy_heart_svga: '/svga/gifts/teddy_heart.svga',
  kiss_svga: '/svga/gifts/kiss_love.svga',
  candy_town_svga: '/svga/gifts_extra/candy_town.svga',
  astronaut_svga: '/svga/gifts_extra/astronaut_vip.svga',
  extra_castle_svga: '/svga/gifts_extra/dream_castle.svga',
  warrior_chariot_svga: '/svga/gifts/golden_warrior_chariot.svga',
  cash_gun_svga: '/svga/gifts/rich_cash_gun.svga',
  roaring_lion_svga: '/svga/gifts/roaring_golden_lion.svga',
  cp_perfume_svga: '/svga/gifts/cp_perfume.svga',
  rose_bouquet_svga: '/svga/gifts/rose_bouquet.svga',
  twin_hearts_cp_svga: '/svga/gifts/twin_hearts_cp.svga',
  love_roadster_svga: '/svga/gifts/love_roadster.svga',
  cp_castle_svga: '/svga/gifts/cp_castle.svga',
};

const ALPHA_VIDEO_SCENE_URLS: Partial<Record<ShowcaseSceneType, string>> = ALPHA_VIDEO_GIFT_SCENE_URLS;

// Cache parsed SVGA animations so repeat throws start instantaneously (bounded LRU)
const MAX_GIFT_SVGA_CACHE = 12;
const svgaEntityCache = new Map<string, any>();
const svgaGiftInFlight = new Map<string, Promise<any>>();
const normalizedSvgaItems = new WeakSet<object>();

// Exact uncropped canvas bounds for SVGA gifts whose sprites extend beyond their authored viewBox
const SVGA_VIEWBOX_FIXES: Partial<
  Record<ShowcaseSceneType, { width: number; height: number; dx: number; dy: number }>
> = {
  // All 133 lion frames span x=[-82.7..832.7], y=[0..1626.4] inside 750x1624 (both sides cropped)
  roaring_lion_svga: { width: 916, height: 1626, dx: 83, dy: 0 },
  // Winged lion's wings extend to x=903 during hero roar frames inside 750x1334
  lion_svga: { width: 920, height: 1334, dx: 15, dy: 0 },
  // Dragon outer glow/wings extend to x=[-28.7..431.3], y=[39..435] inside 400x400
  dragon_svga: { width: 464, height: 440, dx: 32, dy: 0 },
};

function ensureSvgaViewBoxFit(videoItem: any, scene: ShowcaseSceneType): void {
  if (!videoItem || typeof videoItem !== 'object' || normalizedSvgaItems.has(videoItem)) return;
  const fix = SVGA_VIEWBOX_FIXES[scene];
  if (!fix) return;

  normalizedSvgaItems.add(videoItem);
  if (videoItem.videoSize) {
    videoItem.videoSize.width = fix.width;
    videoItem.videoSize.height = fix.height;
  }
  const sprites = Array.isArray(videoItem.sprites) ? videoItem.sprites : [];
  for (let i = 0; i < sprites.length; i++) {
    const frames = Array.isArray(sprites[i]?.frames) ? sprites[i].frames : [];
    for (let j = 0; j < frames.length; j++) {
      const fr = frames[j];
      if (!fr) continue;
      if (fr.transform) {
        fr.transform = {
          a: fr.transform.a ?? 1,
          b: fr.transform.b ?? 0,
          c: fr.transform.c ?? 0,
          d: fr.transform.d ?? 1,
          tx: (fr.transform.tx ?? 0) + fix.dx,
          ty: (fr.transform.ty ?? 0) + fix.dy,
        };
      } else if (fix.dx !== 0 || fix.dy !== 0) {
        fr.transform = { a: 1, b: 0, c: 0, d: 1, tx: fix.dx, ty: fix.dy };
      }
    }
  }
}

function loadCachedGiftSvga(svgaUrl: string, svgaLib: any): Promise<any> {
  const existing = svgaEntityCache.get(svgaUrl);
  if (existing) {
    svgaEntityCache.delete(svgaUrl);
    svgaEntityCache.set(svgaUrl, existing);
    return Promise.resolve(existing);
  }

  const pending = svgaGiftInFlight.get(svgaUrl);
  if (pending) return pending;

  const promise = new Promise<any>((resolve, reject) => {
    ensureSvgaZipGlobals();
    const parser = new svgaLib.Parser();
    parser.load(
      svgaUrl,
      (videoItem: any) => {
        if (svgaEntityCache.has(svgaUrl)) {
          svgaEntityCache.delete(svgaUrl);
        } else if (svgaEntityCache.size >= MAX_GIFT_SVGA_CACHE) {
          const oldest = svgaEntityCache.keys().next().value;
          if (oldest !== undefined) svgaEntityCache.delete(oldest);
        }
        svgaEntityCache.set(svgaUrl, videoItem);
        resolve(videoItem);
      },
      (err: any) => reject(err || new Error(`Failed SVGA gift ${svgaUrl}`))
    );
  });

  svgaGiftInFlight.set(svgaUrl, promise);
  promise.finally(() => svgaGiftInFlight.delete(svgaUrl));
  return promise;
}

// Cache black-backdrop-stripped solid sprites so Ships/Jets/Castles/Lions sit opaquely over ocean/sky waves
const MAX_GIFT_SPRITE_CACHE = 24;
const spriteCanvasCache = new Map<string, HTMLCanvasElement>();

function loadCutoutSprite(url: string): Promise<HTMLCanvasElement> {
  const existing = spriteCanvasCache.get(url);
  if (existing) {
    spriteCanvasCache.delete(url);
    spriteCanvasCache.set(url, existing);
    return Promise.resolve(existing);
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      const targetSize = 440;
      const off = document.createElement('canvas');
      off.width = targetSize;
      off.height = targetSize;
      const octx = off.getContext('2d');
      if (!octx) {
        reject(new Error('No 2d ctx'));
        return;
      }
      octx.drawImage(img, 0, 0, targetSize, targetSize);
      const imageData = octx.getImageData(0, 0, targetSize, targetSize);
      const d = imageData.data;

      // Flood-fill pure black studio backdrop from all 4 outer borders so interior dark hull/tires stay 100% solid
      const total = targetSize * targetSize;
      const visited = new Uint8Array(total);
      const queue = new Int32Array(total);
      let head = 0;
      let tail = 0;

      const isBlack = (idx4: number) => {
        const r = d[idx4];
        const g = d[idx4 + 1];
        const b = d[idx4 + 2];
        return r < 22 && g < 22 && b < 22;
      };

      const pushIfDark = (p: number) => {
        if (visited[p]) return;
        if (isBlack(p * 4)) {
          visited[p] = 1;
          queue[tail++] = p;
        }
      };

      for (let x = 0; x < targetSize; x++) {
        pushIfDark(x);
        pushIfDark((targetSize - 1) * targetSize + x);
      }
      for (let y = 0; y < targetSize; y++) {
        pushIfDark(y * targetSize);
        pushIfDark(y * targetSize + (targetSize - 1));
      }

      while (head < tail) {
        const p = queue[head++];
        const i4 = p * 4;
        d[i4 + 3] = 0;

        const px = p % targetSize;
        const py = (p / targetSize) | 0;
        if (px > 0) pushIfDark(p - 1);
        if (px < targetSize - 1) pushIfDark(p + 1);
        if (py > 0) pushIfDark(p - targetSize);
        if (py < targetSize - 1) pushIfDark(p + targetSize);
      }

      // Soft anti-aliased edge feathering on pixels adjacent to the keyed background
      for (let y = 1; y < targetSize - 1; y++) {
        for (let x = 1; x < targetSize - 1; x++) {
          const p = y * targetSize + x;
          if (visited[p]) continue;
          const touchesBg =
            visited[p - 1] || visited[p + 1] || visited[p - targetSize] || visited[p + targetSize];
          if (touchesBg) {
            const i4 = p * 4;
            const lum = Math.max(d[i4], d[i4 + 1], d[i4 + 2]);
            if (lum < 58) {
              d[i4 + 3] = Math.min(255, Math.max(40, ((lum - 16) / 42) * 255)) | 0;
            }
          }
        }
      }

      octx.putImageData(imageData, 0, 0);
      if (spriteCanvasCache.has(url)) {
        spriteCanvasCache.delete(url);
      } else if (spriteCanvasCache.size >= MAX_GIFT_SPRITE_CACHE) {
        const oldest = spriteCanvasCache.keys().next().value;
        if (oldest !== undefined) spriteCanvasCache.delete(oldest);
      }
      spriteCanvasCache.set(url, off);
      resolve(off);
    };
    img.onerror = () => reject(new Error(`Failed sprite ${url}`));
    img.src = url;
  });
}

function getGiftVeilColors(scene: ShowcaseSceneType): { accentHex: string; secondaryHex: string } {
  if (
    scene === 'velvet_rose_svga' ||
    scene === 'rose_svga' ||
    scene === 'romance_petals' ||
    scene === 'kiss_svga' ||
    scene === 'teddy_heart_svga' ||
    scene === 'cupid_arrow_svga' ||
    scene === 'dream_wedding_svga' ||
    scene === 'diamond_ring_svga' ||
    scene === 'pearl_necklace_svga' ||
    scene === 'wedding_dress_svga' ||
    scene === 'cp_perfume_svga' ||
    scene === 'rose_bouquet_svga' ||
    scene === 'twin_hearts_cp_svga' ||
    scene === 'love_roadster_svga'
  ) {
    return { accentHex: '#F43F5E', secondaryHex: '#4C0519' };
  }
  if (
    scene === 'whale_svga' ||
    scene === 'yacht_sea' ||
    scene === 'yacht_svga' ||
    scene === 'jet_sky' ||
    scene === 'jet_svga' ||
    scene === 'frost_truck' ||
    scene === 'white_eagle_alpha' ||
    scene === 'thunder_dragon_alpha' ||
    scene === 'astronaut_svga' ||
    scene === 'cloud_bear_svga'
  ) {
    return { accentHex: '#0EA5E9', secondaryHex: '#0C244A' };
  }
  if (
    scene === 'phoenix_lava_alpha' ||
    scene === 'phoenix_svga' ||
    scene === 'moon_lotus_svga' ||
    scene === 'fire_horse' ||
    scene === 'twin_dragon_alpha' ||
    scene === 'dragon_svga' ||
    scene === 'roaring_lion_svga' ||
    scene === 'lion_svga' ||
    scene === 'lion_roar'
  ) {
    return { accentHex: '#F97316', secondaryHex: '#3B0A08' };
  }
  if (scene === 'money_tree_alpha' || scene === 'moto_cruiser_svga') {
    return { accentHex: '#10B981', secondaryHex: '#062C22' };
  }
  return { accentHex: '#D4AF37', secondaryHex: '#1E1038' };
}

export const GiftFullScreenShowcase: React.FC<GiftFullScreenShowcaseProps> = ({
  showcase,
  isLowPerformanceMode = false,
  zIndexClass = 'z-[56]',
}) => {
  const isPortrait = useIsPortraitViewport(0.68);
  const svgaHostRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const svgaUrl = showcase ? SVGA_SCENE_URLS[showcase.scene] : undefined;
  const alphaVideoUrl = showcase ? ALPHA_VIDEO_SCENE_URLS[showcase.scene] : undefined;
  const veilColors = showcase ? getGiftVeilColors(showcase.scene) : { accentHex: '#D4AF37', secondaryHex: '#1E1038' };

  // 1. Real Live-App SVGA Animation Playback (no text overlays)
  useEffect(() => {
    if (!showcase || !svgaUrl || !svgaHostRef.current) return;
    let cancelled = false;
    const svgaLib = (SVGA as any)?.Parser ? (SVGA as any) : (window as any).SVGA;
    if (!svgaLib) return;

    const host = svgaHostRef.current;
    host.innerHTML = '';
    host.setAttribute('dir', 'ltr');
    host.style.direction = 'ltr';
    host.style.textAlign = 'left';

    const player = new svgaLib.Player(host);
    player.loops = 1;
    player.clearsAfterStop = true;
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

    let stopSound: (() => void) | null = null;
    const startItem = (videoItem: any) => {
      if (cancelled) return;
      try {
        ensureSvgaViewBoxFit(videoItem, showcase.scene);
        player.setVideoItem(videoItem);
        const hasViewBoxFix = Boolean(SVGA_VIEWBOX_FIXES[showcase.scene]);
        const vw = videoItem?.videoSize?.width || 0;
        const vh = videoItem?.videoSize?.height || 0;
        const cw = host.clientWidth || window.innerWidth || 390;
        const ch = host.clientHeight || window.innerHeight || 844;
        let mode: 'AspectFit' | 'AspectFill' = 'AspectFit';
        if (!hasViewBoxFix && vw > 0 && vh > 0 && ch > 0) {
          const videoRatio = vw / vh;
          const viewRatio = cw / ch;
          const mismatch = Math.max(videoRatio / viewRatio, viewRatio / videoRatio);
          if (videoRatio <= 0.62 && viewRatio <= 0.68 && mismatch <= 1.28) {
            mode = 'AspectFill';
          }
        }
        player.setContentMode(mode);
        handleResize();
        player.startAnimation();
        stopSound = playGiftSceneSound(showcase.scene, showcase.giftId);
      } catch (_) {}
    };

    loadCachedGiftSvga(svgaUrl, svgaLib)
      .then((videoItem) => startItem(videoItem))
      .catch(() => {});

    return () => {
      cancelled = true;
      ro?.disconnect();
      window.removeEventListener('resize', handleResize);
      try {
        stopSound?.();
        stopSound = null;
      } catch (_) {}
      try {
        player.stopAnimation(true);
        player.clear();
      } catch (_) {}
      if (host) host.innerHTML = '';
    };
  }, [showcase?.id, svgaUrl]);

  // 1b. Alpha-Video Luxury Gift Audio Playback
  useEffect(() => {
    if (!showcase || !alphaVideoUrl) return;
    const stopSound = playGiftSceneSound(showcase.scene, showcase.giftId);
    return () => {
      try {
        stopSound?.();
      } catch (_) {}
    };
  }, [showcase?.id, alphaVideoUrl]);

  // 2. Living Canvas Scenes (Ship sailing on animated ocean waves, Jet through clouds, Castle + Fireworks, Lion charge, Petals)
  useEffect(() => {
    if (!showcase || svgaUrl || alphaVideoUrl) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cancelled = false;
    const stopSound = playGiftSceneSound(showcase.scene, showcase.giftId);
    let width = 390;
    let height = 740;
    const syncMetrics = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(300, Math.floor(rect.width || 390));
      height = Math.max(460, Math.floor(rect.height || 740));
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const nextW = Math.floor(width * dpr);
      const nextH = Math.floor(height * dpr);
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    syncMetrics();
    let roCanvas: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      roCanvas = new ResizeObserver(syncMetrics);
      roCanvas.observe(canvas);
    }
    window.addEventListener('resize', syncMetrics);

    let sprite: HTMLCanvasElement | null = null;
    loadCutoutSprite(getGiftImageUrl(showcase.giftId))
      .then((s) => {
        if (!cancelled) sprite = s;
      })
      .catch(() => {});

    // Scene-specific simulation state
    const stars = Array.from({ length: isLowPerformanceMode ? 24 : 48 }, () => ({
      x: Math.random() * width,
      y: Math.random() * (height * 0.52),
      r: 0.8 + Math.random() * 1.8,
      phase: Math.random() * Math.PI * 2
    }));

    // Water spray droplets for yacht wake
    const sprayDrops: Array<{ x: number; y: number; vx: number; vy: number; r: number; life: number; maxLife: number }> = [];

    // Clouds for jet sky
    const clouds = Array.from({ length: 10 }, (_, i) => ({
      x: (i / 10) * (width + 220) - 80,
      y: height * (0.14 + (i % 5) * 0.14) + Math.random() * 25,
      scale: 0.7 + (i % 3) * 0.35,
      speed: 2.2 + (i % 4) * 1.2,
      alpha: 0.25 + (i % 3) * 0.14
    }));

    // Fireworks shells for castle_fireworks
    interface Spark {
      x: number;
      y: number;
      vx: number;
      vy: number;
      color: string;
      life: number;
      maxLife: number;
    }
    const sparks: Spark[] = [];
    const fwColors = ['#FDE047', '#FB7185', '#38BDF8', '#34D399', '#F97316', '#C084FC'];
    const spawnFirework = (bx: number, by: number, colorIdx: number) => {
      const n = isLowPerformanceMode ? 24 : 42;
      const color = fwColors[colorIdx % fwColors.length];
      for (let i = 0; i < n; i++) {
        const ang = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.18;
        const spd = 1.8 + Math.random() * 4.4;
        sparks.push({
          x: bx,
          y: by,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          color,
          life: 0,
          maxLife: 45 + Math.random() * 28
        });
      }
    };
    let nextFwAt = 220;
    let fwSeq = 0;

    // Lion golden dust motes & Petals
    const motes = Array.from({ length: isLowPerformanceMode ? 22 : 44 }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: showcase.scene === 'lion_roar' ? (Math.random() - 0.5) * 5 : (Math.random() - 0.5) * 1.8,
      vy: showcase.scene === 'romance_petals' ? 1.8 + Math.random() * 2.4 : (Math.random() - 0.5) * 4,
      size: 3 + Math.random() * 5,
      rot: Math.random() * Math.PI * 2,
      color: i % 2 === 0 ? '#FDE047' : '#FB7185'
    }));

    let rafId = 0;
    const startTs = performance.now();
    const totalMs = showcase.durationMs;

    const renderFrame = (now: number) => {
      if (cancelled) return;
      const elapsed = now - startTs;
      const p = Math.min(1, elapsed / totalMs);
      ctx.clearRect(0, 0, width, height);

      if (showcase.scene === 'yacht_sea') {
        // --- LIVING OCEAN CRUISE SCENE ---
        const horizonY = height * 0.56;

        // 1. Twilight sky gradient
        const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
        skyGrad.addColorStop(0, 'rgba(4, 10, 26, 0.92)');
        skyGrad.addColorStop(0.58, 'rgba(10, 34, 68, 0.88)');
        skyGrad.addColorStop(1, 'rgba(20, 82, 118, 0.86)');
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, width, horizonY + 12);

        // Twinkling stars
        stars.forEach((st) => {
          const a = 0.35 + 0.55 * Math.sin(elapsed * 0.004 + st.phase);
          ctx.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
          ctx.fill();
        });

        // Glowing full moon
        const moonX = width * 0.24;
        const moonY = height * 0.21;
        const moonGlow = ctx.createRadialGradient(moonX, moonY, 8, moonX, moonY, 75);
        moonGlow.addColorStop(0, 'rgba(254, 249, 195, 0.95)');
        moonGlow.addColorStop(0.32, 'rgba(253, 224, 71, 0.35)');
        moonGlow.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = moonGlow;
        ctx.beginPath();
        ctx.arc(moonX, moonY, 75, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FEF9C3';
        ctx.beginPath();
        ctx.arc(moonX, moonY, 20, 0, Math.PI * 2);
        ctx.fill();

        // 2. Deep ocean base
        const seaGrad = ctx.createLinearGradient(0, horizonY, 0, height);
        seaGrad.addColorStop(0, '#0C4A6E');
        seaGrad.addColorStop(0.45, '#072F4A');
        seaGrad.addColorStop(1, '#021221');
        ctx.fillStyle = seaGrad;
        ctx.fillRect(0, horizonY, width, height - horizonY);

        // Shimmering moon reflection on sea
        for (let r = 0; r < 14; r++) {
          const ry = horizonY + 10 + r * 14;
          const rw = 26 + r * 4 + Math.sin(elapsed * 0.006 + r) * 8;
          ctx.fillStyle = `rgba(254, 240, 138, ${Math.max(0.04, 0.24 - r * 0.015)})`;
          ctx.fillRect(moonX - rw / 2 + Math.sin(elapsed * 0.004 + r) * 6, ry, rw, 3);
        }

        const drawWaveLayer = (
          baseY: number,
          amp: number,
          freq: number,
          speed: number,
          fillStyle: string,
          crestColor: string
        ) => {
          ctx.beginPath();
          ctx.moveTo(0, height);
          for (let x = 0; x <= width + 10; x += 10) {
            const y =
              baseY +
              Math.sin(x * freq + elapsed * speed) * amp +
              Math.cos(x * freq * 0.55 - elapsed * speed * 0.7) * (amp * 0.45);
            ctx.lineTo(x, y);
          }
          ctx.lineTo(width, height);
          ctx.closePath();
          ctx.fillStyle = fillStyle;
          ctx.fill();

          // Glowing sea-foam crest line
          ctx.beginPath();
          for (let x = 0; x <= width + 10; x += 10) {
            const y =
              baseY +
              Math.sin(x * freq + elapsed * speed) * amp +
              Math.cos(x * freq * 0.55 - elapsed * speed * 0.7) * (amp * 0.45);
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = crestColor;
          ctx.lineWidth = 2.2;
          ctx.stroke();
        };

        // Far wave layer behind ship
        drawWaveLayer(horizonY + 12, 7, 0.022, 0.0024, 'rgba(14, 116, 144, 0.65)', 'rgba(125, 211, 252, 0.35)');
        drawWaveLayer(horizonY + 38, 10, 0.019, -0.0032, 'rgba(8, 76, 108, 0.8)', 'rgba(165, 243, 252, 0.45)');

        // 3. Ship sailing across the sea (Right -> Left)
        const shipWidth = Math.min(310, width * 0.78, height * 0.44);
        const shipHeight = shipWidth;
        // Smooth ease-in-out cruise across the screen
        const travel = 0.08 + p * 0.84;
        const shipX = width + 95 - travel * (width + 190);
        const midWaveBase = horizonY + 52;
        const waveAtShip =
          midWaveBase +
          Math.sin(shipX * 0.017 + elapsed * 0.004) * 11 +
          Math.cos(shipX * 0.009 - elapsed * 0.0028) * 5;
        const waveAhead =
          midWaveBase +
          Math.sin((shipX - 30) * 0.017 + elapsed * 0.004) * 11 +
          Math.cos((shipX - 30) * 0.009 - elapsed * 0.0028) * 5;
        const pitchAngle = Math.atan2(waveAtShip - waveAhead, 30) * 0.55;

        // Bow spotlight beam sweeping water ahead
        ctx.save();
        ctx.translate(shipX - shipWidth * 0.28, waveAtShip - 22);
        const beamGrad = ctx.createLinearGradient(0, 0, -170, 30);
        beamGrad.addColorStop(0, 'rgba(254, 240, 138, 0.32)');
        beamGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-175, -18);
        ctx.lineTo(-175, 42);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // Draw Solid 3D Luxury Cruise Ship Sprite
        if (sprite) {
          ctx.save();
          ctx.translate(shipX, waveAtShip - shipHeight * 0.14);
          ctx.rotate(pitchAngle);
          // Mirror sprite horizontally if heading left so bow leads forward naturally
          ctx.scale(-1, 1);
          ctx.drawImage(sprite, -shipWidth / 2, -shipHeight / 2, shipWidth, shipHeight);
          ctx.restore();
        }

        // White foam wake behind stern & bow splash droplets
        for (let i = 0; i < 2; i++) {
          sprayDrops.push({
            x: shipX + shipWidth * 0.34 + (Math.random() - 0.5) * 18,
            y: waveAtShip + 12 + Math.random() * 8,
            vx: 1.5 + Math.random() * 2.5,
            vy: -(0.8 + Math.random() * 2.2),
            r: 2 + Math.random() * 3.5,
            life: 0,
            maxLife: 28 + Math.random() * 20
          });
        }
        // Bow splash
        if (Math.random() < 0.75) {
          sprayDrops.push({
            x: shipX - shipWidth * 0.32,
            y: waveAtShip + 10,
            vx: -(0.5 + Math.random() * 1.8),
            vy: -(1.4 + Math.random() * 2.4),
            r: 1.8 + Math.random() * 2.8,
            life: 0,
            maxLife: 22 + Math.random() * 14
          });
        }

        for (let i = sprayDrops.length - 1; i >= 0; i--) {
          const d = sprayDrops[i];
          d.life++;
          d.x += d.vx;
          d.y += d.vy;
          d.vy += 0.09;
          const a = Math.max(0, 1 - d.life / d.maxLife) * 0.75;
          ctx.fillStyle = `rgba(224, 242, 254, ${a.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
          ctx.fill();
          if (d.life >= d.maxLife) sprayDrops.splice(i, 1);
        }

        // Foreground rolling wave partially overlapping ship keel for true ocean immersion!
        drawWaveLayer(horizonY + 80, 12, 0.015, 0.0046, 'rgba(6, 52, 82, 0.88)', 'rgba(224, 242, 254, 0.65)');
        drawWaveLayer(horizonY + 125, 14, 0.013, -0.0038, 'rgba(3, 30, 52, 0.94)', 'rgba(103, 232, 249, 0.35)');
      } else if (showcase.scene === 'jet_sky') {
        // --- LIVING JET THROUGH CLOUDS SCENE ---
        const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
        skyGrad.addColorStop(0, 'rgba(10, 16, 48, 0.9)');
        skyGrad.addColorStop(0.6, 'rgba(28, 56, 118, 0.85)');
        skyGrad.addColorStop(1, 'rgba(245, 158, 11, 0.25)');
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, width, height);

        // Moving clouds
        clouds.forEach((c) => {
          c.x -= c.speed;
          c.y += c.speed * 0.22;
          if (c.x < -160) {
            c.x = width + 140;
            c.y = height * (0.1 + Math.random() * 0.65);
          }
          ctx.save();
          ctx.translate(c.x, c.y);
          ctx.scale(c.scale, c.scale);
          ctx.fillStyle = `rgba(226, 232, 240, ${c.alpha})`;
          ctx.beginPath();
          ctx.arc(0, 0, 34, 0, Math.PI * 2);
          ctx.arc(32, -8, 28, 0, Math.PI * 2);
          ctx.arc(-32, 4, 24, 0, Math.PI * 2);
          ctx.arc(58, 6, 20, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // Private Jet climbing diagonally Bottom-Left -> Top-Right with twin contrails
        const jetProgress = Math.min(1, p * 1.06);
        const jetX = -90 + jetProgress * (width + 180);
        const jetY = height * 0.72 - jetProgress * (height * 0.56);
        const jetSize = Math.min(280, width * 0.72, height * 0.42);

        // Twin wingtip contrails
        const drawContrail = (ox: number, oy: number) => {
          const grad = ctx.createLinearGradient(jetX + ox, jetY + oy, jetX + ox - 210, jetY + oy + 125);
          grad.addColorStop(0, 'rgba(224, 242, 254, 0.85)');
          grad.addColorStop(1, 'rgba(224, 242, 254, 0)');
          ctx.strokeStyle = grad;
          ctx.lineWidth = 4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(jetX + ox, jetY + oy);
          ctx.lineTo(jetX + ox - 210, jetY + oy + 125);
          ctx.stroke();
        };
        drawContrail(-34, 24);
        drawContrail(-12, 42);

        if (sprite) {
          ctx.save();
          ctx.translate(jetX, jetY);
          ctx.rotate(-0.08);
          ctx.drawImage(sprite, -jetSize / 2, -jetSize / 2, jetSize, jetSize);
          ctx.restore();
        }
      } else if (showcase.scene === 'castle_fireworks') {
        // --- LIVING PALACE + MULTI-BURST SKY FIREWORKS ---
        const nightGrad = ctx.createLinearGradient(0, 0, 0, height);
        nightGrad.addColorStop(0, 'rgba(4, 9, 22, 0.92)');
        nightGrad.addColorStop(0.65, 'rgba(6, 38, 34, 0.88)');
        nightGrad.addColorStop(1, 'rgba(2, 12, 10, 0.95)');
        ctx.fillStyle = nightGrad;
        ctx.fillRect(0, 0, width, height);

        // Sweeping stage spotlights from ground
        const sweep = Math.sin(elapsed * 0.0028) * 0.25;
        const drawBeam = (originX: number, angle: number) => {
          ctx.save();
          ctx.translate(originX, height * 0.88);
          ctx.rotate(angle);
          const bGrad = ctx.createLinearGradient(0, 0, 0, -height * 0.85);
          bGrad.addColorStop(0, 'rgba(253, 224, 71, 0.28)');
          bGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
          ctx.fillStyle = bGrad;
          ctx.beginPath();
          ctx.moveTo(-12, 0);
          ctx.lineTo(-90, -height * 0.85);
          ctx.lineTo(90, -height * 0.85);
          ctx.lineTo(12, 0);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        };
        drawBeam(width * 0.22, 0.22 + sweep);
        drawBeam(width * 0.78, -0.22 - sweep);

        // Spawn multi-stage sky fireworks
        if (elapsed >= nextFwAt && elapsed < totalMs - 700) {
          const positions = [
            [width * 0.24, height * 0.24],
            [width * 0.76, height * 0.22],
            [width * 0.5, height * 0.16],
            [width * 0.32, height * 0.34],
            [width * 0.68, height * 0.32]
          ];
          const [bx, by] = positions[fwSeq % positions.length];
          spawnFirework(bx, by, fwSeq);
          fwSeq++;
          nextFwAt += 420;
        }

        for (let i = sparks.length - 1; i >= 0; i--) {
          const sp = sparks[i];
          sp.life++;
          sp.x += sp.vx;
          sp.y += sp.vy;
          sp.vy += 0.065;
          sp.vx *= 0.985;
          const a = Math.max(0, 1 - sp.life / sp.maxLife);
          ctx.strokeStyle = sp.color;
          ctx.globalAlpha = a;
          ctx.lineWidth = 2.4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(sp.x, sp.y);
          ctx.lineTo(sp.x - sp.vx * 2.5, sp.y - sp.vy * 2.5);
          ctx.stroke();
          ctx.globalAlpha = 1;
          if (sp.life >= sp.maxLife) sparks.splice(i, 1);
        }

        // Majestic rising palace castle
        if (sprite) {
          const rise = Math.min(1, p / 0.22);
          const easeRise = 1 - Math.pow(1 - rise, 3);
          const cSize = Math.min(310, width * 0.78, height * 0.44);
          const cy = height * 0.63 + (1 - easeRise) * 90;
          ctx.save();
          ctx.globalAlpha = easeRise;
          ctx.drawImage(sprite, width / 2 - cSize / 2, cy - cSize / 2, cSize, cSize);
          ctx.restore();
        }
      } else if (showcase.scene === 'lion_roar') {
        // --- LIVING GOLDEN LION CHARGE & SHOCKWAVES ---
        const bgGrad = ctx.createRadialGradient(width / 2, height * 0.45, 20, width / 2, height * 0.45, height * 0.65);
        bgGrad.addColorStop(0, 'rgba(180, 83, 9, 0.58)');
        bgGrad.addColorStop(0.55, 'rgba(45, 16, 2, 0.88)');
        bgGrad.addColorStop(1, 'rgba(8, 4, 1, 0.94)');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, width, height);

        // Volumetric sun rays
        ctx.save();
        ctx.translate(width / 2, height * 0.46);
        ctx.rotate(elapsed * 0.0007);
        for (let i = 0; i < 12; i++) {
          ctx.rotate((Math.PI * 2) / 12);
          ctx.fillStyle = 'rgba(253, 224, 71, 0.09)';
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(-18, -height);
          ctx.lineTo(18, -height);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        // Roar shockwaves
        for (let r = 0; r < 3; r++) {
          const rp = ((elapsed + r * 420) % 1260) / 1260;
          ctx.strokeStyle = `rgba(251, 191, 36, ${(1 - rp) * 0.65})`;
          ctx.lineWidth = 4 * (1 - rp) + 1;
          ctx.beginPath();
          ctx.arc(width / 2, height * 0.46, 40 + rp * (width * 0.68), 0, Math.PI * 2);
          ctx.stroke();
        }

        // Golden dust storm motes
        motes.forEach((m) => {
          m.x += m.vx;
          m.y += m.vy;
          if (m.x < 0) m.x = width;
          if (m.x > width) m.x = 0;
          if (m.y < 0) m.y = height;
          if (m.y > height) m.y = 0;
          ctx.fillStyle = m.color;
          ctx.globalAlpha = 0.72;
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.size * 0.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        });

        // Charging Lion Sprite with subtle roar shake
        if (sprite) {
          const charge = Math.min(1, p / 0.2);
          const roarWindow = p > 0.2 && p < 0.6 ? Math.sin(elapsed * 0.06) * 4 : 0;
          const lionScale = 0.4 + 0.78 * (1 - Math.pow(1 - charge, 3));
          const lSize = Math.min(290, width * 0.74, height * 0.43) * lionScale;
          ctx.drawImage(sprite, width / 2 - lSize / 2 + roarWindow, height * 0.46 - lSize / 2, lSize, lSize);
        }
      } else if (showcase.scene === 'royal_crown_scene') {
        // --- REGAL ROYAL CROWN RADIANCE ---
        const cGrad = ctx.createRadialGradient(width / 2, height * 0.44, 16, width / 2, height * 0.44, height * 0.56);
        cGrad.addColorStop(0, 'rgba(250, 204, 21, 0.36)');
        cGrad.addColorStop(0.55, 'rgba(30, 18, 4, 0.84)');
        cGrad.addColorStop(1, 'rgba(6, 4, 1, 0.92)');
        ctx.fillStyle = cGrad;
        ctx.fillRect(0, 0, width, height);

        ctx.save();
        ctx.translate(width / 2, height * 0.44);
        ctx.rotate(elapsed * 0.0005);
        for (let i = 0; i < 10; i++) {
          ctx.rotate((Math.PI * 2) / 10);
          ctx.fillStyle = 'rgba(253, 224, 71, 0.1)';
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(-14, -height * 0.75);
          ctx.lineTo(14, -height * 0.75);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        motes.forEach((m) => {
          m.x += m.vx * 0.45;
          m.y -= Math.abs(m.vy) * 0.65 + 0.6;
          if (m.y < -16) {
            m.y = height + 16;
            m.x = Math.random() * width;
          }
          ctx.fillStyle = '#FDE047';
          ctx.globalAlpha = 0.75;
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.size * 0.42, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        });

        if (sprite) {
          const rise = Math.min(1, p / 0.22);
          const crownScale = 0.52 + 0.48 * (1 - Math.pow(1 - rise, 3));
          const hoverY = Math.sin(elapsed * 0.004) * 7;
          const cSize = Math.min(250, width * 0.66, height * 0.38) * crownScale;
          ctx.drawImage(sprite, width / 2 - cSize / 2, height * 0.44 - cSize / 2 + hoverY, cSize, cSize);
        }
      } else {
        // --- ROMANCE SILK PETALS & CRYSTAL AURA ---
        const romGrad = ctx.createRadialGradient(width / 2, height * 0.46, 20, width / 2, height * 0.46, height * 0.6);
        romGrad.addColorStop(0, 'rgba(190, 24, 93, 0.46)');
        romGrad.addColorStop(0.6, 'rgba(48, 8, 28, 0.85)');
        romGrad.addColorStop(1, 'rgba(12, 2, 10, 0.92)');
        ctx.fillStyle = romGrad;
        ctx.fillRect(0, 0, width, height);

        motes.forEach((m) => {
          m.x += m.vx + Math.sin(elapsed * 0.003 + m.rot) * 0.7;
          m.y += Math.abs(m.vy) + 0.8;
          m.rot += 0.04;
          if (m.y > height + 20) {
            m.y = -20;
            m.x = Math.random() * width;
          }
          ctx.save();
          ctx.translate(m.x, m.y);
          ctx.rotate(m.rot);
          ctx.fillStyle = m.color;
          ctx.globalAlpha = 0.78;
          ctx.beginPath();
          ctx.ellipse(0, 0, m.size, m.size * 0.55, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        if (sprite) {
          const sScale = Math.min(1, p / 0.2);
          const hoverY = Math.sin(elapsed * 0.004) * 8;
          const rSize = Math.min(240, width * 0.62, height * 0.38) * (0.45 + 0.55 * sScale);
          ctx.drawImage(sprite, width / 2 - rSize / 2, height * 0.46 - rSize / 2 + hoverY, rSize, rSize);
        }
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => {
      cancelled = true;
      roCanvas?.disconnect();
      window.removeEventListener('resize', syncMetrics);
      try {
        stopSound();
      } catch (_) {}
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [showcase?.id, svgaUrl, isLowPerformanceMode]);

  return (
    <AnimatePresence>
      {showcase && (
        <motion.div
          key={showcase.id}
          dir="ltr"
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 1, 1, 0] }}
          exit={{ opacity: 0 }}
          transition={{
            duration: showcase.durationMs / 1000,
            times: alphaVideoUrl ? [0, 0.03, 0.96, 1] : [0, 0.08, 0.9, 1],
            ease: 'easeInOut',
          }}
          className={`fixed inset-0 ${zIndexClass} pointer-events-none flex items-center justify-center select-none overflow-hidden`}
          style={{ direction: 'ltr' }}
        >
          {/* Subtle perimeter-only blur + radial vignette veil matching gift theme */}
          <FullScreenEdgeVeil
            accentHex={veilColors.accentHex}
            secondaryHex={veilColors.secondaryHex}
            strength={alphaVideoUrl || svgaUrl ? 0.96 : 0.72}
          />

          <div
            style={alphaVideoUrl || svgaUrl ? SOFT_STAGE_EDGE_MASK : undefined}
            className={
              alphaVideoUrl || svgaUrl
                ? 'relative z-10 w-full h-full md:w-[min(100vw,calc(100dvh*0.64))] md:max-w-[560px] overflow-hidden flex items-center justify-center'
                : 'relative z-10 w-full h-full overflow-hidden flex items-center justify-center'
            }
          >
            {alphaVideoUrl ? (
              <div className="relative w-full h-full flex items-center justify-center pointer-events-none overflow-hidden">
                <AlphaVideoCanvas
                  key={showcase.id}
                  videoUrl={alphaVideoUrl}
                  loop={false}
                  muted={true}
                  animated={true}
                  fit={isPortrait ? 'cover' : 'contain'}
                  fadeEnvelope={true}
                  sharpen={0.28}
                  edgeSoftness={0.07}
                  className="w-full h-full"
                />
              </div>
            ) : svgaUrl ? (
              <div
                ref={svgaHostRef}
                dir="ltr"
                style={{ direction: 'ltr', textAlign: 'left' }}
                className="relative w-full h-full pointer-events-none overflow-hidden"
              />
            ) : (
              <canvas
                ref={canvasRef}
                className="relative w-full h-full pointer-events-none block"
              />
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
