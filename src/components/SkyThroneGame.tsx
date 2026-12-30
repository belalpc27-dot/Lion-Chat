import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronRight,
  Volume2,
  VolumeX,
  Trophy,
  HelpCircle,
  LogOut,
  Zap,
  Sparkles,
} from 'lucide-react';
import { User } from '../types.ts';
import { getUnifiedBalance, syncUnifiedBalance } from '../utils/wallet.ts';
import { getAuthHeaders } from '../utils/authToken.ts';
import { SkyThroneAudioEngine } from '../utils/skyThroneAudio.ts';
import { useAppI18n } from '../utils/i18n.tsx';
import {
  GRID_COLS,
  GRID_ROWS,
  SKY_THRONE_ASSETS,
  SYMBOL_MAP,
  BET_STEPS,
  DEFAULT_BET,
  ANTE_BET_FACTOR,
  BUY_FREE_SPINS_MULT,
  FREE_SPINS_AWARD,
  FREE_SPINS_RETRIGGER,
  SCATTER_PAYOUTS,
  SkyThroneCell,
  SkyThroneBaseSymbol,
  OrbTier,
  ClusterWin,
  generateFreshBoard,
  evaluateBoardWins,
  countScattersOnBoard,
  getOrbsOnBoard,
  pickWeightedBaseSymbol,
  rollOrbValue,
  cloneBoard,
  formatCompactNum,
  formatExactNum,
} from './SkyThroneConfig.ts';
import { SkyThroneInfoModal, SkyThroneInfoTab } from './SkyThroneInfoModal.tsx';
import { CoinEmblem3D } from './CoinEmblem3D.tsx';
import {
  SkyThroneVfxCanvas,
  SkyThroneVfxHandle,
  SkyThroneBurstTarget,
} from './SkyThroneVfxCanvas.tsx';

interface SkyThroneGameProps {
  onClose: () => void;
  currentUser?: User | null;
  onUpdateUser?: (updatedUser: User) => void;
  onOpenRecharge?: () => void;
  isPerformanceMode?: boolean;
}

type WinLogEntry = {
  id: number;
  symbol: SkyThroneBaseSymbol;
  count: number;
  amount: number;
};

type CelebrationBanner = {
  tier: 'big' | 'mega' | 'super' | 'fs_intro' | 'fs_summary';
  amount: number;
  subtitle?: string;
  spinsAwarded?: number;
  totalMult?: number;
};

const ORB_TEXT_SHADOW =
  '0 2px 3px rgba(0,0,0,0.95), 0 0 8px rgba(255,255,255,0.65), 1px 0 0 rgba(0,0,0,0.85), -1px 0 0 rgba(0,0,0,0.85)';

function getOrbColorCss(tier: OrbTier): string {
  switch (tier) {
    case 'green':
      return '#6EE7B7';
    case 'blue':
      return '#7DD3FC';
    case 'purple':
      return '#E9D5FF';
    case 'gold':
      return '#FEF08A';
  }
}

const SkyThroneCelebrationCard: React.FC<{
  celebration: CelebrationBanner;
  isPerformanceMode: boolean;
}> = React.memo(({ celebration, isPerformanceMode }) => {
  const [displayAmount, setDisplayAmount] = useState<number>(0);

  useEffect(() => {
    const target = celebration.amount;
    if (!target || target <= 0) {
      setDisplayAmount(0);
      return;
    }
    const dur = isPerformanceMode ? 450 : 950;
    const startAt = performance.now();
    let rafId = 0;
    let cancelled = false;
    const tick = (now: number) => {
      if (cancelled) return;
      const p = Math.min(1, (now - startAt) / dur);
      const eased = 1 - Math.pow(1 - p, 3.5);
      setDisplayAmount(p >= 1 ? target : Math.floor(target * eased));
      if (p < 1) rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [celebration.amount, isPerformanceMode]);

  return (
    <div className="absolute inset-0 z-[195] bg-[#0B0215]/84 flex items-center justify-center p-4 pointer-events-auto overflow-hidden">
      {/* Ambient royal radial light bloom */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute w-[420px] h-[420px] rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(254,240,138,0.44) 0%, rgba(217,119,6,0.2) 34%, rgba(88,28,135,0.08) 58%, transparent 74%)',
        }}
      />
      {/* Rotating Golden Temple Sun Rays */}
      {!isPerformanceMode && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute w-[480px] h-[480px] st-sun-rays opacity-32"
          style={{
            background:
              'repeating-conic-gradient(from 0deg, rgba(253,224,71,0.52) 0deg 6deg, transparent 6deg 20deg)',
            WebkitMaskImage: 'radial-gradient(circle, #000 12%, transparent 64%)',
            maskImage: 'radial-gradient(circle, #000 12%, transparent 64%)',
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
          }}
        />
      )}
      {/* Sculpted Beveled 24K Gold & Royal Obsidian Crest */}
      <div
        className="relative w-full max-w-[318px] rounded-[28px] p-[3px] shadow-[0_24px_64px_rgba(0,0,0,0.88),0_0_48px_rgba(245,158,11,0.34)] st-celebrate-in"
        style={{
          background:
            'linear-gradient(150deg, #FFFBEB 0%, #FDE047 20%, #B45309 48%, #FEF08A 70%, #78350F 100%)',
        }}
      >
        <div
          className="relative rounded-[25px] px-5 pt-4 pb-5 text-center overflow-hidden"
          style={{
            background:
              'radial-gradient(ellipse 90% 60% at 50% 0%, rgba(126,34,206,0.55) 0%, #1F0836 52%, #0E031B 100%)',
          }}
        >
          {/* Subtle inner hairline gold frame */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-[6px] rounded-[19px] border border-[#FDE047]/30"
          />
          <img
            src={
              celebration.tier === 'fs_intro' || celebration.tier === 'fs_summary'
                ? SKY_THRONE_ASSETS.scatter
                : SKY_THRONE_ASSETS.guardian
            }
            alt=""
            decoding="async"
            className="relative w-28 h-28 object-contain mx-auto drop-shadow-[0_10px_22px_rgba(0,0,0,0.72)]"
          />
          <div
            className="relative text-[23px] font-black tracking-tight mt-1 bg-gradient-to-b from-[#FFFBEB] via-[#FDE047] to-[#D97706] bg-clip-text text-transparent"
            style={{ filter: 'drop-shadow(0 2px 6px rgba(0,0,0,0.85))' }}
          >
            {celebration.subtitle}
          </div>
          {celebration.tier === 'fs_summary' && (celebration.totalMult || 0) > 0 && (
            <div className="relative text-[13px] font-bold text-[#FDE68A]/90 mt-1.5">
              المضاعف الكلي المحقق: <span dir="ltr" className="tabular-nums font-black text-[#6EE7B7]">×{celebration.totalMult}</span>
            </div>
          )}
          {celebration.amount > 0 && (
            <div
              dir="ltr"
              className="relative mt-3 inline-flex items-center justify-center gap-2.5 px-5 py-2 rounded-2xl border border-[#FDE047]/45 shadow-[inset_0_2px_10px_rgba(0,0,0,0.8),0_4px_16px_rgba(245,158,11,0.22)]"
              style={{
                background: 'linear-gradient(180deg, rgba(16,4,28,0.92) 0%, rgba(36,10,56,0.9) 100%)',
              }}
            >
              <CoinEmblem3D className="w-6 h-6 shrink-0 drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)]" />
              <span
                className="text-[30px] font-black tabular-nums leading-none bg-gradient-to-b from-white via-[#FEF9C3] to-[#F59E0B] bg-clip-text text-transparent"
                style={{ filter: 'drop-shadow(0 2px 6px rgba(0,0,0,0.7))' }}
              >
                +{formatExactNum(displayAmount)}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
SkyThroneCelebrationCard.displayName = 'SkyThroneCelebrationCard';

const SkyThroneGameInner: React.FC<SkyThroneGameProps> = ({
  onClose,
  currentUser,
  onUpdateUser,
  onOpenRecharge,
  isPerformanceMode = false,
}) => {
  const { dir } = useAppI18n();
  const audioRef = useRef<SkyThroneAudioEngine | null>(null);
  if (!audioRef.current) {
    audioRef.current = new SkyThroneAudioEngine();
  }

  // Unified Wallet Sync (mirrors SlotsSpinGame exactly)
  const [balance, setBalance] = useState<number>(() => getUnifiedBalance(currentUser));
  const balanceRef = useRef<number>(balance);
  balanceRef.current = balance;
  const lastSyncedBalanceRef = useRef<number>(balance);
  const initialParentCoins = getUnifiedBalance(currentUser);
  const lastProcessedParentCoinsRef = useRef<number>(initialParentCoins);
  const syncedBalancesQueueRef = useRef<number[]>([]);
  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;
  const onUpdateUserRef = useRef(onUpdateUser);
  onUpdateUserRef.current = onUpdateUser;

  const parentCoins = getUnifiedBalance(currentUser);
  useEffect(() => {
    if (parentCoins !== lastProcessedParentCoinsRef.current) {
      lastProcessedParentCoinsRef.current = parentCoins;
      const idx = syncedBalancesQueueRef.current.indexOf(parentCoins);
      if (idx !== -1) {
        syncedBalancesQueueRef.current = syncedBalancesQueueRef.current.slice(idx + 1);
      } else {
        balanceRef.current = parentCoins;
        setBalance(parentCoins);
        lastSyncedBalanceRef.current = parentCoins;
        syncedBalancesQueueRef.current = [];
      }
    }
  }, [parentCoins]);

  const commitBalanceToParent = useCallback((nextBal: number) => {
    const safe = Math.max(0, Math.floor(nextBal));
    balanceRef.current = safe;
    setBalance(safe);
    if (currentUserRef.current && onUpdateUserRef.current && lastSyncedBalanceRef.current !== safe) {
      lastSyncedBalanceRef.current = safe;
      syncedBalancesQueueRef.current.push(safe);
      onUpdateUserRef.current(syncUnifiedBalance(currentUserRef.current, safe));
    }
  }, []);

  // Core game state
  const [board, setBoard] = useState<SkyThroneCell[][]>(() => {
    const b = generateFreshBoard({ isFreeSpins: false, anteBet: false });
    // Clear initial isNew so opening frame is calm and immediate
    for (let c = 0; c < GRID_COLS; c++) {
      for (let r = 0; r < GRID_ROWS; r++) {
        b[c][r].isNew = false;
        b[c][r].dropRows = 0;
      }
    }
    return b;
  });
  const boardRef = useRef<SkyThroneCell[][]>(board);
  boardRef.current = board;

  const [betAmount, setBetAmount] = useState<number>(() => {
    const startBal = getUnifiedBalance(currentUser);
    if (startBal >= DEFAULT_BET || startBal === 0) return DEFAULT_BET;
    const affordable = [...BET_STEPS].reverse().find((s) => s <= startBal);
    return affordable || DEFAULT_BET;
  });
  const betAmountRef = useRef(betAmount);
  betAmountRef.current = betAmount;

  const [anteBet, setAnteBet] = useState<boolean>(false);
  const anteBetRef = useRef(anteBet);
  anteBetRef.current = anteBet;

  const [isTurbo, setIsTurbo] = useState<boolean>(false);
  const isTurboRef = useRef(isTurbo);
  isTurboRef.current = isTurbo;

  const [isAutoSpin, setIsAutoSpin] = useState<boolean>(false);
  const isAutoSpinRef = useRef(isAutoSpin);
  isAutoSpinRef.current = isAutoSpin;

  const [isBusy, setIsBusy] = useState<boolean>(false);
  const isBusyRef = useRef<boolean>(false);

  const [sfxEnabled, setSfxEnabled] = useState<boolean>(true);
  const [menuOpen, setMenuOpen] = useState<boolean>(false);
  const [infoOpen, setInfoOpen] = useState<boolean>(false);
  const [infoTab, setInfoTab] = useState<SkyThroneInfoTab>('paytable');
  const [showBuyConfirm, setShowBuyConfirm] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [roundNumber, setRoundNumber] = useState<number>(12201);
  const [pingMs, setPingMs] = useState<number>(30);
  const [roundWin, setRoundWin] = useState<number>(0);
  const [winLog, setWinLog] = useState<WinLogEntry[]>([]);
  const [floatingChainBanner, setFloatingChainBanner] = useState<string | null>(null);

  // Free Spins state
  const [freeSpinsLeft, setFreeSpinsLeft] = useState<number>(0);
  const freeSpinsLeftRef = useRef<number>(0);
  const [isFreeSpinsMode, setIsFreeSpinsMode] = useState<boolean>(false);
  const isFreeSpinsModeRef = useRef<boolean>(false);
  const [globalMultiplier, setGlobalMultiplier] = useState<number>(0);
  const globalMultiplierRef = useRef<number>(0);
  const [fsTotalWin, setFsTotalWin] = useState<number>(0);
  const fsTotalWinRef = useRef<number>(0);
  const fsPendingPayoutRef = useRef<number>(0);

  // Visual FX state
  const vfxRef = useRef<SkyThroneVfxHandle | null>(null);
  const [guardianCasting, setGuardianCasting] = useState<boolean>(false);
  const [shakeKind, setShakeKind] = useState<'light' | 'heavy' | 'epic' | null>(null);
  const [boardSurge, setBoardSurge] = useState<boolean>(false);
  const [screenFlash, setScreenFlash] = useState<'gold' | 'lightning' | 'win' | null>(null);
  const [anticipationFromCol, setAnticipationFromCol] = useState<number>(-1);
  const [activeMultiplierBadge, setActiveMultiplierBadge] = useState<number | null>(null);
  const [celebration, setCelebration] = useState<CelebrationBanner | null>(null);
  const [holdProgress, setHoldProgress] = useState<number>(0);
  const [winBumpKey, setWinBumpKey] = useState<number>(0);

  // Unmount & cancellation guard
  const mountedRef = useRef<boolean>(true);
  const timersRef = useRef<number[]>([]);
  const holdTimerRef = useRef<number | null>(null);
  const holdIntervalRef = useRef<number | null>(null);
  const holdTriggeredAutoRef = useRef<boolean>(false);
  const winLogIdRef = useRef<number>(1);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      if (mountedRef.current) setToastMsg(null);
    }, 2200);
  }, []);

  const sleep = useCallback((ms: number) => {
    return new Promise<void>((resolve) => {
      const id = window.setTimeout(() => {
        timersRef.current = timersRef.current.filter((t) => t !== id);
        resolve();
      }, ms);
      timersRef.current.push(id);
    });
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    const pingId = window.setInterval(() => {
      if (document.hidden) return;
      setPingMs(24 + Math.floor(Math.random() * 19));
    }, 5200);

    // Restore authoritative balance & any active persistent Free Spins session from server
    fetch('/api/games/sky-throne/session', { headers: getAuthHeaders() })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!mountedRef.current || !data) return;
        if (typeof data.balance === 'number') {
          commitBalanceToParent(data.balance);
        }
        const sess = data.session;
        if (sess && sess.active && sess.remaining > 0) {
          setBetAmount(sess.baseBet);
          setAnteBet(Boolean(sess.anteBet));
          isFreeSpinsModeRef.current = true;
          setIsFreeSpinsMode(true);
          freeSpinsLeftRef.current = sess.remaining;
          setFreeSpinsLeft(sess.remaining);
          globalMultiplierRef.current = sess.globalMultiplier || 0;
          setGlobalMultiplier(sess.globalMultiplier || 0);
          fsPendingPayoutRef.current = sess.pendingPayout || 0;
          fsTotalWinRef.current = sess.pendingPayout || 0;
          setFsTotalWin(sess.pendingPayout || 0);
          showToast(`تم استكمال ${sess.remaining} دورات مجانية محفوظة!`);
        }
      })
      .catch(() => {});

    return () => {
      mountedRef.current = false;
      window.clearInterval(pingId);
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
      if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
      if (holdIntervalRef.current) window.clearInterval(holdIntervalRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      // Free Spins progress is durably saved on the server; never mutate balance locally on unmount
      audioRef.current?.destroy();
    };
  }, []);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.enabled = sfxEnabled;
      if (!sfxEnabled) {
        audioRef.current.setFreeSpinsAmbience(false);
      } else if (isFreeSpinsMode) {
        audioRef.current.setFreeSpinsAmbience(true);
      }
    }
  }, [sfxEnabled, isFreeSpinsMode]);

  useEffect(() => {
    if (sfxEnabled) {
      audioRef.current?.setFreeSpinsAmbience(isFreeSpinsMode);
    }
  }, [isFreeSpinsMode, sfxEnabled]);

  const effectiveSpinCost = useMemo(
    () => (anteBet ? Math.floor(betAmount * ANTE_BET_FACTOR) : betAmount),
    [anteBet, betAmount]
  );

  const buyFeatureCost = useMemo(() => Math.floor(betAmount * BUY_FREE_SPINS_MULT), [betAmount]);

  const triggerShake = useCallback((durMs = 260, kind: 'light' | 'heavy' | 'epic' = 'heavy') => {
    if (isPerformanceMode) return;
    setShakeKind(kind);
    const id = window.setTimeout(() => {
      if (mountedRef.current) setShakeKind(null);
    }, durMs);
    timersRef.current.push(id);
  }, [isPerformanceMode]);

  const triggerScreenFlash = useCallback((kind: 'gold' | 'lightning' | 'win', durMs = 340) => {
    if (isPerformanceMode) return;
    setScreenFlash(kind);
    const id = window.setTimeout(() => {
      if (mountedRef.current) setScreenFlash(null);
    }, durMs);
    timersRef.current.push(id);
  }, [isPerformanceMode]);

  const triggerBoardSurge = useCallback((durMs = 520) => {
    setBoardSurge(true);
    const id = window.setTimeout(() => {
      if (mountedRef.current) setBoardSurge(false);
    }, durMs);
    timersRef.current.push(id);
  }, []);

  const runSpinCycle = useCallback(
    async (options?: { buyBonus?: boolean; fromFreeSpin?: boolean }) => {
      if (!mountedRef.current || isBusyRef.current) return;
      const audio = audioRef.current;
      audio?.unlock();

      const inFS = Boolean(options?.fromFreeSpin || isFreeSpinsModeRef.current);
      const isBuy = Boolean(options?.buyBonus);
      const baseBet = betAmountRef.current;
      const spinCost = inFS
        ? 0
        : isBuy
        ? Math.floor(baseBet * BUY_FREE_SPINS_MULT)
        : anteBetRef.current
        ? Math.floor(baseBet * ANTE_BET_FACTOR)
        : baseBet;

      if (!inFS && balanceRef.current < spinCost) {
        setIsAutoSpin(false);
        isAutoSpinRef.current = false;
        showToast('رصيدك غير كافٍ، يرجى الشحن');
        onOpenRecharge?.();
        return;
      }

      isBusyRef.current = true;
      setIsBusy(true);
      setMenuOpen(false);
      setCelebration(null);
      setFloatingChainBanner(null);
      setActiveMultiplierBadge(null);
      setAnticipationFromCol(-1);
      vfxRef.current?.clear();
      setWinLog([]);
      if (!inFS) {
        setRoundWin(0);
      }

      if (!inFS && spinCost > 0) {
        commitBalanceToParent(balanceRef.current - spinCost);
      }
      setRoundNumber((prev) => prev + 1);

      const turbo = isTurboRef.current;
      const tScale = turbo ? 0.48 : 1;

      // 1a. Fetch authoritative CSPRNG cascade replay from server
      const idemKey = `st-${currentUserRef.current?.id || '0'}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      let serverResp: {
        replay: {
          initialBoard: SkyThroneCell[][];
          steps: Array<{ wins: ClusterWin[]; winSum: number; nextBoard: SkyThroneCell[][] }>;
          orbs: Array<{ col: number; row: number; value: number; tier: OrbTier }>;
          orbSum: number;
          scatters: Array<{ col: number; row: number }>;
          scatterCount: number;
          scatterWin: number;
          baseCascadeTotal: number;
          roundWin: number;
          effectiveMultApplied: number;
          newGlobalMultiplier: number;
          freeSpinsTriggered: number;
          freeSpinsRetriggered: number;
        };
        inFreeSpins: boolean;
        fsFinished: boolean;
        fsTotalPaid: number;
        session: {
          active: boolean;
          remaining: number;
          baseBet: number;
          anteBet: boolean;
          globalMultiplier: number;
          pendingPayout: number;
        };
        balance: number;
      } | null = null;

      try {
        const res = await fetch('/api/games/sky-throne/spin', {
          method: 'POST',
          credentials: 'include',
          headers: getAuthHeaders({
            'Content-Type': 'application/json',
            'X-Idempotency-Key': idemKey,
          }),
          body: JSON.stringify({
            buyBonus: isBuy,
            baseBet,
            anteBet: anteBetRef.current,
            idempotencyKey: idemKey,
          }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.replay) {
          isBusyRef.current = false;
          setIsBusy(false);
          setIsAutoSpin(false);
          isAutoSpinRef.current = false;
          if (typeof data?.balance === 'number') {
            commitBalanceToParent(data.balance);
          }
          showToast(data?.error || 'تعذر تنفيذ الجولة — تأكد من تسجيل الدخول والرصيد');
          return;
        }
        serverResp = data;
      } catch {
        isBusyRef.current = false;
        setIsBusy(false);
        setIsAutoSpin(false);
        isAutoSpinRef.current = false;
        showToast('تعذر الاتصال بالخادم — حاول مجدداً');
        return;
      }

      const replay = serverResp.replay;

      // 1b. Smooth staggered drop-out of previous board symbols
      const exitingBoard = cloneBoard(boardRef.current);
      for (let c = 0; c < GRID_COLS; c++) {
        for (let r = 0; r < GRID_ROWS; r++) {
          exitingBoard[c][r].isWinning = false;
          exitingBoard[c][r].isExploding = false;
          exitingBoard[c][r].isNew = false;
          exitingBoard[c][r].dropRows = 0;
          exitingBoard[c][r].isExiting = true;
        }
      }
      setBoard(exitingBoard);
      audio?.playSpinStart();
      await sleep(Math.round(520 * tScale));
      if (!mountedRef.current) return;

      // 1c. Server board drop-in (column-by-column left -> right)
      const workingBoard = cloneBoard(replay.initialBoard);
      setBoard(cloneBoard(workingBoard));

      const colStaggerMs = Math.round(92 * tScale);
      const dropDurationMs = Math.round(520 * tScale);
      let seenScattersSoFar = 0;
      for (let c = 0; c < GRID_COLS; c++) {
        const scatterRow = workingBoard[c].findIndex((cell) => cell.symbol === 'scatter');
        const colHasScatter = scatterRow !== -1;
        const colHasOrb = workingBoard[c].some((cell) => cell.symbol === 'orb');
        if (colHasScatter) seenScattersSoFar += 1;
        const scatterOrdinal = seenScattersSoFar;
        const landAt = Math.round(c * colStaggerMs + dropDurationMs * 0.72);
        const id = window.setTimeout(() => {
          if (!mountedRef.current) return;
          if (colHasScatter) {
            audio?.playScatterLand(scatterOrdinal);
            vfxRef.current?.scatterBurst(c, scatterRow);
            vfxRef.current?.columnSlam(c, true);
            triggerScreenFlash('gold', 240);
            if (scatterOrdinal >= 2 && c < GRID_COLS - 1) {
              setAnticipationFromCol(c + 1);
              audio?.playScatterAnticipation();
            }
          } else if (colHasOrb) {
            audio?.playColumnLand(c, true);
            vfxRef.current?.columnSlam(c, true);
          } else {
            audio?.playColumnLand(c, false);
            vfxRef.current?.columnSlam(c, false);
          }
        }, landAt);
        timersRef.current.push(id);
      }

      await sleep(Math.round(GRID_COLS * colStaggerMs + dropDurationMs + 120 * tScale));
      if (!mountedRef.current) return;
      setAnticipationFromCol(-1);

      for (let c = 0; c < GRID_COLS; c++) {
        for (let r = 0; r < GRID_ROWS; r++) {
          workingBoard[c][r].isNew = false;
          workingBoard[c][r].dropRows = 0;
        }
      }
      setBoard(cloneBoard(workingBoard));

      // 2. Play back exact server-computed cascade steps
      let chainWin = 0;
      for (let stepIdx = 0; stepIdx < replay.steps.length; stepIdx++) {
        if (!mountedRef.current) return;
        const step = replay.steps[stepIdx];
        const comboDepth = stepIdx + 1;
        chainWin += step.winSum;

        const winSet = new Set<string>();
        for (const cw of step.wins) {
          for (const pos of cw.positions) {
            winSet.add(`${pos.col}-${pos.row}`);
            workingBoard[pos.col][pos.row].isWinning = true;
          }
        }
        setBoard(cloneBoard(workingBoard));
        audio?.playClusterWin(comboDepth);
        triggerBoardSurge(560);
        vfxRef.current?.winPopup(
          `+${formatCompactNum(step.winSum)}`,
          comboDepth >= 3 ? '#FDE047' : '#FFFBEB',
          Math.min(1.42, 0.96 + (comboDepth - 1) * 0.1)
        );

        const newEntries: WinLogEntry[] = step.wins.map((cw) => ({
          id: ++winLogIdRef.current,
          symbol: cw.symbol,
          count: cw.count,
          amount: cw.amount,
        }));
        setWinLog((prev) => [...newEntries, ...prev].slice(0, 6));
        setFloatingChainBanner(
          step.wins.length === 1
            ? `${step.wins[0].count}× ${SYMBOL_MAP[step.wins[0].symbol].nameAr} = +${formatCompactNum(step.winSum)}`
            : `تتابع ×${comboDepth} = +${formatCompactNum(step.winSum)}`
        );
        setRoundWin((prev) => (inFS ? prev + step.winSum : chainWin));
        setWinBumpKey((k) => k + 1);

        await sleep(Math.round(840 * tScale));
        if (!mountedRef.current) return;

        const burstTargets: SkyThroneBurstTarget[] = [];
        winSet.forEach((key) => {
          const [c, r] = key.split('-').map(Number);
          const sym = workingBoard[c][r].symbol;
          workingBoard[c][r].isExploding = true;
          burstTargets.push({
            col: c,
            row: r,
            color: sym !== 'scatter' && sym !== 'orb' ? SYMBOL_MAP[sym].glowColor : '#FDE047',
          });
        });
        setBoard(cloneBoard(workingBoard));
        vfxRef.current?.burstCells(burstTargets);
        triggerScreenFlash('win', 180);
        audio?.playBurst();

        await sleep(Math.round(360 * tScale));
        if (!mountedRef.current) return;

        const nextSnap = cloneBoard(step.nextBoard);
        for (let c = 0; c < GRID_COLS; c++) {
          for (let r = 0; r < GRID_ROWS; r++) {
            workingBoard[c][r] = nextSnap[c][r];
          }
        }
        setBoard(cloneBoard(workingBoard));
        setFloatingChainBanner(null);
        audio?.playCascadeDrop();

        await sleep(Math.round(1120 * tScale));
        if (!mountedRef.current) return;

        for (let c = 0; c < GRID_COLS; c++) {
          for (let r = 0; r < GRID_ROWS; r++) {
            workingBoard[c][r].isNew = false;
            workingBoard[c][r].dropRows = 0;
          }
        }
        setBoard(cloneBoard(workingBoard));
      }

      // 3. Multiplier Orb Slam (from server replay)
      const finalSpinWin = Math.floor(replay.baseCascadeTotal * replay.effectiveMultApplied);
      if (replay.baseCascadeTotal > 0 && replay.orbs.length > 0) {
        setGuardianCasting(true);
        triggerScreenFlash('lightning', 380);
        triggerBoardSurge(820);
        audio?.playLightningStrike();
        triggerShake(340, 'heavy');
        vfxRef.current?.strikeLightning(
          replay.orbs.map((o) => ({ col: o.col, row: o.row, tier: o.tier })),
          Math.round(680 * tScale)
        );
        replay.orbs.forEach((o) => {
          if (workingBoard[o.col]?.[o.row]) workingBoard[o.col][o.row].isStruck = true;
        });
        setBoard(cloneBoard(workingBoard));
        await sleep(Math.round(620 * tScale));
        if (!mountedRef.current) return;

        audio?.playMultiplierCollect();
        vfxRef.current?.launchOrbTrails(replay.orbs);
        await sleep(Math.round(440 * tScale));
        if (!mountedRef.current) return;

        if (inFS) {
          globalMultiplierRef.current = replay.newGlobalMultiplier;
          setGlobalMultiplier(replay.newGlobalMultiplier);
        }
        audio?.playMultiplierSlam();
        vfxRef.current?.bigExplosionCenter('#FDE047');
        vfxRef.current?.coinFountain(16);
        triggerScreenFlash('gold', 340);
        triggerShake(360, 'heavy');
        setActiveMultiplierBadge(replay.effectiveMultApplied);
        setFloatingChainBanner(`مضاعف ×${replay.effectiveMultApplied} = ${formatCompactNum(finalSpinWin)}`);
        setRoundWin(finalSpinWin);
        setWinBumpKey((k) => k + 1);
        await sleep(Math.round(1040 * tScale));
        if (!mountedRef.current) return;
        setGuardianCasting(false);
      }

      // 4. Scatter Check (from server replay)
      const triggeredFS = replay.freeSpinsTriggered > 0;
      const retriggeredFS = replay.freeSpinsRetriggered > 0;
      if (triggeredFS) {
        replay.scatters.forEach((s) => {
          if (workingBoard[s.col]?.[s.row]) workingBoard[s.col][s.row].isWinning = true;
        });
        setBoard(cloneBoard(workingBoard));
        audio?.playFanfare('fs_intro');
        vfxRef.current?.bigExplosionCenter('#FDE047');
        vfxRef.current?.coinFountain(26);
        triggerScreenFlash('gold', 420);
        triggerShake(440, 'epic');
      } else if (retriggeredFS) {
        replay.scatters.forEach((s) => {
          if (workingBoard[s.col]?.[s.row]) workingBoard[s.col][s.row].isWinning = true;
        });
        setBoard(cloneBoard(workingBoard));
        audio?.playFanfare('normal');
        vfxRef.current?.bigExplosionCenter('#C084FC');
        triggerScreenFlash('gold', 380);
        setFloatingChainBanner(`+${replay.freeSpinsRetriggered} دورات مجانية إضافية!`);
        await sleep(Math.round(800 * tScale));
        if (!mountedRef.current) return;
      }

      // Sync exact authoritative balance from server
      commitBalanceToParent(serverResp.balance);
      const totalPayoutToCredit = replay.roundWin;
      if (inFS) {
        fsPendingPayoutRef.current = serverResp.session.pendingPayout;
        const nextFsSum = fsTotalWinRef.current + totalPayoutToCredit;
        fsTotalWinRef.current = nextFsSum;
        setFsTotalWin(nextFsSum);
      } else if (replay.scatterWin > 0) {
        setRoundWin((prev) => prev + replay.scatterWin);
      }

      const winRatio = totalPayoutToCredit / Math.max(1, baseBet);
      if (!triggeredFS && winRatio >= 15) {
        const tier: CelebrationBanner['tier'] =
          winRatio >= 50 ? 'super' : winRatio >= 25 ? 'mega' : 'big';
        audio?.playFanfare(tier);
        vfxRef.current?.bigExplosionCenter(tier === 'super' ? '#FDE047' : tier === 'mega' ? '#FB7185' : '#4ADE80');
        vfxRef.current?.coinFountain(tier === 'super' ? 28 : tier === 'mega' ? 22 : 16);
        triggerScreenFlash('gold', 380);
        setCelebration({
          tier,
          amount: totalPayoutToCredit,
          subtitle: tier === 'super' ? 'فوز أسطوري!' : tier === 'mega' ? 'فوز ضخم!' : 'فوز كبير!',
        });
        await sleep(turbo ? 1200 : 1950);
        if (!mountedRef.current) return;
        setCelebration(null);
      }

      // 5. Free Spins Transition (strictly driven by server session state)
      if (triggeredFS) {
        setIsAutoSpin(false);
        isAutoSpinRef.current = false;
        setCelebration({
          tier: 'fs_intro',
          amount: replay.scatterWin,
          spinsAwarded: replay.freeSpinsTriggered,
          subtitle: `مبروك! ربحت ${replay.freeSpinsTriggered} دورة مجانية`,
        });
        await sleep(2200);
        if (!mountedRef.current) return;
        setCelebration(null);
        isFreeSpinsModeRef.current = true;
        setIsFreeSpinsMode(true);
        freeSpinsLeftRef.current = serverResp.session.remaining;
        setFreeSpinsLeft(serverResp.session.remaining);
        globalMultiplierRef.current = 0;
        setGlobalMultiplier(0);
        fsTotalWinRef.current = replay.scatterWin;
        fsPendingPayoutRef.current = 0;
        setFsTotalWin(replay.scatterWin);
        setRoundWin(replay.scatterWin);
        isBusyRef.current = false;
        setIsBusy(false);
        await sleep(260);
        if (!mountedRef.current) return;
        void runSpinCycle({ fromFreeSpin: true });
        return;
      }

      if (inFS) {
        freeSpinsLeftRef.current = serverResp.session.remaining;
        setFreeSpinsLeft(serverResp.session.remaining);
        if (!serverResp.fsFinished && serverResp.session.remaining > 0) {
          isBusyRef.current = false;
          setIsBusy(false);
          await sleep(turbo ? 240 : 480);
          if (!mountedRef.current) return;
          void runSpinCycle({ fromFreeSpin: true });
          return;
        } else {
          // Server already credited accumulated Free Spins payout atomically once!
          commitBalanceToParent(serverResp.balance);
          const summaryWin = fsTotalWinRef.current;
          const summaryMult = globalMultiplierRef.current;
          fsPendingPayoutRef.current = 0;
          audio?.playFanfare('fs_summary');
          vfxRef.current?.coinFountain(26);
          setCelebration({
            tier: 'fs_summary',
            amount: summaryWin,
            totalMult: summaryMult,
            subtitle: 'ملخص الدورات المجانية',
          });
          isFreeSpinsModeRef.current = false;
          setIsFreeSpinsMode(false);
          freeSpinsLeftRef.current = 0;
          setFreeSpinsLeft(0);
          isBusyRef.current = false;
          setIsBusy(false);
          await sleep(2800);
          if (!mountedRef.current) return;
          setCelebration(null);
          return;
        }
      }

      isBusyRef.current = false;
      setIsBusy(false);

      if (isAutoSpinRef.current && mountedRef.current) {
        await sleep(turbo ? 240 : 620);
        if (isAutoSpinRef.current && mountedRef.current && !isBusyRef.current) {
          void runSpinCycle();
        }
      }
    },
    [commitBalanceToParent, onOpenRecharge, showToast, sleep, triggerShake]
  );

  // Spin button pointer handlers (Tap = Spin, Long-press = Toggle Auto Spin!)
  const clearHoldTimers = useCallback(() => {
    if (holdTimerRef.current) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (holdIntervalRef.current) {
      window.clearInterval(holdIntervalRef.current);
      holdIntervalRef.current = null;
    }
    setHoldProgress(0);
  }, []);

  const handleSpinPointerDown = useCallback(() => {
    if (isFreeSpinsModeRef.current) return;
    if (isAutoSpinRef.current) return;
    holdTriggeredAutoRef.current = false;
    const startedAt = Date.now();
    holdIntervalRef.current = window.setInterval(() => {
      const pct = Math.min(100, ((Date.now() - startedAt) / 620) * 100);
      setHoldProgress(pct);
    }, 60);
    holdTimerRef.current = window.setTimeout(() => {
      holdTriggeredAutoRef.current = true;
      clearHoldTimers();
      isAutoSpinRef.current = true;
      setIsAutoSpin(true);
      audioRef.current?.playClick();
      if (!isBusyRef.current) {
        void runSpinCycle();
      }
    }, 640);
  }, [clearHoldTimers, runSpinCycle]);

  const handleSpinPointerUp = useCallback(() => {
    clearHoldTimers();
    if (isFreeSpinsModeRef.current) return;
    if (holdTriggeredAutoRef.current) {
      holdTriggeredAutoRef.current = false;
      return;
    }
    if (isAutoSpinRef.current) {
      isAutoSpinRef.current = false;
      setIsAutoSpin(false);
      audioRef.current?.playClick();
      return;
    }
    if (!isBusyRef.current) {
      void runSpinCycle();
    }
  }, [clearHoldTimers, runSpinCycle]);

  const changeBet = useCallback((delta: 1 | -1) => {
    if (isBusyRef.current || isFreeSpinsModeRef.current) return;
    audioRef.current?.playClick(delta > 0 ? 1.12 : 0.88);
    setBetAmount((prev) => {
      const idx = BET_STEPS.indexOf(prev);
      if (idx === -1) return DEFAULT_BET;
      const nextIdx = Math.max(0, Math.min(BET_STEPS.length - 1, idx + delta));
      return BET_STEPS[nextIdx];
    });
  }, []);

  const handleToggleAnte = useCallback(() => {
    if (isBusyRef.current || isFreeSpinsModeRef.current) return;
    const next = !anteBetRef.current;
    audioRef.current?.playAnteToggle(next);
    setAnteBet(next);
  }, []);

  const handleOpenBuyFeature = useCallback(() => {
    if (isBusyRef.current || isFreeSpinsModeRef.current) return;
    if (anteBetRef.current) {
      showToast('أوقف الرهان الإضافي أولاً لشراء المكافأة');
      return;
    }
    audioRef.current?.playClick();
    if (balanceRef.current < buyFeatureCost) {
      showToast('رصيدك غير كافٍ لشراء الدورات المجانية');
      onOpenRecharge?.();
      return;
    }
    setShowBuyConfirm(true);
  }, [buyFeatureCost, onOpenRecharge, showToast]);

  const confirmBuyFreeSpins = useCallback(() => {
    setShowBuyConfirm(false);
    audioRef.current?.playFanfare();
    void runSpinCycle({ buyBonus: true });
  }, [runSpinCycle]);

  const openInfo = useCallback((tab: SkyThroneInfoTab) => {
    setMenuOpen(false);
    setInfoTab(tab);
    setInfoOpen(true);
  }, []);

  return (
    <div
      dir={dir}
      className="fixed inset-x-0 bottom-0 z-[120] flex flex-col justify-end select-none"
      style={{ height: 'calc(min(76dvh, 780px) + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))', minHeight: 'calc(530px + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
    >
      {/* Scoped compositor-only cinema animations */}
      <style>{`
        @keyframes st-drop-out {
          0% { transform: translate3d(0, 0, 0) scale3d(1, 1, 1); opacity: 1; }
          100% { transform: translate3d(0, 290px, 0) scale3d(0.92, 1.04, 1); opacity: 0; }
        }
        @keyframes st-drop-in {
          0% { transform: translate3d(0, var(--st-from-y, -260px), 0) scale3d(0.94, 1.06, 1); opacity: 0.72; }
          70% { transform: translate3d(0, 4px, 0) scale3d(1.04, 0.955, 1); opacity: 1; }
          86% { transform: translate3d(0, -2px, 0) scale3d(0.99, 1.015, 1); opacity: 1; }
          100% { transform: translate3d(0, 0, 0) scale3d(1, 1, 1); opacity: 1; }
        }
        @keyframes st-win-pulse {
          0%, 100% { transform: translate3d(0, 0, 0) scale3d(1, 1, 1); }
          50% { transform: translate3d(0, -2px, 0) scale3d(1.09, 1.09, 1); }
        }
        @keyframes st-win-ring {
          0% { transform: scale3d(0.84, 0.84, 1) rotate(0deg); opacity: 0.45; }
          50% { transform: scale3d(1.06, 1.06, 1) rotate(90deg); opacity: 0.95; }
          100% { transform: scale3d(0.84, 0.84, 1) rotate(180deg); opacity: 0.45; }
        }
        @keyframes st-explode {
          0% { transform: scale3d(1.08, 1.08, 1); opacity: 1; }
          32% { transform: scale3d(1.26, 1.26, 1); opacity: 0.92; }
          100% { transform: scale3d(0.15, 0.15, 1); opacity: 0; }
        }
        @keyframes st-shake-light {
          0%, 100% { transform: translate3d(0, 0, 0) rotate(0deg); }
          20% { transform: translate3d(-1.6px, 1.4px, 0) rotate(-0.14deg); }
          44% { transform: translate3d(1.5px, -1.1px, 0) rotate(0.12deg); }
          68% { transform: translate3d(-0.8px, 0.7px, 0) rotate(-0.06deg); }
        }
        @keyframes st-shake-heavy {
          0%, 100% { transform: translate3d(0, 0, 0) rotate(0deg); }
          14% { transform: translate3d(-3.4px, 2.6px, 0) rotate(-0.34deg); }
          28% { transform: translate3d(3.1px, -2.2px, 0) rotate(0.3deg); }
          44% { transform: translate3d(-2.2px, 1.6px, 0) rotate(-0.18deg); }
          62% { transform: translate3d(1.5px, -1px, 0) rotate(0.12deg); }
          80% { transform: translate3d(-0.7px, 0.5px, 0) rotate(-0.05deg); }
        }
        @keyframes st-shake-epic {
          0%, 100% { transform: translate3d(0, 0, 0) rotate(0deg); }
          12% { transform: translate3d(-4.8px, 3.6px, 0) rotate(-0.48deg); }
          24% { transform: translate3d(4.4px, -3.2px, 0) rotate(0.42deg); }
          38% { transform: translate3d(-3.2px, 2.4px, 0) rotate(-0.28deg); }
          54% { transform: translate3d(2.3px, -1.7px, 0) rotate(0.19deg); }
          70% { transform: translate3d(-1.3px, 1px, 0) rotate(-0.1deg); }
          84% { transform: translate3d(0.6px, -0.4px, 0) rotate(0.04deg); }
        }
        @keyframes st-guardian-float {
          0%, 100% { transform: translate3d(0, 0px, 0); }
          50% { transform: translate3d(0, -4px, 0); }
        }
        @keyframes st-guardian-cast {
          0% { transform: scale3d(1, 1, 1) translate3d(0, 0, 0); }
          28% { transform: scale3d(1.11, 1.11, 1) translate3d(0, -5px, 0); }
          65% { transform: scale3d(1.06, 1.06, 1) translate3d(0, -2px, 0); }
          100% { transform: scale3d(1, 1, 1) translate3d(0, 0, 0); }
        }
        @keyframes st-flash-fade {
          0% { opacity: 0.36; }
          30% { opacity: 0.22; }
          100% { opacity: 0; }
        }
        @keyframes st-rim-surge {
          0%, 100% { opacity: 0.94; }
          50% { opacity: 1; }
        }
        @keyframes st-mult-slam {
          0% { transform: translate3d(-50%, -50%, 0) scale3d(2.2, 2.2, 1); opacity: 0; }
          30% { transform: translate3d(-50%, -50%, 0) scale3d(0.94, 0.94, 1); opacity: 1; }
          54% { transform: translate3d(-50%, -50%, 0) scale3d(1.05, 1.05, 1); opacity: 1; }
          100% { transform: translate3d(-50%, -50%, 0) scale3d(1, 1, 1); opacity: 1; }
        }
        @keyframes st-sun-rays {
          0% { transform: rotate3d(0, 0, 1, 0deg); }
          100% { transform: rotate3d(0, 0, 1, 360deg); }
        }
        @keyframes st-anticipation-pillar {
          0%, 100% { opacity: 0.35; }
          50% { opacity: 0.78; }
        }
        @keyframes st-celebrate-in {
          0% { transform: scale3d(0.76, 0.76, 1) translate3d(0, 12px, 0); opacity: 0; }
          64% { transform: scale3d(1.03, 1.03, 1) translate3d(0, 0, 0); opacity: 1; }
          100% { transform: scale3d(1, 1, 1) translate3d(0, 0, 0); opacity: 1; }
        }
        @keyframes st-win-pop {
          0% { transform: scale3d(1, 1, 1); }
          38% { transform: scale3d(1.22, 1.22, 1); }
          100% { transform: scale3d(1, 1, 1); }
        }
        @keyframes st-spin-orbit {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        .st-cell-exit { backface-visibility: hidden; -webkit-backface-visibility: hidden; animation: st-drop-out var(--st-exit-dur, 0.3s) cubic-bezier(0.55, 0.08, 0.68, 0.25) forwards; }
        .st-cell-drop { backface-visibility: hidden; -webkit-backface-visibility: hidden; animation: st-drop-in var(--st-drop-dur, 0.52s) cubic-bezier(0.22, 0.92, 0.34, 1) both; }
        .st-cell-win { backface-visibility: hidden; -webkit-backface-visibility: hidden; animation: st-win-pulse 0.52s ease-in-out infinite; }
        .st-win-ring-spin { backface-visibility: hidden; -webkit-backface-visibility: hidden; animation: st-win-ring 1.6s ease-in-out infinite; }
        .st-cell-explode { backface-visibility: hidden; -webkit-backface-visibility: hidden; animation: st-explode 0.34s cubic-bezier(0.4, 0, 0.2, 1) forwards; }
        .st-shake-light { animation: st-shake-light 0.24s cubic-bezier(0.22, 1, 0.36, 1); }
        .st-shake-heavy { animation: st-shake-heavy 0.34s cubic-bezier(0.22, 1, 0.36, 1); }
        .st-shake-epic { animation: st-shake-epic 0.44s cubic-bezier(0.22, 1, 0.36, 1); }
        .st-guardian-idle { animation: st-guardian-float 3.4s ease-in-out infinite; }
        .st-guardian-cast { animation: st-guardian-cast 0.68s cubic-bezier(0.22, 1, 0.36, 1) both; }
        .st-flash-overlay { animation: st-flash-fade 0.36s ease-out forwards; }
        .st-board-surge { animation: st-rim-surge 0.45s ease-in-out infinite; }
        .st-mult-slam { backface-visibility: hidden; -webkit-backface-visibility: hidden; animation: st-mult-slam 0.46s cubic-bezier(0.16, 1, 0.3, 1) both; }
        .st-sun-rays { animation: st-sun-rays 22s linear infinite; }
        .st-anticipation { animation: st-anticipation-pillar 0.55s ease-in-out infinite; }
        .st-celebrate-in { backface-visibility: hidden; -webkit-backface-visibility: hidden; animation: st-celebrate-in 0.4s cubic-bezier(0.22, 1, 0.36, 1) both; }
        .st-win-pop { animation: st-win-pop 0.36s cubic-bezier(0.22, 1, 0.36, 1); }
        .st-spin-orbit { animation: st-spin-orbit 1.1s linear infinite; }
      `}</style>

      {/* Main Sky Temple Frame */}
      <div className="game-layer-isolated relative w-full flex-1 min-h-0 rounded-t-[26px] overflow-hidden border-t-[3px] border-[#FEF08A] shadow-[0_-18px_50px_rgba(0,0,0,0.85),inset_0_2px_0_rgba(255,251,235,0.65)] flex flex-col bg-[#240B3B]">
        {/* Full-bleed Celestial Marble Temple Background */}
        <img
          src={SKY_THRONE_ASSETS.bg}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center"
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: isFreeSpinsMode
              ? 'linear-gradient(180deg, rgba(88,28,135,0.48) 0%, rgba(124,45,18,0.22) 48%, rgba(251,191,36,0.34) 100%)'
              : 'linear-gradient(180deg, rgba(67,20,104,0.32) 0%, rgba(28,8,52,0.12) 48%, rgba(245,158,11,0.28) 100%)',
          }}
        />

        {/* Cinematic Atmospheric Sky / Temple Illumination Flash */}
        {screenFlash && (
          <div
            className="pointer-events-none absolute inset-0 z-[45] st-flash-overlay"
            style={{
              background:
                screenFlash === 'lightning'
                  ? 'radial-gradient(ellipse 90% 60% at 50% 8%, rgba(224,242,254,0.88) 0%, rgba(125,211,252,0.34) 42%, rgba(56,189,248,0.08) 72%, transparent 100%)'
                  : screenFlash === 'gold'
                  ? 'radial-gradient(ellipse 85% 65% at 50% 42%, rgba(254,249,195,0.62) 0%, rgba(250,204,21,0.22) 50%, transparent 86%)'
                  : 'radial-gradient(circle at 50% 48%, rgba(254,240,138,0.28) 0%, transparent 68%)',
            }}
          />
        )}

        {/* COMPACT HERO HEADER (Guardian + Back/Menu + Subtitle merged like reference screenshot so the 6x5 board gets MAXIMUM height!) */}
        <div className="relative z-30 shrink-0 h-[76px] flex flex-col justify-between px-2.5 pt-2 pb-[3px]">
          {/* Centered Lion Guardian behind subtitle & strictly above board */}
          <div
            className="pointer-events-none absolute left-1/2 -translate-x-1/2 top-0 -z-10 flex flex-col items-center overflow-hidden"
            style={{ width: '164px', height: '90px' }}
          >
          <div
            className={`relative w-full h-full flex items-start justify-center ${
              guardianCasting ? 'st-guardian-cast' : isPerformanceMode ? '' : 'st-guardian-idle'
            }`}
          >
            {guardianCasting && (
              <>
                <div
                  className="absolute inset-0 st-sun-rays opacity-65"
                  style={{
                    background:
                      'repeating-conic-gradient(from 0deg, rgba(253,224,71,0.52) 0deg 10deg, transparent 10deg 30deg)',
                    WebkitMaskImage: 'radial-gradient(circle, #000 18%, transparent 68%)',
                    maskImage: 'radial-gradient(circle, #000 18%, transparent 68%)',
                  }}
                />
                <div
                  className="absolute inset-x-2 -top-2 bottom-1 rounded-full"
                  style={{
                    background:
                      'radial-gradient(circle, rgba(255,255,255,0.78) 0%, rgba(253,224,71,0.48) 38%, rgba(250,204,21,0) 72%)',
                  }}
                />
              </>
            )}
              <img
                src={SKY_THRONE_ASSETS.guardian}
                alt="حارس عرش السماء"
                decoding="async"
                className="relative w-[108px] h-[108px] object-contain object-top"
                style={{
                  WebkitMaskImage: 'linear-gradient(to bottom, #000 58%, transparent 94%)',
                  maskImage: 'linear-gradient(to bottom, #000 58%, transparent 94%)',
                }}
              />
            </div>
          </div>

          {/* Top Bar Controls Row */}
          <div className="relative z-10 flex items-start justify-between">
          {/* Right/Start: Sculpted Gold Back Button */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                audioRef.current?.playClick();
                onClose();
              }}
              aria-label="العودة"
              className="w-9 h-9 rounded-xl border-2 border-[#FEF08A] bg-gradient-to-b from-[#FDE047] via-[#F59E0B] to-[#B45309] shadow-[0_3px_0_#78350F,0_6px_14px_rgba(0,0,0,0.48),inset_0_1.5px_0_rgba(255,255,255,0.8)] flex items-center justify-center text-[#451A03] active:translate-y-[1.5px] transition-all cursor-pointer"
            >
              <ChevronRight size={20} strokeWidth={3} />
            </button>
          </div>

          {/* Left/End: Sculpted Gold Rules & Menu Buttons */}
          <div className="relative flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                audioRef.current?.playClick();
                openInfo('paytable');
              }}
              aria-label="قواعد اللعبة"
              className="w-9 h-9 rounded-xl border border-[#FDE047]/65 bg-[#23093A]/85 shadow-[0_4px_12px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.16)] flex items-center justify-center text-[#FDE047] hover:bg-[#341154] active:scale-95 transition-all cursor-pointer"
            >
              <HelpCircle size={17} strokeWidth={2.5} />
            </button>

            <button
              type="button"
              onClick={() => {
                audioRef.current?.playClick();
                setMenuOpen((p) => !p);
              }}
              aria-label="القائمة"
              className="w-9 h-9 rounded-xl border-2 border-[#FEF08A] bg-gradient-to-b from-[#FDE047] via-[#F59E0B] to-[#B45309] shadow-[0_3px_0_#78350F,0_6px_14px_rgba(0,0,0,0.48),inset_0_1.5px_0_rgba(255,255,255,0.8)] flex items-center justify-center text-[#451A03] active:translate-y-[1.5px] transition-all cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="currentColor" aria-hidden="true">
                <rect x="3" y="3" width="7.5" height="7.5" rx="2" />
                <rect x="13.5" y="3" width="7.5" height="7.5" rx="2" />
                <rect x="3" y="13.5" width="7.5" height="7.5" rx="2" />
                <rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2" />
              </svg>
            </button>

            {menuOpen && (
              <div
                dir="rtl"
                className="absolute top-11 left-0 w-44 rounded-2xl border-2 border-[#FDE047]/80 bg-[#210938]/98 shadow-[0_18px_40px_rgba(0,0,0,0.88)] overflow-hidden z-50"
              >
                <button
                  type="button"
                  onClick={() => setSfxEnabled((s) => !s)}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 border-b border-amber-300/20 text-[12.5px] font-black text-amber-50 hover:bg-white/10 cursor-pointer"
                >
                  <span>الصوت</span>
                  {sfxEnabled ? <Volume2 size={15} className="text-emerald-300" /> : <VolumeX size={15} className="text-rose-300" />}
                </button>
                <button
                  type="button"
                  onClick={() => openInfo('paytable')}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 border-b border-amber-300/20 text-[12.5px] font-bold text-amber-50 hover:bg-white/10 cursor-pointer"
                >
                  <span>المدفوعات</span>
                  <Trophy size={14} className="text-amber-300" />
                </button>
                <button
                  type="button"
                  onClick={() => openInfo('probabilities')}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 border-b border-amber-300/20 text-[12.5px] font-bold text-amber-50 hover:bg-white/10 cursor-pointer"
                >
                  <span>المضاعفات</span>
                  <span className="text-[14px] font-black text-amber-300 leading-none">%</span>
                </button>
                <button
                  type="button"
                  onClick={() => openInfo('rules')}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 border-b border-amber-300/20 text-[12.5px] font-bold text-amber-50 hover:bg-white/10 cursor-pointer"
                >
                  <span>كيفية اللعب</span>
                  <HelpCircle size={14} className="text-purple-200" />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 text-[12.5px] font-black text-rose-200 hover:bg-rose-500/20 cursor-pointer"
                >
                  <span>خروج</span>
                  <LogOut size={14} />
                </button>
              </div>
            )}
          </div>
        </div>

          {/* Subtitle / Free Spins Status Ribbon sitting crisply right above the gold frame */}
          <div className="relative z-10 flex items-center justify-center pointer-events-none">
            {isFreeSpinsMode ? (
              <div className="flex items-center gap-2.5 px-3.5 py-[2px] rounded-full bg-gradient-to-r from-[#3B0764]/95 via-[#6B21A8]/95 to-[#3B0764]/95 border border-[#FDE047] shadow-[0_3px_10px_rgba(0,0,0,0.7)]">
                <span className="text-[10.5px] font-black text-[#FEF08A]">
                  دورات مجانية متبقية: <span className="tabular-nums text-white text-[12px]">{freeSpinsLeft}</span>
                </span>
                <span className="text-amber-300/60">|</span>
                <span className="text-[10.5px] font-black text-emerald-300">
                  المضاعف الكلي: <span dir="ltr" className="tabular-nums text-[#FDE047] text-[12px]">x{Math.max(1, globalMultiplier)}</span>
                </span>
              </div>
            ) : (
              <p
                className="text-[12.5px] sm:text-[13.5px] font-black text-[#FFFBEB] tracking-tight text-center leading-tight"
                style={{
                  textShadow:
                    '0 1px 0 #1C0430, 0 -1px 0 #1C0430, 1px 0 0 #1C0430, -1px 0 0 #1C0430, 0 2px 6px rgba(0,0,0,0.95)',
                }}
              >
                تمنح الرموز أرباحاً في أي مكان على الشاشة
              </p>
            )}
          </div>
        </div>

        {/* Floating Chain Win Ticker */}
        {floatingChainBanner && (
          <div className="pointer-events-none absolute top-[102px] left-1/2 -translate-x-1/2 z-50 px-3.5 py-1 rounded-full bg-gradient-to-r from-[#581C87]/95 via-[#7E22CE]/95 to-[#581C87]/95 border border-[#FDE047] text-[12px] font-black text-[#FEF08A] shadow-[0_6px_20px_rgba(0,0,0,0.65)] whitespace-nowrap tabular-nums">
            {floatingChainBanner}
          </div>
        )}

        {/* Active Multiplier Slam Royal Medallion */}
        {activeMultiplierBadge !== null && (
          <div
            key={activeMultiplierBadge}
            className="pointer-events-none absolute top-[41%] left-1/2 z-[52] p-[2.5px] rounded-2xl shadow-[0_16px_44px_rgba(0,0,0,0.88),0_0_46px_rgba(245,158,11,0.75)] st-mult-slam"
            style={{
              background:
                'linear-gradient(155deg, #FFFBEB 0%, #FDE047 26%, #B45309 62%, #FEF08A 100%)',
            }}
          >
            <div
              className="px-6 py-2 rounded-[13.5px] shadow-[inset_0_2px_10px_rgba(0,0,0,0.72)]"
              style={{
                background: 'linear-gradient(180deg, #3B0764 0%, #1C0430 100%)',
              }}
            >
              <span
                dir="ltr"
                className="text-[36px] font-black tabular-nums leading-none bg-gradient-to-b from-white via-[#FEF08A] to-[#F59E0B] bg-clip-text text-transparent"
                style={{ filter: 'drop-shadow(0 2px 6px rgba(0,0,0,0.8))' }}
              >
                ×{activeMultiplierBadge}
              </span>
            </div>
          </div>
        )}

        {/* COMPACT 6x5 BOARD WRAPPED IN SCULPTED 24K GOLD FRAME — leaves lifted room for bottom buttons */}
        <div
          dir="ltr"
          className="relative z-20 flex-1 min-h-0 px-3 pt-1 pb-2 flex items-center justify-center"
          onClick={() => menuOpen && setMenuOpen(false)}
        >
          <div
            className={`relative w-full h-full min-h-0 min-w-0 max-w-[392px] max-h-[346px] sm:max-h-[382px] rounded-[8px] p-[4px] shadow-[0_14px_34px_rgba(0,0,0,0.82),0_0_28px_rgba(250,204,21,0.24)] ${
              shakeKind === 'epic'
                ? 'st-shake-epic'
                : shakeKind === 'heavy'
                ? 'st-shake-heavy'
                : shakeKind === 'light'
                ? 'st-shake-light'
                : ''
            } ${boardSurge ? 'st-board-surge' : ''}`}
            style={{
              background:
                'linear-gradient(145deg, #FFFBEB 0%, #FDE047 16%, #D97706 38%, #FEF08A 54%, #92400E 78%, #FACC15 100%)',
            }}
          >
            {/* Deep Twilight Plum Grid Surface (strictly locked 6x5 filling 100% of inner frame!) */}
            <div
              className="absolute inset-[4px] rounded-[4px] overflow-hidden grid bg-gradient-to-b from-[#3A164F]/95 via-[#2A0E3D]/97 to-[#170626]/98 shadow-[inset_0_0_16px_rgba(0,0,0,0.88)]"
              style={{
                gridTemplateColumns: 'repeat(6, minmax(0, 1fr))',
                gridTemplateRows: 'minmax(0, 1fr)',
              }}
            >
              {board.map((col, colIdx) => (
                <div
                  key={`col-${colIdx}`}
                  className={`grid h-full w-full min-h-0 min-w-0 overflow-hidden relative ${
                    colIdx < GRID_COLS - 1 ? 'border-r border-[#FACC15]/28' : ''
                  }`}
                  style={{
                    gridTemplateRows: 'repeat(5, minmax(0, 1fr))',
                  }}
                >
                  {anticipationFromCol !== -1 && colIdx >= anticipationFromCol && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 z-10 st-anticipation"
                      style={{
                        background:
                          'linear-gradient(180deg, rgba(253,224,71,0.52) 0%, rgba(250,204,21,0.16) 50%, rgba(253,224,71,0.52) 100%)',
                        boxShadow: 'inset 0 0 18px rgba(253,224,71,0.85)',
                      }}
                    />
                  )}
                  {col.map((cell, rowIdx) => {
                    const isOrb = cell.symbol === 'orb';
                    const isScatter = cell.symbol === 'scatter';
                    const orbTier: OrbTier = cell.orbTier || 'green';
                    const dropOffsetPx = -Math.round((cell.dropRows || 0) * 62);
                    const cellAnimClass = cell.isExiting
                      ? 'st-cell-exit'
                      : cell.isExploding
                      ? 'st-cell-explode'
                      : cell.isWinning
                      ? 'st-cell-win'
                      : cell.isNew || (cell.dropRows && cell.dropRows > 0)
                      ? 'st-cell-drop'
                      : '';
                    const speedMult = isTurbo ? 0.48 : 1;

                    return (
                      <div
                        key={cell.uid}
                        className="relative w-full h-full min-h-0 min-w-0"
                      >
                        {cell.isWinning && !cell.isExploding && (
                          <>
                            <div
                              aria-hidden="true"
                              className="pointer-events-none absolute -inset-[2px] rounded-xl"
                              style={{
                                background:
                                  'radial-gradient(circle, rgba(254,240,138,0.68) 0%, rgba(245,158,11,0.28) 48%, transparent 74%)',
                              }}
                            />
                            <div
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-[2px] rounded-[10px] border border-[#FEF08A]/75 shadow-[inset_0_0_10px_rgba(253,224,71,0.6)] st-win-ring-spin"
                            />
                          </>
                        )}
                        <div
                          className={`absolute inset-0 flex items-center justify-center p-[3px] ${cellAnimClass}`}
                          style={
                            cell.isExiting
                              ? ({
                                  '--st-exit-dur': `${Math.round(300 * speedMult)}ms`,
                                  animationDelay: `${Math.round((colIdx * 36 + (GRID_ROWS - rowIdx) * 14) * speedMult)}ms`,
                                } as React.CSSProperties)
                              : cell.isNew || (cell.dropRows && cell.dropRows > 0)
                              ? ({
                                  '--st-from-y': `${dropOffsetPx}px`,
                                  '--st-drop-dur': `${Math.round(520 * speedMult)}ms`,
                                  animationDelay: `${Math.round((colIdx * 92 + (GRID_ROWS - rowIdx) * 28) * speedMult)}ms`,
                                } as React.CSSProperties)
                              : undefined
                          }
                        >
                          {isScatter ? (
                            <img
                              src={SKY_THRONE_ASSETS.scatter}
                              alt="تشتت"
                              decoding="async"
                              className="max-w-[82%] max-h-[82%] w-[82%] h-[82%] object-contain"
                            />
                          ) : isOrb ? (
                            <div
                              className="relative w-[84%] h-[84%] flex items-center justify-center"
                            >
                              <img
                                src={SKY_THRONE_ASSETS.orbs[orbTier]}
                                alt={`مضاعف ${cell.orbValue}x`}
                                decoding="async"
                                className="max-w-full max-h-full w-full h-full object-contain"
                              />
                              <span
                                dir="ltr"
                                className="absolute text-[10.5px] sm:text-[12px] font-black tabular-nums leading-none"
                                style={{
                                  color: getOrbColorCss(orbTier),
                                  textShadow: ORB_TEXT_SHADOW,
                                }}
                              >
                                {cell.orbValue}x
                              </span>
                            </div>
                          ) : (
                            <img
                              src={SYMBOL_MAP[cell.symbol].sprite}
                              alt={SYMBOL_MAP[cell.symbol].nameAr}
                              decoding="async"
                              className="max-w-[82%] max-h-[82%] w-[82%] h-[82%] object-contain"
                            />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>

            {/* Razor-Slim Flared Sculpted 24K Gold Greek Acanthus Corner Spikes */}
            {(
              [
                { cls: '-top-[8px] -left-[8px]', flip: '' },
                { cls: '-top-[8px] -right-[8px]', flip: 'scaleX(-1)' },
                { cls: '-bottom-[8px] -left-[8px]', flip: 'scaleY(-1)' },
                { cls: '-bottom-[8px] -right-[8px]', flip: 'scale(-1, -1)' },
              ] as const
            ).map((c, idx) => (
              <svg
                key={idx}
                viewBox="0 0 64 64"
                aria-hidden="true"
                className={`pointer-events-none absolute ${c.cls} w-[36px] h-[36px] z-[26]`}
                style={c.flip ? { transform: c.flip } : undefined}
              >
                <defs>
                  <linearGradient id={`stCornerG${idx}`} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#FFFBEB" />
                    <stop offset="28%" stopColor="#FDE047" />
                    <stop offset="68%" stopColor="#D97706" />
                    <stop offset="100%" stopColor="#78350F" />
                  </linearGradient>
                </defs>
                {/* Flared upper & side acanthus wings hugging the outer gold border */}
                <path
                  d="M2 2 L38 2 C30 5 26 9 24 14 L52 10 C42 15 32 18 22 20 L18 52 C16 36 14 26 10 20 L2 38 Z"
                  fill={`url(#stCornerG${idx})`}
                  stroke="#5C2604"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
                {/* Crisp carved inner scroll highlight */}
                <path
                  d="M7 7 L28 7 C20 10 15 15 13 21 L7 29 Z"
                  fill="#FEF9C3"
                  opacity="0.72"
                />
                <circle cx="11" cy="11" r="3.4" fill="#FFFBEB" stroke="#92400E" strokeWidth="1.2" />
              </svg>
            ))}

            {/* Subtle top & bottom center 24K gold diamond clasps */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-[4px] left-1/2 -translate-x-1/2 w-[16px] h-[9px] rounded-[2px] rotate-45 z-[26] bg-gradient-to-br from-[#FFFBEB] via-[#FDE047] to-[#B45309] border border-[#78350F] shadow"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-[4px] left-1/2 -translate-x-1/2 w-[16px] h-[9px] rounded-[2px] rotate-45 z-[26] bg-gradient-to-br from-[#FFFBEB] via-[#FDE047] to-[#B45309] border border-[#78350F] shadow"
            />

            {/* 60fps Canvas VFX Layer (lightning bolts, shattering shards, shockwaves, orb comets, win popups) */}
            <SkyThroneVfxCanvas
              ref={vfxRef}
              isPerformanceMode={isPerformanceMode}
              isFreeSpins={isFreeSpinsMode}
            />
          </div>
        </div>

        {/* GATES OF OLYMPUS SCULPTED PODIUM & CONTROL CONSOLE */}
        <div className="relative z-20 shrink-0 flex flex-col justify-end">
          {/* 1. WINGED 24K GOLD OLYMPUS WIN CREST (banner_win.webp) BRIDGING BOARD & CONSOLE */}
          <div className="relative z-30 -mt-3 -mb-2 flex items-center justify-center pointer-events-none select-none px-3">
            <div className="relative w-[244px] sm:w-[264px] h-[64px] sm:h-[68px] flex items-center justify-center">
              <img
                src={SKY_THRONE_ASSETS.bannerWin}
                alt=""
                aria-hidden="true"
                draggable={false}
                decoding="async"
                className="w-full h-full object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.85)]"
              />
              {/* Crisp Win Readout nested inside central plum velvet shield */}
              <div className="absolute inset-x-[23%] top-[24%] bottom-[17%] flex flex-col items-center justify-center leading-none">
                <span className="text-[8px] font-black text-[#FDE68A]/90 tracking-tight leading-none mb-[2px] [text-shadow:0_1px_2px_rgba(0,0,0,0.95)]">
                  {roundWin > 0 ? 'إجمالي الفوز' : 'الفوز'}
                </span>
                <div className="flex items-center justify-center gap-1">
                  <CoinEmblem3D className="w-[13px] h-[13px] shrink-0" />
                  <span
                    key={winBumpKey}
                    dir="ltr"
                    className={`text-[14.5px] sm:text-[15.5px] font-black tabular-nums leading-none ${
                      roundWin > 0
                        ? 'bg-gradient-to-b from-white via-[#FEF08A] to-[#F59E0B] bg-clip-text text-transparent st-win-pop'
                        : 'text-[#FFFBEB]'
                    }`}
                    style={roundWin > 0 ? undefined : { textShadow: '0 1.5px 3px rgba(0,0,0,0.95)' }}
                  >
                    {formatExactNum(roundWin)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* 2. SCULPTED 3-COLUMN OLYMPUS GOLD-BEVELED FEATURE PEDESTALS */}
          <div className="relative z-20 grid grid-cols-3 gap-2 px-2.5 pt-1 pb-1.5 max-w-[432px] w-full mx-auto">
            {/* LEFT: Global Multiplier (Free Spins) / Live Tumble Log */}
            <div
              className="relative rounded-xl p-[2.5px] border border-[#FFFBEB]/80 border-b-[3px] border-b-[#5C2604] shadow-[0_5px_14px_rgba(0,0,0,0.72),inset_0_1px_0_rgba(255,255,255,0.75)] overflow-hidden"
              style={{
                background:
                  'linear-gradient(160deg, #FFFBEB 0%, #FDE047 26%, #D97706 65%, #78350F 100%)',
              }}
            >
              <div
                className="relative h-[48px] rounded-[9px] px-1.5 py-1 flex flex-col items-center justify-center overflow-hidden shadow-[inset_0_2px_8px_rgba(0,0,0,0.88)]"
                style={{
                  background: 'linear-gradient(180deg, #320F54 0%, #1B0630 58%, #0E021B 100%)',
                }}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-[1.5px] inset-x-2 h-[30%] rounded-full bg-gradient-to-b from-white/22 to-transparent"
                />
                {isFreeSpinsMode ? (
                  <>
                    <span className="relative z-10 text-[9px] font-black text-[#FDE68A] leading-none">
                      المضاعف الكلي
                    </span>
                    <span
                      dir="ltr"
                      className="relative z-10 text-[18px] font-black tabular-nums leading-tight mt-0.5 bg-gradient-to-b from-white via-[#FDE047] to-[#F59E0B] bg-clip-text text-transparent"
                    >
                      x{Math.max(1, globalMultiplier)}
                    </span>
                  </>
                ) : winLog.length > 0 ? (
                  <div className="relative z-10 w-full space-y-1 overflow-hidden">
                    {winLog.slice(0, 2).map((entry) => (
                      <div
                        key={entry.id}
                        className="flex items-center justify-between text-[9px] font-black text-amber-50 leading-none"
                      >
                        <div className="flex items-center gap-0.5">
                          <img
                            src={SYMBOL_MAP[entry.symbol].sprite}
                            alt=""
                            className="w-3.5 h-3.5 object-contain"
                          />
                          <span className="tabular-nums text-amber-200">{entry.count}</span>
                        </div>
                        <span className="tabular-nums text-[#FDE047]">{formatCompactNum(entry.amount)}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="relative z-10 flex flex-col items-center justify-center leading-none gap-0.5">
                    <Sparkles size={13} className="text-[#FDE047]" />
                    <span className="text-[9.5px] font-black text-[#FEF3C7]">سجل التتابع</span>
                  </div>
                )}
              </div>
            </div>

            {/* CENTER: Ante Bet (+25% / فرصة ×2) Carved Gold-Emerald Switch Tablet */}
            <button
              type="button"
              onClick={handleToggleAnte}
              disabled={isBusy || isFreeSpinsMode}
              className={`relative rounded-xl p-[2.5px] border border-b-[3px] shadow-[0_5px_14px_rgba(0,0,0,0.72),inset_0_1px_0_rgba(255,255,255,0.75)] transition-transform cursor-pointer active:translate-y-[1.5px] disabled:opacity-65 overflow-hidden ${
                anteBet
                  ? 'border-[#DCFCE7] border-b-[#14532D]'
                  : 'border-[#FFFBEB]/80 border-b-[#5C2604]'
              }`}
              style={{
                background: anteBet
                  ? 'linear-gradient(155deg, #ECFCCB 0%, #22C55E 42%, #FDE047 100%)'
                  : 'linear-gradient(160deg, #FFFBEB 0%, #FDE047 26%, #D97706 65%, #78350F 100%)',
              }}
            >
              <div
                className="relative h-[48px] rounded-[9px] px-1.5 py-[3px] flex flex-col items-center justify-center gap-[3px] overflow-hidden shadow-[inset_0_2px_7px_rgba(0,0,0,0.72)]"
                style={{
                  background: anteBet
                    ? 'linear-gradient(180deg, #166534 0%, #0D3B1E 58%, #051F0F 100%)'
                    : 'linear-gradient(180deg, #4B230B 0%, #2B1205 60%, #170802 100%)',
                }}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-[1.5px] inset-x-2 h-[30%] rounded-full bg-gradient-to-b from-white/25 to-transparent"
                />
                <div className="relative z-10 flex items-center gap-1 leading-none">
                  <span className="text-[9px] font-black text-[#FEF08A]">فرصة ×2</span>
                  <span className="text-[#FDE047]/60">·</span>
                  <span dir="ltr" className="text-[9.5px] font-black tabular-nums text-white">
                    {formatCompactNum(effectiveSpinCost)}
                  </span>
                </div>
                <div
                  dir="ltr"
                  className={`relative z-10 w-[56px] h-[16px] rounded-full p-[2px] flex items-center transition-colors shadow-[inset_0_2px_4px_rgba(0,0,0,0.8)] ${
                    anteBet
                      ? 'bg-gradient-to-r from-[#14532D] to-[#16A34A] border border-[#86EFAC]/75'
                      : 'bg-[#210D05] border border-[#F59E0B]/60'
                  }`}
                >
                  <span
                    className={`absolute top-[2px] w-[10px] h-[10px] rounded-full shadow-[0_1px_3px_rgba(0,0,0,0.7)] transition-transform duration-200 ${
                      anteBet
                        ? 'translate-x-[40px] bg-gradient-to-b from-white to-[#BBF7D0]'
                        : 'translate-x-[2px] bg-gradient-to-b from-[#FEF3C7] to-[#D97706]'
                    }`}
                  />
                  <span
                    className={`w-full text-[7.5px] font-black tracking-wide leading-none ${
                      anteBet ? 'text-left pl-1.5 text-[#ECFDF5]' : 'text-right pr-1.5 text-[#FEF08A]/85'
                    }`}
                  >
                    {anteBet ? 'ON' : 'OFF'}
                  </span>
                </div>
              </div>
            </button>

            {/* RIGHT: Buy Free Spins (100x) Carved Gold & Royal Sapphire-Amethyst Tablet */}
            <button
              type="button"
              onClick={handleOpenBuyFeature}
              disabled={isBusy || isFreeSpinsMode || anteBet}
              className={`relative rounded-xl p-[2.5px] border border-[#FFFBEB]/85 border-b-[3px] border-b-[#5C2604] shadow-[0_5px_14px_rgba(0,0,0,0.72),inset_0_1px_0_rgba(255,255,255,0.78)] transition-transform cursor-pointer active:translate-y-[1.5px] disabled:cursor-not-allowed overflow-hidden ${
                anteBet ? 'opacity-45 grayscale-[0.5]' : 'disabled:opacity-60'
              }`}
              style={{
                background:
                  'linear-gradient(160deg, #FFFBEB 0%, #FDE047 26%, #D97706 65%, #78350F 100%)',
              }}
            >
              <div
                className="relative h-[48px] rounded-[9px] px-1.5 py-1 flex flex-col items-center justify-center overflow-hidden shadow-[inset_0_2px_8px_rgba(0,0,0,0.72)]"
                style={{
                  background: 'linear-gradient(180deg, #6D28D9 0%, #3B0764 56%, #1D0438 100%)',
                }}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-[1.5px] inset-x-2 h-[32%] rounded-full bg-gradient-to-b from-white/30 to-transparent"
                />
                <span className="relative z-10 text-[9px] font-black text-[#FFFBEB] leading-tight text-center whitespace-nowrap [text-shadow:0_1px_2px_rgba(0,0,0,0.8)]">
                  شراء المكافأة
                </span>
                <div className="relative z-10 flex items-center justify-center gap-0.5 mt-0.5">
                  <CoinEmblem3D className="w-3 h-3 shrink-0" />
                  <span
                    dir="ltr"
                    className="text-[12.5px] font-black tabular-nums leading-none bg-gradient-to-b from-[#FFFBEB] via-[#FDE047] to-[#F59E0B] bg-clip-text text-transparent"
                  >
                    {formatCompactNum(buyFeatureCost)}
                  </span>
                </div>
              </div>
            </button>
          </div>

          {/* 3. SCULPTED 24K GOLD & ROYAL MARBLE OLYMPUS CONTROL CONSOLE DECK */}
          <div
            dir="ltr"
            className="relative z-20 px-2 sm:px-3 pt-2 pb-2.5 border-t-[2.5px] border-[#FDE047] rounded-t-[20px] shadow-[0_-8px_28px_rgba(245,158,11,0.28),inset_0_2px_0_rgba(255,255,255,0.34)] flex flex-col gap-1.5"
            style={{
              background: isFreeSpinsMode
                ? 'linear-gradient(180deg, #4A1278 0%, #2B084D 44%, #150328 84%, #0B0117 100%)'
                : 'linear-gradient(180deg, #350F5D 0%, #20073B 42%, #110323 84%, #080112 100%)',
            }}
          >
            {/* Subtle Engraved Top Gold Specular Rail */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-4 top-[1px] h-[1px]"
              style={{
                background:
                  'linear-gradient(90deg, transparent 0%, rgba(254,249,195,0.75) 50%, transparent 100%)',
              }}
            />

            <div className="flex items-center justify-between gap-1.5 max-w-[434px] w-full mx-auto">
              {/* 1. LEFT: Balance Gold-Socket Medallion + Capsule (Matching SlotsSpinGame Luxury Hardware) */}
              <button
                type="button"
                onClick={() => onOpenRecharge?.()}
                title="الرصيد - اضغط للشحن"
                className="relative flex flex-col items-center shrink-0 cursor-pointer active:scale-95 transition-transform group"
              >
                <div className="relative w-[38px] h-[38px] rounded-full p-[2.5px] bg-gradient-to-b from-[#FFFBEB] via-[#F59E0B] to-[#78350F] shadow-[0_3px_8px_rgba(0,0,0,0.8),inset_0_1px_2px_rgba(255,255,255,0.85)] -mb-1.5 z-10">
                  <div className="w-full h-full rounded-full p-[2px] bg-gradient-to-b from-[#3B0764] to-[#120329] flex items-center justify-center">
                    <CoinEmblem3D className="w-full h-full group-hover:scale-105 transition-transform" />
                  </div>
                  <span
                    aria-hidden="true"
                    className="absolute -top-0.5 -right-1 w-3.5 h-3.5 rounded-full bg-gradient-to-b from-[#FEF08A] to-[#B45309] border border-[#451A03] text-[#2B0C02] text-[9px] font-black flex items-center justify-center shadow"
                  >
                    +
                  </span>
                </div>
                <div className="min-w-[66px] px-2 py-[2.5px] rounded-full bg-[#09021C]/95 border border-[#FACC15]/60 text-center shadow-[inset_0_2px_5px_rgba(0,0,0,0.92),0_2px_6px_rgba(0,0,0,0.5)]">
                  <span className="text-[10.5px] font-black text-[#FEF08A] tabular-nums whitespace-nowrap">
                    {formatCompactNum(balance)}
                  </span>
                </div>
              </button>

              {/* 2. CENTER-LEFT: Sculpted 24K Gold Glossy Bet Stepper: [ - ] [ Bet Plaque ] [ + ] */}
              <div className="flex items-center shrink-0">
                {/* Minus Sculpted 24K Gold Key */}
                <button
                  type="button"
                  onClick={() => changeBet(-1)}
                  disabled={isBusy || isFreeSpinsMode || betAmount <= BET_STEPS[0]}
                  aria-label="تقليل الرهان"
                  className="relative z-10 w-[36px] h-[38px] rounded-[11px] border-[2px] border-[#FEF9C3] ring-2 ring-inset ring-[#92400E]/45 shadow-[0_3px_0_#78350F,0_5px_12px_rgba(0,0,0,0.72),inset_0_2px_2px_rgba(255,255,255,0.85)] active:translate-y-[2px] disabled:opacity-45 transition-all cursor-pointer flex items-center justify-center overflow-hidden shrink-0"
                  style={{
                    background:
                      'linear-gradient(180deg, #FFFBEB 0%, #FDE047 26%, #F59E0B 64%, #D97706 90%, #92400E 100%)',
                  }}
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-[2px] inset-x-1 h-[36%] rounded-t-[7px] bg-gradient-to-b from-white/75 to-white/10"
                  />
                  <span className="relative z-10 w-[14px] h-[4px] rounded-full bg-[#451A03] shadow-[0_1px_0_rgba(255,255,255,0.55)]" />
                </button>

                {/* Recessed Bet Plaque */}
                <div
                  className="-mx-1 px-2.5 h-[40px] min-w-[70px] border-y-2 border-[#FACC15]/80 flex flex-col items-center justify-center leading-none shadow-[inset_0_3px_8px_rgba(0,0,0,0.92)] z-0"
                  style={{
                    background: 'linear-gradient(180deg, #120326 0%, #240942 100%)',
                  }}
                >
                  <span className="text-[7.5px] font-black text-[#FDE68A]/85 leading-none mb-[2px]">
                    الرهان
                  </span>
                  <div className="flex items-center gap-0.5">
                    <CoinEmblem3D className="w-3 h-3 shrink-0" />
                    <span className="text-[11px] sm:text-[11.5px] font-black text-white tabular-nums leading-none whitespace-nowrap">
                      {betAmount >= 100000 ? formatCompactNum(betAmount) : formatExactNum(betAmount)}
                    </span>
                  </div>
                </div>

                {/* Plus Sculpted 24K Gold Key */}
                <button
                  type="button"
                  onClick={() => changeBet(1)}
                  disabled={isBusy || isFreeSpinsMode || betAmount >= BET_STEPS[BET_STEPS.length - 1]}
                  aria-label="زيادة الرهان"
                  className="relative z-10 w-[36px] h-[38px] rounded-[11px] border-[2px] border-[#FEF9C3] ring-2 ring-inset ring-[#92400E]/45 shadow-[0_3px_0_#78350F,0_5px_12px_rgba(0,0,0,0.72),inset_0_2px_2px_rgba(255,255,255,0.85)] active:translate-y-[2px] disabled:opacity-45 transition-all cursor-pointer flex items-center justify-center overflow-hidden shrink-0"
                  style={{
                    background:
                      'linear-gradient(180deg, #FFFBEB 0%, #FDE047 26%, #F59E0B 64%, #D97706 90%, #92400E 100%)',
                  }}
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-[2px] inset-x-1 h-[36%] rounded-t-[7px] bg-gradient-to-b from-white/75 to-white/10"
                  />
                  <span
                    className="relative z-10 text-[21px] font-black text-[#451A03] leading-none"
                    style={{ textShadow: '0 1px 0 rgba(255,255,255,0.55)' }}
                  >
                    +
                  </span>
                </button>
              </div>

              {/* 3. CENTER-RIGHT: Sculpted 24K Gold Turbo Key (سريع) */}
              <button
                type="button"
                onClick={() => {
                  const next = !isTurboRef.current;
                  audioRef.current?.playClick(next ? 1.18 : 0.9);
                  setIsTurbo(next);
                }}
                aria-label="السرعة"
                aria-pressed={isTurbo}
                className={`relative w-[42px] h-[40px] rounded-[11px] border-[2px] ring-2 ring-inset transition-all active:translate-y-[2px] cursor-pointer flex flex-col items-center justify-center overflow-hidden shrink-0 ${
                  isTurbo
                    ? 'border-[#FFFBEB] ring-[#92400E]/50 shadow-[0_3px_0_#78350F,0_0_18px_rgba(250,204,21,0.88)]'
                    : 'border-[#FEF9C3] ring-[#92400E]/40 shadow-[0_3px_0_#78350F,0_5px_12px_rgba(0,0,0,0.7)]'
                }`}
                style={{
                  background: isTurbo
                    ? 'linear-gradient(180deg, #FFFBEB 0%, #FACC15 26%, #EA580C 72%, #9A3412 100%)'
                    : 'linear-gradient(180deg, #FFFBEB 0%, #FDE047 26%, #F59E0B 64%, #D97706 90%, #92400E 100%)',
                }}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-[2px] inset-x-1 h-[36%] rounded-t-[7px] bg-gradient-to-b from-white/75 to-white/10"
                />
                <Zap
                  size={14}
                  className={`relative z-10 drop-shadow ${
                    isTurbo ? 'text-white fill-white' : 'text-[#451A03] fill-[#451A03]'
                  }`}
                />
                <span
                  className={`relative z-10 text-[8.5px] font-black leading-none mt-0.5 px-1 py-[1px] rounded-full ${
                    isTurbo ? 'text-white bg-[#7C2D12]/85' : 'text-[#451A03]'
                  }`}
                >
                  سريع
                </span>
              </button>

              {/* 4. RIGHT: MONUMENTAL SUNBURST 24K GOLD & JEWEL HERO SPIN MEDALLION */}
              <div className="relative shrink-0 -mt-3 -mb-0.5">
                <div
                  className="relative p-[3.5px] rounded-full shadow-[0_5px_0_#78350F,0_10px_24px_rgba(0,0,0,0.9),0_0_22px_rgba(250,204,21,0.34)]"
                  style={{
                    background: isFreeSpinsMode
                      ? 'linear-gradient(155deg, #F3E8FF 0%, #C084FC 35%, #581C87 72%, #FEF08A 100%)'
                      : isAutoSpin
                      ? 'linear-gradient(155deg, #FFE4E6 0%, #FB7185 32%, #881337 72%, #FDE047 100%)'
                      : 'linear-gradient(155deg, #FFFBEB 0%, #FDE047 28%, #D97706 62%, #78350F 100%)',
                  }}
                >
                  <button
                    type="button"
                    onPointerDown={handleSpinPointerDown}
                    onPointerUp={handleSpinPointerUp}
                    onPointerLeave={clearHoldTimers}
                    onContextMenu={(e) => e.preventDefault()}
                    disabled={isFreeSpinsMode}
                    aria-label={isFreeSpinsMode ? `مجاني ${freeSpinsLeft}` : isAutoSpin ? 'إيقاف التدوير التلقائي' : 'تدوير'}
                    className={`relative w-[58px] h-[58px] sm:w-[62px] sm:h-[62px] rounded-full border-2 flex flex-col items-center justify-center cursor-pointer active:scale-[0.94] transition-transform disabled:cursor-default overflow-hidden ${
                      isFreeSpinsMode
                        ? 'border-[#E9D5FF]'
                        : isAutoSpin
                        ? 'border-[#FECDD3]'
                        : 'border-[#FEF08A]'
                    }`}
                    style={{
                      background: isFreeSpinsMode
                        ? 'radial-gradient(circle at 50% 24%, #E9D5FF 0%, #9333EA 42%, #3B0764 100%)'
                        : isAutoSpin
                        ? 'radial-gradient(circle at 50% 24%, #FFE4E6 0%, #E11D48 44%, #4C0519 100%)'
                        : 'radial-gradient(circle at 50% 22%, #ECFCCB 0%, #22C55E 36%, #15803D 68%, #052E16 100%)',
                      boxShadow:
                        'inset 0 3px 6px rgba(255,255,255,0.68), inset 0 -5px 9px rgba(0,0,0,0.72)',
                    }}
                  >
                    {/* Curved Upper Dome Specular Highlight */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-[2px] inset-x-2 h-[38%] rounded-full bg-gradient-to-b from-white/70 to-white/5"
                    />
                    {/* Engraved Inner Gold Ring */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-[3px] rounded-full border border-[#FEF08A]/45"
                    />

                    {/* Circular SVG Hold-for-Auto Progress Ring */}
                    {holdProgress > 0 && (
                      <svg
                        viewBox="0 0 64 64"
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 w-full h-full -rotate-90 z-20"
                      >
                        <circle
                          cx="32"
                          cy="32"
                          r="28.5"
                          fill="none"
                          stroke="#FEF08A"
                          strokeWidth="4"
                          strokeLinecap="round"
                          strokeDasharray={2 * Math.PI * 28.5}
                          strokeDashoffset={2 * Math.PI * 28.5 * (1 - holdProgress / 100)}
                          style={{ transition: 'stroke-dashoffset 45ms linear' }}
                        />
                      </svg>
                    )}

                    {isFreeSpinsMode ? (
                      <div className="relative z-10 flex flex-col items-center justify-center leading-none">
                        <span className="text-[19px] font-black text-white tabular-nums leading-none drop-shadow">
                          {freeSpinsLeft}
                        </span>
                        <span className="text-[7.5px] font-black text-[#F3E8FF] mt-[2px]">
                          مجاني
                        </span>
                      </div>
                    ) : isAutoSpin ? (
                      <div className="relative z-10 flex flex-col items-center justify-center leading-none gap-[2px]">
                        <span className="w-3.5 h-3.5 rounded-[3px] bg-white shadow-[0_1px_4px_rgba(0,0,0,0.55)]" />
                        <span className="text-[8.5px] font-black text-white leading-none">
                          إيقاف
                        </span>
                      </div>
                    ) : (
                      <div className="relative z-10 flex flex-col items-center justify-center leading-none">
                        <svg
                          viewBox="0 0 28 28"
                          aria-hidden="true"
                          className={`w-[23px] h-[23px] text-[#FFFBEB] drop-shadow-[0_1.5px_3px_rgba(0,0,0,0.75)] ${
                            isBusy && !isPerformanceMode ? 'st-spin-orbit' : ''
                          }`}
                          fill="none"
                        >
                          <path
                            d="M21.5 14a7.5 7.5 0 0 1-12.7 5.4"
                            stroke="currentColor"
                            strokeWidth="2.6"
                            strokeLinecap="round"
                          />
                          <path
                            d="M6.5 14a7.5 7.5 0 0 1 12.7-5.4"
                            stroke="currentColor"
                            strokeWidth="2.6"
                            strokeLinecap="round"
                          />
                          <path
                            d="M19.8 5.2l-.4 4-4-.4"
                            stroke="currentColor"
                            strokeWidth="2.4"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                          <path
                            d="M8.2 22.8l.4-4 4 .4"
                            stroke="currentColor"
                            strokeWidth="2.4"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                        <span
                          className="text-[8.5px] font-black text-[#FEF08A] leading-none mt-[1px]"
                          style={{ textShadow: '0 1px 2px rgba(0,0,0,0.9)' }}
                        >
                          تدوير
                        </span>
                      </div>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Quiet Unboxed Footer Telemetry Row */}
            <div className="flex items-center justify-between px-1 max-w-[434px] w-full mx-auto text-[9px] font-bold text-[#FDE68A]/75 leading-none">
              <div className="flex items-center gap-1.5 tabular-nums">
                <span>جولة {roundNumber}</span>
                <span aria-hidden="true" className="text-[#FDE68A]/35">·</span>
                <span>اضغط مطولاً للتلقائي</span>
              </div>
              <div className="flex items-center gap-1 text-[#6EE7B7] tabular-nums">
                <svg viewBox="0 0 24 24" className="w-2.5 h-2.5" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" aria-hidden="true">
                  <path d="M5 13a10 10 0 0 1 14 0" />
                  <path d="M8.5 16.5a5 5 0 0 1 7 0" />
                  <circle cx="12" cy="19.5" r="1.2" fill="currentColor" stroke="none" />
                </svg>
                <span>{pingMs}ms</span>
              </div>
            </div>
          </div>
        </div>

        {/* Toast Notification */}
        {toastMsg && (
          <div className="pointer-events-none absolute bottom-[84px] left-1/2 -translate-x-1/2 z-[180] px-4 py-1.5 rounded-full bg-black/88 border border-[#FDE047]/80 text-[12px] font-black text-[#FEF08A] shadow-xl whitespace-nowrap">
            {toastMsg}
          </div>
        )}

        {/* Buy Free Spins In-Game Confirmation Modal */}
        {showBuyConfirm && (
          <div
            className="absolute inset-0 z-[190] bg-black/82 flex items-center justify-center p-4"
            onClick={() => setShowBuyConfirm(false)}
          >
            <div
              dir="rtl"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[300px] rounded-[24px] border-2 border-[#FDE047] bg-gradient-to-b from-[#4C1D95] via-[#2B0C4B] to-[#130423] p-4 text-center shadow-[0_20px_50px_rgba(0,0,0,0.85)]"
            >
              <img
                src={SKY_THRONE_ASSETS.scatter}
                alt=""
                decoding="async"
                className="w-16 h-16 object-contain mx-auto"
              />
              <h4 className="text-[16px] font-black text-[#FDE047] mt-1">شراء الدورات المجانية</h4>
              <p className="text-[12px] font-bold text-purple-100/90 mt-1">
                احصل فوراً على <strong>{FREE_SPINS_AWARD} دورة مجانية</strong> مع مضاعف كلي تراكمي مقابل:
              </p>
              <div
                dir="ltr"
                className="text-[22px] font-black text-white tabular-nums mt-2 [text-shadow:0_2px_4px_rgba(0,0,0,0.8)]"
              >
                {formatExactNum(buyFeatureCost)}
              </div>
              <div className="grid grid-cols-2 gap-2 mt-4">
                <button
                  type="button"
                  onClick={() => setShowBuyConfirm(false)}
                  className="py-2 rounded-xl border border-white/25 bg-white/10 text-[13px] font-black text-white cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  onClick={confirmBuyFreeSpins}
                  className="py-2 rounded-xl border-2 border-[#DCFCE7] bg-gradient-to-b from-[#4ADE80] to-[#15803D] text-[13px] font-black text-white shadow-[0_3px_0_#052E16] cursor-pointer"
                >
                  تأكيد الشراء
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Celebration / Free Spins Intro & Summary Overlay */}
        {celebration && (
          <SkyThroneCelebrationCard
            celebration={celebration}
            isPerformanceMode={isPerformanceMode}
          />
        )}
      </div>
      {/* Clean empty bottom safe-area continuation so game cabinet stays naturally proportioned */}
      <div
        aria-hidden="true"
        className="relative z-10 w-full shrink-0 bg-[#240B3B]"
        style={{ height: 'var(--safe-bottom, env(safe-area-inset-bottom, 0px))' }}
      />

      {/* Paytable / Rules / Probabilities Modal */}
      <SkyThroneInfoModal
        isOpen={infoOpen}
        tab={infoTab}
        onChangeTab={setInfoTab}
        onClose={() => setInfoOpen(false)}
        baseBet={betAmount}
      />
    </div>
  );
};

export const SkyThroneGame = React.memo(SkyThroneGameInner);
