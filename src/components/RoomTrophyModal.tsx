import React, { useEffect, useState, useCallback, useId } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Coins, Loader2, CheckCircle2, Crown, Send, UserCheck } from 'lucide-react';
import { RoomSupporterEntry, RoomWeeklyClaimRecord } from '../types.ts';
import { dispatchAppToast } from './AppToast.tsx';
import { useAppI18n } from '../utils/i18n.tsx';
import { CoinEmblem3D } from './CoinEmblem3D.tsx';
import { CountryFlagBadge } from './CountryFlagDisplay.tsx';
import { SwipeBottomSheet } from './SwipeBottomSheet.tsx';
import { getAuthHeaders } from '../utils/authToken.ts';

export function formatRoomSupportCompact(rawAmount: number): string {
  const n = Math.max(0, Math.floor(Number(rawAmount) || 0));
  if (n < 1000) return String(n);
  if (n < 1_000_000) {
    const val = Math.floor((n / 1000) * 10) / 10;
    return `${val}K`;
  }
  if (n < 1_000_000_000) {
    const val = Math.floor((n / 1_000_000) * 10) / 10;
    return `${val}M`;
  }
  const val = Math.floor((n / 1_000_000_000) * 10) / 10;
  return `${val}B`;
}

/** Glossy golden winged trophy with centered white star & soft sparkles (matches compact room trophy pill) */
export const RoomWingedTrophyIcon: React.FC<{ className?: string }> = React.memo(({ className = 'w-5 h-5' }) => {
  const uid = useId().replace(/:/g, '_');
  const cupGrad = `wtCup_${uid}`;
  const wingGrad = `wtWing_${uid}`;
  const baseGrad = `wtBase_${uid}`;

  return (
    <svg viewBox="0 0 36 32" fill="none" className={`inline-block shrink-0 ${className}`} aria-hidden="true">
      <defs>
        <linearGradient id={cupGrad} x1="18" y1="5" x2="18" y2="23" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF08A" />
          <stop offset="45%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
        <linearGradient id={wingGrad} x1="0" y1="6" x2="0" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
        <linearGradient id={baseGrad} x1="18" y1="22" x2="18" y2="29" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>

      {/* Left Wing */}
      <path
        d="M11 8.5L3.2 7.2C2.4 7.1 2 8 2.6 8.6L5 10.7L4.2 11.4C3.7 11.8 4 12.7 4.7 12.8L7.4 13.1L6.9 14C6.5 14.6 7 15.4 7.7 15.4L11.5 15.3Z"
        fill={`url(#${wingGrad})`}
      />
      {/* Right Wing */}
      <path
        d="M25 8.5L32.8 7.2C33.6 7.1 34 8 33.4 8.6L31 10.7L31.8 11.4C32.3 11.8 32 12.7 31.3 12.8L28.6 13.1L29.1 14C29.5 14.6 29 15.4 28.3 15.4L24.5 15.3Z"
        fill={`url(#${wingGrad})`}
      />

      {/* Rim */}
      <rect x="9.5" y="4.8" width="17" height="3.2" rx="1.6" fill="#FEF08A" />

      {/* Cup Body */}
      <path
        d="M10.5 7.5H25.5L24.6 15.1C24.2 19 21.3 21.6 18 21.6C14.7 21.6 11.8 19 11.4 15.1L10.5 7.5Z"
        fill={`url(#${cupGrad})`}
      />
      {/* Glossy Side Highlight */}
      <path
        d="M12.2 8.4H14.6L14.1 14.7C13.9 16.9 14.8 18.7 16 19.8C13.8 19.1 12.6 17 12.4 14.6L12.2 8.4Z"
        fill="#FFFFFF"
        fillOpacity="0.32"
      />

      {/* Centered White Star */}
      <path
        d="M18 9.9L19.25 12.5L22.1 12.9L20.02 14.9L20.52 17.7L18 16.36L15.48 17.7L15.98 14.9L13.9 12.9L16.75 12.5L18 9.9Z"
        fill="#FFFDF5"
      />

      {/* Stem & Base */}
      <path d="M15.8 21.1H20.2V24.6H15.8V21.1Z" fill={`url(#${baseGrad})`} />
      <rect x="11.5" y="24.2" width="13" height="3.4" rx="1.7" fill={`url(#${baseGrad})`} />
      <rect x="13" y="24.7" width="10" height="0.9" rx="0.45" fill="#FFFBEB" fillOpacity="0.5" />
    </svg>
  );
});

RoomWingedTrophyIcon.displayName = 'RoomWingedTrophyIcon';

/** Ornate crest frame wrapping top-3 podium avatars */
const PodiumCrestFrame: React.FC<{ rank: 1 | 2 | 3; avatar?: string; name?: string }> = ({
  rank,
  avatar,
  name,
}) => {
  const isFirst = rank === 1;
  const boxClass = isFirst ? 'w-[76px] h-[76px]' : 'w-[64px] h-[64px]';
  const avatarClass = isFirst ? 'w-[54px] h-[54px]' : 'w-[46px] h-[46px]';

  const palette =
    rank === 1
      ? {
          ring: 'from-[#FEF08A] via-[#F59E0B] to-[#B91C1C]',
          glow: 'shadow-[0_0_24px_rgba(251,191,36,0.45)]',
          crownColor: '#FDE047',
          accent: '#EF4444',
          wing: '#F59E0B',
        }
      : rank === 2
      ? {
          ring: 'from-[#A7F3D0] via-[#10B981] to-[#F59E0B]',
          glow: 'shadow-[0_0_18px_rgba(16,185,129,0.35)]',
          crownColor: '#FDE68A',
          accent: '#10B981',
          wing: '#34D399',
        }
      : {
          ring: 'from-[#F5F3FF] via-[#C4B5FD] to-[#7C3AED]',
          glow: 'shadow-[0_0_18px_rgba(196,181,253,0.35)]',
          crownColor: '#E9D5FF',
          accent: '#A78BFA',
          wing: '#DDD6FE',
        };

  return (
    <div className={`relative ${boxClass} flex items-center justify-center shrink-0`}>
      {/* Decorative Royal Crest Wings & Crown */}
      <svg
        viewBox="0 0 96 96"
        className="absolute inset-0 w-full h-full pointer-events-none z-20"
        fill="none"
        aria-hidden="true"
      >
        {/* Top Crown */}
        <path
          d="M35 16L40 7L48 13L56 7L61 16L58 21H38L35 16Z"
          fill={palette.crownColor}
          stroke="rgba(255,255,255,0.65)"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <circle cx="48" cy="14.5" r="2.2" fill={palette.accent} />
        {/* Left & Right Ornamental Crest Ears */}
        <path
          d="M17 34C10 38 9 50 15 58L21 53C17 47 17.5 41 21 37L17 34Z"
          fill={palette.wing}
          fillOpacity="0.92"
        />
        <path
          d="M79 34C86 38 87 50 81 58L75 53C79 47 78.5 41 75 37L79 34Z"
          fill={palette.wing}
          fillOpacity="0.92"
        />
        {/* Bottom Jewel Ribbon */}
        <path
          d="M31 79L48 87L65 79L61 73L48 79L35 73L31 79Z"
          fill={palette.crownColor}
          stroke={palette.accent}
          strokeWidth="1"
          strokeLinejoin="round"
        />
        <circle cx="48" cy="80.5" r="2.6" fill={palette.accent} />
      </svg>

      {/* Beveled Shield Avatar Frame */}
      <div
        className={`relative z-10 p-[2.5px] rounded-[16px] bg-gradient-to-br ${palette.ring} ${palette.glow} mt-1.5`}
      >
        <div className={`${avatarClass} rounded-[13px] overflow-hidden bg-[#1D1138] flex items-center justify-center`}>
          {avatar ? (
            <img
              src={avatar}
              alt={name || ''}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <span className="text-base font-black text-white/45">
              {name ? name.slice(0, 1) : rank}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

type TrophyPeriod = 'hourly' | 'daily' | 'weekly' | 'monthly';

interface TrophyApiPayload {
  totalSupportCoins: number;
  hourlyTotalCoins?: number;
  dailyTotalCoins: number;
  weeklyTotalCoins: number;
  monthlyTotalCoins: number;
  hourlySupporters?: RoomSupporterEntry[];
  dailySupporters: RoomSupporterEntry[];
  weeklySupporters: RoomSupporterEntry[];
  monthlySupporters: RoomSupporterEntry[];
  rewardPercent: number;
  weeklyRewardPool?: number;
  claimedWeeklyCoins?: number;
  weeklyClaim: RoomWeeklyClaimRecord | null;
  claimableWeeklyCoins: number;
}

interface RoomTrophyModalProps {
  isOpen: boolean;
  onClose: () => void;
  roomId: number | string;
  roomName: string;
  currentUserId: number | string;
  currentUserName?: string;
  currentUserAvatar?: string;
  currentUserCountry?: string;
  isOwner: boolean;
  liveTotalSupportCoins: number;
  onClaimSuccess?: (rewardCoins: number, newBalance: number, recipientId: number | string) => void;
}

export const RoomTrophyModal: React.FC<RoomTrophyModalProps> = ({
  isOpen,
  onClose,
  roomId,
  roomName,
  currentUserId,
  currentUserName,
  currentUserAvatar,
  currentUserCountry,
  isOwner,
  liveTotalSupportCoins,
  onClaimSuccess,
}) => {
  const { dir } = useAppI18n();
  const [period, setPeriod] = useState<TrophyPeriod>('daily');
  const [loading, setLoading] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [data, setData] = useState<TrophyApiPayload | null>(null);

  // Small withdraw popup state (owner only)
  const [showWithdrawPopup, setShowWithdrawPopup] = useState(false);
  const [withdrawTargetMode, setWithdrawTargetMode] = useState<'self' | 'user'>('self');
  const [targetUserIdInput, setTargetUserIdInput] = useState('');
  const [withdrawAmountInput, setWithdrawAmountInput] = useState('');

  const fetchTrophyData = useCallback(async () => {
    if (!roomId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/rooms/${roomId}/trophy`, { cache: 'no-store' });
      const json = await res.json().catch(() => null);
      if (res.ok && json) {
        setData(json);
      }
    } catch {
      // Keep previous data if transient network error
    } finally {
      setLoading(false);
    }
  }, [roomId]);

  useEffect(() => {
    if (isOpen) {
      fetchTrophyData();
    } else {
      setShowWithdrawPopup(false);
    }
  }, [isOpen, fetchTrophyData, liveTotalSupportCoins]);

  const weeklyTotal = data?.weeklyTotalCoins || 0;
  const rewardPercent = data?.rewardPercent || 5;
  const claimableCoins = data?.claimableWeeklyCoins || 0;
  const claimedWeeklyCoins =
    data?.claimedWeeklyCoins ??
    Number(data?.weeklyClaim?.claimedCoins ?? data?.weeklyClaim?.rewardCoins ?? 0);
  const weeklyClaim = data?.weeklyClaim || null;

  const openWithdrawPopup = () => {
    setWithdrawTargetMode('self');
    setTargetUserIdInput('');
    setWithdrawAmountInput(claimableCoins > 0 ? String(claimableCoins) : '');
    setShowWithdrawPopup(true);
  };

  const handleConfirmWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner || claiming) return;

    const parsedAmount = Math.floor(Number(withdrawAmountInput));
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      dispatchAppToast('يرجى إدخال كمية كوينز صحيحة للسحب', 'error');
      return;
    }
    if (parsedAmount > claimableCoins) {
      dispatchAppToast(
        `الكمية تتجاوز المتاح للسحب (${claimableCoins.toLocaleString('en-US')} كوينز)`,
        'error'
      );
      return;
    }

    const cleanedTargetId = targetUserIdInput.trim();
    if (withdrawTargetMode === 'user' && !cleanedTargetId) {
      dispatchAppToast('يرجى إدخال رقم آيدي الشخص المستلم', 'error');
      return;
    }

    setClaiming(true);
    try {
      const res = await fetch(`/api/rooms/${roomId}/trophy/claim-weekly`, {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          actorUserId: currentUserId,
          amount: parsedAmount,
          targetUserId: withdrawTargetMode === 'user' ? cleanedTargetId : currentUserId,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        dispatchAppToast(json?.error || 'تعذر سحب المكافأة الأسبوعية', 'error');
        return;
      }
      const reward = Number(json?.rewardCoins || parsedAmount);
      const newBal = Number(json?.newBalance || 0);
      const recipientId = json?.recipientId ?? (withdrawTargetMode === 'user' ? cleanedTargetId : currentUserId);

      setShowWithdrawPopup(false);
      if (onClaimSuccess && reward > 0) {
        onClaimSuccess(reward, newBal, recipientId);
      }
      await fetchTrophyData();
    } catch {
      dispatchAppToast('تعذر الاتصال بالخادم، حاول مجدداً', 'error');
    } finally {
      setClaiming(false);
    }
  };

  const activeList: RoomSupporterEntry[] =
    period === 'hourly'
      ? data?.hourlySupporters || []
      : period === 'daily'
      ? data?.dailySupporters || []
      : period === 'weekly'
      ? data?.weeklySupporters || []
      : data?.monthlySupporters || [];

  const top1 = activeList[0] || null;
  const top2 = activeList[1] || null;
  const top3 = activeList[2] || null;
  const restList = activeList.slice(3);

  const myIndex = activeList.findIndex((s) => String(s.userId) === String(currentUserId));
  const myEntry = myIndex >= 0 ? activeList[myIndex] : null;
  const myRankLabel = myIndex >= 0 ? String(myIndex + 1) : '-';
  const myScore = myEntry?.totalCoins || 0;

  const renderPodiumSlot = (entry: RoomSupporterEntry | null, rank: 1 | 2 | 3) => {
    const isFirst = rank === 1;
    const cylinderHeight = isFirst ? 'h-[118px]' : rank === 2 ? 'h-[98px]' : 'h-[90px]';
    const topDiscColor = isFirst
      ? 'radial-gradient(ellipse at 50% 42%, #B78EFF 0%, #7C3AED 72%, #5B21B6 100%)'
      : 'radial-gradient(ellipse at 50% 42%, #A278F7 0%, #6D28D9 75%, #4C1D95 100%)';
    const bodyGradient = isFirst
      ? 'linear-gradient(180deg, #7C3AED 0%, #5B21B6 48%, #341368 100%)'
      : 'linear-gradient(180deg, #6D28D9 0%, #4C1D95 52%, #2B0F57 100%)';

    return (
      <div className={`flex flex-col items-center justify-end min-w-0 flex-1 ${isFirst ? 'z-20 -mx-1' : 'z-10'}`}>
        {/* Floating Avatar with Ornate Crest Frame */}
        <div className={`relative -mb-4 z-20 ${entry ? '' : 'opacity-65'}`}>
          <PodiumCrestFrame rank={rank} avatar={entry?.avatar} name={entry?.name} />
        </div>

        {/* 3D Glowing Violet Cylindrical Pedestal */}
        <div className={`relative w-full ${cylinderHeight} flex flex-col items-center pt-5 pb-2 px-1.5`}>
          {/* Cylinder Body */}
          <div
            className="absolute inset-x-0 top-3 bottom-0 rounded-t-[44%_18px]"
            style={{
              background: bodyGradient,
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.28), 0 -4px 20px rgba(124,58,237,0.35)',
            }}
          />
          {/* Glossy Elliptical Top Disc */}
          <div
            className="absolute inset-x-0 top-0 h-[28px] rounded-[50%] pointer-events-none"
            style={{
              background: topDiscColor,
              boxShadow: 'inset 0 1.5px 2px rgba(255,255,255,0.45), 0 2px 10px rgba(167,139,250,0.45)',
            }}
          />

          {/* Supporter Name + Flag + Exact Score inside the Pedestal */}
          <div className="relative z-10 mt-3 w-full flex flex-col items-center gap-1 text-center">
            {entry ? (
              <>
                <div className="max-w-full flex items-center justify-center gap-1 px-0.5">
                  <span
                    data-no-translate="true"
                    className={`font-bold text-white truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.55)] ${
                      isFirst ? 'text-[12px]' : 'text-[11px]'
                    }`}
                  >
                    {entry.name}
                  </span>
                  {entry.country && (
                    <CountryFlagBadge value={entry.country} flagOnly flagClassName="w-3.5 h-2.5 rounded-[2px] shrink-0" />
                  )}
                </div>
                <div className="flex items-center justify-center gap-1 tabular-nums" dir="ltr">
                  <CoinEmblem3D className="w-3.5 h-3.5" />
                  <span className="text-[11px] font-black text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.55)]">
                    {entry.totalCoins.toLocaleString('en-US')}
                  </span>
                </div>
              </>
            ) : (
              <>
                <span className="text-[11px] font-bold text-white/45">—</span>
                <span className="text-[10px] font-semibold text-white/30">لا يوجد</span>
              </>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <SwipeBottomSheet
          isOpen={isOpen}
          onClose={onClose}
          dir={dir}
          headerDragHeight={72}
          overlayClassName="fixed inset-0 z-[78] flex items-end justify-center font-sans"
          backdropClassName="fixed inset-0 bg-black/58"
          sheetClassName="relative z-10 w-full max-w-md rounded-t-[28px] overflow-hidden flex flex-col max-h-[78vh] select-none text-white"
          sheetStyle={{
            background:
              'radial-gradient(ellipse 90% 45% at 50% 34%, rgba(124,58,237,0.55) 0%, rgba(59,18,118,0.88) 42%, #1C0F34 78%, #150B27 100%)',
          }}
        >
            {/* Subtle Ambient Stage Sparkles */}
            <div className="pointer-events-none absolute inset-x-0 top-14 h-[230px] overflow-hidden opacity-60" aria-hidden="true">
              <div className="absolute top-6 left-[12%] w-1 h-1 rounded-full bg-purple-200 shadow-[0_0_8px_#fff]" />
              <div className="absolute top-14 left-[28%] w-0.5 h-0.5 rounded-full bg-amber-200 shadow-[0_0_6px_#fde68a]" />
              <div className="absolute top-8 right-[16%] w-1 h-1 rounded-full bg-white shadow-[0_0_8px_#ddd6fe]" />
              <div className="absolute top-20 right-[30%] w-0.5 h-0.5 rounded-full bg-purple-200 shadow-[0_0_6px_#fff]" />
              <div className="absolute top-3 left-[48%] w-1 h-1 rounded-full bg-violet-200/80 shadow-[0_0_10px_#c4b5fd]" />
            </div>

            {/* Clean Header: Centered Title + Circular Close Button */}
            <div className="relative z-10 px-4 pt-4 pb-2 flex items-center justify-center shrink-0">
              <h3 className="text-[19px] font-black text-white tracking-wide drop-shadow-[0_1px_4px_rgba(0,0,0,0.45)]">
                غرفة
              </h3>
              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق"
                className="absolute end-4 top-3.5 w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white/90 hover:text-white flex items-center justify-center cursor-pointer transition-colors active:scale-95"
              >
                <X size={18} strokeWidth={2.4} />
              </button>
            </div>

            {/* 4 Segmented Pill Tabs: ساعة / يوم / أسبوع / شهر */}
            <div className="relative z-10 px-4 mt-2 shrink-0">
              <div className="grid grid-cols-4 items-center p-1 rounded-full bg-[#120822]/85">
                {(
                  [
                    { id: 'hourly', label: 'ساعة' },
                    { id: 'daily', label: 'يوم' },
                    { id: 'weekly', label: 'أسبوع' },
                    { id: 'monthly', label: 'شهر' },
                  ] as const
                ).map((tab) => {
                  const active = period === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setPeriod(tab.id)}
                      className={`h-9 rounded-full text-[13px] whitespace-nowrap transition-all cursor-pointer ${
                        active
                          ? 'bg-white text-[#1A0D32] font-black shadow-[0_2px_10px_rgba(255,255,255,0.28)]'
                          : 'text-white/70 hover:text-white font-bold'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Owner-Only Weekly Reward Strip (compact dark royal glass) */}
            {isOwner && (weeklyTotal > 0 || weeklyClaim) && (
              <div className="relative z-10 mx-4 mt-3 rounded-2xl bg-white/[0.08] border border-amber-300/25 px-3 py-2 flex items-center justify-between gap-2 shrink-0">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-black text-amber-200">
                    <Crown size={13} className="text-amber-300 shrink-0" />
                    <span className="truncate">مكافأة صاحب الروم الأسبوعية ({rewardPercent}%)</span>
                  </div>
                  <p className="text-[10.5px] text-white/75 mt-0.5 tabular-nums truncate">
                    {claimableCoins > 0
                      ? `متاح للسحب: ${claimableCoins.toLocaleString('en-US')} كوينز`
                      : claimedWeeklyCoins > 0
                      ? `تم سحب ${claimedWeeklyCoins.toLocaleString('en-US')} كوينز هذا الأسبوع`
                      : `دعم الأسبوع ${weeklyTotal.toLocaleString('en-US')} (الحد الأدنى 20 كوينز)`}
                  </p>
                </div>

                {claimableCoins > 0 ? (
                  <button
                    type="button"
                    onClick={openWithdrawPopup}
                    className="h-8 px-3 rounded-full bg-gradient-to-r from-[#F59E0B] to-[#D97706] hover:brightness-105 text-white text-[10.5px] font-black flex items-center gap-1 shrink-0 whitespace-nowrap cursor-pointer active:scale-95 transition-transform shadow-sm"
                  >
                    <Coins size={12} />
                    <span>سحب</span>
                  </button>
                ) : (
                  <div className="h-8 px-2.5 rounded-full bg-white/10 text-amber-200 text-[10px] font-bold flex items-center gap-1 shrink-0 whitespace-nowrap">
                    <CheckCircle2 size={12} />
                    <span>{claimedWeeklyCoins > 0 ? 'مكتمل' : 'غير متاح'}</span>
                  </div>
                )}
              </div>
            )}

            {/* Scrollable Podium + Ranked Rows */}
            <div className="relative z-10 flex-1 overflow-y-auto min-h-[260px]">
              {loading && !data ? (
                <div className="py-20 flex flex-col items-center justify-center gap-2.5 text-xs text-white/75">
                  <Loader2 size={22} className="animate-spin text-purple-200" />
                  <span>جاري تحميل الترتيب...</span>
                </div>
              ) : (
                <>
                  {/* 3D Cylindrical Top-3 Podium Stage */}
                  <div className="px-3 pt-6 flex items-end justify-center gap-1.5">
                    {renderPodiumSlot(top2, 2)}
                    {renderPodiumSlot(top1, 1)}
                    {renderPodiumSlot(top3, 3)}
                  </div>

                  {/* Clean Ranked List (Rank 4+) */}
                  <div
                    className="px-4 pt-3 pb-4 space-y-1 min-h-[120px]"
                    style={{
                      background:
                        'linear-gradient(180deg, rgba(43,15,87,0.45) 0%, rgba(28,15,52,0.88) 40%, #190D30 100%)',
                    }}
                  >
                    {restList.length > 0 ? (
                      restList.map((supporter, idx) => {
                        const rank = idx + 4;
                        return (
                          <div
                            key={`${supporter.userId}-${rank}`}
                            className="py-2 flex items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <span className="w-6 text-center text-[15px] font-black text-white/95 tabular-nums shrink-0">
                                {rank}
                              </span>
                              {supporter.avatar ? (
                                <img
                                  src={supporter.avatar}
                                  alt={supporter.name}
                                  referrerPolicy="no-referrer"
                                  className="w-11 h-11 rounded-[12px] object-cover border border-white/15 shrink-0 bg-[#231444]"
                                />
                              ) : (
                                <div className="w-11 h-11 rounded-[12px] bg-white/10 border border-white/15 flex items-center justify-center text-sm font-black text-purple-100 shrink-0">
                                  {supporter.name?.slice(0, 1) || 'ع'}
                                </div>
                              )}
                              <div className="min-w-0 flex-1 flex items-center gap-1.5">
                                <p
                                  className="text-[13px] font-bold text-white truncate"
                                  data-no-translate="true"
                                >
                                  {supporter.name}
                                </p>
                                {supporter.country && (
                                  <CountryFlagBadge value={supporter.country} flagOnly flagClassName="w-3.5 h-2.5 rounded-[2px] shrink-0" />
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0 tabular-nums" dir="ltr">
                              <CoinEmblem3D className="w-4 h-4" />
                              <span className="text-[13px] font-black text-white">
                                {supporter.totalCoins.toLocaleString('en-US')}
                              </span>
                            </div>
                          </div>
                        );
                      })
                    ) : activeList.length === 0 ? (
                      <div className="py-8 text-center space-y-1">
                        <p className="text-xs font-bold text-white/75">
                          لا يوجد داعمـون في هذه الفترة بعد
                        </p>
                        <p className="text-[11px] text-white/45">
                          أرسل هدية داخل الغرفة لتتصدر المنصة
                        </p>
                      </div>
                    ) : null}
                  </div>
                </>
              )}
            </div>

            {/* Sticky Bottom Bar: Current User Rank & Support Score */}
            <div
              style={{ paddingBottom: 'calc(0.75rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
              className="relative z-20 shrink-0 px-4 pt-3 bg-[#2B1752] border-t border-white/10 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <span className="w-6 text-center text-[15px] font-black text-white/90 tabular-nums shrink-0">
                  {myRankLabel}
                </span>
                {currentUserAvatar ? (
                  <img
                    src={currentUserAvatar}
                    alt={currentUserName || roomName}
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 rounded-[12px] object-cover border border-white/20 shrink-0 bg-[#1B1033]"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-[12px] bg-white/12 border border-white/20 flex items-center justify-center text-sm font-black text-white shrink-0">
                    {(currentUserName || roomName || 'ع').slice(0, 1)}
                  </div>
                )}
                <div className="min-w-0 flex-1 flex items-center gap-1.5">
                  <span
                    className="text-[13.5px] font-bold text-white truncate"
                    data-no-translate="true"
                  >
                    {currentUserName || roomName}
                  </span>
                  {currentUserCountry && (
                    <CountryFlagBadge value={currentUserCountry} flagOnly flagClassName="w-3.5 h-2.5 rounded-[2px] shrink-0" />
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0 tabular-nums" dir="ltr">
                <CoinEmblem3D className="w-4.5 h-4.5" />
                <span className="text-[14px] font-black text-white">
                  {myScore.toLocaleString('en-US')}
                </span>
              </div>
            </div>

            {/* Owner Withdraw / Transfer Popup (matching dark royal theme) */}
            <AnimatePresence>
              {showWithdrawPopup && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 z-[85] bg-black/60 flex items-center justify-center p-4"
                  onClick={() => !claiming && setShowWithdrawPopup(false)}
                >
                  <motion.form
                    initial={{ scale: 0.92, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.92, opacity: 0 }}
                    transition={{ duration: 0.16 }}
                    onClick={(e) => e.stopPropagation()}
                    onSubmit={handleConfirmWithdraw}
                    className="w-full max-w-[330px] rounded-3xl bg-[#20123D] border border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.55)] p-4 space-y-3.5 text-white"
                    dir={dir}
                  >
                    <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-xl bg-amber-400/15 text-amber-300 flex items-center justify-center">
                          <Coins size={16} />
                        </div>
                        <div>
                          <h4 className="text-xs font-black text-white">سحب مكافأة الدعم</h4>
                          <p className="text-[10px] text-white/65 font-semibold tabular-nums">
                            المتاح: {claimableCoins.toLocaleString('en-US')} كوينز
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={claiming}
                        onClick={() => setShowWithdrawPopup(false)}
                        className="w-8 h-8 rounded-full bg-white/10 text-white/75 hover:text-white flex items-center justify-center cursor-pointer"
                      >
                        <X size={14} />
                      </button>
                    </div>

                    {/* Destination Toggle */}
                    <div className="grid grid-cols-2 gap-1.5 p-1 rounded-full bg-black/30">
                      <button
                        type="button"
                        onClick={() => setWithdrawTargetMode('self')}
                        className={`h-8 rounded-full text-[11px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                          withdrawTargetMode === 'self'
                            ? 'bg-white text-[#1B1033] font-black shadow-xs'
                            : 'text-white/70 hover:text-white'
                        }`}
                      >
                        <UserCheck size={12} />
                        <span>إلى رصيدي</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setWithdrawTargetMode('user')}
                        className={`h-8 rounded-full text-[11px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                          withdrawTargetMode === 'user'
                            ? 'bg-white text-[#1B1033] font-black shadow-xs'
                            : 'text-white/70 hover:text-white'
                        }`}
                      >
                        <Send size={12} />
                        <span>تحويل لآيدي</span>
                      </button>
                    </div>

                    {withdrawTargetMode === 'user' && (
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-white/80 block">
                          آيدي الشخص المستلم (ID)
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={targetUserIdInput}
                          onChange={(e) => setTargetUserIdInput(e.target.value.replace(/[^\d]/g, ''))}
                          placeholder="أدخل آيدي الحساب مثل: 52464"
                          className="w-full h-10 rounded-xl bg-black/30 border border-white/15 focus:border-amber-300 px-3 text-xs font-bold text-white placeholder:text-white/35 outline-none tabular-nums"
                          required
                        />
                      </div>
                    )}

                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] font-bold text-white/80">
                          كمية الكوينز
                        </label>
                        <button
                          type="button"
                          onClick={() => setWithdrawAmountInput(String(claimableCoins))}
                          className="text-[10px] font-black text-amber-300 hover:underline cursor-pointer"
                        >
                          سحب الكل ({claimableCoins.toLocaleString('en-US')})
                        </button>
                      </div>
                      <input
                        type="number"
                        min={1}
                        max={claimableCoins}
                        inputMode="numeric"
                        value={withdrawAmountInput}
                        onChange={(e) => setWithdrawAmountInput(e.target.value)}
                        placeholder={`1 - ${claimableCoins}`}
                        className="w-full h-10 rounded-xl bg-black/30 border border-white/15 focus:border-amber-300 px-3 text-xs font-black text-white placeholder:text-white/35 outline-none tabular-nums"
                        required
                      />
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="submit"
                        disabled={claiming || claimableCoins <= 0}
                        className="flex-1 h-10 rounded-full bg-gradient-to-r from-[#F59E0B] to-[#D97706] disabled:opacity-50 text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer active:scale-98 transition-all"
                      >
                        {claiming ? <Loader2 size={14} className="animate-spin" /> : <Coins size={14} />}
                        <span>{withdrawTargetMode === 'user' ? 'تأكيد التحويل' : 'تأكيد السحب'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={claiming}
                        onClick={() => setShowWithdrawPopup(false)}
                        className="h-10 px-4 rounded-full bg-white/10 text-white/80 text-xs font-bold cursor-pointer"
                      >
                        إلغاء
                      </button>
                    </div>
                  </motion.form>
                </motion.div>
              )}
            </AnimatePresence>
        </SwipeBottomSheet>
      )}
    </AnimatePresence>
  );
};
