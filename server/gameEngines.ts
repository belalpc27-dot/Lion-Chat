/**
 * Server-authoritative pure game engines (zero React/DOM dependencies).
 * Uses cryptographically strong randomness (`crypto`) from `economyDb.ts`.
 */

import crypto from 'crypto';
import { secureRandomFloat, secureRandomInt } from './economyDb.ts';

// ============================================================================
// 1. SLOTS SPIN (3-Reel Classic Payline)
// ============================================================================

export type SlotSymbolId =
  | '7'
  | 'BAR3'
  | 'BAR2'
  | 'BAR1'
  | 'BELL'
  | 'GRAPES'
  | 'ORANGE'
  | 'CHERRY';

export const SLOTS_ALL_SYMBOLS: SlotSymbolId[] = [
  '7',
  'BAR3',
  'BAR2',
  'BAR1',
  'BELL',
  'GRAPES',
  'ORANGE',
  'CHERRY',
];

export const SLOTS_BET_STEPS = [
  4000, 10000, 20000, 40000, 100000, 200000, 400000, 1000000, 2000000, 4000000,
];

export interface SlotsPaytableEntry {
  id: string;
  symbols: SlotSymbolId[];
  multiplier: number;
  weight: number;
  isThreeOfAKind: boolean;
  isMixedBar?: boolean;
}

export const SLOTS_PAYTABLE: SlotsPaytableEntry[] = [
  { id: 'three_7', symbols: ['7', '7', '7'], multiplier: 70, weight: 0.12, isThreeOfAKind: true },
  { id: 'three_bar3', symbols: ['BAR3', 'BAR3', 'BAR3'], multiplier: 20, weight: 0.25, isThreeOfAKind: true },
  { id: 'three_bar2', symbols: ['BAR2', 'BAR2', 'BAR2'], multiplier: 15, weight: 0.35, isThreeOfAKind: true },
  { id: 'three_bar1', symbols: ['BAR1', 'BAR1', 'BAR1'], multiplier: 12, weight: 0.45, isThreeOfAKind: true },
  { id: 'three_bell', symbols: ['BELL', 'BELL', 'BELL'], multiplier: 10, weight: 0.55, isThreeOfAKind: true },
  { id: 'three_grapes', symbols: ['GRAPES', 'GRAPES', 'GRAPES'], multiplier: 7, weight: 0.85, isThreeOfAKind: true },
  { id: 'three_orange', symbols: ['ORANGE', 'ORANGE', 'ORANGE'], multiplier: 6, weight: 1.0, isThreeOfAKind: true },
  { id: 'three_cherry', symbols: ['CHERRY', 'CHERRY', 'CHERRY'], multiplier: 5, weight: 1.1, isThreeOfAKind: true },
  {
    id: 'mixed_bar',
    symbols: ['BAR3', 'BAR2', 'BAR1'],
    multiplier: 4.5,
    weight: 1.45,
    isThreeOfAKind: true,
    isMixedBar: true,
  },
  { id: 'two_7', symbols: ['7', '7'], multiplier: 4, weight: 1.5, isThreeOfAKind: false },
  { id: 'two_bar3', symbols: ['BAR3', 'BAR3'], multiplier: 3.5, weight: 1.7, isThreeOfAKind: false },
  { id: 'two_bar2', symbols: ['BAR2', 'BAR2'], multiplier: 3, weight: 1.95, isThreeOfAKind: false },
  { id: 'two_bar1', symbols: ['BAR1', 'BAR1'], multiplier: 2.5, weight: 2.25, isThreeOfAKind: false },
  { id: 'two_bell', symbols: ['BELL', 'BELL'], multiplier: 2, weight: 2.8, isThreeOfAKind: false },
  { id: 'two_grapes', symbols: ['GRAPES', 'GRAPES'], multiplier: 1.5, weight: 5.0, isThreeOfAKind: false },
  { id: 'two_orange', symbols: ['ORANGE', 'ORANGE'], multiplier: 1, weight: 6.75, isThreeOfAKind: false },
  { id: 'two_cherry', symbols: ['CHERRY', 'CHERRY'], multiplier: 0.5, weight: 12.5, isThreeOfAKind: false },
];

const SLOTS_BAR_SET = new Set<SlotSymbolId>(['BAR3', 'BAR2', 'BAR1']);

function pickSecure<T>(arr: T[]): T {
  return arr[secureRandomInt(arr.length)];
}

export interface SlotsEvaluation {
  matchedEntry: SlotsPaytableEntry | null;
  matchedReelsCount: 0 | 2 | 3;
  multiplier: number;
}

export function evaluateSlotsReels(reels: [SlotSymbolId, SlotSymbolId, SlotSymbolId]): SlotsEvaluation {
  const [r1, r2, r3] = reels;

  if (r1 === r2 && r2 === r3) {
    const exact3 = SLOTS_PAYTABLE.find((e) => e.isThreeOfAKind && !e.isMixedBar && e.symbols[0] === r1);
    if (exact3) {
      return { matchedEntry: exact3, matchedReelsCount: 3, multiplier: exact3.multiplier };
    }
  }

  if (
    SLOTS_BAR_SET.has(r1) &&
    SLOTS_BAR_SET.has(r2) &&
    SLOTS_BAR_SET.has(r3) &&
    r1 !== r2 &&
    r2 !== r3 &&
    r1 !== r3
  ) {
    const mixedBar = SLOTS_PAYTABLE.find((e) => e.id === 'mixed_bar') || null;
    if (mixedBar) {
      return { matchedEntry: mixedBar, matchedReelsCount: 3, multiplier: mixedBar.multiplier };
    }
  }

  if (r1 === r2) {
    const exact2 = SLOTS_PAYTABLE.find((e) => !e.isThreeOfAKind && e.symbols[0] === r1);
    if (exact2) {
      return { matchedEntry: exact2, matchedReelsCount: 2, multiplier: exact2.multiplier };
    }
  }

  return { matchedEntry: null, matchedReelsCount: 0, multiplier: 0 };
}

export function spinSlotsCSPRNG(betAmount: number): {
  reels: [SlotSymbolId, SlotSymbolId, SlotSymbolId];
  evaluation: SlotsEvaluation;
  baseWin: number;
  jackpotBonus: number;
  totalWin: number;
  isJackpotHit: boolean;
} {
  const roll = secureRandomFloat() * 100;
  let cumulative = 0;
  let chosen: SlotsPaytableEntry | null = null;

  for (const entry of SLOTS_PAYTABLE) {
    cumulative += entry.weight;
    if (roll < cumulative) {
      chosen = entry;
      break;
    }
  }

  let reels: [SlotSymbolId, SlotSymbolId, SlotSymbolId];
  if (!chosen) {
    const r1 = pickSecure(SLOTS_ALL_SYMBOLS);
    const r2 = pickSecure(SLOTS_ALL_SYMBOLS.filter((s) => s !== r1));
    const wouldCompleteMixedBar = (cand: SlotSymbolId) =>
      SLOTS_BAR_SET.has(r1) && SLOTS_BAR_SET.has(r2) && SLOTS_BAR_SET.has(cand) && cand !== r1 && cand !== r2;
    const r3Pool = SLOTS_ALL_SYMBOLS.filter((cand) => !wouldCompleteMixedBar(cand));
    const r3 = secureRandomFloat() < 0.35 && !wouldCompleteMixedBar(r1) ? r1 : pickSecure(r3Pool);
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
    reels = pickSecure(barPerms);
  } else if (chosen.isThreeOfAKind) {
    const s = chosen.symbols[0];
    reels = [s, s, s];
  } else {
    const s = chosen.symbols[0];
    reels = [s, s, pickSecure(SLOTS_ALL_SYMBOLS.filter((cand) => cand !== s))];
  }

  const evaluation = evaluateSlotsReels(reels);
  const baseWin = Math.floor(betAmount * evaluation.multiplier);
  const isJackpotHit = evaluation.matchedEntry?.id === 'three_7';
  const jackpotBonus = isJackpotHit ? Math.floor(betAmount * 30) : 0;
  return {
    reels,
    evaluation,
    baseWin,
    jackpotBonus,
    totalWin: baseWin + jackpotBonus,
    isJackpotHit,
  };
}

// ============================================================================
// 2. SKY THRONE (6x5 Cascade Tumble Slot with Free Spins)
// ============================================================================

export type SkyThroneBaseSymbol =
  | 'crown'
  | 'compass'
  | 'ring'
  | 'lantern'
  | 'ruby'
  | 'amethyst'
  | 'amber'
  | 'emerald'
  | 'sapphire';

export type SkyThroneSymbolId = SkyThroneBaseSymbol | 'scatter' | 'orb';
export type OrbTier = 'green' | 'blue' | 'purple' | 'gold';

export interface SkyThroneCellServer {
  uid: number;
  symbol: SkyThroneSymbolId;
  orbValue?: number;
  orbTier?: OrbTier;
  isNew?: boolean;
  dropRows?: number;
}

export interface SkyThroneClusterWin {
  symbol: SkyThroneBaseSymbol;
  count: number;
  multiplier: number;
  amount: number;
  positions: Array<{ col: number; row: number }>;
}

export interface SkyThroneCascadeStep {
  wins: SkyThroneClusterWin[];
  winSum: number;
  nextBoard: SkyThroneCellServer[][];
}

export interface SkyThroneSpinReplay {
  initialBoard: SkyThroneCellServer[][];
  steps: SkyThroneCascadeStep[];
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
}

export const ST_GRID_COLS = 6;
export const ST_GRID_ROWS = 5;
export const ST_BET_STEPS = [
  4000, 10000, 20000, 40000, 100000, 200000, 400000, 1000000, 2000000, 4000000,
];
export const ST_ANTE_BET_FACTOR = 1.25;
export const ST_BUY_FREE_SPINS_MULT = 100;
export const ST_FREE_SPINS_AWARD = 15;
export const ST_FREE_SPINS_RETRIGGER = 5;

const ST_SYMBOLS: Array<{ id: SkyThroneBaseSymbol; payouts: [number, number, number]; weight: number }> = [
  { id: 'crown', payouts: [10, 25, 50], weight: 4.4 },
  { id: 'compass', payouts: [2.5, 10, 25], weight: 5.8 },
  { id: 'ring', payouts: [2, 5, 15], weight: 6.8 },
  { id: 'lantern', payouts: [1.5, 2, 12], weight: 7.8 },
  { id: 'ruby', payouts: [1, 1.5, 10], weight: 11.2 },
  { id: 'amethyst', payouts: [0.8, 1.2, 9], weight: 12.2 },
  { id: 'amber', payouts: [0.5, 1, 5], weight: 13.8 },
  { id: 'emerald', payouts: [0.4, 0.9, 4], weight: 15.0 },
  { id: 'sapphire', payouts: [0.25, 0.75, 2], weight: 16.5 },
];

const ST_SYMBOL_MAP = new Map(ST_SYMBOLS.map((s) => [s.id, s]));

const ST_SCATTER_PAYOUTS: Record<number, number> = {
  4: 3,
  5: 5,
  6: 100,
};

const ST_ORB_TABLE: Array<{ value: number; weight: number; tier: OrbTier }> = [
  { value: 2, weight: 32, tier: 'green' },
  { value: 3, weight: 22, tier: 'green' },
  { value: 4, weight: 16, tier: 'green' },
  { value: 5, weight: 13, tier: 'green' },
  { value: 6, weight: 9, tier: 'green' },
  { value: 8, weight: 7, tier: 'green' },
  { value: 10, weight: 5.5, tier: 'blue' },
  { value: 12, weight: 4, tier: 'blue' },
  { value: 15, weight: 3.2, tier: 'blue' },
  { value: 20, weight: 2.2, tier: 'blue' },
  { value: 25, weight: 1.5, tier: 'purple' },
  { value: 50, weight: 0.75, tier: 'purple' },
  { value: 100, weight: 0.35, tier: 'purple' },
  { value: 250, weight: 0.12, tier: 'gold' },
  { value: 500, weight: 0.05, tier: 'gold' },
];

let serverCellUid = 1;
function nextServerUid(): number {
  serverCellUid = (serverCellUid + 1) % 2_000_000_000;
  return serverCellUid || 1;
}

function pickWeightedBaseSymbolCSPRNG(): SkyThroneBaseSymbol {
  const total = ST_SYMBOLS.reduce((sum, s) => sum + s.weight, 0);
  let r = secureRandomFloat() * total;
  for (const s of ST_SYMBOLS) {
    r -= s.weight;
    if (r <= 0) return s.id;
  }
  return 'sapphire';
}

function rollOrbValueCSPRNG(isFreeSpins: boolean): { value: number; tier: OrbTier } {
  const pool = isFreeSpins
    ? ST_ORB_TABLE.map((o) => ({ ...o, weight: o.value >= 10 ? o.weight * 1.45 : o.weight }))
    : ST_ORB_TABLE;
  const total = pool.reduce((sum, item) => sum + item.weight, 0);
  let r = secureRandomFloat() * total;
  for (const item of pool) {
    r -= item.weight;
    if (r <= 0) return { value: item.value, tier: item.tier };
  }
  return { value: 2, tier: 'green' };
}

function getStMultForCount(sym: SkyThroneBaseSymbol, count: number): number {
  if (count < 8) return 0;
  const def = ST_SYMBOL_MAP.get(sym);
  if (!def) return 0;
  if (count >= 12) return def.payouts[2];
  if (count >= 10) return def.payouts[1];
  return def.payouts[0];
}

function cloneStBoard(board: SkyThroneCellServer[][]): SkyThroneCellServer[][] {
  return board.map((col) => col.map((cell) => ({ ...cell })));
}

function generateStBoardCSPRNG(opts: {
  isFreeSpins: boolean;
  anteBet: boolean;
  forceScatters?: number;
}): SkyThroneCellServer[][] {
  const { isFreeSpins, anteBet, forceScatters } = opts;
  const scatterCols = new Set<number>();
  if (forceScatters && forceScatters >= 4) {
    const target = Math.min(6, forceScatters);
    while (scatterCols.size < target) {
      scatterCols.add(secureRandomInt(ST_GRID_COLS));
    }
  } else {
    const perColChance = isFreeSpins ? 0.045 : anteBet ? 0.145 : 0.095;
    for (let c = 0; c < ST_GRID_COLS; c++) {
      if (secureRandomFloat() < perColChance) scatterCols.add(c);
    }
    if (scatterCols.size >= 5 && secureRandomFloat() > 0.18) {
      const arr = Array.from(scatterCols);
      scatterCols.delete(arr[arr.length - 1]);
    }
  }

  const orbRoll = secureRandomFloat();
  let orbCount = 0;
  if (!forceScatters) {
    if (isFreeSpins) {
      if (orbRoll < 0.08) orbCount = 2;
      else if (orbRoll < 0.34) orbCount = 1;
    } else {
      if (orbRoll < 0.03) orbCount = 2;
      else if (orbRoll < 0.15) orbCount = 1;
    }
  }

  const orbPositions = new Set<string>();
  let guard = 0;
  while (orbPositions.size < orbCount && guard < 40) {
    guard++;
    orbPositions.add(`${secureRandomInt(ST_GRID_COLS)}-${secureRandomInt(ST_GRID_ROWS)}`);
  }

  const boostSymbol: SkyThroneBaseSymbol | null =
    !forceScatters && secureRandomFloat() < (isFreeSpins ? 0.48 : 0.38)
      ? pickWeightedBaseSymbolCSPRNG()
      : null;
  const boostChance = boostSymbol ? (isFreeSpins ? 0.25 : 0.22) : 0;

  const grid: SkyThroneCellServer[][] = [];
  for (let c = 0; c < ST_GRID_COLS; c++) {
    const col: SkyThroneCellServer[] = [];
    const scatterRow = scatterCols.has(c) ? secureRandomInt(ST_GRID_ROWS) : -1;
    for (let r = 0; r < ST_GRID_ROWS; r++) {
      if (r === scatterRow) {
        col.push({ uid: nextServerUid(), symbol: 'scatter', isNew: true, dropRows: ST_GRID_ROWS + 1 + c * 0.4 });
        continue;
      }
      if (orbPositions.has(`${c}-${r}`)) {
        const orb = rollOrbValueCSPRNG(isFreeSpins);
        col.push({
          uid: nextServerUid(),
          symbol: 'orb',
          orbValue: orb.value,
          orbTier: orb.tier,
          isNew: true,
          dropRows: ST_GRID_ROWS + 1 + c * 0.4,
        });
        continue;
      }
      const chosen =
        boostSymbol && secureRandomFloat() < boostChance ? boostSymbol : pickWeightedBaseSymbolCSPRNG();
      col.push({ uid: nextServerUid(), symbol: chosen, isNew: true, dropRows: ST_GRID_ROWS + 1 + c * 0.4 });
    }
    grid.push(col);
  }
  return grid;
}

function evaluateStWins(board: SkyThroneCellServer[][], baseBet: number): SkyThroneClusterWin[] {
  const buckets = new Map<SkyThroneBaseSymbol, Array<{ col: number; row: number }>>();
  for (let c = 0; c < ST_GRID_COLS; c++) {
    for (let r = 0; r < ST_GRID_ROWS; r++) {
      const cell = board[c]?.[r];
      if (!cell || cell.symbol === 'scatter' || cell.symbol === 'orb') continue;
      const list = buckets.get(cell.symbol) || [];
      list.push({ col: c, row: r });
      buckets.set(cell.symbol, list);
    }
  }
  const wins: SkyThroneClusterWin[] = [];
  buckets.forEach((positions, symbol) => {
    if (positions.length >= 8) {
      const multiplier = getStMultForCount(symbol, positions.length);
      const amount = Math.floor(baseBet * multiplier);
      if (amount > 0) wins.push({ symbol, count: positions.length, multiplier, amount, positions });
    }
  });
  wins.sort((a, b) => b.amount - a.amount);
  return wins;
}

export function simulateSkyThroneSpinCSPRNG(opts: {
  baseBet: number;
  isFreeSpins: boolean;
  anteBet: boolean;
  isBuyFeature?: boolean;
  currentGlobalMultiplier: number;
}): SkyThroneSpinReplay {
  const { baseBet, isFreeSpins, anteBet, isBuyFeature, currentGlobalMultiplier } = opts;
  const forceScatters = isBuyFeature
    ? secureRandomFloat() < 0.8
      ? 4
      : secureRandomFloat() < 0.85
      ? 5
      : 6
    : undefined;

  const workingBoard = generateStBoardCSPRNG({ isFreeSpins, anteBet, forceScatters });
  const initialBoard = cloneStBoard(workingBoard);

  // Clear initial drop flags for cascade simulation
  for (let c = 0; c < ST_GRID_COLS; c++) {
    for (let r = 0; r < ST_GRID_ROWS; r++) {
      workingBoard[c][r].isNew = false;
      workingBoard[c][r].dropRows = 0;
    }
  }

  const steps: SkyThroneCascadeStep[] = [];
  let baseCascadeTotal = 0;

  for (let guard = 0; guard < 60; guard++) {
    const wins = evaluateStWins(workingBoard, baseBet);
    if (wins.length === 0) break;

    const winSum = wins.reduce((sum, w) => sum + w.amount, 0);
    baseCascadeTotal += winSum;

    const winCoords = new Set<string>();
    for (const w of wins) {
      for (const p of w.positions) winCoords.add(`${p.col}-${p.row}`);
    }

    // Collapse & refill with CSPRNG
    for (let c = 0; c < ST_GRID_COLS; c++) {
      const survivors: SkyThroneCellServer[] = [];
      for (let r = ST_GRID_ROWS - 1; r >= 0; r--) {
        if (!winCoords.has(`${c}-${r}`)) {
          const oldCell = workingBoard[c][r];
          survivors.push({
            ...oldCell,
            isNew: false,
            dropRows: Math.max(0, ST_GRID_ROWS - 1 - (survivors.length + 0) - (ST_GRID_ROWS - 1 - r)),
          });
        }
      }
      const nextCol: SkyThroneCellServer[] = [];
      let survivedIdx = 0;
      const missingCount = ST_GRID_ROWS - survivors.length;

      // Put newly spawned cells at top rows [0..missingCount-1]
      for (let r = 0; r < missingCount; r++) {
        const spawnOrbChance = isFreeSpins ? 0.032 : 0.015;
        if (secureRandomFloat() < spawnOrbChance) {
          const orb = rollOrbValueCSPRNG(isFreeSpins);
          nextCol.push({
            uid: nextServerUid(),
            symbol: 'orb',
            orbValue: orb.value,
            orbTier: orb.tier,
            isNew: true,
            dropRows: missingCount + 1,
          });
        } else {
          nextCol.push({
            uid: nextServerUid(),
            symbol: pickWeightedBaseSymbolCSPRNG(),
            isNew: true,
            dropRows: missingCount + 1,
          });
        }
      }

      // Put survivors in bottom rows [missingCount..ST_GRID_ROWS-1]
      for (let i = survivors.length - 1; i >= 0; i--) {
        const s = survivors[i];
        nextCol.push({ ...s, isNew: false });
        survivedIdx += 1;
      }
      void survivedIdx;
      workingBoard[c] = nextCol;
    }

    steps.push({
      wins,
      winSum,
      nextBoard: cloneStBoard(workingBoard),
    });
  }

  // Evaluate orbs on final board
  const orbs: Array<{ col: number; row: number; value: number; tier: OrbTier }> = [];
  for (let c = 0; c < ST_GRID_COLS; c++) {
    for (let r = 0; r < ST_GRID_ROWS; r++) {
      const cell = workingBoard[c][r];
      if (cell.symbol === 'orb' && cell.orbValue) {
        orbs.push({
          col: c,
          row: r,
          value: cell.orbValue,
          tier: cell.orbTier || 'green',
        });
      }
    }
  }
  const orbSum = orbs.reduce((sum, o) => sum + o.value, 0);

  let effectiveMultApplied = 1;
  let newGlobalMultiplier = currentGlobalMultiplier;
  if (baseCascadeTotal > 0 && orbSum > 0) {
    if (isFreeSpins) {
      newGlobalMultiplier = currentGlobalMultiplier + orbSum;
      effectiveMultApplied = newGlobalMultiplier;
    } else {
      effectiveMultApplied = orbSum;
    }
  }

  const scatters: Array<{ col: number; row: number }> = [];
  for (let c = 0; c < ST_GRID_COLS; c++) {
    for (let r = 0; r < ST_GRID_ROWS; r++) {
      if (workingBoard[c][r].symbol === 'scatter') scatters.push({ col: c, row: r });
    }
  }
  const scatterCount = scatters.length;
  const scatterMult = ST_SCATTER_PAYOUTS[Math.min(6, scatterCount)] || 0;
  const scatterWin = scatterCount >= 4 ? Math.floor(baseBet * scatterMult) : 0;

  let freeSpinsTriggered = 0;
  let freeSpinsRetriggered = 0;
  if (isFreeSpins && scatterCount >= 3) {
    freeSpinsRetriggered = ST_FREE_SPINS_RETRIGGER;
  } else if (!isFreeSpins && scatterCount >= 4) {
    freeSpinsTriggered = ST_FREE_SPINS_AWARD;
  }

  const roundWin = Math.floor(baseCascadeTotal * effectiveMultApplied) + scatterWin;

  return {
    initialBoard,
    steps,
    orbs,
    orbSum,
    scatters,
    scatterCount,
    scatterWin,
    baseCascadeTotal,
    roundWin,
    effectiveMultApplied,
    newGlobalMultiplier,
    freeSpinsTriggered,
    freeSpinsRetriggered,
  };
}

// ============================================================================
// 3. FISHING GAME (Canonical Cannons, Species & CSPRNG Capture Engine)
// ============================================================================

export const FISHING_CANNON_COSTS = new Set<number>([
  10000, 50000, 100000, 1000000, 2000000, 4000000,
]);

export interface FishingSpeciesRule {
  type: string;
  multiplier: number;
  maxMultiplier: number;
  isBoss: boolean;
  isSpecial?: boolean;
}

export const FISHING_SPECIES_MAP: Record<string, FishingSpeciesRule> = {
  ZEBRA_FISH: { type: 'ZEBRA_FISH', multiplier: 2, maxMultiplier: 2, isBoss: false },
  EMERALD_FISH: { type: 'EMERALD_FISH', multiplier: 3, maxMultiplier: 3, isBoss: false },
  PUFFER_FISH: { type: 'PUFFER_FISH', multiplier: 5, maxMultiplier: 5, isBoss: false },
  MANTA_RAY: { type: 'MANTA_RAY', multiplier: 15, maxMultiplier: 15, isBoss: false },
  PURPLE_SHARK: { type: 'PURPLE_SHARK', multiplier: 20, maxMultiplier: 20, isBoss: false },
  GOLDEN_OCTOPUS: { type: 'GOLDEN_OCTOPUS', multiplier: 40, maxMultiplier: 40, isBoss: false, isSpecial: true },
  BOMB_CRAB: { type: 'BOMB_CRAB', multiplier: 88, maxMultiplier: 88, isBoss: false, isSpecial: true },
  PIRATE_MONKEY_BOSS: { type: 'PIRATE_MONKEY_BOSS', multiplier: 25, maxMultiplier: 150, isBoss: true, isSpecial: true },
  GOLDEN_DRAGON_BOSS: { type: 'GOLDEN_DRAGON_BOSS', multiplier: 200, maxMultiplier: 1000, isBoss: true, isSpecial: true },
};

export function rollFishingCaptureMultiplierCSPRNG(fishType: string): number {
  if (fishType === 'PIRATE_MONKEY_BOSS') {
    const base = 25 + secureRandomInt(6);
    return base * 5;
  }
  if (fishType === 'GOLDEN_DRAGON_BOSS') {
    const r = secureRandomFloat();
    if (r < 0.06) return 1000;
    if (r < 0.18) return 500;
    if (r < 0.42) return 300;
    return 200;
  }
  return FISHING_SPECIES_MAP[fishType]?.multiplier || 2;
}

export function getFishingEffectiveAvgMult(fishType: string): number {
  if (fishType === 'PIRATE_MONKEY_BOSS') return 137.5;
  if (fishType === 'GOLDEN_DRAGON_BOSS') return 310;
  return FISHING_SPECIES_MAP[fishType]?.multiplier || 2;
}

export function rollFishingCaptureCSPRNG(opts: {
  fishType: string;
  bulletPower: number;
  luckBoost: number;
  sessionSpent: number;
  sessionEarned: number;
  isHookHit?: boolean;
}): { captured: boolean; awardedMult: number; payout: number } {
  const spec = FISHING_SPECIES_MAP[opts.fishType];
  if (!spec) {
    return { captured: false, awardedMult: 0, payout: 0 };
  }
  const avgMult = getFishingEffectiveAvgMult(opts.fishType);
  const maxBoost = opts.isHookHit ? 5.0 : 2.6;
  const safeBoost = Math.max(0.8, Math.min(maxBoost, Number(opts.luckBoost) || 1.0));
  const targetRTP = 0.94;
  const netGain = opts.sessionEarned - opts.sessionSpent;
  let rtpFactor = 1.0;
  if (netGain > opts.bulletPower * 60) rtpFactor = 0.85;
  else if (netGain < -opts.bulletPower * 45) rtpFactor = 1.12;

  const baseChance = (targetRTP / avgMult) * safeBoost * rtpFactor;
  const minChance = opts.fishType === 'GOLDEN_DRAGON_BOSS' ? 0.0018 : spec.isBoss ? 0.0035 : 0.006;
  const maxChance = opts.isHookHit ? 0.85 : 0.62;
  const chance = Math.max(minChance, Math.min(maxChance, baseChance));

  if (secureRandomFloat() < chance) {
    const awardedMult = rollFishingCaptureMultiplierCSPRNG(opts.fishType);
    const payout = Math.floor(opts.bulletPower * awardedMult);
    return { captured: true, awardedMult, payout };
  }
  return { captured: false, awardedMult: 0, payout: 0 };
}

/**
 * Total incremental spend required (in multiples of recent cannon power,
 * floored at FISHING_BARREL_MIN_SPEND) before the server unlocks one free
 * Explosive Barrel burst. Prevents clients from forging free barrel bursts.
 */
export const FISHING_BARREL_CHARGE_MULT = 12;
export const FISHING_BARREL_MIN_SPEND = 120_000;
export const FISHING_BARREL_COOLDOWN_MS = 12_000;
export const FISHING_BARREL_MAX_TARGETS = 12;

export function getFishingBarrelThreshold(maxPower: number): number {
  const safePower = FISHING_CANNON_COSTS.has(maxPower) ? maxPower : 10_000;
  return Math.max(FISHING_BARREL_MIN_SPEND, safePower * FISHING_BARREL_CHARGE_MULT);
}

export function computeFishingBarrelPct(barrelSpentProgress: number, barrelMaxPower: number): number {
  const threshold = getFishingBarrelThreshold(barrelMaxPower);
  if (threshold <= 0) return 0;
  return Math.max(0, Math.min(100, Math.floor((Math.max(0, barrelSpentProgress) / threshold) * 100)));
}

const BOMB_CRAB_CHAIN_POOL: Array<{ type: string; weight: number }> = [
  { type: 'ZEBRA_FISH', weight: 40 },
  { type: 'EMERALD_FISH', weight: 30 },
  { type: 'PUFFER_FISH', weight: 20 },
  { type: 'MANTA_RAY', weight: 8 },
  { type: 'PURPLE_SHARK', weight: 2 },
];

/**
 * Rolls up to 4 chain-lightning victim species strictly on the server so a
 * modified client can never request 4x PURPLE_SHARK every Bomb Crab catch.
 */
export function rollBombCrabChainCSPRNG(
  power: number,
  requestedCount: number
): Array<{ fishType: string; payout: number; awardedMult: number }> {
  const count = Math.max(0, Math.min(4, Math.floor(Number(requestedCount) || 0)));
  if (count === 0 || !FISHING_CANNON_COSTS.has(power)) return [];
  const totalWeight = BOMB_CRAB_CHAIN_POOL.reduce((s, item) => s + item.weight, 0);
  const results: Array<{ fishType: string; payout: number; awardedMult: number }> = [];
  for (let i = 0; i < count; i++) {
    let r = secureRandomFloat() * totalWeight;
    let chosen = 'ZEBRA_FISH';
    for (const item of BOMB_CRAB_CHAIN_POOL) {
      r -= item.weight;
      if (r <= 0) {
        chosen = item.type;
        break;
      }
    }
    const mult = FISHING_SPECIES_MAP[chosen]?.multiplier || 2;
    results.push({ fishType: chosen, awardedMult: mult, payout: Math.floor(power * mult) });
  }
  return results;
}

// ============================================================================
// 4. RSG MINI GAMES (CRASH / COINFLIP / KENO) — Unified 94% RTP CSPRNG
// ============================================================================

export const RSG_TARGET_RTP = 0.94;
export const RSG_BET_STEPS = [
  1000, 2000, 5000, 10000, 25000, 50000, 100000, 250000, 500000, 1000000, 2000000, 5000000, 10000000,
];

export const RSG_CRASH_GROWTH = 0.07;
export const RSG_CRASH_MAX_MULT = 40;
export const CRASH_CLIENT_SEED_PREFIX = 'lionchat-crash-v1:';
const CRASH_HMAC_DENOM = 4503599627370496; // 2^52

export interface CrashProvablyFairSeed {
  serverSeed: string;
  serverSeedHash: string;
  clientSeed: string;
  hmacHex: string;
  u: number;
  crashAt: number;
}

export function computeProvablyFairCrashFromSeed(serverSeed: string, roundId: number): CrashProvablyFairSeed {
  const cleanSeed = String(serverSeed || '').trim();
  const clientSeed = `${CRASH_CLIENT_SEED_PREFIX}${Math.floor(Number(roundId) || 0)}`;
  const serverSeedHash = crypto.createHash('sha256').update(cleanSeed).digest('hex');
  const hmacHex = crypto.createHmac('sha256', cleanSeed).update(clientSeed).digest('hex');
  const top52 = parseInt(hmacHex.slice(0, 13), 16);
  const u = Math.min(0.999999999999, Math.max(0, top52 / CRASH_HMAC_DENOM));
  const raw = Math.floor((RSG_TARGET_RTP / (1 - u)) * 100 + 1e-9) / 100;
  const crashAt = Math.max(1.0, Math.min(RSG_CRASH_MAX_MULT, raw));
  return {
    serverSeed: cleanSeed,
    serverSeedHash,
    clientSeed,
    hmacHex,
    u,
    crashAt,
  };
}

export function generateCrashRoundProvablyFair(roundId: number): CrashProvablyFairSeed {
  const serverSeed = crypto.randomBytes(32).toString('hex');
  return computeProvablyFairCrashFromSeed(serverSeed, roundId);
}

export function rollCrashPointCSPRNG(roundId = Date.now()): number {
  return generateCrashRoundProvablyFair(roundId).crashAt;
}

export const RSG_COINFLIP_MAX_FLIPS = 10;

export function getCoinflipMultiplier(streak: number): number {
  if (streak <= 0) return 1;
  return Math.round(RSG_TARGET_RTP * Math.pow(2, streak) * 100) / 100;
}

export function rollCoinflipSideCSPRNG(): 'heads' | 'tails' {
  return secureRandomInt(2) === 0 ? 'heads' : 'tails';
}

function nChooseK(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  let res = 1;
  const eff = Math.min(k, n - k);
  for (let i = 0; i < eff; i++) {
    res = (res * (n - i)) / (i + 1);
  }
  return res;
}

const KENO_TOTAL_NUMS = 40;
const KENO_DRAW_COUNT = 10;
const KENO_RISK_EXPONENT = [1.85, 2.35, 3.05, 3.9];
const KENO_PAY_CACHE = new Map<string, number[]>();

/**
 * Computes a fair Keno payout table (index = hits 1..picksCount) whose exact
 * hypergeometric expected value equals RSG_TARGET_RTP (94%) for every pick
 * count (1..10) and every risk level (0=LOW, 1=MEDIUM, 2=HIGH, 3=EXTREME).
 */
export function getKenoPaytableRow(picksCount: number, level: number): number[] {
  const p = Math.max(1, Math.min(10, Math.floor(Number(picksCount) || 1)));
  const lvl = Math.max(0, Math.min(3, Math.floor(Number(level) || 0)));
  const key = `${p}:${lvl}`;
  const cached = KENO_PAY_CACHE.get(key);
  if (cached) return cached;

  const denom = nChooseK(KENO_TOTAL_NUMS, KENO_DRAW_COUNT);
  const probs: number[] = [];
  for (let h = 1; h <= p; h++) {
    probs.push((nChooseK(p, h) * nChooseK(KENO_TOTAL_NUMS - p, KENO_DRAW_COUNT - h)) / denom);
  }

  const rawWeights: number[] = [];
  const exp = KENO_RISK_EXPONENT[lvl];
  for (let h = 1; h <= p; h++) {
    if (p === 1) {
      rawWeights.push(1);
    } else if (p === 2) {
      rawWeights.push(h === 2 ? 1 : lvl === 0 ? 0.14 : 0);
    } else if (p <= 4) {
      rawWeights.push(h >= 2 ? Math.pow(h - 1, exp * 0.7) : lvl === 0 ? 0.12 : 0);
    } else if (h <= 2 && lvl >= 2) {
      rawWeights.push(0);
    } else if (h === 1) {
      rawWeights.push(0);
    } else {
      rawWeights.push(Math.pow(h - 1, exp));
    }
  }

  let rawEv = 0;
  for (let i = 0; i < p; i++) rawEv += probs[i] * rawWeights[i];
  const scale = rawEv > 0 ? RSG_TARGET_RTP / rawEv : 0;

  // Hard cap single-hit payout at 200x so extreme outliers stay well within game policy
  const mults = rawWeights.map((w) => {
    const val = Math.round(w * scale * 100) / 100;
    return val > 200 ? 200 : val;
  });

  KENO_PAY_CACHE.set(key, mults);
  return mults;
}

export function drawKenoCSPRNG(
  picks: number[],
  level: number
): {
  pool: number[];
  hits: number;
  multiplier: number;
  paytable: number[];
} {
  const uniquePicks = Array.from(
    new Set(picks.map((n) => Math.floor(Number(n))).filter((n) => n >= 1 && n <= KENO_TOTAL_NUMS))
  ).slice(0, 10);
  const deck = Array.from({ length: KENO_TOTAL_NUMS }, (_, i) => i + 1);
  // Cryptographically strong Fisher-Yates shuffle
  for (let i = deck.length - 1; i > 0; i--) {
    const j = secureRandomInt(i + 1);
    const tmp = deck[i];
    deck[i] = deck[j];
    deck[j] = tmp;
  }
  const pool = deck.slice(0, KENO_DRAW_COUNT);
  const pickSet = new Set(uniquePicks);
  let hits = 0;
  for (const n of pool) {
    if (pickSet.has(n)) hits++;
  }
  const paytable = getKenoPaytableRow(uniquePicks.length || 1, level);
  const multiplier = hits > 0 ? paytable[hits - 1] || 0 : 0;
  return { pool, hits, multiplier, paytable };
}

