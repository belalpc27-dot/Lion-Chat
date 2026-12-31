import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Check, X, Loader2 } from 'lucide-react';
import { CoinEmblem3D } from './CoinEmblem3D.tsx';
import { User } from '../types.ts';
import { useBottomSheetSwipe } from '../hooks/useBottomSheetSwipe.ts';
import { getAuthHeaders } from '../utils/authToken.ts';

interface WeeklyCheckInRewardItem {
  day: number;
  coins: number;
  framePreviewUrl?: string;
  frameLabel?: string;
  entrancePreviewUrl?: string;
  entranceLabel?: string;
  backgroundPreviewUrl?: string;
  backgroundLabel?: string;
}

const WEEKLY_REWARDS: WeeklyCheckInRewardItem[] = [
  { day: 1, coins: 30000 },
  { day: 2, coins: 40000 },
  {
    day: 3,
    coins: 0,
    framePreviewUrl: '/store/frames/svga_silver_halo.webp',
    frameLabel: 'إطار الكريستال',
  },
  { day: 4, coins: 45000 },
  {
    day: 5,
    coins: 50000,
    entrancePreviewUrl: '/store/entrances/ent_crimson_ferrari.png',
    entranceLabel: 'سيارة فيراري',
  },
  {
    day: 6,
    coins: 60000,
    backgroundPreviewUrl: '/store/backgrounds/starry_night.jpg',
    backgroundLabel: 'ليلة النجوم',
  },
  {
    day: 7,
    coins: 70000,
    framePreviewUrl: '/store/frames/svga_celestial_ribbon.webp',
    frameLabel: 'إطار ملكي',
    entrancePreviewUrl: '/store/entrances/ent_billionaire_heli.png',
    entranceLabel: 'هليكوبتر ذهبية',
  },
];

const PRELOAD_URLS = [
  '/images/weekly_checkin_wallet.png',
  '/store/frames/svga_silver_halo.webp',
  '/store/entrances/ent_crimson_ferrari.png',
  '/store/backgrounds/starry_night.jpg',
  '/store/frames/svga_celestial_ribbon.webp',
  '/store/entrances/ent_billionaire_heli.png',
];

let checkInAssetsPreloaded = false;
function preloadCheckInAssets() {
  if (checkInAssetsPreloaded || typeof window === 'undefined') return;
  checkInAssetsPreloaded = true;
  for (const url of PRELOAD_URLS) {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    if (typeof img.decode === 'function') {
      img.decode().catch(() => {});
    }
  }
}

export interface WeeklyCheckInStatusPayload {
  todayKey: string;
  claimedToday: boolean;
  streakDays: number;
  nextClaimDay: number;
  totalDays: number;
}

interface WeeklyCheckInModalProps {
  isOpen: boolean;
  user: User;
  dir?: 'rtl' | 'ltr';
  initialStatus?: WeeklyCheckInStatusPayload | null;
  onClose: () => void;
  onClaimed: (updatedUser: User, status: WeeklyCheckInStatusPayload) => void;
  onToast?: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export const WeeklyCheckInModal: React.FC<WeeklyCheckInModalProps> = React.memo(({
  isOpen,
  user,
  dir = 'rtl',
  initialStatus,
  onClose,
  onClaimed,
  onToast,
}) => {
  const [status, setStatus] = useState<WeeklyCheckInStatusPayload | null>(initialStatus || null);
  const [isLoading, setIsLoading] = useState(false);
  const [isClaiming, setIsClaiming] = useState(false);
  const hasStatusRef = useRef(Boolean(initialStatus));

  useEffect(() => {
    hasStatusRef.current = Boolean(status);
  }, [status]);

  // Preload check-in images ahead of modal open so Android WebView does not stall decoding mid-transition
  useEffect(() => {
    if (checkInAssetsPreloaded) return;
    const timer = window.setTimeout(preloadCheckInAssets, 350);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (initialStatus) {
      setStatus((prev) => {
        if (
          prev &&
          prev.todayKey === initialStatus.todayKey &&
          prev.claimedToday === initialStatus.claimedToday &&
          prev.streakDays === initialStatus.streakDays &&
          prev.nextClaimDay === initialStatus.nextClaimDay &&
          prev.totalDays === initialStatus.totalDays
        ) {
          return prev;
        }
        return initialStatus;
      });
    }
  }, [initialStatus]);

  useEffect(() => {
    if (!isOpen || !user?.id || Number(user.id) <= 0) return;
    const cacheKey = `weekly_checkin_claimed_${user.id}`;
    const localTodayKey = new Date().toISOString().slice(0, 10);
    const isLocallyClaimed = localStorage.getItem(cacheKey) === localTodayKey;
    if (isLocallyClaimed) {
      setStatus((prev) => prev ? { ...prev, claimedToday: true, todayKey: localTodayKey } : {
        todayKey: localTodayKey,
        claimedToday: true,
        streakDays: Math.max(1, Number(user?.weeklyCheckInStreak || 1)),
        nextClaimDay: Math.max(1, Math.min(7, Number(user?.weeklyCheckInStreak || 1))),
        totalDays: Math.max(0, Number(user?.weeklyCheckInTotalDays || 0)),
      });
      return;
    }

    if (initialStatus) return;

    let cancelled = false;
    const controller = new AbortController();
    const abortTimer = window.setTimeout(() => controller.abort(), 8000);
    setIsLoading(true);
    fetch(`/api/users/${user.id}/weekly-checkin`, { cache: 'no-store', signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data || data.status !== 'ok') return;
        const todayKey = String(data.todayKey || '');
        const claimedToday = Boolean(data.claimedToday);
        const next: WeeklyCheckInStatusPayload = {
          todayKey,
          claimedToday,
          streakDays: Math.max(0, Number(data.streakDays || 0)),
          nextClaimDay: Math.max(1, Math.min(7, Number(data.nextClaimDay || 1))),
          totalDays: Math.max(0, Number(data.totalDays || 0)),
        };
        try {
          if (claimedToday && todayKey) {
            localStorage.setItem(cacheKey, todayKey);
          } else if (!claimedToday && localStorage.getItem(cacheKey) === todayKey) {
            localStorage.removeItem(cacheKey);
          }
        } catch {}
        setStatus((prev) => {
          if (
            prev &&
            prev.todayKey === next.todayKey &&
            prev.claimedToday === next.claimedToday &&
            prev.streakDays === next.streakDays &&
            prev.nextClaimDay === next.nextClaimDay &&
            prev.totalDays === next.totalDays
          ) {
            return prev;
          }
          return next;
        });
      })
      .catch(() => {})
      .finally(() => {
        window.clearTimeout(abortTimer);
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
      window.clearTimeout(abortTimer);
      controller.abort();
    };
  }, [isOpen, user?.id, initialStatus]);

  const streakDays = status ? status.streakDays : Math.max(0, Number(user?.weeklyCheckInStreak || 0));
  const claimedToday = Boolean(
    status?.claimedToday ||
      (status?.todayKey && localStorage.getItem(`weekly_checkin_claimed_${user?.id}`) === status.todayKey) ||
      localStorage.getItem(`weekly_checkin_claimed_${user?.id}`) === new Date().toISOString().slice(0, 10)
  );
  const nextClaimDay = status ? status.nextClaimDay : Math.min(7, Math.max(1, streakDays + 1));

  const isDayClaimed = (day: number) => {
    if (claimedToday) return day <= streakDays;
    return day <= streakDays;
  };

  const isDayActiveTarget = (day: number) => !claimedToday && day === nextClaimDay;

  const handleClaim = async () => {
    if (claimedToday || isClaiming || !user?.id) return;
    setIsClaiming(true);
    try {
      const res = await fetch(`/api/users/${user.id}/weekly-checkin/claim`, {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) {
        onToast?.(data?.error || 'تعذر استلام مكافأة اليوم، حاول مرة أخرى', 'error');
        return;
      }

      const nextStatus: WeeklyCheckInStatusPayload = {
        todayKey: String(data.todayKey || ''),
        claimedToday: true,
        streakDays: Math.max(1, Number(data.streakDays || nextClaimDay)),
        nextClaimDay: Math.max(1, Math.min(7, Number(data.nextClaimDay || nextClaimDay))),
        totalDays: Math.max(0, Number(data.totalDays || 0)),
      };
      setStatus(nextStatus);

      try {
        if (nextStatus.todayKey) {
          localStorage.setItem(`weekly_checkin_claimed_${user.id}`, nextStatus.todayKey);
        }
      } catch {}

      if (data.user) {
        onClaimed(data.user, nextStatus);
      }

      if (data.alreadyClaimed) {
        onToast?.('لقد قمت بتسجيل الحضور واستلام مكافأة اليوم بالفعل', 'info');
      } else {
        const claimedDayNum = Number(data.claimedDay || nextStatus.streakDays);
        const rewardMeta = WEEKLY_REWARDS.find((r) => r.day === claimedDayNum);
        const parts: string[] = [];
        if (rewardMeta?.coins) parts.push(`${rewardMeta.coins.toLocaleString('en-US')} عملة`);
        if (rewardMeta?.frameLabel) parts.push(rewardMeta.frameLabel);
        if (rewardMeta?.entranceLabel) parts.push(rewardMeta.entranceLabel);
        if (rewardMeta?.backgroundLabel) parts.push(rewardMeta.backgroundLabel);
        onToast?.(
          `تم تسجيل اليوم ${claimedDayNum} بنجاح! حصلت على ${parts.join(' + ')}`,
          'success'
        );
      }

      window.setTimeout(() => {
        onClose();
      }, 450);
    } catch {
      onToast?.('تعذر الاتصال بالخادم، يرجى المحاولة مجدداً', 'error');
    } finally {
      setIsClaiming(false);
    }
  };

  const renderRewardHeader = (day: number) => {
    const claimed = isDayClaimed(day);
    const active = isDayActiveTarget(day);
    return (
      <div
        className={`w-full py-1 px-2 text-center text-[11px] font-black text-white flex items-center justify-center gap-1 transition-colors ${
          claimed
            ? 'bg-gradient-to-l from-[#10B981] to-[#059669]'
            : active
            ? 'bg-gradient-to-l from-[#FFB020] via-[#FF9900] to-[#F57C00]'
            : 'bg-gradient-to-l from-[#FFB74D] via-[#FFA726] to-[#FB8C00]'
        }`}
      >
        <span>اليوم {day}</span>
        {claimed && <Check size={12} strokeWidth={3.2} className="shrink-0" />}
      </div>
    );
  };

  const renderCardWrapper = (day: number, spanClass: string, children: React.ReactNode) => {
    const claimed = isDayClaimed(day);
    const active = isDayActiveTarget(day);
    return (
      <div
        key={day}
        className={`${spanClass} relative rounded-[18px] overflow-hidden bg-[#F8F9FB] flex flex-col transition-all ${
          active
            ? 'ring-2 ring-[#FFA726] shadow-[0_6px_18px_rgba(245,158,11,0.22)]'
            : claimed
            ? 'opacity-80 ring-1 ring-emerald-200'
            : 'ring-1 ring-[#EFEFF4]'
        }`}
      >
        {renderRewardHeader(day)}
        <div className="flex-1 flex items-center justify-center px-2 py-2.5">
          {children}
        </div>
      </div>
    );
  };

  const renderCoinSlot = (coins: number, sizeClass = 'w-11 h-11') => (
    <div className="flex flex-col items-center justify-center gap-1.5 min-w-0">
      <div className="relative flex items-center justify-center">
        <CoinEmblem3D className={sizeClass} />
      </div>
      <span className="text-[11.5px] font-bold text-[#18181B] tabular-nums tracking-tight" dir="ltr">
        x{coins}
      </span>
    </div>
  );

  const scrollContentRef = useRef<HTMLDivElement | null>(null);
  const { sheetRef: weeklySheetRef, backdropRef: weeklyBackdropRef } = useBottomSheetSwipe({
    isOpen,
    onClose,
    scrollContainerRef: scrollContentRef,
    headerDragHeight: 190,
  });

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[120] flex items-end justify-center font-sans"
          dir={dir}
        >
          <motion.div
            ref={weeklyBackdropRef}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ type: 'tween', duration: 0.2, ease: 'easeOut' }}
            onClick={onClose}
            className="fixed inset-0 bg-black/62"
          />
          <motion.div
            ref={weeklySheetRef}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'tween', duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            style={{ willChange: 'transform' }}
            className="relative z-10 w-full max-w-[430px] pt-[98px] select-none overscroll-contain"
          >
            {/* Floating 3D Wallet Hero Bursting Over Cloud Top */}
            <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center w-[200px]">
              <img
                src="/images/weekly_checkin_wallet.png"
                alt="مكافآت التسجيل الأسبوعي"
                width={186}
                height={134}
                loading="eager"
                decoding="async"
                draggable={false}
                className="w-[180px] h-auto object-contain"
              />
            </div>

            {/* White Sheet with Curved Cloud Cap */}
            <div
              style={{ paddingBottom: 'max(20px, var(--safe-bottom, env(safe-area-inset-bottom, 16px)))' }}
              className="relative bg-white rounded-t-[28px] shadow-[0_-12px_40px_rgba(0,0,0,0.28)]"
            >
              {/* Soft Cream Cloud Wave SVG Cap */}
              <div className="pointer-events-none absolute -top-[44px] inset-x-0 h-[58px] z-10 overflow-hidden">
                <svg
                  viewBox="0 0 430 60"
                  preserveAspectRatio="none"
                  className="w-full h-full block"
                >
                  <defs>
                    <linearGradient id="weeklyCloudGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#FFF7ED" />
                      <stop offset="62%" stopColor="#FFFBF5" />
                      <stop offset="100%" stopColor="#FFFFFF" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M0,60 L0,42 C32,20 78,12 128,18 C156,2 274,2 302,18 C352,12 398,20 430,42 L430,60 Z"
                    fill="url(#weeklyCloudGrad)"
                  />
                </svg>
              </div>

              {/* Subtle Close Button (matches screenshot amber X in outer corner) */}
              <button
                type="button"
                data-no-sheet-drag="true"
                onClick={onClose}
                aria-label="إغلاق"
                className="absolute top-2 end-3.5 z-30 w-9 h-9 rounded-full flex items-center justify-center text-[#F59E0B] hover:bg-amber-50 active:scale-90 transition-all cursor-pointer"
              >
                <X size={21} strokeWidth={2.5} />
              </button>

              {/* Title + Consecutive Streak Subtitle */}
              <div className="relative z-20 px-5 pt-10 pb-3 text-center">
                <h2 className="text-[22px] font-black tracking-tight bg-gradient-to-b from-[#FFB020] to-[#F57C00] bg-clip-text text-transparent">
                  تسجيل أسبوعي
                </h2>
                <p className="text-[12.5px] font-semibold text-[#6B7280] mt-0.5 tabular-nums">
                  {isLoading && !status
                    ? 'جاري التحقق من حالة الحضور...'
                    : `تسجيل متواصل لمدة ${streakDays} يوماً`}
                </p>
              </div>

              <div
                ref={scrollContentRef}
                className="max-h-[calc(88dvh-230px)] overflow-y-auto overscroll-contain"
              >

              {/* 7-Day Reward Grid */}
              <div className="px-4 flex flex-col gap-2.5">
                {/* Row 1: Days 1 - 4 (in RTL: Day 1 on right, Day 4 on left) */}
                <div className="grid grid-cols-4 gap-2">
                  {/* Day 1 */}
                  {renderCardWrapper(1, 'col-span-1 min-h-[112px]', renderCoinSlot(30000, 'w-11 h-11'))}

                  {/* Day 2 */}
                  {renderCardWrapper(2, 'col-span-1 min-h-[112px]', renderCoinSlot(40000, 'w-11 h-11'))}

                  {/* Day 3 - Frame */}
                  {renderCardWrapper(
                    3,
                    'col-span-1 min-h-[112px]',
                    <div className="flex flex-col items-center justify-center gap-1.5 min-w-0 w-full">
                      <img
                        src={WEEKLY_REWARDS[2].framePreviewUrl}
                        alt={WEEKLY_REWARDS[2].frameLabel}
                        width={44}
                        height={44}
                        decoding="async"
                        draggable={false}
                        className="w-11 h-11 object-contain"
                      />
                      <span className="text-[10.5px] font-semibold text-[#18181B] truncate max-w-full px-0.5">
                        {WEEKLY_REWARDS[2].frameLabel}
                      </span>
                    </div>
                  )}

                  {/* Day 4 */}
                  {renderCardWrapper(4, 'col-span-1 min-h-[112px]', renderCoinSlot(45000, 'w-11 h-11'))}
                </div>

                {/* Row 2: Days 5 & 6 (2 wide cards) */}
                <div className="grid grid-cols-2 gap-2">
                  {/* Day 5: 50000 coins + Ferrari entrance */}
                  {renderCardWrapper(
                    5,
                    'col-span-1 min-h-[112px]',
                    <div className="w-full grid grid-cols-2 items-center gap-1">
                      {renderCoinSlot(50000, 'w-11 h-11')}
                      <div className="flex flex-col items-center justify-center gap-1.5 min-w-0">
                        <img
                          src={WEEKLY_REWARDS[4].entrancePreviewUrl}
                          alt={WEEKLY_REWARDS[4].entranceLabel}
                          width={52}
                          height={44}
                          decoding="async"
                          draggable={false}
                          className="w-13 h-11 object-contain"
                        />
                        <span className="text-[10.5px] font-semibold text-[#18181B] truncate max-w-full px-0.5">
                          {WEEKLY_REWARDS[4].entranceLabel}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Day 6: 60000 coins + Starry Night room background */}
                  {renderCardWrapper(
                    6,
                    'col-span-1 min-h-[112px]',
                    <div className="w-full grid grid-cols-2 items-center gap-1">
                      {renderCoinSlot(60000, 'w-11 h-11')}
                      <div className="flex flex-col items-center justify-center gap-1.5 min-w-0">
                        <div className="w-11 h-11 rounded-xl overflow-hidden shadow-xs border border-black/5">
                          <img
                            src={WEEKLY_REWARDS[5].backgroundPreviewUrl}
                            alt={WEEKLY_REWARDS[5].backgroundLabel}
                            width={44}
                            height={44}
                            decoding="async"
                            draggable={false}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <span className="text-[10.5px] font-semibold text-[#18181B] truncate max-w-full px-0.5">
                          {WEEKLY_REWARDS[5].backgroundLabel}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Row 3: Day 7 (full width, 3 rewards) */}
                {renderCardWrapper(
                  7,
                  'w-full min-h-[114px]',
                  <div className="w-full grid grid-cols-3 items-center gap-2 px-1">
                    {renderCoinSlot(70000, 'w-11 h-11')}
                    <div className="flex flex-col items-center justify-center gap-1.5 min-w-0">
                      <img
                        src={WEEKLY_REWARDS[6].framePreviewUrl}
                        alt={WEEKLY_REWARDS[6].frameLabel}
                        width={44}
                        height={44}
                        decoding="async"
                        draggable={false}
                        className="w-11 h-11 object-contain"
                      />
                      <span className="text-[10.5px] font-semibold text-[#18181B] truncate max-w-full px-0.5">
                        {WEEKLY_REWARDS[6].frameLabel}
                      </span>
                    </div>
                    <div className="flex flex-col items-center justify-center gap-1.5 min-w-0">
                      <img
                        src={WEEKLY_REWARDS[6].entrancePreviewUrl}
                        alt={WEEKLY_REWARDS[6].entranceLabel}
                        width={48}
                        height={44}
                        decoding="async"
                        draggable={false}
                        className="w-12 h-11 object-contain"
                      />
                      <span className="text-[10.5px] font-semibold text-[#18181B] truncate max-w-full px-0.5">
                        {WEEKLY_REWARDS[6].entranceLabel}
                      </span>
                    </div>
                  </div>
                )}
              </div>
              </div>

              {/* Bottom Full-Width Action Pill Button */}
              <div className="px-4 pt-4">
                <motion.button
                  type="button"
                  data-no-sheet-drag="true"
                  whileTap={claimedToday || isClaiming ? undefined : { scale: 0.97 }}
                  disabled={claimedToday || isClaiming}
                  onClick={handleClaim}
                  className={`w-full h-[50px] rounded-full font-black text-[16px] flex items-center justify-center gap-2 transition-all cursor-pointer ${
                    claimedToday
                      ? 'bg-[#E5E7EB] text-[#6B7280] cursor-default'
                      : 'bg-[#09090B] hover:bg-[#18181B] text-white shadow-[0_8px_20px_rgba(9,9,11,0.22)]'
                  }`}
                >
                  {isClaiming ? (
                    <>
                      <Loader2 size={18} className="animate-spin" />
                      <span>جاري التسجيل...</span>
                    </>
                  ) : claimedToday ? (
                    <>
                      <Check size={18} strokeWidth={3} />
                      <span>تم التسجيل اليوم</span>
                    </>
                  ) : (
                    <span>تسجيل</span>
                  )}
                </motion.button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
});

WeeklyCheckInModal.displayName = 'WeeklyCheckInModal';
