export type DevicePerfTier = 'low' | 'mid' | 'high';

let cachedTier: DevicePerfTier | null = null;

export function getDevicePerfTier(): DevicePerfTier {
  if (cachedTier) return cachedTier;
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    cachedTier = 'high';
    return cachedTier;
  }

  try {
    const nav = navigator as Navigator & { deviceMemory?: number };
    const mem = typeof nav.deviceMemory === 'number' && nav.deviceMemory > 0 ? nav.deviceMemory : 0;
    const cores = typeof nav.hardwareConcurrency === 'number' && nav.hardwareConcurrency > 0 ? nav.hardwareConcurrency : 0;
    const reducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ua = nav.userAgent || '';
    const isAndroidWebView =
      /;\s*wv\)|Capacitor/i.test(ua) ||
      Boolean((window as any).Capacitor?.isNativePlatform?.()) ||
      document.documentElement?.classList?.contains('is-native-webview');

    if (reducedMotion || (mem > 0 && mem <= 3) || (cores > 0 && cores <= 4)) {
      cachedTier = 'low';
    } else if ((mem > 0 && mem <= 4) || (cores > 0 && cores <= 6) || (isAndroidWebView && (mem === 0 || mem <= 6))) {
      cachedTier = 'mid';
    } else {
      cachedTier = 'high';
    }
  } catch {
    cachedTier = 'mid';
  }

  return cachedTier;
}

export function isConstrainedHardware(): boolean {
  return getDevicePerfTier() !== 'high';
}

export function getAdaptiveCanvasDpr(maxHigh = 2): number {
  if (typeof window === 'undefined') return 1;
  const rawDpr = window.devicePixelRatio || 1;
  const tier = getDevicePerfTier();
  if (tier === 'low') return Math.min(rawDpr, 1.25);
  if (tier === 'mid') return Math.min(rawDpr, 1.5);
  return Math.min(rawDpr, maxHigh);
}

export function getAdaptiveMaxDim(highDim: number, midDim?: number, lowDim?: number): number {
  const tier = getDevicePerfTier();
  if (tier === 'low') return lowDim ?? Math.round(highDim * 0.62);
  if (tier === 'mid') return midDim ?? Math.round(highDim * 0.78);
  return highDim;
}
