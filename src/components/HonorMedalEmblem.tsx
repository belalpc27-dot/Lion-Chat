import React, { useEffect, useId, useState } from 'react';

const HONOR_MEDAL_IMAGE_IDS = new Set([
  'medal_first_step',
  'medal_streak_15',
  'medal_mic_knight',
  'medal_generosity',
  'medal_charisma_star',
  'medal_recharge',
  'medal_level',
  'medal_palace_honor',
]);

export interface HonorMedalEmblemProps {
  medalId: string;
  tierLevel?: number;
  unlocked?: boolean;
  size?: number;
  animated?: boolean;
  className?: string;
}

interface TierPalette {
  rimHighlight: string;
  rimLight: string;
  rimMid: string;
  rimDark: string;
  rimShadow: string;
  coreTop: string;
  coreMid: string;
  coreBottom: string;
  accentLight: string;
  accentMid: string;
  accentDark: string;
  wingHighlight: string;
  wingLight: string;
  wingDark: string;
  ribbonTop: string;
  ribbonBottom: string;
  gemLight: string;
  gemMid: string;
  gemDark: string;
  glow: string;
}

const LOCKED_PALETTE: TierPalette = {
  rimHighlight: '#94A3B8',
  rimLight: '#64748B',
  rimMid: '#334155',
  rimDark: '#1E293B',
  rimShadow: '#090F1E',
  coreTop: '#1E293B',
  coreMid: '#131C31',
  coreBottom: '#090E1C',
  accentLight: '#94A3B8',
  accentMid: '#64748B',
  accentDark: '#334155',
  wingHighlight: '#64748B',
  wingLight: '#475569',
  wingDark: '#1E293B',
  ribbonTop: '#334155',
  ribbonBottom: '#1E293B',
  gemLight: '#94A3B8',
  gemMid: '#475569',
  gemDark: '#1E293B',
  glow: 'rgba(100,116,139,0.16)',
};

function getTierPalette(tierLevel: number, unlocked: boolean): TierPalette {
  if (!unlocked) return LOCKED_PALETTE;
  const lvl = Math.max(1, Math.min(6, Math.floor(tierLevel || 1)));
  switch (lvl) {
    case 1:
      // Sculpted Champagne Bronze & Platinum
      return {
        rimHighlight: '#FFF4E0',
        rimLight: '#F4C992',
        rimMid: '#C88446',
        rimDark: '#7C4518',
        rimShadow: '#3D1E06',
        coreTop: '#1E2D58',
        coreMid: '#111C3D',
        coreBottom: '#080E22',
        accentLight: '#FFFBEB',
        accentMid: '#F59E0B',
        accentDark: '#92400E',
        wingHighlight: '#F8FAFC',
        wingLight: '#CBD5E1',
        wingDark: '#64748B',
        ribbonTop: '#B45309',
        ribbonBottom: '#451A03',
        gemLight: '#BAE6FD',
        gemMid: '#0EA5E9',
        gemDark: '#0369A1',
        glow: 'rgba(217,155,102,0.38)',
      };
    case 2:
      // Royal Sapphire & Gleaming Silver-Gold
      return {
        rimHighlight: '#FFFFFF',
        rimLight: '#BAE6FD',
        rimMid: '#38BDF8',
        rimDark: '#0284C7',
        rimShadow: '#0C4A6E',
        coreTop: '#1E3A8A',
        coreMid: '#112257',
        coreBottom: '#070F2B',
        accentLight: '#FEF9C3',
        accentMid: '#FBBF24',
        accentDark: '#B45309',
        wingHighlight: '#FFFFFF',
        wingLight: '#E0F2FE',
        wingDark: '#0284C7',
        ribbonTop: '#0284C7',
        ribbonBottom: '#082F49',
        gemLight: '#E0F2FE',
        gemMid: '#38BDF8',
        gemDark: '#075985',
        glow: 'rgba(56,189,248,0.46)',
      };
    case 3:
      // 24K Imperial Gold & Crimson Ruby
      return {
        rimHighlight: '#FFFBEB',
        rimLight: '#FEF08A',
        rimMid: '#F59E0B',
        rimDark: '#B45309',
        rimShadow: '#451A03',
        coreTop: '#4C1D95',
        coreMid: '#2E1065',
        coreBottom: '#13052E',
        accentLight: '#FFFFFF',
        accentMid: '#FACC15',
        accentDark: '#B45309',
        wingHighlight: '#FEF9C3',
        wingLight: '#FDE047',
        wingDark: '#B45309',
        ribbonTop: '#E11D48',
        ribbonBottom: '#881337',
        gemLight: '#FFE4E6',
        gemMid: '#F43F5E',
        gemDark: '#9F1239',
        glow: 'rgba(250,204,21,0.52)',
      };
    case 4:
      // Amethyst Imperial & Rose Gold
      return {
        rimHighlight: '#FDF4FF',
        rimLight: '#F0ABFC',
        rimMid: '#A855F7',
        rimDark: '#6B21A8',
        rimShadow: '#3B0764',
        coreTop: '#3B0764',
        coreMid: '#240545',
        coreBottom: '#0F0221',
        accentLight: '#FEF9C3',
        accentMid: '#FBBF24',
        accentDark: '#92400E',
        wingHighlight: '#FAF5FF',
        wingLight: '#E9D5FF',
        wingDark: '#7E22CE',
        ribbonTop: '#9333EA',
        ribbonBottom: '#4C1D95',
        gemLight: '#FAE8FF',
        gemMid: '#E879F9',
        gemDark: '#86198F',
        glow: 'rgba(192,132,252,0.52)',
      };
    case 5:
      // Sovereign Emerald & Crown Gold
      return {
        rimHighlight: '#FFFBEB',
        rimLight: '#FDE047',
        rimMid: '#D97706',
        rimDark: '#78350F',
        rimShadow: '#451A03',
        coreTop: '#065F46',
        coreMid: '#064E3B',
        coreBottom: '#022C22',
        accentLight: '#ECFDF5',
        accentMid: '#10B981',
        accentDark: '#047857',
        wingHighlight: '#FEF9C3',
        wingLight: '#FDE047',
        wingDark: '#059669',
        ribbonTop: '#059669',
        ribbonBottom: '#064E3B',
        gemLight: '#D1FAE5',
        gemMid: '#34D399',
        gemDark: '#065F46',
        glow: 'rgba(16,185,129,0.52)',
      };
    case 6:
    default:
      // Mythic Solar Diamond & Crimson-Gold
      return {
        rimHighlight: '#FFFFFF',
        rimLight: '#FEF08A',
        rimMid: '#F59E0B',
        rimDark: '#9A3412',
        rimShadow: '#431407',
        coreTop: '#7F1D1D',
        coreMid: '#450A0A',
        coreBottom: '#1C0312',
        accentLight: '#FFFBEB',
        accentMid: '#FDE047',
        accentDark: '#D97706',
        wingHighlight: '#FFFFFF',
        wingLight: '#FEF08A',
        wingDark: '#E11D48',
        ribbonTop: '#E11D48',
        ribbonBottom: '#7F1D1D',
        gemLight: '#E0F2FE',
        gemMid: '#38BDF8',
        gemDark: '#0369A1',
        glow: 'rgba(251,191,36,0.62)',
      };
  }
}

export const HonorMedalEmblem: React.FC<HonorMedalEmblemProps> = React.memo(
  ({
    medalId,
    tierLevel = 1,
    unlocked = true,
    size = 84,
    animated = false,
    className = '',
  }) => {
    const rawUid = useId();
    const uid = rawUid.replace(/:/g, '');
    const safeTier = unlocked ? Math.max(1, Math.min(6, Math.floor(tierLevel || 1))) : 1;
    const clampedImageTier = Math.max(1, Math.min(3, Math.floor(tierLevel || 1)));
    const hasCustomArtwork = HONOR_MEDAL_IMAGE_IDS.has(medalId);
    const artworkSrc = hasCustomArtwork ? `/medals/honor/${medalId}_lv${clampedImageTier}.webp` : null;
    const [imgFailed, setImgFailed] = useState(false);

    useEffect(() => {
      setImgFailed(false);
    }, [artworkSrc]);

    if (artworkSrc && !imgFailed) {
      const shadowColor =
        clampedImageTier >= 3
          ? 'rgba(250,204,21,0.52)'
          : clampedImageTier === 2
          ? 'rgba(245,158,11,0.42)'
          : 'rgba(217,119,6,0.34)';
      const unlockedFilter =
        size <= 24
          ? 'drop-shadow(0 1px 2px rgba(2,6,23,0.48))'
          : `drop-shadow(0 ${Math.max(3, Math.round(size * 0.06))}px ${Math.max(
              5,
              Math.round(size * 0.14)
            )}px ${shadowColor})`;
      const lockedFilter =
        'grayscale(1) brightness(0.55) contrast(1.08) opacity(0.76) drop-shadow(0 2px 5px rgba(2,6,23,0.55))';

      return (
        <div
          className={`relative inline-flex items-center justify-center shrink-0 select-none ${
            animated && unlocked ? 'medal-emblem-float' : ''
          } ${className}`}
          style={{
            width: size,
            height: size,
          }}
        >
          <img
            src={artworkSrc}
            alt=""
            aria-hidden="true"
            draggable={false}
            decoding="async"
            loading={size >= 140 ? 'eager' : 'lazy'}
            onError={() => setImgFailed(true)}
            className="w-full h-full object-contain select-none pointer-events-none"
            style={{
              filter: unlocked ? unlockedFilter : lockedFilter,
            }}
          />
        </div>
      );
    }

    const pal = getTierPalette(safeTier, unlocked);
    const showWings = unlocked && safeTier >= 2;
    const showDoubleWings = unlocked && safeTier >= 4;
    const showLaurels = unlocked && safeTier >= 2;
    const showCrown = unlocked && safeTier >= 3;
    const showHalo = unlocked && safeTier >= 5;
    const showRays = unlocked && safeTier >= 6;

    const rimGradId = `${uid}-rim`;
    const rimBevelId = `${uid}-bevel`;
    const coreGradId = `${uid}-core`;
    const accentGradId = `${uid}-acc`;
    const wingGradId = `${uid}-wing`;
    const ribbonGradId = `${uid}-rib`;
    const gemGradId = `${uid}-gem`;
    const sheenClipId = `${uid}-clip`;

    const isShieldFrame = medalId === 'medal_level' || medalId === 'medal_palace_honor';
    const isOctagonFrame = medalId === 'medal_recharge' || medalId === 'medal_generosity';

    const renderCenterSymbol = () => {
      switch (medalId) {
        // 1. Streak / Continuous Activity: RoyalJeweled Torch + Triple Flame
        case 'medal_streak_15':
          return (
            <g>
              {/* Warm Inner Glow Aura */}
              {unlocked && (
                <circle cx="64" cy="54" r="20" fill={pal.accentMid} opacity="0.16" />
              )}
              {/* Torch Handle */}
              <path
                d="M59 64 H69 L66.5 80 H61.5 Z"
                fill={`url(#${rimGradId})`}
                stroke={pal.rimShadow}
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              {/* Torch Cup */}
              <path
                d="M53 58 H75 L70 65 H58 Z"
                fill={`url(#${accentGradId})`}
                stroke={pal.rimHighlight}
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              {/* Outer Sculpted Flame */}
              <path
                d="M64 29 C67 39 76 44 76 52 C76 58 71 61 64 61 C57 61 52 57 52 51 C52 45 56 41 58 36 C60 40 62 39 64 29 Z"
                fill={`url(#${accentGradId})`}
                stroke={pal.rimHighlight}
                strokeWidth="1.3"
                strokeLinejoin="round"
              />
              {/* Inner White-Gold Core Flame */}
              <path
                d="M64 41 C66 47 70 50 70 55 C70 58 67.5 60 64 60 C60.5 60 58 58 58 55 C58 50 62 47 64 41 Z"
                fill={unlocked ? '#FFFBEB' : '#94A3B8'}
                opacity={unlocked ? 0.96 : 0.7}
              />
              {/* Rising Ember Sparks */}
              <circle cx="48" cy="44" r="1.8" fill={pal.rimHighlight} opacity="0.85" />
              <circle cx="80" cy="43" r="1.8" fill={pal.rimHighlight} opacity="0.85" />
              <circle cx="64" cy="24" r="1.6" fill={pal.gemLight} opacity="0.9" />
            </g>
          );

        // 2. Cumulative Presence / Active Days: Royal Chronometer Compass
        case 'medal_first_step':
          return (
            <g>
              {/* Compass Cardinal Stars Behind Dial */}
              <path
                d="M64 31 L67 42 L78 44 L69 51 L71 62 L64 56 L57 62 L59 51 L50 44 L61 42 Z"
                fill={pal.rimLight}
                opacity="0.22"
              />
              {/* Outer Gold Dial Ring */}
              <circle
                cx="64"
                cy="57"
                r="19"
                fill={pal.coreBottom}
                stroke={`url(#${rimGradId})`}
                strokeWidth="3.2"
              />
              <circle
                cx="64"
                cy="57"
                r="15"
                fill="none"
                stroke={pal.rimHighlight}
                strokeWidth="1"
                strokeDasharray="2 3"
                opacity="0.7"
              />
              {/* Cardinal Jewel Ticks */}
              <circle cx="64" cy="40" r="1.8" fill={pal.gemLight} />
              <circle cx="64" cy="74" r="1.8" fill={pal.rimLight} />
              <circle cx="47" cy="57" r="1.8" fill={pal.rimLight} />
              <circle cx="81" cy="57" r="1.8" fill={pal.rimLight} />
              {/* Clock Hands */}
              <path
                d="M64 46 V57 L73 62"
                fill="none"
                stroke={pal.rimHighlight}
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Center Ruby/Sapphire Cap */}
              <circle
                cx="64"
                cy="57"
                r="3.4"
                fill={`url(#${gemGradId})`}
                stroke={pal.rimHighlight}
                strokeWidth="1"
              />
            </g>
          );

        // 3. Charisma Star: Faceted 8-Ray Idol Star + Brilliant Heart Gem
        case 'medal_charisma_star':
          return (
            <g>
              {/* Back Diagonal Star Rays */}
              <path
                d="M64 32 L68 48 L84 52 L68 56 L64 72 L60 56 L44 52 L60 48 Z"
                fill={pal.rimHighlight}
                opacity="0.34"
              />
              {/* Sculpted Primary 5-Point Gold Star */}
              <path
                d="M64 33 L71 48.2 L87.5 50.4 L75.4 61.8 L78.5 78.2 L64 70.2 L49.5 78.2 L52.6 61.8 L40.5 50.4 L57 48.2 Z"
                fill={`url(#${accentGradId})`}
                stroke={pal.rimHighlight}
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              {/* Star Inner Facet Lines */}
              <path
                d="M64 33 L64 56 M87.5 50.4 L64 56 M40.5 50.4 L64 56 M78.5 78.2 L64 56 M49.5 78.2 L64 56"
                stroke={pal.rimDark}
                strokeWidth="0.9"
                opacity="0.45"
              />
              {/* Heart Crystal Cabochon Center */}
              <path
                d="M64 65.5 C64 65.5 55.2 59.8 55.2 54.4 C55.2 51.3 57.6 49.2 60.4 49.2 C62.1 49.2 63.3 50.1 64 51.4 C64.7 50.1 65.9 49.2 67.6 49.2 C70.4 49.2 72.8 51.3 72.8 54.4 C72.8 59.8 64 65.5 64 65.5 Z"
                fill={`url(#${gemGradId})`}
                stroke="#FFFFFF"
                strokeWidth="1.2"
              />
            </g>
          );

        // 4. Recharge / Wealth: Stacked Imperial Coins + Brilliant Diamond
        case 'medal_recharge':
          return (
            <g>
              {/* Back Gold Coin */}
              <circle
                cx="53"
                cy="62"
                r="14"
                fill={`url(#${rimGradId})`}
                stroke={pal.rimShadow}
                strokeWidth="1.4"
              />
              <circle
                cx="53"
                cy="62"
                r="10.5"
                fill="none"
                stroke={pal.rimHighlight}
                strokeWidth="0.9"
                opacity="0.6"
              />
              {/* Front Primary Gold Coin */}
              <circle
                cx="68"
                cy="57"
                r="16.5"
                fill={`url(#${accentGradId})`}
                stroke={pal.rimHighlight}
                strokeWidth="1.8"
              />
              <circle
                cx="68"
                cy="57"
                r="12.5"
                fill="none"
                stroke={pal.rimDark}
                strokeWidth="1.1"
                strokeDasharray="2.5 2"
                opacity="0.65"
              />
              {/* Faceted Brilliant Crown Diamond */}
              <polygon
                points="68,45 77,53 74,59 68,69 62,59 59,53"
                fill={`url(#${gemGradId})`}
                stroke="#FFFFFF"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              <polyline
                points="59,53 77,53 68,69 64,53 68,45 72,53 68,69"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="0.8"
                opacity="0.7"
              />
              {/* Corner Shimmer Sparkle */}
              <path
                d="M46 40 L47.8 44.2 L52 46 L47.8 47.8 L46 52 L44.2 47.8 L40 46 L44.2 44.2 Z"
                fill={pal.rimHighlight}
              />
            </g>
          );

        // 5. Level Progression Lv: Heroic Triple-Chevron Rank Shield + Star Apex
        case 'medal_level':
          return (
            <g>
              {/* Inner Beveled Shield */}
              <path
                d="M46 41 L64 35 L82 41 V61 C82 72 64 82 64 82 C64 82 46 72 46 61 Z"
                fill={pal.coreBottom}
                stroke={`url(#${rimGradId})`}
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              {/* Ascending Triple Chevrons */}
              <path
                d="M52 52 L64 43 L76 52"
                fill="none"
                stroke={pal.rimHighlight}
                strokeWidth="3.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M52 61 L64 52 L76 61"
                fill="none"
                stroke={`url(#${accentGradId})`}
                strokeWidth="3.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M54 70 L64 62 L74 70"
                fill="none"
                stroke={pal.gemLight}
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          );

        // 6. Generosity / Gift Giving: Royal Ribbon Gift Chest & Heart Seal
        case 'medal_generosity':
          return (
            <g>
              {/* Left & Right Sculpted Ribbon Bow Loops */}
              <path
                d="M64 45 C56 35 45 37 48 44 C50 48 58 47 64 45 Z"
                fill={`url(#${gemGradId})`}
                stroke={pal.rimHighlight}
                strokeWidth="1.3"
              />
              <path
                d="M64 45 C72 35 83 37 80 44 C78 48 70 47 64 45 Z"
                fill={`url(#${gemGradId})`}
                stroke={pal.rimHighlight}
                strokeWidth="1.3"
              />
              {/* Gift Box Lid */}
              <rect
                x="43"
                y="46"
                width="42"
                height="9.5"
                rx="3"
                fill={`url(#${accentGradId})`}
                stroke={pal.rimHighlight}
                strokeWidth="1.4"
              />
              {/* Gift Box Body */}
              <rect
                x="46"
                y="55.5"
                width="36"
                height="24.5"
                rx="3.5"
                fill={`url(#${rimGradId})`}
                stroke={pal.rimShadow}
                strokeWidth="1.4"
              />
              {/* Vertical Satin Ribbon */}
              <rect x="60.5" y="46" width="7" height="34" fill={`url(#${gemGradId})`} />
              {/* Gold Heart Center Clasp */}
              <path
                d="M64 70 C64 70 57.5 65.5 57.5 61.5 C57.5 59.2 59.3 57.6 61.4 57.6 C62.7 57.6 63.5 58.3 64 59.3 C64.5 58.3 65.3 57.6 66.6 57.6 C68.7 57.6 70.5 59.2 70.5 61.5 C70.5 65.5 64 70 64 70 Z"
                fill={pal.rimHighlight}
                stroke={pal.rimDark}
                strokeWidth="0.9"
              />
            </g>
          );

        // 7. Mic Knight & Popularity: Luxury Broadcast Microphone + Soundwaves
        case 'medal_mic_knight':
          return (
            <g>
              {/* Dual Acoustic Soundwave Arcs */}
              <path
                d="M46 45 C41 51 41 61 46 67"
                fill="none"
                stroke={pal.gemLight}
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <path
                d="M41 49 C38 53 38 59 41 63"
                fill="none"
                stroke={pal.gemMid}
                strokeWidth="1.8"
                strokeLinecap="round"
                opacity="0.7"
              />
              <path
                d="M82 45 C87 51 87 61 82 67"
                fill="none"
                stroke={pal.gemLight}
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <path
                d="M87 49 C90 53 90 59 87 63"
                fill="none"
                stroke={pal.gemMid}
                strokeWidth="1.8"
                strokeLinecap="round"
                opacity="0.7"
              />
              {/* Luxury Gold Mic Head */}
              <rect
                x="55"
                y="34"
                width="18"
                height="28"
                rx="9"
                fill={`url(#${accentGradId})`}
                stroke={pal.rimHighlight}
                strokeWidth="1.6"
              />
              {/* Mic Grille Details */}
              <line x1="58" y1="42" x2="70" y2="42" stroke={pal.rimShadow} strokeWidth="1.6" strokeLinecap="round" />
              <line x1="57.5" y1="47.5" x2="70.5" y2="47.5" stroke={pal.rimShadow} strokeWidth="1.6" strokeLinecap="round" />
              <line x1="58" y1="53" x2="70" y2="53" stroke={pal.rimShadow} strokeWidth="1.6" strokeLinecap="round" />
              {/* Ornate Stand Cradle */}
              <path
                d="M50 54 C50 64 56 70 64 70 C72 70 78 64 78 54"
                fill="none"
                stroke={pal.rimHighlight}
                strokeWidth="2.8"
                strokeLinecap="round"
              />
              <line x1="64" y1="70" x2="64" y2="79" stroke={pal.rimHighlight} strokeWidth="3" strokeLinecap="round" />
              <path
                d="M54 79 H74"
                stroke={`url(#${rimGradId})`}
                strokeWidth="3.2"
                strokeLinecap="round"
              />
            </g>
          );

        // 8. Palace & Family Honor: Imperial 5-Spire Crown + Three Pillar Gems
        case 'medal_palace_honor':
        default:
          return (
            <g>
              {/* Velvet Dome Inside Crown */}
              <path
                d="M46 58 C46 46 54 41 64 41 C74 41 82 46 82 58 Z"
                fill={`url(#${ribbonGradId})`}
              />
              {/* 5-Point Imperial Gold Crown */}
              <path
                d="M42 60 L39 40 L51 49 L64 34 L77 49 L89 40 L86 60 Z"
                fill={`url(#${accentGradId})`}
                stroke={pal.rimHighlight}
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              {/* Spire Pearls */}
              <circle cx="39" cy="39" r="2.2" fill={pal.rimHighlight} />
              <circle cx="64" cy="33" r="2.8" fill={pal.gemLight} stroke={pal.rimHighlight} strokeWidth="0.9" />
              <circle cx="89" cy="39" r="2.2" fill={pal.rimHighlight} />
              {/* Jeweled Crown Band */}
              <rect
                x="43"
                y="59"
                width="42"
                height="7"
                rx="2.5"
                fill={`url(#${rimGradId})`}
                stroke={pal.rimHighlight}
                strokeWidth="1.1"
              />
              {/* Three Pillar Diamonds (Family · Room · VIP) */}
              <polygon points="50,70 54.5,74.5 50,79 45.5,74.5" fill={`url(#${gemGradId})`} stroke="#FFFFFF" strokeWidth="0.9" />
              <polygon points="64,68.5 70,74.5 64,80.5 58,74.5" fill={pal.rimHighlight} stroke={pal.gemMid} strokeWidth="1.1" />
              <polygon points="78,70 82.5,74.5 78,79 73.5,74.5" fill={`url(#${gemGradId})`} stroke="#FFFFFF" strokeWidth="0.9" />
            </g>
          );
      }
    };

    return (
      <div
        className={`relative inline-flex items-center justify-center shrink-0 select-none ${
          animated && unlocked ? 'medal-emblem-float' : ''
        } ${className}`}
        style={{
          width: size,
          height: size,
          filter: unlocked
            ? `drop-shadow(0 ${Math.max(3, Math.round(size * 0.08))}px ${Math.max(
                6,
                Math.round(size * 0.16)
              )}px ${pal.glow})`
            : 'drop-shadow(0 2px 5px rgba(2,6,23,0.55))',
        }}
      >
        <svg
          viewBox="0 0 128 128"
          className="w-full h-full overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={rimGradId} x1="12%" y1="0%" x2="88%" y2="100%">
              <stop offset="0%" stopColor={pal.rimHighlight} />
              <stop offset="28%" stopColor={pal.rimLight} />
              <stop offset="56%" stopColor={pal.rimMid} />
              <stop offset="84%" stopColor={pal.rimDark} />
              <stop offset="100%" stopColor={pal.rimShadow} />
            </linearGradient>

            <linearGradient id={rimBevelId} x1="88%" y1="100%" x2="12%" y2="0%">
              <stop offset="0%" stopColor={pal.rimHighlight} />
              <stop offset="50%" stopColor={pal.rimMid} />
              <stop offset="100%" stopColor={pal.rimShadow} />
            </linearGradient>

            <radialGradient id={coreGradId} cx="42%" cy="32%" r="72%">
              <stop offset="0%" stopColor={pal.coreTop} />
              <stop offset="58%" stopColor={pal.coreMid} />
              <stop offset="100%" stopColor={pal.coreBottom} />
            </radialGradient>

            <linearGradient id={accentGradId} x1="0%" y1="0%" x2="15%" y2="100%">
              <stop offset="0%" stopColor={pal.accentLight} />
              <stop offset="48%" stopColor={pal.accentMid} />
              <stop offset="100%" stopColor={pal.accentDark} />
            </linearGradient>

            <linearGradient id={wingGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={pal.wingHighlight} />
              <stop offset="48%" stopColor={pal.wingLight} />
              <stop offset="100%" stopColor={pal.wingDark} />
            </linearGradient>

            <linearGradient id={ribbonGradId} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={pal.ribbonTop} />
              <stop offset="100%" stopColor={pal.ribbonBottom} />
            </linearGradient>

            <radialGradient id={gemGradId} cx="32%" cy="30%" r="72%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="28%" stopColor={pal.gemLight} />
              <stop offset="68%" stopColor={pal.gemMid} />
              <stop offset="100%" stopColor={pal.gemDark} />
            </radialGradient>

            <clipPath id={sheenClipId}>
              <circle cx="64" cy="58" r="35" />
            </clipPath>
          </defs>

          {/* Tier 6 Mythic Sunburst Rays */}
          {showRays && (
            <g opacity="0.5">
              {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
                <polygon
                  key={deg}
                  points="64,6 66.5,24 61.5,24"
                  fill={pal.rimLight}
                  transform={`rotate(${deg} 64 58)`}
                />
              ))}
            </g>
          )}

          {/* Tier 5+ Celestial Filigree Halo */}
          {showHalo && (
            <g opacity="0.82">
              <circle
                cx="64"
                cy="58"
                r="49"
                fill="none"
                stroke={`url(#${rimGradId})`}
                strokeWidth="1.8"
                strokeDasharray="7 4"
              />
              <circle
                cx="64"
                cy="58"
                r="54"
                fill="none"
                stroke={pal.rimHighlight}
                strokeWidth="0.9"
                opacity="0.48"
              />
            </g>
          )}

          {/* Tier 2+ Sculpted Multi-Layered Imperial Wings */}
          {showWings && (
            <g>
              {/* Left 3-Layer Feathers */}
              <path
                d="M28 52 C11 43 3 27 9 19 C17 28 26 34 36 37 C24 39 20 44 28 52 Z"
                fill={`url(#${wingGradId})`}
                stroke={pal.rimHighlight}
                strokeWidth="1.1"
              />
              <path
                d="M27 61 C12 56 6 44 10 38 C18 44 25 47 34 49 Z"
                fill={`url(#${wingGradId})`}
                stroke={pal.rimDark}
                strokeWidth="0.8"
                opacity="0.94"
              />
              <path
                d="M30 70 C18 68 12 59 16 53 C22 57 28 59 35 61 Z"
                fill={`url(#${wingGradId})`}
                opacity="0.86"
              />
              {/* Right 3-Layer Feathers */}
              <path
                d="M100 52 C117 43 125 27 119 19 C111 28 102 34 92 37 C104 39 108 44 100 52 Z"
                fill={`url(#${wingGradId})`}
                stroke={pal.rimHighlight}
                strokeWidth="1.1"
              />
              <path
                d="M101 61 C116 56 122 44 118 38 C110 44 103 47 94 49 Z"
                fill={`url(#${wingGradId})`}
                stroke={pal.rimDark}
                strokeWidth="0.8"
                opacity="0.94"
              />
              <path
                d="M98 70 C110 68 116 59 112 53 C106 57 100 59 93 61 Z"
                fill={`url(#${wingGradId})`}
                opacity="0.86"
              />
            </g>
          )}

          {/* Tier 4+ Upper Gold-Filigree Shoulder Plumes */}
          {showDoubleWings && (
            <g>
              <path
                d="M35 34 C22 20 23 8 31 8 C35 16 40 23 48 27 Z"
                fill={`url(#${accentGradId})`}
                stroke={pal.rimHighlight}
                strokeWidth="1.1"
              />
              <path
                d="M93 34 C106 20 105 8 97 8 C93 16 88 23 80 27 Z"
                fill={`url(#${accentGradId})`}
                stroke={pal.rimHighlight}
                strokeWidth="1.1"
              />
            </g>
          )}

          {/* Luxury Royal Velvet Ribbon Tail with Gold Trim */}
          <g opacity={unlocked ? 1 : 0.65}>
            <path
              d="M42 84 L33 109 L52 100 L64 115 L76 100 L95 109 L86 84 Z"
              fill={`url(#${ribbonGradId})`}
              stroke={`url(#${rimGradId})`}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path
              d="M46 86 L39 104 M82 86 L89 104"
              stroke={pal.rimHighlight}
              strokeWidth="1"
              opacity="0.55"
            />
          </g>

          {/* Tier 2+ Sculpted Gold Laurel Wreath Under-Arc */}
          {showLaurels && (
            <g opacity="0.95">
              <path
                d="M27 72 C29 88 45 99 64 100 C83 99 99 88 101 72"
                fill="none"
                stroke={`url(#${rimGradId})`}
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              {[
                'M30 78 L23 73 L29 82',
                'M36 86 L29 83 L36 90',
                'M45 93 L38 92 L45 97',
                'M98 78 L105 73 L99 82',
                'M92 86 L99 83 L92 90',
                'M83 93 L90 92 L83 97',
              ].map((d, idx) => (
                <path key={idx} d={d} fill={pal.rimLight} stroke={pal.rimShadow} strokeWidth="0.6" />
              ))}
            </g>
          )}

          {/* Main Sculpted Multi-Bevel Emblem Frame */}
          {isShieldFrame ? (
            <g>
              {/* Outer Chamfered Gold Rim */}
              <path
                d="M24 30 L64 16 L104 30 V63 C104 86 64 103 64 103 C64 103 24 86 24 63 Z"
                fill={`url(#${rimGradId})`}
                stroke={pal.rimHighlight}
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              {/* Inner Counter-Bevel */}
              <path
                d="M29 33 L64 21 L99 33 V62 C99 81 64 96 64 96 C64 96 29 81 29 62 Z"
                fill={`url(#${rimBevelId})`}
              />
              {/* Deep Enamel Core */}
              <path
                d="M34 36 L64 26 L94 36 V61 C94 78 64 91 64 91 C64 91 34 78 34 61 Z"
                fill={`url(#${coreGradId})`}
                stroke={pal.rimShadow}
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
            </g>
          ) : isOctagonFrame ? (
            <g>
              <polygon
                points="44,18 84,18 106,40 106,76 84,98 44,98 22,76 22,40"
                fill={`url(#${rimGradId})`}
                stroke={pal.rimHighlight}
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              <polygon
                points="46,23 82,23 101,42 101,74 82,93 46,93 27,74 27,42"
                fill={`url(#${rimBevelId})`}
              />
              <polygon
                points="49,28 79,28 96,45 96,71 79,88 49,88 32,71 32,45"
                fill={`url(#${coreGradId})`}
                stroke={pal.rimShadow}
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
            </g>
          ) : (
            <g>
              {/* Outer Beveled Medallion Rim */}
              <circle
                cx="64"
                cy="58"
                r="41"
                fill={`url(#${rimGradId})`}
                stroke={pal.rimHighlight}
                strokeWidth="1.5"
              />
              {/* Counter-Beveled Ring */}
              <circle
                cx="64"
                cy="58"
                r="36"
                fill={`url(#${rimBevelId})`}
              />
              {/* Deep Enamel Jewel Core */}
              <circle
                cx="64"
                cy="58"
                r="32"
                fill={`url(#${coreGradId})`}
                stroke={pal.rimShadow}
                strokeWidth="1.6"
              />
              {/* Fine Engraved Filigree Ring */}
              <circle
                cx="64"
                cy="58"
                r="28.5"
                fill="none"
                stroke={pal.rimHighlight}
                strokeWidth="0.9"
                strokeDasharray="2.5 2.5"
                opacity="0.58"
              />
            </g>
          )}

          {/* Cardinal Bezel Gems (Left & Right) */}
          <circle
            cx="28"
            cy="58"
            r="3.2"
            fill={`url(#${gemGradId})`}
            stroke={pal.rimHighlight}
            strokeWidth="1"
          />
          <circle
            cx="100"
            cy="58"
            r="3.2"
            fill={`url(#${gemGradId})`}
            stroke={pal.rimHighlight}
            strokeWidth="1"
          />

          {/* Top Sovereign Crown (Tier 3+) or Jeweled Finial */}
          {showCrown ? (
            <g>
              <path
                d="M47 23 L44 9 L55 16 L64 4 L73 16 L84 9 L81 23 Z"
                fill={`url(#${accentGradId})`}
                stroke={pal.rimHighlight}
                strokeWidth="1.3"
                strokeLinejoin="round"
              />
              <circle cx="44" cy="8.5" r="2" fill={pal.rimHighlight} />
              <circle cx="64" cy="4" r="2.4" fill={pal.gemLight} />
              <circle cx="84" cy="8.5" r="2" fill={pal.rimHighlight} />
              <circle cx="64" cy="17.5" r="3" fill={`url(#${gemGradId})`} stroke="#FFFFFF" strokeWidth="0.8" />
            </g>
          ) : (
            <g>
              <polygon
                points="64,13 69,20 64,27 59,20"
                fill={`url(#${gemGradId})`}
                stroke={pal.rimHighlight}
                strokeWidth="1.2"
              />
            </g>
          )}

          {/* Achievement-Specific Centerpiece */}
          {renderCenterSymbol()}

          {/* Bottom Jeweled Rank Plaque & Stars */}
          <g>
            <rect
              x="44"
              y="88"
              width="40"
              height="13.5"
              rx="6.75"
              fill={pal.coreBottom}
              stroke={`url(#${rimGradId})`}
              strokeWidth="1.8"
            />
            {Array.from({ length: Math.min(6, safeTier) }).map((_, i) => {
              const count = Math.min(6, safeTier);
              const spacing = count >= 6 ? 5 : count >= 5 ? 5.6 : 6.4;
              const startX = 64 - ((count - 1) * spacing) / 2;
              const cx = startX + i * spacing;
              return (
                <circle
                  key={i}
                  cx={cx}
                  cy="94.8"
                  r={count >= 6 ? 1.7 : 2.1}
                  fill={unlocked ? '#FDE047' : '#64748B'}
                />
              );
            })}
          </g>

          {/* Glassy Diagonal Specular Luster */}
          {unlocked && (
            <g clipPath={`url(#${sheenClipId})`} opacity="0.2">
              <polygon points="20,16 48,16 18,96 2,96" fill="#FFFFFF" />
              <polygon points="54,16 62,16 32,96 24,96" fill="#FFFFFF" opacity="0.65" />
            </g>
          )}
        </svg>
      </div>
    );
  }
);

HonorMedalEmblem.displayName = 'HonorMedalEmblem';
