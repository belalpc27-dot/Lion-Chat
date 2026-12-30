import React, { useEffect, useState } from 'react';

export interface GameResultPodiumEntry {
  rank: 1 | 2 | 3;
  userId: string;
  name: string;
  initials: string;
  avatar?: string;
  totalBet: number;
  winAmount: number;
  isSelf: boolean;
}

export interface GameResultSheetData {
  round: number;
  shownAt: number;
  durationMs: number;
  myBetStatus: 'no_bet' | 'win' | 'lose';
  myWinAmount: number;
  myTotalBet: number;
  podium: GameResultPodiumEntry[];
}

export interface GameResultSheetTheme {
  shellClassName: string;
  headerClassName: string;
  headerCountdownClassName: string;
  iconWellClassName: string;
  dividerLineClassName: string;
  dividerTextClassName: string;
  emptyTextClassName: string;
  avatarBgClassName: string;
  rank1RibbonClassName: string;
  showZeroWinAsBet?: boolean;
  zIndexClassName?: string;
}

interface GameResultSheetProps {
  open: boolean;
  data: GameResultSheetData | null;
  theme: GameResultSheetTheme;
  renderWinningIcon: () => React.ReactNode;
  renderCurrencyIcon: (sizeClassName: string) => React.ReactNode;
  formatCompact: (amount: number) => string;
  onClose?: () => void;
}

const SheetCountdown: React.FC<{
  shownAt: number;
  durationMs: number;
  className: string;
}> = React.memo(({ shownAt, durationMs, className }) => {
  const computeSec = () => {
    const remaining = Math.max(0, durationMs - (Date.now() - shownAt));
    return Math.max(1, Math.ceil(remaining / 1000));
  };

  const [sec, setSec] = useState<number>(computeSec);

  useEffect(() => {
    setSec(computeSec());
    const id = setInterval(() => {
      const next = computeSec();
      setSec((prev) => (prev !== next ? next : prev));
    }, 250);
    return () => clearInterval(id);
  }, [shownAt, durationMs]);

  return (
    <span dir="ltr" className={className}>
      {sec}s
    </span>
  );
});

const GameResultSheetInner: React.FC<GameResultSheetProps> = ({
  open,
  data,
  theme,
  renderWinningIcon,
  renderCurrencyIcon,
  formatCompact,
  onClose,
}) => {
  const [mounted, setMounted] = useState<boolean>(open && Boolean(data));
  const [entered, setEntered] = useState<boolean>(false);
  const [frozenData, setFrozenData] = useState<GameResultSheetData | null>(data);

  useEffect(() => {
    if (data) {
      setFrozenData(data);
    }
  }, [data]);

  useEffect(() => {
    if (open && data) {
      setMounted(true);
      let raf2: number | null = null;
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => {
          setEntered(true);
        });
      });
      return () => {
        cancelAnimationFrame(raf1);
        if (raf2 !== null) cancelAnimationFrame(raf2);
      };
    } else {
      setEntered(false);
      if (!mounted) return;
      const exitTimer = setTimeout(() => {
        setMounted(false);
      }, 175);
      return () => clearTimeout(exitTimer);
    }
  }, [open, Boolean(data)]);

  if (!mounted || !frozenData) return null;

  const podium = frozenData.podium;

  return (
    <div
      onClick={onClose}
      style={{
        transform: entered ? 'translate3d(0, 0, 0) scale3d(1, 1, 1)' : 'translate3d(0, 28px, 0) scale3d(0.985, 0.985, 1)',
        opacity: entered ? 1 : 0,
        transition: entered
          ? 'transform 185ms cubic-bezier(0.22, 1, 0.36, 1), opacity 145ms ease-out'
          : 'transform 160ms cubic-bezier(0.4, 0, 0.2, 1), opacity 140ms ease-in',
        willChange: 'transform, opacity',
        backfaceVisibility: 'hidden',
        WebkitBackfaceVisibility: 'hidden',
        contain: 'layout style paint',
        pointerEvents: entered ? 'auto' : 'none',
      }}
      className={`absolute inset-x-0 bottom-0 h-[70%] ${theme.zIndexClassName || 'z-[100]'} ${theme.shellClassName} rounded-t-[26px] shadow-[0_-4px_14px_rgba(0,0,0,0.45)] flex flex-col justify-between overflow-hidden ${
        onClose ? 'cursor-pointer' : ''
      }`}
    >
      {/* Header Bar */}
      <div className={`relative px-4 py-2 ${theme.headerClassName} flex items-center justify-center shrink-0`}>
        <span className="text-xs font-black text-white">
          الجولة <span className="text-[#FDE047] tabular-nums">{frozenData.round}</span> من اليوم
        </span>
        <SheetCountdown
          shownAt={frozenData.shownAt}
          durationMs={frozenData.durationMs}
          className={theme.headerCountdownClassName}
        />
      </div>

      {/* Winning Item + Player Outcome */}
      <div className="flex flex-col items-center justify-center gap-1.5 pt-1 px-4 shrink-0">
        <div className={theme.iconWellClassName}>
          {renderWinningIcon()}
        </div>

        {frozenData.myBetStatus === 'no_bet' ? (
          <p className="text-xs sm:text-sm font-black text-amber-50/95">لم تشارك في هذه الجولة</p>
        ) : frozenData.myBetStatus === 'win' ? (
          <div className="flex items-center gap-1.5 text-xs sm:text-sm font-black text-[#FDE047]">
            <span>ربحت</span>
            <span className="tabular-nums">+{frozenData.myWinAmount.toLocaleString('en-US')}</span>
            {renderCurrencyIcon('w-4 h-4 shrink-0')}
          </div>
        ) : (
          <p className="text-xs sm:text-sm font-bold text-rose-300">
            خسرت {frozenData.myTotalBet.toLocaleString('en-US')} هذه الجولة
          </p>
        )}
      </div>

      {/* Divider */}
      <div className="px-6 flex items-center gap-3 shrink-0">
        <div className={`flex-1 h-px ${theme.dividerLineClassName}`} />
        <span className={`text-[10.5px] font-bold ${theme.dividerTextClassName}`}>الفائز الأكبر في هذه الجولة</span>
        <div className={`flex-1 h-px ${theme.dividerLineClassName}`} />
      </div>

      {/* Fixed-Min-Height Top 3 Real Winners Podium (prevents vertical layout jump) */}
      <div className="min-h-[124px] flex items-end justify-center shrink-0">
        {podium.length === 0 ? (
          <div className="px-4 pb-6 pt-2 flex flex-col items-center justify-center text-center gap-1 self-center">
            <span className={`text-xs font-bold ${theme.emptyTextClassName}`}>لا يوجد فائز في هذه الجولة</span>
          </div>
        ) : (
          <div
            dir="ltr"
            className={`w-full px-4 pb-4 pt-1 grid gap-2 items-end ${
              podium.length === 1
                ? 'grid-cols-1 max-w-[140px] mx-auto'
                : podium.length === 2
                ? 'grid-cols-2 max-w-[260px] mx-auto'
                : 'grid-cols-3'
            }`}
          >
            {(podium.length === 3 ? [podium[2], podium[0], podium[1]] : podium).map((p) => {
              const isFirst = p.rank === 1;
              const isSecond = p.rank === 2;
              const didWin = p.winAmount > 0;
              const ringColor = isFirst
                ? 'border-[#FACC15]'
                : isSecond
                ? 'border-[#CBD5E1]'
                : 'border-[#F59E0B]';
              const ribbonBg = isFirst
                ? theme.rank1RibbonClassName
                : isSecond
                ? 'bg-[#94A3B8] text-[#0F172A]'
                : 'bg-[#D97706] text-white';

              return (
                <div
                  key={p.userId}
                  className={`flex flex-col items-center gap-0.5 ${
                    isFirst && podium.length === 3 ? '-translate-y-2' : ''
                  }`}
                >
                  <span
                    className={`text-xs leading-none ${
                      isFirst ? 'text-[#FACC15]' : isSecond ? 'text-slate-300' : 'text-amber-500'
                    }`}
                  >
                    👑
                  </span>
                  <div className="relative">
                    <div
                      className={`w-11 h-11 rounded-full border-2 ${ringColor} ${theme.avatarBgClassName} overflow-hidden flex items-center justify-center shadow-md`}
                    >
                      {p.avatar ? (
                        <img
                          src={p.avatar}
                          alt={p.name}
                          width={44}
                          height={44}
                          referrerPolicy="no-referrer"
                          decoding="async"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-xs font-black text-amber-200">{p.initials}</span>
                      )}
                    </div>
                    <span
                      className={`absolute -bottom-1.5 left-1/2 -translate-x-1/2 px-1.5 py-[1px] rounded-full text-[9px] font-black leading-none shadow ${ribbonBg}`}
                    >
                      {p.rank}
                    </span>
                  </div>
                  <span
                    className={`text-[11px] font-black mt-1 truncate max-w-full ${
                      p.isSelf ? 'text-[#FDE047]' : 'text-white'
                    }`}
                  >
                    {p.isSelf ? `${p.name} (أنت)` : p.name}
                  </span>
                  <div
                    className={`flex items-center gap-1 text-[10px] font-black tabular-nums ${
                      didWin || !theme.showZeroWinAsBet ? 'text-[#FDE047]' : 'text-white/75'
                    }`}
                  >
                    <span>
                      {didWin || !theme.showZeroWinAsBet
                        ? `+${formatCompact(p.winAmount)}`
                        : formatCompact(p.totalBet)}
                    </span>
                    {renderCurrencyIcon('w-3 h-3 shrink-0')}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export const GameResultSheet = React.memo(GameResultSheetInner);
