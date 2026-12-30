import React from 'react';
import { useAppI18n } from '../utils/i18n.tsx';

/** Subtle dark obsidian-bronze damask background overlay matching the luxury Family Palace theme */
export const FamilyDamaskPattern: React.FC<{ idSuffix?: string; className?: string }> = ({
  idSuffix = 'fam',
  className = '',
}) => (
  <svg
    className={`pointer-events-none select-none ${className}`}
    width="100%"
    height="100%"
    aria-hidden="true"
  >
    <defs>
      <pattern
        id={`damask-${idSuffix}`}
        width="56"
        height="56"
        patternUnits="userSpaceOnUse"
      >
        <path
          d="M28 4C32 12 40 16 40 24C40 31 33 36 28 44C23 36 16 31 16 24C16 16 24 12 28 4Z"
          fill="#F59E0B"
          fillOpacity="0.035"
        />
        <path
          d="M28 11C30.5 16 34.5 18.5 34.5 23.5C34.5 28 30.5 31 28 36C25.5 31 21.5 28 21.5 23.5C21.5 18.5 25.5 16 28 11Z"
          stroke="#FDE047"
          strokeOpacity="0.06"
          strokeWidth="0.7"
          fill="none"
        />
        <circle cx="28" cy="24" r="2.1" fill="#FDE047" fillOpacity="0.06" />
        <path
          d="M0 28C6 24 10 20 12 14M56 28C50 24 46 20 44 14M0 28C6 32 10 36 12 42M56 28C50 32 46 36 44 42"
          stroke="#D97706"
          strokeOpacity="0.045"
          strokeWidth="0.8"
          fill="none"
        />
      </pattern>
    </defs>
    <rect width="100%" height="100%" fill={`url(#damask-${idSuffix})`} />
  </svg>
);

/** Carved Islamic 3D Royal Arch Gate with Hanging Sconces & Teal Mist Backdrop */
export const FamilyHeroPalaceArch: React.FC = () => (
  <div className="pointer-events-none select-none absolute inset-0 overflow-hidden" aria-hidden="true">
    {/* Deep bronze sky + radiant teal mist */}
    <div
      className="absolute inset-0"
      style={{
        background:
          'radial-gradient(ellipse 68% 72% at 50% 42%, rgba(20,184,166,0.44) 0%, rgba(13,148,136,0.22) 38%, rgba(26,20,8,0.88) 76%, #171206 100%)',
      }}
    />

    {/* Heavenly overhead light beam */}
    <div
      className="absolute inset-x-0 -top-8 h-48 opacity-80"
      style={{
        background:
          'radial-gradient(ellipse 46% 85% at 50% 0%, rgba(236,253,245,0.45) 0%, rgba(94,234,212,0.18) 45%, transparent 80%)',
      }}
    />

    {/* Architectural Carved Arch & Hanging Sconces */}
    <svg
      viewBox="0 0 430 280"
      preserveAspectRatio="xMidYMin slice"
      className="absolute inset-0 w-full h-full"
      fill="none"
    >
      <defs>
        <linearGradient id="archBronzeStone" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#5C492B" stopOpacity="0.72" />
          <stop offset="55%" stopColor="#3B2E18" stopOpacity="0.82" />
          <stop offset="100%" stopColor="#171206" stopOpacity="0.98" />
        </linearGradient>
        <linearGradient id="archRimGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.75" />
          <stop offset="50%" stopColor="#D97706" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#78350F" stopOpacity="0.4" />
        </linearGradient>
        <pattern id="archLattice" width="22" height="22" patternUnits="userSpaceOnUse">
          <path
            d="M11 1L14 8L21 11L14 14L11 21L8 14L1 11L8 8Z"
            stroke="#FDE68A"
            strokeWidth="0.55"
            strokeOpacity="0.16"
          />
        </pattern>
      </defs>

      {/* Outer carved spandrels left & right */}
      <path
        d="M0 0 H430 V280 H362 V148 C362 84, 294 34, 215 10 C136 34, 68 84, 68 148 V280 H0 Z"
        fill="url(#archBronzeStone)"
      />
      <path
        d="M0 0 H430 V280 H362 V148 C362 84, 294 34, 215 10 C136 34, 68 84, 68 148 V280 H0 Z"
        fill="url(#archLattice)"
      />

      {/* Scalloped inner arch molding */}
      <path
        d="M72 265 V146 C72 86, 136 38, 215 14 C294 38, 358 86, 358 146 V265"
        stroke="url(#archRimGold)"
        strokeWidth="3.5"
      />
      <path
        d="M84 265 V148 C84 94, 144 48, 215 26 C286 48, 346 94, 346 148 V265"
        stroke="#FDE68A"
        strokeOpacity="0.35"
        strokeWidth="1.2"
        strokeDasharray="6 4"
      />

      {/* Left & Right Hanging Palace Lantern Sconces */}
      <g>
        <rect x="61" y="138" width="16" height="4" rx="2" fill="#D97706" opacity="0.8" />
        <path d="M58 142 H80 L76 174 L69 182 L62 174 Z" fill="#452C11" stroke="#FDE047" strokeWidth="1" strokeOpacity="0.55" />
        <ellipse cx="69" cy="158" rx="4.5" ry="9" fill="#FEF08A" opacity="0.55" />
      </g>
      <g>
        <rect x="353" y="138" width="16" height="4" rx="2" fill="#D97706" opacity="0.8" />
        <path d="M350 142 H372 L368 174 L361 182 L354 174 Z" fill="#452C11" stroke="#FDE047" strokeWidth="1" strokeOpacity="0.55" />
        <ellipse cx="361" cy="158" rx="4.5" ry="9" fill="#FEF08A" opacity="0.55" />
      </g>

      {/* Subtle Bottom Fade into Page Canvas */}
      <rect x="0" y="210" width="430" height="70" fill="url(#archFadeBottom)" />
      <defs>
        <linearGradient id="archFadeBottom" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#171206" stopOpacity="0" />
          <stop offset="100%" stopColor="#171206" stopOpacity="1" />
        </linearGradient>
      </defs>
    </svg>
  </div>
);

/** 3D Square Beveled Metallic & Jade Gem Frame wrapping the Family Emblem */
export const FamilyAvatarBevelFrame: React.FC<{
  src: string;
  alt: string;
  sizeClass?: string;
}> = ({ src, alt, sizeClass = 'w-24 h-24' }) => (
  <div className={`relative ${sizeClass} shrink-0 flex items-center justify-center`}>
    {/* Outer 3D Rose-Bronze & Jade-Teal Bevel */}
    <div
      className="absolute inset-0 rounded-2xl p-[4px] shadow-[0_10px_28px_rgba(0,0,0,0.65),0_0_22px_rgba(45,212,191,0.35),inset_0_1px_1px_rgba(255,255,255,0.6)]"
      style={{
        background:
          'linear-gradient(145deg, #FDBA74 0%, #99F6E4 26%, #9F4A3B 58%, #5EEAD4 82%, #7C2D12 100%)',
      }}
    >
      <div className="w-full h-full rounded-[12px] overflow-hidden bg-[#1B1308] border border-white/25 relative">
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      </div>
    </div>

    {/* Top Diamond Jewel */}
    <svg
      viewBox="0 0 40 20"
      className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 w-10 h-5 drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)]"
      fill="none"
    >
      <path d="M4 14 L14 6 L20 2 L26 6 L36 14 L26 17 L20 15 L14 17 Z" fill="#99F6E4" stroke="#7C2D12" strokeWidth="1" />
      <polygon points="20,4 25,10 20,16 15,10" fill="#2DD4BF" stroke="#FFFBEB" strokeWidth="0.9" />
    </svg>

    {/* Side Metallic Wing Accents */}
    <span className="pointer-events-none absolute -left-1.5 top-1/2 -translate-y-1/2 w-2.5 h-8 rounded-full bg-gradient-to-b from-[#99F6E4] via-[#EA580C] to-[#5EEAD4] border border-white/45 shadow-md" />
    <span className="pointer-events-none absolute -right-1.5 top-1/2 -translate-y-1/2 w-2.5 h-8 rounded-full bg-gradient-to-b from-[#99F6E4] via-[#EA580C] to-[#5EEAD4] border border-white/45 shadow-md" />
  </div>
);

/** 3D Family Trophy Shield Crest (LV.1 .. LV.5) */
export const FamilyLevelTrophyShield: React.FC<{ level: number; className?: string }> = ({
  level,
  className = 'w-20 h-20',
}) => (
  <svg viewBox="0 0 110 110" className={className} fill="none" aria-hidden="true">
    <defs>
      <radialGradient id="shieldGlow" cx="50%" cy="46%" r="50%">
        <stop offset="0%" stopColor="#5EEAD4" stopOpacity="0.9" />
        <stop offset="55%" stopColor="#0F766E" stopOpacity="0.85" />
        <stop offset="100%" stopColor="#134E4A" stopOpacity="0.95" />
      </radialGradient>
      <linearGradient id="shieldRim" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#FDE68A" />
        <stop offset="40%" stopColor="#B45309" />
        <stop offset="75%" stopColor="#FCA5A5" />
        <stop offset="100%" stopColor="#78350F" />
      </linearGradient>
      <linearGradient id="cupGold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#FFFBEB" />
        <stop offset="45%" stopColor="#FDBA74" />
        <stop offset="100%" stopColor="#9A3412" />
      </linearGradient>
    </defs>

    {/* Outer Golden Wings */}
    <path d="M16 44 L4 34 L12 52 L6 58 L18 64 Z" fill="#FDBA74" opacity="0.85" />
    <path d="M94 44 L106 34 L98 52 L104 58 L92 64 Z" fill="#FDBA74" opacity="0.85" />

    {/* Crown on top */}
    <path d="M40 20 L46 8 L55 15 L64 8 L70 20 Z" fill="url(#cupGold)" stroke="#FFFBEB" strokeWidth="1" />

    {/* Octagonal Shield */}
    <path
      d="M55 18 L86 30 L88 64 L55 90 L22 64 L24 30 Z"
      fill="url(#shieldGlow)"
      stroke="url(#shieldRim)"
      strokeWidth="4.5"
    />
    <path
      d="M55 24 L80 34 L81 61 L55 83 L29 61 L30 34 Z"
      stroke="#99F6E4"
      strokeOpacity="0.55"
      strokeWidth="1.2"
    />

    {/* Trophy Cup */}
    <path
      d="M42 36 H68 L64 56 C63 62, 58 66, 55 66 C52 66, 47 62, 46 56 Z"
      fill="url(#cupGold)"
      stroke="#FFFBEB"
      strokeWidth="1"
    />
    <path d="M42 40 C35 40, 35 52, 43 52" stroke="#FDE68A" strokeWidth="2.5" strokeLinecap="round" />
    <path d="M68 40 C75 40, 75 52, 67 52" stroke="#FDE68A" strokeWidth="2.5" strokeLinecap="round" />
    <rect x="52" y="65" width="6" height="9" fill="#FDBA74" />
    <rect x="44" y="73" width="22" height="5" rx="2" fill="#9A3412" stroke="#FDE68A" strokeWidth="0.9" />

    {/* LV Ribbon */}
    <path
      d="M22 76 L55 86 L88 76 L83 92 L55 100 L27 92 Z"
      fill="#7C2D12"
      stroke="#FDBA74"
      strokeWidth="1.5"
    />
    <text
      x="55"
      y="93"
      textAnchor="middle"
      fill="#FFFBEB"
      fontSize="12"
      fontWeight="900"
      fontStyle="italic"
    >
      LV.{level}
    </text>
  </svg>
);

/** Crisp 3D Gold Coin Medal */
export const GoldCoinMedal3D: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
    <defs>
      <radialGradient id="coin3dOuter" cx="35%" cy="30%" r="72%">
        <stop offset="0%" stopColor="#FFFBEB" />
        <stop offset="38%" stopColor="#FDE047" />
        <stop offset="78%" stopColor="#D97706" />
        <stop offset="100%" stopColor="#92400E" />
      </radialGradient>
      <radialGradient id="coin3dInner" cx="42%" cy="36%" r="65%">
        <stop offset="0%" stopColor="#FDE047" />
        <stop offset="75%" stopColor="#CA8A04" />
        <stop offset="100%" stopColor="#854D0E" />
      </radialGradient>
    </defs>
    <circle cx="24" cy="24" r="21" fill="url(#coin3dOuter)" stroke="#FFFBEB" strokeWidth="1.6" />
    <circle cx="24" cy="24" r="15.5" fill="url(#coin3dInner)" stroke="#FEF08A" strokeWidth="1" strokeOpacity="0.6" />
    <path
      d="M24 12.5 L27.3 19.6 L35.1 20.6 L29.4 26 L30.8 33.8 L24 30 L17.2 33.8 L18.6 26 L12.9 20.6 L20.7 19.6 Z"
      fill="#FEF9C3"
      stroke="#B45309"
      strokeWidth="1"
      strokeLinejoin="round"
    />
  </svg>
);

/** Ornate Winged Emerald-Gem Gold Ribbon Header for Weekly Rewards sections */
export const EmeraldGemRibbonTitle: React.FC<{ title: string; className?: string }> = ({
  title,
  className = '',
}) => {
  const { dir } = useAppI18n();
  return (
  <div className={`relative flex items-center justify-center my-1 ${className}`}>
    <div className="relative w-full max-w-[300px] h-11 flex items-center justify-center">
      <svg viewBox="0 0 320 54" className="absolute inset-0 w-full h-full drop-shadow-[0_4px_10px_rgba(0,0,0,0.5)]" fill="none">
        <defs>
          <linearGradient id="ribbonGoldPlate" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#B45309" />
            <stop offset="22%" stopColor="#FDE047" />
            <stop offset="50%" stopColor="#FBBF24" />
            <stop offset="78%" stopColor="#FDE047" />
            <stop offset="100%" stopColor="#92400E" />
          </linearGradient>
        </defs>
        {/* Main sculpted plate */}
        <path
          d="M26 27 L42 12 H278 L294 27 L278 42 H42 Z"
          fill="url(#ribbonGoldPlate)"
          stroke="#FFFBEB"
          strokeOpacity="0.65"
          strokeWidth="1.4"
        />
        <path
          d="M38 27 L48 16 H272 L282 27 L272 38 H48 Z"
          stroke="#78350F"
          strokeOpacity="0.45"
          strokeWidth="1"
        />
        {/* Left & Right Emerald Gems + Filigree */}
        <polygon points="30,27 38,20 46,27 38,34" fill="#10B981" stroke="#FFFBEB" strokeWidth="1.2" />
        <polygon points="274,27 282,20 290,27 282,34" fill="#10B981" stroke="#FFFBEB" strokeWidth="1.2" />
        {/* Top Crown Emerald Gem */}
        <path d="M138 12 L152 4 L160 0 L168 4 L182 12 Z" fill="#FDE047" stroke="#78350F" strokeWidth="0.9" />
        <polygon points="160,3 166,9 160,15 154,9" fill="#059669" stroke="#FEF9C3" strokeWidth="1" />
      </svg>
      <span
        dir={dir}
        className="relative z-10 text-sm font-black text-[#451A03] tracking-tight drop-shadow-[0_1px_0_rgba(255,255,255,0.6)]"
      >
        {title}
      </span>
    </div>
  </div>
  );
};

/** Weekly Family Rewards Red & Gold Winged Clickable Banner */
export const WeeklyFamilyRewardsBannerCard: React.FC<{
  onClick: () => void;
}> = ({ onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="w-full relative h-14 rounded-xl overflow-hidden border border-[#FACC15]/70 border-b-[3px] border-b-[#78350F] shadow-[0_6px_18px_rgba(180,83,9,0.35),inset_0_1px_0_rgba(254,240,138,0.65)] active:translate-y-[1px] transition-all cursor-pointer group"
    style={{
      background: 'linear-gradient(90deg, #450A0A 0%, #991B1B 24%, #DC2626 50%, #991B1B 76%, #450A0A 100%)',
    }}
  >
    {/* Ornate gold wings & side filigree */}
    <svg viewBox="0 0 400 60" preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none" fill="none">
      <defs>
        <linearGradient id="wkBannerGold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFBEB" />
          <stop offset="50%" stopColor="#FACC15" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
      </defs>
      {/* Left wing ornament */}
      <path d="M0 10 L58 26 L44 34 L62 42 L0 52 Z" fill="url(#wkBannerGold)" fillOpacity="0.88" />
      <path d="M12 18 L48 28 L12 38 Z" fill="#FDE68A" fillOpacity="0.45" />
      {/* Right wing ornament */}
      <path d="M400 10 L342 26 L356 34 L338 42 L400 52 Z" fill="url(#wkBannerGold)" fillOpacity="0.88" />
      <path d="M388 18 L352 28 L388 38 Z" fill="#FDE68A" fillOpacity="0.45" />
      {/* Inner gold frame line */}
      <rect x="44" y="6" width="312" height="48" rx="10" stroke="url(#wkBannerGold)" strokeWidth="1.6" strokeOpacity="0.8" />
    </svg>
    <div className="relative z-10 flex items-center justify-center h-full px-6">
      <span
        className="text-lg sm:text-xl font-black tracking-tight text-transparent bg-clip-text drop-shadow-[0_2px_4px_rgba(69,10,10,0.95)] group-hover:scale-[1.02] transition-transform"
        style={{
          backgroundImage: 'linear-gradient(180deg, #FFFBEB 0%, #FDE047 52%, #F59E0B 100%)',
        }}
      >
        مكافآت العائلية الأسبوعية
      </span>
    </div>
  </button>
);

/** Top Family Member Winged Crown Avatar Card (Charisma / Wealth / Active) */
export const TopStarMemberCard: React.FC<{
  title: string;
  variant: 'charisma' | 'wealth' | 'active';
  avatar?: string;
  name?: string;
  onClick?: () => void;
}> = ({ title, variant, avatar, name, onClick }) => {
  const palette =
    variant === 'charisma'
      ? {
          ring: '#EF4444',
          wingA: '#FDE047',
          wingB: '#DC2626',
          bg: 'linear-gradient(180deg, #3A270B 0%, #241806 100%)',
          gem: '#EF4444',
        }
      : variant === 'wealth'
      ? {
          ring: '#A855F7',
          wingA: '#FDE047',
          wingB: '#9333EA',
          bg: 'linear-gradient(180deg, #352414 0%, #221708 100%)',
          gem: '#FACC15',
        }
      : {
          ring: '#3B82F6',
          wingA: '#FDE047',
          wingB: '#2563EB',
          bg: 'linear-gradient(180deg, #2D220D 0%, #1F1507 100%)',
          gem: '#38BDF8',
        };

  return (
    <button
      type="button"
      onClick={onClick}
      className="relative rounded-xl p-2 pt-2.5 pb-2 border border-[#B45309]/80 shadow-[0_4px_12px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(254,240,138,0.22)] flex flex-col items-center justify-between gap-1 cursor-pointer active:scale-[0.97] transition-all"
      style={{ background: palette.bg }}
    >
      <span className="text-[11px] font-black text-[#F5D08A] tracking-tight truncate max-w-full">
        {title}
      </span>

      <div className="relative w-20 h-20 flex items-center justify-center">
        {/* Winged Crown Frame */}
        <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full pointer-events-none" fill="none">
          {/* Crown */}
          <path d="M32 23 L38 11 L50 18 L62 11 L68 23 Z" fill="#FDE047" stroke="#92400E" strokeWidth="1.2" />
          <circle cx="50" cy="14" r="2.2" fill={palette.gem} />
          {/* Left & Right Wings */}
          <path d="M22 44 C10 38, 8 24, 16 18 C18 28, 22 36, 26 42 Z" fill={palette.wingA} />
          <path d="M18 56 C7 54, 6 42, 12 36 C16 44, 20 50, 24 54 Z" fill={palette.wingB} />
          <path d="M78 44 C90 38, 92 24, 84 18 C82 28, 78 36, 74 42 Z" fill={palette.wingA} />
          <path d="M82 56 C93 54, 94 42, 88 36 C84 44, 80 50, 76 54 Z" fill={palette.wingB} />
          {/* Ring */}
          <circle cx="50" cy="52" r="27" stroke={palette.ring} strokeWidth="4" />
          <circle cx="50" cy="52" r="29" stroke="#FDE047" strokeWidth="1.2" strokeOpacity="0.85" />
          {/* Bottom Jewel */}
          <polygon points="50,73 56,80 50,87 44,80" fill={palette.gem} stroke="#FFFBEB" strokeWidth="1.2" />
        </svg>

        {avatar ? (
          <img
            src={avatar}
            alt={name || title}
            referrerPolicy="no-referrer"
            className="w-12 h-12 rounded-full object-cover border border-[#FDE047]/70 relative z-0 mt-1"
          />
        ) : (
          <div className="w-12 h-12 rounded-full bg-[#3A270B] border border-[#FDE047]/40 flex items-center justify-center text-[#FDE047] font-black text-xs mt-1">
            ★
          </div>
        )}
      </div>

      {name && (
        <span className="text-[10px] font-bold text-amber-100/90 truncate max-w-full px-1">
          {name}
        </span>
      )}
    </button>
  );
};

/** Family Tag Badge Pill with Shield Crest (matches screenshot SY1 badge) */
export const FamilyTagRibbonBadge: React.FC<{ badge: string; level?: number }> = ({
  badge,
  level = 1,
}) => (
  <span className="inline-flex items-center gap-1 pr-1.5 pl-2.5 h-6 rounded-full bg-gradient-to-l from-[#14B8A6] via-[#0D9488] to-[#115E59] border border-[#99F6E4]/65 shadow-[0_2px_6px_rgba(20,184,166,0.35)]">
    <span className="w-4 h-4 rounded-full bg-[#7C2D12] border border-[#FDE047] text-[8px] font-black text-[#FFFBEB] flex items-center justify-center">
      {level}
    </span>
    <span className="text-[11px] font-black text-white tracking-wide">{badge}</span>
  </span>
);

/** 3D Treasure Chest Illustration for Family Treasury Card */
export const TreasuryChest3DArt: React.FC<{ className?: string }> = ({
  className = 'w-20 h-20',
}) => (
  <svg viewBox="0 0 96 96" className={className} fill="none" aria-hidden="true">
    <defs>
      <radialGradient id="chestAura" cx="50%" cy="46%" r="50%">
        <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.65" />
        <stop offset="65%" stopColor="#D97706" stopOpacity="0.18" />
        <stop offset="100%" stopColor="#171206" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="chestBodyGold" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#FDE047" />
        <stop offset="50%" stopColor="#B45309" />
        <stop offset="100%" stopColor="#78350F" />
      </linearGradient>
    </defs>
    {/* Arch Border */}
    <path d="M12 86 V38 C12 16, 84 16, 84 38 V86 Z" fill="#2A1F0A" stroke="#FACC15" strokeWidth="2.5" />
    <circle cx="48" cy="48" r="32" fill="url(#chestAura)" />
    {/* Open Lid */}
    <path d="M22 44 C22 28, 74 28, 74 44 L70 50 H26 Z" fill="#92400E" stroke="#FDE047" strokeWidth="2" />
    {/* Coins Overflowing */}
    <circle cx="36" cy="48" r="5" fill="#FDE047" stroke="#92400E" strokeWidth="1" />
    <circle cx="46" cy="45" r="5.5" fill="#FEF08A" stroke="#B45309" strokeWidth="1" />
    <circle cx="57" cy="48" r="5" fill="#FACC15" stroke="#92400E" strokeWidth="1" />
    <circle cx="42" cy="51" r="4.5" fill="#F59E0B" />
    {/* Crown on Top of Coins */}
    <path d="M39 39 L43 30 L48 35 L53 30 L57 39 Z" fill="#FFFBEB" stroke="#DC2626" strokeWidth="1" />
    {/* Chest Base */}
    <rect x="22" y="50" width="52" height="28" rx="4" fill="url(#chestBodyGold)" stroke="#FEF08A" strokeWidth="1.8" />
    <rect x="22" y="57" width="52" height="4" fill="#78350F" />
    <rect x="44" y="52" width="8" height="10" rx="2" fill="#FEF08A" stroke="#78350F" strokeWidth="1.2" />
    <circle cx="48" cy="57" r="1.8" fill="#78350F" />
  </svg>
);

/** Floating Emerald Quatrefoil Star + Button matching Screenshots 1 & 2 */
export const FloatingEmeraldPlusButton: React.FC<{
  onClick: () => void;
  ariaLabel?: string;
}> = ({ onClick, ariaLabel = 'نشر حالة أو إجراء سريع' }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={ariaLabel}
    className="w-14 h-14 flex items-center justify-center cursor-pointer active:scale-90 transition-transform drop-shadow-[0_8px_18px_rgba(0,0,0,0.65)]"
  >
    <svg viewBox="0 0 64 64" className="w-full h-full" fill="none">
      <defs>
        <radialGradient id="emQuatrefoil" cx="38%" cy="32%" r="72%">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="55%" stopColor="#059669" />
          <stop offset="100%" stopColor="#064E3B" />
        </radialGradient>
        <linearGradient id="emQuatBorder" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="55%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
      </defs>
      {/* 8-Pointed Star / Quatrefoil */}
      <path
        d="M32 4 L40 12 L52 12 L52 24 L60 32 L52 40 L52 52 L40 52 L32 60 L24 52 L12 52 L12 40 L4 32 L12 24 L12 12 L24 12 Z"
        fill="url(#emQuatrefoil)"
        stroke="url(#emQuatBorder)"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      <path
        d="M32 10 L38 16 L47 16 L47 26 L54 32 L47 38 L47 47 L38 47 L32 54 L26 47 L16 47 L16 38 L10 32 L16 26 L16 16 L26 16 Z"
        stroke="#A7F3D0"
        strokeOpacity="0.4"
        strokeWidth="1"
      />
      {/* Crisp Gold Plus */}
      <path
        d="M32 20 V44 M20 32 H44"
        stroke="#FDE047"
        strokeWidth="5"
        strokeLinecap="round"
      />
    </svg>
  </button>
);
