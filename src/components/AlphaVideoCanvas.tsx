import React, { useEffect, useRef, useState } from 'react';
import { shouldPauseMediaForElement, subscribeMediaPause } from '../utils/perfPause.ts';
import { getAdaptiveCanvasDpr, getAdaptiveMaxDim, getDevicePerfTier } from '../utils/deviceTier.ts';

const VERTEX_SHADER_SRC = `
  attribute vec2 aPos;
  attribute vec2 aUv;
  varying vec2 vUv;
  void main() {
    vUv = aUv;
    gl_Position = vec4(aPos, 0.0, 1.0);
  }
`;

// Left half (u: 0.0..0.5) = Alpha matte grayscale
// Right half (u: 0.5..1.0) = RGB color
const FRAGMENT_SHADER_SRC = `
  #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
  #else
    precision mediump float;
  #endif
  uniform sampler2D uTex;
  uniform float uEnvelopeAlpha;
  uniform float uSharpen;
  uniform float uEdgeSoftness;
  uniform vec2 uTexelSize;
  varying vec2 vUv;

  void main() {
    vec2 rgbUv = vec2(0.5 + vUv.x * 0.5, vUv.y);
    vec2 alphaUv = vec2(vUv.x * 0.5, vUv.y);

    vec3 rgb = texture2D(uTex, rgbUv).rgb;

    // Noise-gated Contrast-Adaptive Sharpening (CAS-lite) clamped inside the RGB half [0.502..0.998]
    // Sharpens metallic detail, armor & edges while suppressing flat H.264 compression noise & halo ringing.
    if (uTexelSize.x > 0.0 && uTexelSize.y > 0.0 && uSharpen > 0.0) {
      vec2 minRgb = vec2(0.502, 0.002);
      vec2 maxRgb = vec2(0.998, 0.998);
      vec3 cL = texture2D(uTex, clamp(rgbUv - vec2(uTexelSize.x, 0.0), minRgb, maxRgb)).rgb;
      vec3 cR = texture2D(uTex, clamp(rgbUv + vec2(uTexelSize.x, 0.0), minRgb, maxRgb)).rgb;
      vec3 cT = texture2D(uTex, clamp(rgbUv - vec2(0.0, uTexelSize.y), minRgb, maxRgb)).rgb;
      vec3 cB = texture2D(uTex, clamp(rgbUv + vec2(0.0, uTexelSize.y), minRgb, maxRgb)).rgb;
      vec3 cTL = texture2D(uTex, clamp(rgbUv + vec2(-uTexelSize.x, -uTexelSize.y), minRgb, maxRgb)).rgb;
      vec3 cBR = texture2D(uTex, clamp(rgbUv + vec2(uTexelSize.x, uTexelSize.y), minRgb, maxRgb)).rgb;

      vec3 minN = min(rgb, min(min(cL, cR), min(cT, cB)));
      vec3 maxN = max(rgb, max(max(cL, cR), max(cT, cB)));
      vec3 blur = (cL + cR + cT + cB) * 0.2 + (cTL + cBR) * 0.1;

      float localContrast = dot(maxN - minN, vec3(0.299, 0.587, 0.114));
      float noiseGate = smoothstep(0.032, 0.135, localContrast);
      vec3 sharpened = rgb + (rgb - blur) * (uSharpen * 1.35 * noiseGate);
      rgb = clamp(sharpened, max(vec3(0.0), minN - 0.045), min(vec3(1.0), maxN + 0.045));
    }

    vec3 matte = texture2D(uTex, alphaUv).rgb;
    float alpha = dot(matte, vec3(0.299, 0.587, 0.114));
    alpha = clamp((alpha - 0.015) / 0.965, 0.0, 1.0) * clamp(uEnvelopeAlpha, 0.0, 1.0);

    // Optional soft edge feathering to prevent boxy MP4 borders on tall Android displays
    if (uEdgeSoftness > 0.001) {
      float sideSoft = max(0.002, uEdgeSoftness * 0.45);
      float fadeY = smoothstep(0.0, uEdgeSoftness, vUv.y) * smoothstep(1.0, 1.0 - uEdgeSoftness, vUv.y);
      float fadeX = smoothstep(0.0, sideSoft, vUv.x) * smoothstep(1.0, 1.0 - sideSoft, vUv.x);
      alpha *= fadeY * fadeX;
    }

    gl_FragColor = vec4(rgb * alpha, alpha);
  }
`;

interface SharedAlphaGlPipeline {
  canvas: HTMLCanvasElement;
  gl: WebGLRenderingContext;
  program: WebGLProgram;
  tex: WebGLTexture;
  uEnvelopeAlpha: WebGLUniformLocation | null;
  uSharpen: WebGLUniformLocation | null;
  uEdgeSoftness: WebGLUniformLocation | null;
  uTexelSize: WebGLUniformLocation | null;
}

let sharedPipeline: SharedAlphaGlPipeline | null | undefined = undefined;

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    gl.deleteShader(s);
    return null;
  }
  return s;
}

function getSharedAlphaGlPipeline(): SharedAlphaGlPipeline | null {
  if (sharedPipeline !== undefined) {
    if (sharedPipeline && sharedPipeline.gl.isContextLost()) {
      sharedPipeline = undefined;
    } else {
      return sharedPipeline;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const gl = canvas.getContext('webgl', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    preserveDrawingBuffer: false,
  });
  if (!gl) {
    sharedPipeline = null;
    return null;
  }

  const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC);
  if (!vs || !fs) {
    sharedPipeline = null;
    return null;
  }

  const program = gl.createProgram();
  if (!program) {
    sharedPipeline = null;
    return null;
  }
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    sharedPipeline = null;
    return null;
  }

  gl.useProgram(program);

  const quad = new Float32Array([
    -1, -1, 0, 1,
     1, -1, 1, 1,
    -1,  1, 0, 0,
     1,  1, 1, 0,
  ]);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, quad, gl.STATIC_DRAW);

  const aPos = gl.getAttribLocation(program, 'aPos');
  const aUv = gl.getAttribLocation(program, 'aUv');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 16, 0);
  gl.enableVertexAttribArray(aUv);
  gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 16, 8);

  const tex = gl.createTexture();
  if (!tex) {
    sharedPipeline = null;
    return null;
  }
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.enable(gl.SCISSOR_TEST);

  sharedPipeline = {
    canvas,
    gl,
    program,
    tex,
    uEnvelopeAlpha: gl.getUniformLocation(program, 'uEnvelopeAlpha'),
    uSharpen: gl.getUniformLocation(program, 'uSharpen'),
    uEdgeSoftness: gl.getUniformLocation(program, 'uEdgeSoftness'),
    uTexelSize: gl.getUniformLocation(program, 'uTexelSize'),
  };
  return sharedPipeline;
}

function draw2DAlphaSplitFallback(
  targetCtx: CanvasRenderingContext2D,
  offCanvas: HTMLCanvasElement,
  outCanvas: HTMLCanvasElement,
  video: HTMLVideoElement,
  targetW: number,
  targetH: number,
  envelopeAlpha: number
): boolean {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) return false;
  const cw = Math.max(2, Math.floor(vw / 2));

  const procW = Math.min(540, cw);
  const procH = Math.max(32, Math.round((procW * vh) / cw));
  if (offCanvas.width !== procW * 2 || offCanvas.height !== procH) {
    offCanvas.width = procW * 2;
    offCanvas.height = procH;
  }
  const offCtx = offCanvas.getContext('2d', { willReadFrequently: true });
  if (!offCtx) return false;

  try {
    offCtx.clearRect(0, 0, procW * 2, procH);
    offCtx.drawImage(video, 0, 0, procW * 2, procH);
    const alphaData = offCtx.getImageData(0, 0, procW, procH);
    const rgbData = offCtx.getImageData(procW, 0, procW, procH);
    const aPix = alphaData.data;
    const rPix = rgbData.data;
    for (let i = 0; i < rPix.length; i += 4) {
      const lum = (aPix[i] * 77 + aPix[i + 1] * 150 + aPix[i + 2] * 29) >> 8;
      rPix[i + 3] = Math.round(lum * envelopeAlpha);
    }
    if (outCanvas.width !== procW || outCanvas.height !== procH) {
      outCanvas.width = procW;
      outCanvas.height = procH;
    }
    const outCtx = outCanvas.getContext('2d');
    if (!outCtx) return false;
    outCtx.putImageData(rgbData, 0, 0);
    targetCtx.clearRect(0, 0, targetW, targetH);
    targetCtx.drawImage(outCanvas, 0, 0, targetW, targetH);
    return true;
  } catch {
    return false;
  }
}

const MAX_ALPHA_BLOB_CACHE = 64;
const alphaBlobUrlCache = new Map<string, string>();
const alphaBlobInFlight = new Map<string, Promise<string | null>>();

function setLruAlphaBlob(videoUrl: string, objUrl: string): void {
  if (alphaBlobUrlCache.has(videoUrl)) {
    const existing = alphaBlobUrlCache.get(videoUrl)!;
    alphaBlobUrlCache.delete(videoUrl);
    if (existing !== objUrl) {
      try {
        URL.revokeObjectURL(existing);
      } catch {}
    }
  } else if (alphaBlobUrlCache.size >= MAX_ALPHA_BLOB_CACHE) {
    const oldestKey = alphaBlobUrlCache.keys().next().value;
    if (oldestKey) {
      const oldestUrl = alphaBlobUrlCache.get(oldestKey);
      alphaBlobUrlCache.delete(oldestKey);
      if (oldestUrl) {
        try {
          URL.revokeObjectURL(oldestUrl);
        } catch {}
      }
    }
  }
  alphaBlobUrlCache.set(videoUrl, objUrl);
}

export function getCachedAlphaVideoUrl(videoUrl?: string): string | undefined {
  if (!videoUrl) return undefined;
  return alphaBlobUrlCache.get(videoUrl);
}

export const ALPHA_VIDEO_GIFT_SCENE_URLS: Record<string, string> = {
  money_tree_alpha: '/alpha/gifts/money_tree.mp4',
  lightning_car_alpha: '/alpha/gifts/lightning_car.mp4',
  gold_heli_alpha: '/alpha/gifts/gold_heli.mp4',
  white_eagle_alpha: '/alpha/gifts/white_eagle.mp4',
  phoenix_lava_alpha: '/alpha/gifts/phoenix_lava.mp4',
  twin_dragon_alpha: '/alpha/gifts/twin_dragon.mp4',
  thunder_dragon_alpha: '/alpha/gifts/thunder_dragon.mp4',
};

export function preloadGiftShowcaseAsset(scene?: string): void {
  if (!scene) return;
  const alphaUrl = ALPHA_VIDEO_GIFT_SCENE_URLS[scene];
  if (alphaUrl) {
    void preloadAlphaVideo(alphaUrl);
  }
}

export function preloadAlphaVideo(videoUrl?: string): Promise<string | null> {
  if (!videoUrl || typeof window === 'undefined') return Promise.resolve(null);
  const cached = alphaBlobUrlCache.get(videoUrl);
  if (cached) {
    // Refresh LRU recency
    alphaBlobUrlCache.delete(videoUrl);
    alphaBlobUrlCache.set(videoUrl, cached);
    return Promise.resolve(cached);
  }
  const existingTask = alphaBlobInFlight.get(videoUrl);
  if (existingTask) return existingTask;

  const task = (async () => {
    try {
      let res: Response | undefined;
      if ('caches' in window) {
        try {
          const cache = await window.caches.open('lion-media-cache');
          res = (await cache.match(videoUrl)) || undefined;
        } catch {
          res = undefined;
        }
      }
      if (!res) {
        res = await fetch(videoUrl, { credentials: 'same-origin' });
      }
      if (!res || !res.ok) return null;
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      setLruAlphaBlob(videoUrl, objUrl);
      return objUrl;
    } catch {
      return null;
    } finally {
      alphaBlobInFlight.delete(videoUrl);
    }
  })();

  alphaBlobInFlight.set(videoUrl, task);
  return task;
}

export interface AlphaVideoHoldSegment {
  /** Normalized position (0..1) inside the video where the animation pauses and holds steady */
  holdAtRatio: number;
  /** Total display duration (ms) before playing out the exit portion */
  totalDurationMs: number;
}

export interface AlphaVideoCanvasProps {
  videoUrl: string;
  posterUrl?: string;
  alt?: string;
  loop?: boolean;
  muted?: boolean;
  animated?: boolean;
  fit?: 'contain' | 'cover' | 'fill';
  scale?: number;
  fadeEnvelope?: boolean;
  holdSegment?: AlphaVideoHoldSegment;
  /** Skip initial blank frames if source starts transparent (in seconds) */
  initialSeekSec?: number;
  /** Optional unsharp mask strength for WebGL shader (default 0.24) */
  sharpen?: number;
  /** Optional normalized edge feathering (0..0.15) to avoid hard boxy video borders on tall screens */
  edgeSoftness?: number;
  className?: string;
  onDurationDetected?: (durationMs: number) => void;
  onFrameProgress?: (currentTime: number, duration: number, ready: boolean) => void;
  onStarted?: (meta: { durationMs: number }) => void;
  onFinished?: () => void;
}

export const AlphaVideoCanvas: React.FC<AlphaVideoCanvasProps> = ({
  videoUrl,
  posterUrl,
  alt = '',
  loop = true,
  muted = true,
  animated = true,
  fit = 'contain',
  scale = 1,
  fadeEnvelope = false,
  holdSegment,
  initialSeekSec = 0,
  sharpen = 0.24,
  edgeSoftness = 0,
  className = '',
  onDurationDetected,
  onFrameProgress,
  onStarted,
  onFinished,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerSizeRef = useRef<{ w: number; h: number }>({ w: 120, h: 120 });
  const onFrameProgressRef = useRef(onFrameProgress);
  onFrameProgressRef.current = onFrameProgress;
  const onDurationDetectedRef = useRef(onDurationDetected);
  onDurationDetectedRef.current = onDurationDetected;
  const onStartedRef = useRef(onStarted);
  onStartedRef.current = onStarted;
  const onFinishedRef = useRef(onFinished);
  onFinishedRef.current = onFinished;
  const [hasFirstFrame, setHasFirstFrame] = useState(false);
  const [isInView, setIsInView] = useState(true);
  const isInViewRef = useRef(true);
  const isIntersectingRef = useRef(true);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const resumeLoopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    containerSizeRef.current = {
      w: Math.max(24, el.clientWidth || 120),
      h: Math.max(24, el.clientHeight || 120),
    };

    const syncActive = () => {
      const active = isIntersectingRef.current && !shouldPauseMediaForElement(el);
      if (isInViewRef.current !== active) {
        isInViewRef.current = active;
        setIsInView(active);
      }
    };

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          containerSizeRef.current = {
            w: Math.max(24, width),
            h: Math.max(24, height),
          };
        }
      });
      ro.observe(el);
    }

    let observer: IntersectionObserver | null = null;
    if (!animated || typeof IntersectionObserver === 'undefined') {
      isIntersectingRef.current = true;
      syncActive();
    } else {
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (entry) {
            isIntersectingRef.current = entry.isIntersecting;
            syncActive();
          }
        },
        { rootMargin: '160px' }
      );
      observer.observe(el);
      // Evaluate immediately for elements mounted inside hidden/covered tabs
      syncActive();
    }

    const unsubscribePause = subscribeMediaPause(syncActive);
    document.addEventListener('visibilitychange', syncActive);

    return () => {
      observer?.disconnect();
      ro?.disconnect();
      unsubscribePause();
      document.removeEventListener('visibilitychange', syncActive);
    };
  }, [animated]);

  // Pause/resume existing video cleanly when scrolling out/in of view without destroying it
  useEffect(() => {
    const video = videoElRef.current;
    if (!animated || !video) return;
    if (!isInView) {
      try {
        if (!video.paused) video.pause();
      } catch {}
    } else {
      resumeLoopRef.current?.();
      if (video.paused && !video.ended) {
        void video.play().catch(() => {});
      }
    }
  }, [isInView, animated]);

  useEffect(() => {
    setHasFirstFrame(false);
    onFrameProgressRef.current?.(0, 0, false);
    if (!animated || !videoUrl) return;
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    containerSizeRef.current = {
      w: Math.max(24, container.clientWidth || 120),
      h: Math.max(24, container.clientHeight || 120),
    };

    let cancelled = false;
    let rafId = 0;
    let rvfcId = 0;
    let holdTimer = 0;
    let markedReady = false;
    let finishedCalled = false;
    let holdEntered = false;
    let isHolding = false;
    let holdReleased = false;
    let holdTimeSec = 0;
    const mountedAt = performance.now();
    const effectiveLoop = holdSegment ? false : loop;
    const ctx2d = canvas.getContext('2d');
    let off2dCanvas: HTMLCanvasElement | null = null;
    let off2dOutCanvas: HTMLCanvasElement | null = null;
    let lastCssW = 0;
    let lastCssH = 0;
    let lastRenderedVideoTime = -1;
    let lastRenderedEnvelope = -1;
    let lastRenderedW = 0;
    let lastRenderedH = 0;

    if (ctx2d) {
      ctx2d.imageSmoothingEnabled = true;
      ctx2d.imageSmoothingQuality = 'high';
    }

    const video = document.createElement('video');
    videoElRef.current = video;
    video.crossOrigin = 'anonymous';
    video.playsInline = true;
    video.loop = effectiveLoop;
    video.muted = muted;
    video.preload = 'auto';

    const canUseRvfc =
      typeof (video as any).requestVideoFrameCallback === 'function' &&
      !holdSegment &&
      !fadeEnvelope;

    const tryPlay = async () => {
      if (
        cancelled ||
        !isInViewRef.current ||
        isHolding ||
        (holdEntered && !holdReleased) ||
        finishedCalled
      ) {
        return;
      }
      try {
        await video.play();
      } catch {
        if (!video.muted) {
          video.muted = true;
          try {
            if (!cancelled && isInViewRef.current && !isHolding && (!holdEntered || holdReleased)) {
              await video.play();
            }
          } catch {
            // Autoplay blocked
          }
        }
      }
    };

    const syncDimensions = () => {
      const cw = containerSizeRef.current.w;
      const ch = containerSizeRef.current.h;
      const contentW = Math.max(2, Math.floor((video.videoWidth || cw * 2) / 2));
      const contentH = Math.max(2, video.videoHeight || ch);

      let drawW = cw;
      let drawH = ch;
      if (fit === 'contain') {
        const s = Math.min(cw / contentW, ch / contentH);
        drawW = Math.max(16, Math.round(contentW * s));
        drawH = Math.max(16, Math.round(contentH * s));
      } else if (fit === 'cover') {
        const s = Math.max(cw / contentW, ch / contentH);
        drawW = Math.max(16, Math.round(contentW * s));
        drawH = Math.max(16, Math.round(contentH * s));
      }

      const dpr = getAdaptiveCanvasDpr(2.25);
      const rawW = Math.max(32, Math.round(drawW * dpr));
      const rawH = Math.max(32, Math.round(drawH * dpr));

      // Keep backing buffer at native video resolution when downscaling medium/large widgets
      // so WebGL LINEAR sampling never drops texels and crispness stays intact.
      let desiredW = rawW;
      let desiredH = rawH;
      if (video.videoWidth > 2 && contentW > rawW) {
        const minBackingW = drawW >= 48 ? Math.min(contentW, getAdaptiveMaxDim(880, 680, 480)) : Math.min(contentW, 140);
        if (minBackingW > rawW) {
          const boost = minBackingW / rawW;
          desiredW = Math.round(rawW * boost);
          desiredH = Math.round(rawH * boost);
        }
      }

      const maxDim =
        drawW >= 260 || drawH >= 360
          ? getAdaptiveMaxDim(1560, 1180, 840)
          : getAdaptiveMaxDim(1280, 960, 680);
      const capScale = Math.max(desiredW, desiredH) > maxDim ? maxDim / Math.max(desiredW, desiredH) : 1;
      const targetW = Math.max(32, Math.round(desiredW * capScale));
      const targetH = Math.max(32, Math.round(desiredH * capScale));

      const resized = canvas.width !== targetW || canvas.height !== targetH;
      if (resized) {
        canvas.width = targetW;
        canvas.height = targetH;
        if (ctx2d) {
          ctx2d.imageSmoothingEnabled = true;
          ctx2d.imageSmoothingQuality = getDevicePerfTier() === 'low' ? 'medium' : 'high';
        }
      }
      if (lastCssW !== drawW || lastCssH !== drawH) {
        lastCssW = drawW;
        lastCssH = drawH;
        canvas.style.width = `${drawW}px`;
        canvas.style.height = `${drawH}px`;
      }
      return { targetW, targetH, resized };
    };

    const drawFrameNow = (): boolean => {
      if (cancelled || video.readyState < 2 || video.videoWidth <= 1 || video.videoHeight <= 1) {
        return false;
      }
      if (
        initialSeekSec > 0 &&
        !markedReady &&
        Number.isFinite(video.duration) &&
        video.duration > initialSeekSec + 0.3 &&
        video.currentTime < initialSeekSec * 0.75
      ) {
        return false;
      }

      if (
        holdSegment &&
        !holdEntered &&
        Number.isFinite(video.duration) &&
        video.duration > 0.4
      ) {
        const clampedRatio = Math.min(0.85, Math.max(0.15, holdSegment.holdAtRatio));
        const targetHoldSec = Math.min(
          video.duration - 0.3,
          Math.max(0.25, video.duration * clampedRatio)
        );
        if (video.currentTime >= targetHoldSec) {
          holdEntered = true;
          isHolding = true;
          holdReleased = false;
          holdTimeSec = targetHoldSec;
          try {
            video.pause();
            if (Math.abs(video.currentTime - targetHoldSec) > 0.04) {
              video.currentTime = targetHoldSec;
            }
          } catch {}
          const exitRemainingMs = Math.max(450, (video.duration - targetHoldSec) * 1000);
          const elapsedMs = performance.now() - mountedAt;
          const waitHoldMs = Math.max(900, holdSegment.totalDurationMs - elapsedMs - exitRemainingMs);
          holdTimer = window.setTimeout(() => {
            if (cancelled) return;
            isHolding = false;
            holdReleased = true;
            void tryPlay();
          }, waitHoldMs);
        }
      } else if (isHolding && !video.paused) {
        try {
          video.pause();
          if (Math.abs(video.currentTime - holdTimeSec) > 0.04) {
            video.currentTime = holdTimeSec;
          }
        } catch {}
      }

      const { targetW, targetH, resized } = syncDimensions();

      let envelopeAlpha = 1;
      if (fadeEnvelope && !effectiveLoop && Number.isFinite(video.duration) && video.duration > 0.6) {
        const t = video.currentTime;
        const fadeIn = Math.min(1, t / 0.22);
        const remaining = Math.max(0, video.duration - t);
        const fadeOut = Math.min(1, remaining / 0.35);
        envelopeAlpha = Math.min(fadeIn, fadeOut);
      }

      const curVideoTime = video.currentTime || 0;
      const canSkipDraw =
        markedReady &&
        !resized &&
        curVideoTime === lastRenderedVideoTime &&
        Math.abs(envelopeAlpha - lastRenderedEnvelope) < 0.002 &&
        targetW === lastRenderedW &&
        targetH === lastRenderedH;

      if (canSkipDraw) return true;

      let drawn = false;
      const pipe = getSharedAlphaGlPipeline();

      if (pipe && ctx2d) {
        const { gl, canvas: glCanvas } = pipe;
        // Grow-only backing canvas to avoid reallocating GPU framebuffers between differently sized canvases
        if (glCanvas.width < targetW || glCanvas.height < targetH) {
          glCanvas.width = Math.max(glCanvas.width, targetW);
          glCanvas.height = Math.max(glCanvas.height, targetH);
        }
        try {
          const vpY = glCanvas.height - targetH;
          gl.useProgram(pipe.program);
          gl.viewport(0, vpY, targetW, targetH);
          gl.scissor(0, vpY, targetW, targetH);
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, pipe.tex);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
          gl.uniform1f(pipe.uEnvelopeAlpha, envelopeAlpha);
          if (pipe.uSharpen) {
            const useSharpen = getDevicePerfTier() === 'low' || containerSizeRef.current.w < 96 ? 0 : sharpen;
            gl.uniform1f(pipe.uSharpen, useSharpen);
          }
          if (pipe.uEdgeSoftness) {
            gl.uniform1f(pipe.uEdgeSoftness, edgeSoftness);
          }
          if (pipe.uTexelSize) {
            gl.uniform2f(pipe.uTexelSize, 1 / Math.max(2, video.videoWidth), 1 / Math.max(2, video.videoHeight));
          }
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

          ctx2d.imageSmoothingEnabled = false;
          ctx2d.clearRect(0, 0, targetW, targetH);
          ctx2d.drawImage(glCanvas, 0, 0, targetW, targetH, 0, 0, targetW, targetH);
          drawn = true;
        } catch {
          drawn = false;
        }
      }

      if (!drawn && ctx2d) {
        ctx2d.imageSmoothingEnabled = true;
        ctx2d.imageSmoothingQuality = 'high';
        if (!off2dCanvas) off2dCanvas = document.createElement('canvas');
        if (!off2dOutCanvas) off2dOutCanvas = document.createElement('canvas');
        drawn = draw2DAlphaSplitFallback(
          ctx2d,
          off2dCanvas,
          off2dOutCanvas,
          video,
          targetW,
          targetH,
          envelopeAlpha
        );
      }

      if (drawn) {
        lastRenderedVideoTime = curVideoTime;
        lastRenderedEnvelope = envelopeAlpha;
        lastRenderedW = targetW;
        lastRenderedH = targetH;
        if (!markedReady) {
          markedReady = true;
          setHasFirstFrame(true);
          const durationMs =
            Number.isFinite(video.duration) && video.duration > 0.25
              ? Math.max(1500, Math.round(video.duration * 1000))
              : 5330;
          try {
            onStartedRef.current?.({ durationMs });
          } catch {}
        }
        onFrameProgressRef.current?.(
          isHolding ? holdTimeSec : curVideoTime,
          Number.isFinite(video.duration) ? video.duration : 0,
          true
        );
      }
      return drawn;
    };

    const scheduleNextFrame = () => {
      if (cancelled || !isInViewRef.current) return;
      if (canUseRvfc && markedReady) {
        rvfcId = (video as any).requestVideoFrameCallback(() => {
          if (cancelled || !isInViewRef.current) return;
          drawFrameNow();
          scheduleNextFrame();
        });
      } else {
        rafId = requestAnimationFrame(() => {
          if (cancelled || !isInViewRef.current) return;
          drawFrameNow();
          scheduleNextFrame();
        });
      }
    };

    resumeLoopRef.current = () => {
      cancelAnimationFrame(rafId);
      if (rvfcId && typeof (video as any).cancelVideoFrameCallback === 'function') {
        try {
          (video as any).cancelVideoFrameCallback(rvfcId);
        } catch {}
        rvfcId = 0;
      }
      scheduleNextFrame();
    };

    const onLoadedMetadata = () => {
      if (cancelled) return;
      if (Number.isFinite(video.duration) && video.duration > 0.25 && onDurationDetectedRef.current) {
        onDurationDetectedRef.current(Math.max(2000, Math.round(video.duration * 1000)));
      }
      if (
        initialSeekSec > 0 &&
        Number.isFinite(video.duration) &&
        video.duration > initialSeekSec + 0.3 &&
        video.currentTime < initialSeekSec
      ) {
        try {
          video.currentTime = initialSeekSec;
        } catch {}
      }
      syncDimensions();
    };

    const onLoadedData = () => {
      if (cancelled) return;
      drawFrameNow();
      if (!holdEntered && !isHolding && !finishedCalled) {
        void tryPlay();
      }
    };

    const onSeeked = () => {
      if (cancelled) return;
      drawFrameNow();
    };

    const onCanPlay = () => {
      if (!cancelled && !holdEntered && !isHolding && !finishedCalled) {
        void tryPlay();
      }
    };

    const onEnded = () => {
      if (cancelled || effectiveLoop || finishedCalled) return;
      finishedCalled = true;
      onFinishedRef.current?.();
    };

    const recoverPlayback = () => {
      if (
        cancelled ||
        !isInViewRef.current ||
        isHolding ||
        (holdEntered && !holdReleased) ||
        finishedCalled ||
        video.ended
      ) {
        return;
      }
      if (video.paused && video.readyState >= 2) {
        void tryPlay();
      }
    };

    const onWaitingOrStalled = () => {
      if (cancelled) return;
      window.setTimeout(recoverPlayback, 220);
    };

    const onUnexpectedPause = () => {
      if (
        cancelled ||
        !isInViewRef.current ||
        isHolding ||
        (holdEntered && !holdReleased) ||
        finishedCalled ||
        video.ended
      ) {
        return;
      }
      window.setTimeout(recoverPlayback, 120);
    };

    // Guard against silent decoder pauses/stalls on mobile WebView during VIP entrances
    const watchdogTimer = window.setInterval(() => {
      if (cancelled) return;
      recoverPlayback();
      if (video.readyState >= 2 && !video.ended) {
        drawFrameNow();
      }
    }, 450);

    video.addEventListener('loadedmetadata', onLoadedMetadata);
    video.addEventListener('loadeddata', onLoadedData);
    video.addEventListener('seeked', onSeeked);
    video.addEventListener('canplay', onCanPlay);
    video.addEventListener('waiting', onWaitingOrStalled);
    video.addEventListener('stalled', onWaitingOrStalled);
    video.addEventListener('pause', onUnexpectedPause);
    video.addEventListener('ended', onEnded);

    const startWithUrl = (srcUrl: string) => {
      if (cancelled) return;
      video.src = srcUrl;
      video.load();
      void tryPlay();
      scheduleNextFrame();
    };

    const cachedBlob = alphaBlobUrlCache.get(videoUrl);
    if (cachedBlob) {
      startWithUrl(cachedBlob);
    } else {
      const pendingPreload = alphaBlobInFlight.get(videoUrl);
      if (pendingPreload) {
        pendingPreload.then((blobUrl) => {
          if (cancelled) return;
          startWithUrl(blobUrl || videoUrl);
        });
      } else {
        startWithUrl(videoUrl);
      }
    }

    return () => {
      cancelled = true;
      window.clearInterval(watchdogTimer);
      resumeLoopRef.current = null;
      if (videoElRef.current === video) {
        videoElRef.current = null;
      }
      cancelAnimationFrame(rafId);
      if (rvfcId && typeof (video as any).cancelVideoFrameCallback === 'function') {
        try {
          (video as any).cancelVideoFrameCallback(rvfcId);
        } catch {}
      }
      if (holdTimer) window.clearTimeout(holdTimer);
      video.removeEventListener('loadedmetadata', onLoadedMetadata);
      video.removeEventListener('loadeddata', onLoadedData);
      video.removeEventListener('seeked', onSeeked);
      video.removeEventListener('canplay', onCanPlay);
      video.removeEventListener('waiting', onWaitingOrStalled);
      video.removeEventListener('stalled', onWaitingOrStalled);
      video.removeEventListener('pause', onUnexpectedPause);
      video.removeEventListener('ended', onEnded);
      try {
        video.pause();
        video.removeAttribute('src');
        video.load();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, [
    videoUrl,
    animated,
    loop,
    muted,
    fit,
    fadeEnvelope,
    initialSeekSec,
    sharpen,
    edgeSoftness,
    holdSegment?.holdAtRatio,
    holdSegment?.totalDurationMs,
  ]);

  return (
    <div
      ref={containerRef}
      style={scale !== 1 ? { transform: `scale(${scale})` } : undefined}
      className={`relative flex items-center justify-center pointer-events-none select-none ${
        fit === 'cover' ? 'overflow-hidden' : 'overflow-visible'
      } ${className}`}
    >
      {posterUrl && (!animated || !hasFirstFrame) && (
        <img
          src={posterUrl}
          alt={alt}
          draggable={false}
          className={`absolute inset-0 m-auto w-full h-full ${fit === 'cover' ? 'object-cover' : 'object-contain'} pointer-events-none select-none`}
        />
      )}
      {animated && (
        <canvas
          ref={canvasRef}
          className={`relative z-10 pointer-events-none block ${
            hasFirstFrame ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
    </div>
  );
};
