import { ensureSvgaZipGlobals } from './svgaZipPolyfill.ts';

const MAX_SHARED_SVGA_ENTITIES = 28;
const sharedEntityCache = new Map<string, any>();
const sharedEntityInFlight = new Map<string, Promise<any>>();

function setBoundedEntry<T>(map: Map<string, T>, key: string, value: T, limit: number): void {
  if (map.has(key)) {
    map.delete(key);
  } else if (map.size >= limit) {
    const oldestKey = map.keys().next().value;
    if (oldestKey !== undefined) {
      map.delete(oldestKey);
    }
  }
  map.set(key, value);
}

export function getCachedSvgaEntity(svgaUrl: string): any | undefined {
  const hit = sharedEntityCache.get(svgaUrl);
  if (hit) {
    // Refresh LRU position
    sharedEntityCache.delete(svgaUrl);
    sharedEntityCache.set(svgaUrl, hit);
  }
  return hit;
}

export function hasSvgaEntityCached(svgaUrl: string): boolean {
  return sharedEntityCache.has(svgaUrl);
}

export function isSvgaEntityInFlight(svgaUrl: string): boolean {
  return sharedEntityInFlight.has(svgaUrl);
}

/**
 * Shared LRU cache + in-flight deduplicator for parsed SVGA videoItem entities.
 * Eliminates duplicate zip/protobuf parsing across RoomEntranceOverlay, SvgaPlayerBox,
 * AvatarWithFrame, GiftFullScreenShowcase, and StoreModal while keeping memory bounded.
 */
export function loadSharedSvgaEntity(svgaUrl: string, svgaLib: any): Promise<any> {
  const cached = getCachedSvgaEntity(svgaUrl);
  if (cached) return Promise.resolve(cached);

  const pending = sharedEntityInFlight.get(svgaUrl);
  if (pending) return pending;

  const promise = new Promise<any>((resolve, reject) => {
    try {
      ensureSvgaZipGlobals();
      if (!svgaLib?.Parser) {
        reject(new Error('SVGA Parser unavailable'));
        return;
      }
      const parser = new svgaLib.Parser();
      parser.load(
        svgaUrl,
        (videoItem: any) => {
          setBoundedEntry(sharedEntityCache, svgaUrl, videoItem, MAX_SHARED_SVGA_ENTITIES);
          resolve(videoItem);
        },
        (err: any) => reject(err || new Error(`Failed to parse SVGA ${svgaUrl}`))
      );
    } catch (err) {
      reject(err);
    }
  });

  sharedEntityInFlight.set(svgaUrl, promise);
  promise.finally(() => {
    sharedEntityInFlight.delete(svgaUrl);
  });
  return promise;
}

/**
 * Stops playback, clears SVGA caches on the player, and explicitly zeroes canvas
 * backing dimensions so Android WebView releases GPU VRAM immediately instead of waiting for GC.
 */
export function releaseSvgaPlayerHost(player: any, host: HTMLElement | null): void {
  try {
    player?.stopAnimation?.(true);
    player?.clearDynamicObjects?.();
    player?.clear?.();
  } catch {}
  try {
    const drawingCanvas = player?._drawingCanvas as HTMLCanvasElement | undefined;
    if (drawingCanvas) {
      drawingCanvas.width = 0;
      drawingCanvas.height = 0;
    }
  } catch {}
  if (host) {
    try {
      const canvases = host.querySelectorAll('canvas');
      canvases.forEach((c) => {
        c.width = 0;
        c.height = 0;
      });
    } catch {}
    host.innerHTML = '';
  }
}
