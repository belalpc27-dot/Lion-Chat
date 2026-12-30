import React, { useId, useState } from 'react';
import { Heart, User as UserIcon } from 'lucide-react';
import type { RelationshipType } from '../types';
import { SvgaPlayerBox } from './SvgaPlayerBox.tsx';

export const RELATIONSHIP_RING_SVGA_MAP: Record<
  RelationshipType,
  {
    ringUrl: string;
    celebrationUrl: string;
  }
> = {
  cp: {
    ringUrl: '/svga/relationships/cp_ring_diamond.svga',
    celebrationUrl: '/svga/relationships/cp_ring_proposal.svga',
  },
  bestie: {
    ringUrl: '/svga/relationships/bestie_badge_crest.svga',
    celebrationUrl: '/svga/relationships/bestie_badge_crest.svga',
  },
  sisterhood: {
    ringUrl: '/svga/relationships/brotherhood_badge_crest.svga',
    celebrationUrl: '/svga/relationships/brotherhood_badge_crest.svga',
  },
};

export const RELATIONSHIP_PERK_SVGA_MAP = {
  ring: '/svga/relationships/cp_ring_diamond.svga',
  avatarFrame: '/svga/relationships/cp_avatar_frame.svga',
  nameplate: '/svga/relationships/cp_banner_plate.svga',
  medal: '/svga/relationships/cp_sweetheart_medal.webp',
  medalImg: '/svga/relationships/cp_sweetheart_medal.webp',
  devotionMedalImg: '/svga/relationships/cp_devotion_medal.webp',
  eternalMedalImg: '/svga/relationships/cp_eternal_medal.webp',
  crestMedalImg: '/svga/relationships/cp_crest_medal.webp',
  seatHeartMedalImg: '/svga/relationships/cp_seat_heart_medal.webp',
  cupidAura: '/svga/relationships/cp_cupid_main.svga',
};

export interface RingCatalogOption {
  id: string;
  title: string;
  subtitle: string;
  badgeText: string;
  svgaUrl: string;
}

export const RING_CATALOG_BY_TYPE: Record<RelationshipType, RingCatalogOption[]> = {
  cp: [
    {
      id: 'cp_golden_star',
      title: 'Golden Star',
      subtitle: 'نجم ذهبي',
      badgeText: 'فاخر ✨',
      svgaUrl: '/svga/relationships/cp_ring_luxury.svga',
    },
    {
      id: 'cp_rose_ring',
      title: 'Rose Ring',
      subtitle: 'خاتم الوردة',
      badgeText: 'رومانسي 🌸',
      svgaUrl: '/svga/relationships/cp_ring_rose.svga',
    },
    {
      id: 'cp_diamond_ring',
      title: 'Diamond Ring',
      subtitle: 'خاتم الألماس',
      badgeText: 'ألماس 💎',
      svgaUrl: '/svga/relationships/cp_ring_diamond.svga',
    },
  ],
  bestie: [
    {
      id: 'bestie_sapphire',
      title: 'Sapphire Crest',
      subtitle: 'شارة الصداقة',
      badgeText: 'صداقة 💙',
      svgaUrl: '/svga/relationships/bestie_badge_crest.svga',
    },
    {
      id: 'bestie_rose',
      title: 'Rose Wing',
      subtitle: 'وردة الرفقة',
      badgeText: 'وفاء 🌸',
      svgaUrl: '/svga/relationships/cp_ring_rose.svga',
    },
    {
      id: 'bestie_diamond',
      title: 'Diamond Trust',
      subtitle: 'ألماس الثقة',
      badgeText: 'نقاء 💎',
      svgaUrl: '/svga/relationships/cp_ring_diamond.svga',
    },
  ],
  sisterhood: [
    {
      id: 'bro_royal',
      title: 'Amethyst Crest',
      subtitle: 'شارة الأخوة',
      badgeText: 'أخوة 👑',
      svgaUrl: '/svga/relationships/brotherhood_badge_crest.svga',
    },
    {
      id: 'bro_golden',
      title: 'Golden Oath',
      subtitle: 'عهد ذهبي',
      badgeText: 'عزوة ✨',
      svgaUrl: '/svga/relationships/cp_ring_luxury.svga',
    },
    {
      id: 'bro_diamond',
      title: 'Diamond Pact',
      subtitle: 'ميثاق الألماس',
      badgeText: 'سند 💎',
      svgaUrl: '/svga/relationships/cp_ring_diamond.svga',
    },
  ],
};

export const RELATIONSHIP_ENVELOPE_SVGA_URL = '/svga/relationships/invite_envelope.svga';
export const RELATIONSHIP_ENVELOPE_REVEAL_SVGA_URL = '/svga/relationships/invite_envelope_castle.svga';

interface CpGenderFramedAvatarProps {
  src?: string;
  name?: string;
  gender?: 'ذكر' | 'أنثى' | string;
  size?: number;
  isEmptySlot?: boolean;
  className?: string;
}

/**
 * Clean, text-free CP avatar frame:
 * - Male ('ذكر'): Sapphire & Ice Blue filigree CP frame
 * - Female ('أنثى'): Rose & Blush Pink filigree CP frame
 * Zero text/letters/numbers anywhere on the frame.
 */
export const CpGenderFramedAvatar: React.FC<CpGenderFramedAvatarProps> = ({
  src,
  name = '',
  gender,
  size = 64,
  isEmptySlot = false,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const [imgErr, setImgErr] = useState(false);
  const isFemale = gender === 'أنثى';

  const frameBox = Math.round(size * 1.48);

  return (
    <div
      style={{ width: frameBox, height: frameBox }}
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${className}`}
    >
      <div
        aria-hidden="true"
        className="absolute inset-2 rounded-full pointer-events-none opacity-65 blur-md"
        style={{
          background: isFemale
            ? 'radial-gradient(circle, rgba(244,114,182,0.48) 0%, rgba(236,72,153,0.16) 58%, transparent 75%)'
            : 'radial-gradient(circle, rgba(56,189,248,0.48) 0%, rgba(37,99,235,0.16) 58%, transparent 75%)',
        }}
      />

      <div
        style={{ width: size, height: size }}
        className={`relative z-10 rounded-full overflow-hidden flex items-center justify-center shrink-0 ${
          isEmptySlot
            ? isFemale
              ? 'bg-rose-950/55 border-2 border-dashed border-pink-300/80'
              : 'bg-slate-900/60 border-2 border-dashed border-sky-300/80'
            : isFemale
            ? 'bg-rose-950 border-2 border-pink-200/90 shadow-md'
            : 'bg-slate-900 border-2 border-sky-200/90 shadow-md'
        }`}
      >
        {isEmptySlot ? (
          <Heart
            size={Math.round(size * 0.36)}
            className={isFemale ? 'text-pink-200' : 'text-sky-200'}
          />
        ) : src && !imgErr ? (
          <img
            src={src}
            alt={name}
            referrerPolicy="no-referrer"
            onError={() => setImgErr(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <UserIcon
            size={Math.round(size * 0.44)}
            className={isFemale ? 'text-pink-200' : 'text-sky-200'}
          />
        )}
      </div>

      <svg
        viewBox="0 0 140 140"
        fill="none"
        aria-hidden="true"
        className="absolute inset-0 w-full h-full pointer-events-none z-20"
      >
        <defs>
          <linearGradient id={`ring-${uid}`} x1="0" y1="0" x2="140" y2="140" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={isFemale ? '#FDF2F8' : '#F0F9FF'} />
            <stop offset="35%" stopColor={isFemale ? '#F472B6' : '#38BDF8'} />
            <stop offset="70%" stopColor={isFemale ? '#DB2777' : '#2563EB'} />
            <stop offset="100%" stopColor={isFemale ? '#FDE68A' : '#BAE6FD'} />
          </linearGradient>

          <linearGradient id={`wing-${uid}`} x1="0" y1="20" x2="140" y2="120" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={isFemale ? '#FBCFE8' : '#BAE6FD'} />
            <stop offset="50%" stopColor={isFemale ? '#EC4899' : '#0EA5E9'} />
            <stop offset="100%" stopColor={isFemale ? '#BE185D' : '#1D4ED8'} />
          </linearGradient>

          <radialGradient id={`gem-${uid}`} cx="38%" cy="32%" r="68%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="40%" stopColor={isFemale ? '#F9A8D4' : '#7DD3FC'} />
            <stop offset="100%" stopColor={isFemale ? '#BE185D' : '#1E40AF'} />
          </radialGradient>
        </defs>

        <circle
          cx="70"
          cy="70"
          r="53"
          stroke={`url(#ring-${uid})`}
          strokeWidth="1.4"
          strokeDasharray="3 3"
          opacity="0.72"
        />

        <circle
          cx="70"
          cy="70"
          r="48.5"
          stroke={`url(#ring-${uid})`}
          strokeWidth="3.2"
        />
        <circle
          cx="70"
          cy="70"
          r="45.2"
          stroke={isFemale ? '#FFF1F2' : '#E0F2FE'}
          strokeWidth="0.9"
          opacity="0.85"
        />

        <path
          d="M22 66 C10 56, 7 42, 16 33 C17 44, 22 50, 29 53 C21 48, 17 38, 22 27 C25 38, 30 45, 37 48"
          stroke={`url(#wing-${uid})`}
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <path
          d="M23 76 C12 78, 9 90, 17 98 C20 90, 24 85, 30 84"
          stroke={`url(#wing-${uid})`}
          strokeWidth="2"
          strokeLinecap="round"
          fill="none"
        />

        <path
          d="M118 66 C130 56, 133 42, 124 33 C123 44, 118 50, 111 53 C119 48, 123 38, 118 27 C115 38, 110 45, 103 48"
          stroke={`url(#wing-${uid})`}
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <path
          d="M117 76 C128 78, 131 90, 123 98 C120 90, 116 85, 110 84"
          stroke={`url(#wing-${uid})`}
          strokeWidth="2"
          strokeLinecap="round"
          fill="none"
        />

        <path
          d="M70 25.5 C67 21.8, 60.5 21.5, 58.2 26 C56 30.2, 60.5 34.5, 70 40.5 C79.5 34.5, 84 30.2, 81.8 26 C79.5 21.5, 73 21.8, 70 25.5 Z"
          fill={`url(#gem-${uid})`}
          stroke={isFemale ? '#FFF1F2' : '#F0F9FF'}
          strokeWidth="1.2"
          transform="translate(0 -9)"
        />
        <circle cx="53" cy="24" r="2.2" fill={isFemale ? '#FDE68A' : '#BAE6FD'} />
        <circle cx="87" cy="24" r="2.2" fill={isFemale ? '#FDE68A' : '#BAE6FD'} />

        <path
          d="M52 114 Q70 124 88 114"
          stroke={`url(#ring-${uid})`}
          strokeWidth="2.4"
          strokeLinecap="round"
          fill="none"
        />
        <polygon
          points="70,112 75.5,118.5 70,125 64.5,118.5"
          fill={`url(#gem-${uid})`}
          stroke={isFemale ? '#FFF1F2' : '#F0F9FF'}
          strokeWidth="1"
        />

        <path
          d="M27 24 L28.4 27.6 L32 29 L28.4 30.4 L27 34 L25.6 30.4 L22 29 L25.6 27.6 Z"
          fill={isFemale ? '#FDE68A' : '#BAE6FD'}
        />
        <path
          d="M113 106 L114.2 108.8 L117 110 L114.2 111.2 L113 114 L111.8 111.2 L109 110 L111.8 108.8 Z"
          fill={isFemale ? '#FBCFE8' : '#7DD3FC'}
        />
      </svg>
    </div>
  );
};

interface RelationshipRingArtProps {
  variant: RelationshipType;
  svgaUrlOverride?: string;
  size?: number;
  animated?: boolean;
  className?: string;
}

export const RelationshipRingArt: React.FC<RelationshipRingArtProps> = ({
  variant,
  svgaUrlOverride,
  size = 44,
  animated = true,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const normalizedOverride =
    svgaUrlOverride === '/svga/relationships/friendship_ring.svga'
      ? RELATIONSHIP_RING_SVGA_MAP.bestie.ringUrl
      : svgaUrlOverride === '/svga/relationships/power_ring_royal.svga'
      ? RELATIONSHIP_RING_SVGA_MAP.sisterhood.ringUrl
      : svgaUrlOverride;
  const svgaUrl =
    normalizedOverride ||
    RELATIONSHIP_RING_SVGA_MAP[variant]?.ringUrl ||
    RELATIONSHIP_RING_SVGA_MAP.cp.ringUrl;
  const [svgaActive, setSvgaActive] = useState(false);

  const palette =
    variant === 'cp'
      ? {
          bandA: '#FDF2F8',
          bandB: '#F472B6',
          bandC: '#BE185D',
          gemA: '#FFF1F2',
          gemB: '#FB7185',
          gemC: '#9F1239',
        }
      : variant === 'bestie'
      ? {
          bandA: '#F0F9FF',
          bandB: '#38BDF8',
          bandC: '#0F766E',
          gemA: '#ECFEFF',
          gemB: '#2DD4BF',
          gemC: '#0369A1',
        }
      : {
          bandA: '#FEF3C7',
          bandB: '#F59E0B',
          bandC: '#9333EA',
          gemA: '#FAF5FF',
          gemB: '#E879F9',
          gemC: '#7E22CE',
        };

  return (
    <div
      style={{ width: size, height: size }}
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${className}`}
    >
      {(!animated || !svgaActive) && (
        <svg
          width={size}
          height={size}
          viewBox="0 0 64 64"
          fill="none"
          aria-hidden="true"
          className="w-full h-full drop-shadow-sm"
        >
          <defs>
            <linearGradient id={`band-${uid}`} x1="12" y1="22" x2="52" y2="56" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={palette.bandA} />
              <stop offset="45%" stopColor={palette.bandB} />
              <stop offset="100%" stopColor={palette.bandC} />
            </linearGradient>
            <radialGradient id={`stone-${uid}`} cx="36%" cy="30%" r="70%">
              <stop offset="0%" stopColor={palette.gemA} />
              <stop offset="45%" stopColor={palette.gemB} />
              <stop offset="100%" stopColor={palette.gemC} />
            </radialGradient>
          </defs>
          {variant === 'cp' ? (
            <>
              <circle cx="32" cy="38" r="16.5" stroke={`url(#band-${uid})`} strokeWidth="5.8" />
              <circle cx="32" cy="38" r="14.2" stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="1" />
              <path d="M23 23 L27 29 H37 L41 23" stroke={palette.bandA} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              <path
                d="M32 13.5 C29 9.5, 22 9.5, 20.5 14.5 C19 19.2, 24.5 23.5, 32 28 C39.5 23.5, 45 19.2, 43.5 14.5 C42 9.5, 35 9.5, 32 13.5 Z"
                fill={`url(#stone-${uid})`}
                stroke="#FFFFFF"
                strokeWidth="1.2"
              />
            </>
          ) : (
            <>
              <path
                d="M32 8 L50 16 V32 C50 44.5 41.5 52.5 32 56 C22.5 52.5 14 44.5 14 32 V16 L32 8 Z"
                fill={`url(#band-${uid})`}
                stroke="#FFFFFF"
                strokeOpacity="0.75"
                strokeWidth="2"
              />
              <polygon
                points="32,18 41,28 32,42 23,28"
                fill={`url(#stone-${uid})`}
                stroke="#FFFFFF"
                strokeWidth="1.2"
              />
            </>
          )}
        </svg>
      )}
      {animated && (
        <div className="absolute inset-0 w-full h-full pointer-events-none">
          <SvgaPlayerBox
            svgaUrl={svgaUrl}
            loops={0}
            onStarted={() => setSvgaActive(true)}
            className="w-full h-full"
          />
        </div>
      )}
    </div>
  );
};

interface RelationshipEnvelopeArtProps {
  svgaUrl?: string;
  size?: number;
  className?: string;
}

export const RelationshipEnvelopeArt: React.FC<RelationshipEnvelopeArtProps> = ({
  svgaUrl = RELATIONSHIP_ENVELOPE_SVGA_URL,
  size = 84,
  className = '',
}) => {
  return (
    <div
      style={{ width: size, height: size }}
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${className}`}
    >
      <SvgaPlayerBox
        svgaUrl={svgaUrl}
        loops={0}
        className="w-full h-full"
      />
    </div>
  );
};

/**
 * Heart-shaped pink & gold jewel ring box protruding at the top of the Send Ring sheet,
 * cradling the active SVGA ring inside its plush velvet cushion.
 */
export const HeartRingBoxShowcase: React.FC<{
  ringSvgaUrl: string;
  variant: RelationshipType;
}> = ({ ringSvgaUrl, variant }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <div className="relative w-48 h-44 mx-auto flex items-center justify-center select-none pointer-events-none">
      {/* Radiant Heart Glow Aura */}
      <div
        aria-hidden="true"
        className="absolute inset-1 rounded-full blur-2xl opacity-75"
        style={{
          background:
            'radial-gradient(circle, rgba(255,255,255,0.88) 0%, rgba(255,158,214,0.48) 52%, transparent 74%)',
        }}
      />

      {/* Sculpted Open Pink Heart Jewel Box */}
      <svg
        viewBox="0 0 220 200"
        fill="none"
        aria-hidden="true"
        className="w-full h-full drop-shadow-[0_12px_24px_rgba(0,0,0,0.42)]"
      >
        <defs>
          <linearGradient id={`lid-${uid}`} x1="30" y1="16" x2="190" y2="108" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFF0F8" />
            <stop offset="45%" stopColor="#FF9ED8" />
            <stop offset="100%" stopColor="#E14D9F" />
          </linearGradient>
          <linearGradient id={`lidInner-${uid}`} x1="110" y1="22" x2="110" y2="102" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FF72BE" />
            <stop offset="100%" stopColor="#C2267A" />
          </linearGradient>
          <linearGradient id={`base-${uid}`} x1="35" y1="100" x2="185" y2="190" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFD3EC" />
            <stop offset="50%" stopColor="#F566B3" />
            <stop offset="100%" stopColor="#B82173" />
          </linearGradient>
          <linearGradient id={`gold-${uid}`} x1="40" y1="20" x2="180" y2="185" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFBEB" />
            <stop offset="45%" stopColor="#FDE047" />
            <stop offset="100%" stopColor="#D97706" />
          </linearGradient>
          <radialGradient id={`cushion-${uid}`} cx="50%" cy="45%" r="55%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="65%" stopColor="#FFE6F4" />
            <stop offset="100%" stopColor="#F9BBE0" />
          </radialGradient>
        </defs>

        {/* Top Open Heart Lid Shell */}
        <path
          d="M110 34 C96 14, 52 14, 44 46 C37 74, 70 96, 110 112 C150 96, 183 74, 176 46 C168 14, 124 14, 110 34 Z"
          fill={`url(#lid-${uid})`}
          stroke={`url(#gold-${uid})`}
          strokeWidth="3"
        />
        {/* Faceted Pink Lid Interior */}
        <path
          d="M110 42 C98 25, 62 25, 55 50 C49 72, 77 90, 110 104 C143 90, 171 72, 165 50 C158 25, 122 25, 110 42 Z"
          fill={`url(#lidInner-${uid})`}
          stroke="#FFE4F2"
          strokeWidth="1.2"
        />
        {/* Lid Top Heart Clasp */}
        <path
          d="M110 25 C107 20, 99 20, 97 26 C95 31, 102 36, 110 41 C118 36, 125 31, 123 26 C121 20, 113 20, 110 25 Z"
          fill="#FFE4F2"
          stroke={`url(#gold-${uid})`}
          strokeWidth="1.5"
        />

        {/* Lower Box Base */}
        <path
          d="M44 120 L48 150 C54 174, 82 186, 110 194 C138 186, 166 174, 172 150 L176 120 Z"
          fill={`url(#base-${uid})`}
          stroke={`url(#gold-${uid})`}
          strokeWidth="2.5"
        />
        {/* Lower Box Rim */}
        <ellipse
          cx="110"
          cy="122"
          rx="66"
          ry="34"
          fill="#FFEAF6"
          stroke={`url(#gold-${uid})`}
          strokeWidth="2.5"
        />
        {/* Plush Velvet Ring Cushion */}
        <ellipse
          cx="110"
          cy="122"
          rx="54"
          ry="26"
          fill={`url(#cushion-${uid})`}
          stroke="#FBCFE8"
          strokeWidth="1.4"
        />
        <path
          d="M84 123 Q110 132 136 123"
          stroke="#F472B6"
          strokeOpacity="0.45"
          strokeWidth="2"
          strokeLinecap="round"
        />

        {/* Front Gold Heart Clasp + Ribbon Charms */}
        <path
          d="M110 165 C106 160, 97 160, 95 166 C93 172, 101 178, 110 184 C119 178, 127 172, 125 166 C123 160, 114 160, 110 165 Z"
          fill="#FF85C6"
          stroke={`url(#gold-${uid})`}
          strokeWidth="2"
        />
        <circle cx="72" cy="158" r="5" fill="#FF9ED8" stroke={`url(#gold-${uid})`} strokeWidth="1.4" />
        <circle cx="148" cy="158" r="5" fill="#FF9ED8" stroke={`url(#gold-${uid})`} strokeWidth="1.4" />
      </svg>

      {/* Active SVGA Ring Floating Inside the Velvet Cushion */}
      <div className="absolute left-1/2 top-[48%] -translate-x-1/2 -translate-y-1/2 z-20">
        <RelationshipRingArt
          key={ringSvgaUrl}
          variant={variant}
          svgaUrlOverride={ringSvgaUrl}
          size={92}
        />
      </div>
    </div>
  );
};

/**
 * Pure two-joined-hearts glowing SVGA hero stage for "إنشاء CP"
 * (No Cupid boy, no bow, no arrows — only the glowing joined hearts animation).
 */
export const CpCupidHeroBackdrop: React.FC = () => {
  return (
    <div className="relative w-full max-w-[310px] h-[235px] mx-auto flex items-center justify-center select-none pointer-events-none">
      {/* Subtle Ambient Pink Heart Glow */}
      <div
        aria-hidden="true"
        className="absolute inset-4 rounded-full blur-2xl opacity-75"
        style={{
          background:
            'radial-gradient(circle, rgba(255,140,210,0.68) 0%, rgba(244,114,182,0.28) 55%, transparent 78%)',
        }}
      />

      {/* Joined Glowing Pink Hearts SVGA */}
      <div className="relative z-10 w-[290px] h-[230px] flex items-center justify-center">
        <SvgaPlayerBox
          svgaUrl={RELATIONSHIP_PERK_SVGA_MAP.cupidAura}
          alt="قلوب الـ CP"
          loops={0}
          className="w-full h-full"
        />
      </div>
    </div>
  );
};

/**
 * Elegant rose-gold & faceted pink diamond heart CP Medal (zero text, cohesive romantic design).
 */
export const CpSweetheartMedalArt: React.FC<{
  size?: number;
  className?: string;
}> = ({ size = 54, className = '' }) => {
  return (
    <div
      style={{ width: size, height: size }}
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${className}`}
    >
      <div
        aria-hidden="true"
        className="absolute inset-1 rounded-full blur-md opacity-70"
        style={{
          background:
            'radial-gradient(circle, rgba(244,114,182,0.65) 0%, rgba(251,191,36,0.22) 60%, transparent 80%)',
        }}
      />
      <img
        src={RELATIONSHIP_PERK_SVGA_MAP.medalImg}
        alt="ميدالية الـ CP"
        className="relative z-10 w-full h-full object-contain drop-shadow-[0_4px_10px_rgba(219,39,119,0.45)]"
      />
    </div>
  );
};
