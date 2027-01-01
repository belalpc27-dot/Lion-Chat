import { getDevicePerfTier } from './deviceTier.ts';

/**
 * Ensures svgaplayerweb renders vector shapes and textures at crisp native devicePixelRatio
 * across Android WebViews without aggressive downscaling blur or CSS matrix mipmap artifacts.
 */
function getSharpSvgaDprCap(requestedMaxDpr: number): number {
  if (typeof window === 'undefined') return 1;
  const rawDpr = window.devicePixelRatio || 1;
  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { deviceMemory?: number }) : undefined;
  const mem = typeof nav?.deviceMemory === 'number' && nav.deviceMemory > 0 ? nav.deviceMemory : 0;
  // Only cap DPR tightly on genuinely tiny <=2GB devices; keep full crispness on normal Android phones.
  if (mem > 0 && mem <= 2) {
    return Math.min(rawDpr, 1.5);
  }
  return Math.min(rawDpr, requestedMaxDpr);
}

function getSharpMaxCanvasDim(requestedMax: number): number {
  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { deviceMemory?: number }) : undefined;
  const mem = typeof nav?.deviceMemory === 'number' && nav.deviceMemory > 0 ? nav.deviceMemory : 0;
  if (mem > 0 && mem <= 2) {
    return Math.min(requestedMax, 1080);
  }
  return requestedMax;
}

export function configureSharpSvgaResize(
  player: any,
  host: HTMLElement | null,
  options?: { maxDpr?: number; maxCanvasDim?: number; preserveNativeQuality?: boolean }
): void {
  if (!player) return;
  const requestedDpr = options?.maxDpr ?? 2.5;
  const requestedDim = options?.maxCanvasDim ?? 1920;
  const maxDpr = options?.preserveNativeQuality
    ? Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, requestedDpr)
    : getSharpSvgaDprCap(requestedDpr);
  const maxCanvasDim = options?.preserveNativeQuality
    ? requestedDim
    : getSharpMaxCanvasDim(requestedDim);

  player._resize = function () {
    const canvas = this._drawingCanvas as HTMLCanvasElement | undefined;
    const videoSize = this._videoItem?.videoSize;
    if (!canvas || !videoSize || !videoSize.width || !videoSize.height) return;

    const parent = (canvas.parentNode as HTMLElement | null) || host;
    const cssW = Math.max(1, parent?.clientWidth || videoSize.width);
    const cssH = Math.max(1, parent?.clientHeight || videoSize.height);
    const rw = Math.max(1, Math.round(videoSize.width));
    const rh = Math.max(1, Math.round(videoSize.height));
    const mode: string = this._contentMode || 'AspectFit';

    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    let targetW = Math.max(1, Math.round(cssW * dpr));
    let targetH = Math.max(1, Math.round(cssH * dpr));
    const peak = Math.max(targetW, targetH);
    if (peak > maxCanvasDim) {
      const cap = maxCanvasDim / peak;
      targetW = Math.max(1, Math.round(targetW * cap));
      targetH = Math.max(1, Math.round(targetH * cap));
    }

    const resizeSig = `${cssW}x${cssH}|${rw}x${rh}|${targetW}x${targetH}|${mode}`;
    if (this._lionLastResizeSig === resizeSig && canvas.dataset.lionSized === '1') {
      return;
    }
    this._lionLastResizeSig = resizeSig;
    canvas.dataset.lionSized = '1';

    const effectiveScaleX = targetW / cssW;
    const effectiveScaleY = targetH / cssH;

    // Always render directly into the HiDPI backing buffer via _globalTransform
    // so both vector paths and embedded textures stay razor-sharp without blurry CSS matrix() downscaling.
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    canvas.style.position = 'absolute';
    canvas.style.left = '0px';
    canvas.style.top = '0px';
    canvas.style.right = 'auto';
    canvas.style.bottom = 'auto';
    canvas.style.margin = '0';
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;
    canvas.style.maxWidth = 'none';
    canvas.style.maxHeight = 'none';
    canvas.style.display = 'block';
    canvas.style.webkitTransform = '';
    canvas.style.transform = '';
    canvas.style.transformOrigin = '50% 50%';

    let scaleX = 1;
    let scaleY = 1;
    let tx = 0;
    let ty = 0;

    if (mode === 'Fill') {
      scaleX = cssW / rw;
      scaleY = cssH / rh;
    } else {
      const videoRatio = rw / rh;
      const viewRatio = cssW / cssH;
      const useWidth =
        (videoRatio >= viewRatio && mode === 'AspectFit') ||
        (videoRatio <= viewRatio && mode === 'AspectFill');
      if (useWidth) {
        scaleX = scaleY = cssW / rw;
        ty = (cssH - rh * scaleY) / 2;
      } else {
        scaleX = scaleY = cssH / rh;
        tx = (cssW - rw * scaleX) / 2;
      }
    }

    this._globalTransform = {
      a: scaleX * effectiveScaleX,
      b: 0,
      c: 0,
      d: scaleY * effectiveScaleY,
      tx: tx * effectiveScaleX,
      ty: ty * effectiveScaleY,
    };

    const ctx2d = canvas.getContext('2d');
    if (ctx2d) {
      ctx2d.imageSmoothingEnabled = true;
      ctx2d.imageSmoothingQuality = options?.preserveNativeQuality
        ? 'high'
        : getDevicePerfTier() === 'low'
          ? 'medium'
          : 'high';
    }
  };
}
