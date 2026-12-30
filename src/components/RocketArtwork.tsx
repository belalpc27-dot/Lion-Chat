import React from 'react';
import { getRocketTierConfig, type RocketLevel } from '../data/rocketCatalog.ts';
import { CoinEmblem3D } from './CoinEmblem3D.tsx';
import { SvgaPlayerBox } from './SvgaPlayerBox.tsx';

interface RocketVisualProps {
  level: RocketLevel | number;
  size?: number;
  className?: string;
  animated?: boolean;
  thrustActive?: boolean;
}

/**
 * Renders the real SVGA rocket animation (when animated=true) or the real rocket preview artwork.
 */
export const RocketSvgArtwork: React.FC<RocketVisualProps> = React.memo(
  ({ level, size = 120, className = '', animated = false }) => {
    const tier = getRocketTierConfig(level);

    return (
      <div
        className={`relative flex items-center justify-center shrink-0 pointer-events-none select-none ${className}`}
        style={{
          width: size,
          height: size,
        }}
      >
        {animated ? (
          <SvgaPlayerBox
            svgaUrl={tier.svgaUrl}
            fallbackImage={tier.previewUrl}
            alt={tier.name}
            loops={0}
            className="w-full h-full"
          />
        ) : (
          <img
            src={tier.previewUrl}
            alt={tier.name}
            className="w-full h-full object-contain pointer-events-none select-none"
            referrerPolicy="no-referrer"
          />
        )}
      </div>
    );
  }
);

RocketSvgArtwork.displayName = 'RocketSvgArtwork';

/**
 * App Coins Pack Artwork (replaces old diamonds packs) using CoinEmblem3D.
 */
export const RocketCoinsPackVisual: React.FC<{ count: 2 | 3; size?: number }> = React.memo(
  ({ count, size = 48 }) => {
    const coinPx = Math.round(size * (count === 3 ? 0.56 : 0.62));
    return (
      <div
        className="relative flex items-center justify-center pointer-events-none select-none"
        style={{ width: size, height: size }}
      >
        {count === 3 ? (
          <>
            <div
              className="absolute bottom-0.5 right-0.5 drop-shadow-[0_2px_6px_rgba(245,158,11,0.55)]"
              style={{ width: coinPx, height: coinPx }}
            >
              <CoinEmblem3D className="w-full h-full" />
            </div>
            <div
              className="absolute bottom-0.5 left-0.5 drop-shadow-[0_2px_6px_rgba(245,158,11,0.55)]"
              style={{ width: coinPx, height: coinPx }}
            >
              <CoinEmblem3D className="w-full h-full" />
            </div>
            <div
              className="relative -translate-y-1.5 z-10 drop-shadow-[0_4px_10px_rgba(253,224,71,0.75)]"
              style={{ width: coinPx + 4, height: coinPx + 4 }}
            >
              <CoinEmblem3D className="w-full h-full" />
            </div>
          </>
        ) : (
          <>
            <div
              className="absolute bottom-1 right-1 drop-shadow-[0_2px_6px_rgba(245,158,11,0.55)]"
              style={{ width: coinPx, height: coinPx }}
            >
              <CoinEmblem3D className="w-full h-full" />
            </div>
            <div
              className="relative -translate-x-1.5 -translate-y-1 z-10 drop-shadow-[0_3px_8px_rgba(253,224,71,0.7)]"
              style={{ width: coinPx + 2, height: coinPx + 2 }}
            >
              <CoinEmblem3D className="w-full h-full" />
            </div>
          </>
        )}
      </div>
    );
  }
);

RocketCoinsPackVisual.displayName = 'RocketCoinsPackVisual';
