import React, { useEffect, useRef, useState } from 'react';
import SVGA from 'svgaplayerweb';
import { ensureSvgaZipGlobals } from '../utils/svgaZipPolyfill.ts';
import { configureSharpSvgaResize } from '../utils/svgaHighDpi.ts';
import { shouldPauseMediaForElement, subscribeMediaPause } from '../utils/perfPause.ts';

ensureSvgaZipGlobals();

const MAX_SVGA_ENTITY_CACHE = 24;
const svgaEntityCache = new Map<string, any>();
const svgaInFlight = new Map<string, Promise<any>>();

function loadSvgaEntity(svgaUrl: string): Promise<any> {
  const cached = svgaEntityCache.get(svgaUrl);
  if (cached) {
    // Refresh LRU order
    svgaEntityCache.delete(svgaUrl);
    svgaEntityCache.set(svgaUrl, cached);
    return Promise.resolve(cached);
  }

  const pending = svgaInFlight.get(svgaUrl);
  if (pending) return pending;

  const promise = new Promise<any>((resolve, reject) => {
    ensureSvgaZipGlobals();
    const svgaLib = (SVGA as any)?.Parser ? (SVGA as any) : (window as any).SVGA;
    if (!svgaLib?.Parser) {
      reject(new Error('SVGA Parser unavailable'));
      return;
    }
    const parser = new svgaLib.Parser();
    parser.load(
      svgaUrl,
      (videoItem: any) => {
        if (svgaEntityCache.has(svgaUrl)) {
          svgaEntityCache.delete(svgaUrl);
        } else if (svgaEntityCache.size >= MAX_SVGA_ENTITY_CACHE) {
          const oldestKey = svgaEntityCache.keys().next().value;
          if (oldestKey !== undefined) {
            svgaEntityCache.delete(oldestKey);
          }
        }
        svgaEntityCache.set(svgaUrl, videoItem);
        resolve(videoItem);
      },
      (err: any) => reject(err || new Error(`Failed to parse ${svgaUrl}`))
    );
  });

  svgaInFlight.set(svgaUrl, promise);
  promise.finally(() => svgaInFlight.delete(svgaUrl));
  return promise;
}

export function preloadSvgaEntity(svgaUrl?: string): void {
  if (!svgaUrl || typeof window === 'undefined') return;
  loadSvgaEntity(svgaUrl).catch(() => {});
}

export interface SvgaPlayerBoxProps {
  svgaUrl?: string;
  fallbackImage?: string;
  alt?: string;
  loops?: number;
  clearsAfterStop?: boolean;
  onStarted?: (meta: { durationMs: number }) => void;
  onFinished?: () => void;
  clearKeys?: string[];
  imageReplacements?: Record<string, string>;
  className?: string;
  style?: React.CSSProperties;
}

function getTransparentPixelCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 2;
  c.height = 2;
  return c;
}

export const SvgaPlayerBox: React.FC<SvgaPlayerBoxProps> = React.memo(
  ({
    svgaUrl,
    fallbackImage,
    alt = '',
    loops = 0,
    clearsAfterStop = false,
    onStarted,
    onFinished,
    clearKeys,
    imageReplacements,
    className = 'w-full h-full',
    style,
  }) => {
    const hostRef = useRef<HTMLDivElement | null>(null);
    const [svgaReady, setSvgaReady] = useState(false);
    const onStartedRef = useRef(onStarted);
    onStartedRef.current = onStarted;
    const onFinishedRef = useRef(onFinished);
    onFinishedRef.current = onFinished;

    const clearKeysKey = clearKeys ? clearKeys.join(',') : '';
    const imageReplacementsKey = imageReplacements ? JSON.stringify(imageReplacements) : '';

    useEffect(() => {
      setSvgaReady(false);
      const host = hostRef.current;
      if (!svgaUrl || !host) return;

      ensureSvgaZipGlobals();
      const svgaLib = (SVGA as any)?.Player ? (SVGA as any) : (window as any).SVGA;
      if (!svgaLib?.Player) return;

      let cancelled = false;
      let isInView = true;
      let resizeRafId = 0;
      let loadedVideoItem = false;
      host.innerHTML = '';
      host.setAttribute('dir', 'ltr');
      host.style.direction = 'ltr';
      host.style.textAlign = 'left';

      const player = new svgaLib.Player(host);
      player.loops = loops;
      player.clearsAfterStop = clearsAfterStop;
      player.setContentMode('AspectFit');
      configureSharpSvgaResize(player, host);

      if (typeof player.onFinished === 'function') {
        player.onFinished(() => {
          if (!cancelled) {
            onFinishedRef.current?.();
          }
        });
      }

      const syncResize = () => {
        try {
          (player as any)?._resize?.();
        } catch {}
      };

      const syncPlaybackState = () => {
        if (cancelled || !loadedVideoItem) return;
        const shouldPause = !isInView || shouldPauseMediaForElement(host);
        try {
          if (shouldPause) {
            if ((player as any)?._animator?.mRunning) {
              player.pauseAnimation();
            }
          } else if (!(player as any)?._animator?.mRunning) {
            player.startAnimation();
          }
        } catch {}
      };

      let ro: ResizeObserver | null = null;
      if (typeof ResizeObserver !== 'undefined') {
        ro = new ResizeObserver(() => {
          if (cancelled || resizeRafId) return;
          resizeRafId = requestAnimationFrame(() => {
            resizeRafId = 0;
            if (!cancelled) syncResize();
          });
        });
        ro.observe(host);
      }

      let io: IntersectionObserver | null = null;
      if (typeof IntersectionObserver !== 'undefined') {
        io = new IntersectionObserver(
          (entries) => {
            const entry = entries[0];
            isInView = entry ? entry.isIntersecting : true;
            syncPlaybackState();
          },
          { threshold: 0.01 }
        );
        io.observe(host);
      }

      const unsubPause = subscribeMediaPause(syncPlaybackState);
      document.addEventListener('visibilitychange', syncPlaybackState);

      loadSvgaEntity(svgaUrl)
        .then(async (videoItem) => {
          if (cancelled || !hostRef.current) return;
          try {
            player.clearDynamicObjects();
            player.setVideoItem(videoItem);
            loadedVideoItem = true;
            if (clearKeys && clearKeys.length > 0) {
              const blank = getTransparentPixelCanvas();
              for (const k of clearKeys) {
                try {
                  player.setImage(blank, k);
                } catch {}
              }
            }
            if (imageReplacements) {
              await Promise.all(
                Object.entries(imageReplacements).map(
                  ([key, imgUrl]) =>
                    new Promise<void>((resolve) => {
                      if (!imgUrl) {
                        resolve();
                        return;
                      }
                      const img = new Image();
                      img.crossOrigin = 'anonymous';
                      img.referrerPolicy = 'no-referrer';
                      img.onload = () => {
                        if (!cancelled) {
                          try {
                            player.setImage(img, key);
                          } catch {}
                        }
                        resolve();
                      };
                      img.onerror = () => resolve();
                      img.src = imgUrl;
                    })
                )
              );
            }
            if (cancelled) return;
            player.setContentMode('AspectFit');
            syncResize();
            if (!isInView || shouldPauseMediaForElement(host)) {
              player.stepToFrame(0, false);
            } else {
              player.startAnimation();
            }
            setSvgaReady(true);
            const fps = Number(videoItem?.FPS) || 20;
            const frames = Number(videoItem?.frames) || 100;
            const durationMs = Math.max(1500, Math.round((frames / fps) * 1000));
            try {
              onStartedRef.current?.({ durationMs });
            } catch {}
            requestAnimationFrame(() => {
              if (cancelled) return;
              syncResize();
            });
          } catch {}
        })
        .catch(() => {});

      return () => {
        cancelled = true;
        if (resizeRafId) cancelAnimationFrame(resizeRafId);
        ro?.disconnect();
        io?.disconnect();
        unsubPause();
        document.removeEventListener('visibilitychange', syncPlaybackState);
        try {
          player.stopAnimation(true);
          player.clear();
        } catch {}
        if (host) host.innerHTML = '';
      };
    }, [svgaUrl, loops, clearsAfterStop, clearKeysKey, imageReplacementsKey]);

    return (
      <div
        className={`relative overflow-hidden pointer-events-none select-none ${className}`}
        style={style}
      >
        {fallbackImage && !svgaReady && (
          <img
            src={fallbackImage}
            alt={alt}
            decoding="async"
            className="w-full h-full object-contain pointer-events-none select-none"
            referrerPolicy="no-referrer"
          />
        )}
        <div
          ref={hostRef}
          dir="ltr"
          style={{ direction: 'ltr', textAlign: 'left' }}
          className={`absolute inset-0 w-full h-full pointer-events-none transition-opacity duration-200 ${
            svgaReady ? 'opacity-100' : 'opacity-0'
          }`}
        />
      </div>
    );
  }
);

SvgaPlayerBox.displayName = 'SvgaPlayerBox';
