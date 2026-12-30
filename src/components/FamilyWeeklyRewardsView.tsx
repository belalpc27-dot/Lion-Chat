import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronRight, HelpCircle, Mic, Play, Trophy, Users, Gift, X } from 'lucide-react';
import { Family, User } from '../types.ts';
import type { StoreEntranceItem } from '../data/storeCatalog.ts';
import {
  VIP_TIERS,
  VipTierConfig,
  getVipTierByLevel,
} from '../data/vipCatalog.ts';
import { resolveFamilyImageSrc } from '../utils/familyImages.ts';
import { AvatarWithFrame } from './AvatarWithFrame.tsx';
import { AlphaVideoCanvas } from './AlphaVideoCanvas.tsx';
import { VipBadgeChip } from './VipBadgeChip.tsx';
import { RoomEntranceOverlay, ActiveRoomEntrance } from './RoomEntranceOverlay.tsx';
import {
  EmeraldGemRibbonTitle,
  FamilyDamaskPattern,
  GoldCoinMedal3D,
} from './FamilyPalaceArtwork.tsx';
import { useAppI18n } from '../utils/i18n.tsx';

interface FamilyWeeklyRewardsViewProps {
  isOpen: boolean;
  onClose: () => void;
  family: Family;
  families: Family[];
  currentUser?: User;
}

interface WeeklyTierConfig {
  id: string;
  threshold: number;
  label: string;
  leaderCoins: number;
  top1Coins: number;
  top2Coins: number;
  top3Coins: number;
  top4To10Coins: number;
  top11To20Coins: number;
  minClaimCoins: number;
  leaderVipLevel: number;
  memberVipLevel: number;
  top1VipLevel: number;
  top2VipLevel: number;
  top3VipLevel: number;
  top4To10VipLevel: number;
}

const WEEKLY_TIERS: WeeklyTierConfig[] = [
  {
    id: 'tier_480m',
    threshold: 480_000_000,
    label: '480,000,000',
    leaderCoins: 1_920_000,
    top1Coins: 5_850_000,
    top2Coins: 4_680_000,
    top3Coins: 2_808_000,
    top4To10Coins: 1_170_000,
    top11To20Coins: 234_000,
    minClaimCoins: 18_000_000,
    leaderVipLevel: 8,
    memberVipLevel: 7,
    top1VipLevel: 8,
    top2VipLevel: 7,
    top3VipLevel: 6,
    top4To10VipLevel: 5,
  },
  {
    id: 'tier_195m',
    threshold: 195_000_000,
    label: '195,000,000',
    leaderCoins: 936_000,
    top1Coins: 2_925_000,
    top2Coins: 2_340_000,
    top3Coins: 1_404_000,
    top4To10Coins: 585_000,
    top11To20Coins: 93_600,
    minClaimCoins: 9_600_000,
    leaderVipLevel: 7,
    memberVipLevel: 6,
    top1VipLevel: 7,
    top2VipLevel: 6,
    top3VipLevel: 5,
    top4To10VipLevel: 4,
  },
  {
    id: 'tier_90m',
    threshold: 90_000_000,
    label: '90,000,000',
    leaderCoins: 468_000,
    top1Coins: 1_462_500,
    top2Coins: 1_170_000,
    top3Coins: 702_000,
    top4To10Coins: 292_500,
    top11To20Coins: 46_800,
    minClaimCoins: 4_800_000,
    leaderVipLevel: 6,
    memberVipLevel: 5,
    top1VipLevel: 6,
    top2VipLevel: 5,
    top3VipLevel: 4,
    top4To10VipLevel: 3,
  },
  {
    id: 'tier_0',
    threshold: 0,
    label: '0',
    leaderCoins: 120_000,
    top1Coins: 350_000,
    top2Coins: 260_000,
    top3Coins: 180_000,
    top4To10Coins: 80_000,
    top11To20Coins: 20_000,
    minClaimCoins: 500_000,
    leaderVipLevel: 3,
    memberVipLevel: 2,
    top1VipLevel: 3,
    top2VipLevel: 2,
    top3VipLevel: 1,
    top4To10VipLevel: 1,
  },
];

function getWeekCountdownParts() {
  const now = new Date();
  const day = now.getDay(); // 0 = Sun
  const daysLeft = day === 0 ? 0 : 7 - day;
  const target = new Date(now);
  target.setDate(now.getDate() + daysLeft);
  target.setHours(23, 59, 59, 999);
  const diff = Math.max(0, target.getTime() - now.getTime());
  const d = Math.floor(diff / 86_400_000);
  const h = Math.floor((diff % 86_400_000) / 3_600_000);
  const m = Math.floor((diff % 3_600_000) / 60_000);
  const s = Math.floor((diff % 60_000) / 1000);
  return {
    d: String(d).padStart(2, '0'),
    h: String(h).padStart(2, '0'),
    m: String(m).padStart(2, '0'),
    s: String(s).padStart(2, '0'),
  };
}

export const FamilyWeeklyRewardsView: React.FC<FamilyWeeklyRewardsViewProps> = ({
  isOpen,
  onClose,
  family,
  families,
  currentUser,
}) => {
  const { dir } = useAppI18n();
  const [activeTab, setActiveTab] = useState<'rewards' | 'ranking'>('rewards');
  const [selectedTierId, setSelectedTierId] = useState<string>('tier_90m');
  const [countdown, setCountdown] = useState(getWeekCountdownParts);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [previewVipModal, setPreviewVipModal] = useState<{
    tier: VipTierConfig;
    kind: 'badge' | 'frame';
    roleLabel: string;
  } | null>(null);
  const [previewStageEntrance, setPreviewStageEntrance] = useState<{
    active: ActiveRoomEntrance;
    item: StoreEntranceItem;
    tier: VipTierConfig;
    title: string;
  } | null>(null);
  const entranceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const previewAvatarSrc = currentUser?.avatar || resolveFamilyImageSrc(family.image);
  const previewDisplayName = currentUser?.name || family.name;

  useEffect(() => {
    if (!isOpen) {
      if (entranceTimerRef.current) {
        clearTimeout(entranceTimerRef.current);
        entranceTimerRef.current = null;
      }
      setPreviewStageEntrance(null);
      setPreviewVipModal(null);
      return;
    }
    setCountdown(getWeekCountdownParts());
    const id = setInterval(() => {
      setCountdown(getWeekCountdownParts());
    }, 1000);
    return () => clearInterval(id);
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (entranceTimerRef.current) clearTimeout(entranceTimerRef.current);
    };
  }, []);

  const stopEntrancePreview = () => {
    if (entranceTimerRef.current) {
      clearTimeout(entranceTimerRef.current);
      entranceTimerRef.current = null;
    }
    setPreviewStageEntrance(null);
  };

  const triggerVipEntrancePreview = (tier: VipTierConfig, mode: 'ride' | 'banner') => {
    stopEntrancePreview();
    const item: StoreEntranceItem =
      mode === 'banner'
        ? {
            ...tier.entrance,
            id: tier.entryBanner.id,
            name: tier.entryBanner.name,
            subtitle: tier.entryBanner.subtitle,
            alphaVideoUrl: tier.entryBanner.alphaVideoUrl,
            previewImage: tier.entryBanner.previewImage,
            isEntryBanner: true,
            entryBannerAlphaVideoUrl: undefined,
            entryBannerSvgaUrl: undefined,
            entryBannerImage: undefined,
            soundUrl: '/vip/sounds/vip_banner_chime.mp3',
            durationMs: 4200,
          }
        : tier.entrance;

    setPreviewStageEntrance({
      tier,
      item,
      title:
        mode === 'banner'
          ? `معاينة شريط الدخول · ${tier.compactLabel}`
          : `معاينة الدخولية · ${tier.compactLabel}`,
      active: {
        id: `family-vip-preview-${mode}-${tier.level}-${Date.now()}`,
        entranceId: item.id,
        userId: currentUser?.id ?? family.id,
        userName: previewDisplayName,
        userAvatar: previewAvatarSrc,
        equippedFrameId: tier.frame.id,
        userLevel: currentUser?.level ?? 1,
      },
    });
    entranceTimerRef.current = setTimeout(() => {
      setPreviewStageEntrance(null);
    }, item.durationMs || 5300);
  };

  const currentTier = useMemo(
    () => WEEKLY_TIERS.find((t) => t.id === selectedTierId) || WEEKLY_TIERS[2],
    [selectedTierId]
  );

  const leaderVipTier = useMemo(
    () => getVipTierByLevel(currentTier.leaderVipLevel) || VIP_TIERS[5],
    [currentTier.leaderVipLevel]
  );

  const memberVipTier = useMemo(
    () => getVipTierByLevel(currentTier.memberVipLevel) || VIP_TIERS[4],
    [currentTier.memberVipLevel]
  );

  const weeklyRankingList = useMemo(
    () =>
      [...families].sort((a, b) => {
        const aw = Number(a.weeklySupportCoins || 0);
        const bw = Number(b.weeklySupportCoins || 0);
        if (bw !== aw) return bw - aw;
        return Number(b.supportCoins || 0) - Number(a.supportCoins || 0);
      }),
    [families]
  );

  const topRewardRanks = useMemo(() => {
    const items: Array<{
      rank: number;
      coins: number;
      vipTier: VipTierConfig | null;
    }> = [];
    for (let r = 1; r <= 20; r++) {
      const coins =
        r === 1
          ? currentTier.top1Coins
          : r === 2
          ? currentTier.top2Coins
          : r === 3
          ? currentTier.top3Coins
          : r <= 10
          ? currentTier.top4To10Coins
          : currentTier.top11To20Coins;

      const vipLevel =
        r === 1
          ? currentTier.top1VipLevel
          : r === 2
          ? currentTier.top2VipLevel
          : r === 3
          ? currentTier.top3VipLevel
          : r <= 10
          ? currentTier.top4To10VipLevel
          : 0;

      items.push({
        rank: r,
        coins,
        vipTier: vipLevel > 0 ? getVipTierByLevel(vipLevel) || VIP_TIERS[0] : null,
      });
    }
    return items;
  }, [currentTier]);

  const myWeeklyGifts = Math.max(0, Math.floor(Number(family.weeklySupportCoins) || 0));

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="family-weekly-rewards-screen"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14, ease: 'easeOut' }}
          className="fixed inset-0 z-[140] bg-[#1D1607] text-white flex flex-col font-sans select-none overflow-hidden gpu-layer"
          dir={dir}
        >
          {/* Ambient Gold Damask Texture */}
          <FamilyDamaskPattern idSuffix="weekly-rewards" className="fixed inset-0 opacity-90" />

          {/* Golden Palace Hall Top Architectural Backdrop */}
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-[360px]"
            style={{
              background:
                'radial-gradient(ellipse 75% 70% at 50% 8%, rgba(254,240,138,0.45) 0%, rgba(180,83,9,0.42) 48%, rgba(29,22,7,0.96) 92%, #1D1607 100%)',
            }}
            aria-hidden="true"
          >
            {/* Architectural Columns & Arched Sunlit Hall */}
            <svg viewBox="0 0 430 280" preserveAspectRatio="xMidYMin slice" className="w-full h-full opacity-55" fill="none">
              <defs>
                <linearGradient id="hallCol" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#78350F" />
                  <stop offset="50%" stopColor="#FDE047" stopOpacity="0.6" />
                  <stop offset="100%" stopColor="#451A03" />
                </linearGradient>
              </defs>
              {/* Left & Right Grand Columns */}
              <rect x="22" y="18" width="26" height="230" fill="url(#hallCol)" opacity="0.55" />
              <rect x="382" y="18" width="26" height="230" fill="url(#hallCol)" opacity="0.55" />
              <path d="M48 45 C115 0, 315 0, 382 45" stroke="#FDE68A" strokeWidth="2.5" strokeOpacity="0.45" />
              <path d="M90 80 C150 28, 280 28, 340 80" stroke="#FACC15" strokeWidth="1.5" strokeOpacity="0.35" />
              {/* Foliage / Golden Light Rays */}
              <polygon points="215,0 130,220 300,220" fill="#FEF08A" opacity="0.08" />
            </svg>
          </div>

          {/* Top Bar */}
          <header
            style={{ paddingTop: 'calc(0.55rem + var(--safe-top, env(safe-area-inset-top, 0px)))' }}
            className="relative z-20 px-4 pb-2 flex items-center justify-between shrink-0"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="رجوع"
              className="w-10 h-10 rounded-full bg-black/25 border border-[#FDE047]/35 text-white flex items-center justify-center hover:bg-black/40 active:scale-95 transition-all cursor-pointer"
            >
              <ChevronRight size={22} className="stroke-[2.5] rtl-flip" />
            </button>

            <h1 className="text-base font-black text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)]">
              مكافآت العائلية الأسبوعية
            </h1>

            <button
              type="button"
              onClick={() => setShowHelpModal(true)}
              aria-label="شرح المكافآت"
              className="w-10 h-10 rounded-full bg-black/25 border border-[#FDE047]/35 text-white flex items-center justify-center hover:bg-black/40 active:scale-95 transition-all cursor-pointer"
            >
              <HelpCircle size={20} />
            </button>
          </header>

          {/* Main Scrollable Content */}
          <main className="relative z-10 flex-1 min-h-0 overflow-y-auto px-3.5 pb-20 space-y-3.5 scrollbar-none">
            {/* Hero Winged Emerald-Gem Crest */}
            <div className="pt-1 flex flex-col items-center">
              <div className="relative w-full max-w-[336px] py-3.5 px-6 flex flex-col items-center justify-center text-center">
                <svg viewBox="0 0 360 116" className="absolute inset-0 w-full h-full drop-shadow-[0_8px_18px_rgba(0,0,0,0.65)]" fill="none">
                  <defs>
                    <linearGradient id="crestGoldFrame" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#FFFBEB" />
                      <stop offset="35%" stopColor="#FACC15" />
                      <stop offset="72%" stopColor="#B45309" />
                      <stop offset="100%" stopColor="#FDE047" />
                    </linearGradient>
                    <linearGradient id="crestInnerDark" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#452D09" />
                      <stop offset="100%" stopColor="#261905" />
                    </linearGradient>
                  </defs>
                  {/* Side Golden Wings */}
                  <path d="M26 24 L2 10 L18 38 L4 44 L24 58 L8 68 L28 80 L28 24 Z" fill="url(#crestGoldFrame)" />
                  <path d="M334 24 L358 10 L342 38 L356 44 L336 58 L352 68 L332 80 L332 24 Z" fill="url(#crestGoldFrame)" />
                  {/* Main Plaque */}
                  <rect x="26" y="18" width="308" height="78" rx="18" fill="url(#crestInnerDark)" stroke="url(#crestGoldFrame)" strokeWidth="4" />
                  <rect x="33" y="25" width="294" height="64" rx="13" stroke="#FEF08A" strokeOpacity="0.45" strokeWidth="1" />
                  {/* Top & Bottom Crown Emerald Gems */}
                  <path d="M150 18 L168 6 L180 2 L192 6 L210 18 Z" fill="url(#crestGoldFrame)" />
                  <polygon points="180,5 188,13 180,21 172,13" fill="#10B981" stroke="#FFFBEB" strokeWidth="1.2" />
                  <polygon points="180,91 187,98 180,105 173,98" fill="#10B981" stroke="#FFFBEB" strokeWidth="1.2" />
                </svg>

                <span
                  className="relative z-10 text-lg sm:text-xl font-black text-transparent bg-clip-text drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]"
                  style={{ backgroundImage: 'linear-gradient(180deg, #FFFBEB 0%, #FDE047 55%, #F59E0B 100%)' }}
                >
                  مكافآت العائلية الأسبوعية
                </span>
                <span className="relative z-10 text-xs sm:text-sm font-black text-[#FDE68A] mt-0.5 drop-shadow">
                  قم بتقديم الهدايا للفوز بالمكافآت
                </span>
              </div>

              {/* Countdown Timer */}
              <div className="text-xs font-black text-[#FEF3C7] tabular-nums tracking-wide mt-0.5 drop-shadow">
                العد التنازلي {countdown.d} يوم {countdown.h} ساعة {countdown.m} دقيقة {countdown.s} ثانية
              </div>

              {/* Switcher: مكافآت | تصنيف */}
              <div className="mt-3 p-1 rounded-full bg-[#2B200B]/95 border border-[#B45309]/70 shadow-inner grid grid-cols-2 w-full max-w-[270px]">
                <button
                  type="button"
                  onClick={() => setActiveTab('rewards')}
                  className={`h-9 rounded-full text-xs font-black transition-all cursor-pointer ${
                    activeTab === 'rewards'
                      ? 'bg-gradient-to-b from-[#FEF08A] via-[#FACC15] to-[#D97706] text-[#451A03] shadow-[0_2px_10px_rgba(250,204,21,0.4)]'
                      : 'text-[#E7D8B6] hover:text-white'
                  }`}
                >
                  مكافآت
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('ranking')}
                  className={`h-9 rounded-full text-xs font-black transition-all cursor-pointer ${
                    activeTab === 'ranking'
                      ? 'bg-gradient-to-b from-[#FEF08A] via-[#FACC15] to-[#D97706] text-[#451A03] shadow-[0_2px_10px_rgba(250,204,21,0.4)]'
                      : 'text-[#E7D8B6] hover:text-white'
                  }`}
                >
                  تصنيف
                </button>
              </div>
            </div>

            {activeTab === 'rewards' ? (
              <div className="space-y-4">
                <p className="text-center text-xs font-bold text-[#F5E6C8] leading-relaxed px-4">
                  إذا وصل عدد الهدايا التي تقدمها الأسرة كل أسبوع إلى مستويات مختلفة، يمكن لأفراد الأسرة الحصول على مكافآت VIP وكوينز وفيرة
                </p>

                {/* Tier Milestone Selector Pills */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none px-1 justify-start sm:justify-center">
                  {WEEKLY_TIERS.map((tier) => {
                    const active = tier.id === selectedTierId;
                    return (
                      <button
                        key={tier.id}
                        type="button"
                        onClick={() => setSelectedTierId(tier.id)}
                        dir="ltr"
                        className={`h-9 px-4 rounded-full text-xs font-black tabular-nums whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                          active
                            ? 'bg-gradient-to-b from-[#FEF08A] via-[#FACC15] to-[#D97706] text-[#451A03] border border-[#FFFBEB] shadow-[0_4px_12px_rgba(250,204,21,0.35)]'
                            : 'bg-[#362810]/90 text-[#B8A682] border border-[#785925]/50 hover:text-white'
                        }`}
                      >
                        {tier.label}
                      </button>
                    );
                  })}
                </div>

                {/* Section 1: مكافآت-رئيس العائلة */}
                <div className="pt-2">
                  <EmeraldGemRibbonTitle title="مكافآت-رئيس العائلة" />
                  <div className="-mt-4 pt-7 pb-4 px-4 rounded-2xl bg-[#291E09]/95 border border-[#CA8A04]/70 shadow-[0_10px_24px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(254,240,138,0.16)] grid grid-cols-2 gap-3.5">
                    {/* Leader VIP Crest Badge */}
                    <div className="flex flex-col items-center">
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewVipModal({
                            tier: leaderVipTier,
                            kind: 'badge',
                            roleLabel: 'شارة رئيس العائلة (7 أيام)',
                          })
                        }
                        style={{
                          background: leaderVipTier.theme.panelBgGradient,
                          borderColor: `${leaderVipTier.theme.borderHex}70`,
                        }}
                        className="relative w-28 h-28 rounded-xl border flex items-center justify-center p-2 shadow-inner cursor-pointer group overflow-hidden"
                      >
                        <span className="absolute top-0 left-0 z-10 px-2 py-0.5 rounded-br-lg rounded-tl-xl bg-[#5C4115] border-r border-b border-[#CA8A04]/50 text-[10px] font-black text-[#FDE68A]">
                          x7d
                        </span>
                        <img
                          src={leaderVipTier.badge.previewUrl}
                          alt={leaderVipTier.badge.name}
                          referrerPolicy="no-referrer"
                          className="w-20 h-20 object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)] group-hover:scale-105 transition-transform"
                        />
                        <span className="absolute bottom-1.5 left-1.5 w-6 h-6 rounded-full bg-black/60 border border-white/35 flex items-center justify-center text-white">
                          <Play size={10} className="fill-white" />
                        </span>
                      </button>
                      <div className="mt-2 flex flex-col items-center gap-1">
                        <VipBadgeChip vipLevel={leaderVipTier.level} size="xs" />
                        <span className="text-[11px] font-bold text-[#F5E6C8] text-center leading-tight">
                          {leaderVipTier.badge.name}
                        </span>
                      </div>
                    </div>

                    {/* Leader Coins */}
                    <div className="flex flex-col items-center">
                      <div className="w-28 h-28 rounded-xl bg-[#3D2C0F]/95 border border-[#926B28]/70 flex items-center justify-center p-2 shadow-inner">
                        <GoldCoinMedal3D className="w-16 h-16 drop-shadow-[0_4px_12px_rgba(250,204,21,0.35)]" />
                      </div>
                      <span className="text-xs font-black text-[#FDE68A] mt-2 tabular-nums">
                        {currentTier.leaderCoins.toLocaleString('en-US')} كوينز
                      </span>
                    </div>
                  </div>
                </div>

                {/* Section 2: مكافآت-عضو */}
                <div className="pt-2">
                  <EmeraldGemRibbonTitle title="مكافآت-عضو" />
                  <div className="-mt-4 pt-7 pb-4 px-3 rounded-2xl bg-[#291E09]/95 border border-[#CA8A04]/70 shadow-[0_10px_24px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(254,240,138,0.16)] grid grid-cols-3 gap-2.5">
                    {/* 1. VIP Member Entrance */}
                    <div className="flex flex-col items-center">
                      <button
                        type="button"
                        onClick={() => triggerVipEntrancePreview(memberVipTier, 'ride')}
                        style={{ borderColor: `${memberVipTier.theme.borderHex}70` }}
                        className="relative w-full aspect-square rounded-xl bg-[#13111E] border overflow-hidden flex items-center justify-center shadow-inner cursor-pointer group"
                      >
                        <span className="absolute top-0 left-0 z-10 px-1.5 py-0.5 rounded-br-lg bg-[#5C4115] text-[10px] font-black text-[#FDE68A]">
                          x7d
                        </span>
                        <img
                          src={memberVipTier.entrance.previewImage}
                          alt={memberVipTier.entrance.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent pointer-events-none" />
                        <span className="absolute bottom-1.5 left-1.5 w-6 h-6 rounded-full bg-black/65 border border-white/40 flex items-center justify-center text-white">
                          <Play size={11} className="fill-white" />
                        </span>
                      </button>
                      <span className="text-[11px] font-bold text-[#F5E6C8] mt-1.5 text-center leading-tight">
                        {memberVipTier.entrance.name}
                      </span>
                    </div>

                    {/* 2. VIP Entry Banner */}
                    <div className="flex flex-col items-center">
                      <button
                        type="button"
                        onClick={() => triggerVipEntrancePreview(memberVipTier, 'banner')}
                        style={{
                          background: memberVipTier.theme.panelBgGradient,
                          borderColor: `${memberVipTier.theme.borderHex}70`,
                        }}
                        className="relative w-full aspect-square rounded-xl border flex items-center justify-center px-1.5 shadow-inner cursor-pointer group overflow-hidden"
                      >
                        <span className="absolute top-0 left-0 z-10 px-1.5 py-0.5 rounded-br-lg bg-[#5C4115] text-[10px] font-black text-[#FDE68A]">
                          x7d
                        </span>
                        <img
                          src={memberVipTier.entryBanner.previewImage}
                          alt={memberVipTier.entryBanner.name}
                          referrerPolicy="no-referrer"
                          className="w-[95%] h-auto max-h-[65%] object-contain drop-shadow-[0_4px_12px_rgba(0,0,0,0.85)] group-hover:scale-105 transition-transform"
                        />
                        <span className="absolute bottom-1.5 left-1.5 w-6 h-6 rounded-full bg-black/65 border border-white/40 flex items-center justify-center text-white">
                          <Play size={11} className="fill-white" />
                        </span>
                      </button>
                      <span className="text-[11px] font-bold text-[#F5E6C8] mt-1.5 text-center leading-tight">
                        {memberVipTier.entryBanner.name}
                      </span>
                    </div>

                    {/* 3. Authentic VIP Frame (live transparent cutout via AvatarWithFrame) */}
                    <div className="flex flex-col items-center">
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewVipModal({
                            tier: memberVipTier,
                            kind: 'frame',
                            roleLabel: 'إطار أعضاء العائلة (7 أيام)',
                          })
                        }
                        style={{
                          background: memberVipTier.theme.panelBgGradient,
                          borderColor: `${memberVipTier.theme.borderHex}70`,
                        }}
                        className="relative w-full aspect-square rounded-xl border flex items-center justify-center p-2 shadow-inner cursor-pointer group overflow-visible"
                      >
                        <span className="absolute top-0 left-0 z-30 px-1.5 py-0.5 rounded-br-lg rounded-tl-xl bg-[#5C4115] text-[10px] font-black text-[#FDE68A]">
                          x7d
                        </span>
                        <div className="flex items-center justify-center group-hover:scale-105 transition-transform overflow-visible">
                          <AvatarWithFrame
                            src={previewAvatarSrc}
                            name={previewDisplayName}
                            frameId={memberVipTier.frame.id}
                            size={44}
                            animated={true}
                          />
                        </div>
                        <span className="absolute bottom-1.5 left-1.5 z-30 w-6 h-6 rounded-full bg-black/65 border border-white/40 flex items-center justify-center text-white">
                          <Play size={11} className="fill-white" />
                        </span>
                      </button>
                      <span className="text-[11px] font-bold text-[#F5E6C8] mt-1.5 text-center leading-tight">
                        {memberVipTier.frame.name}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Sections 3..22: مكافآت-top1 through مكافآت-top20 */}
                {topRewardRanks.map((entry) => (
                  <div key={entry.rank} className="pt-1">
                    <EmeraldGemRibbonTitle title={`مكافآت-top${entry.rank}`} />
                    <div className="-mt-4 pt-7 pb-4 px-4 rounded-2xl bg-[#291E09]/95 border border-[#CA8A04]/70 shadow-[0_10px_24px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(254,240,138,0.14)] space-y-3">
                      {entry.vipTier ? (
                        <div className="grid grid-cols-2 gap-3.5">
                          {/* VIP Badge Reward */}
                          <div className="flex flex-col items-center">
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewVipModal({
                                  tier: entry.vipTier!,
                                  kind: 'badge',
                                  roleLabel: `شارة الداعم top${entry.rank} (7 أيام)`,
                                })
                              }
                              style={{
                                background: entry.vipTier.theme.panelBgGradient,
                                borderColor: `${entry.vipTier.theme.borderHex}70`,
                              }}
                              className="relative w-28 h-28 rounded-xl border flex items-center justify-center p-2 shadow-inner cursor-pointer group overflow-hidden"
                            >
                              <span className="absolute top-0 left-0 z-10 px-2 py-0.5 rounded-br-lg rounded-tl-xl bg-[#5C4115] border-r border-b border-[#CA8A04]/50 text-[10px] font-black text-[#FDE68A]">
                                x7d
                              </span>
                              <img
                                src={entry.vipTier.badge.previewUrl}
                                alt={entry.vipTier.badge.name}
                                referrerPolicy="no-referrer"
                                className="w-20 h-20 object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)] group-hover:scale-105 transition-transform"
                              />
                              <span className="absolute bottom-1.5 left-1.5 w-6 h-6 rounded-full bg-black/60 border border-white/35 flex items-center justify-center text-white">
                                <Play size={10} className="fill-white" />
                              </span>
                            </button>
                            <div className="mt-2 flex flex-col items-center gap-1">
                              <VipBadgeChip vipLevel={entry.vipTier.level} size="xs" />
                              <span className="text-[11px] font-bold text-[#F5E6C8] text-center leading-tight">
                                {entry.vipTier.badge.name}
                              </span>
                            </div>
                          </div>

                          {/* Coin Prize (Exact) */}
                          <div className="flex flex-col items-center">
                            <div className="w-28 h-28 rounded-xl bg-[#3D2C0F]/95 border border-[#926B28]/70 flex items-center justify-center p-2 shadow-inner">
                              <GoldCoinMedal3D className="w-16 h-16 drop-shadow-[0_4px_12px_rgba(250,204,21,0.35)]" />
                            </div>
                            <span className="text-xs font-black text-[#FDE68A] mt-2 tabular-nums">
                              {entry.coins.toLocaleString('en-US')} كوينز
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center">
                          <div className="w-28 h-28 rounded-xl bg-[#3D2C0F]/95 border border-[#926B28]/70 flex items-center justify-center p-2 shadow-inner">
                            <GoldCoinMedal3D className="w-16 h-16 drop-shadow-[0_4px_12px_rgba(250,204,21,0.35)]" />
                          </div>
                          <span className="text-xs font-black text-[#FDE68A] mt-2 tabular-nums">
                            {entry.coins.toLocaleString('en-US')} كوينز
                          </span>
                        </div>
                      )}

                      <p className="text-center text-xs font-bold text-[#F5E6C8]/95 leading-snug">
                        * يجب أن تكون قيمة الهدية الأسبوعية &gt; {currentTier.minClaimCoins.toLocaleString('en-US')} الكوينزات للمطالبة بها
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              /* Weekly Family Gifting Ranking View */
              <div className="space-y-2.5 pt-2">
                {weeklyRankingList.length === 0 ? (
                  <div className="py-12 rounded-2xl bg-[#291E09]/95 border border-[#CA8A04]/50 text-center text-xs font-bold text-[#E7D8B6]">
                    لا توجد عائلات مسجلة في التصنيف الأسبوعي حالياً
                  </div>
                ) : (
                  weeklyRankingList.map((fam, idx) => {
                    const isCurrent = Number(fam.id) === Number(family.id);
                    const weeklyPts = Math.max(0, Math.floor(Number(fam.weeklySupportCoins) || 0));
                    return (
                      <div
                        key={fam.id}
                        className={`rounded-2xl p-3 border flex items-center justify-between gap-3 ${
                          isCurrent
                            ? 'bg-gradient-to-l from-[#3D2C0F] to-[#291E09] border-[#FACC15] shadow-[0_4px_16px_rgba(250,204,21,0.2)]'
                            : 'bg-[#291E09]/95 border-[#926B28]/60'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-black shrink-0 tabular-nums ${
                              idx === 0
                                ? 'bg-gradient-to-b from-[#FEF08A] to-[#D97706] text-[#451A03]'
                                : idx === 1
                                ? 'bg-gradient-to-b from-[#E2E8F0] to-[#94A3B8] text-[#0F172A]'
                                : idx === 2
                                ? 'bg-gradient-to-b from-[#FDBA74] to-[#9A3412] text-white'
                                : 'bg-[#3D2C0F] text-[#FDE68A] border border-[#926B28]/60'
                            }`}
                          >
                            {idx < 3 ? <Trophy size={14} /> : idx + 1}
                          </div>

                          <img
                            src={resolveFamilyImageSrc(fam.image)}
                            alt={fam.name}
                            referrerPolicy="no-referrer"
                            className="w-11 h-11 rounded-xl object-cover border border-[#FACC15]/60 shrink-0"
                          />

                          <div className="min-w-0">
                            <div className="text-xs font-black text-white truncate flex items-center gap-1.5">
                              <span className="truncate">{fam.name}</span>
                              {isCurrent && (
                                <span className="text-[10px] text-[#FACC15] shrink-0">· عائلتك</span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#D6C39A] font-semibold mt-0.5 tabular-nums">
                              ID: {fam.id} · {fam.members?.length || 1} عضو
                            </div>
                          </div>
                        </div>

                        <div className="text-end shrink-0 tabular-nums">
                          <div className="text-xs font-black text-[#FACC15]">
                            {weeklyPts.toLocaleString('en-US')}
                          </div>
                          <div className="text-[10px] text-[#B8A682]">هدية أسبوعية</div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </main>

          {/* Sticky Bottom Footer Bar */}
          <footer
            style={{ paddingBottom: 'calc(0.75rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
            className="relative z-20 px-4 pt-3 bg-gradient-to-t from-[#261B07] via-[#3A2A0E] to-[#4B3611]/95 border-t border-[#CA8A04]/50 text-center shrink-0"
          >
            <span className="text-xs sm:text-sm font-black text-[#F5E6C8] tabular-nums">
              قيمة الهدايا المقدمة من العائلة الحالية: {myWeeklyGifts.toLocaleString('en-US')}
            </span>
          </footer>

          {/* Animated VIP Badge / VIP Frame Preview Modal */}
          <AnimatePresence>
            {previewVipModal && (
              <div
                className="fixed inset-0 z-[160] bg-black/80 flex items-center justify-center p-4"
                onClick={() => setPreviewVipModal(null)}
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.92 }}
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    background: previewVipModal.tier.theme.panelBgGradient,
                    borderColor: `${previewVipModal.tier.theme.borderHex}80`,
                  }}
                  className="w-full max-w-xs rounded-3xl border-2 p-5 text-center space-y-3.5 shadow-2xl"
                >
                  <div className="flex items-center justify-between">
                    <span
                      style={{ color: previewVipModal.tier.theme.nameTextColor }}
                      className="text-xs font-black"
                    >
                      {previewVipModal.roleLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPreviewVipModal(null)}
                      className="w-8 h-8 rounded-full bg-white/10 text-white flex items-center justify-center cursor-pointer"
                    >
                      <X size={16} />
                    </button>
                  </div>

                  {previewVipModal.kind === 'frame' ? (
                    <>
                      <div className="py-7 flex items-center justify-center">
                        <AvatarWithFrame
                          src={previewAvatarSrc}
                          name={previewDisplayName}
                          frameId={previewVipModal.tier.frame.id}
                          size={76}
                          animated={true}
                        />
                      </div>
                      <div className="flex items-center justify-center gap-2">
                        <VipBadgeChip vipLevel={previewVipModal.tier.level} size="sm" animated />
                        <h4 className="text-sm font-black text-white">
                          {previewVipModal.tier.frame.name}
                        </h4>
                      </div>
                      <p className="text-xs text-white/75 leading-relaxed">
                        {previewVipModal.tier.frame.subtitle}
                      </p>
                    </>
                  ) : (
                    <>
                      <div className="py-2 flex items-center justify-center">
                        <AlphaVideoCanvas
                          videoUrl={previewVipModal.tier.badge.alphaVideoUrl}
                          posterUrl={previewVipModal.tier.badge.previewUrl}
                          alt={previewVipModal.tier.badge.name}
                          loop={true}
                          muted={true}
                          className="w-36 h-36 drop-shadow-[0_10px_24px_rgba(0,0,0,0.8)]"
                        />
                      </div>
                      <div className="flex items-center justify-center gap-2 bg-black/40 px-3.5 py-2 rounded-2xl border border-white/10">
                        <span
                          data-no-translate="true"
                          style={{ color: previewVipModal.tier.theme.nameTextColor }}
                          className="text-xs font-black truncate"
                        >
                          {previewDisplayName}
                        </span>
                        <VipBadgeChip vipLevel={previewVipModal.tier.level} size="md" animated />
                      </div>
                      <div>
                        <h4 className="text-sm font-black text-white">
                          {previewVipModal.tier.badge.name}
                        </h4>
                        <p className="text-xs text-white/70 mt-1">
                          تظهر شارة {previewVipModal.tier.compactLabel} المتحركة بجانب اسمك في الغرف والدردشة لمدة 7 أيام
                        </p>
                      </div>
                    </>
                  )}
                </motion.div>
              </div>
            )}
          </AnimatePresence>

          {/* Simulated Voice Room Stage for VIP Entrance & Entry Bar Preview */}
          {previewStageEntrance && (
            <div className="fixed inset-0 z-[170] bg-[#0B0D14] flex flex-col items-center justify-between overflow-hidden">
              <div className="w-full h-full md:w-[390px] md:h-[min(92vh,844px)] md:my-auto md:rounded-[36px] md:border md:border-amber-400/30 bg-gradient-to-b from-[#171226] via-[#0F111A] to-[#08090F] relative flex flex-col justify-between p-4 overflow-hidden">
                <div className="flex items-center justify-between text-xs text-white/80 z-10">
                  <div className="flex items-center gap-2">
                    <span className="font-black text-[11px]">{previewStageEntrance.title}</span>
                  </div>
                  <button
                    type="button"
                    onClick={stopEntrancePreview}
                    className="w-8 h-8 rounded-full bg-black/50 border border-white/20 text-white flex items-center justify-center cursor-pointer"
                    aria-label="إغلاق المعاينة"
                  >
                    <X size={16} />
                  </button>
                </div>

                <div className="grid grid-cols-4 gap-3 my-auto opacity-45 pointer-events-none">
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((seat) => (
                    <div key={seat} className="flex flex-col items-center gap-1">
                      <div className="w-12 h-12 rounded-full bg-white/10 border border-white/15 flex items-center justify-center text-white/60">
                        <Mic size={15} />
                      </div>
                      <span className="text-[10px] text-white/50 font-bold">#{seat}</span>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between text-white/45 text-xs z-10">
                  <span className="inline-flex items-center gap-1">
                    <Users size={14} /> مجلس {previewStageEntrance.tier.compactLabel}
                  </span>
                  <Gift size={16} />
                </div>

                <RoomEntranceOverlay
                  entrance={previewStageEntrance.active}
                  previewItem={previewStageEntrance.item}
                  zIndexClass="z-[180]"
                />
              </div>
            </div>
          )}

          {/* Help / Rules Modal */}
          <AnimatePresence>
            {showHelpModal && (
              <div
                className="fixed inset-0 z-[160] bg-black/78 flex items-center justify-center p-4"
                onClick={() => setShowHelpModal(false)}
              >
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 16 }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-sm rounded-3xl bg-[#261B07] border border-[#FACC15]/70 p-5 space-y-3 text-start shadow-2xl"
                >
                  <div className="flex items-center justify-between border-b border-[#CA8A04]/35 pb-2.5">
                    <h3 className="text-sm font-black text-[#FDE047]">قواعد مكافآت العائلة الأسبوعية</h3>
                    <button
                      type="button"
                      onClick={() => setShowHelpModal(false)}
                      className="w-8 h-8 rounded-full bg-white/10 text-white flex items-center justify-center cursor-pointer"
                    >
                      <X size={16} />
                    </button>
                  </div>
                  <ul className="space-y-2 text-xs text-[#F5E6C8] leading-relaxed">
                    <li>· تُحتسب جميع الهدايا المرسلة من أعضاء العائلة أسبوعياً نحو مستوى المكافأة الأسبوعية.</li>
                    <li>· عند وصول العائلة للحد المطلوب (90M / 195M / 480M)، يحصل رئيس العائلة والأعضاء وأفضل 20 داعماً على مكافآت الكوينز وأطقم وشارات وإطارات VIP الحصرية.</li>
                    <li>· يُعاد ضبط العداد الأسبوعي كل أحد الساعة 23:59 ويتم تصنيف العائلات في تبويب «تصنيف».</li>
                  </ul>
                </motion.div>
              </div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

