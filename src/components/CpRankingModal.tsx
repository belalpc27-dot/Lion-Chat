import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ChevronRight,
  HelpCircle,
  Clock,
  MapPin,
  Gift,
  X,
  Heart,
  Crown,
  Sparkles,
  Users,
  Trophy,
  Headphones,
} from 'lucide-react';
import { SwipeBottomSheet } from './SwipeBottomSheet.tsx';
import type { Family, Room, User, UserRelationship } from '../types';
import { CoinEmblem3D } from './CoinEmblem3D.tsx';
import { SvgaPlayerBox } from './SvgaPlayerBox.tsx';
import { StaffRoleBadge } from './StaffRoleBadge.tsx';
import { IdBadgeChip } from './IdBadgeChip.tsx';
import { CountryFlagBadge } from './CountryFlagDisplay.tsx';
import { getFamilyPalaceTier } from '../data/familyCatalog.ts';
import { resolveFamilyImageSrc } from '../utils/familyImages.ts';
import palaceRankingBg from '../assets/images/family_ranking_palace_bg_1796909704006.jpg';
import supportersGoldBg from '../assets/images/ranking_supporters_gold_bg.jpg';
import cpCelestialBg from '../assets/images/ranking_cp_celestial_bg.jpg';
import {
  ExpHexBadge,
  FamilyRankTagRibbon,
  WingedPodiumAvatar,
  extractFlagEmoji,
  formatRankingExp,
} from './FamilyRankingView.tsx';
import {
  CpSweetheartMedalArt,
  RELATIONSHIP_PERK_SVGA_MAP,
  RelationshipRingArt,
} from './RelationshipVisuals.tsx';
import { useAppI18n } from '../utils/i18n.tsx';

export type RankingHubSection = 'rooms' | 'charm' | 'family';
type RankingPeriodTab = 'day' | 'week' | 'month';
type FamilySortTab = 'day' | 'week' | 'month' | 'level';

export interface CpRankingModalProps {
  isOpen: boolean;
  initialSection?: RankingHubSection;
  onClose: () => void;
  currentUser: User;
  rooms?: Room[];
  liveRoomCounts?: Record<string, number>;
  userOwnedRoom?: Room | null;
  relationships: UserRelationship[];
  families?: Family[];
  registeredUsers?: Array<{ user?: User }>;
  onSelectRoom?: (room: Room) => void;
  onOpenCreateRoom?: () => void;
  onOpenUserProfile?: (user: any) => void;
  onOpenRelationship?: () => void;
  onOpenFamily?: () => void;
  onOpenFamilyTarget?: (family?: Family | null, mode?: 'detail' | 'create') => void;
}

interface TopRankRewardTier {
  rank: number;
  title: string;
  subtitle: string;
  accentGradient: string;
  badgeClass: string;
  coins: number;
  affinityBonus?: number;
  durationLabel?: string;
  perks: string[];
  visualKind:
    | 'top1'
    | 'top2'
    | 'top3'
    | 'frame_pink'
    | 'badge'
    | 'ring'
    | 'coins';
}

const CP_TOP_10_REWARDS: TopRankRewardTier[] = [
  {
    rank: 1,
    title: 'المركز الأول · TOP 1',
    subtitle: 'ثنائي العرش الملكي الأسطوري',
    accentGradient: 'from-[#3B122E] via-[#2B0D24] to-[#231807]',
    badgeClass: 'bg-gradient-to-r from-[#DB2777] via-[#F43F5E] to-[#F59E0B] text-white',
    coins: 50000,
    affinityBonus: 10000,
    durationLabel: '30 يوم',
    perks: [
      'إطار CP الذهبي الملكي (TOP 1)',
      'شريط دخول ودعم الغرفة الأسطوري',
      'ميدالية القلب الماسية الحصرية',
      'خاتم الألماس الملكي للثنائي',
    ],
    visualKind: 'top1',
  },
  {
    rank: 2,
    title: 'المركز الثاني · TOP 2',
    subtitle: 'ثنائي الياقوت الملكي',
    accentGradient: 'from-[#162244] via-[#1B1330] to-[#121933]',
    badgeClass: 'bg-gradient-to-r from-[#2563EB] to-[#38BDF8] text-white',
    coins: 25000,
    affinityBonus: 5000,
    durationLabel: '14 يوم',
    perks: [
      'إطار CP الياقوتي الأزرق (TOP 2)',
      'شريط دعم الغرفة الفاخر',
      'ميدالية الوفاء الياقوتية',
    ],
    visualKind: 'top2',
  },
  {
    rank: 3,
    title: 'المركز الثالث · TOP 3',
    subtitle: 'ثنائي الزمرد المتألق',
    accentGradient: 'from-[#102C2A] via-[#171929] to-[#231B0B]',
    badgeClass: 'bg-gradient-to-r from-[#059669] to-[#10B981] text-white',
    coins: 15000,
    affinityBonus: 3000,
    durationLabel: '7 أيام',
    perks: [
      'إطار CP الزمردي الفاخر (TOP 3)',
      'شريط دعم الغرفة الصوتية',
      'ميدالية الإخلاص الزمردية',
    ],
    visualKind: 'top3',
  },
  {
    rank: 4,
    title: 'المركز الرابع · TOP 4',
    subtitle: 'ثنائي النخبة المتقدم',
    accentGradient: 'from-[#2A1026] to-[#1A0D1D]',
    badgeClass: 'bg-[#BE185D] text-white',
    coins: 8000,
    affinityBonus: 2000,
    durationLabel: '5 أيام',
    perks: ['إطار CP الوردي المضيء (5 أيام)', 'شارة ثنائي مميز داخل الغرفة'],
    visualKind: 'frame_pink',
  },
  {
    rank: 5,
    title: 'المركز الخامس · TOP 5',
    subtitle: 'ثنائي التألق الدائم',
    accentGradient: 'from-[#2A1026] to-[#1A0D1D]',
    badgeClass: 'bg-[#DB2777] text-white',
    coins: 5000,
    affinityBonus: 1500,
    durationLabel: '3 أيام',
    perks: ['إطار CP الوردي المضيء (3 أيام)', 'بطاقة تعريف ثنائي وردية'],
    visualKind: 'frame_pink',
  },
  {
    rank: 6,
    title: 'المركز السادس · TOP 6',
    subtitle: 'رفقاء المودة الذهبية',
    accentGradient: 'from-[#241338] to-[#170C26]',
    badgeClass: 'bg-[#7C3AED] text-white',
    coins: 3500,
    affinityBonus: 1000,
    durationLabel: '3 أيام',
    perks: ['ميدالية قلب الثنائي الأنيقة (3 أيام)', 'إشعار تميز في الغرفة'],
    visualKind: 'badge',
  },
  {
    rank: 7,
    title: 'المركز السابع · TOP 7',
    subtitle: 'ثنائي التناغم الراقي',
    accentGradient: 'from-[#241338] to-[#170C26]',
    badgeClass: 'bg-[#8B5CF6] text-white',
    coins: 2500,
    affinityBonus: 800,
    durationLabel: 'يومين',
    perks: ['ميدالية قلب الثنائي الأنيقة (يومين)', 'حزمة قلوب المودة'],
    visualKind: 'badge',
  },
  {
    rank: 8,
    title: 'المركز الثامن · TOP 8',
    subtitle: 'ثنائي العهد الصادق',
    accentGradient: 'from-[#2B1D0D] to-[#1A1109]',
    badgeClass: 'bg-[#D97706] text-white',
    coins: 1800,
    affinityBonus: 600,
    durationLabel: 'يومين',
    perks: ['خاتم الوردة التذكاري للثنائي', 'تعزيز نقاط المودة +600'],
    visualKind: 'ring',
  },
  {
    rank: 9,
    title: 'المركز التاسع · TOP 9',
    subtitle: 'ثنائي الصفاء',
    accentGradient: 'from-[#2B1D0D] to-[#1A1109]',
    badgeClass: 'bg-[#EA580C] text-white',
    coins: 1200,
    affinityBonus: 400,
    durationLabel: 'يوم واحد',
    perks: ['ظرف هدية CP وردي', 'تعزيز نقاط المودة +400'],
    visualKind: 'ring',
  },
  {
    rank: 10,
    title: 'المركز العاشر · TOP 10',
    subtitle: 'قائمة أفضل 10 ثنائيات',
    accentGradient: 'from-[#1E222E] to-[#13161E]',
    badgeClass: 'bg-[#475569] text-white',
    coins: 800,
    affinityBonus: 250,
    durationLabel: 'يوم واحد',
    perks: ['وسام التميز لقائمة TOP 10', 'تعزيز نقاط المودة +250'],
    visualKind: 'coins',
  },
];

function getDateKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

function getWeekKey(): string {
  const now = new Date();
  const d = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function getMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function formatScoreCompact(val: number): string {
  const n = Math.max(0, Math.floor(Number(val) || 0));
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString('en-US');
}

const PERIOD_LABELS: Record<RankingPeriodTab, string> = {
  day: 'اليوم',
  week: 'الأسبوع',
  month: 'الشهر',
};

/** Safe avatar image with graceful luxury fallback */
const SafeLuxuryAvatar: React.FC<{
  src?: string;
  alt: string;
  className?: string;
  fallbackText?: string;
  fallbackGradient?: string;
}> = ({
  src,
  alt,
  className = '',
  fallbackText,
  fallbackGradient = 'from-[#3B124F] to-[#1D082A]',
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`bg-gradient-to-br ${fallbackGradient} flex items-center justify-center text-[#FDE68A] font-black select-none ${className}`}
      >
        <span className="text-xs sm:text-sm leading-none">
          {(fallbackText || alt || '؟').trim().slice(0, 1)}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
};

const HeartWaveChip: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <span
    style={{ width: size, height: size }}
    className="rounded-full bg-white inline-flex items-center justify-center shadow-[0_2px_8px_rgba(244,63,152,0.45)] shrink-0"
  >
    <svg viewBox="0 0 24 24" className="w-[70%] h-[70%]" fill="none" aria-hidden="true">
      <path
        d="M12 20.2C12 20.2 4 14.8 4 8.9C4 6.2 6.1 4.2 8.6 4.2C10.2 4.2 11.4 5.0 12 6.2C12.6 5.0 13.8 4.2 15.4 4.2C17.9 4.2 20 6.2 20 8.9C20 14.8 12 20.2 12 20.2Z"
        fill="#EC4899"
      />
      <path
        d="M6.8 11.2H9.2L10.6 8.8L12.6 13.6L14.2 10.6H17.2"
        stroke="#FFFFFF"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  </span>
);

/**
 * Twin-Avatar Linked Couple Display (Classic style: Avatar — White Heart — Avatar)
 * Always renders TWO distinct partner slots side by side both when empty and populated.
 */
const CpTwinAvatars: React.FC<{
  avatarLeft?: string;
  nameLeft?: string;
  avatarRight?: string;
  nameRight?: string;
  sizeClass: string;
  heartSizeClass: string;
  heartIconSize: number;
  borderClass?: string;
  overlapClass?: string;
  isEmpty?: boolean;
}> = ({
  avatarLeft,
  nameLeft,
  avatarRight,
  nameRight,
  sizeClass,
  heartSizeClass,
  heartIconSize,
  borderClass = 'border-[2px] border-[#FDE68A]',
  overlapClass = '-mx-1.5',
  isEmpty = false,
}) => (
  <div className="inline-flex items-center justify-center shrink-0" dir="ltr">
    {isEmpty ? (
      <>
        <div
          className={`${sizeClass} rounded-full bg-white/10 border-[1.5px] border-dashed border-[#FDE68A]/75 flex items-center justify-center text-[#FDE68A]/85 shrink-0 shadow-[0_3px_10px_rgba(0,0,0,0.45)]`}
        >
          <Users size={Math.max(11, Math.floor(heartIconSize * 1.15))} />
        </div>
        <span
          aria-hidden="true"
          className={`${heartSizeClass} rounded-full bg-white ${overlapClass} z-20 flex items-center justify-center shadow-[0_2px_8px_rgba(236,72,153,0.65)] shrink-0`}
        >
          <Heart size={heartIconSize} className="fill-[#EC4899] text-[#EC4899]" />
        </span>
        <div
          className={`${sizeClass} rounded-full bg-white/10 border-[1.5px] border-dashed border-[#FDE68A]/75 flex items-center justify-center text-[#FDE68A]/85 shrink-0 shadow-[0_3px_10px_rgba(0,0,0,0.45)]`}
        >
          <Users size={Math.max(11, Math.floor(heartIconSize * 1.15))} />
        </div>
      </>
    ) : (
      <>
        <SafeLuxuryAvatar
          src={avatarLeft}
          alt={nameLeft || 'شريك'}
          fallbackText={nameLeft || 'ش'}
          fallbackGradient="from-[#EC4899] to-[#881337]"
          className={`${sizeClass} rounded-full ${borderClass} bg-[#2E1030] shadow-[0_4px_12px_rgba(0,0,0,0.5)] shrink-0`}
        />
        <span
          aria-hidden="true"
          className={`${heartSizeClass} rounded-full bg-white ${overlapClass} z-20 flex items-center justify-center shadow-[0_2px_8px_rgba(236,72,153,0.7)] shrink-0`}
        >
          <Heart size={heartIconSize} className="fill-[#EC4899] text-[#EC4899]" />
        </span>
        <SafeLuxuryAvatar
          src={avatarRight}
          alt={nameRight || 'شريك'}
          fallbackText={nameRight || 'ش'}
          fallbackGradient="from-[#38BDF8] to-[#1E3A8A]"
          className={`${sizeClass} rounded-full ${borderClass} bg-[#131E3A] shadow-[0_4px_12px_rgba(0,0,0,0.5)] shrink-0`}
        />
      </>
    )}
  </div>
);

/** Luxury Symmetrical Winged Couple Podium Frame (ALWAYS 2 partner slots, 100% column-contained) */
const CpLuxuryPodiumFrame: React.FC<{
  rank: 1 | 2 | 3;
  avatarLeft?: string;
  nameLeft?: string;
  avatarRight?: string;
  nameRight?: string;
  isEmpty?: boolean;
  onClick?: () => void;
}> = ({ rank, avatarLeft, nameLeft, avatarRight, nameRight, isEmpty = false, onClick }) => {
  const isTop1 = rank === 1;
  const uid = `cp-lux-${rank}`;
  const theme =
    rank === 1
      ? {
          ringGrad: 'linear-gradient(145deg, #FFFBEB 0%, #FDE047 38%, #D97706 78%, #78350F 100%)',
          innerGrad: 'linear-gradient(180deg, rgba(157,23,77,0.92) 0%, rgba(76,5,25,0.96) 100%)',
          wingA: '#FEF08A',
          wingB: '#D97706',
          badgeBg: 'linear-gradient(180deg, #F59E0B 0%, #B45309 100%)',
          crownColor: '#FDE047',
          avatarBorder: 'border-[2px] border-[#FEF08A]',
          glow: 'rgba(244, 114, 182, 0.34)',
          label: 'TOP 1',
        }
      : rank === 2
      ? {
          ringGrad: 'linear-gradient(145deg, #F8FAFC 0%, #CBD5E1 42%, #475569 85%, #1E293B 100%)',
          innerGrad: 'linear-gradient(180deg, rgba(30,58,138,0.92) 0%, rgba(15,23,42,0.96) 100%)',
          wingA: '#E0F2FE',
          wingB: '#3B82F6',
          badgeBg: 'linear-gradient(180deg, #38BDF8 0%, #1D4ED8 100%)',
          crownColor: '#E0F2FE',
          avatarBorder: 'border-[1.8px] border-[#E0F2FE]',
          glow: 'rgba(96, 165, 250, 0.28)',
          label: 'TOP 2',
        }
      : {
          ringGrad: 'linear-gradient(145deg, #FFEDD5 0%, #FDBA74 42%, #C2410C 82%, #7C2D12 100%)',
          innerGrad: 'linear-gradient(180deg, rgba(124,45,18,0.92) 0%, rgba(42,14,6,0.96) 100%)',
          wingA: '#FED7AA',
          wingB: '#EA580C',
          badgeBg: 'linear-gradient(180deg, #FB923C 0%, #9A3412 100%)',
          crownColor: '#FED7AA',
          avatarBorder: 'border-[1.8px] border-[#FED7AA]',
          glow: 'rgba(251, 146, 60, 0.26)',
          label: 'TOP 3',
        };

  return (
    <button
      type="button"
      onClick={onClick}
      className="relative w-full max-w-[144px] mx-auto flex flex-col items-center justify-end cursor-pointer active:scale-95 transition-transform select-none focus:outline-none"
    >
      {/* Centered soft radial glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[92%] h-[78%] rounded-full"
        style={{
          background: `radial-gradient(ellipse at 50% 50%, ${theme.glow} 0%, transparent 72%)`,
        }}
      />

      {/* Crown dead-center above frame */}
      <Crown
        size={isTop1 ? 22 : 16}
        style={{ color: theme.crownColor, fill: theme.crownColor }}
        className="relative z-20 -mb-1.5 drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)] shrink-0"
      />

      {/* Symmetrical Winged Metallic Medallion Capsule */}
      <div className="relative z-10 w-full flex items-center justify-center">
        {/* Left & Right mirror-symmetrical SVG wings behind the capsule */}
        <svg
          viewBox="0 0 180 68"
          fill="none"
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-[140px] h-auto"
        >
          <defs>
            <linearGradient id={`${uid}-wing`} x1="0" y1="0" x2="0" y2="68" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={theme.wingA} />
              <stop offset="100%" stopColor={theme.wingB} />
            </linearGradient>
          </defs>
          {/* Left wing */}
          <path d="M22 24 C10 18, 3 11, 2 4 C14 9, 25 16, 33 26 Z" fill={`url(#${uid}-wing)`} opacity="0.92" />
          <path d="M22 36 C10 34, 4 29, 3 23 C14 26, 23 30, 31 36 Z" fill={`url(#${uid}-wing)`} opacity="0.72" />
          {/* Right wing (exact horizontal mirror around x=90) */}
          <path d="M158 24 C170 18, 177 11, 178 4 C166 9, 155 16, 147 26 Z" fill={`url(#${uid}-wing)`} opacity="0.92" />
          <path d="M158 36 C170 34, 176 29, 177 23 C166 26, 157 30, 149 36 Z" fill={`url(#${uid}-wing)`} opacity="0.72" />
        </svg>

        {/* Metallic bordered pill housing BOTH partner circles cleanly with equal padding */}
        <div
          className={`relative z-10 rounded-full p-[2.5px] shadow-[0_8px_20px_rgba(0,0,0,0.6)] ${
            isTop1 ? 'mx-auto' : 'mx-auto'
          }`}
          style={{ background: theme.ringGrad }}
        >
          <div
            className={`rounded-full flex items-center justify-center ${
              isTop1 ? 'px-2 py-1.5 sm:px-2.5 sm:py-2' : 'px-1.5 py-1.5 sm:px-2 sm:py-1.5'
            }`}
            style={{ background: theme.innerGrad }}
          >
            <CpTwinAvatars
              avatarLeft={avatarLeft}
              nameLeft={nameLeft}
              avatarRight={avatarRight}
              nameRight={nameRight}
              isEmpty={isEmpty}
              sizeClass={
                isTop1
                  ? 'w-[33px] h-[33px] min-[390px]:w-[38px] min-[390px]:h-[38px] sm:w-[42px] sm:h-[42px]'
                  : 'w-[28px] h-[28px] min-[390px]:w-[32px] min-[390px]:h-[32px] sm:w-[36px] sm:h-[36px]'
              }
              heartSizeClass={isTop1 ? 'w-5 h-5 sm:w-6 sm:h-6' : 'w-[18px] h-[18px] sm:w-5 sm:h-5'}
              heartIconSize={isTop1 ? 10 : 9}
              borderClass={theme.avatarBorder}
              overlapClass="-mx-1.5"
            />
          </div>
        </div>
      </div>

      {/* Centered rank badge cleanly overlapping bottom edge */}
      <span
        style={{ background: theme.badgeBg }}
        className={`relative z-20 -mt-2.5 rounded-full border border-[#FFFBEB]/85 text-white font-black tracking-wider leading-none shadow-[0_3px_10px_rgba(0,0,0,0.55)] whitespace-nowrap ${
          isTop1 ? 'text-[10px] px-2.5 py-1' : 'text-[9px] px-2 py-[3px]'
        }`}
      >
        {theme.label}
      </span>
    </button>
  );
};

/** Royal Crowned Podium Avatar for Rooms & Wealth Leaders */
const RoyalCrownPodiumAvatar: React.FC<{
  rank: 1 | 2 | 3;
  src?: string;
  alt: string;
  isEmpty?: boolean;
  roundedSquare?: boolean;
}> = ({ rank, src, alt, isEmpty, roundedSquare = false }) => {
  const isFirst = rank === 1;
  const palette =
    rank === 1
      ? {
          ring: 'linear-gradient(145deg, #FFFBEB 0%, #FDE047 36%, #D97706 72%, #78350F 100%)',
          crown: '#FDE047',
          badgeBg: 'linear-gradient(180deg, #F59E0B 0%, #B45309 100%)',
          glow: 'rgba(250, 204, 21, 0.36)',
          label: 'TOP 1',
        }
      : rank === 2
      ? {
          ring: 'linear-gradient(145deg, #F8FAFC 0%, #CBD5E1 42%, #64748B 82%, #334155 100%)',
          crown: '#E2E8F0',
          badgeBg: 'linear-gradient(180deg, #60A5FA 0%, #1D4ED8 100%)',
          glow: 'rgba(147, 197, 253, 0.28)',
          label: 'TOP 2',
        }
      : {
          ring: 'linear-gradient(145deg, #FFEDD5 0%, #FDBA74 42%, #C2410C 82%, #7C2D12 100%)',
          crown: '#FDBA74',
          badgeBg: 'linear-gradient(180deg, #FB923C 0%, #9A3412 100%)',
          glow: 'rgba(251, 146, 60, 0.28)',
          label: 'TOP 3',
        };

  const sizeClass = isFirst ? 'w-[80px] h-[80px]' : 'w-[64px] h-[64px]';
  const radiusClass = roundedSquare ? 'rounded-2xl' : 'rounded-full';
  const innerRadiusClass = roundedSquare ? 'rounded-[13px]' : 'rounded-full';

  return (
    <div className="relative flex flex-col items-center select-none">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-3 rounded-full"
        style={{
          background: `radial-gradient(ellipse at 50% 50%, ${palette.glow} 0%, transparent 70%)`,
        }}
      />
      <Crown
        size={isFirst ? 24 : 18}
        style={{ color: palette.crown, fill: palette.crown }}
        className="relative z-20 -mb-1.5 drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)]"
      />
      <div
        className={`relative z-10 ${sizeClass} ${radiusClass} p-[3px] shadow-[0_12px_26px_rgba(0,0,0,0.65)]`}
        style={{ background: palette.ring }}
      >
        {!isEmpty ? (
          <SafeLuxuryAvatar
            src={src}
            alt={alt}
            fallbackText={alt}
            className={`w-full h-full ${innerRadiusClass} border border-white/30`}
          />
        ) : (
          <div
            className={`w-full h-full ${innerRadiusClass} bg-[#181023]/90 border border-dashed border-[#FDE68A]/50 flex items-center justify-center text-[#FDE68A]/70`}
          >
            {roundedSquare ? <Headphones size={isFirst ? 24 : 18} /> : <Crown size={isFirst ? 24 : 18} />}
          </div>
        )}
      </div>
      <span
        style={{ background: palette.badgeBg }}
        className="relative z-20 -mt-2.5 px-2.5 py-0.5 rounded-full border border-[#FFFBEB]/80 text-[10px] font-black text-white shadow-md whitespace-nowrap tracking-wider"
      >
        {palette.label}
      </span>
    </div>
  );
};

export const CpRankingModal: React.FC<CpRankingModalProps> = ({
  isOpen,
  initialSection = 'charm',
  onClose,
  currentUser,
  rooms = [],
  liveRoomCounts = {},
  userOwnedRoom = null,
  relationships,
  families = [],
  registeredUsers = [],
  onSelectRoom,
  onOpenCreateRoom,
  onOpenUserProfile,
  onOpenRelationship,
  onOpenFamily,
  onOpenFamilyTarget,
}) => {
  const { dir } = useAppI18n();
  const [mainSection, setMainSection] = useState<RankingHubSection>(initialSection);
  const [periodTab, setPeriodTab] = useState<RankingPeriodTab>('day');
  const [familySortTab, setFamilySortTab] = useState<FamilySortTab>('month');

  const [showRewardsSheet, setShowRewardsSheet] = useState(false);
  const [showHelpSheet, setShowHelpSheet] = useState(false);
  const [showScheduleSheet, setShowScheduleSheet] = useState(false);
  const [highlightSelfToast, setHighlightSelfToast] = useState<string | null>(null);
  const [serverPeriods, setServerPeriods] = useState<{
    dayKey: string;
    weekKey: string;
    monthKey: string;
    rooms: Record<string, { day: number; week: number; month: number }>;
    wealth: Record<string, { day: number; week: number; month: number }>;
    couples: Record<string, { day: number; week: number; month: number }>;
    families: Record<string, { day: number; week: number; month: number }>;
  } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setMainSection(initialSection);
      setShowRewardsSheet(false);
      setShowHelpSheet(false);
      setShowScheduleSheet(false);
      setHighlightSelfToast(null);
    }
  }, [isOpen, initialSection]);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    const loadPeriods = async () => {
      try {
        const res = await fetch('/api/rankings/periods', { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled && data && data.status === 'ok') {
          setServerPeriods({
            dayKey: String(data.dayKey || ''),
            weekKey: String(data.weekKey || ''),
            monthKey: String(data.monthKey || ''),
            rooms: data.rooms && typeof data.rooms === 'object' ? data.rooms : {},
            wealth: data.wealth && typeof data.wealth === 'object' ? data.wealth : {},
            couples: data.couples && typeof data.couples === 'object' ? data.couples : {},
            families: data.families && typeof data.families === 'object' ? data.families : {},
          });
        }
      } catch {
        // Offline: rely on strict local period buckets only
      }
    };
    loadPeriods();
    const timer = setInterval(loadPeriods, 20000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [isOpen]);

  const activeDayKey = serverPeriods?.dayKey || getDateKey();
  const activeWeekKey = serverPeriods?.weekKey || getWeekKey();
  const activeMonthKey = serverPeriods?.monthKey || getMonthKey();

  const readStrictPeriod = (
    pp: { dayKey?: string; dayPoints?: number; weekKey?: string; weekPoints?: number; monthKey?: string; monthPoints?: number } | undefined,
    period: RankingPeriodTab
  ): number => {
    if (!pp) return 0;
    if (period === 'day') return pp.dayKey === activeDayKey ? Math.max(0, Math.floor(Number(pp.dayPoints) || 0)) : 0;
    if (period === 'week') return pp.weekKey === activeWeekKey ? Math.max(0, Math.floor(Number(pp.weekPoints) || 0)) : 0;
    return pp.monthKey === activeMonthKey ? Math.max(0, Math.floor(Number(pp.monthPoints) || 0)) : 0;
  };

  const selfId = Number(currentUser?.id || 0);
  const userLookup = useMemo(() => {
    const map = new Map<number, User>();
    if (currentUser?.id) map.set(Number(currentUser.id), currentUser);
    (Array.isArray(registeredUsers) ? registeredUsers : []).forEach((entry) => {
      const u = entry?.user;
      if (u && Number(u.id) > 0) {
        map.set(Number(u.id), u);
      }
    });
    return map;
  }, [registeredUsers, currentUser]);

  // WEALTH / SUPPORTERS ("كبار الداعمين") — STRICTLY real donors only (score > 0)!
  const rankedWealthUsers = useMemo(() => {
    const usersList = Array.from(userLookup.values()).filter(
      (u) => u && Number(u.id) > 0 && u.name && u.name !== 'مستخدم جديد'
    );
    return usersList
      .map((u) => {
        const srv = serverPeriods?.wealth?.[String(u.id)];
        const score = srv
          ? Math.max(0, Math.floor(Number(srv[periodTab]) || 0))
          : readStrictPeriod(u.wealthPeriods, periodTab);
        return {
          id: String(u.id),
          user: u,
          score,
          flag: extractFlagEmoji(u.country || ''),
          isSelf: Number(u.id) === selfId,
        };
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return (b.user.wealthLevel || b.user.level || 1) - (a.user.wealthLevel || a.user.level || 1);
      })
      .slice(0, 40);
  }, [userLookup, periodTab, serverPeriods, activeDayKey, activeWeekKey, activeMonthKey, selfId]);

  // 3. CP COUPLES ("السي بي") — ONLY real couples with real support in the selected period (score > 0)
  const rankedCouples = useMemo(() => {
    return (Array.isArray(relationships) ? relationships : [])
      .filter((r) => r.type === 'cp')
      .map((rel) => {
        const liveA = userLookup.get(Number(rel.userA?.userId));
        const liveB = userLookup.get(Number(rel.userB?.userId));
        const userA = {
          userId: Number(rel.userA?.userId || 0),
          name: liveA?.name || rel.userA?.name || 'عضو',
          avatar: liveA?.avatar || rel.userA?.avatar || '',
          userObj: liveA || rel.userA,
        };
        const userB = {
          userId: Number(rel.userB?.userId || 0),
          name: liveB?.name || rel.userB?.name || 'شريك',
          avatar: liveB?.avatar || rel.userB?.avatar || '',
          userObj: liveB || rel.userB,
        };

        const srv = serverPeriods?.couples?.[String(rel.id)];
        const score = srv
          ? Math.max(0, Math.floor(Number(srv[periodTab]) || 0))
          : readStrictPeriod(rel.periodPoints, periodTab);

        return {
          id: rel.id,
          userA,
          userB,
          score,
          isSelfPair: userA.userId === selfId || userB.userId === selfId,
          createdAt: rel.createdAt || 0,
        };
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return a.createdAt - b.createdAt;
      });
  }, [relationships, userLookup, periodTab, serverPeriods, activeDayKey, activeWeekKey, activeMonthKey, selfId]);

  // User's own CP relationship (even if 0 points in current period, for the sticky footer)
  const myActiveCoupleFallback = useMemo(() => {
    const rel = (Array.isArray(relationships) ? relationships : []).find(
      (r) =>
        r.type === 'cp' &&
        (Number(r.userA?.userId) === selfId || Number(r.userB?.userId) === selfId)
    );
    if (!rel) return null;
    const liveA = userLookup.get(Number(rel.userA?.userId));
    const liveB = userLookup.get(Number(rel.userB?.userId));
    return {
      userA: {
        name: liveA?.name || rel.userA?.name || 'عضو',
        avatar: liveA?.avatar || rel.userA?.avatar || '',
      },
      userB: {
        name: liveB?.name || rel.userB?.name || 'شريك',
        avatar: liveB?.avatar || rel.userB?.avatar || '',
      },
    };
  }, [relationships, userLookup, selfId]);

  // 4. FAMILY LEADERBOARD ("العائلة")
  const ownerCountryByUserId = useMemo(() => {
    const map = new Map<number, string>();
    userLookup.forEach((u, id) => {
      if (u?.country) {
        const flag = extractFlagEmoji(u.country);
        if (flag) map.set(id, flag);
      }
    });
    for (const r of rooms) {
      if (r?.ownerId && r?.country) {
        const flag = extractFlagEmoji(r.country);
        if (flag && !map.has(Number(r.ownerId))) {
          map.set(Number(r.ownerId), flag);
        }
      }
    }
    return map;
  }, [userLookup, rooms]);

  const rankedFamilies = useMemo(() => {
    const enriched = (Array.isArray(families) ? families : []).map((fam) => {
      const tier = getFamilyPalaceTier(fam.supportCoins || 0);
      const srv = serverPeriods?.families?.[String(fam.id)];
      let metricValue = 0;
      if (familySortTab === 'level') {
        metricValue = Math.max(0, Math.floor(Number(fam.supportCoins) || 0));
      } else if (srv) {
        metricValue = Math.max(0, Math.floor(Number(srv[familySortTab]) || 0));
      } else {
        metricValue = readStrictPeriod(fam.periodPoints, familySortTab);
      }
      const flag = ownerCountryByUserId.get(Number(fam.ownerId)) || '🏴';
      return {
        fam,
        tier,
        metricValue,
        flag,
      };
    });

    const filtered =
      familySortTab === 'level' ? enriched : enriched.filter((item) => item.metricValue > 0);

    return filtered.sort((a, b) => {
      if (familySortTab === 'level') {
        if (b.tier.level !== a.tier.level) return b.tier.level - a.tier.level;
        if (b.metricValue !== a.metricValue) return b.metricValue - a.metricValue;
      } else {
        if (b.metricValue !== a.metricValue) return b.metricValue - a.metricValue;
      }
      return (a.fam.createdAt || 0) - (b.fam.createdAt || 0);
    });
  }, [families, familySortTab, ownerCountryByUserId, serverPeriods, activeDayKey, activeWeekKey, activeMonthKey]);

  // Self Ranks
  const myWealthEntry = useMemo(() => {
    const idx = rankedWealthUsers.findIndex((u) => u.isSelf);
    if (idx === -1) return null;
    return { ...rankedWealthUsers[idx], rank: idx + 1 };
  }, [rankedWealthUsers]);

  const myCoupleEntry = useMemo(() => {
    const idx = rankedCouples.findIndex((c) => c.isSelfPair);
    if (idx === -1) return null;
    return { ...rankedCouples[idx], rank: idx + 1 };
  }, [rankedCouples]);

  const myFamilyEntry = useMemo(() => {
    const activeFamId = Number(currentUser.familyId || 0);
    const idx = rankedFamilies.findIndex(
      ({ fam }) =>
        (activeFamId > 0 && Number(fam.id) === activeFamId) ||
        Number(fam.ownerId) === selfId ||
        (Array.isArray(fam.members) && fam.members.some((m) => Number(m.userId) === selfId))
    );
    if (idx === -1) return null;
    return { ...rankedFamilies[idx], rank: idx + 1 };
  }, [rankedFamilies, currentUser.familyId, selfId]);

  const showToastNotice = (msg: string) => {
    setHighlightSelfToast(msg);
    setTimeout(() => {
      setHighlightSelfToast(null);
    }, 3200);
  };

  const handleLocateMine = () => {
    if (mainSection === 'rooms') {
      showToastNotice(
        myWealthEntry
          ? `ترتيبك في قائمة الداعمين: المركز #${myWealthEntry.rank}`
          : 'أرسل الهدايا لتظهر في قائمة كبار الداعمين'
      );
      return;
    }

    if (mainSection === 'charm') {
      if (myCoupleEntry) {
        showToastNotice(`ترتيبك مع شريكك: المركز #${myCoupleEntry.rank}`);
        const el = document.getElementById(`cp-rank-row-${myCoupleEntry.rank}`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else if (myActiveCoupleFallback) {
        showToastNotice('لم تُسجَّل نقاط مودة لكما في هذه الفترة بعد');
      } else {
        showToastNotice('لم تنشئ علاقة السي بي بعد — اضغط «صفحة السي بي» للبدء');
      }
      return;
    }

    showToastNotice(
      myFamilyEntry
        ? `ترتيب عائلتك الحالي: المركز #${myFamilyEntry.rank}`
        : 'انضم إلى عائلة أو اجمع دعماً جديداً لتظهر في التصنيف'
    );
  };

  const openProfileSafe = (target: any) => {
    if (!onOpenUserProfile || !target) return;
    const resolved = target?.id
      ? target
      : target?.userId
      ? userLookup.get(Number(target.userId))
      : null;
    if (!resolved || !resolved.id) return;
    onClose();
    onOpenUserProfile(resolved);
  };

  const openFamilyDetailSafe = (fam?: Family | null, mode: 'detail' | 'create' = 'detail') => {
    onClose();
    if (onOpenFamilyTarget) {
      onOpenFamilyTarget(fam || null, mode);
    } else {
      onOpenFamily?.();
    }
  };

  if (!isOpen) return null;

  const renderRewardTierVisual = (tier: TopRankRewardTier) => {
    switch (tier.visualKind) {
      case 'top1':
        return (
          <div className="w-14 h-14 rounded-2xl bg-[#3A1629] border border-[#FDE047]/60 flex items-center justify-center shrink-0 overflow-hidden p-1">
            <CpSweetheartMedalArt size={44} />
          </div>
        );
      case 'top2':
        return (
          <div className="w-14 h-14 rounded-2xl bg-[#132548] border border-[#93C5FD]/50 flex items-center justify-center shrink-0 overflow-hidden p-1">
            <img
              src={RELATIONSHIP_PERK_SVGA_MAP.eternalMedalImg}
              alt={tier.title}
              className="w-11 h-11 object-contain"
            />
          </div>
        );
      case 'top3':
        return (
          <div className="w-14 h-14 rounded-2xl bg-[#0F2F28] border border-[#6EE7B7]/45 flex items-center justify-center shrink-0 overflow-hidden p-1">
            <img
              src={RELATIONSHIP_PERK_SVGA_MAP.crestMedalImg}
              alt={tier.title}
              className="w-12 h-12 object-contain"
            />
          </div>
        );
      case 'frame_pink':
        return (
          <div className="w-14 h-14 rounded-2xl bg-[#33132D] border border-[#F472B6]/45 flex items-center justify-center shrink-0 overflow-hidden p-1">
            <SvgaPlayerBox
              svgaUrl={RELATIONSHIP_PERK_SVGA_MAP.avatarFrame}
              loops={0}
              className="w-12 h-12"
            />
          </div>
        );
      case 'badge':
        return (
          <div className="w-14 h-14 rounded-2xl bg-[#27153F] border border-[#C4B5FD]/40 flex items-center justify-center shrink-0 overflow-hidden p-1">
            <img
              src={RELATIONSHIP_PERK_SVGA_MAP.devotionMedalImg}
              alt={tier.title}
              className="w-11 h-11 object-contain"
            />
          </div>
        );
      case 'ring':
        return (
          <div className="w-14 h-14 rounded-2xl bg-[#32210E] border border-[#FBBF24]/45 flex items-center justify-center shrink-0 overflow-hidden p-1">
            <RelationshipRingArt variant="cp" size={44} animated={false} />
          </div>
        );
      default:
        return (
          <div className="w-14 h-14 rounded-2xl bg-[#1D2230] border border-white/20 flex items-center justify-center shrink-0">
            <CoinEmblem3D className="w-9 h-9" />
          </div>
        );
    }
  };

  // Top 3 + rest slices
  const top1Wealth = rankedWealthUsers[0] || null;
  const top2Wealth = rankedWealthUsers[1] || null;
  const top3Wealth = rankedWealthUsers[2] || null;
  const restWealth = rankedWealthUsers.slice(3, 30);

  const top1Couple = rankedCouples[0] || null;
  const top2Couple = rankedCouples[1] || null;
  const top3Couple = rankedCouples[2] || null;
  const restCouples = rankedCouples.slice(3, 30);

  const top1Family = rankedFamilies[0] || null;
  const top2Family = rankedFamilies[1] || null;
  const top3Family = rankedFamilies[2] || null;
  const restFamilies = rankedFamilies.slice(3, 30);

  // Full-bleed background image & scrim matching active section
  const activeBgSrc =
    mainSection === 'family'
      ? palaceRankingBg
      : mainSection === 'charm'
      ? cpCelestialBg
      : supportersGoldBg;

  const activeScrim =
    mainSection === 'family'
      ? 'linear-gradient(180deg, rgba(20,14,5,0.52) 0%, rgba(20,14,5,0.22) 26%, rgba(18,12,4,0.88) 54%, #0E0903 90%)'
      : mainSection === 'charm'
      ? 'linear-gradient(180deg, rgba(35,10,32,0.52) 0%, rgba(44,12,38,0.24) 26%, rgba(30,8,28,0.88) 56%, #140514 92%)'
      : 'linear-gradient(180deg, rgba(16,12,7,0.52) 0%, rgba(18,13,6,0.25) 26%, rgba(13,10,6,0.9) 55%, #0A0704 92%)';

  const activeAccentHex =
    mainSection === 'charm' ? '#F9A8D4' : '#FDE047';

  return (
    <AnimatePresence>
      <motion.div
        key="unified-ranking-hub"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 14 }}
        transition={{ type: 'tween', duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="fixed inset-0 z-[125] flex flex-col font-sans select-none overflow-hidden text-white bg-[#0B0417]"
        dir={dir}
      >
        {/* Full-Bleed Architectural Throne-Hall Stage Backdrop */}
        <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
          <img
            key={activeBgSrc}
            src={activeBgSrc}
            alt=""
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-top opacity-90"
          />
          <div className="absolute inset-0" style={{ background: activeScrim }} />
          {/* Soft stage spotlight overhead */}
          <div
            className="absolute inset-x-0 top-0 h-72"
            style={{
              background:
                mainSection === 'charm'
                  ? 'radial-gradient(ellipse 65% 58% at 50% 24%, rgba(244,114,182,0.26) 0%, rgba(251,191,36,0.08) 48%, transparent 78%)'
                  : 'radial-gradient(ellipse 65% 58% at 50% 24%, rgba(253,224,71,0.22) 0%, rgba(217,119,6,0.08) 50%, transparent 78%)',
            }}
          />
        </div>

        {/* 1. CLEAN SYMMETRIC 3-ZONE TOP HEADER (Back | القائمة · السي بي · العائلة | Help — NO Search!) */}
        <header
          style={{ paddingTop: 'calc(0.55rem + var(--safe-top, env(safe-area-inset-top, 0px)))' }}
          className="relative z-20 w-full max-w-4xl mx-auto px-3 pb-1.5 flex items-center justify-between gap-2 shrink-0"
        >
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-full bg-black/35 hover:bg-black/55 border border-white/15 flex items-center justify-center text-white active:scale-95 transition-transform cursor-pointer shrink-0"
            aria-label="رجوع"
          >
            <ChevronRight size={22} className="stroke-[2.4] rtl-flip" />
          </button>

          <nav
            aria-label="أقسام الترتيب الرئيسية"
            className="flex items-center justify-center gap-6 sm:gap-10"
          >
            {(
              [
                { id: 'rooms', label: 'القائمة' },
                { id: 'charm', label: 'السي بي' },
                { id: 'family', label: 'العائلة' },
              ] as const
            ).map((tab) => {
              const isActive = mainSection === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMainSection(tab.id)}
                  className={`relative min-h-[44px] px-2 flex flex-col items-center justify-center whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    isActive
                      ? 'text-[17px] sm:text-[18px] font-black text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]'
                      : 'text-[14.5px] sm:text-[15px] font-bold text-white/70 hover:text-white'
                  }`}
                >
                  <span>{tab.label}</span>
                  {isActive && (
                    <motion.span
                      layoutId="ranking-hub-main-tab-bar"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      style={{ backgroundColor: activeAccentHex }}
                      className="mt-1 w-7 h-[3px] rounded-full shadow-[0_0_10px_rgba(253,224,71,0.65)]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => setShowHelpSheet(true)}
            aria-label="قواعد التصنيف"
            title="قواعد التصنيف"
            className="w-10 h-10 rounded-full bg-black/35 hover:bg-black/55 border border-white/15 flex items-center justify-center text-white active:scale-95 transition-transform cursor-pointer shrink-0"
          >
            <HelpCircle size={20} className="stroke-[2.2]" />
          </button>
        </header>

        {/* Inline locate toast */}
        {highlightSelfToast && (
          <div className="relative z-30 px-4 pb-1.5 max-w-md mx-auto w-full shrink-0">
            <div className="rounded-xl bg-[#181022]/95 border border-[#FDE047]/60 text-white text-xs font-black py-2 px-4 text-center shadow-lg">
              {highlightSelfToast}
            </div>
          </div>
        )}

        {/* 2. SCROLLABLE CONTENT */}
        <main
          style={{ paddingBottom: 'calc(5.5rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
          className="relative z-10 flex-1 min-h-0 overflow-y-auto px-3.5 sm:px-5 pt-1.5 w-full max-w-4xl mx-auto scrollbar-none"
        >
          {/* ======================== SECTION 1: القائمة (كبار الداعمين) ======================== */}
          {mainSection === 'rooms' && (
            <div className="space-y-4">
              {/* Clean Royal Period Controls */}
              <div className="flex flex-col items-center gap-2 max-w-sm mx-auto">

                <div className="w-full grid grid-cols-3 p-1 rounded-xl bg-black/40 border border-white/15">
                  {(
                    [
                      { id: 'day', label: 'يومي' },
                      { id: 'week', label: 'أسبوعي' },
                      { id: 'month', label: 'شهري' },
                    ] as const
                  ).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPeriodTab(p.id)}
                      className={`min-h-[34px] px-3 rounded-lg text-xs font-black transition-colors cursor-pointer whitespace-nowrap ${
                        periodTab === p.id
                          ? 'bg-white/95 text-[#1E0B36] shadow-sm'
                          : 'text-white/75 hover:text-white'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* كبار الداعمين (STRICTLY score > 0!) */}
              <>
                  {/* Always show opulent VIP Top 3 Podium */}
                  <section
                    aria-label="أفضل 3 داعمين"
                    className="grid grid-cols-3 items-end gap-2 pt-3 pb-1 max-w-xl mx-auto"
                  >
                    <button
                      type="button"
                      disabled={!top2Wealth}
                      onClick={() => top2Wealth && openProfileSafe(top2Wealth.user)}
                      className="flex flex-col items-center cursor-pointer disabled:cursor-default"
                    >
                      <RoyalCrownPodiumAvatar
                        rank={2}
                        src={top2Wealth?.user.avatar}
                        alt={top2Wealth?.user.name || 'المركز 2'}
                        isEmpty={!top2Wealth}
                      />
                      <div className="w-full mt-2 pt-2.5 pb-3 px-2 rounded-2xl bg-gradient-to-b from-[#1E293B]/90 to-[#0D1321]/95 border border-[#CBD5E1]/40 text-center space-y-1 shadow-xl">
                        <div className="text-[11px] sm:text-xs font-black text-white truncate">
                          {top2Wealth?.user.name || 'مقعد متاح'}
                        </div>
                        <div className="flex items-center justify-center gap-1 text-[11px] font-black text-[#FDE047] tabular-nums" dir="ltr">
                          <CoinEmblem3D className="w-3.5 h-3.5 shrink-0" />
                          <span>{top2Wealth ? formatScoreCompact(top2Wealth.score) : '—'}</span>
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      disabled={!top1Wealth}
                      onClick={() => top1Wealth && openProfileSafe(top1Wealth.user)}
                      className="flex flex-col items-center -mt-3 cursor-pointer disabled:cursor-default"
                    >
                      <RoyalCrownPodiumAvatar
                        rank={1}
                        src={top1Wealth?.user.avatar}
                        alt={top1Wealth?.user.name || 'المركز 1'}
                        isEmpty={!top1Wealth}
                      />
                      <div className="w-full mt-2 pt-3 pb-3.5 px-2 rounded-2xl bg-gradient-to-b from-[#4B2B05]/92 via-[#2E1903]/95 to-[#160B02]/95 border border-[#FDE047]/70 text-center space-y-1 shadow-[0_14px_28px_rgba(0,0,0,0.65)]">
                        <div className="text-xs sm:text-[13px] font-black text-[#FFFBEB] truncate">
                          {top1Wealth?.user.name || 'العرش شاغر'}
                        </div>
                        <div className="flex items-center justify-center gap-1 text-xs font-black text-[#FDE047] tabular-nums" dir="ltr">
                          <CoinEmblem3D className="w-4 h-4 shrink-0" />
                          <span>{top1Wealth ? formatScoreCompact(top1Wealth.score) : '—'}</span>
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      disabled={!top3Wealth}
                      onClick={() => top3Wealth && openProfileSafe(top3Wealth.user)}
                      className="flex flex-col items-center cursor-pointer disabled:cursor-default"
                    >
                      <RoyalCrownPodiumAvatar
                        rank={3}
                        src={top3Wealth?.user.avatar}
                        alt={top3Wealth?.user.name || 'المركز 3'}
                        isEmpty={!top3Wealth}
                      />
                      <div className="w-full mt-2 pt-2.5 pb-3 px-2 rounded-2xl bg-gradient-to-b from-[#3E1807]/90 to-[#1B0A03]/95 border border-[#FDBA74]/40 text-center space-y-1 shadow-xl">
                        <div className="text-[11px] sm:text-xs font-black text-white truncate">
                          {top3Wealth?.user.name || 'مقعد متاح'}
                        </div>
                        <div className="flex items-center justify-center gap-1 text-[11px] font-black text-[#FDE047] tabular-nums" dir="ltr">
                          <CoinEmblem3D className="w-3.5 h-3.5 shrink-0" />
                          <span>{top3Wealth ? formatScoreCompact(top3Wealth.score) : '—'}</span>
                        </div>
                      </div>
                    </button>
                  </section>

                  {rankedWealthUsers.length === 0 ? (
                    <div className="rounded-3xl bg-[#140E06]/88 border border-[#FDE047]/30 p-7 text-center space-y-2.5 max-w-md mx-auto shadow-xl">
                      <Trophy size={30} className="text-[#FDE047] mx-auto" />
                      <h3 className="text-sm font-black text-white">
                        لا يوجد داعمون في {PERIOD_LABELS[periodTab]} حتى الآن
                      </h3>
                      <p className="text-xs text-[#E7D8B6]/80 leading-relaxed">
                        لا يظهر في هذه القائمة إلا من قدّم دعماً فعلياً بالهدايا خلال الفترة المحددة. كن أول من يتصدر العرش!
                      </p>
                    </div>
                  ) : restWealth.length > 0 ? (
                    <section
                      aria-label="بقية كبار الداعمين"
                      className="grid grid-cols-1 lg:grid-cols-2 gap-2.5"
                    >
                      {restWealth.map((item, idx) => {
                        const rankNum = idx + 4;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => openProfileSafe(item.user)}
                            className={`w-full rounded-2xl px-3.5 py-2.5 border flex items-center justify-between gap-2.5 text-start cursor-pointer active:scale-[0.99] transition-colors ${
                              item.isSelf
                                ? 'bg-[#2B1F09]/92 border-[#FDE047]/70 shadow-[0_6px_18px_rgba(253,224,71,0.16)]'
                                : 'bg-[#130D06]/85 border-[#CA8A04]/25 hover:bg-[#1E150A]/92'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                              <span className="w-6 text-center text-sm font-black text-[#FDE047] tabular-nums shrink-0">
                                {rankNum < 10 ? `0${rankNum}` : rankNum}
                              </span>
                              <SafeLuxuryAvatar
                                src={item.user.avatar}
                                alt={item.user.name}
                                className="w-10 h-10 rounded-full border border-[#FDE047]/45 shrink-0"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1 flex-wrap">
                                  {item.flag && (
                                    <span className="shrink-0">
                                      <CountryFlagBadge value={item.flag} flagOnly />
                                    </span>
                                  )}
                                  <span data-no-translate="true" className="text-xs sm:text-sm font-black text-white truncate">
                                    {item.user.name}
                                  </span>
                                  <StaffRoleBadge user={item.user} size="xs" showRoleFallback />
                                </div>
                                <div className="mt-0.5 flex items-center gap-2">
                                  <IdBadgeChip id={item.user.id} size="xs" variant="dark" />
                                  <span className="text-[10px] text-[#E7D8B6]/70 tabular-nums">
                                    Lv.{item.user.wealthLevel || item.user.level || 1}
                                  </span>
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0" dir="ltr">
                              <CoinEmblem3D className="w-4 h-4 shrink-0" />
                              <span className="text-xs sm:text-sm font-black text-[#FDE047] tabular-nums">
                                {formatScoreCompact(item.score)}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </section>
                  ) : null}
                </>
            </div>
          )}

          {/* ======================== SECTION 2: السي بي (WITHOUT الجاذبية — ALWAYS 2 PARTNER SLOTS!) ======================== */}
          {mainSection === 'charm' && (
            <div className="space-y-4">
              {/* Centered Period Switcher + Clean Action Strip (NO floating overlap, NO الجاذبية!) */}
              <div className="flex flex-col items-center gap-2 max-w-sm mx-auto">
                <div className="w-full grid grid-cols-3 p-1 rounded-xl bg-black/45 border border-[#F9A8D4]/35">
                  {(
                    [
                      { id: 'day', label: 'يومي' },
                      { id: 'week', label: 'أسبوعي' },
                      { id: 'month', label: 'شهري' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setPeriodTab(item.id)}
                      className={`min-h-[36px] px-3 rounded-lg text-xs font-black transition-colors cursor-pointer whitespace-nowrap ${
                        periodTab === item.id
                          ? 'bg-gradient-to-b from-[#FCE7F3] to-[#F472B6] text-[#500724] shadow-sm'
                          : 'text-white/80 hover:text-white'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                {/* Symmetric Quick Tools Row */}
                <div className="w-full grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setShowScheduleSheet(true)}
                    className="min-h-[34px] px-2 rounded-xl bg-[#1F0B1E]/80 hover:bg-[#31122F] border border-[#F9A8D4]/30 text-[#FCE7F3] text-[11px] font-bold flex items-center justify-center gap-1.5 active:scale-95 transition-transform cursor-pointer whitespace-nowrap"
                  >
                    <Clock size={13} className="shrink-0 text-[#F9A8D4]" />
                    <span>التوقيت</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleLocateMine}
                    className="min-h-[34px] px-2 rounded-xl bg-[#1F0B1E]/80 hover:bg-[#31122F] border border-[#F9A8D4]/30 text-[#FCE7F3] text-[11px] font-bold flex items-center justify-center gap-1.5 active:scale-95 transition-transform cursor-pointer whitespace-nowrap"
                  >
                    <MapPin size={13} className="shrink-0 text-[#F9A8D4]" />
                    <span>ترتيبي</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowRewardsSheet(true)}
                    className="min-h-[34px] px-2 rounded-xl bg-[#2C1408]/85 hover:bg-[#3D1D0B] border border-[#FDE047]/45 text-[#FEF08A] text-[11px] font-black flex items-center justify-center gap-1.5 active:scale-95 transition-transform cursor-pointer whitespace-nowrap"
                  >
                    <Gift size={13} className="shrink-0 text-[#FDE047]" />
                    <span>الجوائز</span>
                  </button>
                </div>
              </div>

              <section aria-label="أفضل 3 ثنائيات السي بي">
                <div className="grid grid-cols-3 items-end gap-1.5 sm:gap-3 pt-4 pb-1 max-w-xl mx-auto">
                  {/* Rank 2 (Right in RTL) */}
                  <div id="cp-rank-row-2" className="min-w-0 w-full flex flex-col items-center">
                    <div className="relative z-10 w-full">
                      <CpLuxuryPodiumFrame
                        rank={2}
                        avatarLeft={top2Couple?.userB.avatar}
                        nameLeft={top2Couple?.userB.name}
                        avatarRight={top2Couple?.userA.avatar}
                        nameRight={top2Couple?.userA.name}
                        isEmpty={!top2Couple}
                        onClick={() =>
                          top2Couple
                            ? openProfileSafe(top2Couple.userA.userObj)
                            : onOpenRelationship && (onClose(), onOpenRelationship())
                        }
                      />
                    </div>
                    <div className="w-full min-w-0 mt-1.5 pt-2.5 pb-2.5 px-1.5 rounded-2xl bg-gradient-to-b from-[#172554]/88 to-[#0B1228]/95 border border-[#93C5FD]/40 text-center min-h-[92px] flex flex-col justify-between shadow-xl">
                      <div className="space-y-0.5 min-h-[32px] flex flex-col justify-center">
                        {top2Couple ? (
                          <>
                            <div className="text-[11px] font-black text-white truncate">
                              {top2Couple.userA.name}
                            </div>
                            <div className="text-[10.5px] font-bold text-[#BFDBFE] truncate">
                              {top2Couple.userB.name}
                            </div>
                          </>
                        ) : (
                          <div className="text-[10.5px] font-bold text-white/75 truncate">
                            مقعد ثنائي متاح
                          </div>
                        )}
                      </div>
                      <div className="flex items-center justify-center gap-1 pt-1" dir="ltr">
                        <HeartWaveChip size={16} />
                        <span className="text-[13px] font-black text-white tabular-nums">
                          {top2Couple ? formatScoreCompact(top2Couple.score) : '—'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Rank 1 (Elevated Center — strictly contained inside column 2) */}
                  <div id="cp-rank-row-1" className="min-w-0 w-full flex flex-col items-center">
                    <div className="relative z-10 w-full -translate-y-1">
                      <CpLuxuryPodiumFrame
                        rank={1}
                        avatarLeft={top1Couple?.userB.avatar}
                        nameLeft={top1Couple?.userB.name}
                        avatarRight={top1Couple?.userA.avatar}
                        nameRight={top1Couple?.userA.name}
                        isEmpty={!top1Couple}
                        onClick={() =>
                          top1Couple
                            ? openProfileSafe(top1Couple.userA.userObj)
                            : onOpenRelationship && (onClose(), onOpenRelationship())
                        }
                      />
                    </div>
                    <div className="w-full min-w-0 mt-1 pt-3 pb-3 px-1.5 rounded-2xl bg-gradient-to-b from-[#5B133D]/92 via-[#3A0B27]/95 to-[#1E0616]/95 border border-[#FDE047]/70 text-center min-h-[108px] flex flex-col justify-between shadow-[0_14px_30px_rgba(0,0,0,0.65)]">
                      <div className="space-y-0.5 min-h-[36px] flex flex-col justify-center">
                        {top1Couple ? (
                          <>
                            <div className="text-xs font-black text-[#FFFBEB] truncate">
                              {top1Couple.userA.name}
                            </div>
                            <div className="text-[11px] font-bold text-[#FBCFE8] truncate">
                              {top1Couple.userB.name}
                            </div>
                          </>
                        ) : (
                          <div className="text-[11px] font-black text-[#FCE7F3] truncate">
                            العرش بانتظاركما
                          </div>
                        )}
                      </div>
                      <div className="flex items-center justify-center gap-1 pt-1" dir="ltr">
                        <HeartWaveChip size={18} />
                        <span className="text-[15px] font-black text-[#FDE047] tabular-nums">
                          {top1Couple ? formatScoreCompact(top1Couple.score) : '—'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Rank 3 (Left in RTL) */}
                  <div id="cp-rank-row-3" className="min-w-0 w-full flex flex-col items-center">
                    <div className="relative z-10 w-full">
                      <CpLuxuryPodiumFrame
                        rank={3}
                        avatarLeft={top3Couple?.userB.avatar}
                        nameLeft={top3Couple?.userB.name}
                        avatarRight={top3Couple?.userA.avatar}
                        nameRight={top3Couple?.userA.name}
                        isEmpty={!top3Couple}
                        onClick={() =>
                          top3Couple
                            ? openProfileSafe(top3Couple.userA.userObj)
                            : onOpenRelationship && (onClose(), onOpenRelationship())
                        }
                      />
                    </div>
                    <div className="w-full min-w-0 mt-1.5 pt-2.5 pb-2.5 px-1.5 rounded-2xl bg-gradient-to-b from-[#4A1C0D]/88 to-[#220C06]/95 border border-[#FDBA74]/40 text-center min-h-[92px] flex flex-col justify-between shadow-xl">
                      <div className="space-y-0.5 min-h-[32px] flex flex-col justify-center">
                        {top3Couple ? (
                          <>
                            <div className="text-[11px] font-black text-white truncate">
                              {top3Couple.userA.name}
                            </div>
                            <div className="text-[10.5px] font-bold text-[#FED7AA] truncate">
                              {top3Couple.userB.name}
                            </div>
                          </>
                        ) : (
                          <div className="text-[10.5px] font-bold text-white/75 truncate">
                            مقعد ثنائي متاح
                          </div>
                        )}
                      </div>
                      <div className="flex items-center justify-center gap-1 pt-1" dir="ltr">
                        <HeartWaveChip size={16} />
                        <span className="text-[13px] font-black text-white tabular-nums">
                          {top3Couple ? formatScoreCompact(top3Couple.score) : '—'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Rows 4+ with twin partner avatars + classic white heart between them */}
                {restCouples.length > 0 && (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 mt-3">
                    {restCouples.map((item, idx) => {
                      const rankNum = idx + 4;
                      const rankLabel = rankNum < 10 ? `0${rankNum}` : String(rankNum);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          id={`cp-rank-row-${rankNum}`}
                          onClick={() => openProfileSafe(item.userA.userObj)}
                          className={`rounded-2xl px-3.5 py-2.5 border flex items-center justify-between gap-2.5 text-start cursor-pointer active:scale-[0.99] transition-colors ${
                            item.isSelfPair
                              ? 'bg-[#461335]/92 border-[#FDE047]/70 shadow-[0_6px_18px_rgba(244,114,182,0.25)]'
                              : 'bg-[#1B081B]/86 border-[#F9A8D4]/25 hover:bg-[#2A0D28]/92'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <span className="w-6 text-center text-sm font-black text-[#F9A8D4] tabular-nums shrink-0">
                              {rankLabel}
                            </span>

                            <CpTwinAvatars
                              avatarLeft={item.userB.avatar}
                              nameLeft={item.userB.name}
                              avatarRight={item.userA.avatar}
                              nameRight={item.userA.name}
                              sizeClass="w-9 h-9"
                              heartSizeClass="w-5 h-5"
                              heartIconSize={10}
                              borderClass="border-[1.8px] border-[#FDE68A]/85"
                            />

                            <div className="min-w-0 flex-1">
                              <div data-no-translate="true" className="text-[12.5px] font-black text-white truncate">
                                {item.userA.name}
                              </div>
                              <div data-no-translate="true" className="text-[11.5px] font-bold text-[#FBCFE8]/90 truncate">
                                {item.userB.name}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0" dir="ltr">
                            <HeartWaveChip size={16} />
                            <span className="text-xs sm:text-sm font-black text-[#FDE047] tabular-nums">
                              {formatScoreCompact(item.score)}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {rankedCouples.length === 0 && (
                  <div className="rounded-3xl bg-[#1D091D]/88 border border-[#F9A8D4]/30 p-6 text-center space-y-3 mt-3 max-w-md mx-auto shadow-xl">
                    <div className="mx-auto w-14 h-14 flex items-center justify-center">
                      <CpSweetheartMedalArt size={50} />
                    </div>
                    <h3 className="text-sm font-black text-white">
                      لا توجد ثنائيات بدعم خلال {PERIOD_LABELS[periodTab]} حتى الآن
                    </h3>
                    <p className="text-xs text-[#FBCFE8]/85 leading-relaxed">
                      ارتبط بشريكك وتبادلا الهدايا لتتصدر صورتاكما معاً عرش المركز الأول وتحصلان على الجوائز الملكية!
                    </p>
                    {onOpenRelationship && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenRelationship();
                        }}
                        className="min-h-[44px] px-6 rounded-xl bg-gradient-to-b from-[#F472B6] to-[#BE185D] text-white text-xs font-black shadow-lg active:scale-95 transition-transform cursor-pointer"
                      >
                        صفحة الارتباط
                      </button>
                    )}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ======================== SECTION 3: العائلة (ترتيب العائلات الملكي) ======================== */}
          {mainSection === 'family' && (
            <div className="space-y-4">
              <div className="max-w-sm mx-auto">
                <div className="grid grid-cols-4 p-1 rounded-xl bg-black/50 border border-[#CA8A04]/45">
                  {(
                    [
                      { id: 'day', label: 'يومي' },
                      { id: 'week', label: 'أسبوعي' },
                      { id: 'month', label: 'شهري' },
                      { id: 'level', label: 'مستوى' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFamilySortTab(tab.id)}
                      className={`min-h-[36px] px-2 rounded-lg text-xs font-black transition-colors cursor-pointer whitespace-nowrap ${
                        familySortTab === tab.id
                          ? 'bg-gradient-to-b from-[#FEF08A] to-[#D97706] text-[#3B1702] shadow-sm'
                          : 'text-[#E7D8B6]/85 hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* TOP 3 WINGED ROYAL PODIUM */}
              <section
                aria-label="أفضل 3 عائلات"
                className="grid grid-cols-3 items-start gap-1.5 pt-2 pb-3 max-w-xl mx-auto"
              >
                {/* Rank 2 */}
                <div className="flex flex-col items-center mt-10">
                  <button
                    type="button"
                    disabled={!top2Family}
                    onClick={() =>
                      top2Family && openFamilyDetailSafe(top2Family.fam, 'detail')
                    }
                    className="w-full flex flex-col items-center group cursor-pointer disabled:cursor-default focus:outline-none"
                  >
                    <div className="-mb-4 relative z-20 transition-transform group-active:scale-95">
                      <WingedPodiumAvatar
                        rank={2}
                        src={top2Family ? resolveFamilyImageSrc(top2Family.fam.image) : undefined}
                        alt={top2Family?.fam.name || 'المركز الثاني'}
                        isEmpty={!top2Family}
                      />
                    </div>
                    <div
                      className="w-full pt-6 pb-5 px-1.5 text-center relative z-10 border-x border-t border-[#93C5FD]/55 shadow-[0_12px_24px_rgba(0,0,0,0.65)]"
                      style={{
                        background:
                          'linear-gradient(180deg, #1E40AF 0%, #1E3A8A 62%, #172554 100%)',
                        clipPath: 'polygon(0 0, 100% 0, 100% 87%, 50% 100%, 0 87%)',
                      }}
                    >
                      <div className="flex items-center justify-center gap-1 min-w-0 px-0.5">
                        {top2Family?.flag && (
                          <span className="text-xs shrink-0 inline-flex items-center">
                            <CountryFlagBadge value={top2Family.flag} flagOnly />
                          </span>
                        )}
                        <span className="text-[11px] font-black text-white truncate">
                          {top2Family ? top2Family.fam.name : 'مقعد متاح'}
                        </span>
                      </div>
                      <div className="mt-1.5 flex items-center justify-center gap-1" dir="ltr">
                        <ExpHexBadge size={18} />
                        <span className="text-[11px] sm:text-xs font-black text-[#FDE047] tabular-nums truncate">
                          {top2Family ? formatRankingExp(top2Family.metricValue) : '—'}
                        </span>
                      </div>
                      <div className="mt-2 flex justify-center">
                        {top2Family ? (
                          <FamilyRankTagRibbon
                            badge={top2Family.fam.badge}
                            level={top2Family.tier.level}
                            variantIndex={1}
                            compact
                          />
                        ) : (
                          <span className="text-[9px] font-bold text-white/50">TOP 2</span>
                        )}
                      </div>
                    </div>
                  </button>
                </div>

                {/* Rank 1 */}
                <div className="flex flex-col items-center mt-0">
                  <button
                    type="button"
                    disabled={!top1Family}
                    onClick={() =>
                      top1Family && openFamilyDetailSafe(top1Family.fam, 'detail')
                    }
                    className="w-full flex flex-col items-center group cursor-pointer disabled:cursor-default focus:outline-none"
                  >
                    <div className="-mb-4 relative z-20 transition-transform group-active:scale-95">
                      <WingedPodiumAvatar
                        rank={1}
                        src={top1Family ? resolveFamilyImageSrc(top1Family.fam.image) : undefined}
                        alt={top1Family?.fam.name || 'المركز الأول'}
                        isEmpty={!top1Family}
                      />
                    </div>
                    <div
                      className="w-full pt-6 pb-6 px-1.5 text-center relative z-10 border-x border-t border-[#FDE047]/75 shadow-[0_14px_28px_rgba(0,0,0,0.75)]"
                      style={{
                        background:
                          'linear-gradient(180deg, #B91C1C 0%, #881337 58%, #450A0A 100%)',
                        clipPath: 'polygon(0 0, 100% 0, 100% 87%, 50% 100%, 0 87%)',
                      }}
                    >
                      <div className="flex items-center justify-center gap-1 min-w-0 px-0.5">
                        {top1Family?.flag && (
                          <span className="text-xs shrink-0 inline-flex items-center">
                            <CountryFlagBadge value={top1Family.flag} flagOnly />
                          </span>
                        )}
                        <span className="text-xs font-black text-[#FFFBEB] truncate">
                          {top1Family ? top1Family.fam.name : 'العرش شاغر'}
                        </span>
                      </div>
                      <div className="mt-1.5 flex items-center justify-center gap-1" dir="ltr">
                        <ExpHexBadge size={20} />
                        <span className="text-xs sm:text-[13px] font-black text-[#FDE047] tabular-nums truncate">
                          {top1Family ? formatRankingExp(top1Family.metricValue) : '—'}
                        </span>
                      </div>
                      <div className="mt-2.5 flex justify-center">
                        {top1Family ? (
                          <FamilyRankTagRibbon
                            badge={top1Family.fam.badge}
                            level={top1Family.tier.level}
                            variantIndex={0}
                            compact
                          />
                        ) : (
                          <span className="text-[9px] font-bold text-white/50">TOP 1</span>
                        )}
                      </div>
                    </div>
                  </button>
                </div>

                {/* Rank 3 */}
                <div className="flex flex-col items-center mt-12">
                  <button
                    type="button"
                    disabled={!top3Family}
                    onClick={() =>
                      top3Family && openFamilyDetailSafe(top3Family.fam, 'detail')
                    }
                    className="w-full flex flex-col items-center group cursor-pointer disabled:cursor-default focus:outline-none"
                  >
                    <div className="-mb-4 relative z-20 transition-transform group-active:scale-95">
                      <WingedPodiumAvatar
                        rank={3}
                        src={top3Family ? resolveFamilyImageSrc(top3Family.fam.image) : undefined}
                        alt={top3Family?.fam.name || 'المركز الثالث'}
                        isEmpty={!top3Family}
                      />
                    </div>
                    <div
                      className="w-full pt-6 pb-5 px-1.5 text-center relative z-10 border-x border-t border-[#FDA4AF]/55 shadow-[0_12px_24px_rgba(0,0,0,0.65)]"
                      style={{
                        background:
                          'linear-gradient(180deg, #9A3412 0%, #7F1D1D 60%, #450A0A 100%)',
                        clipPath: 'polygon(0 0, 100% 0, 100% 87%, 50% 100%, 0 87%)',
                      }}
                    >
                      <div className="flex items-center justify-center gap-1 min-w-0 px-0.5">
                        {top3Family?.flag && (
                          <span className="text-xs shrink-0 inline-flex items-center">
                            <CountryFlagBadge value={top3Family.flag} flagOnly />
                          </span>
                        )}
                        <span className="text-[11px] font-black text-white truncate">
                          {top3Family ? top3Family.fam.name : 'مقعد متاح'}
                        </span>
                      </div>
                      <div className="mt-1.5 flex items-center justify-center gap-1" dir="ltr">
                        <ExpHexBadge size={18} />
                        <span className="text-[11px] sm:text-xs font-black text-[#FDE047] tabular-nums truncate">
                          {top3Family ? formatRankingExp(top3Family.metricValue) : '—'}
                        </span>
                      </div>
                      <div className="mt-2 flex justify-center">
                        {top3Family ? (
                          <FamilyRankTagRibbon
                            badge={top3Family.fam.badge}
                            level={top3Family.tier.level}
                            variantIndex={2}
                            compact
                          />
                        ) : (
                          <span className="text-[9px] font-bold text-white/50">TOP 3</span>
                        )}
                      </div>
                    </div>
                  </button>
                </div>
              </section>

              {rankedFamilies.length === 0 ? (
                <div className="rounded-3xl bg-[#181106]/90 border border-[#CA8A04]/45 p-7 text-center shadow-xl max-w-md mx-auto space-y-2">
                  <Trophy size={32} className="text-[#FACC15] mx-auto opacity-90" />
                  <p className="text-sm font-black text-white">
                    {familySortTab === 'level'
                      ? 'لا توجد عائلات مسجلة بعد'
                      : `لا يوجد دعم عائلات خلال ${PERIOD_LABELS[familySortTab]} حتى الآن`}
                  </p>
                  <p className="text-xs text-[#D6C39A] leading-relaxed">
                    أسس عائلة أو ادعم عائلتك الحالية لتصعد إلى عرش الصدارة الملكي.
                  </p>
                </div>
              ) : restFamilies.length > 0 ? (
                /* LUXURY OBSIDIAN-BRONZE & CHAMPAGNE-GOLD ROWS (4+) */
                <section
                  aria-label="بقية تصنيف العائلات"
                  className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 mt-1"
                >
                  {restFamilies.map((item, idx) => {
                    const rankNum = idx + 4;
                    const isMyFam = myFamilyEntry?.fam.id === item.fam.id;
                    return (
                      <button
                        key={item.fam.id}
                        type="button"
                        onClick={() => openFamilyDetailSafe(item.fam, 'detail')}
                        className={`w-full rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-start cursor-pointer active:scale-[0.99] transition-colors border ${
                          isMyFam
                            ? 'bg-[#2C1E08]/92 border-[#FDE047]/75 shadow-[0_6px_18px_rgba(250,204,21,0.2)]'
                            : 'bg-[#171106]/88 border-[#CA8A04]/30 hover:bg-[#231909]/92'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <span className="w-6 text-center text-sm font-black text-[#FDE047] tabular-nums shrink-0">
                            {rankNum < 10 ? `0${rankNum}` : rankNum}
                          </span>

                          <SafeLuxuryAvatar
                            src={resolveFamilyImageSrc(item.fam.image)}
                            alt={item.fam.name}
                            className="w-11 h-11 rounded-xl border border-[#CA8A04]/50 bg-[#1D1408] shrink-0"
                          />

                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center gap-1 min-w-0">
                              {item.flag && (
                                <span className="text-sm shrink-0 leading-none inline-flex items-center">
                                  <CountryFlagBadge value={item.flag} flagOnly />
                                </span>
                              )}
                              <span data-no-translate="true" className="text-sm font-black text-[#FFFBEB] truncate">
                                {item.fam.name}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <FamilyRankTagRibbon
                                badge={item.fam.badge}
                                level={item.tier.level}
                                variantIndex={idx + 2}
                                compact
                              />
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0" dir="ltr">
                          <ExpHexBadge size={20} />
                          <div className="text-left">
                            <div className="text-xs sm:text-sm font-black text-[#FDE047] tabular-nums">
                              {formatRankingExp(item.metricValue)}
                            </div>
                            {familySortTab === 'level' && (
                              <div className="text-[10px] font-bold text-[#D6C39A] tabular-nums">
                                Lv.{item.tier.level}
                              </div>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </section>
              ) : null}
            </div>
          )}
        </main>

        {/* Quick actions moved into symmetric inline row under period switcher on CP tab */}

        {/* 3. STICKY BOTTOM BAR */}
        <footer
          style={{ paddingBottom: 'calc(0.55rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
          className="fixed bottom-0 left-0 right-0 z-30 flex justify-center pointer-events-none"
        >
          <div
            className={`pointer-events-auto w-full max-w-4xl px-4 py-2.5 border-t shadow-[0_-8px_24px_rgba(0,0,0,0.55)] flex items-center justify-between gap-3 ${
              mainSection === 'family'
                ? 'bg-[#171005]/95 border-[#CA8A04]/50'
                : mainSection === 'charm'
                ? 'bg-[#1D081D]/95 border-[#F9A8D4]/35'
                : 'bg-[#120C06]/95 border-[#FDE047]/35'
            }`}
          >
            {mainSection === 'rooms' && (
              <>
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <span className="w-7 text-center text-sm font-black text-[#FDE047] tabular-nums shrink-0">
                    {myWealthEntry ? `#${myWealthEntry.rank}` : '—'}
                  </span>
                  <SafeLuxuryAvatar
                    src={currentUser.avatar}
                    alt={currentUser.name}
                    className="w-10 h-10 rounded-full border border-[#FDE047]/45 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-black text-white truncate">
                      {currentUser.name}
                    </div>
                    <div className="text-[11px] text-[#FDE68A]/85 tabular-nums truncate">
                      {myWealthEntry
                        ? `${formatScoreCompact(myWealthEntry.score)} نقطة دعم`
                        : `لم تدعم خلال ${PERIOD_LABELS[periodTab]} بعد`}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openProfileSafe(currentUser)}
                  className="min-h-[40px] px-4 rounded-xl bg-gradient-to-b from-[#FEF08A] to-[#D97706] text-[#3B1702] text-xs font-black whitespace-nowrap shrink-0 cursor-pointer active:scale-95 transition-transform"
                >
                  عرض ملفي
                </button>
              </>
            )}

            {mainSection === 'charm' && (
              <>
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <span className="w-7 text-center text-sm font-black text-[#FDE047] tabular-nums shrink-0">
                    {myCoupleEntry ? `#${myCoupleEntry.rank}` : '—'}
                  </span>
                  {myCoupleEntry ? (
                    <CpTwinAvatars
                      avatarLeft={myCoupleEntry.userB.avatar}
                      nameLeft={myCoupleEntry.userB.name}
                      avatarRight={myCoupleEntry.userA.avatar}
                      nameRight={myCoupleEntry.userA.name}
                      sizeClass="w-8 h-8"
                      heartSizeClass="w-5 h-5"
                      heartIconSize={10}
                    />
                  ) : myActiveCoupleFallback ? (
                    <CpTwinAvatars
                      avatarLeft={myActiveCoupleFallback.userB.avatar}
                      nameLeft={myActiveCoupleFallback.userB.name}
                      avatarRight={myActiveCoupleFallback.userA.avatar}
                      nameRight={myActiveCoupleFallback.userA.name}
                      sizeClass="w-8 h-8"
                      heartSizeClass="w-5 h-5"
                      heartIconSize={10}
                    />
                  ) : (
                    <CpTwinAvatars
                      isEmpty
                      sizeClass="w-8 h-8"
                      heartSizeClass="w-5 h-5"
                      heartIconSize={10}
                    />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-black text-white truncate">
                      {myCoupleEntry
                        ? `${myCoupleEntry.userA.name} ♥ ${myCoupleEntry.userB.name}`
                        : myActiveCoupleFallback
                        ? `${myActiveCoupleFallback.userA.name} ♥ ${myActiveCoupleFallback.userB.name}`
                        : currentUser.name}
                    </div>
                    <div className="text-[11px] text-[#FBCFE8]/85 tabular-nums truncate">
                      {myCoupleEntry
                        ? `${formatScoreCompact(myCoupleEntry.score)} نقطة مودة`
                        : myActiveCoupleFallback
                        ? `لا توجد نقاط خلال ${PERIOD_LABELS[periodTab]} بعد`
                        : 'لم ترتبط بعلاقة السي بي بعد'}
                    </div>
                  </div>
                </div>
                {onOpenRelationship && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenRelationship();
                    }}
                    className="min-h-[40px] px-4 rounded-xl bg-gradient-to-b from-[#F472B6] to-[#BE185D] text-white text-xs font-black whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 active:scale-95 transition-transform"
                  >
                    <Heart size={13} className="fill-white text-white" />
                    <span>الارتباط</span>
                  </button>
                )}
              </>
            )}

            {mainSection === 'family' && (
              <>
                {myFamilyEntry ? (
                  <>
                    <button
                      type="button"
                      onClick={() => openFamilyDetailSafe(myFamilyEntry.fam, 'detail')}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-start cursor-pointer"
                    >
                      <span className="w-7 text-center text-sm font-black text-[#FDE047] tabular-nums shrink-0">
                        {myFamilyEntry.rank > 99 ? '+99' : myFamilyEntry.rank}
                      </span>
                      <SafeLuxuryAvatar
                        src={resolveFamilyImageSrc(myFamilyEntry.fam.image)}
                        alt={myFamilyEntry.fam.name}
                        className="w-10 h-10 rounded-full border border-[#FDE047]/60 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1 min-w-0">
                          {myFamilyEntry.flag && (
                            <span className="text-sm shrink-0 leading-none inline-flex items-center">
                              <CountryFlagBadge value={myFamilyEntry.flag} flagOnly />
                            </span>
                          )}
                          <span data-no-translate="true" className="text-xs sm:text-sm font-black text-white truncate">
                            {myFamilyEntry.fam.name}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#FDE68A] tabular-nums flex items-center gap-1.5">
                          <ExpHexBadge size={14} />
                          <span>{formatRankingExp(myFamilyEntry.metricValue)}</span>
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => openFamilyDetailSafe(myFamilyEntry.fam, 'detail')}
                      className="min-h-[40px] px-4 rounded-xl bg-gradient-to-b from-[#FEF08A] to-[#D97706] text-[#3B1702] text-xs font-black whitespace-nowrap shrink-0 cursor-pointer active:scale-95 transition-transform"
                    >
                      قصر عائلتي
                    </button>
                  </>
                ) : (
                  <>
                    <span className="text-xs font-bold text-[#D6C39A] truncate">
                      انضم إلى عائلة أو ادعمها لتتصدر التصنيف الملكي
                    </span>
                    <button
                      type="button"
                      onClick={() => openFamilyDetailSafe(null, 'create')}
                      className="min-h-[40px] px-4 rounded-xl bg-gradient-to-b from-[#FEF08A] to-[#D97706] text-[#3B1702] text-xs font-black whitespace-nowrap shrink-0 cursor-pointer active:scale-95 transition-transform"
                    >
                      تأسيس عائلة
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        </footer>

        {/* SHEET: TOP 1 - TOP 10 REWARDS (Dark Luxury Edition) */}
        <AnimatePresence>
          {showRewardsSheet && (
            <SwipeBottomSheet
              isOpen={showRewardsSheet}
              onClose={() => setShowRewardsSheet(false)}
              headerDragHeight={76}
              overlayClassName="fixed inset-0 z-[150] flex items-end justify-center"
              backdropClassName="fixed inset-0 bg-black/72"
              sheetClassName="relative z-10 w-full max-w-md bg-[#16081A] border-t border-[#FDE047]/45 rounded-t-[30px] max-h-[85dvh] flex flex-col overflow-hidden"
            >
                <div
                  style={{
                    background:
                      'linear-gradient(135deg, #6D1245 0%, #3F0A2D 60%, #4A2807 100%)',
                  }}
                  className="px-5 py-4 flex items-center justify-between text-white border-b border-[#FDE047]/25 shrink-0"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-full bg-white/15 border border-[#FDE047]/45 flex items-center justify-center">
                      <Gift size={18} className="text-[#FDE047]" />
                    </div>
                    <div>
                      <h2 className="text-base font-black leading-tight">
                        جوائز السي بي الملكية (TOP 1 – 10)
                      </h2>
                      <p className="text-[11px] font-bold text-[#FBCFE8]/90">
                        تُمنح لأعلى 10 ثنائيات في التصنيف
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowRewardsSheet(false)}
                    className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white cursor-pointer"
                    aria-label="إغلاق الجوائز"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div
                  style={{ paddingBottom: 'calc(1.5rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
                  className="flex-1 overflow-y-auto p-4 space-y-3 no-scrollbar"
                >
                  {CP_TOP_10_REWARDS.map((tier) => (
                    <div
                      key={tier.rank}
                      className={`rounded-2xl bg-gradient-to-br ${tier.accentGradient} border border-[#FDE047]/25 p-3.5 space-y-2.5`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          {renderRewardTierVisual(tier)}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-black ${tier.badgeClass}`}
                              >
                                {tier.title}
                              </span>
                              {tier.durationLabel && (
                                <span className="text-[11px] font-bold text-[#FBCFE8]/85">
                                  · {tier.durationLabel}
                                </span>
                              )}
                            </div>
                            <div className="text-xs font-bold text-white/90 mt-1">
                              {tier.subtitle}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 bg-black/35 border border-[#FDE047]/40 rounded-full px-2.5 py-1 shrink-0" dir="ltr">
                          <CoinEmblem3D className="w-4 h-4 shrink-0" />
                          <span className="text-xs font-black text-[#FDE047] tabular-nums">
                            {tier.coins.toLocaleString('en-US')}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-1 pt-2 border-t border-white/10">
                        {tier.perks.map((perkText, idx) => (
                          <div
                            key={idx}
                            className="flex items-center gap-1.5 text-[11.5px] font-bold text-[#FDE8F3]/90"
                          >
                            <Sparkles size={12} className="text-[#FDE047] shrink-0" />
                            <span>{perkText}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
            </SwipeBottomSheet>
          )}
        </AnimatePresence>

        {/* SHEET: SECTION-AWARE RULES ("?") */}
        <AnimatePresence>
          {showHelpSheet && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowHelpSheet(false)}
              className="fixed inset-0 z-[150] bg-black/70 flex items-center justify-center p-5"
            >
              <motion.div
                initial={{ scale: 0.94, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.94, opacity: 0 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-sm rounded-3xl bg-[#180C22] border border-[#FDE047]/45 p-5 space-y-3 text-start shadow-2xl text-white"
              >
                <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                  <h3 className="text-base font-black text-[#FDE047]">
                    {mainSection === 'rooms'
                      ? 'قواعد قائمة الترتيب'
                      : mainSection === 'charm'
                      ? 'قواعد تصنيف السي بي'
                      : 'قواعد ترتيب العائلات'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowHelpSheet(false)}
                    className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                </div>

                {mainSection === 'rooms' && (
                  <ul className="space-y-2 text-xs font-bold text-[#E7D8B6] leading-relaxed">
                    <li>1. تعتمد قوائم اليوم والأسبوع والشهر لكبار الداعمين على الدعم الحقيقي بالهدايا المسجل خلال الفترة المحددة فقط.</li>
                    <li>2. لا يظهر أي عضو برصيد دعم صفر، وتُرتّب القائمة تنازلياً حسب الدعم الفعلي.</li>
                  </ul>
                )}

                {mainSection === 'charm' && (
                  <ul className="space-y-2 text-xs font-bold text-[#FBCFE8] leading-relaxed">
                    <li>1. يعرض تصنيف السي بي أعلى الثنائيات المرتبطة معاً بصورتي الشريكين جنباً إلى جنب.</li>
                    <li>2. تتجدد القوائم اليومية والأسبوعية والشهرية تلقائياً حسب نقاط المودة الحقيقية المكتسبة.</li>
                    <li>3. يحصل أفضل 10 ثنائيات على أوسمة وإطارات وجوائز ملكية حصرية.</li>
                  </ul>
                )}

                {mainSection === 'family' && (
                  <ul className="space-y-2 text-xs font-bold text-[#E7D8B6] leading-relaxed">
                    <li>1. «يومي» و«أسبوعي» و«شهري» تحسب دعم العائلات الحقيقي في الفترة المحددة فقط وتُصفَّر عند بدايتها.</li>
                    <li>2. «مستوى» يرتب القصور حسب مستوى العائلة الملكي وإجمالي نقاط الخبرة.</li>
                  </ul>
                )}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* SHEET: RESET SCHEDULE ("Clock") */}
        <AnimatePresence>
          {showScheduleSheet && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowScheduleSheet(false)}
              className="fixed inset-0 z-[150] bg-black/70 flex items-center justify-center p-5"
            >
              <motion.div
                initial={{ scale: 0.94, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.94, opacity: 0 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-sm rounded-3xl bg-[#1D091D] border border-[#F9A8D4]/45 p-5 space-y-3 text-start shadow-2xl text-white"
              >
                <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                  <h3 className="text-base font-black text-[#F9A8D4]">
                    توقيت تحديث التصنيف
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowScheduleSheet(false)}
                    className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                </div>
                <div className="space-y-2 text-xs font-bold text-[#FCE7F3]">
                  <div className="p-3 rounded-2xl bg-white/8 border border-white/10">
                    تصنيف اليوم: يتجدد يومياً الساعة 00:00 بتوقيت الخادم.
                  </div>
                  <div className="p-3 rounded-2xl bg-white/8 border border-white/10">
                    تصنيف الأسبوع: يمتد من الإثنين إلى الأحد أسبوعياً.
                  </div>
                  <div className="p-3 rounded-2xl bg-white/8 border border-white/10">
                    تصنيف الشهر: يتجدد في اليوم الأول من كل شهر ميلادي.
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </AnimatePresence>
  );
};
