import React, { useEffect, useId, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronRight, Crown, HelpCircle, Trophy, X } from 'lucide-react';
import { Family, Room, User } from '../types.ts';
import { getFamilyPalaceTier } from '../data/familyCatalog.ts';
import { resolveFamilyImageSrc } from '../utils/familyImages.ts';
import palaceRankingBg from '../assets/images/family_ranking_palace_bg_1796909704006.jpg';
import { CountryFlagBadge } from './CountryFlagDisplay.tsx';
import { useAppI18n } from '../utils/i18n.tsx';

export type FamilyRankTab = 'day' | 'week' | 'month' | 'level';

interface FamilyRankingViewProps {
  isOpen: boolean;
  onClose: () => void;
  families: Family[];
  currentUser: User;
  rooms?: Room[];
  registeredUsers?: Array<{ user?: User }>;
  onSelectFamily: (familyId: number) => void;
  onCreateFamily?: () => void;
}

export function formatRankingExp(val: number): string {
  const safe = Math.max(0, Number(val) || 0);
  if (safe >= 1_000_000) {
    return `${(safe / 1_000_000).toFixed(2)} M`;
  }
  if (safe >= 1_000) {
    return `${(safe / 1_000).toFixed(2)} K`;
  }
  return safe.toLocaleString('en-US');
}

export function extractFlagEmoji(raw?: string): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const firstToken = trimmed.split(/\s+/)[0] || '';
  // Check if the token starts with a regional indicator / flag emoji
  if (/[\u{1F1E6}-\u{1F1FF}]{2}/u.test(firstToken)) {
    return firstToken;
  }
  const match = trimmed.match(/[\u{1F1E6}-\u{1F1FF}]{2}/u);
  return match ? match[0] : '';
}

/** 3D Golden Hexagonal EXP Emblem */
export const ExpHexBadge: React.FC<{ size?: number }> = ({ size = 22 }) => {
  const gradId = useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      className="shrink-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FEF9C3" />
          <stop offset="45%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#92400E" />
        </linearGradient>
      </defs>
      <polygon
        points="16,2 28,9 28,23 16,30 4,23 4,9"
        fill={`url(#${gradId})`}
        stroke="#78350F"
        strokeWidth="1.8"
      />
      <polygon
        points="16,4.5 25.5,10 25.5,22 16,27.5 6.5,22 6.5,10"
        stroke="#FFFBEB"
        strokeOpacity="0.65"
        strokeWidth="0.9"
      />
      <text
        x="16"
        y="18.6"
        textAnchor="middle"
        fill="#451A03"
        fontSize="7.8"
        fontWeight="900"
        letterSpacing="0.3"
      >
        EXP
      </text>
    </svg>
  );
};

const RIBBON_PALETTES = [
  'linear-gradient(90deg, #EC4899 0%, #BE185D 100%)', // Pink-Crimson
  'linear-gradient(90deg, #A855F7 0%, #6D28D9 100%)', // Royal Purple
  'linear-gradient(90deg, #F97316 0%, #C2410C 100%)', // Warm Amber-Orange
  'linear-gradient(90deg, #10B981 0%, #047857 100%)', // Emerald
  'linear-gradient(90deg, #06B6D4 0%, #0E7490 100%)', // Jade Cyan
];

/** Ornate Family Tag Ribbon + Winged Lv Shield matching screenshot */
export const FamilyRankTagRibbon: React.FC<{
  badge: string;
  level: number;
  variantIndex?: number;
  compact?: boolean;
}> = ({ badge, level, variantIndex = 0, compact = false }) => {
  const bg = RIBBON_PALETTES[variantIndex % RIBBON_PALETTES.length];
  const shieldColors =
    level >= 5
      ? { body: '#B91C1C', rim: '#FDE047' }
      : level >= 4
      ? { body: '#BE185D', rim: '#FBCFE8' }
      : level >= 3
      ? { body: '#0F766E', rim: '#99F6E4' }
      : level >= 2
      ? { body: '#1D4ED8', rim: '#BFDBFE' }
      : { body: '#7C2D12', rim: '#FDBA74' };

  return (
    <span className="inline-flex items-center max-w-full relative">
      {/* Ribbon Strip */}
      <span
        style={{ background: bg }}
        className={`inline-flex items-center justify-center rounded-sm border border-white/45 shadow-[0_2px_6px_rgba(0,0,0,0.35)] ${
          compact ? 'h-4 pl-5 pr-2 text-[9px]' : 'h-[19px] pl-6 pr-2.5 text-[10px]'
        } font-black text-white truncate max-w-[116px]`}
      >
        <span className="truncate drop-shadow-[0_1px_1px_rgba(0,0,0,0.65)]">{badge}</span>
      </span>

      {/* Left Winged Lv Shield Crest overlapping ribbon edge */}
      <span
        className={`absolute left-0 top-1/2 -translate-y-1/2 -translate-x-1 flex items-center justify-center pointer-events-none ${
          compact ? 'w-7 h-6' : 'w-8 h-7'
        }`}
      >
        <svg viewBox="0 0 40 34" className="w-full h-full drop-shadow-[0_2px_3px_rgba(0,0,0,0.6)]" fill="none">
          {/* Tiny wings */}
          <path d="M9 15 L1 9 L5 19 L2 23 L10 24 Z" fill="#FDE047" />
          <path d="M31 15 L39 9 L35 19 L38 23 L30 24 Z" fill="#FDE047" />
          {/* Crown */}
          <path d="M14 8 L17 3 L20 6 L23 3 L26 8 Z" fill="#FEF08A" stroke="#78350F" strokeWidth="0.7" />
          {/* Shield */}
          <path
            d="M20 7 L31 11 L29 24 L20 31 L11 24 L9 11 Z"
            fill={shieldColors.body}
            stroke={shieldColors.rim}
            strokeWidth="1.6"
          />
          <text
            x="20"
            y="22"
            textAnchor="middle"
            fill="#FFFBEB"
            fontSize="6.6"
            fontWeight="900"
          >
            Lv.{level}
          </text>
        </svg>
      </span>
    </span>
  );
};

/** Winged Royal Podium Avatar Frame for Top 1, 2, 3 */
export const WingedPodiumAvatar: React.FC<{
  rank: 1 | 2 | 3;
  src?: string;
  alt: string;
  isEmpty?: boolean;
}> = ({ rank, src, alt, isEmpty }) => {
  const isFirst = rank === 1;
  const isSecond = rank === 2;

  const boxSize = isFirst ? 'w-[76px] h-[76px]' : 'w-[64px] h-[64px]';
  const wrapSize = isFirst ? 'w-[144px] h-[110px]' : 'w-[122px] h-[94px]';

  const palette = isFirst
    ? {
        wingOuter: '#FDE047',
        wingMid: '#F59E0B',
        wingInner: '#FEF9C3',
        frameGrad: 'linear-gradient(145deg, #FEF08A 0%, #DC2626 32%, #FACC15 62%, #991B1B 100%)',
        gem: '#EF4444',
        glow: 'rgba(250, 204, 21, 0.55)',
      }
    : isSecond
    ? {
        wingOuter: '#E0F2FE',
        wingMid: '#38BDF8',
        wingInner: '#1D4ED8',
        frameGrad: 'linear-gradient(145deg, #E0F2FE 0%, #2563EB 38%, #7DD3FC 68%, #1E3A8A 100%)',
        gem: '#38BDF8',
        glow: 'rgba(56, 189, 248, 0.45)',
      }
    : {
        wingOuter: '#FFE4E6',
        wingMid: '#FB7185',
        wingInner: '#C2410C',
        frameGrad: 'linear-gradient(145deg, #FFE4E6 0%, #EA580C 38%, #FDA4AF 68%, #7C2D12 100%)',
        gem: '#FB7185',
        glow: 'rgba(251, 113, 133, 0.4)',
      };

  return (
    <div className={`relative ${wrapSize} flex items-center justify-center select-none`}>
      {/* Ambient Halo */}
      <div
        className="pointer-events-none absolute inset-4 rounded-full blur-xl opacity-75"
        style={{ background: palette.glow }}
      />

      {/* Sweeping Multi-Layered Feathered Wings + Royal Crown SVG */}
      <svg
        viewBox="0 0 180 130"
        className="pointer-events-none absolute inset-0 w-full h-full drop-shadow-[0_6px_12px_rgba(0,0,0,0.65)]"
        fill="none"
        aria-hidden="true"
      >
        {/* Left Wing Plumes */}
        <path
          d="M52 54 C28 40, 12 22, 6 10 C18 20, 32 28, 48 38 Z"
          fill={palette.wingOuter}
        />
        <path
          d="M50 62 C24 54, 10 38, 4 26 C18 34, 34 42, 48 50 Z"
          fill={palette.wingMid}
        />
        <path
          d="M50 70 C28 66, 14 56, 8 44 C22 50, 36 56, 48 62 Z"
          fill={palette.wingOuter}
        />
        <path
          d="M52 78 C34 78, 22 72, 16 64 C28 68, 40 70, 50 72 Z"
          fill={palette.wingInner}
        />

        {/* Right Wing Plumes */}
        <path
          d="M128 54 C152 40, 168 22, 174 10 C162 20, 148 28, 132 38 Z"
          fill={palette.wingOuter}
        />
        <path
          d="M130 62 C156 54, 170 38, 176 26 C162 34, 146 42, 132 50 Z"
          fill={palette.wingMid}
        />
        <path
          d="M130 70 C152 66, 166 56, 172 44 C158 50, 144 56, 132 62 Z"
          fill={palette.wingOuter}
        />
        <path
          d="M128 78 C146 78, 158 72, 164 64 C152 68, 140 70, 130 72 Z"
          fill={palette.wingInner}
        />

        {/* Top Crown */}
        <path
          d="M62 28 L70 10 L82 21 L90 7 L98 21 L110 10 L118 28 Z"
          fill={palette.wingOuter}
          stroke="#451A03"
          strokeWidth="1.2"
        />
        <circle cx="90" cy="18" r="3.4" fill={palette.gem} stroke="#FFFBEB" strokeWidth="1" />
        <circle cx="72" cy="20" r="2.2" fill={palette.gem} />
        <circle cx="108" cy="20" r="2.2" fill={palette.gem} />
      </svg>

      {/* Beveled Metallic Square Avatar Box */}
      <div
        className={`relative z-10 mt-3 ${boxSize} rounded-xl p-[3.5px] shadow-[0_8px_20px_rgba(0,0,0,0.7)]`}
        style={{ background: palette.frameGrad }}
      >
        <div className="w-full h-full rounded-[9px] overflow-hidden bg-[#1D1408] border border-white/40 flex items-center justify-center">
          {!isEmpty && src ? (
            <img
              src={src}
              alt={alt}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <Crown size={isFirst ? 26 : 20} className="text-[#FDE047]/45" />
          )}
        </div>
        {/* Bottom Center Jewel Clasp */}
        <span
          className="pointer-events-none absolute -bottom-2 left-1/2 -translate-x-1/2 w-4 h-4 rotate-45 rounded-[3px] border border-[#FFFBEB] shadow-md"
          style={{ background: palette.gem }}
        />
      </div>
    </div>
  );
};

export const FamilyRankingView: React.FC<FamilyRankingViewProps> = ({
  isOpen,
  onClose,
  families,
  currentUser,
  rooms = [],
  registeredUsers = [],
  onSelectFamily,
  onCreateFamily,
}) => {
  const { dir } = useAppI18n();
  const [activeTab, setActiveTab] = useState<FamilyRankTab>('month');
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [serverPeriods, setServerPeriods] = useState<{
    dayKey: string;
    weekKey: string;
    monthKey: string;
    families: Record<string, { day: number; week: number; month: number }>;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch('/api/rankings/periods', { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled && data && data.status === 'ok') {
          setServerPeriods({
            dayKey: String(data.dayKey || ''),
            weekKey: String(data.weekKey || ''),
            monthKey: String(data.monthKey || ''),
            families: data.families && typeof data.families === 'object' ? data.families : {},
          });
        }
      } catch {
        // Keep local strict period buckets if offline
      }
    };
    load();
    const timer = setInterval(load, 30000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [isOpen]);

  // Build quick lookup maps for owner country flags
  const ownerCountryByUserId = useMemo(() => {
    const map = new Map<number, string>();
    for (const entry of registeredUsers) {
      const u = entry?.user;
      if (u?.id && u?.country) {
        const flag = extractFlagEmoji(u.country);
        if (flag) map.set(Number(u.id), flag);
      }
    }
    if (currentUser?.id && currentUser?.country) {
      const flag = extractFlagEmoji(currentUser.country);
      if (flag) map.set(Number(currentUser.id), flag);
    }
    for (const r of rooms) {
      if (r?.ownerId && r?.country) {
        const flag = extractFlagEmoji(r.country);
        if (flag && !map.has(Number(r.ownerId))) {
          map.set(Number(r.ownerId), flag);
        }
      }
    }
    return map;
  }, [registeredUsers, currentUser?.id, currentUser?.country, rooms]);

  // Enrich and sort all families strictly using real period buckets (day | week | month | level)
  const rankedFamilies = useMemo(() => {
    const now = new Date();
    const localDayKey =
      serverPeriods?.dayKey ||
      `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const localMonthKey =
      serverPeriods?.monthKey ||
      `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const localWeekKey = (() => {
      if (serverPeriods?.weekKey) return serverPeriods.weekKey;
      const d = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
      const dn = d.getUTCDay() || 7;
      d.setUTCDate(d.getUTCDate() + 4 - dn);
      const ys = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
      const wn = Math.ceil((((d.getTime() - ys.getTime()) / 86400000) + 1) / 7);
      return `${d.getUTCFullYear()}-W${String(wn).padStart(2, '0')}`;
    })();

    const enriched = families.map((fam) => {
      const tier = getFamilyPalaceTier(fam.supportCoins || 0);
      const srv = serverPeriods?.families?.[String(fam.id)];
      let metricValue = 0;
      if (activeTab === 'level') {
        metricValue = Math.max(0, Math.floor(Number(fam.supportCoins) || 0));
      } else if (srv) {
        metricValue = Math.max(0, Math.floor(Number(srv[activeTab]) || 0));
      } else if (fam.periodPoints) {
        if (activeTab === 'day' && fam.periodPoints.dayKey === localDayKey) {
          metricValue = Math.max(0, Math.floor(Number(fam.periodPoints.dayPoints) || 0));
        } else if (activeTab === 'week' && fam.periodPoints.weekKey === localWeekKey) {
          metricValue = Math.max(0, Math.floor(Number(fam.periodPoints.weekPoints) || 0));
        } else if (activeTab === 'month' && fam.periodPoints.monthKey === localMonthKey) {
          metricValue = Math.max(0, Math.floor(Number(fam.periodPoints.monthPoints) || 0));
        }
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
      activeTab === 'level' ? enriched : enriched.filter((item) => item.metricValue > 0);

    return filtered.sort((a, b) => {
      if (activeTab === 'level') {
        if (b.tier.level !== a.tier.level) return b.tier.level - a.tier.level;
        if (b.metricValue !== a.metricValue) return b.metricValue - a.metricValue;
      } else {
        if (b.metricValue !== a.metricValue) return b.metricValue - a.metricValue;
      }
      return (a.fam.createdAt || 0) - (b.fam.createdAt || 0);
    });
  }, [families, activeTab, ownerCountryByUserId, serverPeriods]);

  const podiumSource = rankedFamilies;
  const top1 = podiumSource[0] || null;
  const top2 = podiumSource[1] || null;
  const top3 = podiumSource[2] || null;
  const restList = podiumSource.slice(3);

  // My Family Position (always computed against overall rankedFamilies)
  const myFamilyEntry = useMemo(() => {
    const uid = Number(currentUser.id);
    const activeFamId = Number(currentUser.familyId || 0);
    const idx = rankedFamilies.findIndex(
      ({ fam }) =>
        (activeFamId > 0 && Number(fam.id) === activeFamId) ||
        Number(fam.ownerId) === uid ||
        (Array.isArray(fam.members) && fam.members.some((m) => Number(m.userId) === uid))
    );
    if (idx === -1) return null;
    return {
      ...rankedFamilies[idx],
      rank: idx + 1,
    };
  }, [rankedFamilies, currentUser.id, currentUser.familyId]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="family-ranking-full-page"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 18 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-[155] bg-[#161006] text-white flex flex-col font-sans select-none overflow-hidden"
          dir={dir}
        >
          {/* Full-bleed Royal Golden Palace Dome Backdrop */}
          <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
            <img
              src={palaceRankingBg}
              alt=""
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-top scale-[1.02] opacity-85"
            />
            {/* Warm golden top glow & dark bronze lower gradient scrim for crisp contrast */}
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(180deg, rgba(22,16,6,0.45) 0%, rgba(22,16,6,0.18) 26%, rgba(24,18,7,0.82) 54%, #140E05 88%)',
              }}
            />
            <div
              className="absolute inset-x-0 top-10 h-64 opacity-60"
              style={{
                background:
                  'radial-gradient(ellipse 55% 65% at 50% 38%, rgba(253,224,71,0.34) 0%, rgba(217,119,6,0.12) 52%, transparent 80%)',
              }}
            />
          </div>

          {/* Centered Desktop Container (Full width on mobile, grand centered stage on desktop) */}
          <div className="relative z-10 flex-1 min-h-0 flex flex-col w-full max-w-lg mx-auto">
            {/* 1. CLEAN SYMMETRIC TOP HEADER BAR (Back | يومي · أسبوعي · شهري · مستوى | Help) */}
            <header
              style={{ paddingTop: 'calc(0.55rem + var(--safe-top, env(safe-area-inset-top, 0px)))' }}
              className="px-3 pb-2 flex items-center justify-between gap-2 shrink-0"
            >
              <button
                type="button"
                onClick={onClose}
                aria-label="رجوع"
                className="w-10 h-10 rounded-full bg-black/25 hover:bg-black/45 text-white flex items-center justify-center active:scale-95 transition-all cursor-pointer shrink-0"
              >
                <ChevronRight size={22} className="stroke-[2.6] rtl-flip" />
              </button>

              {/* Center Tabs: يومي | أسبوعي | شهري | مستوى */}
              <nav className="flex items-center justify-center gap-3 sm:gap-5" aria-label="تصنيف ترتيب العائلات">
                {(
                  [
                    { id: 'day', label: 'يومي' },
                    { id: 'week', label: 'أسبوعي' },
                    { id: 'month', label: 'شهري' },
                    { id: 'level', label: 'مستوى' },
                  ] as const
                ).map((tab) => {
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`relative py-2 px-1.5 min-h-[42px] flex flex-col items-center justify-center whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        isActive
                          ? 'text-white font-black text-[15px] drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]'
                          : 'text-[#E7D8B6]/75 hover:text-white font-bold text-[13.5px]'
                      }`}
                    >
                      <span>{tab.label}</span>
                      {isActive && (
                        <motion.span
                          layoutId="family-ranking-top-tab-bar"
                          className="mt-1 w-6 h-[3px] rounded-full bg-[#FDE047] shadow-[0_0_8px_rgba(253,224,71,0.75)]"
                        />
                      )}
                    </button>
                  );
                })}
              </nav>

              <button
                type="button"
                onClick={() => setShowHelpModal(true)}
                aria-label="قواعد ترتيب العائلات"
                className="w-10 h-10 rounded-full bg-black/25 hover:bg-black/45 text-white flex items-center justify-center active:scale-95 transition-all cursor-pointer shrink-0"
              >
                <HelpCircle size={20} className="stroke-[2.2]" />
              </button>
            </header>

            {/* 2. SCROLLABLE STAGE + GOLDEN RANK LIST */}
            <main className="flex-1 min-h-0 overflow-y-auto px-3 pb-24 scrollbar-none">
              {podiumSource.length === 0 ? (
                <div className="mt-10 rounded-2xl bg-[#241A09]/90 border border-[#926B28]/60 p-8 text-center shadow-xl">
                  <Trophy size={36} className="text-[#FACC15] mx-auto mb-3 opacity-80" />
                  <p className="text-sm font-black text-white">
                    لا توجد عائلات في التصنيف بعد
                  </p>
                  <p className="text-xs text-[#D6C39A] mt-1 font-semibold">
                    أسس عائلة وابدأ بجمع نقاط الخبرة للصعود إلى القمة
                  </p>
                </div>
              ) : (
                <>
                  {/* TOP 3 WINGED ROYAL PODIUM (RTL Grid: Right = #2, Center = #1, Left = #3) */}
                  <section
                    aria-label="أفضل 3 عائلات"
                    className="grid grid-cols-3 items-start gap-1.5 pt-2 pb-4"
                  >
                    {/* COLUMN 1 (RIGHT IN RTL): RANK 2 (Sapphire Blue Wings) */}
                    <div className="flex flex-col items-center mt-10">
                      <button
                        type="button"
                        disabled={!top2}
                        onClick={() => top2 && onSelectFamily(top2.fam.id)}
                        className="w-full flex flex-col items-center group cursor-pointer disabled:cursor-default focus:outline-none"
                      >
                        <div className="-mb-4 relative z-20 transition-transform group-active:scale-95">
                          <WingedPodiumAvatar
                            rank={2}
                            src={top2 ? resolveFamilyImageSrc(top2.fam.image) : undefined}
                            alt={top2?.fam.name || 'المركز الثاني'}
                            isEmpty={!top2}
                          />
                        </div>

                        {/* Pointed Royal Blue Shield Banner */}
                        <div
                          className="w-full pt-6 pb-5 px-1.5 text-center relative z-10 border-x border-t border-[#93C5FD]/55 shadow-[0_12px_24px_rgba(0,0,0,0.65)]"
                          style={{
                            background:
                              'linear-gradient(180deg, #1E40AF 0%, #1E3A8A 62%, #172554 100%)',
                            clipPath: 'polygon(0 0, 100% 0, 100% 87%, 50% 100%, 0 87%)',
                          }}
                        >
                          <div className="flex items-center justify-center gap-1 min-w-0 px-0.5">
                            {top2?.flag && (
                              <span className="text-xs shrink-0 inline-flex items-center">
                                <CountryFlagBadge value={top2.flag} flagOnly />
                              </span>
                            )}
                            <span className="text-[11px] font-black text-white truncate">
                              {top2 ? top2.fam.name : 'مقعد متاح'}
                            </span>
                          </div>

                          <div className="mt-1.5 flex items-center justify-center gap-1" dir="ltr">
                            <ExpHexBadge size={18} />
                            <span className="text-[11px] sm:text-xs font-black text-[#FDE047] tabular-nums truncate">
                              {top2 ? formatRankingExp(top2.metricValue) : '0'}
                            </span>
                          </div>

                          <div className="mt-2 flex justify-center">
                            {top2 ? (
                              <FamilyRankTagRibbon
                                badge={top2.fam.badge}
                                level={top2.tier.level}
                                variantIndex={1}
                                compact
                              />
                            ) : (
                              <span className="text-[9px] font-bold text-white/45">TOP 2</span>
                            )}
                          </div>
                        </div>
                      </button>
                    </div>

                    {/* COLUMN 2 (CENTER): RANK 1 (Gold & Crimson Royal Wings) */}
                    <div className="flex flex-col items-center mt-0">
                      <button
                        type="button"
                        disabled={!top1}
                        onClick={() => top1 && onSelectFamily(top1.fam.id)}
                        className="w-full flex flex-col items-center group cursor-pointer disabled:cursor-default focus:outline-none"
                      >
                        <div className="-mb-4 relative z-20 transition-transform group-active:scale-95">
                          <WingedPodiumAvatar
                            rank={1}
                            src={top1 ? resolveFamilyImageSrc(top1.fam.image) : undefined}
                            alt={top1?.fam.name || 'المركز الأول'}
                            isEmpty={!top1}
                          />
                        </div>

                        {/* Pointed Royal Crimson-Gold Shield Banner */}
                        <div
                          className="w-full pt-6 pb-6 px-1.5 text-center relative z-10 border-x border-t border-[#FDE047]/75 shadow-[0_14px_28px_rgba(0,0,0,0.75)]"
                          style={{
                            background:
                              'linear-gradient(180deg, #B91C1C 0%, #881337 58%, #450A0A 100%)',
                            clipPath: 'polygon(0 0, 100% 0, 100% 87%, 50% 100%, 0 87%)',
                          }}
                        >
                          <div className="flex items-center justify-center gap-1 min-w-0 px-0.5">
                            {top1?.flag && (
                              <span className="text-xs shrink-0 inline-flex items-center">
                                <CountryFlagBadge value={top1.flag} flagOnly />
                              </span>
                            )}
                            <span className="text-xs font-black text-[#FFFBEB] truncate">
                              {top1 ? top1.fam.name : 'مقعد متاح'}
                            </span>
                          </div>

                          <div className="mt-1.5 flex items-center justify-center gap-1" dir="ltr">
                            <ExpHexBadge size={20} />
                            <span className="text-xs sm:text-[13px] font-black text-[#FDE047] tabular-nums truncate">
                              {top1 ? formatRankingExp(top1.metricValue) : '0'}
                            </span>
                          </div>

                          <div className="mt-2.5 flex justify-center">
                            {top1 ? (
                              <FamilyRankTagRibbon
                                badge={top1.fam.badge}
                                level={top1.tier.level}
                                variantIndex={0}
                                compact
                              />
                            ) : (
                              <span className="text-[9px] font-bold text-white/45">TOP 1</span>
                            )}
                          </div>
                        </div>
                      </button>
                    </div>

                    {/* COLUMN 3 (LEFT IN RTL): RANK 3 (Rose-Bronze Wings) */}
                    <div className="flex flex-col items-center mt-12">
                      <button
                        type="button"
                        disabled={!top3}
                        onClick={() => top3 && onSelectFamily(top3.fam.id)}
                        className="w-full flex flex-col items-center group cursor-pointer disabled:cursor-default focus:outline-none"
                      >
                        <div className="-mb-4 relative z-20 transition-transform group-active:scale-95">
                          <WingedPodiumAvatar
                            rank={3}
                            src={top3 ? resolveFamilyImageSrc(top3.fam.image) : undefined}
                            alt={top3?.fam.name || 'المركز الثالث'}
                            isEmpty={!top3}
                          />
                        </div>

                        {/* Pointed Rose-Bronze Shield Banner */}
                        <div
                          className="w-full pt-6 pb-5 px-1.5 text-center relative z-10 border-x border-t border-[#FDA4AF]/55 shadow-[0_12px_24px_rgba(0,0,0,0.65)]"
                          style={{
                            background:
                              'linear-gradient(180deg, #9A3412 0%, #7F1D1D 60%, #450A0A 100%)',
                            clipPath: 'polygon(0 0, 100% 0, 100% 87%, 50% 100%, 0 87%)',
                          }}
                        >
                          <div className="flex items-center justify-center gap-1 min-w-0 px-0.5">
                            {top3?.flag && (
                              <span className="text-xs shrink-0 inline-flex items-center">
                                <CountryFlagBadge value={top3.flag} flagOnly />
                              </span>
                            )}
                            <span className="text-[11px] font-black text-white truncate">
                              {top3 ? top3.fam.name : 'مقعد متاح'}
                            </span>
                          </div>

                          <div className="mt-1.5 flex items-center justify-center gap-1" dir="ltr">
                            <ExpHexBadge size={18} />
                            <span className="text-[11px] sm:text-xs font-black text-[#FDE047] tabular-nums truncate">
                              {top3 ? formatRankingExp(top3.metricValue) : '0'}
                            </span>
                          </div>

                          <div className="mt-2 flex justify-center">
                            {top3 ? (
                              <FamilyRankTagRibbon
                                badge={top3.fam.badge}
                                level={top3.tier.level}
                                variantIndex={2}
                                compact
                              />
                            ) : (
                              <span className="text-[9px] font-bold text-white/45">TOP 3</span>
                            )}
                          </div>
                        </div>
                      </button>
                    </div>
                  </section>

                  {/* LUXURY OBSIDIAN-BRONZE & CHAMPAGNE-GOLD ROWS (4, 5, 6, 7...) */}
                  <section aria-label="بقية تصنيف العائلات" className="space-y-2.5 mt-1">
                    {restList.map((item, idx) => {
                      const rankNum = idx + 4;
                      const isMyFam = myFamilyEntry?.fam.id === item.fam.id;
                      return (
                        <button
                          key={item.fam.id}
                          type="button"
                          onClick={() => onSelectFamily(item.fam.id)}
                          className={`w-full rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-start cursor-pointer active:scale-[0.99] transition-colors border ${
                            isMyFam
                              ? 'bg-[#2C1E08]/92 border-[#FDE047]/75 shadow-[0_6px_18px_rgba(250,204,21,0.2)]'
                              : 'bg-[#171106]/88 border-[#CA8A04]/30 hover:bg-[#231909]/92'
                          }`}
                        >
                          {/* Right Side: Rank Number + Avatar + Name/Tag */}
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <span className="w-6 text-center text-sm font-black text-[#FDE047] tabular-nums shrink-0">
                              {rankNum < 10 ? `0${rankNum}` : rankNum}
                            </span>

                            <img
                              src={resolveFamilyImageSrc(item.fam.image)}
                              alt={item.fam.name}
                              referrerPolicy="no-referrer"
                              className="w-11 h-11 rounded-xl object-cover border border-[#CA8A04]/50 bg-[#1D1408] shrink-0 shadow-xs"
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

                          {/* Left Side: EXP Hex + Formatted Points */}
                          <div className="flex items-center gap-1.5 shrink-0" dir="ltr">
                            <ExpHexBadge size={20} />
                            <div className="text-left">
                              <div className="text-xs sm:text-sm font-black text-[#FDE047] tabular-nums">
                                {formatRankingExp(item.metricValue)}
                              </div>
                              {activeTab === 'level' && (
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
                </>
              )}
            </main>

            {/* 3. STICKY BOTTOM BAR: MY FAMILY RANK */}
            <footer
              style={{ paddingBottom: 'calc(0.6rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
              className="fixed bottom-0 left-0 right-0 z-30 flex justify-center pointer-events-none"
            >
              <div className="pointer-events-auto w-full max-w-lg bg-[#231907] border-t border-[#CA8A04]/55 px-3.5 py-2.5 shadow-[0_-8px_24px_rgba(0,0,0,0.65)]">
                {myFamilyEntry ? (
                  <button
                    type="button"
                    onClick={() => onSelectFamily(myFamilyEntry.fam.id)}
                    className="w-full flex items-center justify-between gap-2.5 text-start cursor-pointer active:opacity-90 transition-opacity"
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span className="w-7 text-center text-sm font-black text-[#E7D8B6] tabular-nums shrink-0">
                        {myFamilyEntry.rank > 99 ? '+99' : myFamilyEntry.rank}
                      </span>

                      <img
                        src={resolveFamilyImageSrc(myFamilyEntry.fam.image)}
                        alt={myFamilyEntry.fam.name}
                        referrerPolicy="no-referrer"
                        className="w-11 h-11 rounded-full object-cover border-2 border-[#E2E8F0] bg-[#1D1408] shrink-0"
                      />

                      <div className="min-w-0 flex-1 space-y-1">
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
                        <div>
                          <FamilyRankTagRibbon
                            badge={myFamilyEntry.fam.badge}
                            level={myFamilyEntry.tier.level}
                            variantIndex={4}
                            compact
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0" dir="ltr">
                      <ExpHexBadge size={20} />
                      <span className="text-xs sm:text-sm font-black text-[#FDE68A] tabular-nums">
                        {formatRankingExp(myFamilyEntry.metricValue)}
                      </span>
                    </div>
                  </button>
                ) : (
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-bold text-[#D6C39A]">
                      لست منضماً لعائلة بعد · انضم لتظهر في الترتيب
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (onCreateFamily) {
                          onCreateFamily();
                        } else {
                          onClose();
                        }
                      }}
                      className="h-9 px-3.5 rounded-xl bg-gradient-to-b from-[#FEF08A] to-[#D97706] text-[#451A03] text-xs font-black whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      تأسيس عائلة
                    </button>
                  </div>
                )}
              </div>
            </footer>
          </div>

          {/* HELP / RANKING RULES MODAL */}
          <AnimatePresence>
            {showHelpModal && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[170] bg-black/78 flex items-center justify-center p-4"
                onClick={() => setShowHelpModal(false)}
              >
                <motion.div
                  initial={{ scale: 0.94, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.94, opacity: 0 }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-sm rounded-3xl bg-[#1F1708] border border-[#CA8A04]/75 p-5 shadow-2xl space-y-3"
                >
                  <div className="flex items-center justify-between border-b border-[#4A3716] pb-3">
                    <h3 className="text-sm font-black text-[#FDE047] flex items-center gap-2">
                      <Trophy size={16} />
                      <span>قواعد ترتيب العائلات</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowHelpModal(false)}
                      className="w-8 h-8 rounded-full bg-white/10 text-white flex items-center justify-center cursor-pointer"
                    >
                      <X size={16} />
                    </button>
                  </div>
                  <ul className="space-y-2 text-xs text-[#E7D8B6] leading-relaxed">
                    <li>· <strong className="text-[#FDE047]">يومي</strong>: يُحدَّث لحظياً حسب دعم اليوم الحالي ويُصفَّر كل يوم جديد.</li>
                    <li>· <strong className="text-[#FDE047]">أسبوعي</strong>: يُحدَّث لحظياً حسب دعم الأسبوع الحالي ويُصفَّر كل أسبوع جديد.</li>
                    <li>· <strong className="text-[#FDE047]">شهري</strong>: يُحدَّث لحظياً حسب دعم الشهر الحالي ويُصفَّر كل شهر جديد.</li>
                    <li>· <strong className="text-[#FDE047]">مستوى</strong>: يرتب القصور حسب مستوى العائلة الملكي وإجمالي نقاط الخبرة.</li>
                  </ul>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
