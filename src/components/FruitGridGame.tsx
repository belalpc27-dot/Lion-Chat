import React, { useState, useEffect, useRef, useId, useMemo, useCallback } from 'react';
import { X, Volume2, VolumeX, Info, ClipboardList, Trophy, Plus, Music, RotateCcw } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { getUnifiedBalance, syncUnifiedBalance } from '../utils/wallet.ts';
import { getAuthHeaders } from '../utils/authToken.ts';
import { useAppI18n } from '../utils/i18n.tsx';
import fruitGridStageBg from '../assets/images/fruit_grid_royal_stage.jpg';
import tomato3dImg from '../assets/images/fruit_grid_tomato_3d.jpg';
import kiwi3dImg from '../assets/images/fruit_grid_kiwi_3d.jpg';
import orange3dImg from '../assets/images/fruit_grid_orange_3d.jpg';
import grape3dImg from '../assets/images/fruit_grid_grape_3d.jpg';
import cherry3dImg from '../assets/images/fruit_grid_cherry_3d.jpg';
import watermelon3dImg from '../assets/images/cartoon_watermelon_slice_1795045213244.jpg';
import lemon3dImg from '../assets/images/cartoon_fresh_lemon_1795045211472.jpg';
import strawberry3dImg from '../assets/images/cartoon_ripe_strawberry_1795045211721.jpg';

interface FruitGridGameProps {
  onClose: () => void;
  currentUser?: any;
  onUpdateUser?: (updated: any) => void;
  onOpenRecharge?: () => void;
  isPerformanceMode?: boolean;
}

type FruitId =
  | 'tomato'
  | 'kiwi'
  | 'orange'
  | 'watermelon'
  | 'lemon'
  | 'grape'
  | 'strawberry'
  | 'cherry';

interface FruitConfig {
  id: FruitId;
  nameAr: string;
  mult: number;
  weight: number; // Probability weight aligned with multiplier fairness
}

const FRUITS_CONFIG: Record<FruitId, FruitConfig> = {
  tomato: { id: 'tomato', nameAr: 'طماطم', mult: 5, weight: 18 },
  kiwi: { id: 'kiwi', nameAr: 'كيوي', mult: 5, weight: 18 },
  orange: { id: 'orange', nameAr: 'برتقال', mult: 5, weight: 18 },
  lemon: { id: 'lemon', nameAr: 'ليمون', mult: 5, weight: 18 },
  cherry: { id: 'cherry', nameAr: 'كرز', mult: 10, weight: 10 },
  strawberry: { id: 'strawberry', nameAr: 'فراولة', mult: 15, weight: 8 },
  grape: { id: 'grape', nameAr: 'عنب', mult: 25, weight: 6 },
  watermelon: { id: 'watermelon', nameAr: 'بطيخ', mult: 40, weight: 4 },
};

// Exact 3x3 visual board slots (dir="ltr") matching screenshot layout
const BOARD_GRID_SLOTS: Array<FruitId | 'CENTER_TIMER'> = [
  'tomato',
  'kiwi',
  'orange',
  'watermelon',
  'CENTER_TIMER',
  'lemon',
  'grape',
  'strawberry',
  'cherry',
];

// Clockwise perimeter chase path around the center timer cell
const PERIMETER_CLOCKWISE_ORDER: FruitId[] = [
  'tomato',
  'kiwi',
  'orange',
  'lemon',
  'cherry',
  'strawberry',
  'grape',
  'watermelon',
];

// Rules modal 2-column fruit order matching screenshot
const RULES_FRUITS_ORDER: FruitId[] = [
  'tomato',
  'kiwi',
  'orange',
  'lemon',
  'cherry',
  'strawberry',
  'grape',
  'watermelon',
];

// Bet chips matching screenshot left-to-right (1M, 100K, 10000, 1000, 100)
const BET_CHIPS = [
  { value: 100000000, label: '100M' },
  { value: 50000000, label: '50M' },
  { value: 10000000, label: '10M' },
  { value: 1000000, label: '1M' },
  { value: 100000, label: '100K' },
  { value: 10000, label: '10000' },
  { value: 1000, label: '1000' },
  { value: 100, label: '100' },
];

const EPOCH_MS = 37600;
const BETTING_MS = 30000;

interface HistoryEntry {
  round: number;
  epoch: number;
  timestamp: string;
  winningFruit: FruitId;
  myBets: Partial<Record<FruitId, number>>;
  totalBet: number;
  winAmount: number;
}

interface PodiumWinner {
  rank: 1 | 2 | 3;
  userId: string;
  name: string;
  initials: string;
  avatar?: string;
  totalBet: number;
  winAmount: number;
  isSelf: boolean;
}

interface DailyLeaderboardEntry {
  userId: string;
  userName: string;
  userAvatar?: string;
  totalWin: number;
  totalBet: number;
  roundsPlayed: number;
}

function getRoundNumberForEpoch(epoch: number): number {
  const epochStartMs = epoch * EPOCH_MS;
  const d = new Date(epochStartMs);
  const utcMidnightMs = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  const midnightEpoch = Math.floor(utcMidnightMs / EPOCH_MS);
  return Math.max(1, epoch - midnightEpoch + 1);
}

function formatTimestampNow(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  return `${y}-${m}-${d} ${hh}:${mm}:${ss}`;
}

function formatCompact(amount: number): string {
  if (amount >= 1000000) {
    return `${(amount / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (amount >= 1000) {
    return `${(amount / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return `${amount}`;
}

function getEpochWinningFruit(epoch: number): FruitId {
  const raw = Math.sin(epoch * 12.9898 + 78.233) * 43758.5453;
  const frac = raw - Math.floor(raw);
  const entries = Object.values(FRUITS_CONFIG);
  const totalWeight = entries.reduce((sum, f) => sum + f.weight, 0);
  let r = frac * totalWeight;
  for (const item of entries) {
    r -= item.weight;
    if (r <= 0) return item.id;
  }
  return 'tomato';
}

// Golden Diamond Emblem matching the screenshots
const GoldDiamondIcon: React.FC<{ className?: string }> = React.memo(({ className = 'w-4 h-4' }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`gd-top-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="50%" stopColor="#FACC15" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
        <linearGradient id={`gd-bot-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#92400E" />
        </linearGradient>
      </defs>
      <polygon points="5,4 19,4 23,10 12,21 1,10" fill={`url(#gd-bot-${uid})`} stroke="#FEF9C3" strokeWidth="0.9" strokeLinejoin="round" />
      <polygon points="5,4 19,4 23,10 1,10" fill={`url(#gd-top-${uid})`} />
      <polygon points="8,4 16,4 17,10 7,10" fill="#FEF9C3" opacity="0.55" />
      <polygon points="7,10 17,10 12,21" fill="#FBBF24" opacity="0.85" />
    </svg>
  );
});

const FRUIT_IMAGE_MAP: Record<FruitId, string> = {
  tomato: tomato3dImg,
  kiwi: kiwi3dImg,
  orange: orange3dImg,
  watermelon: watermelon3dImg,
  lemon: lemon3dImg,
  grape: grape3dImg,
  strawberry: strawberry3dImg,
  cherry: cherry3dImg,
};

const FRUIT_PRELOAD_URLS: string[] = [fruitGridStageBg, ...Object.values(FRUIT_IMAGE_MAP)];

// Glossy 3D Arcade Fruit Artwork (memoized GPU-decoded images — replaces heavy inline SVG trees)
const FruitArt: React.FC<{ fruit: FruitId; className?: string }> = React.memo(({ fruit, className = 'w-11 h-11' }) => {
  const src = FRUIT_IMAGE_MAP[fruit];
  return (
    <div
      className={`relative rounded-xl overflow-hidden bg-[#1D0B4F] flex items-center justify-center shrink-0 select-none ${className}`}
    >
      <img
        src={src}
        alt={FRUITS_CONFIG[fruit]?.nameAr || fruit}
        draggable={false}
        decoding="async"
        className="w-full h-full object-cover scale-[1.08]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-1 top-[2px] h-[28%] rounded-full bg-gradient-to-b from-white/30 to-transparent"
      />
    </div>
  );
});

// Glowing 16-bulb marquee ring for active spin / center LED timer tile
const MarqueeBulbsFrame: React.FC<{ variant: 'gold' | 'red'; activePulse?: boolean }> = React.memo(({
  variant,
  activePulse = true,
}) => {
  const bulbPositions: Array<{ left: string; top: string }> = [
    { left: '8%', top: '3%' },
    { left: '29%', top: '3%' },
    { left: '50%', top: '3%' },
    { left: '71%', top: '3%' },
    { left: '92%', top: '3%' },
    { left: '97%', top: '28%' },
    { left: '97%', top: '52%' },
    { left: '97%', top: '76%' },
    { left: '92%', top: '97%' },
    { left: '71%', top: '97%' },
    { left: '50%', top: '97%' },
    { left: '29%', top: '97%' },
    { left: '8%', top: '97%' },
    { left: '3%', top: '76%' },
    { left: '3%', top: '52%' },
    { left: '3%', top: '28%' },
  ];

  return (
    <div
      className={`pointer-events-none absolute inset-0 rounded-2xl border-[2.5px] ${
        variant === 'gold'
          ? 'border-[#FEF08A] shadow-[0_0_10px_rgba(250,204,21,0.65)]'
          : 'border-[#FDE047] shadow-[0_0_10px_rgba(239,68,68,0.5)]'
      }`}
    >
      {bulbPositions.map((pos, idx) => (
        <span
          key={idx}
          style={{ left: pos.left, top: pos.top, transform: 'translate(-50%, -50%)' }}
          className={`absolute w-1.5 h-1.5 rounded-full ${
            idx % 2 === 0 ? 'bg-[#FEF9C3]' : 'bg-[#FBBF24]'
          } ${activePulse ? (idx % 2 === 0 ? 'opacity-100' : 'opacity-75') : ''}`}
        />
      ))}
    </div>
  );
});

// Crisp 7-Segment LED 2-digit display for center countdown tile
const SevenSegmentTimer: React.FC<{ value: number; isSpinning: boolean }> = React.memo(({ value, isSpinning }) => {
  const str = isSpinning ? '--' : String(Math.max(0, Math.min(99, value))).padStart(2, '0');
  return (
    <div
      dir="ltr"
      className="font-mono font-black text-[42px] sm:text-[48px] leading-none tracking-[0.08em] text-[#FACC15] select-none tabular-nums"
      style={{
        fontVariantNumeric: 'tabular-nums',
        textShadow: '0 0 14px rgba(250,204,21,0.8)',
      }}
    >
      {str}
    </div>
  );
});

interface FruitBoardTileProps {
  fruitId: FruitId;
  mult: number;
  myBetOnTile: number;
  otherBetOnTile: number;
  isHighlighted: boolean;
  disabled: boolean;
  activePulse: boolean;
  onPlaceBet: (fruitId: FruitId) => void;
}

const FruitBoardTile: React.FC<FruitBoardTileProps> = React.memo(({
  fruitId,
  mult,
  myBetOnTile,
  otherBetOnTile,
  isHighlighted,
  disabled,
  activePulse,
  onPlaceBet,
}) => {
  const lastPointerBetTsRef = useRef<number>(0);
  const prevMyBetRef = useRef<number>(myBetOnTile);
  const [popState, setPopState] = useState<{ seq: number; delta: number }>({ seq: 0, delta: 0 });

  useEffect(() => {
    if (myBetOnTile > prevMyBetRef.current) {
      const delta = myBetOnTile - prevMyBetRef.current;
      setPopState((prev) => ({ seq: prev.seq + 1, delta }));
    }
    prevMyBetRef.current = myBetOnTile;
  }, [myBetOnTile]);

  return (
    <button
      type="button"
      onPointerDown={(e) => {
        if (disabled) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        lastPointerBetTsRef.current = performance.now();
        onPlaceBet(fruitId);
      }}
      onClick={(e) => {
        if (disabled) return;
        if (e.detail !== 0 || performance.now() - lastPointerBetTsRef.current < 450) {
          return;
        }
        onPlaceBet(fruitId);
      }}
      disabled={disabled}
      style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}
      className={`touch-bet-zone relative aspect-square rounded-2xl p-1 pb-1.5 cursor-pointer transition-transform duration-75 active:translate-y-[3px] ${
        isHighlighted
          ? 'bg-gradient-to-b from-[#6D38E8] via-[#4C1EB8] to-[#2B0C72] border-2 border-transparent shadow-[0_5px_0_#1D0752,0_8px_20px_rgba(250,204,21,0.55),inset_0_2px_0_rgba(255,255,255,0.45)] z-10'
          : myBetOnTile > 0
          ? 'bg-gradient-to-b from-[#592CC4] via-[#3A1791] to-[#210A5B] border-2 border-[#FDE047] border-b-[4px] border-b-[#B45309] shadow-[0_4px_0_#78350F,0_8px_18px_rgba(250,204,21,0.45),inset_0_2px_0_rgba(255,255,255,0.42)] active:shadow-[0_1px_0_#78350F,inset_0_2px_0_rgba(255,255,255,0.35)]'
          : 'bg-gradient-to-b from-[#46259C] via-[#2C136C] to-[#170742] border border-[#8B5CF6]/75 border-b-[4px] border-b-[#120438] hover:border-[#FDE047]/80 shadow-[0_4px_0_#0D032B,0_8px_14px_rgba(8,2,28,0.65),inset_0_1.5px_0_rgba(255,255,255,0.34)] active:shadow-[0_1px_0_#0D032B,inset_0_1.5px_0_rgba(255,255,255,0.22)]'
      }`}
    >
      {/* Top 3D Specular Glass Bevel */}
      <span className="pointer-events-none absolute inset-x-2 top-[2px] h-[3px] rounded-full bg-gradient-to-r from-white/10 via-white/40 to-white/10" />

      <div
        style={{ willChange: 'opacity' }}
        className={`pointer-events-none absolute inset-0 rounded-2xl ${
          isHighlighted ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <MarqueeBulbsFrame variant="gold" activePulse={activePulse} />
      </div>

      {popState.seq > 0 && (
        <span
          key={`pop-${popState.seq}`}
          className="bet-chip-float pointer-events-none absolute -top-2.5 left-1/2 z-30 px-2 py-0.5 rounded-full bg-gradient-to-r from-[#FDE047] to-[#F59E0B] text-[#280861] border border-white/85 text-[9.5px] font-black tabular-nums shadow-md whitespace-nowrap"
        >
          +{formatCompact(popState.delta)}
        </span>
      )}

      {/* Active User Bet Badge */}
      {myBetOnTile > 0 && (
        <div className="pointer-events-none absolute -top-1.5 right-1 z-20 px-2 py-0.5 rounded-full bg-gradient-to-b from-[#FEF08A] via-[#FACC15] to-[#D97706] border border-white/80 text-[#280861] text-[9.5px] sm:text-[10px] font-black shadow-[0_2px_0_#92400E,0_4px_8px_rgba(0,0,0,0.45)] tabular-nums flex items-center gap-0.5 leading-none">
          <span>{formatCompact(myBetOnTile)}</span>
        </div>
      )}

      {/* Other Real Players Total Bet Badge */}
      {otherBetOnTile > 0 && (
        <div className="pointer-events-none absolute -top-1.5 left-1 z-20 px-1.5 py-0.5 rounded-full bg-gradient-to-b from-[#7DD3FC] to-[#0284C7] border border-white/70 text-[#082F49] text-[9px] font-black shadow-[0_2px_0_#075985,0_4px_8px_rgba(0,0,0,0.4)] tabular-nums leading-none">
          {formatCompact(otherBetOnTile)}
        </div>
      )}

      <div
        key={popState.seq}
        className={`w-full h-full flex flex-col items-center justify-between ${
          popState.seq > 0 ? 'bet-slot-pop' : ''
        }`}
      >
        {/* Recessed 3D fruit medallion well */}
        <div className="w-[82%] aspect-square rounded-xl bg-[radial-gradient(circle_at_50%_38%,#45279E_0%,#1D0C52_76%,#100433_100%)] border border-black/45 border-b-white/25 shadow-[inset_0_3px_7px_rgba(5,1,20,0.8),0_1px_0_rgba(255,255,255,0.2)] flex items-center justify-center mt-0.5 overflow-hidden pointer-events-none">
          <FruitArt fruit={fruitId} className="w-[94%] h-[94%]" />
        </div>

        {/* Crisp Multiplier label */}
        <span
          className="text-[12px] sm:text-[13.5px] font-black text-[#FDE047] leading-none mb-0.5 pointer-events-none [text-shadow:0_1.5px_2px_rgba(0,0,0,0.9)]"
        >
          {mult} مرة
        </span>
      </div>
    </button>
  );
});

function FruitGridGameInner({
  onClose,
  currentUser,
  onUpdateUser,
  onOpenRecharge,
  isPerformanceMode = false,
}: FruitGridGameProps) {
  const { dir } = useAppI18n();
  const [balance, setBalance] = useState<number>(() => getUnifiedBalance(currentUser));
  const lastSyncedBalanceRef = useRef<number>(balance);
  const initialParentCoins = getUnifiedBalance(currentUser);
  const lastProcessedParentCoinsRef = useRef<number>(initialParentCoins);
  const syncedBalancesQueueRef = useRef<number[]>([]);

  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;
  const onUpdateUserRef = useRef(onUpdateUser);
  onUpdateUserRef.current = onUpdateUser;

  const userIdStr = String(currentUser?.id || 'anonymous');
  const initialNow = Date.now();
  const initialEpoch = Math.floor(initialNow / EPOCH_MS);
  const historyStorageKey = `lion_fruit_grid_history_${userIdStr}`;

  const [roundNumber, setRoundNumber] = useState<number>(() => getRoundNumberForEpoch(initialEpoch));
  const [historyList, setHistoryList] = useState<HistoryEntry[]>(() => {
    try {
      const saved = localStorage.getItem(historyStorageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed.slice(0, 40);
      }
    } catch {}
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(historyStorageKey, JSON.stringify(historyList.slice(0, 40)));
    } catch {}
  }, [historyStorageKey, historyList]);

  // Preload bespoke 3D fruit icons & royal stage backdrop once on mount for zero pop-in
  useEffect(() => {
    FRUIT_PRELOAD_URLS.forEach((url) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = url;
    });
  }, []);

  const [recentStrip, setRecentStrip] = useState<FruitId[]>(() =>
    Array.from({ length: 20 }, (_, i) => getEpochWinningFruit(initialEpoch - (i + 1)))
  );

  // Real server-backed daily leaderboard (NO fake users)
  const [leaderboardList, setLeaderboardList] = useState<DailyLeaderboardEntry[]>([]);
  const [isLoadingLeaderboard, setIsLoadingLeaderboard] = useState<boolean>(false);

  // Game round state
  const [selectedChip, setSelectedChip] = useState<number>(100);
  const [myBets, setMyBets] = useState<Partial<Record<FruitId, number>>>({});
  const [otherRealBets, setOtherRealBets] = useState<Partial<Record<FruitId, number>>>({});
  const [lastRoundBets, setLastRoundBets] = useState<Partial<Record<FruitId, number>> | null>(null);
  const [repeatedThisRound, setRepeatedThisRound] = useState<boolean>(false);

  const [timer, setTimer] = useState<number>(() => {
    const cycleMs = initialNow % EPOCH_MS;
    return cycleMs < BETTING_MS ? 30 - Math.floor(cycleMs / 1000) : 0;
  });
  const [isSpinning, setIsSpinning] = useState<boolean>(false);
  const [highlightedFruit, setHighlightedFruit] = useState<FruitId | null>(null);

  // Audio controls
  const [musicEnabled, setMusicEnabled] = useState<boolean>(true);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const soundEnabledRef = useRef<boolean>(true);
  const musicEnabledRef = useRef<boolean>(true);

  // Modals & Overlays
  const [showRulesModal, setShowRulesModal] = useState<boolean>(false);
  const [showHistoryModal, setShowHistoryModal] = useState<boolean>(false);
  const [showLeaderboardModal, setShowLeaderboardModal] = useState<boolean>(false);

  const [resultOverlay, setResultOverlay] = useState<{
    round: number;
    winningFruit: FruitId;
    myTotalBet: number;
    myWinAmount: number;
    podium: PodiumWinner[];
    countdown: number;
  } | null>(null);

  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Lifecycle & timer refs for airtight cleanup
  const isMountedRef = useRef<boolean>(true);
  const isClosedRef = useRef<boolean>(false);
  const isSpinningRef = useRef<boolean>(false);
  const lastSpunEpochRef = useRef<number>(-1);
  const lastBetPhaseEpochRef = useRef<number>(initialEpoch);
  const myBetsRef = useRef(myBets);
  myBetsRef.current = myBets;
  const balanceRef = useRef(balance);
  balanceRef.current = balance;
  const selectedChipRef = useRef(selectedChip);
  selectedChipRef.current = selectedChip;
  const resultOverlayRef = useRef(resultOverlay);
  resultOverlayRef.current = resultOverlay;
  const onOpenRechargeRef = useRef(onOpenRecharge);
  onOpenRechargeRef.current = onOpenRecharge;

  // Real multiplayer round bets tracking
  const roundPlayersByEpochRef = useRef<
    Map<
      number,
      Map<string, { userId: string; name: string; avatar?: string; bets: Partial<Record<FruitId, number>> }>
    >
  >(new Map());
  const processedBetIdsRef = useRef<Set<string>>(new Set());

  const audioCtxRef = useRef<AudioContext | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const bgmAudioRef = useRef<HTMLAudioElement | null>(null);
  const syncIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const spinTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resultIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const balanceSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingBetBatchRef = useRef<Map<string, { epoch: number; fruitId: FruitId; amount: number }>>(new Map());
  const inFlightBetsRef = useRef<Set<Promise<void>>>(new Set());
  const betBatchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTapAudioCtxTimeRef = useRef<number>(0);
  const tapToneStepRef = useRef<number>(0);

  // Daily winnings computed strictly from user's real history entries today
  const dailyWinTotal = useMemo(() => {
    const todayStr = (() => {
      const now = new Date();
      return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    })();
    const fromServer = leaderboardList.find((e) => String(e.userId) === userIdStr)?.totalWin;
    if (typeof fromServer === 'number') return fromServer;
    return historyList
      .filter((h) => h.timestamp.startsWith(todayStr))
      .reduce((sum, h) => sum + (h.winAmount || 0), 0);
  }, [leaderboardList, userIdStr, historyList]);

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

  // Sync balance outward to parent unified wallet (debounced during rapid betting)
  useEffect(() => {
    if (lastSyncedBalanceRef.current !== balance) {
      scheduleBalanceSync();
    }
  }, [balance, scheduleBalanceSync]);

  // Sync balance inward from parent unified wallet (e.g. after recharge modal)
  const parentCoins = getUnifiedBalance(currentUser);
  useEffect(() => {
    if (parentCoins !== lastProcessedParentCoinsRef.current) {
      const prevParent = lastProcessedParentCoinsRef.current;
      lastProcessedParentCoinsRef.current = parentCoins;
      const idx = syncedBalancesQueueRef.current.indexOf(parentCoins);
      if (idx !== -1) {
        syncedBalancesQueueRef.current = syncedBalancesQueueRef.current.slice(idx + 1);
      } else if (balanceSyncTimerRef.current) {
        const delta = parentCoins - prevParent;
        const nextLocal = Math.max(0, balanceRef.current + delta);
        balanceRef.current = nextLocal;
        setBalance(nextLocal);
        syncedBalancesQueueRef.current = [];
        flushBalanceSync();
      } else {
        balanceRef.current = parentCoins;
        setBalance(parentCoins);
        lastSyncedBalanceRef.current = parentCoins;
        syncedBalancesQueueRef.current = [];
      }
    }
  }, [parentCoins, flushBalanceSync]);

  const showToast = (msg: string, ms = 2200) => {
    if (!isMountedRef.current || isClosedRef.current) return;
    setToastMsg(msg);
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    toastTimeoutRef.current = setTimeout(() => {
      if (isMountedRef.current && !isClosedRef.current) {
        setToastMsg(null);
      }
    }, ms);
  };

  const ensureAudioCtx = () => {
    if (!isMountedRef.current || isClosedRef.current) return null;
    try {
      if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioCtx) return null;
        const ctx = new AudioCtx();
        const master = ctx.createGain();
        master.gain.setValueAtTime(1, ctx.currentTime);
        master.connect(ctx.destination);
        audioCtxRef.current = ctx;
        masterGainRef.current = master;
      }
      if (audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }
      return audioCtxRef.current;
    } catch {
      return null;
    }
  };

  const playTone = (freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.07, staggerMultiTap = false) => {
    if (!soundEnabledRef.current || !isMountedRef.current || isClosedRef.current) return;
    const ctx = ensureAudioCtx();
    if (!ctx) return;
    try {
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
      gain.gain.setValueAtTime(vol, startAt);
      gain.gain.exponentialRampToValueAtTime(0.001, startAt + dur);
      osc.connect(gain);
      gain.connect(masterGainRef.current || ctx.destination);
      osc.start(startAt);
      osc.stop(startAt + dur);
    } catch {}
  };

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

  const broadcastFruitGridBet = useCallback((fruitId: FruitId, amount: number, epoch: number) => {
    const activeUser = currentUserRef.current;
    const myUid = String(activeUser?.id || 'anonymous');
    const betId = `${myUid}-${epoch}-${fruitId}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    processedBetIdsRef.current.add(betId);

    const localPayload = {
      type: 'fruit-grid-bet',
      betId,
      userId: myUid,
      userName: activeUser?.name || 'لاعب',
      userAvatar: activeUser?.avatar || undefined,
      slotId: fruitId,
      amount,
      epoch,
    };

    window.dispatchEvent(new CustomEvent('fruit-grid-send-bet', { detail: localPayload }));

    const reqPromise = fetch('/api/games/fruit-grid/bet', {
      method: 'POST',
      credentials: 'include',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        betId,
        epoch,
        choiceKey: fruitId,
        amount,
      }),
    })
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          if (isMountedRef.current && !isClosedRef.current) {
            const reverted = { ...myBetsRef.current };
            reverted[fruitId] = Math.max(0, (reverted[fruitId] || 0) - amount);
            myBetsRef.current = reverted;
            setMyBets(reverted);
            if (typeof data?.balance === 'number') {
              applyAuthoritativeBalance(data.balance);
            } else {
              applyAuthoritativeBalance(balanceRef.current + amount);
            }
            showToast(data?.error || 'تعذر تسجيل الرهان', 2200);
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
  }, [applyAuthoritativeBalance]);

  const flushPendingBetBatch = useCallback(() => {
    if (betBatchTimerRef.current) {
      clearTimeout(betBatchTimerRef.current);
      betBatchTimerRef.current = null;
    }
    if (pendingBetBatchRef.current.size === 0) return;
    const entries = Array.from(pendingBetBatchRef.current.values()) as Array<{ epoch: number; fruitId: FruitId; amount: number }>;
    pendingBetBatchRef.current.clear();

    for (const item of entries) {
      if (item.amount > 0) {
        broadcastFruitGridBet(item.fruitId, item.amount, item.epoch);
      }
    }
  }, [broadcastFruitGridBet]);

  const queueFruitGridBet = useCallback((fruitId: FruitId, amount: number, epoch: number) => {
    const key = `${epoch}:${fruitId}`;
    const existing = pendingBetBatchRef.current.get(key);
    if (existing) {
      existing.amount += amount;
    } else {
      pendingBetBatchRef.current.set(key, { epoch, fruitId, amount });
    }
    if (betBatchTimerRef.current) {
      clearTimeout(betBatchTimerRef.current);
    }
    betBatchTimerRef.current = setTimeout(() => {
      betBatchTimerRef.current = null;
      flushPendingBetBatch();
    }, 120);
  }, [flushPendingBetBatch]);

  const stopAllAudioAndTimers = () => {
    if (syncIntervalRef.current) {
      clearInterval(syncIntervalRef.current);
      syncIntervalRef.current = null;
    }
    if (spinTimeoutRef.current) {
      clearTimeout(spinTimeoutRef.current);
      spinTimeoutRef.current = null;
    }
    if (resultIntervalRef.current) {
      clearInterval(resultIntervalRef.current);
      resultIntervalRef.current = null;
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
        masterGainRef.current.gain.setValueAtTime(0, audioCtxRef.current.currentTime);
        masterGainRef.current.disconnect();
      }
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close().catch(() => {});
      }
    } catch {}
    masterGainRef.current = null;
    audioCtxRef.current = null;
  };

  // Lifecycle mount/unmount MUST run before dependent effects (React StrictMode safe)
  useEffect(() => {
    isMountedRef.current = true;
    isClosedRef.current = false;
    return () => {
      flushPendingBetBatch();
      flushBalanceSync();
      isMountedRef.current = false;
      isClosedRef.current = true;
      stopAllAudioAndTimers();
    };
  }, [flushPendingBetBatch, flushBalanceSync]);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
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

  // Gently duck music volume during wheel spin so sound effects shine
  useEffect(() => {
    if (bgmAudioRef.current) {
      bgmAudioRef.current.volume = isSpinning ? 0.18 : 0.36;
    }
  }, [isSpinning]);

  const handleClose = () => {
    if (isClosedRef.current) return;
    flushPendingBetBatch();
    flushBalanceSync();
    isClosedRef.current = true;
    isMountedRef.current = false;
    stopAllAudioAndTimers();
    onClose();
  };

  const fetchRealLeaderboard = async (withLoading = false) => {
    if (withLoading && isMountedRef.current && !isClosedRef.current) {
      setIsLoadingLeaderboard(true);
    }
    try {
      const res = await fetch('/api/games/fruit-grid/leaderboard');
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data?.leaderboard) && isMountedRef.current && !isClosedRef.current) {
        setLeaderboardList(data.leaderboard);
      }
    } catch {} finally {
      if (withLoading && isMountedRef.current && !isClosedRef.current) {
        setIsLoadingLeaderboard(false);
      }
    }
  };

  const ingestRemoteFruitGridBet = (raw: any) => {
    const slotId = raw?.slotId as FruitId | undefined;
    const amount = Number(raw?.amount);
    const epoch = Number(raw?.epoch);
    const userId = String(raw?.userId || '').trim();
    if (!userId || !slotId || !FRUITS_CONFIG[slotId] || !Number.isFinite(amount) || amount <= 0 || !Number.isFinite(epoch)) {
      return;
    }

    const betId = String(raw?.betId || `${userId}-${epoch}-${slotId}-${amount}-${raw?.ts || ''}`);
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
      bets: {},
    };
    if (raw?.userName) existingPlayer.name = String(raw.userName);
    if (raw?.userAvatar) existingPlayer.avatar = String(raw.userAvatar);
    existingPlayer.bets[slotId] = (existingPlayer.bets[slotId] || 0) + amount;
    epochMap.set(userId, existingPlayer);

    for (const storedEpoch of roundPlayersByEpochRef.current.keys()) {
      if (storedEpoch < epoch - 3) {
        roundPlayersByEpochRef.current.delete(storedEpoch);
      }
    }

    const currentEpoch = Math.floor(Date.now() / EPOCH_MS);
    if (epoch === currentEpoch) {
      setOtherRealBets((prev) => ({
        ...prev,
        [slotId]: (prev[slotId] || 0) + amount,
      }));
    }
  };

  const syncFruitGridEpochBets = async (epoch: number) => {
    try {
      const res = await fetch(`/api/games/round-bets?game=fruit-grid-bet&epoch=${epoch}`);
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data?.bets)) {
        data.bets.forEach((b: any) => ingestRemoteFruitGridBet(b));
      }
    } catch {}
  };

  useEffect(() => {
    const startEpoch = Math.floor(Date.now() / EPOCH_MS);
    syncFruitGridEpochBets(startEpoch);
    fetchRealLeaderboard(false);

    const handleOtherBet = (e: Event) => {
      const customEv = e as CustomEvent;
      if (customEv.detail) {
        ingestRemoteFruitGridBet(customEv.detail);
      }
    };
    const handleLeaderboardUpdate = (e: Event) => {
      const customEv = e as CustomEvent;
      if (Array.isArray(customEv.detail?.leaderboard) && isMountedRef.current && !isClosedRef.current) {
        setLeaderboardList(customEv.detail.leaderboard);
      }
    };
    const betPoll = setInterval(() => {
      if (!isMountedRef.current || isClosedRef.current || document.hidden) return;
      const nowMs = Date.now();
      const cycleMs = nowMs % EPOCH_MS;
      if (cycleMs < BETTING_MS) {
        syncFruitGridEpochBets(Math.floor(nowMs / EPOCH_MS));
      }
    }, 2500);

    window.addEventListener('fruit-grid-bet-received', handleOtherBet);
    window.addEventListener('fruit-grid-leaderboard-updated', handleLeaderboardUpdate);
    return () => {
      clearInterval(betPoll);
      window.removeEventListener('fruit-grid-bet-received', handleOtherBet);
      window.removeEventListener('fruit-grid-leaderboard-updated', handleLeaderboardUpdate);
    };
  }, [currentUser?.id]);

  const finishEpochSpin = (
    epoch: number,
    winningFruit: FruitId,
    serverMeta?: {
      balance?: number;
      myPayout?: number;
      myTotalBet?: number;
      winners?: PodiumWinner[];
    }
  ) => {
    if (!isMountedRef.current || isClosedRef.current) return;

    const currentRound = getRoundNumberForEpoch(epoch);
    const betsSnapshot = { ...myBetsRef.current };
    const localTotalBet = Object.values(betsSnapshot).reduce((acc, v) => acc + (v || 0), 0);
    const totalBet = typeof serverMeta?.myTotalBet === 'number' && serverMeta.myTotalBet > 0
      ? serverMeta.myTotalBet
      : localTotalBet;
    const winAmount = typeof serverMeta?.myPayout === 'number'
      ? serverMeta.myPayout
      : 0;

    if (totalBet > 0) {
      setLastRoundBets(betsSnapshot);
    }

    if (typeof serverMeta?.balance === 'number') {
      applyAuthoritativeBalance(serverMeta.balance);
    }

    if (winAmount > 0) {
      const isBig = FRUITS_CONFIG[winningFruit].mult >= 15 || winAmount >= totalBet * 10;
      playTone(isBig ? 880 : 720, 0.22, 'triangle', 0.08);
    } else if (totalBet > 0) {
      playTone(230, 0.16, 'sine', 0.06);
    } else {
      playTone(460, 0.06, 'sine', 0.045);
    }

    const myUid = String(currentUserRef.current?.id || '').trim();
    fetchRealLeaderboard(false);

    setTimeout(() => {
      if (isMountedRef.current && !isClosedRef.current) {
        fetchRealLeaderboard(false);
      }
    }, 1400);

    // Update synchronized recent strip (last 20) & personal round history
    setRecentStrip((prev) => [winningFruit, ...prev.slice(0, 19)]);
    setHistoryList((prev) => {
      if (prev.some((h) => h.epoch === epoch)) return prev;
      return [
        {
          round: currentRound,
          epoch,
          timestamp: formatTimestampNow(),
          winningFruit,
          myBets: betsSnapshot,
          totalBet,
          winAmount,
        },
        ...prev.slice(0, 39),
      ];
    });

    const buildPodiumForEpoch = (): PodiumWinner[] => {
      if (Array.isArray(serverMeta?.winners) && serverMeta.winners.length > 0) {
        return serverMeta.winners;
      }
      const selfRawName = String(currentUserRef.current?.name || '').trim();
      const selfDisplayName = selfRawName && selfRawName !== 'مستخدم جديد' ? selfRawName : 'أنت';

      const participantsMap = new Map<
        string,
        { userId: string; name: string; avatar?: string; totalBet: number; winAmount: number; isSelf: boolean }
      >();

      if (totalBet > 0) {
        participantsMap.set(myUid || 'self', {
          userId: myUid || 'self',
          name: selfDisplayName,
          avatar: currentUserRef.current?.avatar || undefined,
          totalBet,
          winAmount,
          isSelf: true,
        });
      }

      const epochPlayers = roundPlayersByEpochRef.current.get(epoch);
      if (epochPlayers) {
        epochPlayers.forEach((player) => {
          if (player.userId === myUid) return;
          const remoteTotalBet = Object.values(player.bets).reduce((acc, v) => acc + (Number(v) || 0), 0);
          if (remoteTotalBet <= 0) return;
          const remoteWin = (player.bets[winningFruit] || 0) * FRUITS_CONFIG[winningFruit].mult;
          participantsMap.set(player.userId, {
            userId: player.userId,
            name: player.name,
            avatar: player.avatar,
            totalBet: remoteTotalBet,
            winAmount: remoteWin,
            isSelf: false,
          });
        });
      }

      const sortedRealWinners = Array.from(participantsMap.values())
        .filter((p) => p.winAmount > 0)
        .sort((a, b) => {
          if (b.winAmount !== a.winAmount) return b.winAmount - a.winAmount;
          return b.totalBet - a.totalBet;
        });

      return sortedRealWinners.slice(0, 3).map((p, idx) => ({
        rank: (idx + 1) as 1 | 2 | 3,
        userId: p.userId,
        name: p.name,
        initials: p.name.slice(0, 2) || 'لا',
        avatar: p.avatar,
        totalBet: p.totalBet,
        winAmount: p.winAmount,
        isSelf: p.isSelf,
      }));
    };

    const podium = buildPodiumForEpoch();

    const OVERLAY_DURATION_MS = Math.min(4000, Math.max(1200, EPOCH_MS - (Date.now() % EPOCH_MS) - 180));
    const overlayShownAt = Date.now();
    const computeOverlayRemainingSec = () => {
      const remainingMs = Math.max(0, OVERLAY_DURATION_MS - (Date.now() - overlayShownAt));
      return Math.ceil(remainingMs / 1000);
    };

    setResultOverlay({
      round: currentRound,
      winningFruit,
      myTotalBet: totalBet,
      myWinAmount: winAmount,
      podium,
      countdown: Math.max(1, Math.ceil(OVERLAY_DURATION_MS / 1000)),
    });

    // Reconcile any late remote bets from server so Top 3 podium never misses a player
    syncFruitGridEpochBets(epoch).then(() => {
      if (!isMountedRef.current || isClosedRef.current) return;
      const freshPodium = buildPodiumForEpoch();
      setResultOverlay((prev) => {
        if (!prev || prev.round !== currentRound) return prev;
        const same =
          prev.podium.length === freshPodium.length &&
          prev.podium.every((p, idx) => p.userId === freshPodium[idx]?.userId && p.winAmount === freshPodium[idx]?.winAmount);
        return same ? prev : { ...prev, podium: freshPodium };
      });
    });

    if (resultIntervalRef.current) clearInterval(resultIntervalRef.current);
    resultIntervalRef.current = setInterval(() => {
      if (!isMountedRef.current || isClosedRef.current) return;
      const cycleNow = Date.now() % EPOCH_MS;
      const elapsed = Date.now() - overlayShownAt;
      if (cycleNow < BETTING_MS || elapsed >= OVERLAY_DURATION_MS) {
        if (resultIntervalRef.current) {
          clearInterval(resultIntervalRef.current);
          resultIntervalRef.current = null;
        }
        setResultOverlay(null);
        return;
      }
      const nextSec = Math.max(1, computeOverlayRemainingSec());
      setResultOverlay((prev) => (prev && prev.countdown !== nextSec ? { ...prev, countdown: nextSec } : prev));
    }, 250);
  };

  const triggerEpochSpin = async (epoch: number) => {
    if (!isMountedRef.current || isClosedRef.current) return;
    flushPendingBetBatch();
    if (inFlightBetsRef.current.size > 0) {
      await Promise.allSettled(Array.from(inFlightBetsRef.current));
    }
    if (!isMountedRef.current || isClosedRef.current) return;

    setResultOverlay(null);

    setTimeout(() => {
      if (isMountedRef.current && !isClosedRef.current) {
        syncFruitGridEpochBets(epoch);
      }
    }, 220);
    setTimeout(() => {
      if (isMountedRef.current && !isClosedRef.current) {
        syncFruitGridEpochBets(epoch);
      }
    }, 1500);

    let serverSettleData: {
      result?: { key: string };
      balance?: number;
      myPayout?: number;
      myTotalBet?: number;
      winners?: PodiumWinner[];
    } | null = null;

    try {
      const settleRes = await fetch('/api/games/fruit-grid/settle', {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ epoch }),
      });
      if (settleRes.ok) {
        serverSettleData = await settleRes.json();
      } else {
        const roundRes = await fetch(`/api/games/fruit-grid/round?epoch=${epoch}`);
        if (roundRes.ok) {
          const rJson = await roundRes.json();
          if (rJson?.result) serverSettleData = { result: rJson.result };
        }
      }
    } catch {}
    if (!isMountedRef.current || isClosedRef.current) return;

    const serverFruit = serverSettleData?.result?.key as FruitId | undefined;
    const winner: FruitId = serverFruit && serverFruit in FRUITS_CONFIG
      ? serverFruit
      : getEpochWinningFruit(epoch);
    const winnerIndex = PERIMETER_CLOCKWISE_ORDER.indexOf(winner);
    const startIdx = highlightedFruit ? Math.max(0, PERIMETER_CLOCKWISE_ORDER.indexOf(highlightedFruit)) : 0;

    // 3 full clockwise laps + land deterministically on authoritative server winner (~3.0s spin + 350ms settle)
    const totalSteps = 24 + ((winnerIndex - startIdx + 8) % 8);
    const weights = Array.from({ length: totalSteps }, (_, s) => {
      const progress = (s + 1) / totalSteps;
      return progress < 0.62 ? 1 : progress < 0.85 ? 1.7 : 2.75;
    });
    const totalWeight = weights.reduce((a, b) => a + b, 0);
    const stepDelays = weights.map((w) => Math.max(45, Math.round((w / totalWeight) * 2950)));
    let currentStep = 0;

    if (spinTimeoutRef.current) clearTimeout(spinTimeoutRef.current);

    const runStep = () => {
      if (!isMountedRef.current || isClosedRef.current) return;
      const idx = (startIdx + currentStep) % 8;
      const fruitAtStep = PERIMETER_CLOCKWISE_ORDER[idx];
      setHighlightedFruit(fruitAtStep);
      playTone(540 + (idx % 4) * 55, 0.045, 'sine', 0.05);

      if (currentStep >= totalSteps) {
        spinTimeoutRef.current = setTimeout(() => {
          finishEpochSpin(epoch, winner, serverSettleData || undefined);
        }, 350);
        return;
      }

      const delayMs = stepDelays[currentStep] ?? 85;
      currentStep += 1;
      spinTimeoutRef.current = setTimeout(runStep, delayMs);
    };

    runStep();
  };

  // Global synchronized epoch loop (30s betting + ~3.35s spin + 4.0s result = 37.6s, zero post-result freeze)
  useEffect(() => {
    if (syncIntervalRef.current) clearInterval(syncIntervalRef.current);
    syncIntervalRef.current = setInterval(() => {
      if (!isMountedRef.current || isClosedRef.current) return;
      const nowMs = Date.now();
      const cycleMs = nowMs % EPOCH_MS;
      const currentEpoch = Math.floor(nowMs / EPOCH_MS);
      const calculatedRound = getRoundNumberForEpoch(currentEpoch);

      setRoundNumber((prev) => (prev !== calculatedRound ? calculatedRound : prev));

      if (cycleMs < BETTING_MS) {
        const calculatedTimer = 30 - Math.floor(cycleMs / 1000);
        setTimer((prev) => {
          if (prev !== calculatedTimer && calculatedTimer <= 3 && calculatedTimer >= 1) {
            playTone(680 + (3 - calculatedTimer) * 70, 0.055, 'sine', 0.05);
          }
          return prev !== calculatedTimer ? calculatedTimer : prev;
        });

        if (isSpinningRef.current || lastBetPhaseEpochRef.current !== currentEpoch) {
          lastBetPhaseEpochRef.current = currentEpoch;
          setIsSpinning(false);
          isSpinningRef.current = false;
          setResultOverlay(null);
          setHighlightedFruit(null);
          myBetsRef.current = {};
          setMyBets({});
          setOtherRealBets({});
          setRepeatedThisRound(false);
          if (resultIntervalRef.current) {
            clearInterval(resultIntervalRef.current);
            resultIntervalRef.current = null;
          }
        }
      } else {
        setTimer((prev) => (prev === 0 ? prev : 0));

        if (!isSpinningRef.current && lastSpunEpochRef.current !== currentEpoch) {
          lastSpunEpochRef.current = currentEpoch;
          isSpinningRef.current = true;
          setIsSpinning(true);

          if (cycleMs < BETTING_MS + 2800) {
            triggerEpochSpin(currentEpoch);
          } else {
            fetch(`/api/games/fruit-grid/round?epoch=${currentEpoch}`)
              .then((r) => (r.ok ? r.json() : null))
              .then((data) => {
                if (!isMountedRef.current || isClosedRef.current) return;
                const serverFruit = data?.result?.key as FruitId | undefined;
                const winner: FruitId = serverFruit && serverFruit in FRUITS_CONFIG
                  ? serverFruit
                  : getEpochWinningFruit(currentEpoch);
                setHighlightedFruit(winner);
                syncFruitGridEpochBets(currentEpoch).then(() => {
                  finishEpochSpin(currentEpoch, winner);
                });
              })
              .catch(() => {
                if (!isMountedRef.current || isClosedRef.current) return;
                const winner = getEpochWinningFruit(currentEpoch);
                setHighlightedFruit(winner);
                syncFruitGridEpochBets(currentEpoch).then(() => {
                  finishEpochSpin(currentEpoch, winner);
                });
              });
          }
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

  // Place bet on one of the 8 fruits (max 6 unique tiles per round)
  const handlePlaceBet = useCallback((fruitId: FruitId) => {
    if (isSpinningRef.current || resultOverlayRef.current) return;

    const currentBets = myBetsRef.current;
    const chip = selectedChipRef.current;
    const activeFruitKeys = Object.keys(currentBets).filter((k) => (currentBets[k as FruitId] || 0) > 0);
    if (!currentBets[fruitId] && activeFruitKeys.length >= 6) {
      showToast('الحد الأقصى هو 6 خانات مختلفة في الجولة الواحدة');
      playTone(220, 0.14, 'sawtooth', 0.06);
      return;
    }

    if (balanceRef.current < chip) {
      showToast('رصيدك غير كافٍ، يمكنك الشحن للمتابعة');
      playTone(220, 0.14, 'sawtooth', 0.06);
      flushBalanceSync();
      if (onOpenRechargeRef.current) {
        onOpenRechargeRef.current();
      }
      return;
    }

    const nextBalance = balanceRef.current - chip;
    const nextBets = {
      ...currentBets,
      [fruitId]: (currentBets[fruitId] || 0) + chip,
    };
    balanceRef.current = nextBalance;
    myBetsRef.current = nextBets;
    setBalance(nextBalance);
    setMyBets(nextBets);

    const currentEpoch = Math.floor(Date.now() / EPOCH_MS);
    queueFruitGridBet(fruitId, chip, currentEpoch);
    const pitchHz = 560 + (tapToneStepRef.current % 5) * 45;
    tapToneStepRef.current += 1;
    playTone(pitchHz, 0.06, 'sine', 0.06, true);
  }, [queueFruitGridBet, flushBalanceSync]);

  // Repeat previous round bet once per round
  const handleRepeatBet = () => {
    if (isSpinning || isSpinningRef.current || resultOverlay) return;
    if (repeatedThisRound) {
      showToast('يمكنك استخدام زر الإعادة مرة واحدة فقط في كل جولة');
      return;
    }
    if (!lastRoundBets || Object.keys(lastRoundBets).length === 0) {
      showToast('لا يوجد رهان في الجولة السابقة لإعادته');
      return;
    }

    const repeatEntries = Object.entries(lastRoundBets).filter(([, amt]) => (amt || 0) > 0) as Array<[FruitId, number]>;
    const neededCost = repeatEntries.reduce((sum, [, amt]) => sum + amt, 0);
    if (neededCost <= 0) {
      showToast('لا يوجد رهان في الجولة السابقة لإعادته');
      return;
    }

    // Ensure max 6 unique tiles rule holds after merging
    const currentBets = myBetsRef.current;
    const mergedKeys = new Set<string>([
      ...Object.keys(currentBets).filter((k) => (currentBets[k as FruitId] || 0) > 0),
      ...repeatEntries.map(([k]) => k),
    ]);
    if (mergedKeys.size > 6) {
      showToast('يتجاوز الحد الأقصى المسموح به (6 خانات مختلفة)');
      return;
    }

    if (balanceRef.current < neededCost) {
      showToast('رصيدك غير كافٍ لتكرار الرهان السابق');
      playTone(220, 0.14, 'sawtooth', 0.06);
      flushBalanceSync();
      onOpenRecharge?.();
      return;
    }

    const nextBalance = balanceRef.current - neededCost;
    const nextBets = { ...currentBets };
    for (const [k, v] of repeatEntries) {
      nextBets[k] = (nextBets[k] || 0) + v;
    }
    balanceRef.current = nextBalance;
    myBetsRef.current = nextBets;
    setBalance(nextBalance);
    setMyBets(nextBets);
    setRepeatedThisRound(true);

    const currentEpoch = Math.floor(Date.now() / EPOCH_MS);
    repeatEntries.forEach(([fid, amt]) => {
      queueFruitGridBet(fid, amt, currentEpoch);
    });
    flushPendingBetBatch();

    playTone(680, 0.07, 'sine', 0.06, true);
    showToast('تم تكرار رهان الجولة السابقة', 1600);
  };

  return (
    <div
      className="fixed inset-0 z-[120] flex flex-col items-center justify-end font-sans select-none"
      dir={dir}
    >
      {/* Clickable Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={handleClose}
        className="absolute inset-0 bg-black/55 cursor-pointer"
      />

      {/* Bottom-Anchored Game Cabinet Container */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="game-layer-isolated relative z-10 w-full max-w-[410px] h-[80vh] max-h-[680px] min-h-[515px] rounded-t-[30px] bg-[#21074D] border-t-2 border-x border-[#FACC15]/60 shadow-[0_-16px_55px_rgba(25,5,60,0.78)] flex flex-col justify-between overflow-hidden text-white"
        style={{ transform: 'translate3d(0, 0, 0)', backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden', contain: 'layout style paint' }}
      >
        {/* Bespoke Royal Palace Arcade Stage Backdrop */}
        <img
          src={fruitGridStageBg}
          alt=""
          aria-hidden="true"
          draggable={false}
          decoding="async"
          className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover opacity-58"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#2E0E66]/68 via-[#240950]/76 to-[#140433]/92"
        />
        {/* Top Controls & Unified Balance Bar */}
        <div
          dir="ltr"
          className="px-3 pt-2.5 pb-1 flex items-center justify-between gap-2 shrink-0 z-20"
        >
          {/* Left cluster: Music, Sound, Rules, History, Trophy */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMusicEnabled((v) => !v)}
              title="الموسيقى"
              className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center transition-all cursor-pointer border ${
                musicEnabled
                  ? 'bg-[#3C1380] border-[#FACC15] text-[#FACC15] shadow-[0_0_10px_rgba(250,204,21,0.45)]'
                  : 'bg-[#2C0B63]/80 border-[#FACC15]/40 text-amber-200/80 hover:bg-white/10'
              }`}
            >
              <Music size={14} />
            </button>

            <button
              type="button"
              onClick={() => setSoundEnabled((v) => !v)}
              title="المؤثرات الصوتية"
              className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center transition-all cursor-pointer border ${
                soundEnabled
                  ? 'bg-[#2C0B63]/80 border-white/20 text-white hover:bg-white/10'
                  : 'bg-[#2C0B63]/60 border-white/10 text-white/40'
              }`}
            >
              {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
            </button>

            <button
              type="button"
              onClick={() => setShowRulesModal(true)}
              title="قواعد ومضاعفات اللعبة"
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#2C0B63]/80 border border-white/20 flex items-center justify-center text-white hover:bg-white/10 transition-all cursor-pointer"
            >
              <Info size={14} />
            </button>

            <button
              type="button"
              onClick={() => setShowHistoryModal(true)}
              title="سجل الجولات"
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#2C0B63]/80 border border-white/20 flex items-center justify-center text-white hover:bg-white/10 transition-all cursor-pointer"
            >
              <ClipboardList size={14} />
            </button>

            <button
              type="button"
              onClick={() => {
                fetchRealLeaderboard(true);
                setShowLeaderboardModal(true);
              }}
              title="الترتيب اليوم"
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#2C0B63]/80 border border-white/20 flex items-center justify-center text-white hover:bg-white/10 transition-all cursor-pointer"
            >
              <Trophy size={14} />
            </button>
          </div>

          {/* Right cluster: Balance Pill + Close button */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                flushBalanceSync();
                onOpenRecharge?.();
              }}
              className="h-7 sm:h-8 px-2.5 rounded-full bg-[#21064C]/90 border border-white/15 flex items-center gap-1.5 shadow-inner hover:border-[#FACC15]/50 transition-all cursor-pointer active:scale-95"
              title="شحن الرصيد"
            >
              <Plus size={12} className="text-white/90 shrink-0" />
              <span className="text-[11px] sm:text-xs font-black tracking-wide tabular-nums text-white">
                {balance.toLocaleString('en-US')}
              </span>
              <GoldDiamondIcon className="w-3.5 h-3.5 shrink-0" />
            </button>

            <button
              type="button"
              onClick={handleClose}
              title="إغلاق اللعبة"
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#21064C]/90 border border-white/20 flex items-center justify-center text-white/85 hover:text-white hover:bg-rose-500/30 transition-all cursor-pointer active:scale-95"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Main Golden-Framed Stage */}
        <div className="flex-1 min-h-0 px-2 pt-0.5 pb-2.5 flex flex-col relative">
          {/* Floating "Fruit" Pill overlapping top edge of board */}
          <div className="flex justify-center -mb-4 z-20 pointer-events-none shrink-0">
            <div className="px-7 py-1 rounded-2xl bg-gradient-to-b from-[#4B1896] to-[#270958] border-2 border-[#FDE047] shadow-[0_6px_16px_rgba(0,0,0,0.45)]">
              <span
                className="text-lg sm:text-[20px] font-black italic tracking-wide text-[#FACC15] block leading-none"
                style={{ fontFamily: 'Georgia, "Times New Roman", serif', textShadow: '0 2px 6px rgba(0,0,0,0.45)' }}
              >
                Fruit
              </span>
            </div>
          </div>

          {/* Outer Cream-Gold Cabinet Frame */}
          <div className="flex-1 min-h-0 rounded-[24px] p-[3px] bg-gradient-to-b from-[#FEF3C7] via-[#FDE68A] to-[#D97706] shadow-[0_10px_28px_rgba(0,0,0,0.5)] flex flex-col relative">
            <div className="flex-1 min-h-0 rounded-[21px] bg-gradient-to-b from-[#2B0C68] via-[#220856] to-[#17053D] px-2 pt-5 pb-1.5 flex flex-col justify-between relative overflow-visible">
              {/* Round Header Pill + Repeat Button */}
              <div className="relative flex items-center justify-center shrink-0 mb-1.5 min-h-[26px]">
                <div className="px-4 py-0.5 rounded-full bg-[#190642]/90 border border-white/15 shadow-inner text-[11px] font-bold text-white/95">
                  الجولة <span className="text-[#FDE047] font-black tabular-nums mx-0.5">{roundNumber}</span> من اليوم
                </div>
                <button
                  type="button"
                  onClick={handleRepeatBet}
                  disabled={isSpinning || Boolean(resultOverlay)}
                  title="تكرار رهان الجولة السابقة"
                  className={`absolute left-0 top-1/2 -translate-y-1/2 z-20 px-2.5 py-1 rounded-xl border transition-all cursor-pointer flex items-center gap-1 text-[10.5px] font-black shadow-md ${
                    lastRoundBets && !repeatedThisRound && !isSpinning
                      ? 'bg-[#361676]/95 border-[#FDE047]/65 text-white hover:bg-[#491F9E] active:scale-95'
                      : 'bg-[#260D56]/80 border-white/15 text-white/55 cursor-not-allowed'
                  }`}
                >
                  <RotateCcw size={10.5} className="opacity-85" />
                  <span>إعادة</span>
                </button>
              </div>

              {/* 3x3 Enlarged Game Grid */}
              <div dir="ltr" className="relative flex-1 min-h-0 flex items-center justify-center">
                <div
                  className="touch-bet-zone grid grid-cols-3 gap-1.5 sm:gap-2 mx-auto"
                  style={{ width: 'min(100%, 368px, 50vh)' }}
                >
                  {BOARD_GRID_SLOTS.map((slot) => {
                    if (slot === 'CENTER_TIMER') {
                      return (
                        <div
                          key="CENTER_TIMER"
                          title="العد التنازلي الموحد للجولة"
                          className="relative aspect-square rounded-2xl bg-gradient-to-b from-[#6B1124] via-[#4C0917] to-[#32040E] flex flex-col items-center justify-center shadow-[0_6px_18px_rgba(0,0,0,0.55)]"
                        >
                          <MarqueeBulbsFrame variant="red" activePulse={!isPerformanceMode} />
                          <SevenSegmentTimer value={timer} isSpinning={isSpinning} />
                        </div>
                      );
                    }

                    const cfg = FRUITS_CONFIG[slot];
                    return (
                      <FruitBoardTile
                        key={slot}
                        fruitId={slot}
                        mult={cfg.mult}
                        myBetOnTile={myBets[slot] || 0}
                        otherBetOnTile={otherRealBets[slot] || 0}
                        isHighlighted={highlightedFruit === slot}
                        disabled={isSpinning || Boolean(resultOverlay)}
                        activePulse={!isPerformanceMode}
                        onPlaceBet={handlePlaceBet}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Scrollable Glossy Bet Chips (100M..100, swipe left/right without resizing chips) */}
              <div
                ref={(el) => {
                  if (el && el.dataset.initScroll !== '1') {
                    el.dataset.initScroll = '1';
                    el.scrollLeft = el.scrollWidth;
                  }
                }}
                onWheel={(e) => {
                  if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                    e.currentTarget.scrollLeft += e.deltaY;
                  }
                }}
                dir="ltr"
                className="flex items-center gap-2.5 overflow-x-auto no-scrollbar py-2 px-1.5 shrink-0 touch-pan-x"
              >
                {BET_CHIPS.map((chip) => {
                  const isSelected = selectedChip === chip.value;
                  return (
                    <button
                      key={chip.value}
                      type="button"
                      onClick={() => {
                        selectedChipRef.current = chip.value;
                        setSelectedChip(chip.value);
                        playTone(600, 0.045, 'sine', 0.05);
                      }}
                      className={`relative shrink-0 w-[52px] h-[52px] sm:w-[54px] sm:h-[54px] rounded-full flex items-center justify-center gap-0.5 font-black ${
                        chip.label.length >= 4 ? 'text-[9.5px] sm:text-[10.5px]' : 'text-[10.5px] sm:text-[11.5px]'
                      } transition-transform duration-100 cursor-pointer active:translate-y-[3px] ${
                        isSelected
                          ? 'bg-gradient-to-b from-[#FEF08A] via-[#F59E0B] to-[#B45309] border-2 border-[#FEF9C3] border-b-[4px] border-b-[#78350F] text-white shadow-[0_4px_0_#78350F,0_0_18px_rgba(250,204,21,0.85),inset_0_2px_0_rgba(255,255,255,0.7)] active:shadow-[0_1px_0_#78350F] scale-105 -translate-y-0.5'
                          : 'bg-gradient-to-b from-[#7DD3FC] via-[#0284C7] to-[#0369A1] border-2 border-[#BAE6FD]/80 border-b-[4px] border-b-[#0C4A6E] text-white shadow-[0_4px_0_#075985,0_6px_12px_rgba(2,132,199,0.45),inset_0_2px_0_rgba(255,255,255,0.5)] active:shadow-[0_1px_0_#075985] hover:brightness-110'
                      }`}
                    >
                      <span className="absolute inset-1 rounded-full border border-dashed border-white/40 pointer-events-none" />
                      <span className="absolute inset-x-2.5 top-1 h-1 rounded-full bg-white/40 pointer-events-none" />
                      <GoldDiamondIcon className="w-3 h-3 shrink-0" />
                      <span className="tabular-nums [text-shadow:0_1px_2px_rgba(0,0,0,0.65)] tracking-tight">{chip.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Recent Winning Fruits Strip (Swipeable Last 20 Results) */}
              <div
                dir={dir}
                onWheel={(e) => {
                  if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                    e.currentTarget.scrollLeft -= e.deltaY;
                  }
                }}
                className="rounded-xl bg-[#130638]/95 border border-[#4C1D95]/60 px-2 py-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar touch-pan-x shrink-0 shadow-[inset_0_2px_6px_rgba(0,0,0,0.55)]"
              >
                {recentStrip.slice(0, 20).map((fruitId, idx) => {
                  const isNewest = idx === 0;
                  return (
                    <div
                      key={`${fruitId}-${idx}`}
                      className={`relative shrink-0 w-9 h-9 rounded-lg bg-[#0D0729] flex items-center justify-center p-0.5 ${
                        isNewest
                          ? 'border-2 border-[#FACC15] shadow-[0_0_8px_rgba(250,204,21,0.45)]'
                          : 'border border-white/15'
                      }`}
                    >
                      <FruitArt fruit={fruitId} className="w-[84%] h-[84%]" />
                      {isNewest && (
                        <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 bg-[#FACC15] text-[#1A0538] text-[6.5px] font-black px-1 py-[0.5px] rounded-full leading-none shadow-sm">
                          NEW
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Toast Notification */}
        <AnimatePresence>
          {toastMsg && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              className="absolute top-12 left-1/2 -translate-x-1/2 z-[150] px-4 py-1.5 rounded-full bg-[#140530]/95 border border-[#FACC15]/70 text-amber-100 text-xs font-bold shadow-xl whitespace-nowrap"
            >
              {toastMsg}
            </motion.div>
          )}
        </AnimatePresence>

        {/* End-of-Round Winner & Top 3 Podium Overlay */}
        <AnimatePresence>
          {resultOverlay && (
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'tween', duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-x-0 bottom-0 h-[70%] z-30 bg-gradient-to-b from-[#3A148A] via-[#2B0C6B] to-[#1B0648] rounded-t-[26px] border-t border-white/25 shadow-[0_-18px_45px_rgba(0,0,0,0.75)] flex flex-col justify-between overflow-hidden"
            >
              {/* Header Bar */}
              <div className="relative px-4 py-2 bg-gradient-to-r from-[#5D24C7] via-[#7636E8] to-[#5D24C7] flex items-center justify-center shrink-0">
                <span className="text-xs font-black text-white">
                  الجولة <span className="text-[#FDE047] tabular-nums">{resultOverlay.round}</span> من اليوم
                </span>
                <span
                  dir="ltr"
                  className="absolute left-4 text-xs font-bold text-white/85 tabular-nums"
                >
                  {resultOverlay.countdown}s
                </span>
              </div>

              {/* Winning Fruit + Player Outcome */}
              <div className="flex flex-col items-center justify-center gap-1.5 pt-1 px-4">
                <div className="w-16 h-16 rounded-2xl bg-[radial-gradient(circle_at_50%_40%,#24155A_0%,#0B0624_82%)] border-2 border-[#FDE047]/65 shadow-[0_6px_18px_rgba(0,0,0,0.6),0_0_18px_rgba(250,204,21,0.3)] flex items-center justify-center p-1">
                  <FruitArt fruit={resultOverlay.winningFruit} className="w-full h-full" />
                </div>

                {resultOverlay.myTotalBet === 0 ? (
                  <p className="text-xs sm:text-sm font-black text-white/95">لم تشارك في هذه الجولة</p>
                ) : resultOverlay.myWinAmount > 0 ? (
                  <div className="flex items-center gap-1.5 text-xs sm:text-sm font-black text-[#FDE047]">
                    <span>ربحت</span>
                    <span className="tabular-nums">+{resultOverlay.myWinAmount.toLocaleString('en-US')}</span>
                    <GoldDiamondIcon className="w-4 h-4" />
                  </div>
                ) : (
                  <p className="text-xs sm:text-sm font-bold text-rose-300">
                    خسرت {resultOverlay.myTotalBet.toLocaleString('en-US')} هذه الجولة
                  </p>
                )}
              </div>

              {/* Divider */}
              <div className="px-6 flex items-center gap-3">
                <div className="flex-1 h-px bg-white/15" />
                <span className="text-[10.5px] font-bold text-white/75">الفائز الأكبر في هذه الجولة</span>
                <div className="flex-1 h-px bg-white/15" />
              </div>

              {/* Top 3 Real Winners Podium (ZERO fake bots or losers) */}
              {resultOverlay.podium.length === 0 ? (
                <div className="px-4 pb-5 pt-2 flex flex-col items-center justify-center text-center gap-1">
                  <span className="text-xs font-bold text-white/60">لا يوجد فائز في هذه الجولة</span>
                </div>
              ) : (
                <div
                  dir="ltr"
                  className={`px-4 pb-3.5 pt-1 grid gap-2 items-end ${
                    resultOverlay.podium.length === 1
                      ? 'grid-cols-1 max-w-[140px] mx-auto'
                      : resultOverlay.podium.length === 2
                      ? 'grid-cols-2 max-w-[260px] mx-auto'
                      : 'grid-cols-3'
                  }`}
                >
                  {(resultOverlay.podium.length === 3
                    ? [resultOverlay.podium[2], resultOverlay.podium[0], resultOverlay.podium[1]]
                    : resultOverlay.podium
                  ).map((p) => {
                    const isFirst = p.rank === 1;
                    const isSecond = p.rank === 2;
                    const didWin = p.winAmount > 0;
                    const ringColor = isFirst
                      ? 'border-[#FACC15]'
                      : isSecond
                      ? 'border-[#CBD5E1]'
                      : 'border-[#F59E0B]';
                    const ribbonBg = isFirst
                      ? 'bg-[#FACC15] text-[#280861]'
                      : isSecond
                      ? 'bg-[#94A3B8] text-[#0F172A]'
                      : 'bg-[#D97706] text-white';

                    return (
                      <div
                        key={p.userId}
                        className={`flex flex-col items-center gap-0.5 ${
                          isFirst && resultOverlay.podium.length === 3 ? '-translate-y-2' : ''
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
                            className={`w-11 h-11 rounded-full border-2 ${ringColor} bg-[#1A0847] overflow-hidden flex items-center justify-center shadow-lg`}
                          >
                            {p.avatar ? (
                              <img
                                src={p.avatar}
                                alt={p.name}
                                referrerPolicy="no-referrer"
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
                        <div
                          className={`flex items-center gap-1 text-[10px] font-black tabular-nums ${
                            didWin ? 'text-[#FDE047]' : 'text-white/75'
                          }`}
                        >
                          <span>{didWin ? `+${formatCompact(p.winAmount)}` : formatCompact(p.totalBet)}</span>
                          <GoldDiamondIcon className="w-3 h-3" />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Rules & Multipliers Modal */}
        <AnimatePresence>
          {showRulesModal && (
            <div
              onClick={() => setShowRulesModal(false)}
              className="absolute inset-0 z-40 bg-black/72 flex items-center justify-center p-4"
            >
              <motion.div
                initial={{ scale: 0.92, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.92, opacity: 0 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-h-[92%] rounded-3xl bg-[#220956] border-2 border-[#FACC15]/80 shadow-2xl flex flex-col overflow-hidden text-white"
              >
                <div className="px-4 py-2.5 bg-[#36117E] border-b border-white/10 flex items-center justify-between shrink-0">
                  <h3 className="text-sm font-black text-[#FACC15]">قواعد ومضاعفات اللعبة</h3>
                  <button
                    type="button"
                    onClick={() => setShowRulesModal(false)}
                    className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
                  >
                    <X size={15} />
                  </button>
                </div>

                <div className="p-3.5 flex-1 min-h-0 overflow-y-auto flex flex-col gap-3">
                  <div className="text-[11.5px] leading-relaxed text-white/90 font-medium space-y-1.5">
                    <p>
                      اختر قيمة الرهان من الأزرار الخمسة في الأسفل، ثم اضغط على أي فاكهة في الشبكة لوضع رهانك (بحد أقصى 6 خانات مختلفة في الجولة الواحدة) قبل انتهاء العداد في المنتصف.
                    </p>
                    <p>
                      تدور العجلة تلقائياً بتوقيت موحد عند جميع اللاعبين فور انتهاء العداد، ويمكنك استخدام زر &quot;إعادة&quot; لتكرار رهان الجولة السابقة مرة واحدة في كل جولة.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    {RULES_FRUITS_ORDER.map((fid) => {
                      const f = FRUITS_CONFIG[fid];
                      return (
                        <div
                          key={fid}
                          className="rounded-xl bg-[#190744] border border-white/10 px-2.5 py-1.5 flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="w-6 h-6 rounded-lg bg-[#0F082E] flex items-center justify-center p-0.5 shrink-0">
                              <FruitArt fruit={fid} className="w-full h-full" />
                            </div>
                            <span className="text-[11px] font-bold text-white truncate">{f.nameAr}</span>
                          </div>
                          <span className="text-[11px] font-black text-[#FACC15] shrink-0">{f.mult} مرة</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Personal Round History Modal ("سجل") */}
        <AnimatePresence>
          {showHistoryModal && (
            <div
              onClick={() => setShowHistoryModal(false)}
              className="absolute inset-0 z-40 bg-black/55 flex flex-col justify-end"
            >
              <motion.div
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                transition={{ type: 'tween', duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                onClick={(e) => e.stopPropagation()}
                className="h-[84%] rounded-t-[28px] bg-gradient-to-b from-[#34107E] to-[#190544] border-t border-white/25 shadow-2xl flex flex-col overflow-hidden"
              >
                <div className="px-4 py-3 bg-gradient-to-r from-[#5D24C7] via-[#7636E8] to-[#5D24C7] flex items-center justify-between shrink-0">
                  <span className="text-sm font-black text-white">سجل (ID: {userIdStr})</span>
                  <button
                    type="button"
                    onClick={() => setShowHistoryModal(false)}
                    className="w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white cursor-pointer"
                  >
                    <X size={15} />
                  </button>
                </div>

                <div className="p-3.5 flex-1 min-h-0 overflow-y-auto flex flex-col gap-2.5">
                  {/* Daily Winnings Card */}
                  <div className="rounded-2xl bg-[#220956] border border-white/15 px-4 py-3 flex items-center justify-between shrink-0">
                    <span className="text-xs font-bold text-white/90">اربح اليوم</span>
                    <div className="flex items-center gap-1.5 text-sm font-black text-[#FACC15] tabular-nums">
                      <GoldDiamondIcon className="w-4 h-4" />
                      <span>{dailyWinTotal.toLocaleString('en-US')}</span>
                    </div>
                  </div>

                  {historyList.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-white/55 text-xs gap-2 py-10">
                      <ClipboardList size={28} className="opacity-50" />
                      <span>لم تكتمل أي جولة بعد اليوم</span>
                    </div>
                  ) : (
                    historyList.map((item) => {
                      const participated = item.totalBet > 0;
                      const won = item.winAmount > 0;
                      const betEntries = Object.entries(item.myBets).filter(([, amt]) => (amt || 0) > 0) as Array<[FruitId, number]>;
                      return (
                        <div
                          key={`${item.round}-${item.timestamp}`}
                          className="rounded-2xl bg-[#220956]/90 border border-white/10 p-3 flex flex-col gap-2"
                        >
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-black text-white">جولة {item.round}</span>
                            <span dir="ltr" className="text-white/55 font-mono">
                              {item.timestamp}
                            </span>
                          </div>

                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-white/75 font-bold">الفوز</span>
                              <div className="w-8 h-8 rounded-lg bg-[#0F082E] border border-white/10 flex items-center justify-center p-1">
                                <FruitArt fruit={item.winningFruit} className="w-full h-full" />
                              </div>
                            </div>

                            {!participated ? (
                              <span className="text-xs text-white/55 font-medium">لم يشارك</span>
                            ) : won ? (
                              <span className="text-xs font-black text-emerald-400">
                                ربح +{item.winAmount.toLocaleString('en-US')}
                              </span>
                            ) : (
                              <span className="text-xs font-bold text-white/60">خسر</span>
                            )}
                          </div>

                          {participated && betEntries.length > 0 && (
                            <div className="pt-1.5 border-t border-white/10 flex items-center justify-between gap-2 flex-wrap">
                              <span className="text-[11px] text-white/70 font-bold">خاص بي</span>
                              <div className="flex items-center gap-2 flex-wrap">
                                {betEntries.map(([fid, amt]) => (
                                  <div
                                    key={fid}
                                    className="flex items-center gap-1 bg-[#140538] border border-white/10 rounded-lg px-2 py-1"
                                  >
                                    <div className="w-5 h-5 rounded bg-[#0F082E] p-0.5 flex items-center justify-center">
                                      <FruitArt fruit={fid} className="w-full h-full" />
                                    </div>
                                    <span className="text-[11px] font-black text-white tabular-nums">
                                      {amt.toLocaleString('en-US')}
                                    </span>
                                    <GoldDiamondIcon className="w-3 h-3" />
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Daily Leaderboard Modal ("الترتيب اليوم") */}
        <AnimatePresence>
          {showLeaderboardModal && (
            <div
              onClick={() => setShowLeaderboardModal(false)}
              className="absolute inset-0 z-40 bg-black/55 flex flex-col justify-end"
            >
              <motion.div
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                transition={{ type: 'tween', duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                onClick={(e) => e.stopPropagation()}
                className="h-[84%] rounded-t-[28px] bg-gradient-to-b from-[#34107E] to-[#190544] border-t border-white/25 shadow-2xl flex flex-col overflow-hidden"
              >
                <div className="px-4 py-3 bg-gradient-to-r from-[#5D24C7] via-[#7636E8] to-[#5D24C7] flex items-center justify-between shrink-0">
                  <span className="text-sm font-black text-white">الترتيب اليوم</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setShowLeaderboardModal(false);
                        setShowRulesModal(true);
                      }}
                      className="w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white cursor-pointer"
                    >
                      <Info size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowLeaderboardModal(false)}
                      className="w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white cursor-pointer"
                    >
                      <X size={15} />
                    </button>
                  </div>
                </div>

                <div className="p-3.5 flex-1 min-h-0 overflow-y-auto flex flex-col gap-2">
                  {isLoadingLeaderboard && leaderboardList.filter((e) => e.totalWin > 0).length === 0 ? (
                    <div className="flex-1 flex items-center justify-center text-xs text-white/60 py-10">
                      جاري تحميل الترتيب الحقيقي...
                    </div>
                  ) : leaderboardList.filter((e) => e.totalWin > 0).length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-center text-white/60 text-xs gap-2 py-10 px-4">
                      <Trophy size={28} className="opacity-45 text-[#FACC15]" />
                      <span>لا يوجد فائزون مسجلون اليوم بعد — اربح في جولة لتظهر هنا!</span>
                    </div>
                  ) : (
                    leaderboardList
                      .filter((e) => e.totalWin > 0)
                      .map((entry, index) => {
                      const rank = index + 1;
                      const isSelf = String(entry.userId) === userIdStr;
                      const displayInitials = (entry.userName || 'لا').slice(0, 2);
                      return (
                        <div
                          key={entry.userId}
                          className={`rounded-2xl px-3 py-2.5 flex items-center justify-between gap-2 border ${
                            isSelf
                              ? 'bg-[#321275] border-[#FACC15]/45'
                              : 'bg-[#220956]/80 border-white/10'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {/* Rank Medal */}
                            <div className="w-7 h-7 flex items-center justify-center shrink-0">
                              {rank === 1 ? (
                                <span className="w-7 h-7 rounded-full bg-gradient-to-b from-[#FDE047] to-[#D97706] text-[#280861] text-xs font-black flex items-center justify-center shadow">
                                  1
                                </span>
                              ) : rank === 2 ? (
                                <span className="w-7 h-7 rounded-full bg-gradient-to-b from-slate-200 to-slate-400 text-slate-900 text-xs font-black flex items-center justify-center shadow">
                                  2
                                </span>
                              ) : rank === 3 ? (
                                <span className="w-7 h-7 rounded-full bg-gradient-to-b from-amber-500 to-orange-800 text-white text-xs font-black flex items-center justify-center shadow">
                                  3
                                </span>
                              ) : (
                                <span className="text-xs font-black text-white/75 tabular-nums">{rank}</span>
                              )}
                            </div>

                            {/* Real Avatar / Initials */}
                            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-600 to-indigo-800 border border-white/20 flex items-center justify-center overflow-hidden shrink-0">
                              {entry.userAvatar ? (
                                <img
                                  src={entry.userAvatar}
                                  alt={entry.userName}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <span className="text-xs font-black text-amber-100">{displayInitials}</span>
                              )}
                            </div>

                            {/* Real Name & ID */}
                            <div className="flex flex-col min-w-0">
                              <span className={`text-xs font-black truncate ${isSelf ? 'text-[#FACC15]' : 'text-white'}`}>
                                {isSelf ? `${entry.userName} (أنت)` : entry.userName}
                              </span>
                              <span className="text-[10px] text-white/55 font-mono truncate">ID: {entry.userId}</span>
                            </div>
                          </div>

                          {/* Real Daily Win Score Pill */}
                          <div className="px-3 py-1.5 rounded-full bg-[#15063A] border border-white/10 flex items-center gap-1.5 shrink-0">
                            <span className="text-xs font-black text-white/90 tabular-nums">
                              {formatCompact(entry.totalWin)}
                            </span>
                            <GoldDiamondIcon className="w-3.5 h-3.5" />
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>
      {/* Clean empty bottom safe-area continuation so game cabinet stays naturally proportioned */}
      <div
        aria-hidden="true"
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-[410px] shrink-0 bg-[#21074D]"
        style={{ height: 'var(--safe-bottom, env(safe-area-inset-bottom, 0px))' }}
      />
    </div>
  );
}

export const FruitGridGame = React.memo(FruitGridGameInner);
