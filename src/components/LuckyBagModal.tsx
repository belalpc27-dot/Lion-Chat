import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronLeft, ChevronRight, HelpCircle, Loader2, X } from 'lucide-react';
import { RoomLuckyBag } from '../types.ts';
import { LuckyBagCoinPileArtwork, SmallGoldCoinBadge } from './LuckyBagArtwork.tsx';
import { useAppI18n } from '../utils/i18n.tsx';
import { SwipeBottomSheet } from './SwipeBottomSheet.tsx';

export const LUCKY_BAG_COIN_OPTIONS = [
  100_000,
  1_000_000,
  5_000_000,
  20_000_000,
  50_000_000,
  100_000_000,
];

export const LUCKY_BAG_USER_COUNT_OPTIONS = [10, 20, 30, 50, 70, 100];

interface LuckyBagSendModalProps {
  isOpen: boolean;
  onClose: () => void;
  userBalance: number;
  roomHistory: RoomLuckyBag[];
  onSend: (totalCoins: number, totalSlots: number) => Promise<{ ok: boolean; error?: string }>;
  onOpenRecharge: () => void;
  onInspectHistoryBag: (bag: RoomLuckyBag) => void;
}

export const LuckyBagSendModal: React.FC<LuckyBagSendModalProps> = ({
  isOpen,
  onClose,
  userBalance,
  roomHistory,
  onSend,
  onOpenRecharge,
  onInspectHistoryBag,
}) => {
  const { dir } = useAppI18n();
  const [selectedCoins, setSelectedCoins] = useState<number>(LUCKY_BAG_COIN_OPTIONS[0]);
  const [selectedSlots, setSelectedSlots] = useState<number>(10);
  const [viewMode, setViewMode] = useState<'send' | 'history' | 'help'>('send');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (isOpen) {
      setViewMode('send');
      setErrorMsg('');
      setIsSubmitting(false);
      setSelectedCoins((prev) =>
        LUCKY_BAG_COIN_OPTIONS.includes(prev) ? prev : LUCKY_BAG_COIN_OPTIONS[0]
      );
    }
  }, [isOpen]);

  const handleSubmit = async () => {
    if (isSubmitting) return;
    setErrorMsg('');
    if (userBalance < selectedCoins) {
      setErrorMsg('رصيد العملات غير كافٍ، يرجى إعادة الشحن أولاً');
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await onSend(selectedCoins, selectedSlots);
      if (!res.ok) {
        setErrorMsg(res.error || 'تعذر إرسال حقيبة الحظ');
      } else {
        onClose();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <SwipeBottomSheet
          isOpen={isOpen}
          onClose={onClose}
          dir={dir}
          headerDragHeight={96}
          overlayClassName="fixed inset-0 z-[95] flex items-end justify-center font-sans"
          backdropClassName="fixed inset-0 bg-black/58"
          sheetClassName="relative z-10 w-full max-w-md rounded-t-[26px] overflow-hidden select-none"
          sheetStyle={{
            background: 'linear-gradient(180deg, #FF5514 0%, #FF6B22 52%, #FFFBF2 52%)',
          }}
        >
            {/* Top Orange Sunburst Header */}
            <div className="relative px-4 pt-4 pb-5 text-white overflow-hidden">
              <div
                className="pointer-events-none absolute inset-0 opacity-25"
                style={{
                  backgroundImage:
                    'radial-gradient(circle at 50% 100%, rgba(255,237,213,0.45) 0%, transparent 68%)',
                }}
              />
              <div className="relative z-10 flex items-center justify-between">
                {/* Right: History or Back */}
                {viewMode === 'send' ? (
                  <button
                    type="button"
                    onClick={() => setViewMode('history')}
                    className="px-3.5 py-1.5 rounded-full bg-[#C82807]/85 hover:bg-[#B22205] text-white text-xs font-bold flex items-center gap-0.5 cursor-pointer transition-colors"
                  >
                    <span>السجل</span>
                    <ChevronLeft size={14} strokeWidth={2.5} className="rtl-flip" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setViewMode('send')}
                    className="px-3.5 py-1.5 rounded-full bg-[#C82807]/85 hover:bg-[#B22205] text-white text-xs font-bold flex items-center gap-0.5 cursor-pointer transition-colors"
                  >
                    <ChevronRight size={14} strokeWidth={2.5} className="rtl-flip" />
                    <span>رجوع</span>
                  </button>
                )}

                {/* Center Title */}
                <h3 className="text-[19px] font-black tracking-tight text-[#FFFBEB] drop-shadow-sm">
                  {viewMode === 'history'
                    ? 'سجل حقيبة الحظ'
                    : viewMode === 'help'
                    ? 'قواعد حقيبة الحظ'
                    : 'حقيبة الحظ'}
                </h3>

                {/* Left: Help Icon */}
                <button
                  type="button"
                  onClick={() => setViewMode((prev) => (prev === 'help' ? 'send' : 'help'))}
                  className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                    viewMode === 'help' ? 'bg-white text-[#FF5514]' : 'text-white/95 hover:bg-white/15'
                  }`}
                  title="قواعد حقيبة الحظ"
                >
                  <HelpCircle size={20} strokeWidth={2.2} />
                </button>
              </div>
            </div>

            {/* Warm Cream Body */}
            <div
              style={{ paddingBottom: 'calc(1.75rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
              className="bg-[#FFFBF2] rounded-t-[22px] px-4 pt-5 space-y-5 text-[#451A03] max-h-[75dvh] overflow-y-auto"
            >
              {viewMode === 'send' && (
                <>
                  {/* Coins Selection */}
                  <div className="space-y-3">
                    <p className="text-[15px] font-black text-[#451A03]">العملات</p>
                    <div className="flex items-center gap-2.5 overflow-x-auto pb-1 no-scrollbar">
                      {LUCKY_BAG_COIN_OPTIONS.map((amount) => {
                        const active = selectedCoins === amount;
                        return (
                          <button
                            key={amount}
                            type="button"
                            onClick={() => {
                              setSelectedCoins(amount);
                              setErrorMsg('');
                            }}
                            className={`shrink-0 min-w-[78px] h-10 px-4 rounded-full text-[13px] font-extrabold tabular-nums transition-all cursor-pointer ${
                              active
                                ? 'bg-[#FF5722] text-white shadow-[0_4px_12px_rgba(255,87,34,0.35)]'
                                : 'bg-[#FDE68A]/75 text-[#78350F] hover:bg-[#FDE68A]'
                            }`}
                          >
                            {amount.toLocaleString('en-US')}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Users Count Selection */}
                  <div className="space-y-3">
                    <p className="text-[15px] font-black text-[#451A03]">عدد المستخدمين</p>
                    <div className="flex items-center gap-2.5 overflow-x-auto pb-1 no-scrollbar">
                      {LUCKY_BAG_USER_COUNT_OPTIONS.map((cnt) => {
                        const active = selectedSlots === cnt;
                        return (
                          <button
                            key={cnt}
                            type="button"
                            onClick={() => {
                              setSelectedSlots(cnt);
                              setErrorMsg('');
                            }}
                            className={`shrink-0 min-w-[72px] h-10 px-4 rounded-full text-[13px] font-extrabold tabular-nums transition-all cursor-pointer ${
                              active
                                ? 'bg-[#FF5722] text-white shadow-[0_4px_12px_rgba(255,87,34,0.35)]'
                                : 'bg-[#FDE68A]/75 text-[#78350F] hover:bg-[#FDE68A]'
                            }`}
                          >
                            {cnt}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {errorMsg && (
                    <div className="rounded-2xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-bold text-rose-700 text-center">
                      {errorMsg}
                    </div>
                  )}

                  {/* Submit CTA */}
                  <div className="pt-1 flex flex-col items-center gap-4">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleSubmit}
                      className="w-[82%] h-12 rounded-full bg-[#FF5722] hover:bg-[#F4511E] disabled:opacity-60 text-white text-base font-black shadow-[0_6px_18px_rgba(255,87,34,0.38)] active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {isSubmitting ? (
                        <Loader2 size={20} className="animate-spin" />
                      ) : (
                        <span>إرسال</span>
                      )}
                    </button>

                    {/* Bottom Balance + Recharge Row */}
                    <div className="flex items-center justify-center gap-3 text-sm font-extrabold">
                      <span className="inline-flex items-center gap-1 text-[#451A03] tabular-nums">
                        <span>{userBalance.toLocaleString('en-US')}</span>
                        <SmallGoldCoinBadge size={16} />
                      </span>
                      <span className="text-[#D97706]/40 font-normal">|</span>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenRecharge();
                        }}
                        className="inline-flex items-center gap-0.5 text-[#EF4444] hover:text-[#DC2626] font-black cursor-pointer"
                      >
                        <span>إعادة الشحن</span>
                        <ChevronLeft size={15} strokeWidth={2.6} className="rtl-flip" />
                      </button>
                    </div>
                  </div>
                </>
              )}

              {viewMode === 'history' && (
                <div className="space-y-2.5">
                  {roomHistory.length === 0 ? (
                    <div className="py-10 text-center text-xs font-bold text-[#92400E]/75">
                      لا توجد حقائب حظ مرسلة في هذه الغرفة بعد
                    </div>
                  ) : (
                    roomHistory.map((bag) => {
                      const claimedSum = bag.claims.reduce((acc, c) => acc + c.amount, 0);
                      return (
                        <button
                          key={bag.id}
                          type="button"
                          onClick={() => {
                            onClose();
                            onInspectHistoryBag(bag);
                          }}
                          className="w-full flex items-center justify-between gap-3 p-3 rounded-2xl bg-white border border-[#FDE68A] hover:border-[#FB923C] shadow-sm text-start cursor-pointer transition-colors"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <img
                              src={bag.senderAvatar}
                              alt={bag.senderName}
                              className="w-10 h-10 rounded-full object-cover border border-[#FACC15]"
                              referrerPolicy="no-referrer"
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-black text-[#451A03] truncate" data-no-translate="true">
                                {bag.senderName}
                              </p>
                              <p className="text-[11px] font-semibold text-[#92400E]/80 mt-0.5">
                                تم استلام {bag.claims.length}/{bag.totalSlots} ·{' '}
                                {claimedSum.toLocaleString('en-US')}/{bag.totalCoins.toLocaleString('en-US')}
                              </p>
                            </div>
                          </div>
                          <div className="shrink-0 flex items-center gap-1 text-xs font-black text-[#EA580C]">
                            <span>التفاصيل</span>
                            <ChevronLeft size={14} className="rtl-flip" />
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              )}

              {viewMode === 'help' && (
                <div className="space-y-3 text-xs font-semibold leading-relaxed text-[#572B0C]">
                  <div className="rounded-2xl bg-white border border-[#FDE68A] p-3.5 space-y-2">
                    <p className="font-black text-sm text-[#EA580C]">كيف تعمل حقيبة الحظ؟</p>
                    <p>1. عند إرسال حقيبة حظ يظهر إعلان فوري لجميع المتواجدين بالتطبيق للانتقال إلى الغرفة.</p>
                    <p>2. تبدأ فترة العد التنازلي لمدة 60 ثانية ليتمكن الجميع من الدخول والاستعداد.</p>
                    <p>3. بعد انتهاء العد التنازلي تصبح الحقيبة متاحة للفتح لمدة 30 ثانية ويحصل كل لاعب على مبلغ عشوائي عادل.</p>
                    <p>4. إذا انتهت المدة ولم يتم استلام كامل المبلغ، تعود العملات المتبقية تلقائياً إلى رصيد المُرسل.</p>
                  </div>
                </div>
              )}
            </div>
        </SwipeBottomSheet>
      )}
    </AnimatePresence>
  );
};

interface LuckyBagClaimModalProps {
  bag: RoomLuckyBag | null;
  currentUserId: number | string;
  serverClockOffsetMs?: number;
  initialShowDetails?: boolean;
  onClose: () => void;
  onClaim: (bagId: string) => Promise<{ ok: boolean; error?: string }>;
}

function formatClaimTimestamp(ts: number): string {
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  return `${hh}:${mm} ${dd}/${mo}`;
}

export const LuckyBagClaimModal: React.FC<LuckyBagClaimModalProps> = ({
  bag,
  currentUserId,
  serverClockOffsetMs = 0,
  initialShowDetails = false,
  onClose,
  onClaim,
}) => {
  const { dir } = useAppI18n();
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [showDetails, setShowDetails] = useState<boolean>(initialShowDetails);
  const [isClaiming, setIsClaiming] = useState<boolean>(false);
  const [claimError, setClaimError] = useState<string>('');

  useEffect(() => {
    if (!bag) return;
    setShowDetails(initialShowDetails);
    setClaimError('');
    setIsClaiming(false);
    setNowMs(Date.now());
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 250);
    return () => clearInterval(interval);
  }, [bag?.id, initialShowDetails]);

  const estServerNow = nowMs + serverClockOffsetMs;
  const selfClaim = useMemo(() => {
    if (!bag) return undefined;
    return bag.claims.find((c) => String(c.userId) === String(currentUserId));
  }, [bag, currentUserId]);

  const secsUntilUnlock = bag
    ? Math.max(0, Math.ceil((bag.unlockAt - estServerNow) / 1000))
    : 0;
  const secsUntilExpire = bag
    ? Math.max(0, Math.ceil((bag.expiresAt - estServerNow) / 1000))
    : 0;

  const isInCountdown = Boolean(bag && estServerNow < bag.unlockAt);
  const isExpired = Boolean(
    bag && (bag.status === 'expired' || estServerNow >= bag.expiresAt)
  );
  const isSoldOut = Boolean(
    bag && (bag.claims.length >= bag.totalSlots || bag.remainingCoins <= 0 || bag.status === 'finished')
  );

  const claimedCoinsTotal = useMemo(() => {
    if (!bag) return 0;
    return bag.claims.reduce((acc, c) => acc + c.amount, 0);
  }, [bag]);

  const luckiestClaim = useMemo(() => {
    if (!bag || bag.claims.length === 0) return null;
    let best = bag.claims[0];
    for (const c of bag.claims) {
      if (c.amount > best.amount) best = c;
    }
    return best;
  }, [bag]);

  const handleOpenBag = async () => {
    if (!bag || isClaiming || isInCountdown || selfClaim || isExpired || isSoldOut) return;
    setClaimError('');
    setIsClaiming(true);
    try {
      const res = await onClaim(bag.id);
      if (!res.ok) {
        setClaimError(res.error || 'تعذر فتح الحقيبة');
      }
    } finally {
      setIsClaiming(false);
    }
  };

  return (
    <AnimatePresence>
      {bag && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-[105] bg-black/70 flex flex-col items-center justify-center px-4 font-sans"
          onClick={onClose}
        >
          {showDetails ? (
            /* Full Details Sheet/Screen (Screenshot 9) */
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              className="w-full max-w-md max-h-[88vh] rounded-[24px] overflow-hidden bg-white shadow-2xl flex flex-col"
              dir={dir}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Top Orange Patterned Header */}
              <div
                className="relative px-4 pt-4 pb-6 text-center text-white shrink-0"
                style={{
                  backgroundColor: '#ED5F2D',
                  backgroundImage:
                    'radial-gradient(circle at 50% 0%, rgba(255,255,255,0.2), transparent 72%)',
                }}
              >
                <div className="flex items-center justify-between mb-3">
                  <button
                    type="button"
                    onClick={() => {
                      if (selfClaim && !initialShowDetails) {
                        setShowDetails(false);
                      } else {
                        onClose();
                      }
                    }}
                    className="w-8 h-8 rounded-full hover:bg-white/15 flex items-center justify-center text-white cursor-pointer"
                    aria-label="رجوع"
                  >
                    <ChevronRight size={22} className="rtl-flip" />
                  </button>
                  <h3 className="text-lg font-black">التفاصيل</h3>
                  <button
                    type="button"
                    onClick={onClose}
                    className="w-8 h-8 rounded-full hover:bg-white/15 flex items-center justify-center text-white cursor-pointer"
                    aria-label="إغلاق"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="flex flex-col items-center">
                  <div className="w-16 h-16 rounded-full p-[2.5px] bg-gradient-to-b from-[#FEF08A] via-[#FACC15] to-[#D97706] shadow-lg">
                    <img
                      src={bag.senderAvatar}
                      alt={bag.senderName}
                      className="w-full h-full rounded-full object-cover bg-slate-900"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <p className="mt-2 text-base font-black text-white drop-shadow-sm" data-no-translate="true">
                    {bag.senderName}
                  </p>
                </div>
              </div>

              {/* Cream Summary Strip */}
              <div className="bg-[#FEF5E4] border-b border-[#FDE68A] px-4 py-2.5 text-center text-xs font-extrabold text-[#451A03] shrink-0">
                تم استلام {bag.claims.length}/{bag.totalSlots}، بإجمالي{' '}
                <span className="text-[#D97706] tabular-nums">
                  {claimedCoinsTotal.toLocaleString('en-US')}/{bag.totalCoins.toLocaleString('en-US')}
                </span>{' '}
                عملة.
                {typeof bag.refundedCoins === 'number' && bag.refundedCoins > 0 && (
                  <span className="block text-[10px] text-[#92400E] mt-0.5">
                    تمت إعادة {bag.refundedCoins.toLocaleString('en-US')} عملة متبقية للمُرسل
                  </span>
                )}
              </div>

              {/* Claimers List */}
              <div className="flex-1 overflow-y-auto divide-y divide-slate-100 px-4 py-1 bg-white">
                {bag.claims.length === 0 ? (
                  <div className="py-12 text-center text-xs font-bold text-slate-400">
                    لم يقم أحد بفتح الحقيبة حتى الآن
                  </div>
                ) : (
                  bag.claims.map((claim) => {
                    const isSender = String(claim.userId) === String(bag.senderId);
                    const isLuckiest =
                      luckiestClaim &&
                      String(luckiestClaim.userId) === String(claim.userId) &&
                      (bag.claims.length >= 2 || isSoldOut || isExpired);
                    return (
                      <div
                        key={`${claim.userId}-${claim.claimedAt}`}
                        className="py-3 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={claim.userAvatar}
                            alt={claim.userName}
                            className="w-11 h-11 rounded-full object-cover border border-slate-200 shrink-0"
                            referrerPolicy="no-referrer"
                          />
                          <div className="min-w-0 text-start">
                            <p
                              className={`text-sm font-extrabold truncate ${
                                isSender ? 'text-[#EA580C]' : 'text-slate-800'
                              }`}
                              data-no-translate="true"
                            >
                              {claim.userName}
                            </p>
                            <p className="text-[11px] font-semibold text-slate-400 mt-0.5 tabular-nums">
                              {formatClaimTimestamp(claim.claimedAt)}
                            </p>
                          </div>
                        </div>

                        <div className="shrink-0 flex flex-col items-end gap-1">
                          <span className="inline-flex items-center gap-1 text-sm font-black text-slate-800 tabular-nums">
                            <span>{claim.amount.toLocaleString('en-US')}</span>
                            <SmallGoldCoinBadge size={15} />
                          </span>
                          {isLuckiest && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FEF08A]/80 text-[#92400E] text-[10px] font-black">
                              <span>👑 السحب الأكثر حظا</span>
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </motion.div>
          ) : selfClaim ? (
            /* State 3: Claimed Result Card (Screenshot 8) */
            <div className="flex flex-col items-center w-full max-w-[300px]" onClick={(e) => e.stopPropagation()}>
              <motion.div
                initial={{ scale: 0.86, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.86, opacity: 0 }}
                className="relative w-full rounded-[26px] overflow-hidden shadow-[0_18px_45px_rgba(0,0,0,0.5)] bg-[#FDF8EA]"
                dir={dir}
              >
                {/* Decorative Top Corners */}
                <div className="px-5 pt-5 pb-4 text-center">
                  <div className="flex items-center justify-between text-[#D97706]/45 text-xs mb-1">
                    <span>❦</span>
                    <span>❦</span>
                  </div>
                  <h3 className="text-xl font-black text-[#451A03] mb-3">حصلت على</h3>

                  <div className="relative rounded-2xl bg-gradient-to-b from-[#FEF3C7]/90 to-[#FDE68A]/70 py-4 px-3 flex flex-col items-center justify-center overflow-hidden">
                    <img
                      src="/assets/lucky_svga/coin_rebate_burst_high.webp"
                      alt=""
                      aria-hidden="true"
                      draggable={false}
                      className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-80 mix-blend-screen"
                    />
                    <div className="relative z-10 flex flex-col items-center">
                      <LuckyBagCoinPileArtwork size={108} />
                      <div className="mt-2 inline-flex items-center gap-1.5 text-lg font-black text-[#EA580C] tabular-nums bg-white/80 px-3 py-0.5 rounded-full shadow-sm border border-amber-300/60">
                        <span>{selfClaim.amount.toLocaleString('en-US')}</span>
                        <SmallGoldCoinBadge size={18} />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bottom Curved Orange Footer */}
                <button
                  type="button"
                  onClick={() => setShowDetails(true)}
                  className="relative w-full pt-7 pb-5 bg-[#ED5F2D] hover:bg-[#E05220] text-white font-black text-sm flex items-center justify-center gap-1 cursor-pointer transition-colors"
                  style={{
                    clipPath: 'polygon(0 0, 50% 24%, 100% 0, 100% 100%, 0 100%)',
                  }}
                >
                  <span>تحقق من التفاصيل</span>
                  <ChevronLeft size={16} strokeWidth={2.6} className="rtl-flip" />
                </button>
              </motion.div>

              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق"
                className="mt-5 w-10 h-10 rounded-full bg-[#1C1917]/80 hover:bg-black border-2 border-white/85 text-white flex items-center justify-center shadow-lg cursor-pointer transition-transform active:scale-90"
              >
                <X size={20} strokeWidth={2.8} />
              </button>
            </div>
          ) : (
            /* States 1 & 2: Countdown / Open / Missed Card (Screenshots 6 & 7) */
            <div className="flex flex-col items-center w-full max-w-[300px]" onClick={(e) => e.stopPropagation()}>
              <motion.div
                initial={{ scale: 0.88, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.88, opacity: 0 }}
                className="relative w-full rounded-[28px] overflow-hidden shadow-[0_18px_45px_rgba(0,0,0,0.5)] text-center text-white"
                style={{
                  backgroundColor: '#ED5F2D',
                  backgroundImage:
                    'repeating-linear-gradient(45deg, rgba(255,255,255,0.06) 0px, rgba(255,255,255,0.06) 1px, transparent 1px, transparent 20px), repeating-linear-gradient(-45deg, rgba(255,255,255,0.06) 0px, rgba(255,255,255,0.06) 1px, transparent 1px, transparent 20px)',
                }}
                dir={dir}
              >
                <div className="px-5 pt-7 pb-4 flex flex-col items-center">
                  {/* Sender Avatar */}
                  <div className="w-[74px] h-[74px] rounded-full p-[3px] bg-gradient-to-b from-[#FEF08A] via-[#FACC15] to-[#D97706] shadow-lg">
                    <img
                      src={bag.senderAvatar}
                      alt={bag.senderName}
                      className="w-full h-full rounded-full object-cover bg-slate-900"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <p className="mt-3 text-lg font-black text-[#FDE047] drop-shadow-sm truncate max-w-full" data-no-translate="true">
                    {bag.senderName}
                  </p>
                  <p className="mt-1 text-base font-extrabold text-white">
                    أرسلنا لك حقيبة حظ
                  </p>
                </div>

                {/* Curved Gold Divider Seam + Center Coin Button */}
                <div className="relative pt-2 pb-5">
                  <svg
                    viewBox="0 0 300 40"
                    className="absolute top-8 inset-x-0 w-full h-10 pointer-events-none"
                    preserveAspectRatio="none"
                  >
                    <path
                      d="M0 10 Q150 42 300 10"
                      fill="none"
                      stroke="#FDE68A"
                      strokeWidth="2.5"
                    />
                  </svg>

                  <div className="relative z-10 flex justify-center">
                    {isInCountdown ? (
                      <div className="w-[104px] h-[104px] rounded-full bg-gradient-to-b from-[#FFFFFF] via-[#E2E8F0] to-[#CBD5E1] p-[6px] shadow-[0_8px_20px_rgba(0,0,0,0.3)] flex items-center justify-center">
                        <div className="w-full h-full rounded-full bg-gradient-to-b from-[#E2E8F0] to-[#94A3B8] border-2 border-white/80 flex items-center justify-center">
                          <span className="text-[28px] font-black text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.35)] tabular-nums">
                            {secsUntilUnlock}s
                          </span>
                        </div>
                      </div>
                    ) : !isExpired && !isSoldOut ? (
                      <div className="relative flex items-center justify-center">
                        <img
                          src="/assets/lucky_svga/coin_rebate_burst_high.webp"
                          alt=""
                          aria-hidden="true"
                          draggable={false}
                          className="pointer-events-none absolute -inset-7 w-[162px] h-[162px] max-w-none object-contain opacity-75"
                        />
                        <motion.button
                          type="button"
                          disabled={isClaiming}
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.94 }}
                          onClick={handleOpenBag}
                          className="relative z-10 w-[106px] h-[106px] rounded-full bg-gradient-to-b from-[#FEF9C3] via-[#FACC15] to-[#D97706] p-[6px] shadow-[0_8px_26px_rgba(250,204,21,0.75)] flex items-center justify-center cursor-pointer"
                        >
                          <div className="w-full h-full rounded-full bg-gradient-to-b from-[#FDE047] to-[#F59E0B] border-2 border-[#FEF9C3] flex items-center justify-center">
                            {isClaiming ? (
                              <Loader2 size={28} className="animate-spin text-white" />
                            ) : (
                              <span className="text-[28px] font-black text-[#EA580C] drop-shadow-[0_1px_0_rgba(255,255,255,0.7)]">
                                يفتح
                              </span>
                            )}
                          </div>
                        </motion.button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setShowDetails(true)}
                        className="w-[104px] h-[104px] rounded-full bg-white/15 border-2 border-[#FDE68A]/70 flex items-center justify-center text-sm font-black text-[#FEF08A] cursor-pointer hover:bg-white/20"
                      >
                        انتهى
                      </button>
                    )}
                  </div>
                </div>

                {/* Bottom Status Text */}
                <div className="bg-[#EC5322]/90 px-4 pb-6 pt-1 space-y-2">
                  {claimError && (
                    <p className="text-xs font-bold text-[#FEF08A]">{claimError}</p>
                  )}
                  {isInCountdown ? (
                    <p className="text-sm font-extrabold text-white">
                      متاح بعد <span className="text-[#FDE047] tabular-nums">{secsUntilUnlock}s</span>
                    </p>
                  ) : !isExpired && !isSoldOut ? (
                    <p className="text-sm font-extrabold text-white">
                      ستنتهي صلاحية الحقائب المحظوظة في{' '}
                      <span className="text-[#FDE047] tabular-nums">{secsUntilExpire}s</span>
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      <p className="text-sm font-extrabold text-white">
                        {isSoldOut ? 'تم استلام جميع الحقائب' : 'انتهت صلاحية حقيبة الحظ'}
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowDetails(true)}
                        className="inline-flex items-center gap-0.5 text-xs font-black text-[#FEF08A] hover:underline cursor-pointer"
                      >
                        <span>تحقق من التفاصيل</span>
                        <ChevronLeft size={14} className="rtl-flip" />
                      </button>
                    </div>
                  )}
                </div>
              </motion.div>

              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق"
                className="mt-5 w-10 h-10 rounded-full bg-[#1C1917]/80 hover:bg-black border-2 border-white/85 text-white flex items-center justify-center shadow-lg cursor-pointer transition-transform active:scale-90"
              >
                <X size={20} strokeWidth={2.8} />
              </button>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
