import skyThroneCover from '../assets/images/sky_throne_cover_1798505154064.jpg';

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

export interface SkyThroneCell {
  uid: number;
  symbol: SkyThroneSymbolId;
  orbValue?: number;
  orbTier?: OrbTier;
  isNew?: boolean;
  /** Number of rows this cell fell from above (used for smooth gravity tumble animation) */
  dropRows?: number;
  isWinning?: boolean;
  isExploding?: boolean;
  isStruck?: boolean;
  isExiting?: boolean;
}

export interface SkyThroneSymbolDef {
  id: SkyThroneBaseSymbol;
  nameAr: string;
  sprite: string;
  tier: 'high' | 'low';
  /** Payout multipliers of BASE bet for [8-9, 10-11, 12+] matches */
  payouts: [number, number, number];
  weight: number;
  glowColor: string;
}

export const GRID_COLS = 6;
export const GRID_ROWS = 5;
export const GRID_CELLS = GRID_COLS * GRID_ROWS; // 30 cells

export const SKY_THRONE_ASSETS = {
  bg: '/assets/games/sky_throne/bg_temple.jpg',
  guardian: '/assets/games/sky_throne/guardian.png',
  cover: skyThroneCover,
  scatter: '/assets/games/sky_throne/sym_scatter.png',
  frameBoard: '/assets/games/sky_throne/frame_board.webp',
  framePanel: '/assets/games/sky_throne/frame_panel.webp',
  bannerWin: '/assets/games/sky_throne/banner_win.webp',
  archTop: '/assets/games/sky_throne/arch_top.webp',
  orbs: {
    green: '/assets/games/sky_throne/orb_green.png',
    blue: '/assets/games/sky_throne/orb_blue.png',
    purple: '/assets/games/sky_throne/orb_purple.png',
    gold: '/assets/games/sky_throne/orb_gold.png',
  } as Record<OrbTier, string>,
};

/**
 * Exact Pay-Anywhere (Scatter Pays) payout structure matching classic 6x5 cascading slots:
 * 8-9 matching symbols | 10-11 matching symbols | 12-30 matching symbols
 * Values are multipliers of the BASE bet (before Ante +25%).
 */
export const SKY_THRONE_SYMBOLS: SkyThroneSymbolDef[] = [
  {
    id: 'crown',
    nameAr: 'التاج الشمسي',
    sprite: '/assets/games/sky_throne/sym_crown.png',
    tier: 'high',
    payouts: [10, 25, 50],
    weight: 4.4,
    glowColor: '#FDE047',
  },
  {
    id: 'compass',
    nameAr: 'البوصلة الذهبية',
    sprite: '/assets/games/sky_throne/sym_compass.png',
    tier: 'high',
    payouts: [2.5, 10, 25],
    weight: 5.8,
    glowColor: '#38BDF8',
  },
  {
    id: 'ring',
    nameAr: 'خاتم الأسد',
    sprite: '/assets/games/sky_throne/sym_ring.png?v=2',
    tier: 'high',
    payouts: [2, 5, 15],
    weight: 6.8,
    glowColor: '#FB7185',
  },
  {
    id: 'lantern',
    nameAr: 'المصباح الملكي',
    sprite: '/assets/games/sky_throne/sym_lantern.png',
    tier: 'high',
    payouts: [1.5, 2, 12],
    weight: 7.8,
    glowColor: '#FBBF24',
  },
  {
    id: 'ruby',
    nameAr: 'الياقوتة الحمراء',
    sprite: '/assets/games/sky_throne/sym_ruby.png',
    tier: 'low',
    payouts: [1, 1.5, 10],
    weight: 11.2,
    glowColor: '#EF4444',
  },
  {
    id: 'amethyst',
    nameAr: 'الأرجوانية الملكية',
    sprite: '/assets/games/sky_throne/sym_amethyst.png',
    tier: 'low',
    payouts: [0.8, 1.2, 9],
    weight: 12.2,
    glowColor: '#C084FC',
  },
  {
    id: 'amber',
    nameAr: 'العنبر الذهبي',
    sprite: '/assets/games/sky_throne/sym_amber.png',
    tier: 'low',
    payouts: [0.5, 1, 5],
    weight: 13.8,
    glowColor: '#FACC15',
  },
  {
    id: 'emerald',
    nameAr: 'الزمردة الخضراء',
    sprite: '/assets/games/sky_throne/sym_emerald.png',
    tier: 'low',
    payouts: [0.4, 0.9, 4],
    weight: 15.0,
    glowColor: '#34D399',
  },
  {
    id: 'sapphire',
    nameAr: 'الزفير الأزرق',
    sprite: '/assets/games/sky_throne/sym_sapphire.png',
    tier: 'low',
    payouts: [0.25, 0.75, 2],
    weight: 16.5,
    glowColor: '#38BDF8',
  },
];

export const SYMBOL_MAP: Record<SkyThroneBaseSymbol, SkyThroneSymbolDef> = SKY_THRONE_SYMBOLS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<SkyThroneBaseSymbol, SkyThroneSymbolDef>
);

export const SCATTER_PAYOUTS: Record<number, number> = {
  4: 3,
  5: 5,
  6: 100,
};

export const FREE_SPINS_AWARD = 15;
export const FREE_SPINS_RETRIGGER = 5;
export const BUY_FREE_SPINS_MULT = 100;
export const ANTE_BET_FACTOR = 1.25;

export const ORB_VALUES_TABLE: Array<{ value: number; weight: number; tier: OrbTier }> = [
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

export function getOrbTierForValue(val: number): OrbTier {
  if (val >= 250) return 'gold';
  if (val >= 25) return 'purple';
  if (val >= 10) return 'blue';
  return 'green';
}

export function rollOrbValue(isFreeSpins: boolean): { value: number; tier: OrbTier } {
  const pool = isFreeSpins
    ? ORB_VALUES_TABLE.map((o) => ({
        ...o,
        weight: o.value >= 10 ? o.weight * 1.45 : o.weight,
      }))
    : ORB_VALUES_TABLE;
  const total = pool.reduce((sum, item) => sum + item.weight, 0);
  let r = Math.random() * total;
  for (const item of pool) {
    r -= item.weight;
    if (r <= 0) return { value: item.value, tier: item.tier };
  }
  return { value: 2, tier: 'green' };
}

export const BET_STEPS = [4000, 10000, 20000, 40000, 100000, 200000, 400000, 1000000, 2000000, 4000000];
export const DEFAULT_BET = 4000;

export function pickWeightedBaseSymbol(): SkyThroneBaseSymbol {
  const total = SKY_THRONE_SYMBOLS.reduce((sum, s) => sum + s.weight, 0);
  let r = Math.random() * total;
  for (const s of SKY_THRONE_SYMBOLS) {
    r -= s.weight;
    if (r <= 0) return s.id;
  }
  return 'sapphire';
}

export function getPayoutMultiplierForCount(sym: SkyThroneBaseSymbol, count: number): number {
  if (count < 8) return 0;
  const def = SYMBOL_MAP[sym];
  if (count >= 12) return def.payouts[2];
  if (count >= 10) return def.payouts[1];
  return def.payouts[0];
}

export function formatCompactNum(value: number): string {
  const n = Math.floor(Math.max(0, value));
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2).replace(/\.00$/, '')}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2).replace(/\.00$/, '')}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(n % 1000 === 0 ? 0 : 1).replace(/\.0$/, '')}K`;
  return n.toLocaleString('en-US');
}

export function formatExactNum(value: number): string {
  return Math.floor(Math.max(0, value)).toLocaleString('en-US');
}

let uidCounter = 1;
export function nextCellUid(): number {
  uidCounter += 1;
  return uidCounter;
}

/**
 * Generates a fresh 6x5 board (`grid[col][row]`, row 0 = top, row 4 = bottom).
 * Scatters are limited to max 1 per column naturally (like real 6x5 slots).
 */
export function generateFreshBoard(opts: {
  isFreeSpins: boolean;
  anteBet: boolean;
  forceScatters?: number;
}): SkyThroneCell[][] {
  const { isFreeSpins, anteBet, forceScatters } = opts;

  // Choose which columns get scatters
  const scatterCols = new Set<number>();
  if (forceScatters && forceScatters >= 4) {
    const target = Math.min(6, forceScatters);
    const cols = [0, 1, 2, 3, 4, 5];
    while (scatterCols.size < target) {
      const pick = cols[Math.floor(Math.random() * cols.length)];
      scatterCols.add(pick);
    }
  } else {
    // Natural scatter probability (~2x with Ante Bet)
    const perColChance = isFreeSpins
      ? 0.045
      : anteBet
      ? 0.145
      : 0.095;
    for (let c = 0; c < GRID_COLS; c++) {
      if (Math.random() < perColChance) {
        scatterCols.add(c);
      }
    }
    // Cap super rare 6-scatter storms so game stays balanced
    if (!forceScatters && scatterCols.size >= 5 && Math.random() > 0.18) {
      const arr = Array.from(scatterCols);
      scatterCols.delete(arr[arr.length - 1]);
    }
  }

  // Decide how many natural multiplier orbs land initially
  const orbRoll = Math.random();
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
    const c = Math.floor(Math.random() * GRID_COLS);
    const r = Math.floor(Math.random() * GRID_ROWS);
    orbPositions.add(`${c}-${r}`);
  }

  // Slightly cluster one random symbol occasionally so cascades feel juicy & authentic (~34% hit rate feel)
  const boostSymbol: SkyThroneBaseSymbol | null =
    !forceScatters && Math.random() < (isFreeSpins ? 0.48 : 0.38)
      ? pickWeightedBaseSymbol()
      : null;
  const boostChance = boostSymbol ? (isFreeSpins ? 0.25 : 0.22) : 0;

  const grid: SkyThroneCell[][] = [];
  for (let c = 0; c < GRID_COLS; c++) {
    const col: SkyThroneCell[] = [];
    const scatterRow = scatterCols.has(c) ? Math.floor(Math.random() * GRID_ROWS) : -1;
    for (let r = 0; r < GRID_ROWS; r++) {
      if (r === scatterRow) {
        col.push({
          uid: nextCellUid(),
          symbol: 'scatter',
          isNew: true,
          dropRows: GRID_ROWS + 1 + c * 0.4,
        });
        continue;
      }
      if (orbPositions.has(`${c}-${r}`)) {
        const orb = rollOrbValue(isFreeSpins);
        col.push({
          uid: nextCellUid(),
          symbol: 'orb',
          orbValue: orb.value,
          orbTier: orb.tier,
          isNew: true,
          dropRows: GRID_ROWS + 1 + c * 0.4,
        });
        continue;
      }
      const chosen =
        boostSymbol && Math.random() < boostChance
          ? boostSymbol
          : pickWeightedBaseSymbol();
      col.push({
        uid: nextCellUid(),
        symbol: chosen,
        isNew: true,
        dropRows: GRID_ROWS + 1 + c * 0.4,
      });
    }
    grid.push(col);
  }
  return grid;
}

export interface ClusterWin {
  symbol: SkyThroneBaseSymbol;
  count: number;
  multiplier: number;
  amount: number;
  positions: Array<{ col: number; row: number }>;
}

export function evaluateBoardWins(board: SkyThroneCell[][], baseBet: number): ClusterWin[] {
  const buckets = new Map<SkyThroneBaseSymbol, Array<{ col: number; row: number }>>();
  for (let c = 0; c < GRID_COLS; c++) {
    for (let r = 0; r < GRID_ROWS; r++) {
      const cell = board[c]?.[r];
      if (!cell || cell.symbol === 'scatter' || cell.symbol === 'orb') continue;
      const list = buckets.get(cell.symbol) || [];
      list.push({ col: c, row: r });
      buckets.set(cell.symbol, list);
    }
  }
  const wins: ClusterWin[] = [];
  buckets.forEach((positions, symbol) => {
    if (positions.length >= 8) {
      const multiplier = getPayoutMultiplierForCount(symbol, positions.length);
      const amount = Math.floor(baseBet * multiplier);
      if (amount > 0) {
        wins.push({ symbol, count: positions.length, multiplier, amount, positions });
      }
    }
  });
  wins.sort((a, b) => b.amount - a.amount);
  return wins;
}

export function countScattersOnBoard(board: SkyThroneCell[][]): Array<{ col: number; row: number }> {
  const list: Array<{ col: number; row: number }> = [];
  for (let c = 0; c < GRID_COLS; c++) {
    for (let r = 0; r < GRID_ROWS; r++) {
      if (board[c]?.[r]?.symbol === 'scatter') list.push({ col: c, row: r });
    }
  }
  return list;
}

export function getOrbsOnBoard(board: SkyThroneCell[][]): Array<{
  col: number;
  row: number;
  value: number;
  tier: OrbTier;
}> {
  const list: Array<{ col: number; row: number; value: number; tier: OrbTier }> = [];
  for (let c = 0; c < GRID_COLS; c++) {
    for (let r = 0; r < GRID_ROWS; r++) {
      const cell = board[c]?.[r];
      if (cell?.symbol === 'orb' && cell.orbValue) {
        list.push({
          col: c,
          row: r,
          value: cell.orbValue,
          tier: cell.orbTier || getOrbTierForValue(cell.orbValue),
        });
      }
    }
  }
  return list;
}

export function cloneBoard(board: SkyThroneCell[][]): SkyThroneCell[][] {
  return board.map((col) => col.map((cell) => ({ ...cell })));
}
