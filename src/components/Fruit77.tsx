import React, { useState, useEffect, useRef, useCallback } from 'react';
import { X, HelpCircle, Volume2, VolumeX, Plus, Info, Clock, RotateCcw, Music } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { getUnifiedBalance, syncUnifiedBalance } from '../utils/wallet.ts';
import { getAuthHeaders } from '../utils/authToken.ts';
import { CoinEmblem3D } from './CoinEmblem3D.tsx';
import { FoodItemArt, FOOD_IMAGE_MAP, RealisticPokerChip, PokerChipVariant } from './GameArtwork.tsx';
import fruit77StageBg from '../assets/images/fruit77_stage_clean_1795043660307.jpg';
import { useAppI18n } from '../utils/i18n.tsx';

interface Fruit77Props {
  onClose: () => void;
  currentUser?: any;
  onUpdateUser?: (updated: any) => void;
  onOpenRecharge?: () => void;
  isPerformanceMode?: boolean;
}

interface Segment {
  type: 'watermelon' | 'mango' | '77';
  icon: string;
  mult: number;
}

const segments: Segment[] = [
  { type: '77', icon: '77', mult: 8 },
  { type: 'watermelon', icon: '🍉', mult: 2 },
  { type: 'mango', icon: '🥭', mult: 2 },
  { type: 'watermelon', icon: '🍉', mult: 2 },
  { type: 'mango', icon: '🥭', mult: 2 },
  { type: 'watermelon', icon: '🍉', mult: 2 },
  { type: 'mango', icon: '🥭', mult: 2 },
  { type: 'watermelon', icon: '🍉', mult: 2 },
];

function formatCompactCoins(amount: number): string {
  if (amount >= 1000000) {
    return `${(amount / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (amount >= 1000) {
    return `${(amount / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return `${amount}`;
}

const EPOCH_MS = 26500;
const BETTING_MS = 18000;

function getRoundNumberForEpoch(epoch: number): number {
  const epochStartMs = epoch * EPOCH_MS;
  const d = new Date(epochStartMs);
  const dayStartMs = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.max(1, Math.floor((epochStartMs - dayStartMs) / EPOCH_MS) + 1);
}

const WheelWedgesSvg: React.FC = React.memo(() => (
  <svg viewBox="0 0 100 100" className="w-full h-full pointer-events-none">
    <defs>
      <linearGradient id="f77-indigo" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#1E2B6F" />
        <stop offset="100%" stopColor="#0C1136" />
      </linearGradient>
      <linearGradient id="f77-ivory" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#FFFDF5" />
        <stop offset="100%" stopColor="#F3DFAC" />
      </linearGradient>
      <linearGradient id="f77-crimson" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#DC2626" />
        <stop offset="100%" stopColor="#7F1D1D" />
      </linearGradient>
      <radialGradient id="f77-sheen" cx="35%" cy="30%" r="70%">
        <stop offset="0%" stopColor="rgba(255,255,255,0.14)" />
        <stop offset="58%" stopColor="rgba(255,255,255,0)" />
        <stop offset="100%" stopColor="rgba(8,10,28,0.22)" />
      </radialGradient>
    </defs>

    {segments.map((seg, idx) => {
      const startAng = idx * 45;
      const endAng = (idx + 1) * 45;
      const rad1 = (startAng * Math.PI) / 180;
      const rad2 = (endAng * Math.PI) / 180;
      const R = 50;
      const x1 = 50 + R * Math.cos(rad1);
      const y1 = 50 + R * Math.sin(rad1);
      const x2 = 50 + R * Math.cos(rad2);
      const y2 = 50 + R * Math.sin(rad2);

      const fill =
        seg.type === '77'
          ? 'url(#f77-crimson)'
          : idx % 2 === 1
          ? 'url(#f77-indigo)'
          : 'url(#f77-ivory)';

      const lx1 = 50 + 49 * Math.cos(rad1);
      const ly1 = 50 + 49 * Math.sin(rad1);
      const pinX = 50 + 46.5 * Math.cos(rad1);
      const pinY = 50 + 46.5 * Math.sin(rad1);

      return (
        <g key={idx}>
          <path
            d={`M 50 50 L ${x1} ${y1} A ${R} ${R} 0 0 1 ${x2} ${y2} Z`}
            fill={fill}
            stroke="#B45309"
            strokeWidth="0.55"
          />
          <line x1="50" y1="50" x2={lx1} y2={ly1} stroke="#D97706" strokeWidth="0.75" />
          <circle cx={pinX} cy={pinY} r="1.3" fill="#FEF08A" stroke="#78350F" strokeWidth="0.4" />
        </g>
      );
    })}

    <circle cx="50" cy="50" r="49.5" fill="url(#f77-sheen)" pointerEvents="none" />
  </svg>
));

const WheelIconsLayer: React.FC = React.memo(() => (
  <>
    {segments.map((seg, idx) => {
      const midAngle = idx * 45 + 22.5;
      const radMid = (midAngle * Math.PI) / 180;
      const leftPct = 50 + 34.5 * Math.cos(radMid);
      const topPct = 50 + 34.5 * Math.sin(radMid);
      const entry = FOOD_IMAGE_MAP[seg.type];
      return (
        <div
          key={idx}
          style={{
            left: `${leftPct}%`,
            top: `${topPct}%`,
            transform: `translate(-50%, -50%) rotate(${midAngle + 90}deg)`,
          }}
          className="absolute w-[44px] h-[44px] rounded-full overflow-hidden bg-[#12163B] shadow-[0_2px_8px_rgba(0,0,0,0.52)] pointer-events-none border-[1.5px] border-[#FCD34D]"
        >
          {entry && (
            <img
              src={entry.src}
              alt={entry.label}
              draggable={false}
              decoding="async"
              className="w-full h-full object-cover scale-[1.12]"
            />
          )}
        </div>
      );
    })}
  </>
));

// Single static 2-group SVG bezel ring replacing 16 separate composited DOM LED layers
const WheelBezelLedsSvg: React.FC<{ isPerformanceMode: boolean }> = React.memo(({ isPerformanceMode }) => {
  const evenPts: Array<{ x: number; y: number }> = [];
  const oddPts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < 16; i++) {
    const angle = (i * 22.5 * Math.PI) / 180;
    const r = 107;
    const pt = { x: 116 + Math.sin(angle) * r, y: 116 - Math.cos(angle) * r };
    if (i % 2 === 0) evenPts.push(pt);
    else oddPts.push(pt);
  }
  return (
    <svg viewBox="0 0 232 232" aria-hidden="true" className="pointer-events-none absolute inset-0 w-full h-full z-20">
      <g className={isPerformanceMode ? '' : 'fruit77-led-a'}>
        {evenPts.map((pt, i) => (
          <circle key={i} cx={pt.x} cy={pt.y} r="3.1" fill="#FEF08A" stroke="rgba(0,0,0,0.45)" strokeWidth="0.9" />
        ))}
      </g>
      <g className={isPerformanceMode ? '' : 'fruit77-led-b'}>
        {oddPts.map((pt, i) => (
          <circle key={i} cx={pt.x} cy={pt.y} r="3.1" fill="#F59E0B" stroke="rgba(0,0,0,0.45)" strokeWidth="0.9" />
        ))}
      </g>
    </svg>
  );
});

interface Fruit77BetCardProps {
  type: 'watermelon' | '77' | 'mango';
  label: string;
  multText: string;
  myBet: number;
  totalBetSum: number;
  disabled: boolean;
  activeClassName: string;
  idleClassName: string;
  totalClassName: string;
  multClassName: string;
  amountClassName: string;
  labelClassName: string;
  onPlaceBet: (type: 'watermelon' | '77' | 'mango') => void;
}

const Fruit77BetCard: React.FC<Fruit77BetCardProps> = React.memo(({
  type,
  label,
  multText,
  myBet,
  totalBetSum,
  disabled,
  activeClassName,
  idleClassName,
  totalClassName,
  multClassName,
  amountClassName,
  labelClassName,
  onPlaceBet,
}) => {
  const lastPointerBetTsRef = useRef<number>(0);
  const prevMyBetRef = useRef<number>(myBet);
  const [popState, setPopState] = useState<{ seq: number; delta: number }>({ seq: 0, delta: 0 });

  useEffect(() => {
    if (myBet > prevMyBetRef.current) {
      const delta = myBet - prevMyBetRef.current;
      setPopState(prev => ({ seq: prev.seq + 1, delta }));
    }
    prevMyBetRef.current = myBet;
  }, [myBet]);

  return (
    <button
      type="button"
      disabled={disabled}
      onPointerDown={(e) => {
        if (disabled) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        lastPointerBetTsRef.current = performance.now();
        onPlaceBet(type);
      }}
      onClick={(e) => {
        if (disabled) return;
        if (e.detail !== 0 || performance.now() - lastPointerBetTsRef.current < 450) {
          return;
        }
        onPlaceBet(type);
      }}
      className={`touch-bet-zone group relative rounded-2xl pt-2 pb-2.5 px-2 min-h-[126px] border-2 border-b-[4px] transition-colors duration-75 cursor-pointer flex flex-col items-center justify-between text-center overflow-visible shadow-md ${
        myBet > 0 ? activeClassName : idleClassName
      }`}
    >
      {popState.seq > 0 && (
        <span
          key={`pop-${popState.seq}`}
          className="bet-chip-float pointer-events-none absolute -top-2.5 left-1/2 z-30 px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-300 to-amber-500 text-[#3B0D24] border border-white/85 text-[9.5px] font-black font-mono tabular-nums shadow-md whitespace-nowrap"
        >
          +{formatCompactCoins(popState.delta)}
        </span>
      )}

      <div
        key={popState.seq}
        className={`w-full flex flex-col items-center justify-between ${
          popState.seq > 0 ? 'bet-slot-pop' : ''
        }`}
      >
        <span className={totalClassName}>
          المجموع: {totalBetSum.toLocaleString()}
        </span>

        <div className="my-1 pointer-events-none">
          <FoodItemArt id={type} className="w-14 h-14" />
        </div>

        <span className={multClassName}>
          {multText}
        </span>

        <div className="mt-1.5 pt-1 border-t border-white/20 w-full text-center pointer-events-none">
          {myBet > 0 ? (
            <span className={amountClassName}>
              {myBet.toLocaleString()}
            </span>
          ) : (
            <span className={labelClassName}>{label}</span>
          )}
        </div>
      </div>
    </button>
  );
});

function Fruit77Inner({ onClose, currentUser, onUpdateUser, onOpenRecharge, isPerformanceMode = false }: Fruit77Props) {
  const { dir } = useAppI18n();
  const [balance, setBalance] = useState<number>(() => getUnifiedBalance(currentUser));
  const balanceRef = useRef<number>(balance);
  balanceRef.current = balance;
  const [bgError, setBgError] = useState(false);

  const lastSyncedBalanceRef = useRef<number>(balance);
  const initialParentCoins = getUnifiedBalance(currentUser);
  const lastProcessedParentCoinsRef = useRef<number>(initialParentCoins);
  const syncedBalancesQueueRef = useRef<number[]>([]);
  const balanceSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [selectedChip, setSelectedChip] = useState<number>(1000);
  const selectedChipRef = useRef<number>(selectedChip);
  selectedChipRef.current = selectedChip;
  const [myBets, setMyBets] = useState<Record<string, number>>({ watermelon: 0, '77': 0, mango: 0 });
  const [otherRealBets, setOtherRealBets] = useState<Record<string, number>>({ watermelon: 0, '77': 0, mango: 0 });
  const [lastBets, setLastBets] = useState<Record<string, number> | null>(null);
  const [isSpinning, setIsSpinning] = useState(false);
  const [musicEnabled, setMusicEnabled] = useState<boolean>(true);
  const musicEnabledRef = useRef<boolean>(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const soundEnabledRef = useRef<boolean>(true);

  const wheelSpinRef = useRef<HTMLDivElement | null>(null);
  const winSpotlightRef = useRef<HTMLDivElement | null>(null);
  const spinRafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const bgmAudioRef = useRef<HTMLAudioElement | null>(null);
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const syncIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const currentRotationRef = useRef<number>(0);
  const spinSoundIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const spinEndTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const popupTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const resultIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const extraAudioTimeoutsRef = useRef<NodeJS.Timeout[]>([]);
  const isMountedRef = useRef<boolean>(true);
  const isClosedRef = useRef<boolean>(false);
  const pendingBetBatchRef = useRef<Map<string, { epoch: number; betType: 'watermelon' | '77' | 'mango'; amount: number }>>(new Map());
  const inFlightBetsRef = useRef<Set<Promise<void>>>(new Set());
  const betBatchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTapAudioCtxTimeRef = useRef<number>(0);
  const tapToneStepRef = useRef<number>(0);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
    if (!soundEnabled) {
      extraAudioTimeoutsRef.current.forEach(t => clearTimeout(t));
      extraAudioTimeoutsRef.current = [];
    }
  }, [soundEnabled]);

  useEffect(() => {
    musicEnabledRef.current = musicEnabled;
    let effectActive = true;

    if (!bgmAudioRef.current) {
      const audio = new Audio('/audio/fruit_bgm.mp3');
      audio.loop = true;
      audio.preload = 'auto';
      audio.volume = isSpinningRef.current ? 0.18 : 0.36;
      bgmAudioRef.current = audio;
    }

    const audio = bgmAudioRef.current;
    let unlockHandler: (() => void) | null = null;

    const cleanupUnlock = () => {
      if (unlockHandler) {
        window.removeEventListener('pointerdown', unlockHandler, true);
        window.removeEventListener('touchstart', unlockHandler, true);
        window.removeEventListener('click', unlockHandler, true);
        unlockHandler = null;
      }
    };

    if (musicEnabled) {
      const tryPlay = () => {
        if (!effectActive || !musicEnabledRef.current || isClosedRef.current || !bgmAudioRef.current) {
          return;
        }
        bgmAudioRef.current
          .play()
          .then(() => {
            cleanupUnlock();
          })
          .catch(() => {
            if (!unlockHandler && effectActive && !isClosedRef.current) {
              unlockHandler = () => {
                if (effectActive && musicEnabledRef.current && !isClosedRef.current && bgmAudioRef.current) {
                  bgmAudioRef.current.play().then(cleanupUnlock).catch(() => {});
                }
              };
              window.addEventListener('pointerdown', unlockHandler, { capture: true, passive: true });
              window.addEventListener('touchstart', unlockHandler, { capture: true, passive: true });
              window.addEventListener('click', unlockHandler, { capture: true, passive: true });
            }
          });
      };

      tryPlay();
    } else {
      cleanupUnlock();
      try {
        audio.pause();
      } catch {}
    }

    return () => {
      effectActive = false;
      cleanupUnlock();
    };
  }, [musicEnabled]);

  useEffect(() => {
    if (bgmAudioRef.current) {
      bgmAudioRef.current.volume = isSpinning ? 0.18 : 0.36;
    }
  }, [isSpinning]);

  const [timer, setTimer] = useState(14);
  const [history, setHistory] = useState<string[]>([
    'watermelon',
    'mango',
    '77',
    'watermelon',
    'mango',
    'watermelon',
    '77',
    'mango',
    'watermelon',
    'mango',
  ]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastTone, setToastTone] = useState<'info' | 'warn' | 'win'>('info');
  const toastTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const [dailyWinTotal, setDailyWinTotal] = useState<number>(0);
  const [showFaq, setShowFaq] = useState<boolean>(false);
  const [showInfoModal, setShowInfoModal] = useState<boolean>(false);

  const showToast = (msg: string, tone: 'info' | 'warn' | 'win' = 'info', duration = 2400) => {
    setToastMessage(msg);
    setToastTone(tone);
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    toastTimeoutRef.current = setTimeout(() => {
      if (isMountedRef.current && !isClosedRef.current) {
        setToastMessage(null);
      }
    }, duration);
  };

  const roundPlayersByEpochRef = useRef<
    Map<
      number,
      Map<string, { userId: string; name: string; avatar?: string; bets: Record<string, number> }>
    >
  >(new Map());
  const processedBetIdsRef = useRef<Set<string>>(new Set());

  const ingestRemoteFruitBet = (raw: any) => {
    const betType = raw?.betType;
    const amount = Number(raw?.amount);
    const epoch = Number(raw?.epoch);
    const userId = String(raw?.userId || '').trim();
    if (!userId || !betType || !Number.isFinite(amount) || amount <= 0 || !Number.isFinite(epoch)) {
      return;
    }

    const betId = String(raw?.betId || `${userId}-${epoch}-${betType}-${amount}-${raw?.ts || ''}`);
    if (processedBetIdsRef.current.has(betId)) return;
    processedBetIdsRef.current.add(betId);
    if (processedBetIdsRef.current.size > 600) {
      const oldest = processedBetIdsRef.current.values().next().value;
      if (oldest) processedBetIdsRef.current.delete(oldest);
    }

    const myUid = String(currentUserRef.current?.id || 'anonymous');
    if (userId === myUid) return;

    let epochMap = roundPlayersByEpochRef.current.get(epoch);
    if (!epochMap) {
      epochMap = new Map();
      roundPlayersByEpochRef.current.set(epoch, epochMap);
    }
    const existingPlayer = epochMap.get(userId) || {
      userId,
      name: String(raw?.userName || 'لاعب').trim() || 'لاعب',
      avatar: raw?.userAvatar ? String(raw.userAvatar) : undefined,
      bets: { watermelon: 0, '77': 0, mango: 0 },
    };
    if (raw?.userName) existingPlayer.name = String(raw.userName);
    if (raw?.userAvatar) existingPlayer.avatar = String(raw.userAvatar);
    existingPlayer.bets[betType] = (existingPlayer.bets[betType] || 0) + amount;
    epochMap.set(userId, existingPlayer);

    for (const storedEpoch of roundPlayersByEpochRef.current.keys()) {
      if (storedEpoch < epoch - 3) {
        roundPlayersByEpochRef.current.delete(storedEpoch);
      }
    }

    const currentEpoch = Math.floor(Date.now() / EPOCH_MS);
    if (epoch === currentEpoch) {
      setOtherRealBets(prev => ({
        ...prev,
        [betType]: (prev[betType] || 0) + amount
      }));
    }
  };

  const syncFruitEpochBets = async (epoch: number) => {
    try {
      const res = await fetch(`/api/games/round-bets?game=fruit-bet&epoch=${epoch}`);
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data?.bets)) {
        data.bets.forEach((b: any) => ingestRemoteFruitBet(b));
      }
    } catch {}
  };

  useEffect(() => {
    const initialEpoch = Math.floor(Date.now() / EPOCH_MS);
    syncFruitEpochBets(initialEpoch);

    const handleOtherBet = (e: Event) => {
      const customEv = e as CustomEvent;
      if (customEv.detail) {
        ingestRemoteFruitBet(customEv.detail);
      }
    };
    const betPoll = setInterval(() => {
      if (!isMountedRef.current || isClosedRef.current || document.hidden) return;
      const nowMs = Date.now();
      const cycleMs = nowMs % EPOCH_MS;
      if (cycleMs < BETTING_MS) {
        syncFruitEpochBets(Math.floor(nowMs / EPOCH_MS));
      }
    }, 2500);

    window.addEventListener('fruit77-bet-received', handleOtherBet);
    return () => {
      clearInterval(betPoll);
      window.removeEventListener('fruit77-bet-received', handleOtherBet);
    };
  }, [currentUser?.id]);

  const [showResultPopup, setShowResultPopup] = useState<boolean>(false);
  const [resultPopupData, setResultPopupData] = useState<{
    round: number;
    winningSegment: Segment;
    myBetStatus: 'no_bet' | 'win' | 'lose';
    myWinAmount: number;
    myTotalBet: number;
    countdown: number;
    podium: Array<{
      rank: 1 | 2 | 3;
      userId: string;
      name: string;
      initials: string;
      avatar?: string;
      totalBet: number;
      winAmount: number;
      isSelf: boolean;
    }>;
  } | null>(null);

  const flushBalanceSync = useCallback(() => {
    if (balanceSyncTimerRef.current) {
      clearTimeout(balanceSyncTimerRef.current);
      balanceSyncTimerRef.current = null;
    }
    const latestBalance = balanceRef.current;
    if (currentUserRef.current && onUpdateUserRef.current && lastSyncedBalanceRef.current !== latestBalance) {
      lastSyncedBalanceRef.current = latestBalance;
      syncedBalancesQueueRef.current.push(latestBalance);
      onUpdateUserRef.current(syncUnifiedBalance(currentUserRef.current, latestBalance));
    }
  }, []);

  const scheduleBalanceSync = useCallback(() => {
    if (balanceSyncTimerRef.current) {
      clearTimeout(balanceSyncTimerRef.current);
    }
    balanceSyncTimerRef.current = setTimeout(() => {
      balanceSyncTimerRef.current = null;
      flushBalanceSync();
    }, 240);
  }, [flushBalanceSync]);

  const applyAuthoritativeBalance = useCallback((nextCoins: number) => {
    const safe = Math.max(0, Math.floor(Number(nextCoins) || 0));
    balanceRef.current = safe;
    setBalance(safe);
    if (currentUserRef.current && onUpdateUserRef.current && lastSyncedBalanceRef.current !== safe) {
      lastSyncedBalanceRef.current = safe;
      syncedBalancesQueueRef.current.push(safe);
      onUpdateUserRef.current(syncUnifiedBalance(currentUserRef.current, safe));
    }
  }, []);

  const flushPendingBetBatch = useCallback(() => {
    if (betBatchTimerRef.current) {
      clearTimeout(betBatchTimerRef.current);
      betBatchTimerRef.current = null;
    }
    if (pendingBetBatchRef.current.size === 0) return;
    const entries = Array.from(pendingBetBatchRef.current.values()) as Array<{
      epoch: number;
      betType: 'watermelon' | '77' | 'mango';
      amount: number;
    }>;
    pendingBetBatchRef.current.clear();

    const activeUser = currentUserRef.current;
    const myUid = String(activeUser?.id || 'anonymous');
    for (const item of entries) {
      if (item.amount <= 0) continue;
      const betId = `${myUid}-${item.epoch}-${item.betType}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      processedBetIdsRef.current.add(betId);
      const localPayload = {
        type: 'fruit-bet',
        betId,
        userId: myUid,
        userName: activeUser?.name || 'لاعب',
        userAvatar: activeUser?.avatar || undefined,
        betType: item.betType,
        amount: item.amount,
        epoch: item.epoch,
      };
      window.dispatchEvent(new CustomEvent('fruit77-send-bet', { detail: localPayload }));

      const reqPromise = fetch('/api/games/fruit77/bet', {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          betId,
          epoch: item.epoch,
          choiceKey: item.betType,
          amount: item.amount,
        }),
      })
        .then(async (res) => {
          const data = await res.json().catch(() => null);
          if (!res.ok) {
            if (isMountedRef.current && !isClosedRef.current) {
              const reverted = { ...myBetsRef.current };
              reverted[item.betType] = Math.max(0, (reverted[item.betType] || 0) - item.amount);
              myBetsRef.current = reverted;
              setMyBets(reverted);
              if (typeof data?.balance === 'number') {
                applyAuthoritativeBalance(data.balance);
              } else {
                applyAuthoritativeBalance(balanceRef.current + item.amount);
              }
              showToast(data?.error || 'تعذر تسجيل الرهان', 'warn', 2200);
            }
            return;
          }
          if (typeof data?.balance === 'number' && pendingBetBatchRef.current.size === 0 && isMountedRef.current && !isClosedRef.current) {
            applyAuthoritativeBalance(data.balance);
          }
        })
        .catch(() => {
          if (isMountedRef.current && !isClosedRef.current) {
            fetch('/api/wallet/me', { headers: getAuthHeaders() })
              .then((r) => (r.ok ? r.json() : null))
              .then((w) => {
                if (typeof w?.balance === 'number' && isMountedRef.current && !isClosedRef.current) {
                  applyAuthoritativeBalance(w.balance);
                }
              })
              .catch(() => {});
          }
        })
        .finally(() => {
          inFlightBetsRef.current.delete(reqPromise);
        });
      inFlightBetsRef.current.add(reqPromise);
    }
  }, [applyAuthoritativeBalance]);

  const queueFruit77Bet = useCallback((betType: 'watermelon' | '77' | 'mango', amount: number, epoch: number) => {
    const key = `${epoch}:${betType}`;
    const existing = pendingBetBatchRef.current.get(key);
    if (existing) {
      existing.amount += amount;
    } else {
      pendingBetBatchRef.current.set(key, { epoch, betType, amount });
    }
    if (betBatchTimerRef.current) {
      clearTimeout(betBatchTimerRef.current);
    }
    betBatchTimerRef.current = setTimeout(() => {
      betBatchTimerRef.current = null;
      flushPendingBetBatch();
    }, 120);
  }, [flushPendingBetBatch]);

  const stopAllAudio = () => {
    if (spinRafRef.current !== null) {
      cancelAnimationFrame(spinRafRef.current);
      spinRafRef.current = null;
    }
    if (spinSoundIntervalRef.current) {
      clearInterval(spinSoundIntervalRef.current);
      spinSoundIntervalRef.current = null;
    }
    if (spinEndTimeoutRef.current) {
      clearTimeout(spinEndTimeoutRef.current);
      spinEndTimeoutRef.current = null;
    }
    if (popupTimeoutRef.current) {
      clearTimeout(popupTimeoutRef.current);
      popupTimeoutRef.current = null;
    }
    if (resultIntervalRef.current) {
      clearInterval(resultIntervalRef.current);
      resultIntervalRef.current = null;
    }
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (syncIntervalRef.current) {
      clearInterval(syncIntervalRef.current);
      syncIntervalRef.current = null;
    }
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
      toastTimeoutRef.current = null;
    }
    if (betBatchTimerRef.current) {
      clearTimeout(betBatchTimerRef.current);
      betBatchTimerRef.current = null;
    }
    if (balanceSyncTimerRef.current) {
      clearTimeout(balanceSyncTimerRef.current);
      balanceSyncTimerRef.current = null;
    }
    extraAudioTimeoutsRef.current.forEach(t => clearTimeout(t));
    extraAudioTimeoutsRef.current = [];
    if (bgmAudioRef.current) {
      try {
        bgmAudioRef.current.pause();
        bgmAudioRef.current.currentTime = 0;
        bgmAudioRef.current.src = '';
      } catch {}
      bgmAudioRef.current = null;
    }
    try {
      if (masterGainRef.current && audioCtxRef.current) {
        try {
          masterGainRef.current.gain.setValueAtTime(0, audioCtxRef.current.currentTime);
          masterGainRef.current.disconnect();
        } catch {}
      }
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close().catch(() => {});
      }
    } catch {}
    masterGainRef.current = null;
    audioCtxRef.current = null;
  };

  useEffect(() => {
    isMountedRef.current = true;
    isClosedRef.current = false;
    return () => {
      flushPendingBetBatch();
      flushBalanceSync();
      isMountedRef.current = false;
      isClosedRef.current = true;
      stopAllAudio();
    };
  }, [flushPendingBetBatch, flushBalanceSync]);

  const handleClose = () => {
    if (isClosedRef.current) return;
    flushPendingBetBatch();
    flushBalanceSync();
    isClosedRef.current = true;
    isMountedRef.current = false;
    stopAllAudio();
    onClose();
  };

  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;
  const onUpdateUserRef = useRef(onUpdateUser);
  onUpdateUserRef.current = onUpdateUser;

  useEffect(() => {
    if (lastSyncedBalanceRef.current !== balance) {
      scheduleBalanceSync();
    }
  }, [balance, scheduleBalanceSync]);

  const parentCoins = getUnifiedBalance(currentUser);
  useEffect(() => {
    if (parentCoins !== lastProcessedParentCoinsRef.current) {
      const parentVal = parentCoins;
      const prevParent = lastProcessedParentCoinsRef.current;
      lastProcessedParentCoinsRef.current = parentVal;

      const index = syncedBalancesQueueRef.current.indexOf(parentVal);
      if (index !== -1) {
        syncedBalancesQueueRef.current = syncedBalancesQueueRef.current.slice(index + 1);
      } else if (balanceSyncTimerRef.current) {
        const delta = parentVal - prevParent;
        const nextLocal = Math.max(0, balanceRef.current + delta);
        balanceRef.current = nextLocal;
        setBalance(nextLocal);
        syncedBalancesQueueRef.current = [];
        flushBalanceSync();
      } else {
        balanceRef.current = parentVal;
        setBalance(parentVal);
        lastSyncedBalanceRef.current = parentVal;
        syncedBalancesQueueRef.current = [];
      }
    }
  }, [parentCoins, flushBalanceSync]);

  const isSpinningRef = useRef<boolean>(false);
  const lastSpunEpochRef = useRef<number>(-1);
  const myBetsRef = useRef(myBets);
  myBetsRef.current = myBets;

  useEffect(() => {
    syncIntervalRef.current = setInterval(() => {
      if (!isMountedRef.current || isClosedRef.current) return;
      const nowMs = Date.now();
      const cycleMs = nowMs % EPOCH_MS;
      const currentEpoch = Math.floor(nowMs / EPOCH_MS);

      if (cycleMs < BETTING_MS) {
        const calculatedTimer = 18 - Math.floor(cycleMs / 1000);
        setTimer(prev => (prev !== calculatedTimer ? calculatedTimer : prev));

        if (isSpinningRef.current) {
          if (spinRafRef.current !== null) {
            cancelAnimationFrame(spinRafRef.current);
            spinRafRef.current = null;
          }
          setIsSpinning(false);
          isSpinningRef.current = false;
          setShowResultPopup(false);
          if (resultIntervalRef.current) {
            clearInterval(resultIntervalRef.current);
            resultIntervalRef.current = null;
          }
          if (winSpotlightRef.current) {
            winSpotlightRef.current.style.opacity = '0';
          }
          const resetBets = { watermelon: 0, '77': 0, mango: 0 };
          myBetsRef.current = resetBets;
          setMyBets(resetBets);
          setOtherRealBets({ watermelon: 0, '77': 0, mango: 0 });
          if (currentRotationRef.current >= 360) {
            const normalized = ((currentRotationRef.current % 360) + 360) % 360;
            currentRotationRef.current = normalized;
            if (wheelSpinRef.current) {
              wheelSpinRef.current.style.transform = `rotate3d(0, 0, 1, ${normalized.toFixed(3)}deg)`;
            }
          }
        }
      } else {
        setTimer(prev => (prev === 0 ? prev : 0));

        if (!isSpinningRef.current && lastSpunEpochRef.current !== currentEpoch) {
          lastSpunEpochRef.current = currentEpoch;
          isSpinningRef.current = true;
          setIsSpinning(true);
          triggerSpin(currentEpoch);
        }
      }
    }, 250);

    return () => {
      if (syncIntervalRef.current) {
        clearInterval(syncIntervalRef.current);
        syncIntervalRef.current = null;
      }
    };
  }, []);

  const playSound = (freq: number, dur: number, type: OscillatorType = 'sine', staggerMultiTap = false) => {
    if (!soundEnabledRef.current || !isMountedRef.current || isClosedRef.current) return;
    try {
      if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const master = ctx.createGain();
        master.gain.setValueAtTime(1, ctx.currentTime);
        master.connect(ctx.destination);
        audioCtxRef.current = ctx;
        masterGainRef.current = master;
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      let startAt = ctx.currentTime;
      if (staggerMultiTap) {
        if (startAt <= lastTapAudioCtxTimeRef.current + 0.022) {
          startAt = Math.min(ctx.currentTime + 0.09, lastTapAudioCtxTimeRef.current + 0.024);
        }
        lastTapAudioCtxTimeRef.current = startAt;
      }
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, startAt);
      gain.gain.setValueAtTime(0.08, startAt);
      gain.gain.exponentialRampToValueAtTime(0.001, startAt + dur);

      osc.connect(gain);
      gain.connect(masterGainRef.current || ctx.destination);

      osc.start(startAt);
      osc.stop(startAt + dur);
    } catch {}
  };

  const triggerSpin = async (epoch: number) => {
    if (!isMountedRef.current || isClosedRef.current) return;
    flushPendingBetBatch();
    if (inFlightBetsRef.current.size > 0) {
      await Promise.allSettled(Array.from(inFlightBetsRef.current));
    }
    if (!isMountedRef.current || isClosedRef.current) return;

    setShowResultPopup(false);
    if (winSpotlightRef.current) {
      winSpotlightRef.current.style.opacity = '0';
    }
    setToastMessage(null);
    setTimeout(() => {
      if (isMountedRef.current && !isClosedRef.current) {
        syncFruitEpochBets(epoch);
      }
    }, 240);
    setTimeout(() => {
      if (isMountedRef.current && !isClosedRef.current) {
        syncFruitEpochBets(epoch);
      }
    }, 1650);

    setLastBets({ ...myBetsRef.current });

    // Authoritative server CSPRNG settlement
    let serverSettleData: {
      result?: { key: string; mult: number; label: string };
      myPayout?: number;
      myTotalBet?: number;
      balance?: number;
      winners?: Array<{
        rank: 1 | 2 | 3;
        userId: string;
        name: string;
        initials: string;
        avatar?: string;
        totalBet: number;
        winAmount: number;
        isSelf: boolean;
      }>;
    } | null = null;

    try {
      const settleRes = await fetch('/api/games/fruit77/settle', {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ epoch }),
      });
      if (settleRes.ok) {
        serverSettleData = await settleRes.json();
      } else {
        const roundRes = await fetch(`/api/games/fruit77/round?epoch=${epoch}`);
        if (roundRes.ok) {
          const rJson = await roundRes.json();
          if (rJson?.result) serverSettleData = { result: rJson.result };
        }
      }
    } catch {}
    if (!isMountedRef.current || isClosedRef.current) return;

    const serverKey = serverSettleData?.result?.key as ('watermelon' | 'mango' | '77') | undefined;
    const matchingIndices = serverKey
      ? segments.map((seg, i) => (seg.type === serverKey ? i : -1)).filter((i) => i >= 0)
      : [];
    const fallbackIdx = Math.floor(((Math.sin(epoch) * 10000) % 1 + 1) % 1 * segments.length);
    const randIdx =
      matchingIndices.length > 0
        ? matchingIndices[Math.abs(epoch) % matchingIndices.length]
        : fallbackIdx;
    const resultSegment = segments[randIdx];

    const segmentAngle = 360 / segments.length;
    const midAngle = randIdx * segmentAngle + segmentAngle / 2;
    let targetAngle = 270 - midAngle;
    if (targetAngle < 0) targetAngle += 360;

    const startRotation = currentRotationRef.current;
    const extraSpins = 360 * 5;
    const currentAngle = ((startRotation % 360) + 360) % 360;
    let angleDiff = targetAngle - currentAngle;
    if (angleDiff <= 0) angleDiff += 360;
    const deltaRotation = extraSpins + angleDiff;
    const targetRotation = startRotation + deltaRotation;
    currentRotationRef.current = targetRotation;

    if (spinRafRef.current !== null) {
      cancelAnimationFrame(spinRafRef.current);
      spinRafRef.current = null;
    }
    if (spinSoundIntervalRef.current) {
      clearInterval(spinSoundIntervalRef.current);
      spinSoundIntervalRef.current = null;
    }
    if (spinEndTimeoutRef.current) clearTimeout(spinEndTimeoutRef.current);
    if (popupTimeoutRef.current) clearTimeout(popupTimeoutRef.current);
    extraAudioTimeoutsRef.current.forEach(t => clearTimeout(t));
    extraAudioTimeoutsRef.current = [];

    const finishWheelSpin = () => {
      if (!isMountedRef.current || isClosedRef.current) return;
      if (winSpotlightRef.current) {
        winSpotlightRef.current.style.opacity = '1';
      }

      setHistory(prev => [resultSegment.type, ...prev.slice(0, 14)]);

      const currentBets = myBetsRef.current;
      const localTotalBet = currentBets.watermelon + currentBets['77'] + currentBets.mango;
      const myTotalBet = typeof serverSettleData?.myTotalBet === 'number' && serverSettleData.myTotalBet > 0
        ? serverSettleData.myTotalBet
        : localTotalBet;
      const winAmount = typeof serverSettleData?.myPayout === 'number'
        ? serverSettleData.myPayout
        : 0;

      if (typeof serverSettleData?.balance === 'number') {
        applyAuthoritativeBalance(serverSettleData.balance);
      }
      if (winAmount > 0) {
        setDailyWinTotal(prev => prev + winAmount);
      }

      const myBetStatus = myTotalBet === 0 ? 'no_bet' : winAmount > 0 ? 'win' : 'lose';
      const myUid = String(currentUserRef.current?.id || 'anonymous');
      const selfRawName = String(currentUserRef.current?.name || '').trim();
      const selfDisplayName = selfRawName && selfRawName !== 'مستخدم جديد' ? selfRawName : 'أنت';

      const buildFruit77Podium = () => {
        if (Array.isArray(serverSettleData?.winners) && serverSettleData.winners.length > 0) {
          return serverSettleData.winners;
        }
        const participantsMap = new Map<string, {
          userId: string;
          name: string;
          avatar?: string;
          totalBet: number;
          winAmount: number;
          isPlayer: boolean;
        }>();

        if (myTotalBet > 0) {
          participantsMap.set(myUid, {
            userId: myUid,
            name: selfDisplayName,
            avatar: currentUserRef.current?.avatar || undefined,
            totalBet: myTotalBet,
            winAmount,
            isPlayer: true
          });
        }

        const epochPlayers = roundPlayersByEpochRef.current.get(epoch);
        if (epochPlayers) {
          epochPlayers.forEach((player) => {
            if (player.userId === myUid) return;
            const remoteTotalBet = Object.values(player.bets).reduce((acc, v) => acc + (Number(v) || 0), 0);
            if (remoteTotalBet <= 0) return;
            const remoteWin = (player.bets[resultSegment.type] || 0) * resultSegment.mult;
            participantsMap.set(player.userId, {
              userId: player.userId,
              name: player.name,
              avatar: player.avatar,
              totalBet: remoteTotalBet,
              winAmount: remoteWin,
              isPlayer: false
            });
          });
        }

        const roundWinnersOnly = Array.from(participantsMap.values())
          .filter((p) => p.winAmount > 0)
          .sort((a, b) => {
            if (a.winAmount !== b.winAmount) return b.winAmount - a.winAmount;
            return b.totalBet - a.totalBet;
          });

        return roundWinnersOnly.slice(0, 3).map((p, idx) => ({
          rank: (idx + 1) as 1 | 2 | 3,
          userId: p.userId,
          name: p.name,
          initials: p.name.slice(0, 2) || 'لا',
          avatar: p.avatar,
          totalBet: p.totalBet,
          winAmount: p.winAmount,
          isSelf: p.isPlayer
        }));
      };

      const podium = buildFruit77Podium();
      const currentRound = getRoundNumberForEpoch(epoch);

      playSound(640, 0.06, 'sine');

      const arabicNames = {
        watermelon: 'البطيخ',
        mango: 'المانجو',
        '77': '77 الملكية'
      };
      showToast(`النتيجة: ${arabicNames[resultSegment.type]}`, 'info', 2000);

      if (resultIntervalRef.current) {
        clearInterval(resultIntervalRef.current);
        resultIntervalRef.current = null;
      }

      popupTimeoutRef.current = setTimeout(() => {
        if (!isMountedRef.current || isClosedRef.current) return;
        const overlayDurationMs = Math.min(4000, Math.max(1200, EPOCH_MS - (Date.now() % EPOCH_MS) - 180));
        const overlayShownAt = Date.now();

        setResultPopupData({
          round: currentRound,
          winningSegment: resultSegment,
          myBetStatus: myBetStatus as any,
          myWinAmount: winAmount,
          myTotalBet,
          countdown: Math.max(1, Math.ceil(overlayDurationMs / 1000)),
          podium
        });
        setShowResultPopup(true);

        syncFruitEpochBets(epoch).then(() => {
          if (!isMountedRef.current || isClosedRef.current) return;
          const freshPodium = buildFruit77Podium();
          setResultPopupData((prev) => {
            if (!prev || prev.round !== currentRound) return prev;
            const same =
              prev.podium.length === freshPodium.length &&
              prev.podium.every((p, idx) => p.userId === freshPodium[idx]?.userId && p.winAmount === freshPodium[idx]?.winAmount);
            return same ? prev : { ...prev, podium: freshPodium };
          });
        });

        resultIntervalRef.current = setInterval(() => {
          if (!isMountedRef.current || isClosedRef.current) return;
          const cycleNow = Date.now() % EPOCH_MS;
          const elapsed = Date.now() - overlayShownAt;
          if (cycleNow < BETTING_MS || elapsed >= overlayDurationMs) {
            if (resultIntervalRef.current) {
              clearInterval(resultIntervalRef.current);
              resultIntervalRef.current = null;
            }
            setShowResultPopup(false);
            return;
          }
          const nextSec = Math.max(1, Math.ceil((overlayDurationMs - elapsed) / 1000));
          setResultPopupData((prev) => (prev && prev.countdown !== nextSec ? { ...prev, countdown: nextSec } : prev));
        }, 250);

        if (winAmount > 0) {
          showToast(`فزت بمبلغ +${winAmount.toLocaleString()} عملة`, 'win', 3200);
          playSound(resultSegment.type === '77' ? 880 : 740, 0.22, 'triangle');
        } else if (myTotalBet > 0) {
          playSound(240, 0.16, 'sine');
        } else {
          playSound(480, 0.06, 'sine');
        }
      }, 650);
    };

    // Single pure-DOM requestAnimationFrame loop: ZERO React re-renders during the spin!
    const SPIN_DURATION_MS = 3600;
    const startTs = performance.now();
    let lastWedgeCrossed = Math.floor(startRotation / segmentAngle);

    const stepFrame = (now: number) => {
      if (!isMountedRef.current || isClosedRef.current) {
        spinRafRef.current = null;
        return;
      }
      const p = Math.min(1, Math.max(0, (now - startTs) / SPIN_DURATION_MS));
      const eased = 1 - Math.pow(1 - p, 3.35);
      const deg = p >= 1 ? targetRotation : startRotation + deltaRotation * eased;

      if (wheelSpinRef.current) {
        wheelSpinRef.current.style.transform = `rotate3d(0, 0, 1, ${deg.toFixed(3)}deg)`;
      }

      const crossed = Math.floor(deg / segmentAngle);
      if (crossed !== lastWedgeCrossed) {
        lastWedgeCrossed = crossed;
        if (p < 0.99) {
          playSound(520 + (crossed % 8) * 28, 0.036, 'sine');
        }
      }

      if (p < 1) {
        spinRafRef.current = requestAnimationFrame(stepFrame);
      } else {
        spinRafRef.current = null;
        finishWheelSpin();
      }
    };

    spinRafRef.current = requestAnimationFrame(stepFrame);
  };

  const handlePlaceBet = useCallback((type: 'watermelon' | '77' | 'mango') => {
    if (isSpinningRef.current) return;

    const currentBets = myBetsRef.current;
    const chip = selectedChipRef.current;
    const activeBetFields = Object.keys(currentBets).filter(key => currentBets[key] > 0);
    if (!activeBetFields.includes(type) && activeBetFields.length >= 2) {
      showToast('يمكنك المراهنة على خانتين فقط في الجولة الواحدة', 'warn');
      playSound(220, 0.14, 'sawtooth');
      return;
    }

    if (balanceRef.current < chip) {
      showToast('رصيدك الحالي غير كافٍ لقيمة الشريحة المحددة', 'warn');
      playSound(220, 0.14, 'sawtooth');
      return;
    }
    const nextBalance = balanceRef.current - chip;
    const nextBets = {
      ...currentBets,
      [type]: (currentBets[type] || 0) + chip,
    };
    balanceRef.current = nextBalance;
    myBetsRef.current = nextBets;
    setBalance(nextBalance);
    setMyBets(nextBets);

    const currentEpoch = Math.floor(Date.now() / EPOCH_MS);
    queueFruit77Bet(type, chip, currentEpoch);

    const pitchHz = 560 + (tapToneStepRef.current % 5) * 45;
    tapToneStepRef.current += 1;
    playSound(pitchHz, 0.06, 'sine', true);
  }, [queueFruit77Bet]);

  const repeatLastBet = () => {
    if (isSpinningRef.current || !lastBets) return;
    const requiredCost = lastBets.watermelon + lastBets['77'] + lastBets.mango;
    if (requiredCost === 0) return;

    const activeRepeatFields = Object.keys(lastBets).filter(key => lastBets[key] > 0);
    if (activeRepeatFields.length > 2) {
      showToast('الرهان السابق يتجاوز حد الخانتين', 'warn');
      playSound(220, 0.14, 'sawtooth');
      return;
    }

    if (balanceRef.current < requiredCost) {
      showToast('رصيدك أقل من الرهان السابق لتكراره', 'warn');
      playSound(220, 0.14, 'sawtooth');
      return;
    }

    const nextBalance = balanceRef.current - requiredCost;
    const nextBets = { ...lastBets };
    balanceRef.current = nextBalance;
    myBetsRef.current = nextBets;
    setBalance(nextBalance);
    setMyBets(nextBets);

    const currentEpoch = Math.floor(Date.now() / EPOCH_MS);
    Object.entries(lastBets).forEach(([type, amt]) => {
      const amount = amt as number;
      if (amount > 0) {
        queueFruit77Bet(type as 'watermelon' | '77' | 'mango', amount, currentEpoch);
      }
    });
    flushPendingBetBatch();

    showToast('تم تكرار الرهان السابق', 'info', 1800);
    playSound(680, 0.07, 'sine', true);
  };

  const chipsOptionList: Array<{ val: number; label: string; variant: PokerChipVariant }> = [
    { val: 1000, label: '1K', variant: 'sky' },
    { val: 10000, label: '10K', variant: 'emerald' },
    { val: 50000, label: '50K', variant: 'cobalt' },
    { val: 100000, label: '100K', variant: 'amber' },
    { val: 1000000, label: '1M', variant: 'crimson' },
    { val: 10000000, label: '10M', variant: 'violet' },
    { val: 50000000, label: '50M', variant: 'teal' },
    { val: 100000000, label: '100M', variant: 'obsidian' },
  ];

  return (
    <div className="fixed inset-0 z-[120] flex flex-col items-center justify-end font-sans select-none">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={handleClose}
        className="absolute inset-0 bg-black/55 cursor-pointer"
      />

      {/* Modern Luxury Royal Lounge Cabinet */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="game-layer-isolated relative w-full max-w-[410px] h-[82vh] max-h-[675px] min-h-[515px] bg-gradient-to-b from-[#6B1D57] via-[#4D1340] to-[#330B2A] rounded-t-[30px] shadow-[0_-16px_55px_rgba(45,10,35,0.68)] border-t-2 border-x border-amber-300/80 flex flex-col justify-between overflow-hidden z-10 text-white"
        style={{ transform: 'translate3d(0, 0, 0)', backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden', contain: 'layout style paint' }}
        dir={dir}
      >
        {/* Brightly Illuminated Royal Crimson & Sapphire Stage Backdrop + Light Framing Scrim */}
        <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden bg-gradient-to-b from-[#752060] via-[#531545] to-[#360B2C]">
          {!bgError && (
            <img
              src={fruit77StageBg}
              alt="خلفية مسرح عجلة 77 الملكية"
              referrerPolicy="no-referrer"
              decoding="async"
              onError={() => setBgError(true)}
              className="w-full h-full object-cover object-center opacity-100"
            />
          )}
          {/* Light edge framing keeping curtains, emerald-gold arch & spotlights bright */}
          <div className="absolute inset-0 bg-gradient-to-b from-[#4B123F]/36 via-transparent to-[#3B0C31]/58" />
          {/* Deep Midnight Halo directly behind wheel to separate cleanly from bright stage arch */}
          <div
            className="absolute top-6 left-1/2 -translate-x-1/2 w-[310px] h-[310px] rounded-full"
            style={{
              background: 'radial-gradient(circle, rgba(11,15,43,0.72) 0%, rgba(18,16,54,0.42) 50%, transparent 74%)',
            }}
          />
        </div>
        <div className="absolute top-0 inset-x-12 h-[2px] bg-gradient-to-r from-transparent via-amber-200 to-transparent pointer-events-none z-20" />

        {/* End-of-Round Winner & Top 3 Podium Overlay (Pure GPU slide-up, zero Framer jitter) */}
        {showResultPopup && resultPopupData && (
          <div
            onClick={() => setShowResultPopup(false)}
            style={{
              backfaceVisibility: 'hidden',
              WebkitBackfaceVisibility: 'hidden',
              animation: 'f77-sheet-up 240ms cubic-bezier(0.22, 1, 0.36, 1) both',
            }}
            className="absolute inset-x-0 bottom-0 h-[70%] z-[100] bg-gradient-to-b from-[#531747] via-[#340E3B] to-[#170928] rounded-t-[26px] border-t border-amber-300/45 shadow-[0_-14px_32px_rgba(10,6,24,0.82)] flex flex-col justify-between overflow-hidden cursor-pointer"
          >
              {/* Header Bar */}
              <div className="relative px-4 py-2 bg-gradient-to-r from-[#6E1E59] via-[#942B6E] to-[#6E1E59] flex items-center justify-center shrink-0">
                <span className="text-xs font-black text-white">
                  الجولة <span className="text-[#FDE047] tabular-nums">{resultPopupData.round}</span> من اليوم
                </span>
                <span
                  dir="ltr"
                  className="absolute left-4 text-xs font-bold text-amber-100/90 tabular-nums"
                >
                  {resultPopupData.countdown}s
                </span>
              </div>

              {/* Winning Item + Player Outcome */}
              <div className="flex flex-col items-center justify-center gap-1.5 pt-1 px-4">
                <div className="w-16 h-16 rounded-2xl bg-[radial-gradient(circle_at_50%_40%,#3D123D_0%,#16051A_85%)] border border-amber-300/45 shadow-xl flex items-center justify-center p-1">
                  <FoodItemArt id={resultPopupData.winningSegment.type} className="w-full h-full" />
                </div>

                {resultPopupData.myBetStatus === 'no_bet' ? (
                  <p className="text-xs sm:text-sm font-black text-amber-50/95">لم تشارك في هذه الجولة</p>
                ) : resultPopupData.myBetStatus === 'win' ? (
                  <div className="flex items-center gap-1.5 text-xs sm:text-sm font-black text-[#FDE047]">
                    <span>ربحت</span>
                    <span className="tabular-nums">+{resultPopupData.myWinAmount.toLocaleString('en-US')}</span>
                    <CoinEmblem3D className="w-4 h-4 shrink-0" />
                  </div>
                ) : (
                  <p className="text-xs sm:text-sm font-bold text-rose-300">
                    خسرت {resultPopupData.myTotalBet.toLocaleString('en-US')} هذه الجولة
                  </p>
                )}
              </div>

              {/* Divider */}
              <div className="px-6 flex items-center gap-3">
                <div className="flex-1 h-px bg-amber-200/20" />
                <span className="text-[10.5px] font-bold text-amber-100/80">الفائز الأكبر في هذه الجولة</span>
                <div className="flex-1 h-px bg-amber-200/20" />
              </div>

              {/* Top 3 Real Winners Podium */}
              {resultPopupData.podium.length === 0 ? (
                <div className="px-4 pb-6 pt-2 flex flex-col items-center justify-center text-center gap-1">
                  <span className="text-xs font-bold text-amber-100/65">لا يوجد فائز في هذه الجولة</span>
                </div>
              ) : (
                <div
                  dir="ltr"
                  className={`px-4 pb-4 pt-1 grid gap-2 items-end ${
                    resultPopupData.podium.length === 1
                      ? 'grid-cols-1 max-w-[140px] mx-auto'
                      : resultPopupData.podium.length === 2
                      ? 'grid-cols-2 max-w-[260px] mx-auto'
                      : 'grid-cols-3'
                  }`}
                >
                  {(resultPopupData.podium.length === 3
                    ? [resultPopupData.podium[2], resultPopupData.podium[0], resultPopupData.podium[1]]
                    : resultPopupData.podium
                  ).map((p) => {
                    const isFirst = p.rank === 1;
                    const isSecond = p.rank === 2;
                    const ringColor = isFirst
                      ? 'border-[#FACC15]'
                      : isSecond
                      ? 'border-[#CBD5E1]'
                      : 'border-[#F59E0B]';
                    const ribbonBg = isFirst
                      ? 'bg-[#FACC15] text-[#451A03]'
                      : isSecond
                      ? 'bg-[#94A3B8] text-[#0F172A]'
                      : 'bg-[#D97706] text-white';

                    return (
                      <div
                        key={p.userId}
                        className={`flex flex-col items-center gap-0.5 ${
                          isFirst && resultPopupData.podium.length === 3 ? '-translate-y-2' : ''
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
                            className={`w-11 h-11 rounded-full border-2 ${ringColor} bg-[#2A092B] overflow-hidden flex items-center justify-center shadow-lg`}
                          >
                            {p.avatar ? (
                              <img
                                src={p.avatar}
                                alt={p.name}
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
                        <span className={`text-[11px] font-black mt-1 truncate max-w-full ${p.isSelf ? 'text-[#FDE047]' : 'text-white'}`}>
                          {p.isSelf ? `${p.name} (أنت)` : p.name}
                        </span>
                        <div className="flex items-center gap-1 text-[10px] font-black tabular-nums text-[#FDE047]">
                          <span>+{formatCompactCoins(p.winAmount)}</span>
                          <CoinEmblem3D className="w-3 h-3 shrink-0" />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
          </div>
        )}

        {/* Drag Handle */}
        <div className="relative z-20 w-10 h-1 bg-amber-100/50 rounded-full mx-auto mt-2 shrink-0" />

        {/* 1. Single Clean Top HUD Header */}
        <div className="relative z-30 px-3 pt-1.5 pb-1 shrink-0">
          <div className="flex items-center justify-between gap-2 bg-[#4C1A3F]/95 border border-amber-200/40 rounded-2xl px-2.5 py-1.5 shadow-sm">
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleClose}
                className="w-7 h-7 rounded-full bg-white/[0.08] hover:bg-rose-500/25 border border-white/15 hover:border-rose-400/60 flex items-center justify-center text-white/90 hover:text-rose-200 transition-colors active:scale-95 cursor-pointer"
                title="إغلاق"
              >
                <X size={13} strokeWidth={2.5} />
              </button>
              <button
                type="button"
                onClick={() => setShowFaq(true)}
                className="w-7 h-7 rounded-full bg-white/[0.07] hover:bg-amber-500/20 border border-white/12 text-amber-200 flex items-center justify-center transition-colors active:scale-95 cursor-pointer"
                title="القوانين وسجل النتائج"
              >
                <HelpCircle size={13} strokeWidth={2.4} />
              </button>
              <button
                type="button"
                onClick={() => setMusicEnabled((v) => !v)}
                className={`w-7 h-7 rounded-full border flex items-center justify-center transition-colors active:scale-95 cursor-pointer ${
                  musicEnabled
                    ? 'bg-amber-500/20 border-amber-300/60 text-[#FDE047]'
                    : 'bg-white/[0.07] border-white/12 text-slate-300/60'
                }`}
                title={musicEnabled ? 'إيقاف الموسيقى' : 'تشغيل الموسيقى'}
              >
                <Music size={13} />
              </button>
              <button
                type="button"
                onClick={() => setSoundEnabled(!soundEnabled)}
                className="w-7 h-7 rounded-full bg-white/[0.07] hover:bg-white/15 border border-white/12 text-slate-200 flex items-center justify-center transition-colors active:scale-95 cursor-pointer"
                title={soundEnabled ? 'كتم الصوت' : 'تشغيل الصوت'}
              >
                {soundEnabled ? <Volume2 size={13} /> : <VolumeX size={13} className="text-rose-400" />}
              </button>
              <button
                type="button"
                onClick={() => setShowInfoModal(true)}
                className="w-7 h-7 rounded-full bg-amber-500/15 hover:bg-amber-500/25 border border-amber-300/45 text-amber-300 flex items-center justify-center transition-colors active:scale-95 cursor-pointer"
                title="نسب الأرباح"
              >
                <Info size={13} strokeWidth={2.4} />
              </button>
            </div>

            <div className="flex items-center gap-1.5 bg-[#FFF9EB] border-2 border-amber-400 rounded-xl px-2 py-0.5 shadow-sm shrink-0">
              <CoinEmblem3D className="w-4 h-4 shrink-0" />
              <span className="text-[#78350F] font-mono tabular-nums font-black text-xs tracking-tight">
                {balance.toLocaleString()}
              </span>
              <button
                type="button"
                onClick={() => {
                  flushBalanceSync();
                  onOpenRecharge?.();
                }}
                className="w-4.5 h-4.5 rounded-md bg-gradient-to-b from-amber-400 to-amber-600 text-white flex items-center justify-center hover:brightness-110 active:scale-90 transition-all cursor-pointer shadow-xs"
                title="إعادة الشحن"
              >
                <Plus size={11} strokeWidth={3.5} />
              </button>
            </div>
          </div>

          {/* Floating Event Toast (appears only on action/warning/win) */}
          <AnimatePresence>
            {toastMessage && (
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.96 }}
                className="absolute inset-x-4 top-[48px] flex justify-center pointer-events-none z-40"
              >
                <div
                  className={`px-3.5 py-1 rounded-xl border text-[10.5px] font-black shadow-lg truncate max-w-full ${
                    toastTone === 'warn'
                      ? 'bg-rose-950/95 border-rose-300/60 text-rose-100'
                      : toastTone === 'win'
                      ? 'bg-emerald-950/95 border-emerald-300/65 text-emerald-100'
                      : 'bg-[#4E1739]/98 border-amber-300/70 text-amber-200'
                  }`}
                >
                  {toastMessage}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* 2. Luxury Spinning Wheel Centerpiece */}

        <div className="relative z-10 flex-1 flex flex-col justify-center items-center px-4 select-none py-0.5 min-h-0 gap-1.5">
          <div className="relative flex flex-col items-center">
            {/* Top Ruby & Gold Indicator Pointer */}
            <div className="absolute -top-3 z-30 flex flex-col items-center pointer-events-none">
              <div className="w-6 h-6 rotate-45 rounded-md bg-gradient-to-br from-amber-200 via-amber-400 to-amber-700 border border-white/70 shadow-[0_3px_10px_rgba(0,0,0,0.65)] flex items-center justify-center">
                <div className="w-2.5 h-2.5 rounded-xs bg-rose-600 -rotate-45 border border-amber-100/60" />
              </div>
              <div className="w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-t-[8px] border-t-amber-300 -mt-0.5" />
            </div>

            {/* Deep Midnight-Indigo Recessed Bezel + Champagne-Gold Studded Rim */}
            <div className="relative w-[232px] h-[232px] rounded-full p-[3px] bg-gradient-to-b from-[#23285C] via-[#12163D] to-[#080B24] shadow-[0_14px_34px_rgba(8,10,32,0.82)] flex items-center justify-center shrink-0">
              <div className="relative w-full h-full rounded-full p-2.5 bg-gradient-to-b from-amber-200 via-amber-500 to-amber-700 border-2 border-amber-100/80 shadow-[inset_0_2px_4px_rgba(255,255,255,0.5)] flex items-center justify-center">
                {/* 2 grouped GPU LED layers instead of 16 separate overlapping DOM layers */}
                <WheelBezelLedsSvg isPerformanceMode={isPerformanceMode} />

                {/* Inner Rotating Wheel SVG (100% static content, driven by pure DOM ref rAF) */}
                <div className="relative w-full h-full rounded-full overflow-hidden border-[3px] border-[#11153A] bg-[#0E1338] shadow-[inset_0_4px_12px_rgba(8,10,30,0.8)]">
                  <div
                    ref={wheelSpinRef}
                    className="w-full h-full rounded-full relative"
                    style={{
                      transform: 'rotate3d(0, 0, 1, 0deg)',
                      willChange: 'transform',
                      backfaceVisibility: 'hidden',
                      WebkitBackfaceVisibility: 'hidden',
                    }}
                  >
                    <WheelWedgesSvg />
                    <WheelIconsLayer />
                  </div>

                  {/* Pre-mounted GPU opacity-only winning wedge spotlight at top 270° pointer */}
                  <div
                    ref={winSpotlightRef}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-full z-[5]"
                    style={{
                      opacity: 0,
                      transition: 'opacity 180ms ease-out',
                      background:
                        'conic-gradient(from -22.5deg, rgba(254,240,138,0.56) 0deg, rgba(250,204,21,0.34) 22.5deg, rgba(254,240,138,0.56) 45deg, transparent 45deg 360deg)',
                      boxShadow: 'inset 0 0 18px rgba(254,240,138,0.55)',
                    }}
                  />

                  {/* Machined Midnight Center Timer Hub */}
                  <div className="absolute inset-[34%] rounded-full p-[2.5px] bg-gradient-to-b from-amber-200 via-amber-400 to-amber-700 shadow-[0_0_18px_rgba(8,10,30,0.88)] z-10">
                    <div className="w-full h-full rounded-full bg-gradient-to-b from-[#171D4D] to-[#0A0D28] flex flex-col items-center justify-center border border-amber-200/50">
                      <span
                        className={`text-lg font-black font-mono tabular-nums leading-none ${
                          timer <= 4 && !isSpinning ? 'text-rose-300' : 'text-amber-300'
                        }`}
                      >
                        {isSpinning ? '···' : timer}
                      </span>
                      <span className="text-[7px] text-amber-100 font-bold leading-none mt-0.5">
                        {isSpinning ? 'سحب' : 'ثانية'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Brushed Gold & Midnight Pedestal */}
            <div className="w-32 h-2.5 bg-gradient-to-r from-[#1A204E] via-amber-400 to-[#1A204E] rounded-b-xl border-t border-amber-200/60 shadow-lg -mt-0.5 z-10" />
          </div>
        </div>

        {/* 3. Stats & Recent Results Ribbon */}
        <div className="relative z-10 bg-[#4B143E]/95 border-y border-amber-300/30 py-1 px-2.5 flex items-center justify-between gap-2 shrink-0 select-none">
          <div className="flex items-center gap-1 shrink-0 text-xs">
            <span className="text-amber-100/90 font-bold text-[10px]">الأرباح:</span>
            <span className="text-amber-300 font-mono tabular-nums font-black text-xs inline-flex items-center gap-0.5">
              <span>{dailyWinTotal.toLocaleString()}</span>
              <CoinEmblem3D className="w-3.5 h-3.5 shrink-0" />
            </span>
          </div>

          <div
            aria-label="آخر النتائج"
            title="آخر النتائج"
            className="flex-1 min-w-0 flex items-center justify-start gap-1 overflow-x-auto no-scrollbar touch-pan-x py-0.5 px-1"
          >
            {history.slice(0, 15).map((hist, idx) => (
              <div
                key={idx}
                className={`relative shrink-0 w-7 h-7 flex items-center justify-center rounded-full ${
                  idx === 0
                    ? 'ring-2 ring-amber-300 shadow-[0_0_8px_rgba(251,191,36,0.55)]'
                    : ''
                }`}
              >
                <FoodItemArt id={hist} className="w-7 h-7" />
              </div>
            ))}
          </div>
        </div>

        {/* 4. Triple Consistent Jewel Betting Cards (Multi-Touch Ready) */}
        <div className="relative z-10 px-3 py-1.5 flex-shrink-0 select-none">
          <div className="touch-bet-zone grid grid-cols-3 gap-2">
            <Fruit77BetCard
              type="watermelon"
              label="البطيخ"
              multText="x2"
              myBet={myBets.watermelon}
              totalBetSum={myBets.watermelon + otherRealBets.watermelon}
              disabled={isSpinning}
              activeClassName="bg-gradient-to-b from-emerald-500 via-emerald-600 to-teal-800 border-amber-200 shadow-[0_0_18px_rgba(16,185,129,0.5)]"
              idleClassName="bg-gradient-to-b from-emerald-600/90 via-emerald-700/90 to-teal-900/95 border-emerald-300/60 hover:border-emerald-200"
              totalClassName="text-[9.5px] text-emerald-50 font-mono tabular-nums font-bold pointer-events-none"
              multClassName="text-[11px] font-black font-mono text-white bg-emerald-950/50 border border-emerald-200/45 px-3 py-0.5 rounded-md leading-none pointer-events-none"
              amountClassName="text-[13px] font-black font-mono tabular-nums text-amber-200"
              labelClassName="text-[11px] font-black text-emerald-50"
              onPlaceBet={handlePlaceBet}
            />

            <Fruit77BetCard
              type="77"
              label="77 الملكية"
              multText="x8"
              myBet={myBets['77']}
              totalBetSum={myBets['77'] + otherRealBets['77']}
              disabled={isSpinning}
              activeClassName="bg-gradient-to-b from-rose-500 via-red-600 to-amber-700 border-amber-200 shadow-[0_0_20px_rgba(251,191,36,0.55)]"
              idleClassName="bg-gradient-to-b from-rose-600/95 via-red-700/95 to-amber-800/95 border-amber-300/75 hover:border-amber-200"
              totalClassName="text-[9.5px] text-amber-50 font-mono tabular-nums font-bold pointer-events-none"
              multClassName="text-[11px] font-black font-mono text-amber-200 bg-rose-950/55 border border-amber-300/55 px-3 py-0.5 rounded-md leading-none pointer-events-none"
              amountClassName="text-[13px] font-black font-mono tabular-nums text-amber-200"
              labelClassName="text-[11px] font-black text-amber-100"
              onPlaceBet={handlePlaceBet}
            />

            <Fruit77BetCard
              type="mango"
              label="المانجو"
              multText="x2"
              myBet={myBets.mango}
              totalBetSum={myBets.mango + otherRealBets.mango}
              disabled={isSpinning}
              activeClassName="bg-gradient-to-b from-amber-500 via-orange-500 to-amber-700 border-white shadow-[0_0_18px_rgba(245,158,11,0.5)]"
              idleClassName="bg-gradient-to-b from-amber-500/90 via-orange-600/90 to-amber-800/95 border-amber-200/70 hover:border-amber-100"
              totalClassName="text-[9.5px] text-amber-50 font-mono tabular-nums font-bold pointer-events-none"
              multClassName="text-[11px] font-black font-mono text-white bg-amber-950/50 border border-amber-200/45 px-3 py-0.5 rounded-md leading-none pointer-events-none"
              amountClassName="text-[13px] font-black font-mono tabular-nums text-white"
              labelClassName="text-[11px] font-black text-amber-50"
              onPlaceBet={handlePlaceBet}
            />
          </div>
        </div>

        {/* 5. Bottom Tactile Poker Chips + Docked Repeat Bet Control */}
        <div className="relative z-10 bg-[#431138]/96 border-t border-amber-300/30 px-3 py-2 flex-shrink-0 select-none flex items-stretch gap-2">
          <div
            onWheel={(e) => {
              if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                e.currentTarget.scrollLeft -= e.deltaY;
              }
            }}
            className="flex-1 min-w-0 flex items-center gap-2.5 overflow-x-auto no-scrollbar bg-[#5A184B]/90 px-2.5 py-2 rounded-2xl border border-amber-300/40 shadow-inner touch-pan-x"
          >
            {chipsOptionList.map((chip) => {
              const isActive = selectedChip === chip.val;
              return (
                <button
                  type="button"
                  key={chip.val}
                  disabled={isSpinning}
                  onClick={() => {
                    selectedChipRef.current = chip.val;
                    setSelectedChip(chip.val);
                    playSound(600, 0.045, 'sine');
                  }}
                  className={`relative shrink-0 cursor-pointer flex items-center justify-center transition-transform duration-150 ${
                    isActive
                      ? 'scale-110 -translate-y-1.5 z-20'
                      : 'opacity-90 hover:opacity-100 hover:-translate-y-0.5 active:scale-95'
                  }`}
                  title={`شريحة ${chip.label}`}
                >
                  <RealisticPokerChip
                    label={chip.label}
                    variant={chip.variant}
                    selected={isActive}
                    className="w-[50px] h-[52px]"
                  />
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={isSpinning || !lastBets}
            onClick={repeatLastBet}
            title="تكرار الرهان السابق"
            className="group relative shrink-0 w-[62px] rounded-2xl flex flex-col items-center justify-center gap-1 overflow-hidden border-[1.5px] border-amber-200/85 bg-gradient-to-b from-amber-300 via-amber-500 to-amber-700 text-[#3B0F2E] shadow-[0_4px_14px_rgba(245,158,11,0.38),inset_0_1px_1px_rgba(255,255,255,0.72)] hover:brightness-105 active:scale-95 transition-all cursor-pointer disabled:from-[#4C1A3F] disabled:via-[#3A1230] disabled:to-[#2B0C23] disabled:border-amber-200/25 disabled:text-amber-100/40 disabled:shadow-none disabled:pointer-events-none"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-1 top-0.5 h-3.5 rounded-t-xl bg-gradient-to-b from-white/50 to-transparent group-disabled:opacity-0"
            />
            <RotateCcw
              size={18}
              strokeWidth={2.7}
              className="relative z-10 transition-transform duration-200 group-active:-rotate-90"
            />
            <span className="relative z-10 text-[9.5px] font-black leading-[1.08] text-center">
              تكرار
              <br />
              الرهان
            </span>
          </button>
        </div>

        {/* Rules, History & Payout Modals */}
        <AnimatePresence>
          {showFaq && (
            <div className="absolute inset-0 z-50 bg-[#46183A]/98 flex flex-col justify-between p-5 gap-3">
              <div className="flex justify-between items-center border-b border-amber-200/15 pb-3 shrink-0">
                <h3 className="text-sm font-black text-amber-300 flex items-center gap-1.5">
                  <HelpCircle size={16} /> قوانين عجلة 77 وسجل النتائج
                </h3>
                <button
                  type="button"
                  onClick={() => setShowFaq(false)}
                  className="text-amber-200/70 hover:text-white p-1 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto pe-1 space-y-4 text-start">
                <div className="space-y-2 text-xs text-amber-50/90 font-medium leading-relaxed">
                  <p>1. اختر قيمة الشريحة من الشريط السفلي ثم اضغط على البطاقة للمراهنة.</p>
                  <p>2. يمكنك المراهنة على <strong className="text-amber-300">خانتين كحد أقصى</strong> في الجولة الواحدة.</p>
                  <p>3. عند انتهاء العد التنازلي تدور العجلة بتوقيت موحد لتحديد النتيجة.</p>
                  <p>4. مضاعف <strong className="text-emerald-300">البطيخ والمانجو</strong>: x2 من قيمة الرهان.</p>
                  <p>5. مضاعف <strong className="text-rose-300">77 الملكية</strong>: x8 أضعاف قيمة الرهان.</p>
                </div>

                <div className="border-t border-amber-200/15 pt-3 space-y-2">
                  <h4 className="font-black text-amber-300 text-xs flex items-center gap-1.5">
                    <Clock size={14} /> سجل النتائج الأخيرة
                  </h4>
                  <div className="space-y-1.5">
                    {history.slice(0, 8).map((item, i) => (
                      <div key={i} className="flex items-center justify-between bg-black/25 px-3 py-2 rounded-xl border border-amber-200/15 text-xs">
                        <div className="flex items-center gap-2">
                          <FoodItemArt id={item} className="w-6 h-6 shrink-0" />
                          <span className="font-bold">
                            {item === '77' ? '77 الملكية (x8)' : item === 'watermelon' ? 'البطيخ (x2)' : 'المانجو (x2)'}
                          </span>
                        </div>
                        <span className={i === 0 ? 'text-amber-300 font-black text-[10px]' : 'text-amber-100/60 text-[10px]'}>
                          {i === 0 ? 'الأخيرة' : `منذ ${i + 1} جولات`}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowFaq(false)}
                className="w-full bg-gradient-to-r from-amber-300 to-amber-500 text-[#451A03] font-black py-3 rounded-2xl text-xs cursor-pointer shrink-0"
              >
                فهمت
              </button>
            </div>
          )}

          {showInfoModal && (
            <div className="absolute inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
              <motion.div
                initial={{ scale: 0.92, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.92, opacity: 0 }}
                className="w-full max-w-sm bg-[#46183A] border border-amber-300/45 rounded-2xl p-4 text-white flex flex-col gap-3 shadow-2xl text-start"
              >
                <div className="flex items-center justify-between border-b border-amber-200/15 pb-2">
                  <h3 className="font-black text-amber-300 text-sm flex items-center gap-1.5">
                    <Info size={16} /> جدول المضاعفات
                  </h3>
                  <button type="button" onClick={() => setShowInfoModal(false)} className="text-amber-200/70 hover:text-white cursor-pointer">
                    <X size={16} />
                  </button>
                </div>
                <div className="space-y-2 text-xs">
                  {[
                    { id: '77', name: '77 الملكية', mult: 'x8' },
                    { id: 'watermelon', name: 'البطيخ', mult: 'x2' },
                    { id: 'mango', name: 'المانجو', mult: 'x2' },
                  ].map((row) => (
                    <div key={row.id} className="flex items-center justify-between p-2.5 rounded-xl border bg-black/25 border-amber-200/15">
                      <div className="flex items-center gap-2.5">
                        <FoodItemArt id={row.id} className="w-6 h-6 shrink-0" />
                        <span className="font-bold text-amber-50">{row.name}</span>
                      </div>
                      <span className="font-black font-mono tabular-nums text-amber-300">{row.mult}</span>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setShowInfoModal(false)}
                  className="w-full bg-white/10 hover:bg-white/15 text-white font-black text-xs py-2.5 rounded-xl cursor-pointer"
                >
                  إغلاق
                </button>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>
      {/* Clean empty bottom safe-area continuation so game cabinet stays naturally proportioned */}
      <div
        aria-hidden="true"
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-[410px] shrink-0 bg-[#330B2A]"
        style={{ height: 'var(--safe-bottom, env(safe-area-inset-bottom, 0px))' }}
      />
    </div>
  );
}

export const Fruit77 = React.memo(Fruit77Inner);
