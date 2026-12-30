import React, { useId } from 'react';

export type SlotSymbolId =
  | '7'
  | 'BAR3'
  | 'BAR2'
  | 'BAR1'
  | 'BELL'
  | 'GRAPES'
  | 'ORANGE'
  | 'CHERRY';

export const ALL_SLOT_SYMBOLS: SlotSymbolId[] = [
  '7',
  'BAR3',
  'BAR2',
  'BAR1',
  'BELL',
  'GRAPES',
  'ORANGE',
  'CHERRY',
];

export interface PaytableEntry {
  id: string;
  symbols: SlotSymbolId[];
  multiplier: number;
  probabilityText: string;
  weight: number; // Probability percentage weight matching the exact displayed ranges
  isThreeOfAKind: boolean;
  isMixedBar?: boolean;
  miniGridOrder?: number;
}

export const PAYTABLE_ENTRIES: PaytableEntry[] = [
  // Row 1
  {
    id: 'three_7',
    symbols: ['7', '7', '7'],
    multiplier: 70,
    probabilityText: '0.05% - 0.2%',
    weight: 0.12,
    isThreeOfAKind: true,
    miniGridOrder: 1,
  },
  {
    id: 'three_bar3',
    symbols: ['BAR3', 'BAR3', 'BAR3'],
    multiplier: 20,
    probabilityText: '0.1% - 0.4%',
    weight: 0.25,
    isThreeOfAKind: true,
    miniGridOrder: 2,
  },
  // Row 2
  {
    id: 'three_bar2',
    symbols: ['BAR2', 'BAR2', 'BAR2'],
    multiplier: 15,
    probabilityText: '0.2% - 0.5%',
    weight: 0.35,
    isThreeOfAKind: true,
    miniGridOrder: 3,
  },
  {
    id: 'three_bar1',
    symbols: ['BAR1', 'BAR1', 'BAR1'],
    multiplier: 12,
    probabilityText: '0.3% - 0.6%',
    weight: 0.45,
    isThreeOfAKind: true,
    miniGridOrder: 4,
  },
  // Row 3
  {
    id: 'three_bell',
    symbols: ['BELL', 'BELL', 'BELL'],
    multiplier: 10,
    probabilityText: '0.4% - 0.7%',
    weight: 0.55,
    isThreeOfAKind: true,
    miniGridOrder: 5,
  },
  {
    id: 'three_grapes',
    symbols: ['GRAPES', 'GRAPES', 'GRAPES'],
    multiplier: 7,
    probabilityText: '0.6% - 1.1%',
    weight: 0.85,
    isThreeOfAKind: true,
    miniGridOrder: 6,
  },
  // Row 4
  {
    id: 'three_orange',
    symbols: ['ORANGE', 'ORANGE', 'ORANGE'],
    multiplier: 6,
    probabilityText: '0.8% - 1.2%',
    weight: 1.0,
    isThreeOfAKind: true,
    miniGridOrder: 7,
  },
  {
    id: 'three_cherry',
    symbols: ['CHERRY', 'CHERRY', 'CHERRY'],
    multiplier: 5,
    probabilityText: '0.9% - 1.3%',
    weight: 1.1,
    isThreeOfAKind: true,
    miniGridOrder: 8,
  },
  // Row 5
  {
    id: 'mixed_bar',
    symbols: ['BAR3', 'BAR2', 'BAR1'],
    multiplier: 4.5,
    probabilityText: '0.9% - 2%',
    weight: 1.45,
    isThreeOfAKind: true,
    isMixedBar: true,
    miniGridOrder: 9,
  },
  {
    id: 'two_7',
    symbols: ['7', '7'],
    multiplier: 4,
    probabilityText: '1% - 2%',
    weight: 1.5,
    isThreeOfAKind: false,
  },
  // Row 6
  {
    id: 'two_bar3',
    symbols: ['BAR3', 'BAR3'],
    multiplier: 3.5,
    probabilityText: '1.2% - 2.2%',
    weight: 1.7,
    isThreeOfAKind: false,
  },
  {
    id: 'two_bar2',
    symbols: ['BAR2', 'BAR2'],
    multiplier: 3,
    probabilityText: '1.4% - 2.5%',
    weight: 1.95,
    isThreeOfAKind: false,
  },
  // Row 7
  {
    id: 'two_bar1',
    symbols: ['BAR1', 'BAR1'],
    multiplier: 2.5,
    probabilityText: '1.5% - 3%',
    weight: 2.25,
    isThreeOfAKind: false,
  },
  {
    id: 'two_bell',
    symbols: ['BELL', 'BELL'],
    multiplier: 2,
    probabilityText: '2.3% - 3.3%',
    weight: 2.8,
    isThreeOfAKind: false,
  },
  // Row 8
  {
    id: 'two_grapes',
    symbols: ['GRAPES', 'GRAPES'],
    multiplier: 1.5,
    probabilityText: '4.5% - 5.5%',
    weight: 5.0,
    isThreeOfAKind: false,
  },
  {
    id: 'two_orange',
    symbols: ['ORANGE', 'ORANGE'],
    multiplier: 1,
    probabilityText: '5.5% - 8%',
    weight: 6.75,
    isThreeOfAKind: false,
  },
  // Row 9
  {
    id: 'two_cherry',
    symbols: ['CHERRY', 'CHERRY'],
    multiplier: 0.5,
    probabilityText: '11% - 14%',
    weight: 12.5,
    isThreeOfAKind: false,
  },
];

export const MINI_PAYTABLE_ENTRIES: PaytableEntry[] = PAYTABLE_ENTRIES.filter(
  (e) => typeof e.miniGridOrder === 'number'
).sort((a, b) => (a.miniGridOrder || 99) - (b.miniGridOrder || 99));

const BAR_SET = new Set<SlotSymbolId>(['BAR3', 'BAR2', 'BAR1']);

export interface SpinEvaluation {
  matchedEntry: PaytableEntry | null;
  matchedReelsCount: 0 | 2 | 3;
  multiplier: number;
}

/**
 * Evaluates a 3-reel center payline strictly from left to right:
 * - 3 matching symbols -> top 3-of-a-kind payout
 * - All 3 distinct BAR symbols (BAR3, BAR2, BAR1) -> x4.5 (mixed_bar)
 * - Reel 1 === Reel 2 (and Reel 3 doesn't complete a 3-match) -> 2-of-a-kind payout
 * - Otherwise -> 0 (line broken from left to right)
 */
export function evaluateSlotsReels(reels: [SlotSymbolId, SlotSymbolId, SlotSymbolId]): SpinEvaluation {
  const [r1, r2, r3] = reels;

  if (r1 === r2 && r2 === r3) {
    const exact3 = PAYTABLE_ENTRIES.find(
      (e) => e.isThreeOfAKind && !e.isMixedBar && e.symbols[0] === r1
    );
    if (exact3) {
      return { matchedEntry: exact3, matchedReelsCount: 3, multiplier: exact3.multiplier };
    }
  }

  if (
    BAR_SET.has(r1) &&
    BAR_SET.has(r2) &&
    BAR_SET.has(r3) &&
    r1 !== r2 &&
    r2 !== r3 &&
    r1 !== r3
  ) {
    const mixedBar = PAYTABLE_ENTRIES.find((e) => e.id === 'mixed_bar') || null;
    if (mixedBar) {
      return { matchedEntry: mixedBar, matchedReelsCount: 3, multiplier: mixedBar.multiplier };
    }
  }

  if (r1 === r2) {
    const exact2 = PAYTABLE_ENTRIES.find((e) => !e.isThreeOfAKind && e.symbols[0] === r1);
    if (exact2) {
      return { matchedEntry: exact2, matchedReelsCount: 2, multiplier: exact2.multiplier };
    }
  }

  return { matchedEntry: null, matchedReelsCount: 0, multiplier: 0 };
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Weighted outcome generator calibrated to the published probability table (0.05%-0.2% ... 11%-14%).
 */
export function generateWeightedSpinOutcome(): {
  reels: [SlotSymbolId, SlotSymbolId, SlotSymbolId];
  evaluation: SpinEvaluation;
} {
  const roll = Math.random() * 100;
  let cumulative = 0;
  let chosen: PaytableEntry | null = null;

  for (const entry of PAYTABLE_ENTRIES) {
    cumulative += entry.weight;
    if (roll < cumulative) {
      chosen = entry;
      break;
    }
  }

  let reels: [SlotSymbolId, SlotSymbolId, SlotSymbolId];

  if (!chosen) {
    // Non-winning spin: ensure Reel 1 !== Reel 2 and not all 3 distinct BARs, breaking line from left to right.
    const r1 = pickRandom(ALL_SLOT_SYMBOLS);
    const r2Pool = ALL_SLOT_SYMBOLS.filter((s) => s !== r1);
    const r2 = pickRandom(r2Pool);
    const wouldCompleteMixedBar = (cand: SlotSymbolId) =>
      BAR_SET.has(r1) && BAR_SET.has(r2) && BAR_SET.has(cand) && cand !== r1 && cand !== r2;
    const r3Pool = ALL_SLOT_SYMBOLS.filter((cand) => !wouldCompleteMixedBar(cand));
    const r3 = Math.random() < 0.35 && !wouldCompleteMixedBar(r1) ? r1 : pickRandom(r3Pool);
    reels = [r1, r2, r3];
  } else if (chosen.id === 'mixed_bar') {
    const barPerms: [SlotSymbolId, SlotSymbolId, SlotSymbolId][] = [
      ['BAR3', 'BAR2', 'BAR1'],
      ['BAR3', 'BAR1', 'BAR2'],
      ['BAR2', 'BAR3', 'BAR1'],
      ['BAR2', 'BAR1', 'BAR3'],
      ['BAR1', 'BAR3', 'BAR2'],
      ['BAR1', 'BAR2', 'BAR3'],
    ];
    reels = pickRandom(barPerms);
  } else if (chosen.isThreeOfAKind) {
    const s = chosen.symbols[0];
    reels = [s, s, s];
  } else {
    const s = chosen.symbols[0];
    const r3Pool = ALL_SLOT_SYMBOLS.filter((cand) => cand !== s);
    reels = [s, s, pickRandom(r3Pool)];
  }

  return {
    reels,
    evaluation: evaluateSlotsReels(reels),
  };
}

interface SlotSymbol3DProps {
  symbol: SlotSymbolId;
  className?: string;
}

const SYMBOL_PNG_SPRITES: Partial<Record<SlotSymbolId, { src: string; alt: string; scaleClass?: string }>> = {
  '7': { src: '/assets/games/slots3d/seven.png', alt: 'Lucky 7', scaleClass: 'scale-[1.06]' },
  BAR3: { src: '/assets/games/slots3d/bar3.png', alt: 'Triple BAR', scaleClass: 'scale-[1.02]' },
  BAR2: { src: '/assets/games/slots3d/bar2.png', alt: 'Double BAR', scaleClass: 'scale-[1.04]' },
  BAR1: { src: '/assets/games/slots3d/bar1.png', alt: 'BAR', scaleClass: 'scale-[1.08]' },
  GRAPES: { src: '/assets/games/slots3d/grapes.png', alt: 'Grapes', scaleClass: 'scale-[1.06]' },
  CHERRY: { src: '/assets/games/slots3d/cherry.png', alt: 'Cherry', scaleClass: 'scale-[1.04]' },
  ORANGE: { src: '/assets/games/slots3d/orange.png', alt: 'Orange', scaleClass: 'scale-[1.02]' },
  BELL: { src: '/assets/games/slots3d/bell.png', alt: 'Bell', scaleClass: 'scale-[1.05]' },
};

export const SlotSymbol3D: React.FC<SlotSymbol3DProps> = React.memo(({ symbol, className = 'w-12 h-12' }) => {
  const rawUid = useId();
  const uid = rawUid.replace(/[^a-zA-Z0-9_-]/g, '');

  const sprite = SYMBOL_PNG_SPRITES[symbol];
  if (sprite) {
    return (
      <img
        src={sprite.src}
        alt={sprite.alt}
        draggable={false}
        className={`${className} ${sprite.scaleClass || ''} object-contain select-none pointer-events-none drop-shadow-[0_3px_5px_rgba(12,4,36,0.55)]`}
      />
    );
  }

  if (symbol === '7') {
    return (
      <svg viewBox="0 0 100 100" className={className} aria-label="7">
        <defs>
          <linearGradient id={`g7-gold-rim-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFBEB" />
            <stop offset="22%" stopColor="#FDE047" />
            <stop offset="50%" stopColor="#F59E0B" />
            <stop offset="78%" stopColor="#B45309" />
            <stop offset="100%" stopColor="#FEF08A" />
          </linearGradient>
          <linearGradient id={`g7-gold-extrude-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#D97706" />
            <stop offset="55%" stopColor="#92400E" />
            <stop offset="100%" stopColor="#451A03" />
          </linearGradient>
          <linearGradient id={`g7-ruby-${uid}`} x1="12%" y1="0%" x2="88%" y2="100%">
            <stop offset="0%" stopColor="#FF6B6B" />
            <stop offset="28%" stopColor="#EF2323" />
            <stop offset="68%" stopColor="#C81010" />
            <stop offset="100%" stopColor="#7F0909" />
          </linearGradient>
          <linearGradient id={`g7-sheen-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="rgba(255,255,255,0.72)" />
            <stop offset="45%" stopColor="rgba(255,255,255,0.22)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0.0)" />
          </linearGradient>
        </defs>
        <g>
          {/* Deep 3D extruded back plate */}
          <path
            d="M15 17 H88 L85 35 C71 51, 59 71, 55 92 H30 C35 68, 47 47, 61 34 H32 V44 H12 Z"
            fill={`url(#g7-gold-extrude-${uid})`}
          />
          {/* Sculpted 3D metallic gold bevel rim matching screenshot silhouette */}
          <path
            d="M14 13 H85 L83 31 C68 47, 56 67, 52 88 H28 C33 64, 45 43, 59 30 H30 V40 H11 Z"
            fill={`url(#g7-gold-rim-${uid})`}
            stroke="#78350F"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          {/* Inner thin dark-red recessed groove */}
          <path
            d="M18 17 H80 L78.5 29 C64 45, 52 65, 48.5 84.5 H32 C37 61, 49 41, 63.5 27 H26.5 V36.5 H15.5 Z"
            fill="#5E0808"
          />
          {/* Rich glossy 3D ruby-red enamel fill */}
          <path
            d="M19.5 18.5 H78.5 L77 28.5 C63 44.5, 51 64.5, 47.5 83 H33.5 C38.5 60, 50.5 40.5, 65 26 H25.5 V35 H17 Z"
            fill={`url(#g7-ruby-${uid})`}
          />
          {/* Curved volumetric crystal gloss facet across upper bar & diagonal stem */}
          <path
            d="M19.5 18.5 H77.5 L75 26 C64 36, 51 54, 42 74 L35 72 C42 52, 54 35, 66 25 H24.5 V32 H18 Z"
            fill={`url(#g7-sheen-${uid})`}
          />
          {/* Crisp top-left gold sparkle corner */}
          <path
            d="M21 20 H73 L71.5 22.5 H21 Z"
            fill="rgba(255,255,255,0.62)"
          />
        </g>
      </svg>
    );
  }

  if (symbol === 'BAR3' || symbol === 'BAR2' || symbol === 'BAR1') {
    const count = symbol === 'BAR3' ? 3 : symbol === 'BAR2' ? 2 : 1;
    const palette =
      symbol === 'BAR3'
        ? {
            top: '#67E8F9',
            mid: '#06B6D4',
            bot: '#0E7490',
            glow: '#22D3EE',
            frameTop: '#1E293B',
            frameBot: '#020617',
            text: '#082F49',
          }
        : symbol === 'BAR2'
        ? {
            top: '#BEF264',
            mid: '#65A30D',
            bot: '#3F6212',
            glow: '#A3E635',
            frameTop: '#1E293B',
            frameBot: '#020617',
            text: '#1A2E05',
          }
        : {
            top: '#F9A8D4',
            mid: '#EC4899',
            bot: '#9D174D',
            glow: '#F472B6',
            frameTop: '#1E293B',
            frameBot: '#020617',
            text: '#3B0764',
          };

    const barHeight = count === 3 ? 22 : count === 2 ? 29 : 40;
    const gap = count === 3 ? 4.5 : 6;
    const totalH = count * barHeight + (count - 1) * gap;
    const startY = (100 - totalH) / 2;

    return (
      <svg viewBox="0 0 100 100" className={className} aria-label={symbol}>
        <defs>
          <linearGradient id={`bar-g-${symbol}-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={palette.top} />
            <stop offset="48%" stopColor={palette.mid} />
            <stop offset="100%" stopColor={palette.bot} />
          </linearGradient>
          <linearGradient id={`bar-fr-${symbol}-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#334155" />
            <stop offset="50%" stopColor="#0F172A" />
            <stop offset="100%" stopColor="#020617" />
          </linearGradient>
        </defs>
        <g>
          {Array.from({ length: count }).map((_, idx) => {
            const y = startY + idx * (barHeight + gap);
            const fontSize = count === 3 ? 16.5 : count === 2 ? 21 : 27;
            return (
              <g key={idx}>
                {/* Dark chrome beveled housing */}
                <rect
                  x="4"
                  y={y}
                  width="92"
                  height={barHeight}
                  rx="5"
                  fill={`url(#bar-fr-${symbol}-${uid})`}
                  stroke={palette.glow}
                  strokeOpacity="0.72"
                  strokeWidth="1.5"
                />
                {/* Inner 3D neon metallic plate */}
                <rect
                  x="7.5"
                  y={y + 2.6}
                  width="85"
                  height={barHeight - 5.2}
                  rx="3.2"
                  fill={`url(#bar-g-${symbol}-${uid})`}
                />
                {/* Top specular glass glint */}
                <rect
                  x="9.5"
                  y={y + 3.4}
                  width="81"
                  height={(barHeight - 5.2) * 0.42}
                  rx="2.2"
                  fill="rgba(255,255,255,0.48)"
                />
                {/* Crisp 3D embossed BAR text */}
                <text
                  x="50"
                  y={y + barHeight / 2 + fontSize * 0.35}
                  textAnchor="middle"
                  fontFamily="Arial Black, Impact, system-ui, sans-serif"
                  fontWeight="900"
                  fontSize={fontSize}
                  letterSpacing="2"
                  fill="#050816"
                  stroke="rgba(255,255,255,0.5)"
                  strokeWidth="0.7"
                >
                  BAR
                </text>
              </g>
            );
          })}
        </g>
      </svg>
    );
  }

  return null;
});

export const SlotsMiniWheelIcon: React.FC<{ className?: string }> = React.memo(({ className = 'w-11 h-11' }) => {
  const rawUid = useId();
  const uid = rawUid.replace(/[^a-zA-Z0-9_-]/g, '');

  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`whl-rim-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="45%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#92400E" />
        </linearGradient>
        <radialGradient id={`whl-hub-${uid}`} cx="35%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#FCA5A5" />
          <stop offset="60%" stopColor="#DC2626" />
          <stop offset="100%" stopColor="#7F1D1D" />
        </radialGradient>
      </defs>
      {/* Outer ring */}
      <circle cx="50" cy="50" r="46" fill={`url(#whl-rim-${uid})`} stroke="#451A03" strokeWidth="2.5" />
      <circle cx="50" cy="50" r="38" fill="#1E1B4B" />
      {/* 8 Colorful Wedges */}
      {[
        '#EF4444',
        '#F59E0B',
        '#22C55E',
        '#3B82F6',
        '#A855F7',
        '#EC4899',
        '#FACC15',
        '#06B6D4',
      ].map((color, idx) => {
        const a0 = (idx * 45 - 90) * (Math.PI / 180);
        const a1 = ((idx + 1) * 45 - 90) * (Math.PI / 180);
        const x0 = 50 + 37 * Math.cos(a0);
        const y0 = 50 + 37 * Math.sin(a0);
        const x1 = 50 + 37 * Math.cos(a1);
        const y1 = 50 + 37 * Math.sin(a1);
        return (
          <path
            key={idx}
            d={`M50 50 L${x0} ${y0} A37 37 0 0 1 ${x1} ${y1} Z`}
            fill={color}
            stroke="#FFFBEB"
            strokeWidth="1.2"
          />
        );
      })}
      {/* Rim bulbs */}
      {Array.from({ length: 8 }).map((_, i) => {
        const a = (i * 45) * (Math.PI / 180);
        return (
          <circle
            key={i}
            cx={50 + 42 * Math.cos(a)}
            cy={50 + 42 * Math.sin(a)}
            r="2.4"
            fill="#FFFBEB"
          />
        );
      })}
      {/* Center Star Hub */}
      <circle cx="50" cy="50" r="15" fill={`url(#whl-hub-${uid})`} stroke="#FDE047" strokeWidth="2.5" />
      <polygon
        points="50,39 53,46 60,46.5 54.5,51 56.5,58 50,54 43.5,58 45.5,51 40,46.5 47,46"
        fill="#FEF08A"
      />
    </svg>
  );
});
