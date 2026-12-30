import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Check, Minus, Plus, X } from 'lucide-react';
import { LudoGameConfig } from '../types.ts';
import { LudoDiamondGemIcon, LudoGoldDieIcon, LudoLogo3D } from './LudoArtwork.tsx';
import { useAppI18n } from '../utils/i18n.tsx';

const BET_STEPS = [0, 100, 500, 1000, 5000, 10000];

interface LudoSetupModalProps {
  isOpen: boolean;
  onClose: () => void;
  userBalance: number;
  initialConfig?: LudoGameConfig;
  isEditingLobby?: boolean;
  busy?: boolean;
  onConfirm: (config: LudoGameConfig) => void;
}

export const LudoSetupModal: React.FC<LudoSetupModalProps> = ({
  isOpen,
  onClose,
  userBalance,
  initialConfig,
  isEditingLobby = false,
  busy = false,
  onConfirm,
}) => {
  const { dir } = useAppI18n();
  const [mode, setMode] = useState<'quick' | 'classic'>(initialConfig?.mode || 'quick');
  const [pieceCount, setPieceCount] = useState<2 | 4>(initialConfig?.pieceCount || 2);
  const [magicEnabled, setMagicEnabled] = useState<boolean>(initialConfig?.magicEnabled ?? false);
  const [betCoins, setBetCoins] = useState<number>(initialConfig?.betCoins ?? 0);
  const [autoMatchPlayers, setAutoMatchPlayers] = useState<boolean>(
    initialConfig?.autoMatchPlayers ?? true
  );

  useEffect(() => {
    if (isOpen) {
      setMode(initialConfig?.mode || 'quick');
      setPieceCount(initialConfig?.pieceCount || 2);
      setMagicEnabled(initialConfig?.magicEnabled ?? false);
      setBetCoins(initialConfig?.betCoins ?? 0);
      setAutoMatchPlayers(initialConfig?.autoMatchPlayers ?? true);
    }
  }, [isOpen, initialConfig]);

  const handleAdjustBet = (dir: -1 | 1) => {
    const idx = BET_STEPS.indexOf(betCoins);
    const curIdx = idx === -1 ? 0 : idx;
    const nextIdx = Math.max(0, Math.min(BET_STEPS.length - 1, curIdx + dir));
    const candidate = BET_STEPS[nextIdx];
    if (dir > 0 && candidate > userBalance) {
      return;
    }
    setBetCoins(candidate);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[135] bg-black/55 flex items-center justify-center p-4 font-sans select-none"
          dir={dir}
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0, y: 16 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.92, opacity: 0, y: 16 }}
            transition={{ type: 'tween', duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[340px] mt-10 rounded-[26px] bg-gradient-to-b from-[#3CBD91] via-[#34AC82] to-[#2B9872] border border-[#72E8BE]/45 shadow-[0_24px_60px_rgba(0,0,0,0.65),inset_0_1.5px_0_rgba(255,255,255,0.35)] px-5 pt-14 pb-5 text-white"
          >
            {/* Overlapping 3D Ludo Emblem */}
            <div className="absolute -top-14 left-1/2 -translate-x-1/2 pointer-events-none">
              <LudoLogo3D className="w-44 h-28 drop-shadow-[0_10px_18px_rgba(0,0,0,0.45)]" />
            </div>

            {/* Close X Button */}
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="absolute top-3.5 end-3.5 w-7 h-7 rounded-full bg-[#094D38]/55 hover:bg-[#094D38]/80 border border-white/15 flex items-center justify-center text-white/90 cursor-pointer active:scale-90 transition-transform"
            >
              <X size={14} strokeWidth={2.8} />
            </button>

            <div className="space-y-3.5 mt-1">
              {/* Row 1: سريع vs كلاسيك */}
              <div className="grid grid-cols-2 gap-3">
                {[
                  { id: 'quick' as const, label: 'سريع' },
                  { id: 'classic' as const, label: 'كلاسيك' },
                ].map((opt) => {
                  const selected = mode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setMode(opt.id)}
                      className={`relative h-10 rounded-xl font-black text-sm flex items-center justify-center transition-all cursor-pointer active:scale-95 ${
                        selected
                          ? 'bg-gradient-to-b from-[#61F2A2] to-[#39D97F] text-[#054A33] border-[1.5px] border-[#FFE45E] shadow-[0_4px_12px_rgba(57,217,127,0.4)]'
                          : 'bg-[#08694B] hover:bg-[#0A7756] text-[#9BE8CB] border border-[#198E69]'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {selected && (
                        <span className="absolute -top-1 -right-1 w-4 h-4 rounded-tr-lg rounded-bl-lg bg-[#FFE45E] text-[#054A33] flex items-center justify-center shadow-xs">
                          <Check size={10} strokeWidth={3.5} />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Row 2: 2 قطعة vs 4 قطعة */}
              <div className="grid grid-cols-2 gap-3">
                {[
                  { count: 2 as const, label: '2 قطعة' },
                  { count: 4 as const, label: '4 قطعة' },
                ].map((opt) => {
                  const selected = pieceCount === opt.count;
                  return (
                    <button
                      key={opt.count}
                      type="button"
                      onClick={() => setPieceCount(opt.count)}
                      className={`relative h-10 rounded-xl font-black text-sm flex items-center justify-center transition-all cursor-pointer active:scale-95 ${
                        selected
                          ? 'bg-gradient-to-b from-[#61F2A2] to-[#39D97F] text-[#054A33] border-[1.5px] border-[#FFE45E] shadow-[0_4px_12px_rgba(57,217,127,0.4)]'
                          : 'bg-[#08694B] hover:bg-[#0A7756] text-[#9BE8CB] border border-[#198E69]'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {selected && (
                        <span className="absolute -top-1 -right-1 w-4 h-4 rounded-tr-lg rounded-bl-lg bg-[#FFE45E] text-[#054A33] flex items-center justify-center shadow-xs">
                          <Check size={10} strokeWidth={3.5} />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Row 3: سحر (Magic Dice Toggle) */}
              <div className="flex items-center justify-between px-4 py-1.5">
                <div className="flex items-center gap-2.5">
                  <span className="text-sm font-black text-white drop-shadow-xs">سحر</span>
                  <LudoGoldDieIcon className="w-7 h-7 drop-shadow" />
                </div>
                <button
                  type="button"
                  onClick={() => setMagicEnabled((v) => !v)}
                  aria-label="تفعيل النرد السحري"
                  className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all cursor-pointer ${
                    magicEnabled
                      ? 'bg-[#FFE45E] border-white text-[#054A33] shadow-[0_0_10px_rgba(255,228,94,0.75)]'
                      : 'bg-[#0A6C4E] border-[#4AC89F]/70'
                  }`}
                >
                  {magicEnabled && <Check size={13} strokeWidth={3.5} />}
                </button>
              </div>

              {/* Row 4: رهان (Diamond Wager Stepper) */}
              <div className="flex items-center justify-between gap-3 px-1">
                <span className="text-sm font-black text-white px-2">رهان</span>
                <div className="flex-1 max-w-[195px] h-9 rounded-full bg-[#096E4F] border border-[#22A57C] px-1 flex items-center justify-between shadow-inner">
                  <button
                    type="button"
                    onClick={() => handleAdjustBet(1)}
                    disabled={
                      BET_STEPS.indexOf(betCoins) >= BET_STEPS.length - 1 ||
                      (BET_STEPS[BET_STEPS.indexOf(betCoins) + 1] || 0) > userBalance
                    }
                    className="w-7 h-7 rounded-full bg-gradient-to-b from-[#6EF29B] to-[#27BD60] border border-[#B9FFD0] text-white flex items-center justify-center shadow-xs disabled:opacity-45 cursor-pointer active:scale-90 transition-transform"
                    aria-label="زيادة الرهان"
                  >
                    <Plus size={14} strokeWidth={3.2} />
                  </button>

                  <div className="flex items-center gap-1.5 font-black text-sm tabular-nums text-white" dir="ltr">
                    <span>{betCoins}</span>
                    <LudoDiamondGemIcon className="w-4 h-4" />
                  </div>

                  <button
                    type="button"
                    onClick={() => handleAdjustBet(-1)}
                    disabled={betCoins <= 0}
                    className="w-7 h-7 rounded-full bg-gradient-to-b from-[#E2E8F0] to-[#94A3B8] border border-white/80 text-white flex items-center justify-center shadow-xs disabled:opacity-45 cursor-pointer active:scale-90 transition-transform"
                    aria-label="تقليل الرهان"
                  >
                    <Minus size={14} strokeWidth={3.2} />
                  </button>
                </div>
              </div>

              {/* Confirm CTA */}
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  onConfirm({
                    mode,
                    pieceCount,
                    magicEnabled,
                    betCoins,
                    autoMatchPlayers,
                  })
                }
                className="w-full h-11 mt-1 rounded-full bg-gradient-to-b from-[#FFE664] via-[#FFC107] to-[#FF9400] border border-[#FFF3B0] border-b-[3px] border-b-[#CC7200] text-[#7A3E00] font-black text-base shadow-[0_6px_18px_rgba(255,160,0,0.42),inset_0_1.5px_0_rgba(255,255,255,0.85)] active:translate-y-[1px] transition-all disabled:opacity-60 cursor-pointer"
              >
                {busy ? 'جاري التحضير...' : isEditingLobby ? 'حفظ التعديلات' : 'تأكيد'}
              </button>

              {/* Bottom Toggle: لاعبي المباراة */}
              <div className="flex items-center justify-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => setAutoMatchPlayers((v) => !v)}
                  className="inline-flex items-center gap-2 text-xs font-bold text-white/95 cursor-pointer"
                >
                  <span>لاعبي المباراة</span>
                  <span
                    className={`w-4.5 h-4.5 rounded-full border flex items-center justify-center transition-colors ${
                      autoMatchPlayers
                        ? 'bg-[#199D73] border-[#9AF4D5] text-white'
                        : 'bg-[#085A41] border-white/40 text-transparent'
                    }`}
                  >
                    <Check size={11} strokeWidth={3.2} />
                  </span>
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
