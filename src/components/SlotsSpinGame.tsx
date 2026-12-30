import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { X, Zap, Trophy, HelpCircle, LogOut } from 'lucide-react';
import slotsStageBg from '../assets/images/slots_carnival_stage_1797274696536.jpg';
import { User } from '../types.ts';
import { getUnifiedBalance, syncUnifiedBalance } from '../utils/wallet.ts';
import { getAuthHeaders } from '../utils/authToken.ts';
import { SlotsAudioEngine } from '../utils/slotsAudio.ts';
import {
  ALL_SLOT_SYMBOLS,
  MINI_PAYTABLE_ENTRIES,
  PaytableEntry,
  SlotSymbol3D,
  SlotSymbolId,
  SlotsMiniWheelIcon,
} from './SlotsSymbols3D.tsx';
import { SlotsInfoModal, SlotsInfoTab } from './SlotsInfoModal.tsx';
import { CoinEmblem3D } from './CoinEmblem3D.tsx';
import { SlotsWinCelebration, SlotsWinTier, getSlotsWinTier } from './SlotsWinCelebration.tsx';
import { useAppI18n } from '../utils/i18n.tsx';

interface SlotsSpinGameProps {
  onClose: () => void;
  currentUser?: User | null;
  onUpdateUser?: (updatedUser: User) => void;
  onOpenRecharge?: () => void;
  isPerformanceMode?: boolean;
}

const BET_STEPS = [4000, 10000, 20000, 40000, 100000, 200000, 400000, 1000000, 2000000, 4000000];
const DEFAULT_BET = 4000;
const BASE_JACKPOT_DISPLAY = 1548340855;

function getTodayDateKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

function getNeighborSymbols(center: SlotSymbolId, seedOffset: number): [SlotSymbolId, SlotSymbolId] {
  const idx = ALL_SLOT_SYMBOLS.indexOf(center);
  const above = ALL_SLOT_SYMBOLS[(idx - 1 - seedOffset + ALL_SLOT_SYMBOLS.length * 4) % ALL_SLOT_SYMBOLS.length];
  const below = ALL_SLOT_SYMBOLS[(idx + 1 + seedOffset) % ALL_SLOT_SYMBOLS.length];
  return [above, below];
}

interface ReelState {
  id: number;
  current: [SlotSymbolId, SlotSymbolId, SlotSymbolId];
  spinning: boolean;
  strip: SlotSymbolId[];
  offsetY: number;
  blurPx: number;
  anticipationGlow: boolean;
}

const SYMBOL_CELL_H = 60;
const REEL_VIEW_H = 132; // Shows center 60px symbol + ~36px peeking top & bottom neighbors

const SlotsSpinGameInner: React.FC<SlotsSpinGameProps> = ({
  onClose,
  currentUser,
  onUpdateUser,
  onOpenRecharge,
  isPerformanceMode = false,
}) => {
  const { dir } = useAppI18n();
  const userIdStr = String(currentUser?.id || 'anonymous');
  const dailyWinStorageKey = `slots_spin_daily_win_${userIdStr}_${getTodayDateKey()}`;

  // Wallet sync state (matching FruitGridGame / Fruit77 unified wallet pattern)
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

  // Game controls & HUD state
  const [betAmount, setBetAmount] = useState<number>(() => {
    const startBal = getUnifiedBalance(currentUser);
    if (startBal >= DEFAULT_BET || startBal === 0) return DEFAULT_BET;
    const affordable = [...BET_STEPS].reverse().find((s) => s <= startBal);
    return affordable || DEFAULT_BET;
  });
  const betAmountRef = useRef(betAmount);
  betAmountRef.current = betAmount;

  const [dailyWin, setDailyWin] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(dailyWinStorageKey) || 0);
      return Number.isFinite(saved) && saved > 0 ? Math.floor(saved) : 0;
    } catch {
      return 0;
    }
  });

  const [jackpotPool, setJackpotPool] = useState<number>(BASE_JACKPOT_DISPLAY);
  const [tableNo] = useState<string>('No12154');
  const [pingMs, setPingMs] = useState<number>(48);
  const [isTurbo, setIsTurbo] = useState<boolean>(false);
  const isTurboRef = useRef(isTurbo);
  isTurboRef.current = isTurbo;

  const [isAutoSpin, setIsAutoSpin] = useState<boolean>(false);
  const isAutoSpinRef = useRef(isAutoSpin);
  isAutoSpinRef.current = isAutoSpin;

  const [holdProgress, setHoldProgress] = useState<number>(0);

  const [isSpinning, setIsSpinning] = useState<boolean>(false);
  const isSpinningRef = useRef<boolean>(false);
  const [isReelsSpinning, setIsReelsSpinning] = useState<boolean>(false);
  const isReelsSpinningRef = useRef<boolean>(false);
  const [canSlamStop, setCanSlamStop] = useState<boolean>(false);
  const [isSlamStopping, setIsSlamStopping] = useState<boolean>(false);
  const slamStopAtRef = useRef<number | null>(null);
  const spinStartedAtRef = useRef<number>(0);
  const stopUnlockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [menuOpen, setMenuOpen] = useState<boolean>(false);
  const [musicEnabled, setMusicEnabled] = useState<boolean>(true);
  const [sfxEnabled, setSfxEnabled] = useState<boolean>(true);
  const [infoModalTab, setInfoModalTab] = useState<SlotsInfoTab | null>(null);

  const [lastWin, setLastWin] = useState<{
    amount: number;
    multiplier: number;
    entry: PaytableEntry | null;
    matchedCount: 0 | 2 | 3;
    isJackpot: boolean;
    key: number;
  } | null>(null);

  const [winCelebration, setWinCelebration] = useState<{
    tier: SlotsWinTier;
    amount: number;
    multiplier: number;
    isJackpot: boolean;
    key: number;
  } | null>(null);
  const celebrationDoneResolverRef = useRef<(() => void) | null>(null);

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Initial reels matching screenshot aesthetic (Grapes, 7, BAR1)
  const [reels, setReels] = useState<[ReelState, ReelState, ReelState]>([
    {
      id: 0,
      current: ['BAR3', 'GRAPES', 'BELL'],
      spinning: false,
      strip: ['BAR3', 'GRAPES', 'BELL'],
      offsetY: 0,
      blurPx: 0,
      anticipationGlow: false,
    },
    {
      id: 1,
      current: ['BAR2', '7', 'BELL'],
      spinning: false,
      strip: ['BAR2', '7', 'BELL'],
      offsetY: 0,
      blurPx: 0,
      anticipationGlow: false,
    },
    {
      id: 2,
      current: ['CHERRY', 'BAR1', 'ORANGE'],
      spinning: false,
      strip: ['CHERRY', 'BAR1', 'ORANGE'],
      offsetY: 0,
      blurPx: 0,
      anticipationGlow: false,
    },
  ]);
  const reelsRef = useRef(reels);
  reelsRef.current = reels;
  const reelStripRefs = useRef<(HTMLDivElement | null)[]>([null, null, null]);

  // Audio, timers & animation cleanup refs
  const audioRef = useRef<SlotsAudioEngine | null>(null);
  const isMountedRef = useRef<boolean>(true);
  const rafIdsRef = useRef<[number, number, number]>([0, 0, 0]);
  const timeoutIdsRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const holdTimerRef = useRef<number | null>(null);
  const holdLongTriggeredRef = useRef<boolean>(false);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      if (isMountedRef.current) setToastMsg(null);
    }, 2600);
  }, []);

  // Persist dailyWin locally
  useEffect(() => {
    try {
      localStorage.setItem(dailyWinStorageKey, String(dailyWin));
    } catch {
      // Ignore storage error
    }
  }, [dailyWinStorageKey, dailyWin]);

  // Initialize audio & fetch initial jackpot / ping ticks
  useEffect(() => {
    isMountedRef.current = true;
    const engine = new SlotsAudioEngine();
    audioRef.current = engine;

    // Fetch live jackpot pool from server if available
    fetch('/api/games/slots-spin/jackpot')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && typeof data.jackpot === 'number' && isMountedRef.current) {
          setJackpotPool(data.jackpot);
        }
      })
      .catch(() => {});

    const jackpotTicker = setInterval(() => {
      if (!isMountedRef.current || document.hidden || isReelsSpinningRef.current) return;
      setJackpotPool((prev) => prev + Math.floor(35 + Math.random() * 145));
    }, 1700);

    const pingTicker = setInterval(() => {
      if (!isMountedRef.current || document.hidden || isReelsSpinningRef.current) return;
      setPingMs(42 + Math.floor(Math.random() * 44));
    }, 3500);

    return () => {
      isMountedRef.current = false;
      clearInterval(jackpotTicker);
      clearInterval(pingTicker);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (stopUnlockTimerRef.current) clearTimeout(stopUnlockTimerRef.current);
      if (holdTimerRef.current !== null) cancelAnimationFrame(holdTimerRef.current);
      rafIdsRef.current.forEach((id) => {
        if (id) cancelAnimationFrame(id);
      });
      timeoutIdsRef.current.forEach((t) => clearTimeout(t));
      rafIdsRef.current = [0, 0, 0];
      timeoutIdsRef.current = [];
      if (celebrationDoneResolverRef.current) {
        celebrationDoneResolverRef.current();
        celebrationDoneResolverRef.current = null;
      }
      engine.dispose();
      audioRef.current = null;
    };
  }, []);

  // Sync audio toggles
  useEffect(() => {
    audioRef.current?.setMusicEnabled(musicEnabled);
  }, [musicEnabled]);

  useEffect(() => {
    audioRef.current?.setSfxEnabled(sfxEnabled);
  }, [sfxEnabled]);

  const animateReelStrip = useCallback(
    (
      reelIdx: 0 | 1 | 2,
      targetSymbol: SlotSymbolId,
      delayBeforeStopMs: number,
      durationMs: number,
      showTensionOnReel3: boolean
    ): Promise<void> => {
      return new Promise((resolve) => {
        const currentWindow = reelsRef.current[reelIdx].current;
        const [nextAbove, nextBelow] = getNeighborSymbols(targetSymbol, reelIdx + 1);
        const targetWindow: [SlotSymbolId, SlotSymbolId, SlotSymbolId] = [
          nextAbove,
          targetSymbol,
          nextBelow,
        ];

        const fillerCount = (isTurboRef.current ? 14 : 26) + reelIdx * (isTurboRef.current ? 5 : 9);
        const filler: SlotSymbolId[] = Array.from(
          { length: fillerCount },
          () => ALL_SLOT_SYMBOLS[Math.floor(Math.random() * ALL_SLOT_SYMBOLS.length)]
        );

        // Strip layout: [targetWindow (0..2), ...filler, ...currentWindow (end)]
        const strip: SlotSymbolId[] = [...targetWindow, ...filler, ...currentWindow];
        const startOffsetY = -(strip.length - 3) * SYMBOL_CELL_H;

        setReels((prev) => {
          const next = [...prev] as [ReelState, ReelState, ReelState];
          next[reelIdx] = {
            ...next[reelIdx],
            spinning: true,
            strip,
            offsetY: startOffsetY,
            blurPx: 0,
            anticipationGlow: reelIdx === 2 && showTensionOnReel3,
          };
          return next;
        });

        const totalSpinMs = durationMs + delayBeforeStopMs;
        const startAt = performance.now();
        let tickAccum = 0;
        let localLastOffsetY = startOffsetY;
        let slamSnapBaseOffset: number | null = null;

        const frame = (now: number) => {
          if (!isMountedRef.current) {
            resolve();
            return;
          }

          const slamAt = slamStopAtRef.current;
          if (slamAt !== null) {
            const slamDelay = reelIdx * 65;
            const slamDur = 230;
            const slamElapsed = now - slamAt - slamDelay;
            if (slamElapsed >= 0) {
              if (slamSnapBaseOffset === null) {
                slamSnapBaseOffset = localLastOffsetY;
              }
              const st = Math.min(1, slamElapsed / slamDur);
              let offsetY = 0;
              if (st < 0.78) {
                const p = st / 0.78;
                const eased = 1 - Math.pow(1 - p, 2.6);
                offsetY = slamSnapBaseOffset * (1 - eased) + 8 * p;
              } else {
                const settleT = (st - 0.78) / 0.22;
                offsetY = 8 * (1 - settleT);
              }
              localLastOffsetY = offsetY;

              const stripEl = reelStripRefs.current[reelIdx];
              if (stripEl) {
                stripEl.style.transform = `translate3d(0, ${offsetY}px, 0)`;
              }

              if (st < 1) {
                rafIdsRef.current[reelIdx] = requestAnimationFrame(frame);
              } else {
                rafIdsRef.current[reelIdx] = 0;
                audioRef.current?.playReelStop(reelIdx, false);
                setReels((prev) => {
                  const next = [...prev] as [ReelState, ReelState, ReelState];
                  next[reelIdx] = {
                    ...next[reelIdx],
                    current: targetWindow,
                    spinning: false,
                    strip: targetWindow,
                    offsetY: 0,
                    blurPx: 0,
                    anticipationGlow: false,
                  };
                  return next;
                });
                resolve();
              }
              return;
            }
          }

          const elapsed = now - startAt;
          const t = Math.min(1, elapsed / totalSpinMs);

          // Anticipation kick upward during first 8% -> fast downward scroll -> subtle magnetic overshoot -> settle at 0
          let offsetY = 0;

          if (t < 0.08) {
            const kick = Math.sin((t / 0.08) * Math.PI);
            offsetY = startOffsetY - kick * 12;
          } else if (t < 0.9) {
            const scrollT = (t - 0.08) / 0.82;
            // Smooth cubic in-out biased toward strong start & smooth deceleration
            const eased = 1 - Math.pow(1 - scrollT, 2.85);
            offsetY = startOffsetY * (1 - eased) + 14 * Math.pow(scrollT, 3);

            tickAccum += 1;
            if (reelIdx === 0 && tickAccum % 7 === 0 && scrollT < 0.78) {
              audioRef.current?.playReelTick();
            }
          } else {
            // Spring settle from +14px back to 0px
            const settleT = (t - 0.9) / 0.1;
            const bounce = Math.sin(settleT * Math.PI) * 3 * (1 - settleT);
            offsetY = 14 * (1 - settleT) - bounce;
          }

          localLastOffsetY = offsetY;

          const stripEl = reelStripRefs.current[reelIdx];
          if (stripEl) {
            stripEl.style.transform = `translate3d(0, ${offsetY}px, 0)`;
          }

          if (t < 1) {
            rafIdsRef.current[reelIdx] = requestAnimationFrame(frame);
          } else {
            rafIdsRef.current[reelIdx] = 0;
            audioRef.current?.playReelStop(reelIdx, reelIdx < 2 && showTensionOnReel3);
            setReels((prev) => {
              const next = [...prev] as [ReelState, ReelState, ReelState];
              next[reelIdx] = {
                ...next[reelIdx],
                current: targetWindow,
                spinning: false,
                strip: targetWindow,
                offsetY: 0,
                blurPx: 0,
                anticipationGlow: false,
              };
              return next;
            });
            resolve();
          }
        };

        if (rafIdsRef.current[reelIdx]) {
          cancelAnimationFrame(rafIdsRef.current[reelIdx]);
        }
        rafIdsRef.current[reelIdx] = requestAnimationFrame(frame);
      });
    },
    [isPerformanceMode]
  );

  const performSpin = useCallback(async () => {
    if (isSpinningRef.current || !isMountedRef.current) return;

    audioRef.current?.unlockAndStartMusic();

    const currentBet = betAmountRef.current;
    const currentBal = balanceRef.current;

    if (currentBal < currentBet) {
      setIsAutoSpin(false);
      isAutoSpinRef.current = false;
      showToast('رصيد الكونز غير كافٍ — خفّض الرهان أو اشحن رصيدك');
      return;
    }

    isSpinningRef.current = true;
    setIsSpinning(true);
    slamStopAtRef.current = null;
    setIsSlamStopping(false);
    setCanSlamStop(false);
    if (stopUnlockTimerRef.current) {
      clearTimeout(stopUnlockTimerRef.current);
      stopUnlockTimerRef.current = null;
    }
    spinStartedAtRef.current = performance.now();
    isReelsSpinningRef.current = true;
    setIsReelsSpinning(true);
    setLastWin(null);
    setWinCelebration(null);
    if (celebrationDoneResolverRef.current) {
      celebrationDoneResolverRef.current();
      celebrationDoneResolverRef.current = null;
    }
    setMenuOpen(false);
    audioRef.current?.playSpinStart();

    // Lock manual STOP briefly right after pressing SPIN so accidental fast taps cannot abort the spin immediately
    const stopUnlockDelayMs = isTurboRef.current ? 380 : 850;
    stopUnlockTimerRef.current = setTimeout(() => {
      stopUnlockTimerRef.current = null;
      if (isMountedRef.current && isReelsSpinningRef.current) {
        setCanSlamStop(true);
      }
    }, stopUnlockDelayMs);

    // Request authoritative CSPRNG spin result BEFORE animating reels
    const idemKey = `slots-${userIdStr}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    let spinResp: {
      reels: [SlotSymbolId, SlotSymbolId, SlotSymbolId];
      evaluation: { matchedEntry: PaytableEntry | null; matchedReelsCount: 0 | 2 | 3; multiplier: number };
      winAmount: number;
      isJackpotHit: boolean;
      jackpotPool: number;
      balance: number;
    } | null = null;

    try {
      const res = await fetch('/api/games/slots-spin/spin', {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders({
          'Content-Type': 'application/json',
          'X-Idempotency-Key': idemKey,
        }),
        body: JSON.stringify({ betAmount: currentBet, idempotencyKey: idemKey }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || !Array.isArray(data.reels)) {
        if (stopUnlockTimerRef.current) {
          clearTimeout(stopUnlockTimerRef.current);
          stopUnlockTimerRef.current = null;
        }
        isReelsSpinningRef.current = false;
        setIsReelsSpinning(false);
        isSpinningRef.current = false;
        setIsSpinning(false);
        setCanSlamStop(false);
        setIsAutoSpin(false);
        isAutoSpinRef.current = false;
        if (typeof data?.balance === 'number') {
          commitBalanceToParent(data.balance);
        }
        showToast(data?.error || 'تعذر تنفيذ السحب — تأكد من تسجيل الدخول والرصيد');
        return;
      }
      spinResp = data;
    } catch {
      if (stopUnlockTimerRef.current) {
        clearTimeout(stopUnlockTimerRef.current);
        stopUnlockTimerRef.current = null;
      }
      isReelsSpinningRef.current = false;
      setIsReelsSpinning(false);
      isSpinningRef.current = false;
      setIsSpinning(false);
      setCanSlamStop(false);
      setIsAutoSpin(false);
      isAutoSpinRef.current = false;
      showToast('تعذر الاتصال بالخادم — حاول مجدداً');
      return;
    }

    // Visually deduct bet immediately during animation; exact final server balance commits at end
    commitBalanceToParent(Math.max(0, currentBal - currentBet));
    if (typeof spinResp.jackpotPool === 'number') {
      setJackpotPool(spinResp.jackpotPool);
    }

    const targetReels = spinResp.reels;
    const evaluation = spinResp.evaluation;
    const firstTwoMatch =
      targetReels[0] === targetReels[1] ||
      (['BAR3', 'BAR2', 'BAR1'].includes(targetReels[0]) &&
        ['BAR3', 'BAR2', 'BAR1'].includes(targetReels[1]));
    const isHighTension =
      firstTwoMatch && (targetReels[0] === '7' || targetReels[0] === 'BAR3' || targetReels[0] === 'BAR2');

    const baseDur = isTurboRef.current ? 780 : 1650;
    const stepDelay = isTurboRef.current ? 190 : 480;
    const reel3Extra = isHighTension && !isTurboRef.current ? 600 : 0;

    await Promise.all([
      animateReelStrip(0, targetReels[0], 0, baseDur, isHighTension),
      animateReelStrip(1, targetReels[1], stepDelay, baseDur, isHighTension),
      animateReelStrip(2, targetReels[2], stepDelay * 2 + reel3Extra, baseDur, isHighTension),
    ]);

    if (stopUnlockTimerRef.current) {
      clearTimeout(stopUnlockTimerRef.current);
      stopUnlockTimerRef.current = null;
    }
    setCanSlamStop(false);
    isReelsSpinningRef.current = false;
    setIsReelsSpinning(false);
    slamStopAtRef.current = null;
    setIsSlamStopping(false);

    if (!isMountedRef.current) return;

    const winAmount = Math.max(0, Math.floor(Number(spinResp.winAmount) || 0));
    const isJackpotHit = Boolean(spinResp.isJackpotHit);

    // Always commit the exact authoritative server balance after reels settle
    commitBalanceToParent(spinResp.balance);

    let celebrationPromise: Promise<void> | null = null;
    if (winAmount > 0) {
      setDailyWin((prev) => prev + winAmount);
      const winKey = Date.now();
      setLastWin({
        amount: winAmount,
        multiplier: evaluation.multiplier,
        entry: evaluation.matchedEntry,
        matchedCount: evaluation.matchedReelsCount,
        isJackpot: isJackpotHit,
        key: winKey,
      });
      const winTier = getSlotsWinTier(evaluation.multiplier, isJackpotHit);
      if (winTier) {
        audioRef.current?.playWinTier(winTier, isJackpotHit);
        celebrationPromise = new Promise<void>((resolve) => {
          celebrationDoneResolverRef.current = resolve;
        });
        setWinCelebration({
          tier: winTier,
          amount: winAmount,
          multiplier: evaluation.multiplier,
          isJackpot: isJackpotHit,
          key: winKey,
        });
      } else {
        audioRef.current?.playWin(evaluation.multiplier);
      }
    }

    if (celebrationPromise) {
      await celebrationPromise;
      if (!isMountedRef.current) return;
    }

    isSpinningRef.current = false;
    setIsSpinning(false);

    // Continue Auto-Spin if enabled
    if (isAutoSpinRef.current && isMountedRef.current) {
      const pauseMs = winAmount > 0 ? (isTurboRef.current ? 460 : 950) : isTurboRef.current ? 220 : 480;
      const t = setTimeout(() => {
        if (isMountedRef.current && isAutoSpinRef.current && !isSpinningRef.current) {
          performSpin();
        }
      }, pauseMs);
      timeoutIdsRef.current.push(t);
    }
  }, [animateReelStrip, commitBalanceToParent, showToast, userIdStr]);

  const handleStepBet = (dir: -1 | 1) => {
    if (isSpinningRef.current) return;
    audioRef.current?.unlockAndStartMusic();
    audioRef.current?.playBetChange(dir > 0);
    const idx = BET_STEPS.indexOf(betAmount);
    const nextIdx =
      idx === -1
        ? BET_STEPS.findIndex((s) => s >= DEFAULT_BET)
        : Math.max(0, Math.min(BET_STEPS.length - 1, idx + dir));
    setBetAmount(BET_STEPS[nextIdx] || DEFAULT_BET);
  };

  // Hold-to-Auto-Spin handlers on the big green SPIN button
  const cancelHoldLoop = () => {
    if (holdTimerRef.current !== null) {
      cancelAnimationFrame(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setHoldProgress(0);
  };

  const handleSlamStop = useCallback(() => {
    if (!isReelsSpinningRef.current || slamStopAtRef.current !== null) return;
    const minSpinBeforeStopMs = isTurboRef.current ? 380 : 850;
    if (performance.now() - spinStartedAtRef.current < minSpinBeforeStopMs) return;
    slamStopAtRef.current = performance.now();
    setIsSlamStopping(true);
    audioRef.current?.playSlamStop();
  }, []);

  const handleSpinPointerDown = () => {
    audioRef.current?.unlockAndStartMusic();
    holdLongTriggeredRef.current = false;

    if (isAutoSpinRef.current) {
      // Tap while auto-spinning cancels Auto-Spin immediately
      setIsAutoSpin(false);
      isAutoSpinRef.current = false;
      audioRef.current?.playClick();
      return;
    }

    if (isReelsSpinningRef.current) {
      handleSlamStop();
      return;
    }

    if (isSpinningRef.current) {
      return;
    }

    const holdStart = performance.now();
    const holdTargetMs = 560;
    let lastHoldUiAt = 0;

    const tickHold = (now: number) => {
      if (!isMountedRef.current) return;
      const pct = Math.min(1, (now - holdStart) / holdTargetMs);
      if (pct >= 1 || now - lastHoldUiAt >= 33) {
        lastHoldUiAt = now;
        setHoldProgress(pct);
      }
      if (pct >= 1) {
        holdLongTriggeredRef.current = true;
        setHoldProgress(0);
        holdTimerRef.current = null;
        setIsAutoSpin(true);
        isAutoSpinRef.current = true;
        audioRef.current?.playClick();
        if (!isSpinningRef.current) {
          performSpin();
        }
        return;
      }
      holdTimerRef.current = requestAnimationFrame(tickHold);
    };

    holdTimerRef.current = requestAnimationFrame(tickHold);
  };

  const handleSpinPointerUp = () => {
    const triggeredAuto = holdLongTriggeredRef.current;
    cancelHoldLoop();
    if (!triggeredAuto && !isAutoSpinRef.current && !isSpinningRef.current) {
      performSpin();
    }
  };

  const toggleMenu = () => {
    audioRef.current?.unlockAndStartMusic();
    audioRef.current?.playClick();
    setMenuOpen((v) => !v);
  };

  const openInfoTab = (tab: SlotsInfoTab) => {
    audioRef.current?.unlockAndStartMusic();
    audioRef.current?.playClick();
    setMenuOpen(false);
    setInfoModalTab(tab);
  };

  // Winning symbol spotlight helper
  const isWinningReel = (reelIndex: 0 | 1 | 2) => {
    if (!lastWin || lastWin.matchedCount === 0) return false;
    return reelIndex < lastWin.matchedCount;
  };

  const formattedBalance = useMemo(() => balance.toLocaleString('en-US'), [balance]);
  const formattedBet = useMemo(() => {
    if (betAmount >= 1_000_000) return `${(betAmount / 1_000_000).toFixed(betAmount % 1_000_000 === 0 ? 0 : 1)}M`;
    if (betAmount >= 100_000) return `${(betAmount / 1_000).toFixed(betAmount % 1_000 === 0 ? 0 : 1)}K`;
    return betAmount.toLocaleString('en-US');
  }, [betAmount]);
  const formattedDailyWin = useMemo(() => dailyWin.toLocaleString('en-US'), [dailyWin]);
  const formattedJackpot = useMemo(() => jackpotPool.toLocaleString('en-US'), [jackpotPool]);

  return (
    <div
      dir={dir}
      onClick={onClose}
      className="fixed inset-0 z-[120] bg-black/55 flex flex-col items-center justify-end select-none overflow-hidden"
    >
      {/* Bottom-Anchored 70% Screen 3D Casino Stage Sheet */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="game-layer-isolated relative w-full max-w-[440px] h-[70dvh] rounded-t-[28px] border-t-2 border-x border-amber-400/50 overflow-hidden flex flex-col justify-between shadow-[0_-18px_60px_rgba(0,0,0,0.92)] bg-[#11083E]"
      >
        {/* Stage Carnival Night Backdrop */}
        <img
          src={slotsStageBg}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover object-top pointer-events-none select-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(14,8,64,0.28) 0%, rgba(25,11,88,0.42) 48%, rgba(11,5,48,0.88) 100%)',
          }}
        />

        {/* Subtle Top Spotlight Glow */}
        <div
          aria-hidden="true"
          className="absolute -top-12 left-1/2 -translate-x-1/2 w-[320px] h-[180px] rounded-full bg-fuchsia-500/20 blur-3xl pointer-events-none"
        />

        {/* TOP HUD BAR (Left: Exit + Hamburger Drawer | Right in RTL = Left visually via dir="ltr") */}
        <div dir="ltr" className="relative z-30 flex items-start justify-between px-2.5 pt-2 shrink-0">
          {/* Top-Left: Mini Wheel + Jackpot Counter + Ping */}
          <div className="flex flex-col items-start">
            <div className="flex items-center gap-1.5">
              <div
                className="relative shrink-0 animate-spin"
                style={{ animationDuration: '9s' }}
              >
                <SlotsMiniWheelIcon className="w-9 h-9 drop-shadow-[0_4px_10px_rgba(0,0,0,0.7)]" />
              </div>

              <div className="flex flex-col leading-none">
                <div className="flex items-center gap-1.5">
                  <span
                    className="text-[11.5px] font-black text-[#FACC15] tracking-tight"
                    style={{ textShadow: '0 1.5px 3px rgba(0,0,0,0.95)' }}
                  >
                    جائزة Jackpot
                  </span>
                  <span className="text-[9.5px] font-bold text-indigo-200/80 tabular-nums">
                    {tableNo}
                  </span>
                </div>
                <div className="flex items-center gap-1 mt-0.5">
                  <CoinEmblem3D className="w-3.5 h-3.5 shrink-0 drop-shadow" />
                  <span
                    className="text-[13.5px] font-black text-[#FDE047] tabular-nums tracking-tight"
                    style={{ textShadow: '0 2px 4px rgba(0,0,0,0.95)' }}
                  >
                    {formattedJackpot}
                  </span>
                </div>
              </div>
            </div>

            {/* Ping badge matching screenshot */}
            <div className="flex items-center gap-1 pl-1 text-[9.5px] font-bold text-[#F59E0B] tabular-nums drop-shadow">
              <svg viewBox="0 0 24 24" className="w-2.5 h-2.5 text-[#84CC16]" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                <path d="M5 13a10 10 0 0 1 14 0" />
                <path d="M8.5 16.5a5 5 0 0 1 7 0" />
                <circle cx="12" cy="19.5" r="1" fill="currentColor" stroke="none" />
              </svg>
              <span>{pingMs}ms</span>
            </div>
          </div>

          {/* Top-Right: Exit Button + 3D Gold-Rimmed Menu Button */}
          <div className="relative flex items-center gap-1.5">
            <button
              type="button"
              onClick={onClose}
              title="إغلاق اللعبة"
              className="w-8 h-8 rounded-xl bg-[#241046]/90 border border-[#FDE047]/55 flex items-center justify-center text-[#FEF08A] hover:text-white hover:bg-[#3B1872] active:scale-95 transition-all cursor-pointer shadow-lg"
            >
              <X size={16} strokeWidth={2.6} />
            </button>

            <button
              type="button"
              onClick={toggleMenu}
              aria-label="قائمة الإعدادات"
              className="relative w-9 h-9 rounded-xl border-2 border-[#FEF08A] shadow-[0_3px_0_#78350F,0_6px_14px_rgba(245,158,11,0.45),inset_0_2px_0_rgba(255,255,255,0.75)] active:translate-y-[1.5px] transition-all cursor-pointer flex flex-col items-center justify-center gap-[3.5px]"
              style={{
                background: 'linear-gradient(180deg, #FDE047 0%, #F59E0B 55%, #B45309 100%)',
              }}
            >
              <span className="w-4.5 h-[2.4px] rounded-full bg-[#451A03] shadow-[0_1px_0_rgba(255,255,255,0.45)]" />
              <span className="w-4.5 h-[2.4px] rounded-full bg-[#451A03] shadow-[0_1px_0_rgba(255,255,255,0.45)]" />
              <span className="w-4.5 h-[2.4px] rounded-full bg-[#451A03] shadow-[0_1px_0_rgba(255,255,255,0.45)]" />
            </button>

            {/* Royal Purple & Gold Slide-Down Menu Drawer */}
            {menuOpen && (
              <div
                dir={dir}
                className="absolute top-12 right-0 w-[214px] rounded-2xl border-2 border-[#FACC15]/85 shadow-[0_18px_45px_rgba(0,0,0,0.88)] overflow-hidden z-50"
                style={{
                  background: 'linear-gradient(180deg, #3B126E 0%, #240A4A 52%, #13042B 100%)',
                }}
              >
                {/* Toggle: موسيقى */}
                <button
                  type="button"
                  onClick={() => {
                    audioRef.current?.unlockAndStartMusic();
                    setMusicEnabled((v) => !v);
                  }}
                  className="w-full flex items-center justify-between px-4 py-3 border-b border-amber-300/20 hover:bg-white/5 transition-colors cursor-pointer"
                >
                  <span className="text-[15px] font-black text-amber-50">موسيقى</span>
                  <div
                    dir="ltr"
                    className={`w-12 h-6 rounded-full p-0.5 transition-colors border border-white/15 shadow-inner flex items-center ${
                      musicEnabled ? 'bg-[#12042B] justify-end' : 'bg-slate-900/90 justify-start'
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-full shadow-md transition-transform ${
                        musicEnabled
                          ? 'bg-gradient-to-b from-[#A3E635] to-[#16A34A] border border-lime-200'
                          : 'bg-slate-500 border border-slate-300'
                      }`}
                    />
                  </div>
                </button>

                {/* Toggle: تأثير */}
                <button
                  type="button"
                  onClick={() => {
                    audioRef.current?.unlockAndStartMusic();
                    setSfxEnabled((v) => !v);
                  }}
                  className="w-full flex items-center justify-between px-4 py-3 border-b border-amber-300/20 hover:bg-white/5 transition-colors cursor-pointer"
                >
                  <span className="text-[15px] font-black text-amber-50">تأثير</span>
                  <div
                    dir="ltr"
                    className={`w-12 h-6 rounded-full p-0.5 transition-colors border border-white/15 shadow-inner flex items-center ${
                      sfxEnabled ? 'bg-[#12042B] justify-end' : 'bg-slate-900/90 justify-start'
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-full shadow-md transition-transform ${
                        sfxEnabled
                          ? 'bg-gradient-to-b from-[#A3E635] to-[#16A34A] border border-lime-200'
                          : 'bg-slate-500 border border-slate-300'
                      }`}
                    />
                  </div>
                </button>

                {/* Info Tabs Links */}
                <button
                  type="button"
                  onClick={() => openInfoTab('paytable')}
                  className="w-full flex items-center justify-between px-4 py-2.5 border-b border-amber-300/15 text-amber-50 hover:bg-white/10 transition-colors cursor-pointer text-[13.5px] font-bold"
                >
                  <span>جدول المضاعفات</span>
                  <Trophy size={15} className="text-amber-300" />
                </button>
                <button
                  type="button"
                  onClick={() => openInfoTab('probabilities')}
                  className="w-full flex items-center justify-between px-4 py-2.5 border-b border-amber-300/15 text-amber-50 hover:bg-white/10 transition-colors cursor-pointer text-[13.5px] font-bold"
                >
                  <span>الاحتمالات</span>
                  <span className="text-[13px] font-black text-amber-300 leading-none">%</span>
                </button>
                <button
                  type="button"
                  onClick={() => openInfoTab('rules')}
                  className="w-full flex items-center justify-between px-4 py-2.5 border-b border-amber-300/15 text-amber-50 hover:bg-white/10 transition-colors cursor-pointer text-[13.5px] font-bold"
                >
                  <span>كيفية اللعب</span>
                  <HelpCircle size={15} className="text-pink-300" />
                </button>

                {/* Exit game */}
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full flex items-center justify-between px-4 py-2.5 text-rose-200 hover:bg-rose-500/20 transition-colors cursor-pointer text-[13.5px] font-black"
                >
                  <span>خروج من اللعبة</span>
                  <LogOut size={15} />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* CENTER LUXURY ROYAL SLOT STAGE */}
        <div
          dir="ltr"
          className="relative z-20 flex-1 flex flex-col items-center justify-center px-1 min-h-0"
          onClick={() => {
            if (menuOpen) setMenuOpen(false);
          }}
        >
          {/* Real Sculpted 24K Gold Baroque SLOTS Marquee Crown */}
          <div className="relative z-20 -mt-5 -mb-2.5 flex flex-col items-center pointer-events-none select-none">
            <img
              src="/assets/games/slots3d/marquee_slots.png"
              alt="SLOTS"
              draggable={false}
              className="w-[188px] sm:w-[208px] h-auto object-contain drop-shadow-[0_10px_22px_rgba(0,0,0,0.85)]"
            />
          </div>

          {/* Compact Royal Gold-Rimmed Mini 3x3 Paytable Strip */}
          <button
            type="button"
            onClick={() => openInfoTab('paytable')}
            title="اضغط لعرض جدول المضاعفات الكامل"
            className="relative z-20 w-[86%] max-w-[336px] -mb-3 grid grid-cols-3 gap-1 p-1.5 rounded-xl border border-[#FACC15]/70 shadow-[0_8px_20px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,255,255,0.2)] cursor-pointer group"
            style={{
              background: 'linear-gradient(180deg, rgba(46,16,101,0.94) 0%, rgba(22,6,54,0.96) 100%)',
            }}
          >
            {MINI_PAYTABLE_ENTRIES.map((entry) => {
              const isActiveWin = lastWin?.entry?.id === entry.id;
              return (
                <div
                  key={entry.id}
                  className={`flex items-center justify-between px-1 py-[2px] rounded-[6px] border transition-all shadow-[inset_0_1px_4px_rgba(0,0,0,0.65)] ${
                    isActiveWin
                      ? 'bg-amber-500/35 border-[#FDE047] shadow-[0_0_12px_rgba(250,204,21,0.75)] scale-[1.03]'
                      : 'bg-[#120436]/90 border-[#FACC15]/25 group-hover:border-[#FDE047]/65'
                  }`}
                >
                  <div className="flex items-center -space-x-0.5 shrink-0">
                    {entry.symbols.map((sym, idx) => (
                      <SlotSymbol3D
                        key={`${entry.id}-mini-${idx}`}
                        symbol={sym}
                        className="w-[15px] h-[15px] sm:w-[17px] sm:h-[17px]"
                      />
                    ))}
                  </div>
                  <span className="font-black text-[10px] sm:text-[10.5px] text-[#FDE047] tabular-nums drop-shadow">
                    x{entry.multiplier}
                  </span>
                </div>
              );
            })}
          </button>

          {/* Real Carved 24K Gold Lion-Crest Baroque Reel Cabinet Frame */}
          <div className="relative w-full max-w-[418px] aspect-[868/516] max-h-[246px] mx-auto flex items-center justify-center">
            {/* Subtle warm royal glow behind frame */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-[8%] rounded-2xl bg-amber-400/18 blur-2xl"
            />

            {/* Mechanical Gold Pull-Lever Peek (Right Side) */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute right-[2%] top-[24%] z-0 transition-transform duration-300 ease-out ${
                isSpinning ? 'translate-y-7 rotate-12' : 'translate-y-0 rotate-0'
              }`}
            >
              <div className="w-4 h-4 rounded-full bg-gradient-to-br from-[#FFFBEB] via-[#FACC15] to-[#92400E] border border-[#78350F] shadow-[0_3px_10px_rgba(0,0,0,0.75)]" />
              <div className="mx-auto w-1.5 h-12 -mt-1 rounded-b-full bg-gradient-to-r from-[#FDE047] via-[#D97706] to-[#78350F] border-x border-[#451A03]" />
            </div>

            {/* Inner 3 Cylindrical Spinning Reels Window (aligned exactly inside reel_frame.png hollow opening) */}
            <div
              className="absolute z-10 grid grid-cols-3 gap-[3px] bg-gradient-to-b from-[#2A0E4D] via-[#F59E0B]/45 to-[#2A0E4D] overflow-hidden shadow-[inset_0_8px_20px_rgba(0,0,0,0.9)]"
              style={{
                top: '23.8%',
                bottom: '23.2%',
                left: '13.0%',
                right: '13.0%',
              }}
            >
              {/* Soft curved glass reflection sweep over the 3 reels */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-5 z-30 bg-gradient-to-b from-white/25 via-white/5 to-transparent"
              />

              {/* Gold glowing Win Payline Beam */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 z-20 transition-opacity duration-200 ${
                  lastWin && lastWin.matchedCount > 0 ? 'opacity-100' : 'opacity-0'
                }`}
                style={{ height: `${SYMBOL_CELL_H}px` }}
              >
                <div
                  className="h-full border-y-2 border-[#FDE047] bg-amber-300/18 shadow-[0_0_24px_rgba(250,204,21,0.72)]"
                  style={{
                    width: lastWin?.matchedCount === 2 ? '66.66%' : '100%',
                  }}
                />
              </div>

              {reels.map((reel, rIdx) => {
                const idx = rIdx as 0 | 1 | 2;
                const winSpotlight = isWinningReel(idx);
                return (
                  <div
                    key={reel.id}
                    className={`relative h-full overflow-hidden ${
                      reel.anticipationGlow ? 'ring-2 ring-inset ring-amber-400/95' : ''
                    }`}
                    style={{
                      // Warm royal ivory-pearl drum curvature so 3D gold/ruby/fruit sprites POP sharply
                      background:
                        'linear-gradient(180deg, #2D1838 0%, #7C6688 9%, #D7CCD8 22%, #FFFDF8 46%, #FFFFFF 52%, #EDE3D8 76%, #887082 91%, #2E1838 100%)',
                    }}
                  >
                    {/* 3D Side Bevel & Cylinder Depth Shadows */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 z-10"
                      style={{
                        boxShadow:
                          'inset 8px 0 12px -6px rgba(24,8,44,0.38), inset -8px 0 12px -6px rgba(24,8,44,0.38), inset 0 16px 18px -8px rgba(10,3,28,0.72), inset 0 -16px 18px -8px rgba(10,3,28,0.72)',
                      }}
                    />

                    {/* Continuous Vertical Reel Strip — updated directly via DOM ref for tear-free 60fps */}
                    <div
                      ref={(el) => {
                        reelStripRefs.current[rIdx] = el;
                      }}
                      className="slots-reel-strip relative flex flex-col items-center will-change-transform"
                      style={{
                        top: `calc(50% - ${SYMBOL_CELL_H * 1.5}px)`,
                        transform: `translate3d(0, ${reel.offsetY}px, 0)`,
                        backfaceVisibility: 'hidden',
                        WebkitBackfaceVisibility: 'hidden',
                      }}
                    >
                      {reel.strip.map((sym, cellIdx) => {
                        const isCenterRestingCell = !reel.spinning && cellIdx === 1;
                        return (
                          <div
                            key={`${reel.id}-${cellIdx}`}
                            className="w-full flex items-center justify-center shrink-0"
                            style={{ height: `${SYMBOL_CELL_H}px` }}
                          >
                            <div
                              className={`transition-transform duration-300 ${
                                isCenterRestingCell && winSpotlight ? 'scale-110' : 'scale-100'
                              }`}
                            >
                              <SlotSymbol3D
                                symbol={sym}
                                className="w-[54px] h-[54px] sm:w-[58px] sm:h-[58px]"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Real Carved 24K Gold Baroque Lion-Crest Frame Overlay */}
            <img
              src="/assets/games/slots3d/reel_frame.png"
              alt=""
              aria-hidden="true"
              draggable={false}
              decoding="async"
              className="pointer-events-none select-none absolute inset-0 w-full h-full object-fill z-20"
            />

            {/* Floating Win Readout Ribbon tucked cleanly under bottom gold clasp */}
            {lastWin && lastWin.amount > 0 && (
              <div
                key={lastWin.key}
                className="pointer-events-none absolute bottom-[2%] left-1/2 -translate-x-1/2 z-30 flex items-center justify-center gap-1.5 px-4 py-1 rounded-full border border-[#FEF08A] bg-gradient-to-r from-[#581C87]/95 via-[#9333EA]/95 to-[#581C87]/95 shadow-[0_0_20px_rgba(250,204,21,0.7)] animate-pulse whitespace-nowrap"
              >
                <span className="text-[11px] font-black text-[#FEF08A] [text-shadow:0_1px_2px_rgba(0,0,0,0.85)]">
                  {lastWin.isJackpot ? '🔥 JACKPOT!' : `x${lastWin.multiplier}`}
                </span>
                <CoinEmblem3D className="w-3.5 h-3.5 shrink-0" />
                <span className="text-[13px] font-black text-white tabular-nums [text-shadow:0_1px_2px_rgba(0,0,0,0.85)]">
                  +{lastWin.amount.toLocaleString('en-US')}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Toast feedback (if insufficient coins, etc.) */}
        {toastMsg && (
          <div className="absolute bottom-[112px] left-1/2 -translate-x-1/2 z-40 px-4 py-1.5 rounded-full bg-[#1B0946]/95 border border-amber-400/75 text-amber-200 text-xs font-black shadow-2xl whitespace-nowrap flex items-center gap-2">
            <span>{toastMsg}</span>
            {onOpenRecharge && (
              <button
                type="button"
                onClick={onOpenRecharge}
                className="px-2.5 py-0.5 rounded-full bg-amber-400 text-[#1B0946] text-[11px] font-black cursor-pointer"
              >
                شحن
              </button>
            )}
          </div>
        )}

        {/* BOTTOM ROYAL 24K GOLD & VELVET CONSOLE DECK */}
        <div dir="ltr" className="relative z-30 shrink-0 pt-0.5">
          {/* Curved Center Arch Readout: 0 / اربح اليوم */}
          <div className="relative mx-auto w-[58%] max-w-[220px] -mb-2.5 z-10 flex flex-col items-center">
            <div
              className="w-full rounded-t-[28px] border-t-2 border-x-2 border-[#FACC15]/85 pt-1 pb-2 flex flex-col items-center justify-center shadow-[0_-6px_20px_rgba(245,158,11,0.3),inset_0_2px_0_rgba(255,255,255,0.28)]"
              style={{
                background: 'linear-gradient(180deg, #581C87 0%, #2E1065 58%, #150533 100%)',
              }}
            >
              <div className="flex items-center justify-center gap-1">
                <CoinEmblem3D className="w-3.5 h-3.5 shrink-0" />
                <span className="text-[14px] font-black text-white tabular-nums leading-tight [text-shadow:0_1.5px_2px_rgba(0,0,0,0.85)]">
                  {formattedDailyWin}
                </span>
              </div>
              <span className="text-[10px] font-black text-[#FDE047] tracking-tight leading-none [text-shadow:0_1px_2px_rgba(0,0,0,0.85)]">
                اربح اليوم
              </span>
            </div>
          </div>

          {/* Main Sculpted Royal Obsidian-Gold Console Bar */}
          <div
            className="relative px-2 pt-2 pb-2.5 border-t-[2.5px] border-[#FDE047] shadow-[0_-8px_28px_rgba(245,158,11,0.3),inset_0_2px_0_rgba(255,255,255,0.32)] flex items-center justify-between gap-1 rounded-t-[20px]"
            style={{
              background:
                'linear-gradient(180deg, #3B126E 0%, #240A4A 38%, #14052C 82%, #0A0218 100%)',
            }}
          >
            {/* 1. LEFT: App Gold Coin Emblem (CoinEmblem3D) in 24K Gold Socket + Balance Capsule */}
            <button
              type="button"
              onClick={() => onOpenRecharge?.()}
              title="رصيدك الموحد — اضغط للشحن"
              className="flex flex-col items-center shrink-0 cursor-pointer active:scale-95 transition-transform group"
            >
              <div className="relative w-[42px] h-[42px] rounded-full p-[3px] bg-gradient-to-b from-[#FFFBEB] via-[#F59E0B] to-[#78350F] shadow-[0_4px_10px_rgba(0,0,0,0.75),inset_0_1px_2px_rgba(255,255,255,0.85)] -mb-1.5 z-10">
                <div className="w-full h-full rounded-full p-[2px] bg-gradient-to-b from-[#3B0764] to-[#120329] flex items-center justify-center">
                  <CoinEmblem3D className="w-full h-full" />
                </div>
              </div>
              <div className="min-w-[64px] px-2 py-[2px] rounded-full bg-[#09021C]/95 border border-[#FACC15]/55 text-center shadow-[inset_0_2px_5px_rgba(0,0,0,0.9),0_2px_6px_rgba(0,0,0,0.5)]">
                <span className="text-[11px] font-black text-[#FEF08A] tabular-nums">
                  {formattedBalance}
                </span>
              </div>
            </button>

            {/* 2. CENTER-LEFT: Sculpted 24K Gold Glossy Bet Stepper (- | 3,000 | +) */}
            <div className="flex items-center">
              <button
                type="button"
                onClick={() => handleStepBet(-1)}
                disabled={isSpinning || betAmount <= BET_STEPS[0]}
                aria-label="تقليل الرهان"
                className="relative z-10 w-[38px] h-[38px] rounded-[11px] border-[2px] border-[#FEF9C3] ring-2 ring-inset ring-[#92400E]/45 shadow-[0_3px_0_#78350F,0_6px_12px_rgba(0,0,0,0.65),inset_0_2px_2px_rgba(255,255,255,0.85)] active:translate-y-[2.5px] active:shadow-[0_1px_0_#78350F,0_3px_6px_rgba(0,0,0,0.5)] disabled:opacity-55 transition-all cursor-pointer flex items-center justify-center overflow-hidden"
                style={{
                  background:
                    'linear-gradient(180deg, #FFFBEB 0%, #FDE047 26%, #F59E0B 64%, #D97706 90%, #92400E 100%)',
                }}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-[2px] inset-x-1 h-[36%] rounded-t-[7px] bg-gradient-to-b from-white/75 to-white/10"
                />
                <span className="relative z-10 w-[15px] h-[4.5px] rounded-full bg-[#451A03] shadow-[0_1px_0_rgba(255,255,255,0.55)]" />
              </button>

              <div className="-mx-1.5 px-2.5 py-1 min-w-[78px] bg-[#0B021F]/95 border-y-2 border-[#FACC15]/80 text-center shadow-[inset_0_3px_8px_rgba(0,0,0,0.95)] flex items-center justify-center gap-1">
                <CoinEmblem3D className="w-3.5 h-3.5 shrink-0" />
                <span className="text-[13px] font-black text-white tabular-nums drop-shadow">
                  {formattedBet}
                </span>
              </div>

              <button
                type="button"
                onClick={() => handleStepBet(1)}
                disabled={isSpinning || betAmount >= BET_STEPS[BET_STEPS.length - 1]}
                aria-label="زيادة الرهان"
                className="relative z-10 w-[38px] h-[38px] rounded-[11px] border-[2px] border-[#FEF9C3] ring-2 ring-inset ring-[#92400E]/45 shadow-[0_3px_0_#78350F,0_6px_12px_rgba(0,0,0,0.65),inset_0_2px_2px_rgba(255,255,255,0.85)] active:translate-y-[2.5px] active:shadow-[0_1px_0_#78350F,0_3px_6px_rgba(0,0,0,0.5)] disabled:opacity-55 transition-all cursor-pointer flex items-center justify-center overflow-hidden"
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
                  className="relative z-10 text-[22px] font-black text-[#451A03] leading-none"
                  style={{ textShadow: '0 1px 0 rgba(255,255,255,0.55)' }}
                >
                  +
                </span>
              </button>
            </div>

            {/* 3. CENTER-RIGHT: Sculpted 24K Gold Turbo Button (سريع) */}
            <button
              type="button"
              onClick={() => {
                audioRef.current?.unlockAndStartMusic();
                audioRef.current?.playClick();
                setIsTurbo((v) => !v);
              }}
              aria-pressed={isTurbo}
              className={`relative w-[46px] h-[38px] rounded-[11px] border-[2px] ring-2 ring-inset transition-all active:translate-y-[2.5px] cursor-pointer flex flex-col items-center justify-center overflow-hidden ${
                isTurbo
                  ? 'border-[#FFFBEB] ring-[#92400E]/50 shadow-[0_3px_0_#78350F,0_0_18px_rgba(250,204,21,0.9)]'
                  : 'border-[#FEF9C3] ring-[#92400E]/40 shadow-[0_3px_0_#78350F,0_6px_12px_rgba(0,0,0,0.65)]'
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
                size={15}
                className={`relative z-10 drop-shadow ${
                  isTurbo ? 'text-white fill-white' : 'text-[#451A03] fill-[#451A03]'
                }`}
              />
              <span
                className={`relative z-10 text-[9.5px] font-black leading-none mt-0.5 px-1.5 py-[1px] rounded-full ${
                  isTurbo
                    ? 'text-white bg-[#7C2D12]/80'
                    : 'text-[#451A03]'
                }`}
              >
                سريع
              </span>
            </button>

            {/* 4. RIGHT: Sculpted 3D Emerald Jewel SPIN / STOP Orb in Heavy 24K Gold Bezel */}
            {(() => {
              const isSpinStopLocked = !isAutoSpin && isReelsSpinning && !canSlamStop && !winCelebration;
              const showStopBtn = !isAutoSpin && isReelsSpinning && canSlamStop && !winCelebration;
              return (
                <div
                  className={`relative p-[3.5px] rounded-full shrink-0 shadow-[0_5px_0_#78350F,0_10px_22px_rgba(0,0,0,0.85)] ${
                    isAutoSpin
                      ? 'bg-gradient-to-b from-[#FFFBEB] via-[#F59E0B] to-[#78350F]'
                      : showStopBtn
                        ? 'bg-gradient-to-b from-[#FEF08A] via-[#DC2626] to-[#78350F]'
                        : 'bg-gradient-to-b from-[#FFFBEB] via-[#FACC15] to-[#92400E]'
                  }`}
                >
                  <button
                    type="button"
                    disabled={isSlamStopping || Boolean(winCelebration) || isSpinStopLocked}
                    onPointerDown={handleSpinPointerDown}
                    onPointerUp={handleSpinPointerUp}
                    onPointerLeave={cancelHoldLoop}
                    onPointerCancel={cancelHoldLoop}
                    className={`relative w-[56px] h-[56px] rounded-full border-2 flex flex-col items-center justify-center transition-transform active:scale-95 disabled:opacity-75 disabled:active:scale-100 cursor-pointer disabled:cursor-not-allowed overflow-hidden ${
                      isAutoSpin
                        ? 'border-[#FFFBEB]'
                        : showStopBtn
                          ? 'border-[#FECACA]'
                          : 'border-[#D9F99D]'
                    }`}
                    style={{
                      background: isAutoSpin
                        ? 'radial-gradient(circle at 50% 22%, #FFFBEB 0%, #FDE047 32%, #F59E0B 68%, #92400E 100%)'
                        : showStopBtn
                          ? 'radial-gradient(circle at 50% 22%, #FEF2F2 0%, #F87171 30%, #DC2626 66%, #7F1D1D 100%)'
                          : 'radial-gradient(circle at 50% 22%, #ECFCCB 0%, #4ADE80 30%, #16A34A 66%, #14532D 100%)',
                      boxShadow: showStopBtn
                        ? 'inset 0 3px 6px rgba(255,255,255,0.7), inset 0 -5px 8px rgba(127,29,29,0.85)'
                        : 'inset 0 3px 6px rgba(255,255,255,0.75), inset 0 -5px 8px rgba(5,46,22,0.85)',
                    }}
                  >
                    {/* Curved Upper Dome Glass Highlight */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-[2.5px] inset-x-2 h-[38%] rounded-full bg-gradient-to-b from-white/75 to-white/5"
                    />

                    {/* Radial progress ring when holding for Auto-Spin */}
                    {holdProgress > 0 && (
                      <svg
                        viewBox="0 0 64 64"
                        className="pointer-events-none absolute inset-0 w-full h-full -rotate-90 z-20"
                        aria-hidden="true"
                      >
                        <circle
                          cx="32"
                          cy="32"
                          r="28"
                          fill="none"
                          stroke="#FEF08A"
                          strokeWidth="4"
                          strokeDasharray={175.9}
                          strokeDashoffset={175.9 * (1 - holdProgress)}
                          strokeLinecap="round"
                        />
                      </svg>
                    )}

                    <span
                      className="relative z-10 text-[15.5px] font-black tracking-tight text-white leading-none"
                      style={{
                        textShadow: showStopBtn
                          ? '0 2px 3px rgba(69,10,10,0.9)'
                          : '0 2px 3px rgba(5,46,22,0.9)',
                      }}
                    >
                      {isAutoSpin ? 'AUTO' : showStopBtn ? 'STOP' : 'SPIN'}
                    </span>
                    <span
                      className="relative z-10 text-[6.5px] font-black text-[#FEF08A] leading-tight mt-0.5 px-1 text-center"
                      dir={dir}
                      style={{ textShadow: '0 1px 2px rgba(0,0,0,0.85)' }}
                    >
                      {isAutoSpin
                        ? 'اضغط للإيقاف'
                        : isSpinStopLocked
                          ? 'جاري الدوران...'
                          : showStopBtn
                            ? isSlamStopping
                              ? 'جاري التوقف...'
                              : 'اضغط للإيقاف'
                            : 'انتظر للتشغيل التلقائي'}
                    </span>
                  </button>
                </div>
              );
            })()}
          </div>
        </div>

        {/* BIG WIN / MEGA WIN / SUPER WIN Celebration Overlay */}
        {winCelebration && (
          <SlotsWinCelebration
            key={winCelebration.key}
            tier={winCelebration.tier}
            amount={winCelebration.amount}
            multiplier={winCelebration.multiplier}
            isJackpot={winCelebration.isJackpot}
            isTurbo={isTurbo}
            isPerformanceMode={isPerformanceMode}
            onTickSound={() => audioRef.current?.playCoinCountTick()}
            onComplete={() => {
              setWinCelebration(null);
              if (celebrationDoneResolverRef.current) {
                celebrationDoneResolverRef.current();
                celebrationDoneResolverRef.current = null;
              }
            }}
          />
        )}
      </div>
      {/* Clean empty bottom safe-area continuation so game cabinet stays naturally proportioned */}
      <div
        aria-hidden="true"
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-[440px] shrink-0 bg-[#0B0530]"
        style={{ height: 'var(--safe-bottom, env(safe-area-inset-bottom, 0px))' }}
      />

      {/* Ornate Gold-Framed Info / Paytable / Probabilities / Rules Modal */}
      <SlotsInfoModal
        isOpen={infoModalTab !== null}
        activeTab={infoModalTab || 'paytable'}
        onChangeTab={(tab) => {
          audioRef.current?.playClick();
          setInfoModalTab(tab);
        }}
        onClose={() => {
          audioRef.current?.playClick();
          setInfoModalTab(null);
        }}
      />
    </div>
  );
};

export const SlotsSpinGame = React.memo(SlotsSpinGameInner);
