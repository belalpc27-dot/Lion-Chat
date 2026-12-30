import { getAdaptiveCanvasDpr, getAdaptiveMaxDim, getDevicePerfTier } from './deviceTier.ts';

/**
 * Ensures svgaplayerweb renders vector shapes and textures at full devicePixelRatio crispness
 * across Android WebViews while scaling canvas backing resolution smoothly for mid/low devices.
 */
export function configureSharpSvgaResize(
  player: any,
  host: HTMLElement | null,
  options?: { maxDpr?: number; maxCanvasDim?: number }
): void {
  if (!player) return;
  const maxDpr = getAdaptiveCanvasDpr(options?.maxDpr ?? 2.2);
  const maxCanvasDim = getAdaptiveMaxDim(options?.maxCanvasDim ?? 1360, 960, 720);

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

    // When container backing buffer matches or exceeds native SVGA pixels (or exceeds 1x CSS),
    // draw directly into the HiDPI canvas using _globalTransform for razor-sharp vectors.
    if (targetW >= rw || (cssW >= rw && cssH >= rh)) {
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
    } else {
      // Native SVGA canvas exceeds target backing pixels: preserve full native SVGA canvas and CSS-fit cleanly
      if (canvas.width !== rw || canvas.height !== rh) {
        canvas.width = rw;
        canvas.height = rh;
      }
      canvas.style.position = 'absolute';
      canvas.style.left = '0px';
      canvas.style.top = '0px';
      canvas.style.right = 'auto';
      canvas.style.bottom = 'auto';
      canvas.style.margin = '0';
      canvas.style.width = `${rw}px`;
      canvas.style.height = `${rh}px`;
      canvas.style.maxWidth = 'none';
      canvas.style.maxHeight = 'none';
      canvas.style.display = 'block';
      canvas.style.transformOrigin = '50% 50%';

      if (mode === 'Fill') {
        const sx = cssW / rw;
        const sy = cssH / rh;
        const ox = (rw * sx - rw) / 2;
        const oy = (rh * sy - rh) / 2;
        const m = `matrix(${sx}, 0, 0, ${sy}, ${ox}, ${oy})`;
        canvas.style.webkitTransform = m;
        canvas.style.transform = m;
      } else {
        const videoRatio = rw / rh;
        const viewRatio = cssW / cssH;
        const useWidth =
          (videoRatio >= viewRatio && mode === 'AspectFit') ||
          (videoRatio <= viewRatio && mode === 'AspectFill');
        if (useWidth) {
          const s = cssW / rw;
          const ox = (rw * s - rw) / 2;
          const oy = (rh * s - rh) / 2 + (cssH - rh * s) / 2;
          const m = `matrix(${s}, 0, 0, ${s}, ${ox}, ${oy})`;
          canvas.style.webkitTransform = m;
          canvas.style.transform = m;
        } else {
          const s = cssH / rh;
          const ox = (rw * s - rw) / 2 + (cssW - rw * s) / 2;
          const oy = (rh * s - rh) / 2;
          const m = `matrix(${s}, 0, 0, ${s}, ${ox}, ${oy})`;
          canvas.style.webkitTransform = m;
          canvas.style.transform = m;
        }
      }
      this._globalTransform = undefined;
    }

    const ctx2d = canvas.getContext('2d');
    if (ctx2d) {
      ctx2d.imageSmoothingEnabled = true;
      ctx2d.imageSmoothingQuality = getDevicePerfTier() === 'low' ? 'medium' : 'high';
    }
  };
}
