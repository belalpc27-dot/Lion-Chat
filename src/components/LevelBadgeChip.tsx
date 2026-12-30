import React from 'react';
import { getLevelTierMeta } from '../utils/levels.ts';

interface LevelBadgeChipProps {
  level: number;
  kind?: 'wealth' | 'charisma';
  size?: 'xs' | 'sm' | 'md';
  showPrefix?: boolean;
  showTierLabel?: boolean;
  className?: string;
}

/**
 * Wealth Crest SVG (الثروة):
 * Sovereign Coins, Hex Shields, Faceted Diamonds, and Royal Crowns.
 */
const WealthCrestSvg: React.FC<{
  tierIndex: number;
  accentColor: string;
  sizePx: number;
}> = ({ tierIndex, accentColor, sizePx }) => {
  const hasDoubleAura = tierIndex >= 20;

  return (
    <svg
      width={sizePx}
      height={sizePx}
      viewBox="0 0 24 24"
      fill="none"
      className="shrink-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.55)]"
      aria-hidden="true"
    >
      {hasDoubleAura && (
        <circle
          cx="12"
          cy="12"
          r="10.4"
          stroke={accentColor}
          strokeWidth="0.9"
          strokeDasharray="2.2 1.8"
          opacity="0.75"
        />
      )}

      {/* Tier 0–1 (LV 1–19): Royal Coin Medallion */}
      {tierIndex <= 1 && (
        <>
          <circle
            cx="12"
            cy="12"
            r="7.4"
            fill={accentColor}
            fillOpacity="0.95"
            stroke="#FFFFFF"
            strokeWidth="1"
            strokeOpacity="0.7"
          />
          <rect x="10.7" y="7.6" width="2.6" height="8.8" rx="1.2" fill="#FFFFFF" fillOpacity="0.88" />
        </>
      )}

      {/* Tier 2–3 (LV 20–39): Hexagonal Sovereign Shield */}
      {tierIndex >= 2 && tierIndex <= 3 && (
        <>
          <polygon
            points="12,3.6 19.2,7.6 18.2,15.2 12,20.4 5.8,15.2 4.8,7.6"
            fill={accentColor}
            fillOpacity="0.96"
            stroke="#FFFFFF"
            strokeWidth="0.9"
            strokeOpacity="0.75"
          />
          <polygon
            points="12,6.8 15.4,11.6 12,16.8 8.6,11.6"
            fill="#FFFFFF"
            fillOpacity="0.65"
          />
        </>
      )}

      {/* Tier 4–7 (LV 40–79): Brilliant Cut Diamond Gem */}
      {tierIndex >= 4 && tierIndex <= 7 && (
        <>
          <polygon
            points="6.5,4.8 17.5,4.8 20.6,9.8 12,19.8 3.4,9.8"
            fill={accentColor}
            fillOpacity="0.96"
            stroke="#FFFFFF"
            strokeWidth="0.95"
            strokeOpacity="0.8"
          />
          <path
            d="M3.8 9.8H20.2M8.4 4.8L12 19.4L15.6 4.8"
            stroke="#FFFFFF"
            strokeWidth="0.85"
            strokeOpacity="0.75"
          />
        </>
      )}

      {/* Tier 8–14 (LV 80–149): Winged Diamond Shield */}
      {tierIndex >= 8 && tierIndex <= 14 && (
        <>
          <path
            d="M1.8 9.5C4.4 8 6.4 9.2 7.2 11.4C5.4 11.8 3.5 11.2 1.8 9.5ZM22.2 9.5C19.6 8 17.6 9.2 16.8 11.4C18.6 11.8 20.5 11.2 22.2 9.5Z"
            fill={accentColor}
            opacity="0.95"
          />
          <polygon
            points="12,4.2 17.8,8.5 15.8,17.8 12,20.2 8.2,17.8 6.2,8.5"
            fill={accentColor}
            stroke="#FFFFFF"
            strokeWidth="0.9"
            strokeOpacity="0.8"
          />
          <polygon
            points="12,7.2 14.8,11.4 12,16.2 9.2,11.4"
            fill="#FFFFFF"
            fillOpacity="0.72"
          />
        </>
      )}

      {/* Tier 15–19 (LV 150–199): Sovereign Royal Crown + Gem */}
      {tierIndex >= 15 && tierIndex <= 19 && (
        <>
          <path
            d="M4.2 17.4L3 7.6L8.2 11.4L12 5.2L15.8 11.4L21 7.6L19.8 17.4H4.2Z"
            fill={accentColor}
            stroke="#FFFFFF"
            strokeWidth="0.9"
            strokeOpacity="0.82"
          />
          <rect x="5" y="18.2" width="14" height="2.1" rx="1" fill="#FFFFFF" fillOpacity="0.85" />
          <polygon points="12,9.2 14.1,12.5 12,15.6 9.9,12.5" fill="#FFFFFF" fillOpacity="0.82" />
        </>
      )}

      {/* Tier 20–30 (LV 200–300): Imperial Double-Winged Crown */}
      {tierIndex >= 20 && (
        <>
          <path
            d="M1.6 9.2C4.2 7.5 6.4 8.8 7.2 11.4C5.2 11.8 3.2 11.1 1.6 9.2ZM22.4 9.2C19.8 7.5 17.6 8.8 16.8 11.4C18.8 11.8 20.8 11.1 22.4 9.2Z"
            fill={accentColor}
            opacity="0.92"
          />
          <path
            d="M5.4 17.2L4.2 8.4L8.8 11.5L12 5.6L15.2 11.5L19.8 8.4L18.6 17.2H5.4Z"
            fill={accentColor}
            stroke="#FFFFFF"
            strokeWidth="0.95"
          />
          <polygon points="12,9.4 14,12.5 12,15.4 10,12.5" fill="#FFFFFF" />
        </>
      )}
    </svg>
  );
};

/**
 * Charisma Crest SVG (الكاريزما):
 * Radiant Hearts, Starlight Glints, Angelic Wings, and Halo Hearts.
 */
const CharismaCrestSvg: React.FC<{
  tierIndex: number;
  accentColor: string;
  sizePx: number;
}> = ({ tierIndex, accentColor, sizePx }) => {
  const hasHalo = tierIndex >= 20;

  return (
    <svg
      width={sizePx}
      height={sizePx}
      viewBox="0 0 24 24"
      fill="none"
      className="shrink-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)]"
      aria-hidden="true"
    >
      {hasHalo && (
        <ellipse
          cx="12"
          cy="4.2"
          rx="5.4"
          ry="1.5"
          stroke="#FFFFFF"
          strokeWidth="1"
          strokeOpacity="0.88"
        />
      )}

      {/* Angelic Wings for High & Apex Tiers (LV 80+) */}
      {tierIndex >= 8 && (
        <path
          d="M1.5 9.2C4.2 7.6 6.8 8.8 7.6 11.8C5.4 12.2 3.2 11.4 1.5 9.2ZM22.5 9.2C19.8 7.6 17.2 8.8 16.4 11.8C18.6 12.2 20.8 11.4 22.5 9.2Z"
          fill="#FFFFFF"
          fillOpacity="0.86"
        />
      )}

      {/* Tiara / Star Sparkle Top for LV 150–199 */}
      {tierIndex >= 15 && tierIndex <= 19 && (
        <path
          d="M8.5 6.3L10 3.7L12 5.4L14 3.7L15.5 6.3H8.5Z"
          fill="#FFFFFF"
          fillOpacity="0.92"
        />
      )}

      {/* Core Heart Silhouette across all Charisma Tiers */}
      <path
        d={
          tierIndex >= 8
            ? 'M12 19.2C12 19.2 6.2 14.9 6.2 10.6C6.2 8.3 7.9 6.8 9.9 6.8C11 6.8 11.6 7.4 12 8.2C12.4 7.4 13 6.8 14.1 6.8C16.1 6.8 17.8 8.3 17.8 10.6C17.8 14.9 12 19.2 12 19.2Z'
            : 'M12 19.8C12 19.8 4.4 14.5 4.4 9.2C4.4 6.5 6.5 4.6 8.9 4.6C10.4 4.6 11.4 5.4 12 6.5C12.6 5.4 13.6 4.6 15.1 4.6C17.5 4.6 19.6 6.5 19.6 9.2C19.6 14.5 12 19.8 12 19.8Z'
        }
        fill={accentColor}
        stroke="#FFFFFF"
        strokeWidth="0.95"
        strokeOpacity="0.85"
      />

      {/* Glossy Highlight on Lower Tiers (LV 1–19) */}
      {tierIndex <= 1 && (
        <path
          d="M7.4 8.2C7.8 7.3 8.6 6.8 9.6 6.8"
          stroke="#FFFFFF"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeOpacity="0.9"
        />
      )}

      {/* Embedded 4-Point Star Sparkle inside Heart (LV 20+) */}
      {tierIndex >= 2 && (
        <path
          d="M12 9.1L12.7 11.1L14.7 11.8L12.7 12.5L12 14.5L11.3 12.5L9.3 11.8L11.3 11.1L12 9.1Z"
          fill="#FFFFFF"
          fillOpacity="0.92"
        />
      )}

      {/* Flanking Starlight Sparkles (LV 40–79) */}
      {tierIndex >= 4 && tierIndex <= 7 && (
        <>
          <circle cx="4.2" cy="5.2" r="1.15" fill="#FFFFFF" fillOpacity="0.9" />
          <circle cx="19.8" cy="5.2" r="1.15" fill="#FFFFFF" fillOpacity="0.9" />
        </>
      )}
    </svg>
  );
};

export const LevelBadgeChip: React.FC<LevelBadgeChipProps> = ({
  level,
  kind = 'wealth',
  size = 'sm',
  showPrefix = true,
  showTierLabel = false,
  className = '',
}) => {
  const safeLevel = Math.max(1, Math.min(300, Math.floor(Number(level) || 1)));
  const meta = getLevelTierMeta(safeLevel, kind);
  const isWealth = kind === 'wealth';

  const sizeConfig =
    size === 'xs'
      ? {
          wrap: 'h-[18px] px-1.5 text-[9.5px] gap-1',
          icon: 12,
        }
      : size === 'md'
      ? {
          wrap: 'h-6 px-2.5 text-[11px] gap-1.5',
          icon: 16,
        }
      : {
          wrap: 'h-5 px-2 text-[10px] gap-1',
          icon: 14,
        };

  const hasDoubleRim = meta.tierIndex >= 10;
  const isApex = meta.tierIndex === 30;

  // Distinct container silhouettes so Wealth and Charisma never look alike even side by side:
  // Wealth = structured beveled shield-tag (`rounded-[5px]` / `rounded-md`)
  // Charisma = smooth radiant pearl capsule (`rounded-full`)
  const shapeClass = isWealth
    ? size === 'md'
      ? 'rounded-[7px]'
      : 'rounded-[5px]'
    : 'rounded-full';

  return (
    <span
      dir="ltr"
      title={`${isWealth ? 'ثروة' : 'كاريزما'} · ${meta.tierName} · LV.${safeLevel}`}
      style={{
        background: meta.bgGradientCss,
        borderColor: meta.borderColorHex,
        boxShadow: hasDoubleRim
          ? `${meta.glowCss}, inset 0 1px 0 rgba(255,255,255,0.38), inset 0 0 0 1px rgba(255,255,255,0.22)`
          : `${meta.glowCss}, inset 0 1px 0 rgba(255,255,255,0.32)`,
      }}
      className={`relative inline-flex items-center justify-center border font-black text-white tracking-tight shrink-0 leading-none tabular-nums select-none ${shapeClass} ${
        isApex
          ? isWealth
            ? 'ring-1 ring-amber-200/85'
            : 'ring-1 ring-pink-200/85'
          : ''
      } ${sizeConfig.wrap} ${className}`}
    >
      {isWealth ? (
        <WealthCrestSvg
          tierIndex={meta.tierIndex}
          accentColor={meta.accentColorHex}
          sizePx={sizeConfig.icon}
        />
      ) : (
        <CharismaCrestSvg
          tierIndex={meta.tierIndex}
          accentColor={meta.accentColorHex}
          sizePx={sizeConfig.icon}
        />
      )}
      <span>{showPrefix ? `LV.${safeLevel}` : safeLevel}</span>
      {showTierLabel && (
        <span className="opacity-90 font-bold text-[9px] border-l border-white/25 pl-1 ml-0.5">
          {meta.tierName}
        </span>
      )}
    </span>
  );
};
