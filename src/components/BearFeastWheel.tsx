import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  HelpCircle,
  Volume2,
  VolumeX,
  Clock,
  Info,
  Plus,
  Trophy,
  RotateCcw,
  Sparkles,
  Music
} from 'lucide-react';
import { getUnifiedBalance, syncUnifiedBalance } from '../utils/wallet.ts';
import { getAuthHeaders } from '../utils/authToken.ts';
import { CoinEmblem3D } from './CoinEmblem3D.tsx';
import { FoodItemArt, ChefBearMascot, RealisticPokerChip, PokerChipVariant } from './GameArtwork.tsx';
import bearFeastBg from '../assets/images/bear_feast_bright_1795043646908.jpg';
import { useAppI18n } from '../utils/i18n.tsx';

export interface BearFeastWheelProps {
  onClose: () => void;
  currentUser?: any;
  onUpdateUser?: (updated: any) => void;
  onOpenRecharge?: () => void;
  isPerformanceMode?: boolean;
}

export interface FoodSlot {
  id: string;
  name: string;
  multiplier: number;
  emoji: string;
  type: 'fruit' | 'dish';
  clockPos: string;
  angleDeg: number;
}

const FOOD_SLOTS: FoodSlot[] = [
  { id: 'apple', name: 'تفاحة حمراء', multiplier: 5, emoji: '🍎', type: 'fruit', clockPos: '12:00', angleDeg: 0 },
  { id: 'lemon', name: 'ليمونة صفراء', multiplier: 5, emoji: '🍋', type: 'fruit', clockPos: '1:30', angleDeg: 45 },
  { id: 'strawberry', name: 'فراولة حمراء', multiplier: 5, emoji: '🍓', type: 'fruit', clockPos: '3:00', angleDeg: 90 },
  { id: 'mango', name: 'مانجو صفراء', multiplier: 5, emoji: '🥭', type: 'fruit', clockPos: '4:30', angleDeg: 135 },
  { id: 'fish', name: 'سمكة مطبوخة', multiplier: 10, emoji: '🐟', type: 'dish', clockPos: '6:00', angleDeg: 180 },
  { id: 'burger', name: 'برجر عصيري', multiplier: 15, emoji: '🍔', type: 'dish', clockPos: '7:30', angleDeg: 225 },
  { id: 'pizza', name: 'شريحة بيتزا', multiplier: 25, emoji: '🍕', type: 'dish', clockPos: '9:00', angleDeg: 270 },
  { id: 'chicken', name: 'دجاجة محمرة', multiplier: 45, emoji: '🍗', type: 'dish', clockPos: '10:30', angleDeg: 315 },
];

const EPOCH_MS = 38500;
const BETTING_MS = 30000;

function getRoundNumberForEpoch(epoch: number): number {
  const epochStartMs = epoch * EPOCH_MS;
  const d = new Date(epochStartMs);
  const dayStartMs = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.max(1, Math.floor((epochStartMs - dayStartMs) / EPOCH_MS) + 1);
}

const getEpochOutcome = (epoch: number) => {
  const s1 = Math.abs(Math.sin(epoch * 127.1 + 311.7) * 43758.5453123);
  const rand1 = s1 - Math.floor(s1);

  const s2 = Math.abs(Math.sin(epoch * 269.5 + 183.3) * 43758.5453123);
  const rand2 = s2 - Math.floor(s2);

  let isBonusFruitPlate = false;
  let isBonusPizzaPlate = false;
  let winningIdx = 0;

  if (rand1 < 0.04) {
    isBonusFruitPlate = true;
    winningIdx = Math.floor(rand2 * 4);
  } else if (rand1 < 0.07) {
    isBonusPizzaPlate = true;
    winningIdx = 4 + Math.floor(rand2 * 4);
  } else {
    const regularWeights = [24, 24, 24, 24, 12, 8, 5, 3];
    const totalWeight = regularWeights.reduce((a, b) => a + b, 0);
    let p = rand2 * totalWeight;
    for (let i = 0; i < FOOD_SLOTS.length; i++) {
      p -= regularWeights[i];
      if (p <= 0) {
        winningIdx = i;
        break;
      }
    }
  }

  return { winningIdx, isBonusFruitPlate, isBonusPizzaPlate };
};

const getInitialSynchronizedHistory = () => {
  const currentEpoch = Math.floor(Date.now() / EPOCH_MS);
  const list = [];
  for (let i = 20; i >= 1; i--) {
    const pastEpoch = currentEpoch - i;
    const { winningIdx, isBonusFruitPlate, isBonusPizzaPlate } = getEpochOutcome(pastEpoch);
    if (isBonusFruitPlate) {
      list.push({ id: 'fruit_plate', name: 'صحن فاكهة (x5)', emoji: '🥣', isNew: i === 1 });
    } else if (isBonusPizzaPlate) {
      list.push({ id: 'pizza_plate', name: 'صحن بيتزا', emoji: '🍽️', isNew: i === 1 });
    } else {
      const slot = FOOD_SLOTS[winningIdx];
      list.push({ id: slot.id, name: slot.name, emoji: slot.emoji, isNew: i === 1 });
    }
  }
  return list;
};

function formatCompactCoins(amount: number): string {
  if (amount >= 1000000) {
    return `${(amount / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (amount >= 1000) {
    return `${(amount / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return `${amount}`;
}

function BearRankCrown({ rank }: { rank: number }) {
  const crownStyles: Record<number, { bg: string; text: string }> = {
    1: { bg: 'from-amber-300 via-yellow-400 to-amber-500', text: 'text-slate-950 font-black' },
    2: { bg: 'from-slate-200 to-slate-400', text: 'text-slate-900 font-black' },
    3: { bg: 'from-amber-600 via-orange-500 to-amber-800', text: 'text-white font-black' }
  };
  const currentStyle = crownStyles[rank] || { bg: 'from-slate-600 to-slate-700', text: 'text-white font-bold' };

  return (
    <div className={`relative flex items-center justify-center shrink-0 w-7 h-7 rounded-full bg-gradient-to-br ${currentStyle.bg} border border-white/25 shadow-md`}>
      <span className={`text-[11px] font-mono tabular-nums ${currentStyle.text} leading-none`}>{rank}</span>
    </div>
  );
}

function BearUserAvatar({ avatar, name, rank }: { avatar?: string; name: string; rank: number }) {
  const [imgErr, setImgErr] = useState(false);
  useEffect(() => {
    setImgErr(false);
  }, [avatar]);

  const borderColored = rank === 1 ? 'border-amber-300' : rank === 2 ? 'border-slate-300' : 'border-orange-500';
  const cleanAvatar = typeof avatar === 'string' ? avatar.trim() : '';

  return (
    <div className={`w-8 h-8 rounded-full border-2 ${borderColored} overflow-hidden shadow-inner flex-shrink-0 bg-[#3B1033]`}>
      {cleanAvatar && !imgErr ? (
        <img
          src={cleanAvatar}
          alt={name}
          referrerPolicy="no-referrer"
          decoding="async"
          onError={() => setImgErr(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="w-full h-full bg-gradient-to-tr from-[#6E234E] to-[#9D2E6F] text-amber-200 flex items-center justify-center">
          <svg viewBox="0 0 24 24" className="w-4.5 h-4.5 fill-current opacity-90" aria-hidden="true">
            <path d="M12 12c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5zm0 2c-3.33 0-10 1.67-10 5v2h20v-2c0-3.33-6.67-5-10-5z" />
          </svg>
        </div>
      )}
    </div>
  );
}

const formatCompactSlotAmount = (n: number) => {
  if (n >= 1000000) return `${(n / 1000000).toFixed(n % 1000000 === 0 ? 0 : 1)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(n % 1000 === 0 ? 0 : 1)}K`;
  return `${n}`;
};

interface BearFoodPedestalProps {
  slot: FoodSlot;
  posX: number;
  posY: number;
  isWinner: boolean;
  myBetAmt: number;
  otherBetAmt: number;
  onSelect: (slot: FoodSlot) => void;
  highlightRef: (el: HTMLDivElement | null) => void;
}

const BearFoodPedestal: React.FC<BearFoodPedestalProps> = React.memo(({
  slot,
  posX,
  posY,
  isWinner,
  myBetAmt,
  otherBetAmt,
  onSelect,
  highlightRef,
}) => {
  const hasMyBet = myBetAmt > 0;
  const hasOtherBet = otherBetAmt > 0;
  const lastPointerBetTsRef = useRef<number>(0);
  const prevMyBetRef = useRef<number>(myBetAmt);
  const [popState, setPopState] = useState<{ seq: number; delta: number }>({ seq: 0, delta: 0 });

  useEffect(() => {
    if (myBetAmt > prevMyBetRef.current) {
      const delta = myBetAmt - prevMyBetRef.current;
      setPopState(prev => ({ seq: prev.seq + 1, delta }));
    }
    prevMyBetRef.current = myBetAmt;
  }, [myBetAmt]);

  return (
    <button
      type="button"
      onPointerDown={(e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        lastPointerBetTsRef.current = performance.now();
        onSelect(slot);
      }}
      onClick={(e) => {
        if (e.detail !== 0 || performance.now() - lastPointerBetTsRef.current < 450) {
          return;
        }
        onSelect(slot);
      }}
      style={{
        left: `${posX - 42}px`,
        top: `${posY - 42}px`,
      }}
      className={`touch-bet-zone absolute w-[84px] h-[84px] rounded-2xl p-0.5 pb-1 select-none cursor-pointer border-2 border-b-[4px] active:translate-y-[2.5px] ${
        isWinner
          ? 'bg-gradient-to-b from-[#FBBF24] via-[#D97706] to-[#92400E] border-amber-100 border-b-[#78350F] shadow-[0_4px_0_#78350F,0_0_20px_rgba(245,158,11,0.82),inset_0_2px_0_rgba(255,255,255,0.55)] z-30 text-white'
          : 'bg-gradient-to-b from-[#8A3063] via-[#591A3F] to-[#360C26] border-amber-300/85 border-b-[#220617] shadow-[0_4px_0_#1D0514,0_8px_16px_rgba(25,4,18,0.55),inset_0_1.5px_0_rgba(255,255,255,0.38)] active:shadow-[0_1px_0_#1D0514] z-10 text-amber-50'
      }`}
      title={`${slot.name} (x${slot.multiplier})`}
    >
      {/* Pre-mounted GPU opacity-only spin highlight overlay (silky comet trail, zero shadow/gradient repaint) */}
      <div
        ref={highlightRef}
        aria-hidden="true"
        style={{
          opacity: 0,
          willChange: 'opacity',
          transform: 'translateZ(0)',
          transition: 'opacity 110ms ease-out',
        }}
        className="pointer-events-none absolute -inset-[2px] rounded-2xl border-2 border-[#FEF08A] bg-gradient-to-b from-[#FEF08A]/55 via-[#F59E0B]/35 to-[#EA580C]/42 z-30"
      />
      <span className="pointer-events-none absolute inset-x-2 top-[2px] h-[3px] rounded-full bg-gradient-to-r from-white/10 via-white/45 to-white/10" />
      {popState.seq > 0 && (
        <span
          key={`pop-${popState.seq}`}
          className="bet-chip-float pointer-events-none absolute -top-2.5 left-1/2 z-40 px-1.5 py-0.5 rounded-full bg-gradient-to-r from-amber-300 to-amber-500 text-[#3B0D24] border border-white/80 text-[9.5px] font-black font-mono tabular-nums shadow-md whitespace-nowrap"
        >
          +{formatCompactSlotAmount(popState.delta)}
        </span>
      )}

      <div
        key={popState.seq}
        className={`relative w-full h-full flex items-center justify-center ${
          popState.seq > 0 ? 'bet-slot-pop' : ''
        }`}
      >
        {/* Top Multiplier Badge */}
        <span
          className={`absolute top-0.5 right-0.5 z-20 text-[10px] font-black font-mono tabular-nums leading-none px-1.5 py-0.5 rounded-md shadow-[0_2px_0_rgba(0,0,0,0.45)] ${
            isWinner
              ? 'bg-black/65 text-amber-100 border border-amber-200/55'
              : 'bg-[#2C091F]/95 text-amber-200 border border-amber-300/45'
          }`}
        >
          x{slot.multiplier}
        </span>

        {/* Active Bet Marker Dot */}
        {hasMyBet && (
          <span className="absolute top-1 left-1 z-20 w-2 h-2 rounded-full bg-amber-300 shadow-[0_0_6px_rgba(253,224,71,0.95)]" />
        )}
        {!hasMyBet && hasOtherBet && (
          <span className="absolute top-1 left-1 z-20 w-2 h-2 rounded-full bg-cyan-300" />
        )}

        {/* Enlarged Photorealistic Food & Fruit Medallion inside Recessed 3D Platter */}
        <div className="w-[66px] h-[66px] rounded-xl bg-[radial-gradient(circle_at_50%_38%,rgba(130,42,86,0.45)_0%,rgba(36,7,25,0.72)_85%)] border border-black/35 border-b-white/20 shadow-[inset_0_2px_6px_rgba(12,2,10,0.65)] flex items-center justify-center shrink-0 pointer-events-none">
          <FoodItemArt
            id={slot.id}
            className="w-[60px] h-[60px] shrink-0 pointer-events-none"
          />
        </div>

        {/* Bottom Bet Badge (shown only when a bet is placed) */}
        {(hasMyBet || hasOtherBet) && (
          <div className="absolute bottom-0.5 left-1/2 -translate-x-1/2 z-20 leading-none pointer-events-none">
            {hasMyBet ? (
              <span className="inline-block text-[10px] font-black font-mono tabular-nums text-amber-200 bg-black/80 border border-amber-300/80 rounded-md px-1.5 py-0.5 shadow-[0_2px_0_#000] whitespace-nowrap">
                {formatCompactSlotAmount(myBetAmt)}
              </span>
            ) : (
              <span className="inline-block text-[9.5px] font-bold font-mono tabular-nums text-white bg-cyan-700/95 border border-cyan-300/60 rounded-md px-1.5 py-0.5 shadow-[0_2px_0_#083344] whitespace-nowrap">
                {formatCompactSlotAmount(otherBetAmt)}
              </span>
            )}
          </div>
        )}
      </div>
    </button>
  );
});

const WHEEL_SLOT_POSITIONS = FOOD_SLOTS.map((slot) => {
  const rad = (slot.angleDeg - 90) * (Math.PI / 180);
  const radius = 130;
  return {
    x: Math.round(174 + radius * Math.cos(rad)),
    y: Math.round(174 + radius * Math.sin(rad)),
  };
});

const BearWheelSpokes = React.memo(() => (
  <>
    {WHEEL_SLOT_POSITIONS.map((pos, i) => (
      <line
        key={`spoke-${i}`}
        x1="174"
        y1="174"
        x2={pos.x}
        y2={pos.y}
        stroke="rgba(251,191,36,0.34)"
        strokeWidth="2"
        strokeLinecap="round"
      />
    ))}
  </>
));

const BearSlotPointerHand = React.memo(() => (
  <svg viewBox="0 0 48 48" className="w-[44px] h-[44px] bf-hand-tap pointer-events-none select-none" aria-hidden="true">
    <defs>
      <linearGradient id="bf-hand-glove" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="55%" stopColor="#FEF3C7" />
        <stop offset="100%" stopColor="#FDE68A" />
      </linearGradient>
      <linearGradient id="bf-hand-cuff" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#FDE047" />
        <stop offset="55%" stopColor="#F59E0B" />
        <stop offset="100%" stopColor="#B45309" />
      </linearGradient>
    </defs>
    {/* Grounded soft shadow silhouette (no CSS filter needed) */}
    <g transform="translate(2.5, 3.5)" opacity="0.42">
      <path d="M12.5 8.5c-1.8 0-3.2 1.4-3.2 3.2v12.8l-2.1-2.1c-1.4-1.4-3.6-1.3-4.9.2-1.2 1.3-1.1 3.4.2 4.7l7.9 8.2c1.6 1.6 3.7 2.5 6 2.5h9.2c4.4 0 8-3.6 8-8V20.5c0-1.9-1.5-3.4-3.4-3.4-.8 0-1.5.3-2.1.7-.4-1.4-1.7-2.4-3.2-2.4-.8 0-1.6.3-2.2.8-.5-1.3-1.7-2.2-3.2-2.2-.8 0-1.6.3-2.2.8V11.7c0-1.8-1.4-3.2-3.2-3.2z" fill="#180410" />
    </g>
    {/* Crisp 3D Gloved Pointing Hand tilted slightly up-left */}
    <g transform="rotate(-16 24 24)">
      {/* Glove body + extended index finger */}
      <path
        d="M15.5 6.5c-1.85 0-3.3 1.45-3.3 3.3v13.2l-2.3-2.2c-1.45-1.35-3.75-1.2-5 .3-1.15 1.4-1 3.5.3 4.8l8.1 8.1c1.6 1.6 3.8 2.5 6.1 2.5h8.2c4.5 0 8.1-3.6 8.1-8.1V19.6c0-1.9-1.55-3.4-3.45-3.4-.85 0-1.6.3-2.2.8-.45-1.4-1.75-2.45-3.3-2.45-.85 0-1.6.3-2.2.85-.5-1.35-1.8-2.3-3.3-2.3-.85 0-1.6.3-2.2.8V9.8c0-1.85-1.45-3.3-3.35-3.3z"
        fill="url(#bf-hand-glove)"
        stroke="#78350F"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      {/* Knuckle / glove crease lines */}
      <path d="M22.3 16.2v4.6M26.8 17v4.4M31.2 18.6v3.8" stroke="#D97706" strokeWidth="1.35" strokeLinecap="round" opacity="0.6" />
      {/* Glossy fingertip highlight */}
      <ellipse cx="14.7" cy="10.2" rx="1.15" ry="2.1" fill="#FFFFFF" opacity="0.85" />
      {/* Golden wrist cuff */}
      <rect x="17.5" y="34.2" width="16.5" height="6.2" rx="3.1" fill="url(#bf-hand-cuff)" stroke="#78350F" strokeWidth="1.9" />
      <line x1="20" y1="36.1" x2="31.5" y2="36.1" stroke="#FEF9C3" strokeWidth="1.2" strokeLinecap="round" opacity="0.85" />
    </g>
  </svg>
));

const BearFeastWheelInner: React.FC<BearFeastWheelProps> = ({
  onClose,
  currentUser,
  onUpdateUser,
  onOpenRecharge,
  isPerformanceMode = false,
}) => {
  const { dir } = useAppI18n();
  const [balance, setBalance] = useState<number>(() => getUnifiedBalance(currentUser));
  const [bgError, setBgError] = useState(false);
  const wheelStageRef = useRef<HTMLDivElement>(null);
  const [wheelScale, setWheelScale] = useState(1);

  useEffect(() => {
    const el = wheelStageRef.current;
    if (!el) return;
    const updateScale = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w > 0 && h > 0) {
        const next = Math.min(1, (w - 12) / 348, (h - 8) / 348);
        setWheelScale(Number(Math.max(0.68, next).toFixed(3)));
      }
    };
    updateScale();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateScale) : null;
    ro?.observe(el);
    window.addEventListener('resize', updateScale);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', updateScale);
    };
  }, []);

  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;
  const onUpdateUserRef = useRef(onUpdateUser);
  onUpdateUserRef.current = onUpdateUser;
  const lastSyncedBalanceRef = useRef<number>(balance);
  const lastProcessedParentCoinsRef = useRef<number>(balance);
  const syncedBalancesQueueRef = useRef<number[]>([]);
  const balanceSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const balanceRef = useRef(balance);
  balanceRef.current = balance;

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

  useEffect(() => {
    if (lastSyncedBalanceRef.current !== balance) {
      scheduleBalanceSync();
    }
  }, [balance, scheduleBalanceSync]);

  const parentCoins = getUnifiedBalance(currentUser);
  useEffect(() => {
    if (parentCoins !== undefined && parentCoins !== lastProcessedParentCoinsRef.current) {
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

  const [selectedChip, setSelectedChip] = useState<number>(100);
  const [bets, setBets] = useState<Record<string, number>>({
    apple: 0,
    lemon: 0,
    strawberry: 0,
    mango: 0,
    fish: 0,
    burger: 0,
    pizza: 0,
    chicken: 0,
  });

  const [otherBets, setOtherBets] = useState<Record<string, number>>({
    apple: 0,
    lemon: 0,
    strawberry: 0,
    mango: 0,
    fish: 0,
    burger: 0,
    pizza: 0,
    chicken: 0,
  });

  const [lastBets, setLastBets] = useState<Record<string, number>>({});
  const [handSlotIndex, setHandSlotIndex] = useState<number>(0);
  const activeSlotIndexRef = useRef<number>(0);
  const beamAngleRef = useRef<number>(FOOD_SLOTS[0].angleDeg);
  const beamLayerRef = useRef<HTMLDivElement | null>(null);
  const slotHighlightRefs = useRef<Array<HTMLDivElement | null>>(new Array(FOOD_SLOTS.length).fill(null));
  const spinRafRef = useRef<number | null>(null);

  const setActiveSlotHighlight = useCallback((nextIdx: number, withTrail = false) => {
    const total = FOOD_SLOTS.length;
    const active = ((nextIdx % total) + total) % total;
    const tail1 = (active - 1 + total) % total;
    const tail2 = (active - 2 + total) % total;
    activeSlotIndexRef.current = active;

    for (let i = 0; i < slotHighlightRefs.current.length; i++) {
      const el = slotHighlightRefs.current[i];
      if (!el) continue;
      if (i === active) {
        el.style.transitionDuration = '55ms';
        el.style.opacity = '1';
      } else if (withTrail && i === tail1) {
        el.style.transitionDuration = '140ms';
        el.style.opacity = '0.45';
      } else if (withTrail && i === tail2) {
        el.style.transitionDuration = '160ms';
        el.style.opacity = '0.16';
      } else {
        el.style.transitionDuration = '120ms';
        el.style.opacity = '0';
      }
    }
  }, []);

  const clearAllSlotHighlights = useCallback(() => {
    for (let i = 0; i < slotHighlightRefs.current.length; i++) {
      const el = slotHighlightRefs.current[i];
      if (el) {
        el.style.transitionDuration = '120ms';
        el.style.opacity = '0';
      }
    }
  }, []);

  const slotHighlightRefSettersRef = useRef<Array<(el: HTMLDivElement | null) => void>>(
    FOOD_SLOTS.map((_, idx) => (el: HTMLDivElement | null) => {
      slotHighlightRefs.current[idx] = el;
    })
  );

  const [timer, setTimer] = useState<number>(30);
  const [isSpinning, setIsSpinning] = useState<boolean>(false);
  const isSpinningRef = useRef<boolean>(false);
  const lastSpunEpochRef = useRef<number>(-1);
  const betsRef = useRef(bets);
  betsRef.current = bets;
  const selectedChipRef = useRef(selectedChip);
  selectedChipRef.current = selectedChip;
  const timerRef = useRef(timer);
  timerRef.current = timer;

  const [winningSlot, setWinningSlot] = useState<FoodSlot | null>(null);
  const [winningSlotIds, setWinningSlotIds] = useState<string[]>([]);
  const [specialPlateEvent, setSpecialPlateEvent] = useState<'fruit_plate' | 'pizza_plate' | null>(null);
  const [roundResultMessage, setRoundResultMessage] = useState<string | null>(null);
  const [lastWinAmount, setLastWinAmount] = useState<number>(0);
  const [dailyWinTotal, setDailyWinTotal] = useState<number>(0);
  const [musicEnabled, setMusicEnabled] = useState<boolean>(true);
  const musicEnabledRef = useRef<boolean>(true);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const soundEnabledRef = useRef<boolean>(true);
  const fanfareTimeoutsRef = useRef<NodeJS.Timeout[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const bgmAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
    if (!soundEnabled) {
      fanfareTimeoutsRef.current.forEach(t => clearTimeout(t));
      fanfareTimeoutsRef.current = [];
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

  const [history, setHistory] = useState<Array<{ id: string; name: string; emoji: string; isNew: boolean }>>(() => getInitialSynchronizedHistory());

  const [showHelp, setShowHelp] = useState<boolean>(false);
  const [showInfo, setShowInfo] = useState<boolean>(false);
  const [showTrophyModal, setShowTrophyModal] = useState<boolean>(false);

  const isActivelySpinning = isSpinning && winningSlotIds.length === 0;
  const showPointerHand = !isSpinning && winningSlotIds.length === 0;

  useEffect(() => {
    if (!showPointerHand || showHelp || showInfo || showTrophyModal) {
      return;
    }
    const intervalId = setInterval(() => {
      if (!isMountedRef.current || isClosedRef.current || document.hidden) return;
      setHandSlotIndex(prev => (prev + 1) % FOOD_SLOTS.length);
    }, 1450);
    return () => clearInterval(intervalId);
  }, [showPointerHand, showHelp, showInfo, showTrophyModal]);

  const [showResultPopup, setShowResultPopup] = useState<boolean>(false);
  const [resultPopupData, setResultPopupData] = useState<{
    round: number;
    winningItemId: string;
    winningTitle: string;
    winningSub?: string;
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
  const [sessionLeaders, setSessionLeaders] = useState<
    Array<{ userId: string; name: string; avatar?: string; totalWon: number; isSelf: boolean }>
  >([]);

  const roundPlayersByEpochRef = useRef<
    Map<
      number,
      Map<string, { userId: string; name: string; avatar?: string; bets: Record<string, number> }>
    >
  >(new Map());
  const processedBetIdsRef = useRef<Set<string>>(new Set());

  const [betLimitWarning, setBetLimitWarning] = useState<string | null>(null);
  const warningTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const spinTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const popupTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const resultIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const syncIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const isMountedRef = useRef<boolean>(true);
  const isClosedRef = useRef<boolean>(false);
  const pendingBetBatchRef = useRef<Map<string, { epoch: number; slotId: string; amount: number }>>(new Map());
  const inFlightBetsRef = useRef<Set<Promise<void>>>(new Set());
  const betBatchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTapAudioCtxTimeRef = useRef<number>(0);
  const tapToneStepRef = useRef<number>(0);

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
    const entries = Array.from(pendingBetBatchRef.current.values()) as Array<{ epoch: number; slotId: string; amount: number }>;
    pendingBetBatchRef.current.clear();

    const activeUser = currentUserRef.current;
    const myUid = String(activeUser?.id || 'anonymous');
    for (const item of entries) {
      if (item.amount <= 0) continue;
      const betId = `${myUid}-${item.epoch}-${item.slotId}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      processedBetIdsRef.current.add(betId);
      const localPayload = {
        type: 'bear-bet',
        betId,
        userId: myUid,
        userName: activeUser?.name || 'لاعب',
        userAvatar: activeUser?.avatar || undefined,
        slotId: item.slotId,
        amount: item.amount,
        epoch: item.epoch,
      };
      window.dispatchEvent(new CustomEvent('bear-send-bet', { detail: localPayload }));

      const reqPromise = fetch('/api/games/bear-feast/bet', {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          betId,
          epoch: item.epoch,
          choiceKey: item.slotId,
          amount: item.amount,
        }),
      })
        .then(async (res) => {
          const data = await res.json().catch(() => null);
          if (!res.ok) {
            if (isMountedRef.current && !isClosedRef.current) {
              const reverted = { ...betsRef.current };
              reverted[item.slotId] = Math.max(0, (reverted[item.slotId] || 0) - item.amount);
              betsRef.current = reverted;
              setBets(reverted);
              if (typeof data?.balance === 'number') {
                applyAuthoritativeBalance(data.balance);
              } else {
                applyAuthoritativeBalance(balanceRef.current + item.amount);
              }
              triggerWarning(data?.error || 'تعذر تسجيل الرهان');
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

  const queueBearBet = useCallback((slotId: string, amount: number, epoch: number) => {
    const key = `${epoch}:${slotId}`;
    const existing = pendingBetBatchRef.current.get(key);
    if (existing) {
      existing.amount += amount;
    } else {
      pendingBetBatchRef.current.set(key, { epoch, slotId, amount });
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
    if (warningTimeoutRef.current) {
      clearTimeout(warningTimeoutRef.current);
      warningTimeoutRef.current = null;
    }
    if (spinRafRef.current !== null) {
      cancelAnimationFrame(spinRafRef.current);
      spinRafRef.current = null;
    }
    if (spinTimeoutRef.current) {
      clearTimeout(spinTimeoutRef.current);
      spinTimeoutRef.current = null;
    }
    if (popupTimeoutRef.current) {
      clearTimeout(popupTimeoutRef.current);
      popupTimeoutRef.current = null;
    }
    if (resultIntervalRef.current) {
      clearInterval(resultIntervalRef.current);
      resultIntervalRef.current = null;
    }
    if (syncIntervalRef.current) {
      clearInterval(syncIntervalRef.current);
      syncIntervalRef.current = null;
    }
    if (betBatchTimerRef.current) {
      clearTimeout(betBatchTimerRef.current);
      betBatchTimerRef.current = null;
    }
    if (balanceSyncTimerRef.current) {
      clearTimeout(balanceSyncTimerRef.current);
      balanceSyncTimerRef.current = null;
    }
    fanfareTimeoutsRef.current.forEach(t => clearTimeout(t));
    fanfareTimeoutsRef.current = [];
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

  const playBearTone = (freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.06, staggerMultiTap = false) => {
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
      gain.gain.setValueAtTime(vol, startAt);
      gain.gain.exponentialRampToValueAtTime(0.001, startAt + dur);
      osc.connect(gain);
      gain.connect(masterGainRef.current || ctx.destination);
      osc.start(startAt);
      osc.stop(startAt + dur);
    } catch {}
  };

  const triggerWarning = (msg: string) => {
    setBetLimitWarning(msg);
    if (soundEnabledRef.current && isMountedRef.current && !isClosedRef.current) {
      playBearTone(220, 0.14, 'sawtooth', 0.06);
    }
    if (warningTimeoutRef.current) clearTimeout(warningTimeoutRef.current);
    warningTimeoutRef.current = setTimeout(() => {
      if (isMountedRef.current && !isClosedRef.current) setBetLimitWarning(null);
    }, 2800);
  };

  const playWinFanfare = (isBig = false) => {
    if (!soundEnabledRef.current || !isMountedRef.current || isClosedRef.current) return;
    fanfareTimeoutsRef.current.forEach(t => clearTimeout(t));
    fanfareTimeoutsRef.current = [];
    const notes = isBig ? [523.25, 659.25, 783.99, 1046.5] : [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const t = setTimeout(() => playBearTone(freq, 0.18, 'triangle', 0.07), idx * 75);
      fanfareTimeoutsRef.current.push(t);
    });
  };

  const ingestRemoteBearBet = (raw: any) => {
    const slotId = raw?.slotId;
    const amount = Number(raw?.amount);
    const epoch = Number(raw?.epoch);
    const userId = String(raw?.userId || '').trim();
    if (!userId || !slotId || !Number.isFinite(amount) || amount <= 0 || !Number.isFinite(epoch)) {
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
      setOtherBets(prev => ({
        ...prev,
        [slotId]: (prev[slotId] || 0) + amount
      }));
    }
  };

  const syncBearEpochBets = async (epoch: number) => {
    try {
      const res = await fetch(`/api/games/round-bets?game=bear-bet&epoch=${epoch}`);
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data?.bets)) {
        data.bets.forEach((b: any) => ingestRemoteBearBet(b));
      }
    } catch {}
  };

  const fetchBearLeaderboard = async () => {
    try {
      const res = await fetch('/api/games/bear-feast/leaderboard');
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data?.leaderboard) && isMountedRef.current && !isClosedRef.current) {
        const myUid = String(currentUserRef.current?.id || 'anonymous');
        setSessionLeaders(
          data.leaderboard.map((e: any) => ({
            userId: String(e.userId),
            name: String(e.userId) === myUid ? `${e.userName || 'أنت'} (أنت)` : (e.userName || 'لاعب'),
            avatar: e.userAvatar,
            totalWon: Number(e.totalWin) || 0,
            isSelf: String(e.userId) === myUid,
          }))
        );
      }
    } catch {}
  };

  useEffect(() => {
    const initialEpoch = Math.floor(Date.now() / EPOCH_MS);
    syncBearEpochBets(initialEpoch);
    fetchBearLeaderboard();

    const handleOtherBet = (e: Event) => {
      const customEv = e as CustomEvent;
      if (customEv.detail) {
        ingestRemoteBearBet(customEv.detail);
      }
    };
    const handleLeaderboardUpdate = (e: Event) => {
      const customEv = e as CustomEvent;
      if (customEv.detail?.game === 'bear-feast' && Array.isArray(customEv.detail?.leaderboard) && isMountedRef.current && !isClosedRef.current) {
        const myUid = String(currentUserRef.current?.id || 'anonymous');
        setSessionLeaders(
          customEv.detail.leaderboard.map((entry: any) => ({
            userId: String(entry.userId),
            name: String(entry.userId) === myUid ? `${entry.userName || 'أنت'} (أنت)` : (entry.userName || 'لاعب'),
            avatar: entry.userAvatar,
            totalWon: Number(entry.totalWin) || 0,
            isSelf: String(entry.userId) === myUid,
          }))
        );
      }
    };
    const betPoll = setInterval(() => {
      if (!isMountedRef.current || isClosedRef.current || document.hidden) return;
      const nowMs = Date.now();
      const cycleMs = nowMs % EPOCH_MS;
      if (cycleMs < BETTING_MS) {
        syncBearEpochBets(Math.floor(nowMs / EPOCH_MS));
      }
    }, 2500);

    window.addEventListener('bear-bet-received', handleOtherBet);
    window.addEventListener('game-leaderboard-updated', handleLeaderboardUpdate);
    return () => {
      clearInterval(betPoll);
      window.removeEventListener('bear-bet-received', handleOtherBet);
      window.removeEventListener('game-leaderboard-updated', handleLeaderboardUpdate);
    };
  }, [currentUser?.id]);

  useEffect(() => {
    syncIntervalRef.current = setInterval(() => {
      if (!isMountedRef.current || isClosedRef.current) return;
      const nowMs = Date.now();
      const cycleMs = nowMs % EPOCH_MS;
      const currentEpoch = Math.floor(nowMs / EPOCH_MS);

      if (cycleMs < BETTING_MS) {
        const calculatedTimer = 30 - Math.floor(cycleMs / 1000);
        setTimer(prev => (prev !== calculatedTimer ? calculatedTimer : prev));

        if (isSpinningRef.current) {
          setIsSpinning(false);
          isSpinningRef.current = false;
          setShowResultPopup(false);
          if (resultIntervalRef.current) {
            clearInterval(resultIntervalRef.current);
            resultIntervalRef.current = null;
          }
          setWinningSlotIds([]);
          setSpecialPlateEvent(null);
          setRoundResultMessage(null);
          setLastWinAmount(0);
          setHandSlotIndex(activeSlotIndexRef.current);
          if (spinRafRef.current !== null) {
            cancelAnimationFrame(spinRafRef.current);
            spinRafRef.current = null;
          }
          clearAllSlotHighlights();

          const resetBets = {
            apple: 0,
            lemon: 0,
            strawberry: 0,
            mango: 0,
            fish: 0,
            burger: 0,
            pizza: 0,
            chicken: 0,
          };
          betsRef.current = resetBets;
          setBets(resetBets);
          setOtherBets({
            apple: 0,
            lemon: 0,
            strawberry: 0,
            mango: 0,
            fish: 0,
            burger: 0,
            pizza: 0,
            chicken: 0,
          });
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

  const triggerSpin = async (epoch: number) => {
    if (!isMountedRef.current || isClosedRef.current) return;
    flushPendingBetBatch();
    if (inFlightBetsRef.current.size > 0) {
      await Promise.allSettled(Array.from(inFlightBetsRef.current));
    }
    if (!isMountedRef.current || isClosedRef.current) return;

    setShowResultPopup(false);
    setWinningSlot(null);
    setWinningSlotIds([]);
    setSpecialPlateEvent(null);
    setRoundResultMessage(null);
    setLastWinAmount(0);
    setLastBets({ ...betsRef.current });
    setTimeout(() => {
      if (isMountedRef.current && !isClosedRef.current) {
        syncBearEpochBets(epoch);
      }
    }, 220);
    setTimeout(() => {
      if (isMountedRef.current && !isClosedRef.current) {
        syncBearEpochBets(epoch);
      }
    }, 1650);

    let serverSettleData: {
      result?: { key: string; mult: number; label: string; specialEvent?: 'fruit_plate' | 'pizza_plate' | null };
      specialEvent?: 'fruit_plate' | 'pizza_plate' | null;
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
      const settleRes = await fetch('/api/games/bear-feast/settle', {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ epoch }),
      });
      if (settleRes.ok) {
        serverSettleData = await settleRes.json();
      } else {
        const roundRes = await fetch(`/api/games/bear-feast/round?epoch=${epoch}`);
        if (roundRes.ok) {
          const rJson = await roundRes.json();
          if (rJson?.result) {
            serverSettleData = { result: rJson.result, specialEvent: rJson.result.specialEvent ?? null };
          }
        }
      }
    } catch {}
    if (!isMountedRef.current || isClosedRef.current) return;

    const fallback = getEpochOutcome(epoch);
    const serverKey = serverSettleData?.result?.key;
    const foundIdx = serverKey ? FOOD_SLOTS.findIndex((s) => s.id === serverKey) : -1;
    const winningIdx = foundIdx >= 0 ? foundIdx : fallback.winningIdx;
    const resolvedSpecial = serverSettleData?.result
      ? (serverSettleData.specialEvent ?? serverSettleData.result.specialEvent ?? null)
      : (fallback.isBonusFruitPlate ? 'fruit_plate' : fallback.isBonusPizzaPlate ? 'pizza_plate' : null);
    const isBonusFruitPlate = resolvedSpecial === 'fruit_plate';
    const isBonusPizzaPlate = resolvedSpecial === 'pizza_plate';
    const targetSlot = FOOD_SLOTS[winningIdx];

    const totalSlotsCount = FOOD_SLOTS.length;
    const startIdx = ((activeSlotIndexRef.current % totalSlotsCount) + totalSlotsCount) % totalSlotsCount;
    const fullRounds = 4;
    const totalSteps =
      fullRounds * totalSlotsCount +
      ((winningIdx - startIdx + totalSlotsCount) % totalSlotsCount);

    if (spinRafRef.current !== null) {
      cancelAnimationFrame(spinRafRef.current);
      spinRafRef.current = null;
    }
    if (spinTimeoutRef.current) clearTimeout(spinTimeoutRef.current);
    if (popupTimeoutRef.current) clearTimeout(popupTimeoutRef.current);

    // Classic 3-phase slot-by-slot chase rhythm (smooth ramp-up -> brisk cruise -> dramatic slow landing)
    const rampDurations = [150, 118, 94, 76, 64];
    const decelDurations = [66, 78, 94, 116, 144, 178, 222, 276, 340, 420];
    const cruiseDuration = 54;
    const stepSchedule: number[] = [];
    let accMs = 0;
    for (let s = 1; s <= totalSteps; s++) {
      let stepDur = cruiseDuration;
      const fromEnd = totalSteps - s;
      if (s <= rampDurations.length) {
        stepDur = rampDurations[s - 1];
      } else if (fromEnd < decelDurations.length) {
        stepDur = decelDurations[decelDurations.length - 1 - fromEnd];
      }
      accMs += stepDur;
      stepSchedule.push(accMs);
    }

    // Highlight initial slot immediately
    setActiveSlotHighlight(startIdx, false);

    const spinStartMs = performance.now();
    let currentStep = 0;
    let lastSoundMs = 0;

    const tickFrame = (nowMs: number) => {
      if (!isMountedRef.current || isClosedRef.current) {
        spinRafRef.current = null;
        return;
      }
      const elapsed = nowMs - spinStartMs;

      // Advance smoothly through any scheduled steps whose time has arrived (frame-rate independent, zero drift)
      let advanced = false;
      while (currentStep < totalSteps && elapsed >= stepSchedule[currentStep]) {
        currentStep += 1;
        advanced = true;
      }

      if (advanced) {
        const slotIdx = (startIdx + currentStep) % totalSlotsCount;
        const isFinalStep = currentStep >= totalSteps;
        const isSlowing = totalSteps - currentStep <= 6;
        // Classic bright head + smooth fading comet trail while cruising/slowing
        setActiveSlotHighlight(slotIdx, !isFinalStep);

        if (nowMs - lastSoundMs >= 58 || isSlowing) {
          lastSoundMs = nowMs;
          const pitchBase = isFinalStep ? 760 : isSlowing ? 600 : 520;
          playBearTone(
            pitchBase + (currentStep % totalSlotsCount) * 28,
            isFinalStep ? 0.09 : 0.04,
            isFinalStep ? 'triangle' : 'sine',
            isFinalStep ? 0.065 : 0.042
          );
        }
      }

      if (currentStep < totalSteps) {
        spinRafRef.current = requestAnimationFrame(tickFrame);
      } else {
        spinRafRef.current = null;
        activeSlotIndexRef.current = winningIdx;
        // Brief 180ms victorious pause on the exact winning dish before showing result glow
        spinTimeoutRef.current = setTimeout(() => {
          if (!isMountedRef.current || isClosedRef.current) return;
          clearAllSlotHighlights();
          finishSpin(targetSlot, epoch, {
            isBonusFruitPlate,
            isBonusPizzaPlate,
            serverBalance: serverSettleData?.balance,
            serverPayout: serverSettleData?.myPayout,
            serverTotalBet: serverSettleData?.myTotalBet,
            serverWinners: serverSettleData?.winners,
          });
        }, 180);
      }
    };

    spinRafRef.current = requestAnimationFrame(tickFrame);
  };

  const computeBearPayout = (
    playerBets: Record<string, number>,
    slot: FoodSlot,
    isBonusFruitPlate: boolean,
    isBonusPizzaPlate: boolean
  ): number => {
    if (isBonusFruitPlate) {
      return (
        ((playerBets.apple || 0) +
          (playerBets.lemon || 0) +
          (playerBets.strawberry || 0) +
          (playerBets.mango || 0)) *
        5
      );
    }
    if (isBonusPizzaPlate) {
      return (
        (playerBets.fish || 0) * 10 +
        (playerBets.burger || 0) * 15 +
        (playerBets.pizza || 0) * 25 +
        (playerBets.chicken || 0) * 45
      );
    }
    return (playerBets[slot.id] || 0) * slot.multiplier;
  };

  const finishSpin = (
    slot: FoodSlot,
    epoch: number,
    options: {
      isBonusFruitPlate?: boolean;
      isBonusPizzaPlate?: boolean;
      serverBalance?: number;
      serverPayout?: number;
      serverTotalBet?: number;
      serverWinners?: Array<{
        rank: 1 | 2 | 3;
        userId: string;
        name: string;
        initials: string;
        avatar?: string;
        totalBet: number;
        winAmount: number;
        isSelf: boolean;
      }>;
    } = {}
  ) => {
    if (!isMountedRef.current || isClosedRef.current) return;
    const { isBonusFruitPlate = false, isBonusPizzaPlate = false } = options;
    setWinningSlot(slot);

    const currentBets = betsRef.current;
    const localTotalBet = (Object.values(currentBets) as number[]).reduce((acc, v) => acc + (v || 0), 0);
    const myTotalBet = typeof options.serverTotalBet === 'number' && options.serverTotalBet > 0
      ? options.serverTotalBet
      : localTotalBet;
    const totalWin = typeof options.serverPayout === 'number'
      ? options.serverPayout
      : 0;

    if (isBonusFruitPlate) {
      const fruitSlotIds = ['apple', 'lemon', 'strawberry', 'mango'];
      setWinningSlotIds(fruitSlotIds);
      setSpecialPlateEvent('fruit_plate');

      if (totalWin > 0) {
        setRoundResultMessage(`صحن الفواكه! جميع الفواكه x5 (+${totalWin.toLocaleString()})`);
        playWinFanfare(true);
      } else {
        setRoundResultMessage('حدث صحن الفواكه — أضاءت جميع الفواكه x5');
        playBearTone(784, 0.14, 'triangle', 0.06);
      }

      setHistory(prev => {
        const updated = prev.map(item => ({ ...item, isNew: false }));
        return [...updated, { id: 'fruit_plate', name: 'صحن فاكهة (x5)', emoji: '🥣', isNew: true }].slice(-20);
      });
    } else if (isBonusPizzaPlate) {
      const dishSlotIds = ['fish', 'burger', 'pizza', 'chicken'];
      setWinningSlotIds(dishSlotIds);
      setSpecialPlateEvent('pizza_plate');

      if (totalWin > 0) {
        setRoundResultMessage(`صحن البيتزا! فوز جميع الوجبات (+${totalWin.toLocaleString()})`);
        playWinFanfare(true);
      } else {
        setRoundResultMessage('حدث صحن البيتزا — أضاءت جميع الوجبات');
        playBearTone(784, 0.14, 'triangle', 0.06);
      }

      setHistory(prev => {
        const updated = prev.map(item => ({ ...item, isNew: false }));
        return [...updated, { id: 'pizza_plate', name: 'صحن بيتزا (كل الوجبات)', emoji: '🍽️', isNew: true }].slice(-20);
      });
    } else {
      setWinningSlotIds([slot.id]);
      setSpecialPlateEvent(null);

      if (totalWin > 0) {
        setRoundResultMessage(`ربحت ${slot.name} (x${slot.multiplier}) · +${totalWin.toLocaleString()}`);
        playWinFanfare(slot.multiplier >= 15);
      } else {
        setRoundResultMessage(`النتيجة: ${slot.name} (x${slot.multiplier})`);
        playBearTone(myTotalBet > 0 ? 240 : 480, myTotalBet > 0 ? 0.15 : 0.06, 'sine', 0.05);
      }

      setHistory(prev => {
        const updated = prev.map(item => ({ ...item, isNew: false }));
        return [...updated, { id: slot.id, name: slot.name, emoji: slot.emoji, isNew: true }].slice(-20);
      });
    }

    if (typeof options.serverBalance === 'number') {
      applyAuthoritativeBalance(options.serverBalance);
    }
    if (totalWin > 0) {
      setDailyWinTotal(d => d + totalWin);
      setLastWinAmount(totalWin);
    }

    // Build real Top 3 Round Winners (server-verified first, fallback to epoch map)
    const myUid = String(currentUserRef.current?.id || 'anonymous');
    const selfRawName = String(currentUserRef.current?.name || '').trim();
    const selfDisplayName = selfRawName && selfRawName !== 'مستخدم جديد' ? selfRawName : 'أنت';

    fetchBearLeaderboard();

    const buildBearPodium = () => {
      if (Array.isArray(options.serverWinners) && options.serverWinners.length > 0) {
        return options.serverWinners;
      }
      const participantsMap = new Map<string, {
        userId: string;
        name: string;
        avatar?: string;
        totalBet: number;
        winAmount: number;
        isSelf: boolean;
      }>();

      if (myTotalBet > 0) {
        participantsMap.set(myUid, {
          userId: myUid,
          name: selfDisplayName,
          avatar: currentUserRef.current?.avatar || undefined,
          totalBet: myTotalBet,
          winAmount: totalWin,
          isSelf: true,
        });
      }

      const epochPlayers = roundPlayersByEpochRef.current.get(epoch);
      if (epochPlayers) {
        epochPlayers.forEach((player) => {
          if (player.userId === myUid) return;
          const remoteTotalBet = Object.values(player.bets).reduce((acc, v) => acc + (Number(v) || 0), 0);
          if (remoteTotalBet <= 0) return;
          const remoteWin = computeBearPayout(
            player.bets,
            slot,
            isBonusFruitPlate,
            isBonusPizzaPlate
          );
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

      const roundParticipants = Array.from(participantsMap.values()).sort((a, b) => {
        const aWon = a.winAmount > 0 ? 1 : 0;
        const bWon = b.winAmount > 0 ? 1 : 0;
        if (aWon !== bWon) return bWon - aWon;
        if (a.winAmount !== b.winAmount) return b.winAmount - a.winAmount;
        return b.totalBet - a.totalBet;
      });

      const roundWinnersOnly = roundParticipants.filter((p) => p.winAmount > 0);
      return roundWinnersOnly.slice(0, 3).map((p, idx) => ({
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

    const podium = buildBearPodium();

    const myBetStatus: 'no_bet' | 'win' | 'lose' =
      myTotalBet === 0 ? 'no_bet' : totalWin > 0 ? 'win' : 'lose';

    const currentRound = getRoundNumberForEpoch(epoch);

    if (popupTimeoutRef.current) clearTimeout(popupTimeoutRef.current);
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
        winningItemId: isBonusFruitPlate
          ? 'fruit_plate'
          : isBonusPizzaPlate
          ? 'pizza_plate'
          : slot.id,
        winningTitle: isBonusFruitPlate
          ? 'صحن الفواكه'
          : isBonusPizzaPlate
          ? 'صحن البيتزا'
          : slot.name,
        winningSub: isBonusFruitPlate
          ? 'كل الفواكه x5'
          : isBonusPizzaPlate
          ? 'جميع الوجبات'
          : `x${slot.multiplier}`,
        myBetStatus,
        myWinAmount: totalWin,
        myTotalBet,
        countdown: Math.max(1, Math.ceil(overlayDurationMs / 1000)),
        podium,
      });
      setShowResultPopup(true);

      syncBearEpochBets(epoch).then(() => {
        if (!isMountedRef.current || isClosedRef.current) return;
        const freshPodium = buildBearPodium();
        setResultPopupData((prev) => (prev && prev.round === currentRound ? { ...prev, podium: freshPodium } : prev));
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
    }, 750);
  };

  const placeBet = useCallback((slot: FoodSlot) => {
    if (isSpinningRef.current || timerRef.current <= 0) {
      triggerWarning('انتهى وقت الرهان، جاري السحب...');
      return;
    }

    const currentBets = betsRef.current;
    const chip = selectedChipRef.current;
    const activeSlots = Object.keys(currentBets).filter(k => (currentBets[k] || 0) > 0);
    if (!activeSlots.includes(slot.id) && activeSlots.length >= 6) {
      triggerWarning('الحد الأقصى للمراهنة هو 6 خانات فقط');
      return;
    }

    if (balanceRef.current < chip) {
      triggerWarning('رصيدك الحالي غير كافٍ لقيمة الشريحة');
      return;
    }

    const nextBalance = balanceRef.current - chip;
    const nextBets = {
      ...currentBets,
      [slot.id]: (currentBets[slot.id] || 0) + chip,
    };
    balanceRef.current = nextBalance;
    betsRef.current = nextBets;
    setBalance(nextBalance);
    setBets(nextBets);

    const currentEpoch = Math.floor(Date.now() / EPOCH_MS);
    queueBearBet(slot.id, chip, currentEpoch);

    const pitchHz = 560 + (tapToneStepRef.current % 5) * 45;
    tapToneStepRef.current += 1;
    playBearTone(pitchHz, 0.06, 'sine', 0.06, true);
  }, [queueBearBet]);

  const handleRepeatBet = () => {
    if (isSpinningRef.current || timerRef.current <= 0) return;
    const totalNeeded = (Object.values(lastBets) as number[]).reduce((acc, v) => acc + (v || 0), 0);
    if (totalNeeded === 0) return;
    if (balanceRef.current < totalNeeded) {
      triggerWarning('رصيدك أقل من الرهان السابق لتكراره');
      return;
    }

    const nextBalance = balanceRef.current - totalNeeded;
    const nextBets = { ...lastBets };
    balanceRef.current = nextBalance;
    betsRef.current = nextBets;
    setBalance(nextBalance);
    setBets(nextBets);

    const currentEpoch = Math.floor(Date.now() / EPOCH_MS);
    Object.entries(lastBets).forEach(([slotId, amt]) => {
      if ((amt as number) > 0) {
        queueBearBet(slotId, amt as number, currentEpoch);
      }
    });
    flushPendingBetBatch();

    playBearTone(680, 0.07, 'sine', 0.06, true);
  };

  const totalBetAmount = (Object.values(bets) as number[]).reduce((a, b) => a + (b || 0), 0);

  const CHIP_OPTIONS: Array<{ label: string; val: number; variant: PokerChipVariant }> = [
    { label: '100', val: 100, variant: 'sky' },
    { label: '1K', val: 1000, variant: 'emerald' },
    { label: '10K', val: 10000, variant: 'cobalt' },
    { label: '50K', val: 50000, variant: 'amber' },
    { label: '100K', val: 100000, variant: 'crimson' },
    { label: '1M', val: 1000000, variant: 'violet' },
    { label: '10M', val: 10000000, variant: 'fuchsia' },
    { label: '50M', val: 50000000, variant: 'teal' },
    { label: '100M', val: 100000000, variant: 'obsidian' },
  ];

  const getSlotPosition = (deg: number) => {
    const rad = (deg - 90) * (Math.PI / 180);
    const radius = 130;
    const x = Math.round(174 + radius * Math.cos(rad));
    const y = Math.round(174 + radius * Math.sin(rad));
    return { x, y };
  };

  const formatCompact = (n: number) => {
    if (n >= 1000000) return `${(n / 1000000).toFixed(n % 1000000 === 0 ? 0 : 1)}M`;
    if (n >= 1000) return `${(n / 1000).toFixed(n % 1000 === 0 ? 0 : 1)}K`;
    return `${n}`;
  };

  return (
    <div className="fixed inset-0 z-[120] flex flex-col items-center justify-end font-sans select-none" dir={dir}>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={handleClose}
        className="absolute inset-0 bg-black/55 cursor-pointer"
      />

      {/* Modern Luxury Voice-Chat Room Game Cabinet */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="game-layer-isolated relative z-10 w-full max-w-[410px] h-[80vh] max-h-[675px] min-h-[505px] rounded-t-[30px] bg-gradient-to-b from-[#6A2C5E] via-[#4C1D42] to-[#33112B] border-t-2 border-x border-amber-300/80 shadow-[0_-16px_55px_rgba(45,10,30,0.68)] flex flex-col justify-between overflow-hidden text-white"
        style={{ transform: 'translate3d(0, 0, 0)', backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden', contain: 'layout style paint' }}
      >
        {/* Thematic Sunlit Royal Garden Banquet Background + Light Frame Scrim */}
        <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden bg-gradient-to-b from-[#7B3568] via-[#59234A] to-[#3A142E]">
          {!bgError && (
            <img
              src={bearFeastBg}
              alt="خلفية وليمة الحب الملكية"
              referrerPolicy="no-referrer"
              decoding="async"
              onError={() => setBgError(true)}
              className="w-full h-full object-cover object-center opacity-100"
            />
          )}
          {/* Soft warm edge framing keeping sunlit pavilion, flowers, and platters bright */}
          <div className="absolute inset-0 bg-gradient-to-b from-[#4B1D3F]/36 via-transparent to-[#3B152A]/58" />
          {/* Warm golden sunbeam aura directly behind the wheel */}
          <div
            className="absolute top-10 left-1/2 -translate-x-1/2 w-[400px] h-[400px] rounded-full"
            style={{
              background: 'radial-gradient(circle, rgba(254,240,138,0.28) 0%, rgba(245,158,11,0.12) 48%, transparent 72%)',
            }}
          />
        </div>
        {/* Subtle top rim highlight */}
        <div className="absolute top-0 inset-x-12 h-[2px] bg-gradient-to-r from-transparent via-amber-200 to-transparent pointer-events-none z-20" />

        {/* End-of-Round Winner & Top 3 Podium Overlay (Matching FruitGridGame Design in Ruby-Plum & Gold Theme) */}
        <AnimatePresence>
          {showResultPopup && resultPopupData && (
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'tween', duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              onClick={() => setShowResultPopup(false)}
              style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}
              className="absolute inset-x-0 bottom-0 h-[70%] z-[100] bg-gradient-to-b from-[#6B214F] via-[#4B1437] to-[#2B0A1F] rounded-t-[26px] border-t border-amber-300/45 shadow-[0_-18px_45px_rgba(30,6,22,0.82)] flex flex-col justify-between overflow-hidden cursor-pointer"
            >
              {/* Header Bar */}
              <div className="relative px-4 py-2 bg-gradient-to-r from-[#88285F] via-[#B43878] to-[#88285F] flex items-center justify-center shrink-0">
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
                <div className="w-16 h-16 rounded-2xl bg-[radial-gradient(circle_at_50%_40%,#5B1D43_0%,#24081A_85%)] border border-amber-300/45 shadow-xl flex items-center justify-center p-1">
                  <FoodItemArt id={resultPopupData.winningItemId} className="w-full h-full" />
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
                            className={`w-11 h-11 rounded-full border-2 ${ringColor} bg-[#380F29] overflow-hidden flex items-center justify-center shadow-lg`}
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
            </motion.div>
          )}
        </AnimatePresence>

        {/* Drag handle */}
        <div className="relative z-20 w-10 h-1 bg-amber-100/50 rounded-full mx-auto mt-2 shrink-0" />

        {/* 1. Single Clean 3D Top HUD Header */}
        <div className="relative z-30 px-3 pt-1.5 pb-1 shrink-0">
          <div className="flex items-center justify-between gap-2 bg-gradient-to-b from-[#6B2758] via-[#4C1A3F] to-[#340F2B] border border-amber-200/45 border-b-[3px] border-b-[#22071C] rounded-2xl px-2.5 py-1.5 shadow-[0_4px_0_#1D0518,0_8px_18px_rgba(20,4,15,0.45),inset_0_1.5px_0_rgba(255,255,255,0.3)]">
            {/* Controls Group */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleClose}
                className="w-7 h-7 rounded-full bg-gradient-to-b from-white/20 to-white/5 hover:from-rose-500/40 hover:to-rose-700/30 border border-white/25 border-b-[2.5px] border-b-black/50 flex items-center justify-center text-white shadow-[0_2px_0_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.35)] transition-transform active:translate-y-[1.5px] cursor-pointer"
                title="إغلاق"
              >
                <X size={13} strokeWidth={2.5} />
              </button>
              <button
                type="button"
                onClick={() => setShowHelp(true)}
                className="w-7 h-7 rounded-full bg-gradient-to-b from-amber-300/25 to-amber-700/15 hover:from-amber-400/35 border border-amber-200/30 border-b-[2.5px] border-b-black/50 text-amber-200 flex items-center justify-center shadow-[0_2px_0_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.3)] transition-transform active:translate-y-[1.5px] cursor-pointer"
                title="التعليمات وسجل النتائج"
              >
                <HelpCircle size={13} strokeWidth={2.4} />
              </button>
              <button
                type="button"
                onClick={() => setMusicEnabled((v) => !v)}
                className={`w-7 h-7 rounded-full border border-b-[2.5px] flex items-center justify-center shadow-[0_2px_0_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.3)] transition-transform active:translate-y-[1.5px] cursor-pointer ${
                  musicEnabled
                    ? 'bg-gradient-to-b from-amber-400/35 to-amber-700/25 border-amber-300/70 border-b-[#78350F] text-[#FDE047]'
                    : 'bg-gradient-to-b from-white/15 to-white/5 border-white/20 border-b-black/50 text-slate-300/60'
                }`}
                title={musicEnabled ? 'إيقاف الموسيقى' : 'تشغيل الموسيقى'}
              >
                <Music size={13} />
              </button>
              <button
                type="button"
                onClick={() => setSoundEnabled(!soundEnabled)}
                className="w-7 h-7 rounded-full bg-gradient-to-b from-white/20 to-white/5 hover:from-white/25 border border-white/20 border-b-[2.5px] border-b-black/50 text-slate-100 flex items-center justify-center shadow-[0_2px_0_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.3)] transition-transform active:translate-y-[1.5px] cursor-pointer"
                title={soundEnabled ? 'كتم الصوت' : 'تشغيل الصوت'}
              >
                {soundEnabled ? <Volume2 size={13} /> : <VolumeX size={13} className="text-rose-400" />}
              </button>
              <button
                type="button"
                onClick={() => setShowInfo(true)}
                className="w-7 h-7 rounded-full bg-gradient-to-b from-amber-400/30 to-amber-700/25 hover:from-amber-400/45 border border-amber-300/55 border-b-[2.5px] border-b-[#78350F] text-amber-200 flex items-center justify-center shadow-[0_2px_0_rgba(69,26,3,0.6),inset_0_1px_0_rgba(255,255,255,0.35)] transition-transform active:translate-y-[1.5px] cursor-pointer"
                title="نسب الأرباح"
              >
                <Info size={13} strokeWidth={2.5} />
              </button>
            </div>

            {/* Balance & Leaderboard */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowTrophyModal(true)}
                className="w-7 h-7 rounded-full bg-gradient-to-b from-amber-400/30 to-amber-700/25 hover:from-amber-400/45 border border-amber-300/55 border-b-[2.5px] border-b-[#78350F] text-amber-200 flex items-center justify-center shadow-[0_2px_0_rgba(69,26,3,0.6),inset_0_1px_0_rgba(255,255,255,0.35)] transition-transform active:translate-y-[1.5px] cursor-pointer"
                title="لوحة المتصدرين"
              >
                <Trophy size={13} />
              </button>

              <div className="flex items-center gap-1.5 bg-gradient-to-b from-[#FFFDF7] via-[#FEF3C7] to-[#FDE68A] border-2 border-[#F59E0B] border-b-[3px] border-b-[#B45309] rounded-xl px-2 py-0.5 shadow-[0_2.5px_0_#78350F,inset_0_1.5px_0_#FFFFFF]">
                <CoinEmblem3D className="w-4 h-4 shrink-0" />
                <span className="text-[#78350F] font-mono font-black text-xs tabular-nums tracking-tight">
                  {balance.toLocaleString()}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    flushBalanceSync();
                    if (onOpenRecharge) {
                      onOpenRecharge();
                    } else {
                      triggerWarning('يرجى استخدام صفحة المحفظة الرسمية للشحن');
                    }
                  }}
                  className="w-5 h-5 rounded-md bg-gradient-to-b from-amber-300 via-amber-500 to-amber-600 border border-amber-100/70 border-b-[2px] border-b-[#92400E] text-white flex items-center justify-center hover:brightness-110 active:translate-y-[1px] transition-transform cursor-pointer shadow-[0_1.5px_0_#78350F]"
                  title="إعادة الشحن"
                >
                  <Plus size={11} strokeWidth={3.5} />
                </button>
              </div>
            </div>
          </div>

          {/* Floating Event Toast (only shown on round result or bet warning) */}
          <AnimatePresence>
            {(betLimitWarning || roundResultMessage) && (
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.96 }}
                className="absolute inset-x-4 top-[48px] flex justify-center pointer-events-none z-40"
              >
                <div
                  className={`px-3.5 py-1 rounded-xl border text-[10.5px] font-black shadow-lg truncate max-w-full ${
                    betLimitWarning
                      ? 'bg-rose-950/95 border-rose-300/60 text-rose-100'
                      : 'bg-[#4E1739]/98 border-amber-300/70 text-amber-200'
                  }`}
                >
                  {betLimitWarning || roundResultMessage}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* 2. Center Stage: Prominent Luminous Feast Wheel */}

        <div className="relative z-10 flex-1 flex flex-col items-center justify-between my-0.5 min-h-0">
          <div ref={wheelStageRef} className="w-full flex-1 min-h-0 flex items-center justify-center">
            <div
              className="relative flex items-center justify-center shrink-0"
              style={{
                width: `${Math.round(348 * wheelScale)}px`,
                height: `${Math.round(348 * wheelScale)}px`,
              }}
            >
              <div
                className="touch-bet-zone relative w-[348px] h-[348px] flex items-center justify-center shrink-0 origin-center"
                style={{
                  transform: wheelScale === 1 ? 'none' : `scale(${wheelScale})`,
                }}
              >
                {/* Prominent Outer Carnival Gold & Ruby Marquee Rim */}
                <div className="absolute inset-[4px] rounded-full p-[5px] bg-gradient-to-b from-amber-200 via-amber-400 to-amber-600 shadow-[0_12px_36px_rgba(91,20,48,0.5),0_0_26px_rgba(251,191,36,0.5)] pointer-events-none flex items-center justify-center">
                  <div className="relative w-full h-full rounded-full bg-gradient-to-b from-[#991B1B] via-[#7F1D1D] to-[#58111A] border border-amber-200/70 flex items-center justify-center">
                    {/* 16 Glowing Marquee Bulbs on Outer Rim */}
                    {[...Array(16)].map((_, i) => {
                      const angle = (i * 22.5 * Math.PI) / 180;
                      const r = 161;
                      const bx = Math.sin(angle) * r;
                      const by = -Math.cos(angle) * r;
                      const isEven = i % 2 === 0;
                      return (
                        <div
                          key={i}
                          className={`absolute w-2 h-2 rounded-full border border-amber-900/50 ${
                            isPerformanceMode ? 'bg-amber-200' : isEven ? 'bf-led-a' : 'bf-led-b'
                          }`}
                          style={{ transform: `translate3d(${bx}px, ${by}px, 0)` }}
                        />
                      );
                    })}

                    {/* Inner Rich Royal Plum-Wine Wheel Face for High Item Contrast */}
                    <div
                      className="w-[310px] h-[310px] rounded-full border-2 border-amber-300 shadow-[inset_0_4px_18px_rgba(30,6,22,0.5)]"
                      style={{
                        background: 'radial-gradient(circle, #822A56 0%, #5E1B3F 58%, #3F0F2B 100%)',
                      }}
                    />
                  </div>
                </div>

                {/* Inner Dashed Decorative Gold Ring */}
                <div className="absolute inset-[42px] rounded-full border-2 border-dashed border-amber-300/40 pointer-events-none z-0" />

                {/* Static radial golden spokes (never re-rasterized during spin) */}
                <svg viewBox="0 0 348 348" className="absolute inset-0 w-full h-full pointer-events-none z-0">
                  <BearWheelSpokes />
                </svg>

                {/* Removed clip-path rotating spotlight wedge to eliminate WebView raster stutter; smooth GPU chase highlight + comet trail run directly on pedestals */}

                {/* Center Beveled Gold Medallion with Chef Bear & Timer */}
                <div className="relative z-20 w-[108px] h-[108px] rounded-full p-[3.5px] bg-gradient-to-b from-amber-200 via-amber-400 to-amber-600 shadow-[0_6px_22px_rgba(120,53,15,0.45)]">
                  <div className="w-full h-full rounded-full bg-gradient-to-b from-[#831843] via-[#5B1130] to-[#3E0920] border border-amber-200/60 flex flex-col items-center justify-center overflow-hidden px-1.5">
                    <ChefBearMascot className="w-14 h-12 -mt-1 shrink-0" />
                    <div className="flex items-center gap-1 -mt-0.5 leading-none">
                      <span className="text-[9.5px] font-bold text-amber-100">
                        {isSpinning ? 'السحب' : 'الرهان'}
                      </span>
                      <span
                        className={`text-[13px] font-mono font-black tabular-nums ${
                          timer <= 4 && !isSpinning ? 'text-rose-300' : 'text-amber-300'
                        }`}
                      >
                        {isSpinning ? '···' : `${timer}s`}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Special Plate Floating Notice */}
                {specialPlateEvent === 'fruit_plate' && (
                  <motion.div
                    initial={{ scale: 0.85, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="absolute -top-1 z-40 bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400 text-slate-950 font-black text-[10.5px] px-3.5 py-1 rounded-full shadow-[0_4px_18px_rgba(250,204,21,0.75)] border border-white whitespace-nowrap"
                  >
                    صحن الفواكه · جميع الفواكه x5
                  </motion.div>
                )}
                {specialPlateEvent === 'pizza_plate' && (
                  <motion.div
                    initial={{ scale: 0.85, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="absolute -top-1 z-40 bg-gradient-to-r from-orange-500 via-amber-500 to-rose-600 text-white font-black text-[10.5px] px-3.5 py-1 rounded-full shadow-[0_4px_18px_rgba(249,115,22,0.75)] border border-white whitespace-nowrap"
                  >
                    صحن البيتزا · جميع الوجبات
                  </motion.div>
                )}

                {/* Floating Win Coins */}
                <AnimatePresence>
                  {lastWinAmount > 0 && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.7, y: 12 }}
                      animate={{ opacity: 1, scale: 1.05, y: -36 }}
                      exit={{ opacity: 0, scale: 0.85 }}
                      transition={{ duration: 0.3 }}
                      className="absolute z-50 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-gradient-to-r from-emerald-500 to-teal-500 border-2 border-white text-white font-mono font-black text-xs px-3.5 py-1.5 rounded-full shadow-[0_6px_22px_rgba(16,185,129,0.8)] pointer-events-none whitespace-nowrap inline-flex items-center gap-1 tabular-nums"
                    >
                      <span>+{lastWinAmount.toLocaleString()}</span>
                      <CoinEmblem3D className="w-4 h-4 shrink-0" />
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* 8 High-Contrast Royal Ruby-Plum Food Pedestals (84x84px) */}
                {FOOD_SLOTS.map((slot, index) => {
                  const pos = getSlotPosition(slot.angleDeg);
                  return (
                    <BearFoodPedestal
                      key={slot.id}
                      slot={slot}
                      posX={pos.x}
                      posY={pos.y}
                      isWinner={winningSlotIds.includes(slot.id)}
                      myBetAmt={bets[slot.id] || 0}
                      otherBetAmt={otherBets[slot.id] || 0}
                      onSelect={placeBet}
                      highlightRef={slotHighlightRefSettersRef.current[index]}
                    />
                  );
                })}

                {/* Smooth, calm slot-by-slot pointing hand during betting (unmounted during draw/spin to save GPU ticks) */}
                {showPointerHand && (() => {
                  const handPos = WHEEL_SLOT_POSITIONS[handSlotIndex] || WHEEL_SLOT_POSITIONS[0];
                  return (
                    <div
                      className="pointer-events-none absolute left-0 top-0 z-30"
                      style={{
                        transform: `translate3d(${handPos.x - 2}px, ${handPos.y + 4}px, 0)`,
                        transition: 'transform 920ms cubic-bezier(0.25, 1, 0.45, 1)',
                        willChange: 'transform',
                        backfaceVisibility: 'hidden',
                        WebkitBackfaceVisibility: 'hidden',
                      }}
                    >
                      <BearSlotPointerHand />
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>

          {/* Quick Repeat & Clear Bar */}
          <div className="flex items-center gap-2 mt-0.5">
            <button
              type="button"
              disabled={isSpinning || timer <= 0 || Object.values(lastBets).length === 0}
              onClick={handleRepeatBet}
              className="flex items-center gap-1 bg-gradient-to-b from-[#782B60] via-[#581D46] to-[#3B102E] hover:brightness-110 border border-amber-300/60 border-b-[3px] border-b-[#23061B] text-amber-100 text-[10.5px] font-bold px-3.5 py-1 rounded-xl transition-transform active:translate-y-[2px] disabled:opacity-45 disabled:pointer-events-none cursor-pointer shadow-[0_3px_0_#1D0416,inset_0_1px_0_rgba(255,255,255,0.28)]"
            >
              <RotateCcw size={10.5} />
              <span>تكرار الرهان</span>
            </button>

            {totalBetAmount > 0 && (
              <span className="text-[10.5px] text-amber-200 font-mono tabular-nums font-bold px-2.5 py-1 rounded-xl bg-gradient-to-b from-[#3A112E] to-[#27091F] border border-amber-300/45 shadow-[inset_0_2px_4px_rgba(0,0,0,0.55)]">
                الرهان: {totalBetAmount.toLocaleString()}
              </span>
            )}
          </div>
        </div>

        {/* 3. 3D Bonus Plates & Winnings Strip */}
        <div className="relative z-20 mx-3 my-1 bg-gradient-to-b from-[#692658] via-[#4F1940] to-[#360E2B] rounded-2xl border border-amber-300/45 border-b-[4px] border-b-[#210519] px-2.5 py-1.5 grid grid-cols-3 items-center gap-1.5 select-none pointer-events-none shrink-0 shadow-[0_4px_0_#1A0414,0_8px_16px_rgba(0,0,0,0.4),inset_0_1.5px_0_rgba(255,255,255,0.25)]">
          {/* Fruit Plate */}
          <div
            className={`flex items-center gap-1.5 justify-start rounded-xl px-1.5 py-1 transition-all ${
              specialPlateEvent === 'fruit_plate'
                ? 'bg-gradient-to-b from-amber-400/40 to-amber-600/30 ring-1 ring-amber-300 shadow-md'
                : 'bg-black/20 border border-white/10 shadow-[inset_0_2px_4px_rgba(0,0,0,0.4)]'
            }`}
          >
            <FoodItemArt id="fruit_plate" className="w-8 h-8 shrink-0" />
            <div className="flex flex-col leading-tight">
              <span className="text-[8.5px] font-black text-amber-200">صحن الفواكه</span>
              <span className="text-[7.5px] font-bold text-amber-100/80">كل الفواكه x5</span>
            </div>
          </div>

          {/* Center: Session Winnings */}
          <div className="flex flex-col items-center border-x border-amber-200/25 px-2">
            <span className="text-[8.5px] font-bold text-amber-100/90">الأرباح</span>
            <span className="text-xs font-black font-mono tabular-nums text-amber-300 inline-flex items-center gap-1 mt-0.5 [text-shadow:0_1px_2px_rgba(0,0,0,0.65)]">
              <span>{dailyWinTotal.toLocaleString()}</span>
              <CoinEmblem3D className="w-3.5 h-3.5 shrink-0" />
            </span>
          </div>

          {/* Pizza Plate */}
          <div
            className={`flex items-center gap-1.5 justify-end rounded-xl px-1.5 py-1 transition-all ${
              specialPlateEvent === 'pizza_plate'
                ? 'bg-gradient-to-b from-orange-400/40 to-orange-600/30 ring-1 ring-orange-300 shadow-md'
                : 'bg-black/20 border border-white/10 shadow-[inset_0_2px_4px_rgba(0,0,0,0.4)]'
            }`}
          >
            <div className="flex flex-col leading-tight text-end">
              <span className="text-[8.5px] font-black text-orange-200">صحن البيتزا</span>
              <span className="text-[7.5px] font-bold text-amber-100/80">جميع الوجبات</span>
            </div>
            <FoodItemArt id="pizza_plate" className="w-8 h-8 shrink-0" />
          </div>
        </div>

        {/* 4. Recessed 3D Poker Chips Tray (Horizontally Scrollable) */}
        <div className="relative z-20 mx-3 mb-1.5 bg-gradient-to-b from-[#300C26] via-[#46183A] to-[#521D44] rounded-2xl border border-amber-300/45 border-t-black/50 px-2 py-1 select-none shrink-0 shadow-[inset_0_4px_10px_rgba(18,3,14,0.72),0_2px_0_rgba(255,255,255,0.12)]">
          <div
            onWheel={(e) => {
              if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                e.currentTarget.scrollLeft -= e.deltaY;
              }
            }}
            className="flex items-center gap-2.5 overflow-x-auto no-scrollbar py-1.5 px-1 touch-pan-x"
          >
            {CHIP_OPTIONS.map((chip) => {
              const isSelected = selectedChip === chip.val;
              return (
                <button
                  type="button"
                  key={chip.label}
                  onClick={() => {
                    selectedChipRef.current = chip.val;
                    setSelectedChip(chip.val);
                    playBearTone(600, 0.045, 'sine', 0.05);
                  }}
                  className={`relative shrink-0 flex items-center justify-center transition-transform duration-150 cursor-pointer ${
                    isSelected
                      ? 'scale-110 -translate-y-1.5 z-10'
                      : 'opacity-90 hover:opacity-100 hover:-translate-y-0.5 active:translate-y-[2px]'
                  }`}
                  title={`شريحة ${chip.label}`}
                >
                  <RealisticPokerChip
                    label={chip.label}
                    variant={chip.variant}
                    selected={isSelected}
                    className="w-[50px] h-[52px]"
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* 5. Larger 3D Synchronized History Footer (Swipeable Last 20 Results) */}
        <div className="relative z-20 bg-gradient-to-b from-[#511B42] via-[#3A102F] to-[#26081E] border-t-2 border-amber-300/45 px-3 py-2 flex items-center gap-2 select-none shrink-0 shadow-[inset_0_1.5px_0_rgba(255,255,255,0.2)]">
          <div className="flex flex-col items-start shrink-0 leading-tight">
            <span className="text-[11px] font-black text-amber-200 [text-shadow:0_1px_2px_rgba(0,0,0,0.7)]">آخر النتائج</span>
            <span className="text-[8.5px] font-bold text-amber-300/80">اسحب (20)</span>
          </div>
          <div
            dir={dir}
            onWheel={(e) => {
              if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                e.currentTarget.scrollLeft -= e.deltaY;
              }
            }}
            className="flex items-center gap-2 flex-1 min-w-0 overflow-x-auto no-scrollbar touch-pan-x py-1 px-1 rounded-2xl bg-[#1A0515]/75 border border-amber-300/25 shadow-[inset_0_3px_8px_rgba(0,0,0,0.72)]"
          >
            {[...history].reverse().map((item, idx) => (
              <div
                key={`${item.id}-${idx}`}
                className={`relative shrink-0 w-10 h-10 rounded-xl flex items-center justify-center border-2 transition-transform ${
                  item.isNew
                    ? 'bg-gradient-to-b from-amber-300/40 via-amber-500/30 to-amber-700/40 border-amber-300 border-b-[3px] border-b-amber-600 shadow-[0_3px_0_#78350F,0_0_10px_rgba(251,191,36,0.5)]'
                    : 'bg-gradient-to-b from-[#3B1230] to-[#21071A] border-amber-200/25 border-b-[3px] border-b-[#12020D] shadow-[0_2px_0_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.16)]'
                }`}
                title={item.name}
              >
                <FoodItemArt id={item.id} className="w-8 h-8 shrink-0 pointer-events-none" />
                {item.isNew && (
                  <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 bg-gradient-to-b from-amber-200 to-amber-400 text-[#3B0D24] text-[7px] font-black px-1.5 py-[0.5px] rounded-full leading-none border border-white/70 shadow-sm whitespace-nowrap">
                    جديد
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Combined Help & History Modal (3D Card) */}
      <AnimatePresence>
        {showHelp && (
          <div className="absolute inset-0 z-[130] bg-black/75 flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              className="w-full max-w-sm bg-gradient-to-b from-[#5E224F] via-[#46183A] to-[#2B0B23] border-2 border-amber-300/60 border-b-[5px] border-b-[#1D0417] rounded-3xl p-4 text-white flex flex-col gap-3 shadow-[0_18px_42px_rgba(0,0,0,0.78),inset_0_2px_0_rgba(255,255,255,0.28)] text-start max-h-[85vh]"
            >
              <div className="flex items-center justify-between border-b border-amber-200/20 pb-2.5 shrink-0">
                <h3 className="font-black text-amber-300 text-sm flex items-center gap-1.5 [text-shadow:0_1px_2px_rgba(0,0,0,0.6)]">
                  <HelpCircle size={16} /> التعليمات وسجل النتائج
                </h3>
                <button
                  type="button"
                  onClick={() => setShowHelp(false)}
                  className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 border-b-2 border-b-black/40 flex items-center justify-center text-amber-100 active:translate-y-[1px] cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto pe-1 space-y-3">
                <div className="text-xs text-amber-50/95 space-y-2 leading-relaxed">
                  <div className="p-2.5 rounded-2xl bg-[#2B0B23]/80 border border-amber-200/15 shadow-[inset_0_2px_5px_rgba(0,0,0,0.5)] space-y-1.5">
                    <p><strong>جولة متزامنة:</strong> تعمل اللعبة بتوقيت مشترك، وتظهر نفس النتيجة للجميع في نفس اللحظة.</p>
                    <p><strong>طريقة اللعب:</strong> اختر قيمة الشريحة من الأسفل، ثم اضغط على الطبق الذي تتوقعه على العجلة.</p>
                    <p><strong>حد الرهان:</strong> يمكنك المراهنة على <strong>6 أطباق كحد أقصى</strong> في الجولة الواحدة خلال 30 ثانية.</p>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-gradient-to-b from-[#3B1130] to-[#26091E] border border-amber-300/35 border-b-[3px] border-b-[#190414] shadow-[0_3px_0_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.15)] space-y-1.5">
                    <h4 className="font-black text-amber-300 text-xs">الجوائز الخاصة:</h4>
                    <p className="text-[11px] text-amber-50/90">• <strong>صحن الفواكه:</strong> يضيء جميع الفواكه الـ 4 بمضاعف x5 دفعة واحدة.</p>
                    <p className="text-[11px] text-amber-50/90">• <strong>صحن البيتزا:</strong> يضيء جميع الوجبات الـ 4 (x10، x15، x25، x45) معاً.</p>
                  </div>
                </div>

                <div className="border-t border-amber-200/20 pt-3 space-y-2">
                  <h4 className="font-black text-amber-300 text-xs flex items-center gap-1.5">
                    <Clock size={14} /> سجل النتائج الأخيرة
                  </h4>
                  <div className="space-y-1.5">
                    {history.slice().reverse().map((h, i) => (
                      <div key={i} className="flex items-center justify-between bg-gradient-to-b from-[#3D1232] to-[#290920] px-3 py-2 rounded-xl border border-amber-200/20 border-b-[3px] border-b-black/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] text-xs">
                        <div className="flex items-center gap-2">
                          <FoodItemArt id={h.id} className="w-6 h-6 shrink-0" />
                          <span className="font-bold">{h.name}</span>
                        </div>
                        <span className={h.isNew ? 'text-amber-300 font-black text-[10px]' : 'text-amber-100/65 text-[10px]'}>
                          {h.isNew ? 'الأخيرة' : `منذ ${i + 1} جولات`}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowHelp(false)}
                className="w-full bg-gradient-to-b from-amber-300 via-amber-400 to-amber-500 border border-amber-100/75 border-b-[4px] border-b-[#92400E] shadow-[0_3px_0_#78350F,inset_0_1.5px_0_rgba(255,255,255,0.65)] active:translate-y-[2px] text-[#451A03] font-black text-xs py-2.5 rounded-xl cursor-pointer shrink-0 transition-transform"
              >
                فهمت
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Info Modal (3D Card) */}
      <AnimatePresence>
        {showInfo && (
          <div className="absolute inset-0 z-[130] bg-black/75 flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              className="w-full max-w-sm bg-gradient-to-b from-[#5E224F] via-[#46183A] to-[#2B0B23] border-2 border-amber-300/60 border-b-[5px] border-b-[#1D0417] rounded-3xl p-4 text-white flex flex-col gap-3 shadow-[0_18px_42px_rgba(0,0,0,0.78),inset_0_2px_0_rgba(255,255,255,0.28)] text-start max-h-[85vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b border-amber-200/20 pb-2.5">
                <h3 className="font-black text-amber-300 text-sm flex items-center gap-1.5 [text-shadow:0_1px_2px_rgba(0,0,0,0.6)]">
                  <Info size={16} /> جدول المضاعفات
                </h3>
                <button
                  type="button"
                  onClick={() => setShowInfo(false)}
                  className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 border-b-2 border-b-black/40 flex items-center justify-center text-amber-100 active:translate-y-[1px] cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {FOOD_SLOTS.map((slot) => (
                  <div
                    key={slot.id}
                    className="flex items-center justify-between p-2 rounded-xl bg-gradient-to-b from-[#3E1333] to-[#280920] border border-amber-200/25 border-b-[3px] border-b-[#190414] shadow-[0_2px_0_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.14)]"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FoodItemArt id={slot.id} className="w-6 h-6 shrink-0" />
                      <span className="font-bold text-amber-50 truncate">{slot.name}</span>
                    </div>
                    <span className="font-black font-mono tabular-nums text-amber-300 shrink-0">x{slot.multiplier}</span>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setShowInfo(false)}
                className="w-full bg-gradient-to-b from-white/20 to-white/10 hover:from-white/25 border border-white/25 border-b-[4px] border-b-black/55 shadow-[0_3px_0_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.28)] active:translate-y-[2px] text-white font-black text-xs py-2.5 rounded-xl cursor-pointer transition-transform"
              >
                إغلاق
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Trophy Modal (3D Card) */}
      <AnimatePresence>
        {showTrophyModal && (
          <div className="absolute inset-0 z-[130] bg-black/75 flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              className="w-full max-w-sm bg-gradient-to-b from-[#5E224F] via-[#46183A] to-[#2B0B23] border-2 border-amber-300/60 border-b-[5px] border-b-[#1D0417] rounded-3xl p-4 text-white flex flex-col gap-3 shadow-[0_18px_42px_rgba(0,0,0,0.78),inset_0_2px_0_rgba(255,255,255,0.28)] text-start"
            >
              <div className="flex items-center justify-between border-b border-amber-200/20 pb-2.5">
                <h3 className="font-black text-amber-300 text-sm flex items-center gap-1.5 [text-shadow:0_1px_2px_rgba(0,0,0,0.6)]">
                  <Trophy size={16} /> قائمة الأعلى ربحاً
                </h3>
                <button
                  type="button"
                  onClick={() => setShowTrophyModal(false)}
                  className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 border-b-2 border-b-black/40 flex items-center justify-center text-amber-100 active:translate-y-[1px] cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>
              <div className="space-y-2 text-xs max-h-60 overflow-y-auto pe-1">
                {sessionLeaders.length === 0 ? (
                  <div className="bg-[#2B0B23]/85 border border-amber-200/20 rounded-2xl p-4 text-center text-amber-100/80 font-bold shadow-[inset_0_2px_6px_rgba(0,0,0,0.5)]">
                    لا يوجد متصدرون بعد — راهن في الجولة لتتصدر القائمة
                  </div>
                ) : (
                  sessionLeaders.slice(0, 5).map((row, idx) => {
                    const rank = idx + 1;
                    const tone =
                      rank === 1
                        ? 'border-amber-300/60 border-b-[#78350F] bg-gradient-to-b from-amber-400/25 to-amber-700/15 shadow-[0_3px_0_rgba(69,26,3,0.45),inset_0_1px_0_rgba(255,255,255,0.2)]'
                        : 'border-amber-200/20 border-b-black/50 bg-gradient-to-b from-[#3E1333] to-[#270920] shadow-[0_2px_0_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.12)]';
                    return (
                      <div key={row.userId} className={`flex items-center justify-between p-2.5 rounded-xl border border-b-[3px] ${tone}`}>
                        <div className="flex items-center gap-2 min-w-0">
                          <BearRankCrown rank={rank} />
                          <BearUserAvatar avatar={row.avatar} name={row.name} rank={rank} />
                          <span data-no-translate="true" className={`font-bold truncate ${row.isSelf ? 'text-amber-300 font-black' : 'text-white'}`}>
                            {row.name}
                          </span>
                        </div>
                        <span className="font-mono tabular-nums text-amber-300 font-black inline-flex items-center gap-1 shrink-0">
                          <span>{row.totalWon.toLocaleString()}</span>
                          <CoinEmblem3D className="w-3.5 h-3.5 shrink-0" />
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowTrophyModal(false)}
                className="w-full bg-gradient-to-b from-amber-300 via-amber-400 to-amber-500 border border-amber-100/75 border-b-[4px] border-b-[#92400E] shadow-[0_3px_0_#78350F,inset_0_1.5px_0_rgba(255,255,255,0.65)] active:translate-y-[2px] text-[#451A03] font-black text-xs py-2.5 rounded-xl cursor-pointer transition-transform"
              >
                إغلاق
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Clean empty bottom safe-area continuation so game cabinet stays naturally proportioned */}
      <div
        aria-hidden="true"
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-[410px] shrink-0 bg-[#33112B]"
        style={{ height: 'var(--safe-bottom, env(safe-area-inset-bottom, 0px))' }}
      />
    </div>
  );
};

export const BearFeastWheel = React.memo(BearFeastWheelInner);
