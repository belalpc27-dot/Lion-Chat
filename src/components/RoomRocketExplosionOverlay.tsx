import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Crown, X } from 'lucide-react';
import {
  RocketTierConfig,
  RoomRocketAward,
  RoomRocketExplosionEvent,
  getRocketTierConfig,
} from '../data/rocketCatalog.ts';
import { RocketCoinsPackVisual } from './RocketArtwork.tsx';
import { CoinEmblem3D } from './CoinEmblem3D.tsx';
import { playRocketLaunchSound } from '../utils/giftSounds.ts';
import { getStoreEntranceById, getStoreFrameById } from '../data/storeCatalog.ts';
import { getCachedAlphaVideoUrl } from './AlphaVideoCanvas.tsx';
import { getAdaptiveCanvasDpr, getAdaptiveMaxDim } from '../utils/deviceTier.ts';
import { FullScreenEdgeVeil, SOFT_STAGE_EDGE_MASK } from './FullScreenEdgeVeil.tsx';
import { useAppI18n } from '../utils/i18n.tsx';

interface RoomRocketExplosionOverlayProps {
  explosion: RoomRocketExplosionEvent | null;
  currentUserId: number | string;
  isMuted?: boolean;
  onDismiss: () => void;
}

interface PersonalRewardDisplay {
  kind: 'entrance' | 'frame' | 'gift' | 'coins';
  imageUrl?: string;
  coinCount: 2 | 3;
  itemName?: string;
  coinsAmount: number;
  caption: string;
}

function buildPersonalRewardDisplay(
  award: RoomRocketAward | undefined,
  tier: RocketTierConfig
): PersonalRewardDisplay | null {
  if (!award) return null;

  if (award.entranceId) {
    const ent = getStoreEntranceById(award.entranceId);
    return {
      kind: 'entrance',
      imageUrl: ent?.previewImage || tier.featuredReward.imageUrl,
      itemName: ent?.name || tier.featuredReward.title,
      coinCount: 3,
      coinsAmount: award.coins || 0,
      caption: 'تهانينا! حصلت على هذه الدخولية',
    };
  }

  if (award.frameId) {
    const frameReward = tier.smallRewards.find((r) => r.slot === 'frame');
    const stFrame = getStoreFrameById(award.frameId);
    return {
      kind: 'frame',
      imageUrl: frameReward?.framePreviewUrl || stFrame?.previewUrl,
      itemName: frameReward?.title || stFrame?.name || 'إطار ملكي',
      coinCount: 2,
      coinsAmount: award.coins || 0,
      caption: 'تهانينا! حصلت على هذا الإطار',
    };
  }

  if (award.rank === 3) {
    const giftReward = tier.smallRewards.find((r) => r.slot === 'gift');
    if (giftReward?.giftPreviewUrl) {
      return {
        kind: 'gift',
        imageUrl: giftReward.giftPreviewUrl,
        itemName: giftReward.title,
        coinCount: 2,
        coinsAmount: award.coins || 0,
        caption: 'تهانينا! حصلت على هذه الهدية',
      };
    }
  }

  return {
    kind: 'coins',
    coinCount: award.rank <= 4 ? 3 : 2,
    coinsAmount: award.coins || 0,
    caption: 'تهانينا! حصلت على هذه العملات',
  };
}

function getTopSupporter(explosion: RoomRocketExplosionEvent): RoomRocketAward | null {
  const awards = explosion.awards || [];
  if (awards.length === 0) return null;
  const rank1 = awards.find((a) => a.rank === 1);
  if (rank1) return rank1;
  return [...awards].sort((a, b) => (b.supportCoins || 0) - (a.supportCoins || 0))[0] || null;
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

// Direct-to-screen WebGL alpha shader for the single 332x720 purple-gold rocket animation
const FRAGMENT_SHADER_SRC = `
  precision mediump float;
  uniform sampler2D uTex;
  uniform float uEnvelopeAlpha;
  varying vec2 vUv;

  void main() {
    vec3 c = texture2D(uTex, vUv).rgb;
    float maxC = max(c.r, max(c.g, c.b));
    float minC = min(c.r, min(c.g, c.b));
    float sat = maxC - minC;
    float luma = dot(c, vec3(0.299, 0.587, 0.114));

    // Keep metallic purple/gold rocket hull & flames completely solid
    float satAlpha = smoothstep(0.11, 0.25, sat);
    // Dissolve deep dark outer sky cleanly while preserving glowing clouds & "King" bursts
    float lumaAlpha = smoothstep(0.17, 0.42, luma);
    float alpha = max(satAlpha, lumaAlpha);

    float edgeX = smoothstep(0.0, 0.06, vUv.x) * smoothstep(1.0, 0.94, vUv.x);
    float edgeTop = smoothstep(0.0, 0.045, vUv.y);
    float edgeBot = smoothstep(1.0, 0.955, vUv.y);

    // Subtle crisp highlight lift for gold trim, stars, and fireworks
    vec3 popped = clamp(c + max(c - 0.55, 0.0) * 0.14, 0.0, 1.0);

    alpha = clamp(alpha * edgeX * edgeTop * edgeBot * uEnvelopeAlpha, 0.0, 1.0);
    gl_FragColor = vec4(popped * alpha, alpha);
  }
`;

interface DirectGlResources {
  gl: WebGLRenderingContext;
  program: WebGLProgram;
  tex: WebGLTexture;
  buf: WebGLBuffer;
  vs: WebGLShader;
  fs: WebGLShader;
  uEnvelopeAlpha: WebGLUniformLocation | null;
}

function compileGlShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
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

function initDirectGl(canvas: HTMLCanvasElement): DirectGlResources | null {
  const gl = canvas.getContext('webgl', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: false,
    powerPreference: 'high-performance',
  });
  if (!gl) return null;

  const vs = compileGlShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
  const fs = compileGlShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }

  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }

  gl.useProgram(program);

  const buf = gl.createBuffer();
  if (!buf) {
    gl.deleteProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }
  const quad = new Float32Array([
    -1, -1, 0, 1,
     1, -1, 1, 1,
    -1,  1, 0, 0,
     1,  1, 1, 0,
  ]);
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
    gl.deleteBuffer(buf);
    gl.deleteProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  return {
    gl,
    program,
    tex,
    buf,
    vs,
    fs,
    uEnvelopeAlpha: gl.getUniformLocation(program, 'uEnvelopeAlpha'),
  };
}

function draw2DRocketKeyFallback(
  targetCtx: CanvasRenderingContext2D,
  offCanvas: HTMLCanvasElement,
  video: HTMLVideoElement,
  targetW: number,
  targetH: number,
  envelopeAlpha: number
): boolean {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) return false;
  const procW = Math.min(180, vw);
  const procH = Math.max(32, Math.round((procW * vh) / vw));

  if (offCanvas.width !== procW || offCanvas.height !== procH) {
    offCanvas.width = procW;
    offCanvas.height = procH;
  }
  const offCtx = offCanvas.getContext('2d', { willReadFrequently: true });
  if (!offCtx) return false;

  try {
    offCtx.clearRect(0, 0, procW, procH);
    offCtx.drawImage(video, 0, 0, procW, procH);
    const img = offCtx.getImageData(0, 0, procW, procH);
    const d = img.data;

    for (let y = 0; y < procH; y++) {
      const edgeY = Math.min(
        1,
        Math.max(0, y / (procH * 0.025)),
        Math.max(0, (procH - 1 - y) / (procH * 0.025))
      );

      for (let x = 0; x < procW; x++) {
        const i = (y * procW + x) * 4;
        const r = d[i];
        const g = d[i + 1];
        const b = d[i + 2];
        const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
        const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
        const sat = maxC - minC;
        const luma = (r * 77 + g * 150 + b * 29) >> 8;

        const satA = Math.min(1, Math.max(0, (sat - 36) / 38));
        const lumaA = Math.min(1, Math.max(0, (luma - 38) / 62));

        const edgeX = Math.min(
          1,
          Math.max(0, x / (procW * 0.03)),
          Math.max(0, (procW - 1 - x) / (procW * 0.03))
        );
        const a = Math.max(satA, lumaA) * edgeX * edgeY * envelopeAlpha;
        d[i + 3] = Math.round(Math.min(1, Math.max(0, a)) * 255);
      }
    }
    offCtx.putImageData(img, 0, 0);
    targetCtx.clearRect(0, 0, targetW, targetH);
    targetCtx.drawImage(offCanvas, 0, 0, targetW, targetH);
    return true;
  } catch {
    return false;
  }
}

const LAUNCH_DURATION_MS = 7060;

const RocketLaunch3DStage: React.FC<{
  tier: RocketTierConfig;
  explosionId: string;
  topSupporter: RoomRocketAward | null;
  onStarted: (meta: { durationMs: number }) => void;
  onFinished: () => void;
}> = ({ tier, explosionId, topSupporter, onStarted, onFinished }) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const scrimRef = useRef<HTMLDivElement | null>(null);
  const rocketWrapRef = useRef<HTMLDivElement | null>(null);
  const supporterBadgeRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hasFirstFrame, setHasFirstFrame] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const onStartedRef = useRef(onStarted);
  onStartedRef.current = onStarted;
  const onFinishedRef = useRef(onFinished);
  onFinishedRef.current = onFinished;

  useEffect(() => {
    setAvatarFailed(false);
  }, [topSupporter?.avatar, explosionId]);

  useEffect(() => {
    setHasFirstFrame(false);
    setVideoFailed(false);

    const stage = stageRef.current;
    const scrim = scrimRef.current;
    const wrap = rocketWrapRef.current;
    const canvas = canvasRef.current;
    const videoUrl = tier.launchAlphaVideoUrl || '/assets/rockets/purple_gold_rocket.mp4';

    if (!stage || !wrap || !canvas || !videoUrl) {
      setVideoFailed(true);
      onStartedRef.current({ durationMs: LAUNCH_DURATION_MS });
      return;
    }

    let cancelled = false;
    let rafId = 0;
    let firstFrameDrawn = false;
    let finished = false;
    let lastVideoTime = -1;
    let lastEnvelopeAlpha = -1;

    // Direct WebGL rendering onto canvasRef (zero offscreen-to-2D copy bottleneck on mobile!)
    const glRes = initDirectGl(canvas);
    const ctx2d = glRes ? null : canvas.getContext('2d');
    const off2dCanvas = glRes ? null : document.createElement('canvas');

    const video = document.createElement('video');
    video.crossOrigin = 'anonymous';
    video.playsInline = true;
    video.loop = false;
    video.muted = true;
    video.preload = 'auto';
    video.src = getCachedAlphaVideoUrl(videoUrl) || videoUrl;

    const tryPlay = async () => {
      if (cancelled || finished) return;
      try {
        await video.play();
      } catch {
        // Autoplay fallback handled by timer
      }
    };

    let targetW = 480;
    let targetH = 1042;
    const syncCanvasSize = () => {
      const cw = Math.max(180, wrap.clientWidth || window.innerWidth || 390);
      const ch = Math.max(320, wrap.clientHeight || window.innerHeight || 844);
      const vw = video.videoWidth || 480;
      const vh = video.videoHeight || 1042;
      const isPortraitPhone = cw / ch <= 0.65;
      const scale = isPortraitPhone
        ? Math.max(cw / vw, ch / vh)
        : Math.min(cw / vw, ch / vh);
      const drawW = Math.max(180, Math.round(vw * scale));
      const drawH = Math.max(320, Math.round(vh * scale));

      const dpr = getAdaptiveCanvasDpr(2.0);
      let nextW = Math.max(240, Math.round(drawW * dpr));
      let nextH = Math.max(480, Math.round(drawH * dpr));
      const maxDim = getAdaptiveMaxDim(1560, 1200, 880);
      const peak = Math.max(nextW, nextH);
      if (peak > maxDim) {
        const cap = maxDim / peak;
        nextW = Math.max(240, Math.round(nextW * cap));
        nextH = Math.max(480, Math.round(nextH * cap));
      }

      targetW = nextW;
      targetH = nextH;
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
      }
      canvas.style.width = `${drawW}px`;
      canvas.style.height = `${drawH}px`;
    };
    syncCanvasSize();
    let roWrap: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      roWrap = new ResizeObserver(syncCanvasSize);
      roWrap.observe(wrap);
    }
    const onLoadedMeta = () => {
      if (!cancelled) syncCanvasSize();
    };
    video.addEventListener('loadedmetadata', onLoadedMeta);

    const onError = () => {
      if (!cancelled) {
        setVideoFailed(true);
      }
    };

    const onCanPlay = () => {
      if (!cancelled) void tryPlay();
    };

    const onEnded = () => {
      if (!cancelled && !finished) {
        finished = true;
        onFinishedRef.current();
      }
    };

    video.addEventListener('error', onError);
    video.addEventListener('canplay', onCanPlay);
    video.addEventListener('ended', onEnded);
    video.load();
    void tryPlay();

    try {
      onStartedRef.current({ durationMs: LAUNCH_DURATION_MS });
    } catch {}

    const startTime = performance.now();

    const frame = (now: number) => {
      if (cancelled) return;
      const elapsedMs = now - startTime;
      const tSec = elapsedMs / 1000;

      let scrimAlpha = 1;
      let envelopeAlpha = 1;
      let badgeAlpha = 1;

      if (tSec < 0.35) {
        scrimAlpha = Math.min(1, tSec / 0.35);
      } else if (tSec > 6.38) {
        scrimAlpha = Math.max(0, 1 - (tSec - 6.38) / 0.68);
      }

      if (tSec < 0.32) {
        badgeAlpha = Math.min(1, tSec / 0.32);
      } else if (tSec > 6.22) {
        badgeAlpha = Math.max(0, 1 - (tSec - 6.22) / 0.68);
      }

      if (tSec > 6.42) {
        envelopeAlpha = Math.max(0, 1 - (tSec - 6.42) / 0.64);
      }

      if (scrim) scrim.style.opacity = scrimAlpha.toFixed(3);
      if (supporterBadgeRef.current) {
        supporterBadgeRef.current.style.opacity = badgeAlpha.toFixed(3);
      }

      if (video.readyState >= 2 && video.videoWidth > 1 && video.videoHeight > 1) {
        const curTime = video.currentTime;
        const timeChanged = Math.abs(curTime - lastVideoTime) > 0.001;
        const alphaChanged = Math.abs(envelopeAlpha - lastEnvelopeAlpha) > 0.005;

        // Only upload/redraw when a new video frame arrived OR fade alpha changed
        if (timeChanged || alphaChanged || !firstFrameDrawn) {
          let drawn = false;

          if (glRes) {
            const { gl } = glRes;
            try {
              gl.viewport(0, 0, targetW, targetH);
              gl.clearColor(0, 0, 0, 0);
              gl.clear(gl.COLOR_BUFFER_BIT);
              if (timeChanged || !firstFrameDrawn) {
                gl.activeTexture(gl.TEXTURE0);
                gl.bindTexture(gl.TEXTURE_2D, glRes.tex);
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
                lastVideoTime = curTime;
              }
              gl.uniform1f(glRes.uEnvelopeAlpha, envelopeAlpha);
              gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
              lastEnvelopeAlpha = envelopeAlpha;
              drawn = true;
            } catch {
              drawn = false;
            }
          } else if (ctx2d && off2dCanvas) {
            drawn = draw2DRocketKeyFallback(ctx2d, off2dCanvas, video, targetW, targetH, envelopeAlpha);
            if (drawn) {
              lastVideoTime = curTime;
              lastEnvelopeAlpha = envelopeAlpha;
            }
          }

          if (drawn && !firstFrameDrawn) {
            firstFrameDrawn = true;
            setHasFirstFrame(true);
          }
        }
      }

      if (elapsedMs >= LAUNCH_DURATION_MS && !finished) {
        finished = true;
        onFinishedRef.current();
        return;
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelled = true;
      roWrap?.disconnect();
      cancelAnimationFrame(rafId);
      video.removeEventListener('error', onError);
      video.removeEventListener('canplay', onCanPlay);
      video.removeEventListener('ended', onEnded);
      video.removeEventListener('loadedmetadata', onLoadedMeta);
      try {
        video.pause();
        video.removeAttribute('src');
        video.load();
      } catch {}
      if (glRes) {
        try {
          glRes.gl.deleteTexture(glRes.tex);
          glRes.gl.deleteBuffer(glRes.buf);
          glRes.gl.deleteProgram(glRes.program);
          glRes.gl.deleteShader(glRes.vs);
          glRes.gl.deleteShader(glRes.fs);
        } catch {}
      }
    };
  }, [explosionId, tier]);

  const supporterInitial = (topSupporter?.name || 'VIP').trim().slice(0, 1);

  return (
    <div
      ref={stageRef}
      className="relative w-full h-full flex items-center justify-center overflow-hidden pointer-events-none"
    >
      {/* Full-screen ambient violet-gold veil with lightweight perimeter-only soft blur */}
      <FullScreenEdgeVeil
        veilRef={scrimRef}
        initialOpacity={0}
        accentHex="#7C3AED"
        secondaryHex="#F59E0B"
        strength={1.08}
        className="will-change-[opacity]"
      />

      {/* Full-viewport edge-to-edge rocket launch stage with gentle perimeter feathering */}
      <div
        ref={rocketWrapRef}
        style={SOFT_STAGE_EDGE_MASK}
        className="absolute inset-0 z-10 pointer-events-none select-none flex items-center justify-center overflow-hidden"
      >
        {/* Direct-to-display 30fps GPU WebGL Canvas */}
        <canvas
          key={explosionId}
          ref={canvasRef}
          className={`relative z-20 block shrink-0 pointer-events-none transition-opacity duration-150 will-change-[opacity] ${
            hasFirstFrame ? 'opacity-100' : 'opacity-0'
          }`}
        />

        {/* Lightweight fallback poster if video fails */}
        {videoFailed && !hasFirstFrame && (
          <img
            src={tier.launchRocketImageUrl}
            alt={tier.name}
            className="relative z-20 w-[72%] max-w-[340px] h-auto object-contain pointer-events-none select-none"
            style={{
              filter: `drop-shadow(0 12px 26px rgba(0,0,0,0.45)) drop-shadow(0 4px 16px ${tier.glowRgba})`,
            }}
          />
        )}
      </div>

      {/* Top Supporter Crown Badge cleanly sized & anchored inside safe-area top */}
      {topSupporter && (hasFirstFrame || videoFailed) && (
        <div
          ref={supporterBadgeRef}
          className="absolute left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 px-3 py-1 rounded-full bg-gradient-to-r from-[#24104C]/92 via-[#1A0B38]/92 to-[#24104C]/92 border border-amber-300/75 ring-1 ring-amber-200/25 shadow-[0_6px_22px_rgba(0,0,0,0.65)] max-w-[90%] pointer-events-none will-change-[opacity]"
          style={{
            opacity: 0,
            top: 'calc(0.85rem + var(--safe-top, env(safe-area-inset-top, 0px)))',
          }}
        >
          <div className="relative shrink-0">
            <div className="absolute -top-2 left-1/2 -translate-x-1/2">
              <Crown size={11} className="text-amber-300 fill-amber-300 drop-shadow-[0_1px_4px_rgba(251,191,36,0.8)]" />
            </div>
            <div className="w-7 h-7 rounded-full overflow-hidden border border-amber-300 bg-[#25134D] flex items-center justify-center">
              {topSupporter.avatar && !avatarFailed ? (
                <img
                  src={topSupporter.avatar}
                  alt={topSupporter.name}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-[11px] font-black text-amber-200">{supporterInitial}</span>
              )}
            </div>
          </div>
          <div className="min-w-0 text-start leading-tight">
            <p className="text-[10.5px] font-black text-amber-200 truncate max-w-[126px]" data-no-translate="true">
              {topSupporter.name}
            </p>
            <p className="text-[8.5px] font-bold text-purple-200/90">أكثر داعم للصاروخ</p>
          </div>
        </div>
      )}
    </div>
  );
};

export const RoomRocketExplosionOverlay: React.FC<RoomRocketExplosionOverlayProps> = ({
  explosion,
  currentUserId,
  isMuted = false,
  onDismiss,
}) => {
  const { dir } = useAppI18n();
  const [phase, setPhase] = useState<'launch' | 'burst'>('launch');
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;
  const isMutedRef = useRef(isMuted);
  isMutedRef.current = isMuted;

  const transitionedIdRef = useRef<string | null>(null);
  const autoDismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fallbackBurstTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopLaunchAudioRef = useRef<(() => void) | null>(null);

  const stopLaunchSound = useCallback(() => {
    if (stopLaunchAudioRef.current) {
      try {
        stopLaunchAudioRef.current();
      } catch {}
      stopLaunchAudioRef.current = null;
    }
  }, []);

  const enterBurstPhase = useCallback(
    (explosionId: string) => {
      if (transitionedIdRef.current === explosionId) return;
      transitionedIdRef.current = explosionId;
      stopLaunchSound();
      if (fallbackBurstTimerRef.current) {
        clearTimeout(fallbackBurstTimerRef.current);
        fallbackBurstTimerRef.current = null;
      }
      setPhase('burst');

      if (autoDismissTimerRef.current) {
        clearTimeout(autoDismissTimerRef.current);
      }
      autoDismissTimerRef.current = setTimeout(() => {
        onDismissRef.current();
      }, 5200);
    },
    [stopLaunchSound]
  );

  const handleLaunchStarted = useCallback(
    (explosionId: string, meta: { durationMs: number }) => {
      stopLaunchSound();
      const durationSec = (meta?.durationMs || LAUNCH_DURATION_MS) / 1000;

      if (!isMutedRef.current) {
        try {
          stopLaunchAudioRef.current = playRocketLaunchSound(durationSec);
        } catch {}
      }

      if (fallbackBurstTimerRef.current) {
        clearTimeout(fallbackBurstTimerRef.current);
      }
      fallbackBurstTimerRef.current = setTimeout(() => {
        enterBurstPhase(explosionId);
      }, (meta?.durationMs || LAUNCH_DURATION_MS) + 600);
    },
    [enterBurstPhase, stopLaunchSound]
  );

  useEffect(() => {
    const expId = explosion?.id;
    if (!expId) {
      transitionedIdRef.current = null;
      stopLaunchSound();
      return;
    }

    transitionedIdRef.current = null;
    setPhase('launch');
    stopLaunchSound();

    fallbackBurstTimerRef.current = setTimeout(() => {
      enterBurstPhase(expId);
    }, LAUNCH_DURATION_MS + 1200);

    return () => {
      stopLaunchSound();
      if (fallbackBurstTimerRef.current) {
        clearTimeout(fallbackBurstTimerRef.current);
        fallbackBurstTimerRef.current = null;
      }
      if (autoDismissTimerRef.current) {
        clearTimeout(autoDismissTimerRef.current);
        autoDismissTimerRef.current = null;
      }
    };
  }, [explosion?.id, enterBurstPhase, stopLaunchSound]);

  if (!explosion) return null;

  const tier = getRocketTierConfig(explosion.level);
  const topSupporter = getTopSupporter(explosion);
  const myAward = (explosion.awards || []).find(
    (a) => String(a.userId) === String(currentUserId)
  );
  const reward = buildPersonalRewardDisplay(myAward, tier);

  return (
    <AnimatePresence>
      <motion.div
        key={explosion.id}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        className="fixed inset-0 z-[58] pointer-events-none flex flex-col items-center justify-center overflow-hidden"
        dir={dir}
      >
        {/* Phase 1: Smooth Phone-Fitted Purple-Gold Rocket Animation */}
        {phase === 'launch' && (
          <RocketLaunch3DStage
            tier={tier}
            explosionId={explosion.id}
            topSupporter={topSupporter}
            onStarted={(meta) => handleLaunchStarted(explosion.id, meta)}
            onFinished={() => enterBurstPhase(explosion.id)}
          />
        )}

        {/* Phase 2: Clean Personal Reward Card */}
        {phase === 'burst' && reward && (
          <div className="relative flex flex-col items-center justify-center w-full h-full px-4">
            <FullScreenEdgeVeil accentHex="#7C3AED" secondaryHex="#F59E0B" strength={0.85} />
            <motion.div
              initial={{ scale: 0.84, opacity: 0, y: 16 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 320, damping: 24 }}
              className="pointer-events-auto relative z-10 w-full max-w-[238px] rounded-[26px] border border-amber-300/65 bg-gradient-to-b from-[#1E1442]/96 via-[#140D2D]/97 to-[#0B071A]/98 px-4 pt-5 pb-4 shadow-[0_14px_40px_rgba(0,0,0,0.65)] text-center text-white overflow-hidden"
            >
              <div
                className="pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 w-40 h-40 rounded-full blur-2xl opacity-35"
                style={{ background: tier.glowRgba }}
              />

              <button
                type="button"
                onClick={() => onDismissRef.current()}
                aria-label="إغلاق إشعار الجائزة"
                className="absolute top-2.5 left-2.5 z-20 w-6 h-6 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/80 cursor-pointer"
              >
                <X size={13} />
              </button>

              {/* Reward Artwork */}
              <div className="relative z-10 mx-auto w-24 h-24 rounded-2xl bg-white/[0.06] border border-white/15 flex items-center justify-center p-2 shadow-inner">
                {reward.kind === 'coins' || !reward.imageUrl ? (
                  <RocketCoinsPackVisual count={reward.coinCount} size={74} />
                ) : (
                  <img
                    src={reward.imageUrl}
                    alt={reward.itemName || 'مكافأة الصاروخ'}
                    className="w-full h-full object-contain drop-shadow-[0_4px_12px_rgba(251,191,36,0.45)]"
                    referrerPolicy="no-referrer"
                  />
                )}
              </div>

              {/* Reward Value / Item Title Underneath */}
              <div className="relative z-10 mt-3 flex flex-col items-center gap-1">
                {reward.itemName && (
                  <span className="text-[13px] font-black text-white leading-tight line-clamp-1">
                    {reward.itemName}
                  </span>
                )}

                {reward.coinsAmount > 0 && (
                  <div className="inline-flex items-center justify-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400/15 border border-amber-300/40">
                    <CoinEmblem3D className="w-4 h-4 shrink-0" />
                    <span
                      dir="ltr"
                      className="text-[15px] font-black text-amber-300 tabular-nums tracking-tight"
                    >
                      +{reward.coinsAmount.toLocaleString('en-US')}
                    </span>
                  </div>
                )}

                <p className="mt-1 text-[11px] font-bold text-amber-100/90 leading-snug">
                  {reward.caption}
                </p>
              </div>
            </motion.div>
          </div>
        )}
      </motion.div>
    </AnimatePresence>
  );
};
