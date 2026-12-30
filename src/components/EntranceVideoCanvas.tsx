import React, { useEffect, useRef, useState } from 'react';
import type { VideoBgKeyMode, VideoEffectConfig } from '../data/storeCatalog.ts';
import { getAdaptiveCanvasDpr, getAdaptiveMaxDim } from '../utils/deviceTier.ts';

const staticEntranceThumbCache = new Map<string, string>();

export const DEFAULT_VIDEO_EFFECT: VideoEffectConfig = {
  removeBg: true,
  bgKeyMode: 'auto',
  keyThreshold: 0.24,
  keySmoothness: 0.16,
  edgeFeather: 28,
  scale: 1,
  muteAudio: false,
};

interface DetectedBgSignature {
  modeCode: number; // 0=none, 1=black, 2=green, 3=blue, 4=white, 5=customRgb
  r: number;
  g: number;
  b: number;
  hasNativeAlpha: boolean;
}

const VERTEX_SHADER_SRC = `
  attribute vec2 aPos;
  attribute vec2 aUv;
  varying vec2 vUv;
  void main() {
    vUv = aUv;
    gl_Position = vec4(aPos, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER_SRC = `
  precision mediump float;
  uniform sampler2D uTex;
  uniform float uRemoveBg;
  uniform float uMode;
  uniform vec3 uKeyColor;
  uniform float uThreshold;
  uniform float uSmoothness;
  uniform float uEdgeFeather;
  uniform float uEnvelopeAlpha;
  varying vec2 vUv;

  void main() {
    vec4 tex = texture2D(uTex, vUv);
    vec3 rgb = tex.rgb;
    float alpha = tex.a;

    // 1. Automatic Soft Edge Feathering ("تمويه عن داير الدخولية")
    if (uEdgeFeather > 0.002) {
      float fx = clamp(uEdgeFeather * 0.34, 0.002, 0.42);
      float fy = clamp(uEdgeFeather * 0.38, 0.002, 0.44);
      float edgeX = smoothstep(0.0, fx, vUv.x) * smoothstep(1.0, 1.0 - fx, vUv.x);
      float edgeY = smoothstep(0.0, fy, vUv.y) * smoothstep(1.0, 1.0 - fy, vUv.y);
      float rectMask = edgeX * edgeY;

      vec2 centered = (vUv - 0.5) * 2.0;
      float radialDist = length(centered * vec2(0.96, 0.90));
      float radialMask = 1.0 - smoothstep(1.0 - uEdgeFeather * 0.48, 1.24, radialDist);

      alpha *= mix(rectMask, rectMask * radialMask, 0.55);
    }

    // 2. Smart Background Removal (Black/Luma, Green/Blue Chroma, White, or Corner Color)
    if (uRemoveBg > 0.5 && uMode > 0.5) {
      float bgMask = 1.0;

      if (uMode < 1.5) {
        // Mode 1: Black / Dark background luma key with glow color recovery
        float maxC = max(rgb.r, max(rgb.g, rgb.b));
        float luma = dot(rgb, vec3(0.299, 0.587, 0.114));
        float keyLuma = mix(maxC, luma, 0.25);
        float t0 = max(0.01, uThreshold * 0.52);
        bgMask = smoothstep(t0, t0 + max(0.04, uSmoothness), keyLuma);
        rgb = clamp(rgb / max(mix(1.0, bgMask, 0.65), 0.16), 0.0, 1.0);
      } else if (uMode < 2.5) {
        // Mode 2: Green screen chroma key + green spill suppression
        float dist = distance(rgb, uKeyColor);
        float maxRB = max(rgb.r, rgb.b);
        float greenExcess = rgb.g - maxRB;
        float distMask = smoothstep(uThreshold * 0.72, uThreshold * 0.72 + max(0.04, uSmoothness), dist);
        float exMask = 1.0 - smoothstep(0.02, 0.06 + uSmoothness * 0.7, greenExcess);
        bgMask = min(distMask, max(exMask, distMask));
        if (greenExcess > 0.02) {
          float spillAmount = smoothstep(0.02, 0.24, greenExcess) * (1.0 - smoothstep(0.25, 0.75, distMask));
          rgb.g = mix(rgb.g, maxRB + 0.02, clamp(spillAmount + 0.35, 0.0, 0.9));
        }
      } else if (uMode < 3.5) {
        // Mode 3: Blue screen chroma key + blue spill suppression
        float dist = distance(rgb, uKeyColor);
        float maxRG = max(rgb.r, rgb.g);
        float blueExcess = rgb.b - maxRG;
        float distMask = smoothstep(uThreshold * 0.72, uThreshold * 0.72 + max(0.04, uSmoothness), dist);
        float exMask = 1.0 - smoothstep(0.02, 0.06 + uSmoothness * 0.7, blueExcess);
        bgMask = min(distMask, exMask);
        if (blueExcess > 0.02) {
          rgb.b = mix(rgb.b, maxRG + 0.02, 0.65);
        }
      } else if (uMode < 4.5) {
        // Mode 4: White / light backdrop key
        float minC = min(rgb.r, min(rgb.g, rgb.b));
        float sat = max(rgb.r, max(rgb.g, rgb.b)) - minC;
        float neutralLight = minC * (1.0 - smoothstep(0.06, 0.32, sat));
        float cut = 1.0 - clamp(uThreshold * 0.85, 0.06, 0.6);
        bgMask = 1.0 - smoothstep(cut - max(0.04, uSmoothness), cut + 0.05, neutralLight);
      } else {
        // Mode 5: Custom sampled corner color key
        float dist = distance(rgb, uKeyColor);
        bgMask = smoothstep(uThreshold * 0.75, uThreshold * 0.75 + max(0.04, uSmoothness), dist);
      }

      alpha *= bgMask;
    }

    alpha *= clamp(uEnvelopeAlpha, 0.0, 1.0);
    gl_FragColor = vec4(rgb * alpha, alpha);
  }
`;

function detectBackgroundFromVideo(
  video: HTMLVideoElement,
  requestedMode: VideoBgKeyMode
): DetectedBgSignature {
  const probeCanvas = document.createElement('canvas');
  probeCanvas.width = 24;
  probeCanvas.height = 24;
  const pCtx = probeCanvas.getContext('2d', { willReadFrequently: true });

  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let aSum = 0;
  let count = 0;

  if (pCtx && video.videoWidth > 0 && video.videoHeight > 0) {
    try {
      pCtx.clearRect(0, 0, 24, 24);
      pCtx.drawImage(video, 0, 0, 24, 24);
      const data = pCtx.getImageData(0, 0, 24, 24).data;
      const samplePts: Array<[number, number]> = [
        [1, 1],
        [22, 1],
        [1, 22],
        [22, 22],
        [12, 1],
        [12, 22],
        [1, 12],
        [22, 12],
      ];
      for (const [sx, sy] of samplePts) {
        const idx = (sy * 24 + sx) * 4;
        rSum += data[idx];
        gSum += data[idx + 1];
        bSum += data[idx + 2];
        aSum += data[idx + 3];
        count++;
      }
    } catch {
      count = 0;
    }
  }

  const avgR = count ? rSum / count / 255 : 0;
  const avgG = count ? gSum / count / 255 : 0;
  const avgB = count ? bSum / count / 255 : 0;
  const avgA = count ? aSum / count / 255 : 1;
  const hasNativeAlpha = count > 0 && avgA < 0.85;

  if (requestedMode === 'none') {
    return { modeCode: 0, r: 0, g: 0, b: 0, hasNativeAlpha };
  }
  if (requestedMode === 'black') {
    return { modeCode: 1, r: 0, g: 0, b: 0, hasNativeAlpha };
  }
  if (requestedMode === 'green') {
    const useSampledGreen = avgG > Math.max(avgR, avgB) + 0.1;
    return {
      modeCode: 2,
      r: useSampledGreen ? avgR : 0.05,
      g: useSampledGreen ? avgG : 0.85,
      b: useSampledGreen ? avgB : 0.05,
      hasNativeAlpha,
    };
  }
  if (requestedMode === 'blue') {
    const useSampledBlue = avgB > Math.max(avgR, avgG) + 0.1;
    return {
      modeCode: 3,
      r: useSampledBlue ? avgR : 0.05,
      g: useSampledBlue ? avgG : 0.2,
      b: useSampledBlue ? avgB : 0.88,
      hasNativeAlpha,
    };
  }
  if (requestedMode === 'white') {
    return { modeCode: 4, r: 1, g: 1, b: 1, hasNativeAlpha };
  }

  if (hasNativeAlpha) {
    return { modeCode: 0, r: 0, g: 0, b: 0, hasNativeAlpha: true };
  }

  const maxC = Math.max(avgR, avgG, avgB);
  const minC = Math.min(avgR, avgG, avgB);

  if (avgG > avgR + 0.12 && avgG > avgB + 0.12 && avgG > 0.26) {
    return { modeCode: 2, r: avgR, g: avgG, b: avgB, hasNativeAlpha: false };
  }
  if (avgB > avgR + 0.12 && avgB > avgG + 0.12 && avgB > 0.26) {
    return { modeCode: 3, r: avgR, g: avgG, b: avgB, hasNativeAlpha: false };
  }
  if (minC > 0.78 && maxC - minC < 0.18) {
    return { modeCode: 4, r: avgR, g: avgG, b: avgB, hasNativeAlpha: false };
  }
  if (maxC < 0.22) {
    return { modeCode: 1, r: 0, g: 0, b: 0, hasNativeAlpha: false };
  }
  return { modeCode: 5, r: avgR, g: avgG, b: avgB, hasNativeAlpha: false };
}

function compileShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

interface WebGLVideoRenderer {
  gl: WebGLRenderingContext;
  program: WebGLProgram;
  tex: WebGLTexture;
  uRemoveBg: WebGLUniformLocation | null;
  uMode: WebGLUniformLocation | null;
  uKeyColor: WebGLUniformLocation | null;
  uThreshold: WebGLUniformLocation | null;
  uSmoothness: WebGLUniformLocation | null;
  uEdgeFeather: WebGLUniformLocation | null;
  uEnvelopeAlpha: WebGLUniformLocation | null;
  dispose: () => void;
}

function createWebGLRenderer(
  canvas: HTMLCanvasElement,
  preserveDrawingBuffer = false
): WebGLVideoRenderer | null {
  const gl = canvas.getContext('webgl', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: true,
    preserveDrawingBuffer,
  });
  if (!gl) return null;

  const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC);
  if (!vs || !fs) return null;

  const program = gl.createProgram();
  if (!program) return null;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }

  gl.useProgram(program);

  const quad = new Float32Array([
    -1, -1, 0, 1,
     1, -1, 1, 1,
    -1,  1, 0, 0,
     1,  1, 1, 0,
  ]);
  const quadBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
  gl.bufferData(gl.ARRAY_BUFFER, quad, gl.STATIC_DRAW);

  const aPos = gl.getAttribLocation(program, 'aPos');
  const aUv = gl.getAttribLocation(program, 'aUv');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 16, 0);
  gl.enableVertexAttribArray(aUv);
  gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 16, 8);

  const tex = gl.createTexture();
  if (!tex) return null;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  return {
    gl,
    program,
    tex,
    uRemoveBg: gl.getUniformLocation(program, 'uRemoveBg'),
    uMode: gl.getUniformLocation(program, 'uMode'),
    uKeyColor: gl.getUniformLocation(program, 'uKeyColor'),
    uThreshold: gl.getUniformLocation(program, 'uThreshold'),
    uSmoothness: gl.getUniformLocation(program, 'uSmoothness'),
    uEdgeFeather: gl.getUniformLocation(program, 'uEdgeFeather'),
    uEnvelopeAlpha: gl.getUniformLocation(program, 'uEnvelopeAlpha'),
    dispose: () => {
      try {
        gl.deleteTexture(tex);
        gl.deleteBuffer(quadBuf);
        gl.deleteProgram(program);
        gl.deleteShader(vs);
        gl.deleteShader(fs);
      } catch {
        // Ignore cleanup errors
      }
    },
  };
}

function draw2DFallbackFrame(
  ctx: CanvasRenderingContext2D,
  offCanvas: HTMLCanvasElement,
  video: HTMLVideoElement,
  width: number,
  height: number,
  effect: VideoEffectConfig,
  sig: DetectedBgSignature,
  envelopeAlpha: number
) {
  const procW = Math.min(360, video.videoWidth || 360);
  const procH = Math.max(120, Math.round((procW * (video.videoHeight || 640)) / (video.videoWidth || 360)));
  if (offCanvas.width !== procW || offCanvas.height !== procH) {
    offCanvas.width = procW;
    offCanvas.height = procH;
  }
  const offCtx = offCanvas.getContext('2d', { willReadFrequently: true });
  if (!offCtx) return;

  offCtx.clearRect(0, 0, procW, procH);
  offCtx.drawImage(video, 0, 0, procW, procH);

  if (effect.removeBg && sig.modeCode > 0) {
    try {
      const imgData = offCtx.getImageData(0, 0, procW, procH);
      const d = imgData.data;
      const th = effect.keyThreshold * 255;
      const sm = Math.max(12, effect.keySmoothness * 255);
      const kr = sig.r * 255;
      const kg = sig.g * 255;
      const kb = sig.b * 255;

      for (let i = 0; i < d.length; i += 4) {
        const r = d[i];
        const g = d[i + 1];
        const b = d[i + 2];
        let mask = 1;
        if (sig.modeCode === 1) {
          const lum = Math.max(r, g, b);
          mask = Math.min(1, Math.max(0, (lum - th * 0.5) / sm));
        } else if (sig.modeCode === 4) {
          const minC = Math.min(r, g, b);
          const sat = Math.max(r, g, b) - minC;
          if (minC > 255 - th && sat < 48) {
            mask = Math.min(1, Math.max(0, (255 - minC) / sm));
          }
        } else {
          const dist = Math.hypot(r - kr, g - kg, b - kb);
          mask = Math.min(1, Math.max(0, (dist - th * 0.72) / sm));
        }
        d[i + 3] = Math.round(d[i + 3] * mask);
      }
      offCtx.putImageData(imgData, 0, 0);
    } catch {
      // Ignore tainted canvas errors
    }
  }

  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.globalAlpha = envelopeAlpha;
  ctx.drawImage(offCanvas, 0, 0, width, height);

  const f = Math.max(0, Math.min(100, effect.edgeFeather)) / 100;
  if (f > 0.01) {
    ctx.globalCompositeOperation = 'destination-in';
    const rad = ctx.createRadialGradient(
      width / 2,
      height / 2,
      Math.min(width, height) * (0.48 - f * 0.25),
      width / 2,
      height / 2,
      Math.max(width, height) * 0.62
    );
    rad.addColorStop(0, 'rgba(255,255,255,1)');
    rad.addColorStop(0.75, 'rgba(255,255,255,0.92)');
    rad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.restore();
}

export interface EntranceVideoCanvasProps {
  videoUrl: string;
  effect?: VideoEffectConfig;
  loop?: boolean;
  muted?: boolean;
  animated?: boolean;
  fit?: 'contain' | 'cover';
  className?: string;
  onDurationDetected?: (durationMs: number) => void;
  onDetectedModeChange?: (mode: VideoBgKeyMode) => void;
}

export const EntranceVideoCanvas: React.FC<EntranceVideoCanvasProps> = ({
  videoUrl,
  effect = DEFAULT_VIDEO_EFFECT,
  loop = false,
  muted,
  animated = true,
  fit = 'contain',
  className = '',
  onDurationDetected,
  onDetectedModeChange,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const effectRef = useRef<VideoEffectConfig>(effect);
  effectRef.current = effect;
  const staticKey = `${videoUrl}::${effect.bgKeyMode}::${effect.removeBg ? 1 : 0}`;
  const [staticThumbUrl, setStaticThumbUrl] = useState<string>(
    () => (!animated ? staticEntranceThumbCache.get(staticKey) || '' : '')
  );

  const detectedSigRef = useRef<DetectedBgSignature | null>(null);
  const lastRequestedModeRef = useRef<VideoBgKeyMode | null>(null);

  useEffect(() => {
    detectedSigRef.current = null;
    lastRequestedModeRef.current = effect.bgKeyMode;
  }, [videoUrl, effect.bgKeyMode]);

  useEffect(() => {
    if (animated || !videoUrl) {
      setStaticThumbUrl('');
      return;
    }
    const cached = staticEntranceThumbCache.get(staticKey);
    if (cached) {
      setStaticThumbUrl(cached);
      return;
    }
    let cancelled = false;
    captureCleanVideoThumbnail(videoUrl, effectRef.current).then((res) => {
      if (cancelled || !res.thumbnailDataUrl) return;
      staticEntranceThumbCache.set(staticKey, res.thumbnailDataUrl);
      setStaticThumbUrl(res.thumbnailDataUrl);
    });
    return () => {
      cancelled = true;
    };
  }, [animated, staticKey, videoUrl]);

  useEffect(() => {
    if (!animated) return;
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container || !videoUrl) return;

    let cancelled = false;
    let rafId = 0;

    const video = document.createElement('video');
    video.crossOrigin = 'anonymous';
    video.playsInline = true;
    video.loop = loop;
    const shouldMute = muted !== undefined ? muted : Boolean(effectRef.current.muteAudio);
    video.muted = shouldMute;
    video.preload = 'auto';
    video.src = videoUrl;

    let renderer = createWebGLRenderer(canvas, false);
    let ctx2d = renderer ? null : canvas.getContext('2d');
    let off2dCanvas: HTMLCanvasElement | null = null;
    let lastCssW = 0;
    let lastCssH = 0;
    let lastRenderedTime = -1;
    let lastRenderedEnvelope = -1;
    let lastRenderedW = 0;
    let lastRenderedH = 0;
    let lastEffectKey = '';

    let cachedCw = Math.max(120, container.clientWidth || 360);
    let cachedCh = Math.max(120, container.clientHeight || 640);
    const readContainerSize = () => {
      cachedCw = Math.max(120, container.clientWidth || cachedCw);
      cachedCh = Math.max(120, container.clientHeight || cachedCh);
    };
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(readContainerSize);
      ro.observe(container);
    }

    const updateCanvasResolution = () => {
      const cw = cachedCw;
      const ch = cachedCh;
      const vw = video.videoWidth || cw;
      const vh = video.videoHeight || ch;
      const fitScale = fit === 'cover' ? Math.max(cw / vw, ch / vh) : Math.min(cw / vw, ch / vh);
      const drawW = Math.max(64, Math.round(vw * fitScale));
      const drawH = Math.max(64, Math.round(vh * fitScale));
      const dpr = getAdaptiveCanvasDpr(1.85);
      let targetW = Math.round(drawW * dpr);
      let targetH = Math.round(drawH * dpr);
      const maxDim = getAdaptiveMaxDim(1440, 1080, 760);
      const peak = Math.max(targetW, targetH);
      if (peak > maxDim) {
        const cap = maxDim / peak;
        targetW = Math.max(64, Math.round(targetW * cap));
        targetH = Math.max(64, Math.round(targetH * cap));
      }

      const resized = canvas.width !== targetW || canvas.height !== targetH;
      if (resized) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      if (lastCssW !== drawW || lastCssH !== drawH) {
        lastCssW = drawW;
        lastCssH = drawH;
        canvas.style.width = `${drawW}px`;
        canvas.style.height = `${drawH}px`;
      }
      return { targetW, targetH, resized };
    };

    const handleLoadedMetadata = () => {
      if (cancelled) return;
      if (Number.isFinite(video.duration) && video.duration > 0.3 && onDurationDetected) {
        onDurationDetected(Math.min(10000, Math.max(3200, Math.round(video.duration * 1000))));
      }
      updateCanvasResolution();
    };

    const tryStartPlay = async () => {
      try {
        await video.play();
      } catch {
        if (!video.muted) {
          video.muted = true;
          try {
            await video.play();
          } catch {
            // Autoplay blocked completely
          }
        }
      }
    };

    const handleCanPlay = () => {
      if (!cancelled) {
        void tryStartPlay();
      }
    };

    video.addEventListener('loadedmetadata', handleLoadedMetadata);
    video.addEventListener('canplay', handleCanPlay);
    video.load();
    void tryStartPlay();

    const tick = () => {
      if (cancelled) return;

      const curEffect = effectRef.current;
      if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
        const { targetW, targetH, resized } = updateCanvasResolution();

        if (!detectedSigRef.current || lastRequestedModeRef.current !== curEffect.bgKeyMode) {
          const sig = detectBackgroundFromVideo(video, curEffect.bgKeyMode);
          detectedSigRef.current = sig;
          lastRequestedModeRef.current = curEffect.bgKeyMode;
          if (onDetectedModeChange) {
            const mapBack: Record<number, VideoBgKeyMode> = {
              0: 'none',
              1: 'black',
              2: 'green',
              3: 'blue',
              4: 'white',
              5: 'auto',
            };
            onDetectedModeChange(mapBack[sig.modeCode] || 'auto');
          }
        }

        const sig = detectedSigRef.current;
        let envelopeAlpha = 1;
        if (!loop && Number.isFinite(video.duration) && video.duration > 0.8) {
          const t = video.currentTime;
          const fadeIn = Math.min(1, t / 0.28);
          const remaining = Math.max(0, video.duration - t);
          const fadeOut = Math.min(1, remaining / 0.42);
          envelopeAlpha = Math.min(fadeIn, fadeOut);
        }

        const curTime = video.currentTime || 0;
        const effectKey = `${curEffect.removeBg ? 1 : 0}:${sig.modeCode}:${curEffect.keyThreshold}:${curEffect.keySmoothness}:${curEffect.edgeFeather ?? 28}`;
        const canSkipDraw =
          !resized &&
          curTime === lastRenderedTime &&
          Math.abs(envelopeAlpha - lastRenderedEnvelope) < 0.002 &&
          targetW === lastRenderedW &&
          targetH === lastRenderedH &&
          effectKey === lastEffectKey;

        if (!canSkipDraw) {
          if (renderer) {
            const { gl } = renderer;
            gl.viewport(0, 0, targetW, targetH);
            gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, renderer.tex);
            try {
              gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
              gl.uniform1f(renderer.uRemoveBg, curEffect.removeBg ? 1 : 0);
              gl.uniform1f(renderer.uMode, sig.modeCode);
              gl.uniform3f(renderer.uKeyColor, sig.r, sig.g, sig.b);
              gl.uniform1f(renderer.uThreshold, curEffect.keyThreshold);
              gl.uniform1f(renderer.uSmoothness, curEffect.keySmoothness);
              gl.uniform1f(
                renderer.uEdgeFeather,
                Math.max(0, Math.min(1, (curEffect.edgeFeather ?? 28) / 100))
              );
              gl.uniform1f(renderer.uEnvelopeAlpha, envelopeAlpha);
              gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
              lastRenderedTime = curTime;
              lastRenderedEnvelope = envelopeAlpha;
              lastRenderedW = targetW;
              lastRenderedH = targetH;
              lastEffectKey = effectKey;
            } catch {
              // Fallback to 2D if texture upload fails
              renderer.dispose();
              renderer = null;
              ctx2d = canvas.getContext('2d');
            }
          } else if (ctx2d) {
            if (!off2dCanvas) off2dCanvas = document.createElement('canvas');
            draw2DFallbackFrame(ctx2d, off2dCanvas, video, targetW, targetH, curEffect, sig, envelopeAlpha);
            lastRenderedTime = curTime;
            lastRenderedEnvelope = envelopeAlpha;
            lastRenderedW = targetW;
            lastRenderedH = targetH;
            lastEffectKey = effectKey;
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      ro?.disconnect();
      cancelAnimationFrame(rafId);
      video.removeEventListener('loadedmetadata', handleLoadedMetadata);
      video.removeEventListener('canplay', handleCanPlay);
      try {
        video.pause();
        video.removeAttribute('src');
        video.load();
      } catch {
        // Ignore teardown issues
      }
      if (renderer) {
        renderer.dispose();
        renderer = null;
      }
    };
  }, [videoUrl, loop, muted, animated, fit]);

  if (!animated) {
    return (
      <div
        ref={containerRef}
        className={`flex items-center justify-center pointer-events-none select-none ${
          fit === 'cover' ? 'overflow-hidden' : ''
        } ${className}`}
      >
        {staticThumbUrl ? (
          <img
            src={staticThumbUrl}
            alt=""
            className={`w-full h-full ${
              fit === 'cover' ? 'object-cover' : 'object-contain'
            } pointer-events-none select-none`}
          />
        ) : null}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`flex items-center justify-center pointer-events-none select-none ${
        fit === 'cover' ? 'overflow-hidden' : ''
      } ${className}`}
    >
      <canvas ref={canvasRef} className="pointer-events-none block" />
    </div>
  );
};

export async function captureCleanVideoThumbnail(
  videoUrl: string,
  effect: VideoEffectConfig = DEFAULT_VIDEO_EFFECT
): Promise<{
  thumbnailDataUrl: string;
  durationMs: number;
  detectedMode: VideoBgKeyMode;
}> {
  return new Promise((resolve) => {
    if (!videoUrl) {
      resolve({ thumbnailDataUrl: '', durationMs: 5500, detectedMode: 'auto' });
      return;
    }

    const video = document.createElement('video');
    video.crossOrigin = 'anonymous';
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.src = videoUrl;

    let finished = false;
    const cleanup = () => {
      try {
        video.pause();
        video.removeAttribute('src');
        video.load();
      } catch {
        // ignore
      }
    };

    const failSafeTimer = setTimeout(() => {
      if (!finished) {
        finished = true;
        cleanup();
        resolve({ thumbnailDataUrl: '', durationMs: 5500, detectedMode: 'auto' });
      }
    }, 6000);

    const hasVisiblePixels = (canvas: HTMLCanvasElement): boolean => {
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return true;
      try {
        const d = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        let visible = 0;
        let total = 0;
        for (let i = 3; i < d.length; i += 16) {
          total++;
          if (d[i] > 28) visible++;
        }
        return total > 0 && visible / total > 0.015;
      } catch {
        return true;
      }
    };

    const renderFrameToDataUrl = (applyKeying: boolean): { dataUrl: string; hasContent: boolean; detectedMode: VideoBgKeyMode } => {
      const eff: VideoEffectConfig = applyKeying ? effect : { ...effect, removeBg: false };
      const sig = detectBackgroundFromVideo(video, eff.bgKeyMode);
      const mapBack: Record<number, VideoBgKeyMode> = {
        0: 'none',
        1: 'black',
        2: 'green',
        3: 'blue',
        4: 'white',
        5: 'auto',
      };
      const detectedMode = mapBack[sig.modeCode] || 'auto';

      const vw = video.videoWidth || 320;
      const vh = video.videoHeight || 320;
      const maxDim = 260;
      const outW = vw >= vh ? maxDim : Math.max(96, Math.round((maxDim * vw) / vh));
      const outH = vh > vw ? maxDim : Math.max(96, Math.round((maxDim * vh) / vw));

      const outCanvas = document.createElement('canvas');
      outCanvas.width = outW;
      outCanvas.height = outH;

      const renderer = createWebGLRenderer(outCanvas, true);
      if (renderer) {
        const { gl } = renderer;
        gl.viewport(0, 0, outW, outH);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, renderer.tex);
        try {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
          gl.uniform1f(renderer.uRemoveBg, eff.removeBg ? 1 : 0);
          gl.uniform1f(renderer.uMode, sig.modeCode);
          gl.uniform3f(renderer.uKeyColor, sig.r, sig.g, sig.b);
          gl.uniform1f(renderer.uThreshold, eff.keyThreshold);
          gl.uniform1f(renderer.uSmoothness, eff.keySmoothness);
          gl.uniform1f(renderer.uEdgeFeather, Math.max(0, Math.min(1, (eff.edgeFeather ?? 28) / 100)));
          gl.uniform1f(renderer.uEnvelopeAlpha, 1.0);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        } catch {
          // ignore
        }
        let dataUrl = outCanvas.toDataURL('image/webp', 0.85);
        if (!dataUrl || !dataUrl.startsWith('data:image/webp')) {
          dataUrl = outCanvas.toDataURL('image/png');
        }
        const checkCanvas = document.createElement('canvas');
        checkCanvas.width = outW;
        checkCanvas.height = outH;
        const cCtx = checkCanvas.getContext('2d', { willReadFrequently: true });
        let hasContent = true;
        if (cCtx) {
          cCtx.drawImage(outCanvas, 0, 0);
          hasContent = hasVisiblePixels(checkCanvas);
        }
        renderer.dispose();
        return { dataUrl, hasContent, detectedMode };
      }

      const ctx2d = outCanvas.getContext('2d');
      const offCanvas = document.createElement('canvas');
      if (ctx2d) {
        draw2DFallbackFrame(ctx2d, offCanvas, video, outW, outH, eff, sig, 1);
      }
      let fallbackUrl = outCanvas.toDataURL('image/webp', 0.85);
      if (!fallbackUrl || !fallbackUrl.startsWith('data:image/webp')) {
        fallbackUrl = outCanvas.toDataURL('image/png');
      }
      return {
        dataUrl: fallbackUrl,
        hasContent: hasVisiblePixels(outCanvas),
        detectedMode,
      };
    };

    const finishWithFrame = () => {
      if (finished) return;
      finished = true;
      clearTimeout(failSafeTimer);

      const rawDurationMs =
        Number.isFinite(video.duration) && video.duration > 0.4
          ? Math.min(10000, Math.max(3200, Math.round(video.duration * 1000)))
          : 5500;

      const primary = renderFrameToDataUrl(true);
      if (primary.hasContent) {
        cleanup();
        resolve({
          thumbnailDataUrl: primary.dataUrl,
          durationMs: rawDurationMs,
          detectedMode: primary.detectedMode,
        });
        return;
      }

      const fallbackUnkeyed = renderFrameToDataUrl(false);
      cleanup();
      resolve({
        thumbnailDataUrl: fallbackUnkeyed.dataUrl,
        durationMs: rawDurationMs,
        detectedMode: primary.detectedMode,
      });
    };

    video.addEventListener(
      'loadeddata',
      () => {
        const dur = Number.isFinite(video.duration) && video.duration > 0.5 ? video.duration : 1;
        const seekTimes = [Math.min(1.6, dur * 0.45), Math.min(2.4, dur * 0.65), 0.15];
        let attempt = 0;

        const tryNextSeek = () => {
          if (finished) return;
          if (attempt >= seekTimes.length) {
            finishWithFrame();
            return;
          }
          const t = seekTimes[attempt++];
          if (t > 0.05 && dur > 0.5) {
            video.addEventListener(
              'seeked',
              () => {
                if (finished) return;
                const probe = renderFrameToDataUrl(true);
                if (probe.hasContent || attempt >= seekTimes.length) {
                  finishWithFrame();
                } else {
                  tryNextSeek();
                }
              },
              { once: true }
            );
            try {
              video.currentTime = t;
            } catch {
              finishWithFrame();
            }
          } else {
            finishWithFrame();
          }
        };

        tryNextSeek();
      },
      { once: true }
    );

    video.addEventListener(
      'error',
      () => {
        if (!finished) {
          finished = true;
          clearTimeout(failSafeTimer);
          cleanup();
          resolve({ thumbnailDataUrl: '', durationMs: 5500, detectedMode: 'auto' });
        }
      },
      { once: true }
    );

    video.load();
  });
}
