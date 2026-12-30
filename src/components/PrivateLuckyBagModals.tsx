import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CheckCircle2, ChevronLeft, Clock, Loader2, X } from 'lucide-react';
import { PrivateLuckyBagPayload } from '../types.ts';
import { LuckyBagCoinPileArtwork, SmallGoldCoinBadge } from './LuckyBagArtwork.tsx';
import { useAppI18n } from '../utils/i18n.tsx';
import { SwipeBottomSheet } from './SwipeBottomSheet.tsx';

export const PRIVATE_LUCKY_BAG_PRESETS = [
  10_000,
  50_000,
  100_000,
  500_000,
  1_000_000,
  5_000_000,
];

/* ============================================================================
 * 1. Clean Text-Free Red-Orange Lucky Envelope Message inside Private Chat
 * ============================================================================ */
interface PrivateLuckyBagMessageCardProps {
  bag: PrivateLuckyBagPayload;
  timestamp?: number;
  currentUserId: number;
  isMe: boolean;
  onOpen: (bag: PrivateLuckyBagPayload) => void;
}

export const PrivateLuckyBagMessageCard: React.FC<PrivateLuckyBagMessageCardProps> = ({
  bag,
  isMe,
  onOpen,
}) => {
  const isClaimed = bag.status === 'claimed';

  return (
    <motion.button
      type="button"
      onClick={() => onOpen(bag)}
      initial={{ opacity: 0, y: 10, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      whileHover={{ scale: 1.015 }}
      whileTap={{ scale: 0.97 }}
      aria-label="ظرف حظ"
      className={`relative block w-[248px] sm:w-[264px] max-w-[82%] h-[162px] rounded-[22px] overflow-hidden border-[1.5px] border-[#FDE68A]/70 text-start cursor-pointer select-none focus:outline-none transition-all ${
        isMe ? 'me-auto' : 'ms-auto'
      } ${
        isClaimed
          ? 'opacity-65 saturate-[0.75] shadow-[0_6px_16px_rgba(0,0,0,0.14)]'
          : 'shadow-[0_12px_28px_rgba(229,62,20,0.34)]'
      }`}
      style={{
        background: 'linear-gradient(165deg, #FF6428 0%, #EA4317 58%, #C8280B 100%)',
      }}
    >
      {/* Subtle Classic Envelope Diagonal Texture */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            'repeating-linear-gradient(45deg, rgba(255,255,255,0.06) 0px, rgba(255,255,255,0.06) 1px, transparent 1px, transparent 18px), repeating-linear-gradient(-45deg, rgba(255,255,255,0.06) 0px, rgba(255,255,255,0.06) 1px, transparent 1px, transparent 18px)',
        }}
      />

      {/* Inner Subtle Gold Frame */}
      <div className="pointer-events-none absolute inset-[6px] rounded-[16px] border border-[#FDE68A]/25" />

      {/* Top Envelope Flap + Curved Gold Seam */}
      <svg
        viewBox="0 0 264 96"
        className="pointer-events-none absolute top-0 inset-x-0 w-full h-[96px]"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id={`privEnvFlap-${bag.bagId}`} x1="132" y1="0" x2="132" y2="88" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FF813D" />
            <stop offset="100%" stopColor="#F54E1B" />
          </linearGradient>
        </defs>
        {/* Flap Shadow */}
        <path
          d="M0 0 H264 V48 Q132 94 0 48 Z"
          fill="rgba(124, 21, 5, 0.24)"
          transform="translate(0, 3)"
        />
        {/* Upper Flap */}
        <path
          d="M0 0 H264 V48 Q132 94 0 48 Z"
          fill={`url(#privEnvFlap-${bag.bagId})`}
        />
        {/* Curved Gold Seam */}
        <path
          d="M0 48 Q132 94 264 48"
          fill="none"
          stroke="#FDE68A"
          strokeWidth="2.4"
          strokeLinecap="round"
          opacity="0.92"
        />
      </svg>

      {/* Center Gold Seal Coin on Flap Apex */}
      <div className="pointer-events-none absolute top-[69px] left-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center">
        {!isClaimed && (
          <div className="absolute w-[68px] h-[68px] rounded-full bg-[#FDE047]/25 blur-[2px]" />
        )}
        {isClaimed ? (
          <div className="relative w-12 h-12 rounded-full bg-emerald-500/95 border-2 border-white flex items-center justify-center shadow-[0_6px_14px_rgba(0,0,0,0.28)] text-white">
            <CheckCircle2 size={24} strokeWidth={2.8} />
          </div>
        ) : (
          <div className="relative w-[54px] h-[54px] rounded-full bg-gradient-to-b from-[#FEF9C3] via-[#FACC15] to-[#D97706] p-[3px] shadow-[0_6px_18px_rgba(180,83,9,0.55)] flex items-center justify-center">
            <div className="w-full h-full rounded-full bg-gradient-to-b from-[#FDE047] to-[#F59E0B] border border-[#FEF3C7] flex items-center justify-center">
              <div className="w-[34px] h-[34px] rounded-full border-[1.5px] border-[#B45309]/40 bg-gradient-to-br from-[#FEF08A]/45 to-transparent flex items-center justify-center">
                <span className="text-[22px] font-black leading-none text-[#DC2626] drop-shadow-[0_1px_0_rgba(255,255,255,0.65)]">
                  $
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Gloss Accent */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-black/15 to-transparent" />
    </motion.button>
  );
};

/* ============================================================================
 * 2. Send Private Lucky Envelope Modal (اختيار المبلغ + احتساب 30% رسوم التطبيق)
 * ============================================================================ */
interface PrivateLuckyBagSendModalProps {
  isOpen: boolean;
  onClose: () => void;
  recipientName: string;
  recipientAvatar: string;
  userBalance: number;
  onSend: (amount: number, note: string) => Promise<{ ok: boolean; error?: string }>;
  onOpenRecharge: () => void;
}

export const PrivateLuckyBagSendModal: React.FC<PrivateLuckyBagSendModalProps> = ({
  isOpen,
  onClose,
  recipientName,
  recipientAvatar,
  userBalance,
  onSend,
  onOpenRecharge,
}) => {
  const { dir } = useAppI18n();
  const [amountInput, setAmountInput] = useState<string>('100000');
  const [note, setNote] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  useEffect(() => {
    if (isOpen) {
      setAmountInput('100000');
      setNote('');
      setErrorMsg('');
      setIsSubmitting(false);
    }
  }, [isOpen]);

  const parsedGross = Math.max(0, Math.floor(Number(amountInput) || 0));
  const appFee = Math.floor(parsedGross * 0.30);
  const netToRecipient = parsedGross - appFee;

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg('');

    if (!Number.isFinite(parsedGross) || parsedGross < 100) {
      setErrorMsg('الحد الأدنى لإرسال ظرف الحظ هو 100 عملة');
      return;
    }
    if (parsedGross > 500_000_000) {
      setErrorMsg('الحد الأقصى للظرف الواحد هو 500,000,000 عملة');
      return;
    }
    if (userBalance < parsedGross) {
      setErrorMsg('رصيد العملات غير كافٍ، يرجى إعادة الشحن أولاً');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await onSend(parsedGross, note.trim());
      if (!res.ok) {
        setErrorMsg(res.error || 'تعذر إرسال ظرف الحظ');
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
          overlayClassName="fixed inset-0 z-[95] flex items-end sm:items-center justify-center p-0 sm:p-4 font-sans"
          backdropClassName="fixed inset-0 bg-black/62"
          sheetClassName="relative z-10 w-full max-w-md rounded-t-[26px] sm:rounded-[26px] overflow-hidden select-none"
          sheetStyle={{
            background: 'linear-gradient(180deg, #FF5514 0%, #FF6B22 45%, #FFFBF2 45%)',
          }}
        >
            {/* Top Sunburst Orange Header */}
            <div className="relative px-4 pt-4 pb-5 text-white overflow-hidden">
              <div
                className="pointer-events-none absolute inset-0 opacity-20"
                style={{
                  backgroundImage:
                    'repeating-conic-gradient(from 0deg at 50% 100%, rgba(255,255,255,0.22) 0deg 14deg, transparent 14deg 28deg)',
                }}
              />
              <div className="relative z-10 flex items-center justify-between">
                <div className="w-8" />
                <h3 className="text-[18px] font-black tracking-tight text-[#FFFBEB] drop-shadow-sm">
                  إرسال ظرف حظ خاص 🧧
                </h3>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-8 h-8 rounded-full bg-black/15 hover:bg-black/25 flex items-center justify-center text-white cursor-pointer"
                  aria-label="إغلاق"
                >
                  <X size={17} />
                </button>
              </div>

              {/* Recipient Strip */}
              <div className="relative z-10 mt-3 flex items-center justify-center gap-2 bg-black/18 border border-white/20 rounded-full px-3 py-1.5 w-fit mx-auto">
                <img
                  src={recipientAvatar}
                  alt={recipientName}
                  referrerPolicy="no-referrer"
                  className="w-6 h-6 rounded-full object-cover border border-[#FDE68A]"
                />
                <span className="text-xs font-extrabold text-[#FFFBEB] truncate max-w-[200px]">
                  <span>إلى: </span>
                  <span data-no-translate="true">{recipientName}</span>
                </span>
              </div>
            </div>

            {/* Warm Cream Body */}
            <form
              onSubmit={handleSubmit}
              style={{ paddingBottom: 'calc(1.5rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
              className="bg-[#FFFBF2] rounded-t-[22px] px-4 pt-5 sm:!pb-6 space-y-4 text-[#451A03] max-h-[78dvh] overflow-y-auto"
            >
              {/* Preset Coins Selection */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-black text-[#451A03]">اختر قيمة الظرف</p>
                  <span className="text-[11px] font-bold text-[#92400E]">الحد الأدنى 100</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {PRIVATE_LUCKY_BAG_PRESETS.map((preset) => {
                    const active = parsedGross === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setAmountInput(String(preset));
                          setErrorMsg('');
                        }}
                        className={`h-10 px-2 rounded-xl text-xs font-extrabold tabular-nums transition-all cursor-pointer flex items-center justify-center gap-1 ${
                          active
                            ? 'bg-[#FF5722] text-white shadow-[0_4px_12px_rgba(255,87,34,0.35)]'
                            : 'bg-[#FDE68A]/70 text-[#78350F] hover:bg-[#FDE68A]'
                        }`}
                      >
                        <span>{preset.toLocaleString('en-US')}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom Amount Input */}
              <div className="space-y-1.5">
                <label className="block text-xs font-black text-[#78350F]">
                  أو اكتب المبلغ المطلوب
                </label>
                <div className="relative flex items-center">
                  <input
                    type="number"
                    min={100}
                    max={500000000}
                    step={1}
                    value={amountInput}
                    onChange={(e) => {
                      setAmountInput(e.target.value.replace(/[^\d]/g, ''));
                      setErrorMsg('');
                    }}
                    placeholder="مثال: 100000"
                    className="w-full h-11 rounded-xl bg-white border border-[#FDBA74] focus:border-[#FF5722] px-3.5 pe-10 text-sm font-black text-[#451A03] outline-none tabular-nums"
                  />
                  <div className="absolute end-3 pointer-events-none">
                    <SmallGoldCoinBadge size={18} />
                  </div>
                </div>
              </div>

              {/* Transparent 70% / 30% Fee Breakdown */}
              <div className="rounded-2xl bg-white border border-[#FDE68A] p-3.5 space-y-2 shadow-2xs">
                <div className="flex items-center justify-between text-xs font-bold text-[#78350F]">
                  <span>المبلغ المخصوم من رصيدك:</span>
                  <span className="inline-flex items-center gap-1 font-black tabular-nums text-[#451A03]">
                    <span>{parsedGross.toLocaleString('en-US')}</span>
                    <SmallGoldCoinBadge size={14} />
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs font-bold text-rose-600">
                  <span>رسوم التطبيق (30%):</span>
                  <span className="font-black tabular-nums">
                    -{appFee.toLocaleString('en-US')}
                  </span>
                </div>
                <div className="border-t border-dashed border-[#FDE68A] pt-2 flex items-center justify-between text-xs font-black text-emerald-700">
                  <span>يصل للمستلم بالكامل (70%):</span>
                  <span className="inline-flex items-center gap-1 text-sm font-black tabular-nums">
                    <span>{netToRecipient.toLocaleString('en-US')}</span>
                    <SmallGoldCoinBadge size={15} />
                  </span>
                </div>
              </div>

              {/* Optional Greeting Note */}
              <div className="space-y-1.5">
                <label className="block text-xs font-black text-[#78350F]">
                  رسالة مع الظرف (اختياري)
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="مثال: تستاهل كل خير 🎁"
                  className="w-full h-10 rounded-xl bg-white border border-[#FDE68A] focus:border-[#FF5722] px-3.5 text-xs font-bold text-[#451A03] outline-none placeholder:text-[#B45309]/45"
                />
              </div>

              {errorMsg && (
                <div className="rounded-2xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-bold text-rose-700 text-center">
                  {errorMsg}
                </div>
              )}

              {/* Submit CTA */}
              <div className="pt-1 flex flex-col items-center gap-3.5">
                <button
                  type="submit"
                  disabled={isSubmitting || parsedGross < 100}
                  className="w-full h-12 rounded-full bg-[#FF5722] hover:bg-[#F4511E] disabled:opacity-55 text-white text-sm font-black shadow-[0_6px_18px_rgba(255,87,34,0.38)] active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isSubmitting ? (
                    <Loader2 size={20} className="animate-spin" />
                  ) : (
                    <span>
                      إرسال الظرف ({parsedGross.toLocaleString('en-US')} عملة)
                    </span>
                  )}
                </button>

                {/* Bottom Balance + Recharge Row */}
                <div className="flex items-center justify-center gap-3 text-xs font-extrabold">
                  <span className="inline-flex items-center gap-1 text-[#451A03] tabular-nums">
                    <span>رصيدك: {userBalance.toLocaleString('en-US')}</span>
                    <SmallGoldCoinBadge size={15} />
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
                    <ChevronLeft size={14} strokeWidth={2.6} className="rtl-flip" />
                  </button>
                </div>
              </div>
            </form>
        </SwipeBottomSheet>
      )}
    </AnimatePresence>
  );
};

/* ============================================================================
 * 3. Open / Claim / Details Private Lucky Envelope Modal
 * ============================================================================ */
interface PrivateLuckyBagOpenModalProps {
  bag: PrivateLuckyBagPayload | null;
  currentUserId: number;
  onClose: () => void;
  onClaim: (bagId: string) => Promise<{ ok: boolean; error?: string }>;
}

export const PrivateLuckyBagOpenModal: React.FC<PrivateLuckyBagOpenModalProps> = ({
  bag,
  currentUserId,
  onClose,
  onClaim,
}) => {
  const { dir } = useAppI18n();
  const [isClaiming, setIsClaiming] = useState(false);
  const [claimError, setClaimError] = useState('');

  useEffect(() => {
    setIsClaiming(false);
    setClaimError('');
  }, [bag?.bagId, bag?.status]);

  if (!bag) return null;

  const isRecipient = Number(bag.recipientId) === Number(currentUserId);
  const isClaimed = bag.status === 'claimed';

  const handleOpenEnvelope = async () => {
    if (!isRecipient || isClaimed || isClaiming) return;
    setClaimError('');
    setIsClaiming(true);
    try {
      const res = await onClaim(bag.bagId);
      if (!res.ok) {
        setClaimError(res.error || 'تعذر فتح واستلام الظرف');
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
          className="fixed inset-0 z-[140] bg-black/72 flex flex-col items-center justify-center px-4 font-sans"
          onClick={onClose}
        >
          {isClaimed ? (
            /* Claimed Celebration / Details Card */
            <div
              className="flex flex-col items-center w-full max-w-[315px]"
              onClick={(e) => e.stopPropagation()}
            >
              <motion.div
                initial={{ scale: 0.86, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.86, opacity: 0 }}
                className="relative w-full rounded-[26px] overflow-hidden shadow-[0_18px_45px_rgba(0,0,0,0.5)] bg-[#FDF8EA]"
                dir={dir}
              >
                <div className="px-5 pt-5 pb-4 text-center">
                  <div className="flex items-center justify-between text-[#D97706]/50 text-xs mb-1">
                    <span>❦</span>
                    <span className="text-[11px] font-black text-[#92400E]">
                      ظرف حظ خاص
                    </span>
                    <span>❦</span>
                  </div>

                  <h3 className="text-xl font-black text-[#451A03] mb-3">
                    {isRecipient ? 'حصلت على' : 'تم الاستلام بالكامل ✓'}
                  </h3>

                  <div className="relative rounded-2xl bg-gradient-to-b from-[#FEF3C7]/90 to-[#FDE68A]/70 py-4 px-3 flex flex-col items-center justify-center overflow-hidden">
                    <img
                      src="/assets/lucky_svga/coin_rebate_burst_high.webp"
                      alt=""
                      aria-hidden="true"
                      draggable={false}
                      className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-80 mix-blend-screen"
                    />
                    <div className="relative z-10 flex flex-col items-center">
                      <LuckyBagCoinPileArtwork size={104} />
                      <div className="mt-2 inline-flex items-center gap-1.5 text-lg font-black text-[#EA580C] tabular-nums bg-white/85 px-3.5 py-0.5 rounded-full shadow-sm border border-amber-300/60">
                        <span>{bag.netCoins.toLocaleString('en-US')}</span>
                        <SmallGoldCoinBadge size={18} />
                      </div>
                    </div>
                  </div>

                  {bag.note && (
                    <p className="mt-3 text-xs font-bold text-[#78350F] bg-white/80 border border-[#FDE68A] rounded-xl px-3 py-1.5" data-no-translate="true">
                      «{bag.note}»
                    </p>
                  )}

                  {/* Summary Breakdown */}
                  <div className="mt-3 rounded-xl bg-white/85 border border-[#FDE68A] p-2.5 space-y-1 text-[11px] font-bold text-[#78350F]">
                    <div className="flex items-center justify-between">
                      <span>المرسل:</span>
                      <span className="font-black text-[#451A03]" data-no-translate="true">{bag.senderName}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>المستلم:</span>
                      <span className="font-black text-[#451A03]" data-no-translate="true">{bag.recipientName}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>المبلغ المرسل:</span>
                      <span className="tabular-nums font-black">{bag.grossCoins.toLocaleString('en-US')}</span>
                    </div>
                    <div className="flex items-center justify-between text-rose-600">
                      <span>رسوم التطبيق (30%):</span>
                      <span className="tabular-nums font-black">-{bag.appFeeCoins.toLocaleString('en-US')}</span>
                    </div>
                    <div className="flex items-center justify-between text-emerald-700 border-t border-dashed border-[#FDE68A] pt-1">
                      <span>الصافي المستلم (70%):</span>
                      <span className="tabular-nums font-black">{bag.netCoins.toLocaleString('en-US')}</span>
                    </div>
                  </div>
                </div>

                {/* Bottom Curved Orange Footer */}
                <button
                  type="button"
                  onClick={onClose}
                  className="relative w-full pt-7 pb-4 bg-[#ED5F2D] hover:bg-[#E05220] text-white font-black text-sm flex items-center justify-center gap-1 cursor-pointer transition-colors"
                  style={{
                    clipPath: 'polygon(0 0, 50% 24%, 100% 0, 100% 100%, 0 100%)',
                  }}
                >
                  <span>تمت الإضافة للرصيد · إغلاق</span>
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
            /* Pending Red-Orange Lucky Envelope (Recipient opens / Sender previews) */
            <div
              className="flex flex-col items-center w-full max-w-[305px]"
              onClick={(e) => e.stopPropagation()}
            >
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
                  <p className="mt-1 text-sm font-extrabold text-white">
                    {isRecipient
                      ? 'أرسل لك ظرف حظ خاص'
                      : (
                        <>
                          <span>أرسلت ظرف حظ إلى </span>
                          <span data-no-translate="true">{bag.recipientName}</span>
                        </>
                      )}
                  </p>
                  {bag.note && (
                    <p className="mt-2 px-3 py-1.5 rounded-xl bg-black/20 border border-white/15 text-xs font-bold text-[#FFFBEB]" data-no-translate="true">
                      «{bag.note}»
                    </p>
                  )}
                </div>

                {/* Curved Gold Divider Seam + Center Open Coin Button */}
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
                    {isRecipient ? (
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
                          onClick={handleOpenEnvelope}
                          className="relative z-10 w-[106px] h-[106px] rounded-full bg-gradient-to-b from-[#FEF9C3] via-[#FACC15] to-[#D97706] p-[6px] shadow-[0_8px_26px_rgba(250,204,21,0.75)] flex items-center justify-center cursor-pointer"
                        >
                          <div className="w-full h-full rounded-full bg-gradient-to-b from-[#FDE047] to-[#F59E0B] border-2 border-[#FEF9C3] flex items-center justify-center">
                            {isClaiming ? (
                              <Loader2 size={28} className="animate-spin text-white" />
                            ) : (
                              <span className="text-[28px] font-black text-[#EA580C] drop-shadow-[0_1px_0_rgba(255,255,255,0.7)]">
                                افتح
                              </span>
                            )}
                          </div>
                        </motion.button>
                      </div>
                    ) : (
                      <div className="w-[104px] h-[104px] rounded-full bg-white/15 border-2 border-[#FDE68A]/75 flex flex-col items-center justify-center gap-1 text-[#FEF08A] shadow-inner">
                        <Clock size={26} />
                        <span className="text-[11px] font-black">بانتظار الفتح</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Bottom Status Strip */}
                <div className="bg-[#EC5322]/95 px-4 pb-5 pt-1 space-y-1.5">
                  {claimError && (
                    <p className="text-xs font-bold text-[#FEF08A]">{claimError}</p>
                  )}
                  {isRecipient ? (
                    <p className="text-xs font-extrabold text-white/95">
                      اضغط على العملة الذهبية لفتح الظرف واستلام كامل المبلغ
                    </p>
                  ) : (
                    <div className="space-y-1 text-[11px] font-bold text-white/95">
                      <p>
                        المبلغ المرسل:{' '}
                        <span className="text-[#FDE047] tabular-nums font-black">
                          {bag.grossCoins.toLocaleString('en-US')}
                        </span>{' '}
                        · رسوم التطبيق (30%):{' '}
                        <span className="tabular-nums font-black">
                          {bag.appFeeCoins.toLocaleString('en-US')}
                        </span>
                      </p>
                      <p>
                        سيستلم {bag.recipientName}:{' '}
                        <span className="text-[#FDE047] tabular-nums font-black">
                          {bag.netCoins.toLocaleString('en-US')} عملة
                        </span>
                      </p>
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
