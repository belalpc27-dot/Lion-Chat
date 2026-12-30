import React, { useEffect, useMemo, useState } from 'react';
import { getDevicePerfTier } from '../utils/deviceTier.ts';

export const SOFT_STAGE_EDGE_MASK: React.CSSProperties = {
  maskImage: 'radial-gradient(ellipse 97% 95% at 50% 50%, #000 80%, transparent 100%)',
  WebkitMaskImage: 'radial-gradient(ellipse 97% 95% at 50% 50%, #000 80%, transparent 100%)',
};

const EDGE_BLUR_MASK =
  'radial-gradient(ellipse 72% 68% at 50% 48%, transparent 46%, rgba(0,0,0,0.55) 78%, #000 100%)';

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
  }
  return `rgba(212, 175, 55, ${alpha})`;
}

export function useIsPortraitViewport(maxRatio = 0.68): boolean {
  const [isPortrait, setIsPortrait] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.innerHeight) return true;
    return window.innerWidth / window.innerHeight <= maxRatio;
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const update = () => {
      if (!window.innerHeight) return;
      setIsPortrait(window.innerWidth / window.innerHeight <= maxRatio);
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, [maxRatio]);

  return isPortrait;
}

interface FullScreenEdgeVeilProps {
  /** Accent hex color for the subtle outer perimeter glow */
  accentHex?: string;
  /** Secondary glow color for rich two-tone ambient depth */
  secondaryHex?: string;
  /** Overall strength multiplier (0.5 - 1.25) */
  strength?: number;
  /** Optional ref for direct imperative opacity updates inside rAF loops */
  veilRef?: React.RefObject<HTMLDivElement | null>;
  /** Initial inline opacity (useful when driven imperatively via veilRef) */
  initialOpacity?: number;
  className?: string;
}

/**
 * Full-viewport ambient vignette with lightweight perimeter-only soft blur.
 * Center stays razor-sharp while outer edges dissolve smoothly with zero per-frame blur animation.
 */
export const FullScreenEdgeVeil: React.FC<FullScreenEdgeVeilProps> = ({
  accentHex = '#D4AF37',
  secondaryHex = '#1E1038',
  strength = 1,
  veilRef,
  initialOpacity,
  className = '',
}) => {
  const allowEdgeBlur = useMemo(() => {
    if (typeof document !== 'undefined' && document.documentElement?.classList?.contains('is-native-webview')) {
      return false;
    }
    return getDevicePerfTier() !== 'low';
  }, []);

  const vignetteBg = useMemo(() => {
    const centerDark = (0.08 * strength).toFixed(3);
    const midDark = (0.28 * strength).toFixed(3);
    const outerDark = Math.min(0.84, 0.68 * strength).toFixed(3);
    const accentGlow = hexToRgba(accentHex, Math.min(0.24, 0.14 * strength));
    const secondaryGlow = hexToRgba(secondaryHex, Math.min(0.28, 0.18 * strength));
    return [
      `radial-gradient(ellipse 84% 78% at 50% 48%, rgba(6,4,14,${centerDark}) 0%, rgba(6,4,14,${midDark}) 58%, rgba(3,2,10,${outerDark}) 100%)`,
      `radial-gradient(circle at 50% 108%, ${accentGlow} 0%, transparent 56%)`,
      `radial-gradient(circle at 50% -8%, ${secondaryGlow} 0%, transparent 52%)`,
    ].join(', ');
  }, [accentHex, secondaryHex, strength]);

  return (
    <div
      ref={veilRef}
      style={initialOpacity !== undefined ? { opacity: initialOpacity } : undefined}
      className={`absolute inset-0 pointer-events-none select-none overflow-hidden ${className}`}
      aria-hidden="true"
    >
      {/* Static perimeter-only soft blur (never animated per-frame; skipped on low-tier hardware) */}
      {allowEdgeBlur && (
        <div
          className="absolute inset-0"
          style={{
            backdropFilter: 'blur(4px)',
            WebkitBackdropFilter: 'blur(4px)',
            maskImage: EDGE_BLUR_MASK,
            WebkitMaskImage: EDGE_BLUR_MASK,
          }}
        />
      )}

      {/* Smooth dark radial vignette + subtle ambient halo matching animation theme */}
      <div
        className="absolute inset-0"
        style={{ background: vignetteBg }}
      />
    </div>
  );
};
