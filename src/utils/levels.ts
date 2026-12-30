import { User } from '../types.ts';

export const MAX_LEVEL = 300;

export type LevelCrestVariant =
  | 'seed'
  | 'bronze'
  | 'silver'
  | 'gold'
  | 'emerald'
  | 'sapphire'
  | 'amethyst'
  | 'ruby'
  | 'wings'
  | 'crown'
  | 'flame'
  | 'celestial'
  | 'phoenix'
  | 'dragon'
  | 'apex';

export interface LevelTierMeta {
  tierIndex: number;
  tierName: string;
  badgeGradient: string;
  bgGradientCss: string;
  borderColorHex: string;
  accentColorHex: string;
  glowCss: string;
  crestVariant: LevelCrestVariant;
}

export interface LevelProgressInfo {
  level: number;
  xp: number;
  currentLevelMinXp: number;
  nextLevelXp: number | null;
  xpIntoLevel: number;
  xpNeededForNext: number;
  progressPercent: number;
  tierIndex: number;
  tierName: string;
  badgeGradient: string;
  tierMeta: LevelTierMeta;
}

// 300-level progression curve tuned for $1 = 1,000,000 coins economy.
// Noticeably more demanding than the legacy 60-level curve and strictly monotonic up to LV.300.
const LEVEL_ANCHORS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [2, 200_000],
  [3, 550_000],
  [4, 1_100_000],
  [5, 1_800_000],
  [10, 12_000_000],
  [15, 38_000_000],
  [20, 90_000_000],
  [30, 300_000_000],
  [40, 750_000_000],
  [50, 1_750_000_000],
  [60, 4_000_000_000],
  [80, 12_500_000_000],
  [100, 28_000_000_000],
  [120, 54_000_000_000],
  [150, 120_000_000_000],
  [180, 230_000_000_000],
  [200, 340_000_000_000],
  [220, 490_000_000_000],
  [250, 800_000_000_000],
  [280, 1_250_000_000_000],
  [300, 1_650_000_000_000],
];

function roundThreshold(val: number): number {
  if (val <= 0) return 0;
  if (val < 1_000_000) return Math.round(val / 25_000) * 25_000;
  if (val < 10_000_000) return Math.round(val / 100_000) * 100_000;
  if (val < 100_000_000) return Math.round(val / 500_000) * 500_000;
  if (val < 1_000_000_000) return Math.round(val / 2_500_000) * 2_500_000;
  if (val < 20_000_000_000) return Math.round(val / 10_000_000) * 10_000_000;
  if (val < 200_000_000_000) return Math.round(val / 50_000_000) * 50_000_000;
  return Math.round(val / 250_000_000) * 250_000_000;
}

function buildLevelThresholds(): number[] {
  const thresholds = new Array<number>(MAX_LEVEL);
  thresholds[0] = 0;

  for (let a = 0; a < LEVEL_ANCHORS.length - 1; a++) {
    const [lvlStart, xpStart] = LEVEL_ANCHORS[a];
    const [lvlEnd, xpEnd] = LEVEL_ANCHORS[a + 1];
    const span = lvlEnd - lvlStart;

    for (let lvl = lvlStart; lvl <= lvlEnd; lvl++) {
      if (lvl === lvlStart) {
        thresholds[lvl - 1] = xpStart;
      } else if (lvl === lvlEnd) {
        thresholds[lvl - 1] = xpEnd;
      } else {
        const t = (lvl - lvlStart) / span;
        // Slightly convex curve within each segment so consecutive levels gradually steepen
        const eased = 0.85 * t + 0.15 * t * t;
        const raw = xpStart + (xpEnd - xpStart) * eased;
        const rounded = roundThreshold(raw);
        const prev = thresholds[lvl - 2];
        thresholds[lvl - 1] = rounded > prev ? rounded : prev + 50_000;
      }
    }
  }

  // Final monotonic safeguard across all 300 levels
  for (let i = 1; i < thresholds.length; i++) {
    if (thresholds[i] <= thresholds[i - 1]) {
      thresholds[i] = thresholds[i - 1] + 50_000;
    }
  }

  return thresholds;
}

export const LEVEL_THRESHOLDS: number[] = buildLevelThresholds();

export const KEY_MILESTONE_LEVELS: number[] = [
  1, 5, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100,
  110, 120, 130, 140, 150, 160, 170, 180, 190, 200,
  210, 220, 230, 240, 250, 260, 270, 280, 290, 300,
];

export function calculateLevelFromXp(rawXp: number): number {
  const safeXp = Math.max(0, Math.floor(Number(rawXp) || 0));
  let low = 0;
  let high = LEVEL_THRESHOLDS.length - 1;
  let lv = 1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if (safeXp >= LEVEL_THRESHOLDS[mid]) {
      lv = mid + 1;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return lv;
}

interface TierVisualSpec {
  wealthName: string;
  charismaName: string;
  wealthGradient: string;
  charismaGradient: string;
  wealthCss: string;
  charismaCss: string;
  wealthBorderHex: string;
  charismaBorderHex: string;
  wealthAccentHex: string;
  charismaAccentHex: string;
  wealthGlowCss: string;
  charismaGlowCss: string;
  crestVariant: LevelCrestVariant;
}

// 31 progressive 10-level badge tiers:
// Wealth = Sovereign Treasury / Metallic Gold, Emerald, Cobalt, Obsidian tones
// Charisma = Radiant Charm / Rose, Coral, Fuchsia, Orchid, Stardust tones
const TIER_SPECS: ReadonlyArray<TierVisualSpec> = [
  {
    // 0: LV 1–9
    wealthName: 'مسافر برونزي',
    charismaName: 'بريق صاعد',
    wealthGradient: 'from-amber-800 via-amber-700 to-orange-600',
    charismaGradient: 'from-rose-700 via-pink-600 to-rose-500',
    wealthCss: 'linear-gradient(135deg, #78350F 0%, #B45309 55%, #D97706 100%)',
    charismaCss: 'linear-gradient(135deg, #9F1239 0%, #DB2777 60%, #FB7185 100%)',
    wealthBorderHex: '#F59E0B',
    charismaBorderHex: '#FDA4AF',
    wealthAccentHex: '#FDE68A',
    charismaAccentHex: '#FFE4E6',
    wealthGlowCss: '0 2px 6px rgba(180, 83, 9, 0.30)',
    charismaGlowCss: '0 2px 7px rgba(219, 39, 119, 0.32)',
    crestVariant: 'seed',
  },
  {
    // 1: LV 10–19
    wealthName: 'نحاسي مصقول',
    charismaName: 'حضور ناعم',
    wealthGradient: 'from-orange-700 via-amber-600 to-yellow-500',
    charismaGradient: 'from-pink-700 via-rose-500 to-pink-400',
    wealthCss: 'linear-gradient(135deg, #9A3412 0%, #D97706 52%, #F59E0B 100%)',
    charismaCss: 'linear-gradient(135deg, #BE185D 0%, #EC4899 55%, #F9A8D4 100%)',
    wealthBorderHex: '#FBBF24',
    charismaBorderHex: '#F9A8D4',
    wealthAccentHex: '#FEF3C7',
    charismaAccentHex: '#FCE7F3',
    wealthGlowCss: '0 2px 8px rgba(217, 119, 6, 0.35)',
    charismaGlowCss: '0 2px 8px rgba(236, 72, 153, 0.38)',
    crestVariant: 'bronze',
  },
  {
    // 2: LV 20–29
    wealthName: 'فضي متألق',
    charismaName: 'نجم متلألئ',
    wealthGradient: 'from-slate-700 via-slate-500 to-slate-400',
    charismaGradient: 'from-fuchsia-700 via-pink-500 to-rose-400',
    wealthCss: 'linear-gradient(135deg, #334155 0%, #64748B 50%, #94A3B8 100%)',
    charismaCss: 'linear-gradient(135deg, #86198F 0%, #D946EF 52%, #F472B6 100%)',
    wealthBorderHex: '#E2E8F0',
    charismaBorderHex: '#F5D0FE',
    wealthAccentHex: '#F8FAFC',
    charismaAccentHex: '#FDF4FF',
    wealthGlowCss: '0 2px 10px rgba(148, 163, 184, 0.42)',
    charismaGlowCss: '0 2px 10px rgba(217, 70, 239, 0.42)',
    crestVariant: 'silver',
  },
  {
    // 3: LV 30–39
    wealthName: 'ذهبي ملكي',
    charismaName: 'جاذبية لؤلؤية',
    wealthGradient: 'from-amber-700 via-yellow-500 to-amber-400',
    charismaGradient: 'from-purple-700 via-fuchsia-500 to-pink-400',
    wealthCss: 'linear-gradient(135deg, #92400E 0%, #D97706 45%, #FBBF24 100%)',
    charismaCss: 'linear-gradient(135deg, #6B21A8 0%, #C026D3 50%, #F472B6 100%)',
    wealthBorderHex: '#FDE047',
    charismaBorderHex: '#F0ABFC',
    wealthAccentHex: '#FEF08A',
    charismaAccentHex: '#FCE7F3',
    wealthGlowCss: '0 3px 10px rgba(245, 158, 11, 0.45)',
    charismaGlowCss: '0 3px 10px rgba(192, 38, 211, 0.45)',
    crestVariant: 'gold',
  },
  {
    // 4: LV 40–49
    wealthName: 'زمردي نبيل',
    charismaName: 'زهرة اللوتس',
    wealthGradient: 'from-emerald-800 via-emerald-600 to-teal-500',
    charismaGradient: 'from-rose-700 via-pink-500 to-orange-400',
    wealthCss: 'linear-gradient(135deg, #065F46 0%, #059669 55%, #10B981 100%)',
    charismaCss: 'linear-gradient(135deg, #9F1239 0%, #F43F5E 55%, #FB7185 100%)',
    wealthBorderHex: '#6EE7B7',
    charismaBorderHex: '#FECDD3',
    wealthAccentHex: '#A7F3D0',
    charismaAccentHex: '#FFF1F2',
    wealthGlowCss: '0 3px 12px rgba(16, 185, 129, 0.45)',
    charismaGlowCss: '0 3px 12px rgba(244, 63, 94, 0.45)',
    crestVariant: 'emerald',
  },
  {
    // 5: LV 50–59
    wealthName: 'ياقوتي أزرق',
    charismaName: 'أيقونة الأوركيد',
    wealthGradient: 'from-sky-800 via-blue-600 to-cyan-500',
    charismaGradient: 'from-violet-700 via-fuchsia-500 to-pink-400',
    wealthCss: 'linear-gradient(135deg, #075985 0%, #0284C7 50%, #38BDF8 100%)',
    charismaCss: 'linear-gradient(135deg, #5B21B6 0%, #A855F7 52%, #EC4899 100%)',
    wealthBorderHex: '#7DD3FC',
    charismaBorderHex: '#E9D5FF',
    wealthAccentHex: '#BAE6FD',
    charismaAccentHex: '#FDF2F8',
    wealthGlowCss: '0 3px 12px rgba(14, 165, 233, 0.48)',
    charismaGlowCss: '0 3px 12px rgba(168, 85, 247, 0.48)',
    crestVariant: 'sapphire',
  },
  {
    // 6: LV 60–69
    wealthName: 'لازوردي ملكي',
    charismaName: 'توهج أرجواني',
    wealthGradient: 'from-blue-900 via-indigo-700 to-sky-500',
    charismaGradient: 'from-fuchsia-800 via-rose-500 to-pink-400',
    wealthCss: 'linear-gradient(135deg, #1E3A8A 0%, #1D4ED8 52%, #0EA5E9 100%)',
    charismaCss: 'linear-gradient(135deg, #701A75 0%, #D946EF 52%, #FB7185 100%)',
    wealthBorderHex: '#93C5FD',
    charismaBorderHex: '#F9A8D4',
    wealthAccentHex: '#DBEAFE',
    charismaAccentHex: '#FCE7F3',
    wealthGlowCss: '0 3px 13px rgba(37, 99, 235, 0.5)',
    charismaGlowCss: '0 3px 13px rgba(217, 70, 239, 0.5)',
    crestVariant: 'amethyst',
  },
  {
    // 7: LV 70–79
    wealthName: 'ياقوتي قرمزي',
    charismaName: 'لهيب الورد',
    wealthGradient: 'from-amber-800 via-red-700 to-amber-500',
    charismaGradient: 'from-rose-700 via-pink-600 to-fuchsia-400',
    wealthCss: 'linear-gradient(135deg, #78350F 0%, #B91C1C 52%, #D97706 100%)',
    charismaCss: 'linear-gradient(135deg, #881337 0%, #E11D48 52%, #F472B6 100%)',
    wealthBorderHex: '#FCD34D',
    charismaBorderHex: '#FBCFE8',
    wealthAccentHex: '#FEF3C7',
    charismaAccentHex: '#FFF1F2',
    wealthGlowCss: '0 3px 13px rgba(185, 28, 28, 0.5)',
    charismaGlowCss: '0 3px 13px rgba(225, 29, 72, 0.52)',
    crestVariant: 'ruby',
  },
  {
    // 8: LV 80–89
    wealthName: 'فارس ذهبي',
    charismaName: 'أجنحة الأناقة',
    wealthGradient: 'from-amber-800 via-amber-500 to-yellow-400',
    charismaGradient: 'from-fuchsia-700 via-pink-500 to-rose-400',
    wealthCss: 'linear-gradient(135deg, #78350F 0%, #D97706 42%, #FACC15 100%)',
    charismaCss: 'linear-gradient(135deg, #831843 0%, #DB2777 50%, #F472B6 100%)',
    wealthBorderHex: '#FACC15',
    charismaBorderHex: '#F9A8D4',
    wealthAccentHex: '#FEF08A',
    charismaAccentHex: '#FCE7F3',
    wealthGlowCss: '0 4px 14px rgba(250, 204, 21, 0.5)',
    charismaGlowCss: '0 4px 14px rgba(219, 39, 119, 0.52)',
    crestVariant: 'wings',
  },
  {
    // 9: LV 90–99
    wealthName: 'بلاتيني أميري',
    charismaName: 'ساحر القصر',
    wealthGradient: 'from-cyan-800 via-teal-600 to-emerald-400',
    charismaGradient: 'from-purple-800 via-fuchsia-600 to-rose-400',
    wealthCss: 'linear-gradient(135deg, #164E63 0%, #0D9488 50%, #34D399 100%)',
    charismaCss: 'linear-gradient(135deg, #4C1D95 0%, #C026D3 52%, #FB7185 100%)',
    wealthBorderHex: '#5EEAD4',
    charismaBorderHex: '#F0ABFC',
    wealthAccentHex: '#CCFBF1',
    charismaAccentHex: '#FDF4FF',
    wealthGlowCss: '0 4px 14px rgba(45, 212, 191, 0.5)',
    charismaGlowCss: '0 4px 14px rgba(192, 38, 211, 0.52)',
    crestVariant: 'crown',
  },
  {
    // 10: LV 100–109
    wealthName: 'ماسي ملكي I',
    charismaName: 'نجم المئوية I',
    wealthGradient: 'from-sky-700 via-blue-700 to-amber-500',
    charismaGradient: 'from-rose-800 via-pink-600 to-purple-500',
    wealthCss: 'linear-gradient(135deg, #0369A1 0%, #1E40AF 52%, #F59E0B 100%)',
    charismaCss: 'linear-gradient(135deg, #881337 0%, #EC4899 52%, #A855F7 100%)',
    wealthBorderHex: '#93C5FD',
    charismaBorderHex: '#F9A8D4',
    wealthAccentHex: '#FEF08A',
    charismaAccentHex: '#FCE7F3',
    wealthGlowCss: '0 4px 15px rgba(30, 64, 175, 0.55)',
    charismaGlowCss: '0 4px 15px rgba(236, 72, 153, 0.55)',
    crestVariant: 'crown',
  },
  {
    // 11: LV 110–119
    wealthName: 'ماسي سماوي II',
    charismaName: 'لؤلؤة الورد II',
    wealthGradient: 'from-emerald-900 via-cyan-700 to-sky-500',
    charismaGradient: 'from-pink-800 via-rose-500 to-amber-300',
    wealthCss: 'linear-gradient(135deg, #064E3B 0%, #0891B2 52%, #38BDF8 100%)',
    charismaCss: 'linear-gradient(135deg, #831843 0%, #F43F5E 55%, #FDA4AF 100%)',
    wealthBorderHex: '#34D399',
    charismaBorderHex: '#FECDD3',
    wealthAccentHex: '#A7F3D0',
    charismaAccentHex: '#FFF1F2',
    wealthGlowCss: '0 4px 15px rgba(8, 145, 178, 0.55)',
    charismaGlowCss: '0 4px 15px rgba(244, 63, 94, 0.55)',
    crestVariant: 'wings',
  },
  {
    // 12: LV 120–129
    wealthName: 'سفير الذهب',
    charismaName: 'ساحرة الغروب',
    wealthGradient: 'from-amber-900 via-amber-600 to-yellow-400',
    charismaGradient: 'from-fuchsia-800 via-rose-500 to-orange-400',
    wealthCss: 'linear-gradient(135deg, #451A03 0%, #B45309 50%, #FBBF24 100%)',
    charismaCss: 'linear-gradient(135deg, #701A75 0%, #EC4899 52%, #FB923C 100%)',
    wealthBorderHex: '#FDE047',
    charismaBorderHex: '#FDBA74',
    wealthAccentHex: '#FEF3C7',
    charismaAccentHex: '#FCE7F3',
    wealthGlowCss: '0 4px 15px rgba(217, 119, 6, 0.55)',
    charismaGlowCss: '0 4px 15px rgba(236, 72, 153, 0.55)',
    crestVariant: 'flame',
  },
  {
    // 13: LV 130–139
    wealthName: 'أمير الأوبسيديان',
    charismaName: 'ظل المخمل',
    wealthGradient: 'from-zinc-900 via-slate-700 to-amber-500',
    charismaGradient: 'from-purple-950 via-fuchsia-700 to-pink-400',
    wealthCss: 'linear-gradient(135deg, #18181B 0%, #334155 55%, #D97706 100%)',
    charismaCss: 'linear-gradient(135deg, #3B0764 0%, #A21CAF 55%, #F472B6 100%)',
    wealthBorderHex: '#FBBF24',
    charismaBorderHex: '#F0ABFC',
    wealthAccentHex: '#FDE047',
    charismaAccentHex: '#FDF4FF',
    wealthGlowCss: '0 4px 16px rgba(217, 119, 6, 0.55)',
    charismaGlowCss: '0 4px 16px rgba(192, 38, 211, 0.58)',
    crestVariant: 'sapphire',
  },
  {
    // 14: LV 140–149
    wealthName: 'كونت الكريستال',
    charismaName: 'وهج السماء',
    wealthGradient: 'from-blue-900 via-cyan-600 to-teal-400',
    charismaGradient: 'from-indigo-800 via-purple-600 to-pink-400',
    wealthCss: 'linear-gradient(135deg, #1E3A8A 0%, #0284C7 55%, #2DD4BF 100%)',
    charismaCss: 'linear-gradient(135deg, #312E81 0%, #9333EA 55%, #F472B6 100%)',
    wealthBorderHex: '#67E8F9',
    charismaBorderHex: '#E9D5FF',
    wealthAccentHex: '#ECFEFF',
    charismaAccentHex: '#FCE7F3',
    wealthGlowCss: '0 4px 16px rgba(6, 182, 212, 0.58)',
    charismaGlowCss: '0 4px 16px rgba(147, 51, 234, 0.58)',
    crestVariant: 'celestial',
  },
  {
    // 15: LV 150–159
    wealthName: 'دوق التاج الذهبي',
    charismaName: 'أسطورة الكاريزما',
    wealthGradient: 'from-amber-950 via-amber-600 to-yellow-300',
    charismaGradient: 'from-rose-900 via-pink-600 to-fuchsia-400',
    wealthCss: 'linear-gradient(135deg, #451A03 0%, #D97706 45%, #FDE047 100%)',
    charismaCss: 'linear-gradient(135deg, #881337 0%, #DB2777 52%, #E879F9 100%)',
    wealthBorderHex: '#FDE047',
    charismaBorderHex: '#F5D0FE',
    wealthAccentHex: '#FEF9C3',
    charismaAccentHex: '#FDF4FF',
    wealthGlowCss: '0 4px 16px rgba(234, 179, 8, 0.62)',
    charismaGlowCss: '0 4px 16px rgba(219, 39, 119, 0.62)',
    crestVariant: 'crown',
  },
  {
    // 16: LV 160–169
    wealthName: 'ماركيز الشفق',
    charismaName: 'بريق الأورورا',
    wealthGradient: 'from-teal-900 via-emerald-600 to-amber-400',
    charismaGradient: 'from-fuchsia-900 via-pink-500 to-violet-400',
    wealthCss: 'linear-gradient(135deg, #134E4A 0%, #059669 52%, #F59E0B 100%)',
    charismaCss: 'linear-gradient(135deg, #701A75 0%, #EC4899 52%, #A78BFA 100%)',
    wealthBorderHex: '#A7F3D0',
    charismaBorderHex: '#FBCFE8',
    wealthAccentHex: '#FDE047',
    charismaAccentHex: '#FFF1F2',
    wealthGlowCss: '0 4px 16px rgba(16, 185, 129, 0.6)',
    charismaGlowCss: '0 4px 16px rgba(236, 72, 153, 0.6)',
    crestVariant: 'celestial',
  },
  {
    // 17: LV 170–179
    wealthName: 'حارس النجم القطبي',
    charismaName: 'سحر المجرة',
    wealthGradient: 'from-slate-900 via-blue-700 to-cyan-400',
    charismaGradient: 'from-purple-950 via-fuchsia-600 to-rose-400',
    wealthCss: 'linear-gradient(135deg, #0F172A 0%, #1D4ED8 52%, #22D3EE 100%)',
    charismaCss: 'linear-gradient(135deg, #3B0764 0%, #C026D3 52%, #FB7185 100%)',
    wealthBorderHex: '#60A5FA',
    charismaBorderHex: '#F0ABFC',
    wealthAccentHex: '#DBEAFE',
    charismaAccentHex: '#FFE4E6',
    wealthGlowCss: '0 4px 18px rgba(59, 130, 246, 0.62)',
    charismaGlowCss: '0 4px 18px rgba(192, 38, 211, 0.62)',
    crestVariant: 'wings',
  },
  {
    // 18: LV 180–189
    wealthName: 'عميد العنقاء',
    charismaName: 'طائر الفينيق',
    wealthGradient: 'from-amber-950 via-red-700 to-yellow-400',
    charismaGradient: 'from-rose-900 via-pink-600 to-rose-300',
    wealthCss: 'linear-gradient(135deg, #451A03 0%, #DC2626 52%, #FACC15 100%)',
    charismaCss: 'linear-gradient(135deg, #881337 0%, #E11D48 52%, #FDA4AF 100%)',
    wealthBorderHex: '#FBBF24',
    charismaBorderHex: '#FECDD3',
    wealthAccentHex: '#FEF08A',
    charismaAccentHex: '#FFF1F2',
    wealthGlowCss: '0 4px 18px rgba(220, 38, 38, 0.62)',
    charismaGlowCss: '0 4px 18px rgba(225, 29, 72, 0.62)',
    crestVariant: 'phoenix',
  },
  {
    // 19: LV 190–199
    wealthName: 'نجم السديم',
    charismaName: 'فجر الكواكب',
    wealthGradient: 'from-slate-950 via-cyan-700 to-emerald-400',
    charismaGradient: 'from-fuchsia-950 via-purple-600 to-pink-400',
    wealthCss: 'linear-gradient(135deg, #090D16 0%, #0E7490 52%, #10B981 100%)',
    charismaCss: 'linear-gradient(135deg, #4A044E 0%, #9333EA 52%, #F472B6 100%)',
    wealthBorderHex: '#5EEAD4',
    charismaBorderHex: '#F9A8D4',
    wealthAccentHex: '#A7F3D0',
    charismaAccentHex: '#FDF4FF',
    wealthGlowCss: '0 5px 18px rgba(14, 116, 144, 0.65)',
    charismaGlowCss: '0 5px 18px rgba(147, 51, 234, 0.65)',
    crestVariant: 'celestial',
  },
  {
    // 20: LV 200–209
    wealthName: 'إمبراطور المئتين',
    charismaName: 'ملهم المئتين',
    wealthGradient: 'from-zinc-950 via-amber-600 to-yellow-300',
    charismaGradient: 'from-rose-950 via-fuchsia-600 to-pink-300',
    wealthCss: 'linear-gradient(135deg, #18181B 0%, #B45309 45%, #FDE047 100%)',
    charismaCss: 'linear-gradient(135deg, #500724 0%, #D946EF 50%, #F9A8D4 100%)',
    wealthBorderHex: '#FDE047',
    charismaBorderHex: '#F5D0FE',
    wealthAccentHex: '#FFFFFF',
    charismaAccentHex: '#FDF2F8',
    wealthGlowCss: '0 5px 20px rgba(250, 204, 21, 0.68)',
    charismaGlowCss: '0 5px 20px rgba(217, 70, 239, 0.68)',
    crestVariant: 'dragon',
  },
  {
    // 21: LV 210–219
    wealthName: 'سيد الزمرد السماوي',
    charismaName: 'نور الياقوت الوردي',
    wealthGradient: 'from-emerald-950 via-emerald-600 to-amber-300',
    charismaGradient: 'from-pink-950 via-rose-500 to-fuchsia-300',
    wealthCss: 'linear-gradient(135deg, #022C22 0%, #059669 52%, #FDE047 100%)',
    charismaCss: 'linear-gradient(135deg, #500724 0%, #F43F5E 52%, #F0ABFC 100%)',
    wealthBorderHex: '#6EE7B7',
    charismaBorderHex: '#FBCFE8',
    wealthAccentHex: '#FEF08A',
    charismaAccentHex: '#FFF1F2',
    wealthGlowCss: '0 5px 20px rgba(16, 185, 129, 0.66)',
    charismaGlowCss: '0 5px 20px rgba(244, 63, 94, 0.66)',
    crestVariant: 'dragon',
  },
  {
    // 22: LV 220–229
    wealthName: 'عملاق اللازورد',
    charismaName: 'ملاك الزنبق',
    wealthGradient: 'from-blue-950 via-blue-600 to-amber-300',
    charismaGradient: 'from-violet-950 via-purple-500 to-pink-300',
    wealthCss: 'linear-gradient(135deg, #0B193C 0%, #2563EB 52%, #FACC15 100%)',
    charismaCss: 'linear-gradient(135deg, #2E1065 0%, #A855F7 52%, #F472B6 100%)',
    wealthBorderHex: '#93C5FD',
    charismaBorderHex: '#E9D5FF',
    wealthAccentHex: '#FEF08A',
    charismaAccentHex: '#FCE7F3',
    wealthGlowCss: '0 5px 20px rgba(37, 99, 235, 0.66)',
    charismaGlowCss: '0 5px 20px rgba(168, 85, 247, 0.66)',
    crestVariant: 'wings',
  },
  {
    // 23: LV 230–239
    wealthName: 'تاج الذهب الأسود',
    charismaName: 'ساحر القمر الوردي',
    wealthGradient: 'from-neutral-950 via-amber-700 to-yellow-300',
    charismaGradient: 'from-fuchsia-950 via-rose-600 to-pink-300',
    wealthCss: 'linear-gradient(135deg, #09090B 0%, #92400E 52%, #FDE047 100%)',
    charismaCss: 'linear-gradient(135deg, #500724 0%, #BE185D 52%, #F9A8D4 100%)',
    wealthBorderHex: '#FACC15',
    charismaBorderHex: '#F9A8D4',
    wealthAccentHex: '#FEF08A',
    charismaAccentHex: '#FFF1F2',
    wealthGlowCss: '0 5px 20px rgba(217, 119, 6, 0.68)',
    charismaGlowCss: '0 5px 20px rgba(190, 24, 93, 0.68)',
    crestVariant: 'crown',
  },
  {
    // 24: LV 240–249
    wealthName: 'فخر التنين القرمزي',
    charismaName: 'قلب التنين',
    wealthGradient: 'from-red-950 via-red-700 to-amber-400',
    charismaGradient: 'from-rose-950 via-pink-600 to-fuchsia-400',
    wealthCss: 'linear-gradient(135deg, #450A0A 0%, #B91C1C 50%, #F59E0B 100%)',
    charismaCss: 'linear-gradient(135deg, #4C0519 0%, #EC4899 50%, #E879F9 100%)',
    wealthBorderHex: '#FCD34D',
    charismaBorderHex: '#F5D0FE',
    wealthAccentHex: '#FEF08A',
    charismaAccentHex: '#FDF4FF',
    wealthGlowCss: '0 5px 20px rgba(220, 38, 38, 0.7)',
    charismaGlowCss: '0 5px 20px rgba(236, 72, 153, 0.7)',
    crestVariant: 'flame',
  },
  {
    // 25: LV 250–259
    wealthName: 'أسطورة البلاتين الفضي',
    charismaName: 'مرآة الكواكب',
    wealthGradient: 'from-slate-900 via-sky-600 to-yellow-200',
    charismaGradient: 'from-purple-950 via-fuchsia-600 to-rose-300',
    wealthCss: 'linear-gradient(135deg, #090D16 0%, #0284C7 50%, #FEF08A 100%)',
    charismaCss: 'linear-gradient(135deg, #2E1065 0%, #D946EF 50%, #FDA4AF 100%)',
    wealthBorderHex: '#E0F2FE',
    charismaBorderHex: '#FBCFE8',
    wealthAccentHex: '#FEF9C3',
    charismaAccentHex: '#FFF1F2',
    wealthGlowCss: '0 5px 22px rgba(56, 189, 248, 0.72)',
    charismaGlowCss: '0 5px 22px rgba(217, 70, 239, 0.72)',
    crestVariant: 'phoenix',
  },
  {
    // 26: LV 260–269
    wealthName: 'شهاب الشمس الملكي',
    charismaName: 'توهج الشفق الأعظم',
    wealthGradient: 'from-amber-950 via-orange-500 to-yellow-200',
    charismaGradient: 'from-rose-900 via-fuchsia-500 to-pink-200',
    wealthCss: 'linear-gradient(135deg, #451A03 0%, #EA580C 48%, #FEF08A 100%)',
    charismaCss: 'linear-gradient(135deg, #831843 0%, #EC4899 50%, #FBCFE8 100%)',
    wealthBorderHex: '#FDE047',
    charismaBorderHex: '#F9A8D4',
    wealthAccentHex: '#FFFFFF',
    charismaAccentHex: '#FDF2F8',
    wealthGlowCss: '0 6px 22px rgba(245, 158, 11, 0.75)',
    charismaGlowCss: '0 6px 22px rgba(236, 72, 153, 0.75)',
    crestVariant: 'celestial',
  },
  {
    // 27: LV 270–279
    wealthName: 'سيد المجرات الأعلى',
    charismaName: 'نجمة المجرات',
    wealthGradient: 'from-indigo-950 via-cyan-600 to-amber-300',
    charismaGradient: 'from-violet-950 via-fuchsia-500 to-rose-300',
    wealthCss: 'linear-gradient(135deg, #090A1F 0%, #0891B2 48%, #FDE047 100%)',
    charismaCss: 'linear-gradient(135deg, #2E1065 0%, #C026D3 48%, #FDA4AF 100%)',
    wealthBorderHex: '#67E8F9',
    charismaBorderHex: '#F0ABFC',
    wealthAccentHex: '#FEF08A',
    charismaAccentHex: '#FFF1F2',
    wealthGlowCss: '0 6px 22px rgba(34, 211, 238, 0.75)',
    charismaGlowCss: '0 6px 22px rgba(192, 38, 211, 0.75)',
    crestVariant: 'dragon',
  },
  {
    // 28: LV 280–289
    wealthName: 'حامل ختم العرش',
    charismaName: 'سلطان القلوب',
    wealthGradient: 'from-neutral-950 via-amber-700 to-cyan-300',
    charismaGradient: 'from-neutral-950 via-rose-600 to-pink-300',
    wealthCss: 'linear-gradient(135deg, #0A070A 0%, #B45309 46%, #FDE047 100%)',
    charismaCss: 'linear-gradient(135deg, #1F0714 0%, #E11D48 46%, #F472B6 100%)',
    wealthBorderHex: '#FACC15',
    charismaBorderHex: '#F9A8D4',
    wealthAccentHex: '#FEF9C3',
    charismaAccentHex: '#FFE4E6',
    wealthGlowCss: '0 6px 24px rgba(217, 119, 6, 0.78)',
    charismaGlowCss: '0 6px 24px rgba(225, 29, 72, 0.78)',
    crestVariant: 'phoenix',
  },
  {
    // 29: LV 290–299
    wealthName: 'نخبة المجد السرمدي',
    charismaName: 'روح الخلود',
    wealthGradient: 'from-slate-950 via-amber-500 to-cyan-300',
    charismaGradient: 'from-slate-950 via-fuchsia-500 to-pink-300',
    wealthCss: 'linear-gradient(135deg, #09090B 0%, #D97706 42%, #22D3EE 76%, #FEF08A 100%)',
    charismaCss: 'linear-gradient(135deg, #1E051D 0%, #C026D3 45%, #F43F5E 75%, #FBCFE8 100%)',
    wealthBorderHex: '#FDE047',
    charismaBorderHex: '#F5D0FE',
    wealthAccentHex: '#A5F3FC',
    charismaAccentHex: '#FFF1F2',
    wealthGlowCss: '0 6px 26px rgba(250, 204, 21, 0.82)',
    charismaGlowCss: '0 6px 26px rgba(236, 72, 153, 0.82)',
    crestVariant: 'dragon',
  },
  {
    // 30: LV 300 (Supreme Pinnacle)
    wealthName: 'الإمبراطور الأعظم',
    charismaName: 'معجزة الكاريزما',
    wealthGradient: 'from-amber-400 via-emerald-500 to-cyan-400',
    charismaGradient: 'from-fuchsia-500 via-rose-500 to-pink-300',
    wealthCss: 'linear-gradient(135deg, #1E1308 0%, #D97706 30%, #059669 62%, #06B6D4 86%, #FEF08A 100%)',
    charismaCss: 'linear-gradient(135deg, #2A081E 0%, #DB2777 32%, #A855F7 62%, #FB7185 86%, #FDF2F8 100%)',
    wealthBorderHex: '#FEF08A',
    charismaBorderHex: '#FBCFE8',
    wealthAccentHex: '#FFFFFF',
    charismaAccentHex: '#FFF1F2',
    wealthGlowCss: '0 0 22px rgba(253, 224, 71, 0.88)',
    charismaGlowCss: '0 0 22px rgba(244, 114, 182, 0.88)',
    crestVariant: 'apex',
  },
];

export function getLevelTierMeta(level: number, kind: 'wealth' | 'charisma'): LevelTierMeta {
  const clamped = Math.max(1, Math.min(MAX_LEVEL, Math.floor(Number(level) || 1)));
  // Every 10 levels upgrades to a better badge tier (1–9 -> 0, 10–19 -> 1, ..., 290–299 -> 29, 300 -> 30)
  const tierIndex = Math.min(TIER_SPECS.length - 1, Math.floor(clamped / 10));
  const spec = TIER_SPECS[tierIndex];
  const isWealth = kind === 'wealth';

  return {
    tierIndex,
    tierName: isWealth ? spec.wealthName : spec.charismaName,
    badgeGradient: isWealth ? spec.wealthGradient : spec.charismaGradient,
    bgGradientCss: isWealth ? spec.wealthCss : spec.charismaCss,
    borderColorHex: isWealth ? spec.wealthBorderHex : spec.charismaBorderHex,
    accentColorHex: isWealth ? spec.wealthAccentHex : spec.charismaAccentHex,
    glowCss: isWealth ? spec.wealthGlowCss : spec.charismaGlowCss,
    crestVariant: spec.crestVariant,
  };
}

export function getLevelProgress(rawXp: number, kind: 'wealth' | 'charisma'): LevelProgressInfo {
  const safeXp = Math.max(0, Math.floor(Number(rawXp) || 0));
  const level = calculateLevelFromXp(safeXp);
  const currentLevelMinXp = LEVEL_THRESHOLDS[level - 1] ?? 0;
  const nextLevelXp = level < LEVEL_THRESHOLDS.length ? LEVEL_THRESHOLDS[level] : null;
  const xpIntoLevel = safeXp - currentLevelMinXp;
  const xpNeededForNext = nextLevelXp !== null ? Math.max(0, nextLevelXp - safeXp) : 0;
  const span = nextLevelXp !== null ? Math.max(1, nextLevelXp - currentLevelMinXp) : 1;
  const progressPercent =
    nextLevelXp !== null
      ? Math.min(100, Math.max(0, Math.round((xpIntoLevel / span) * 100)))
      : 100;
  const tierMeta = getLevelTierMeta(level, kind);

  return {
    level,
    xp: safeXp,
    currentLevelMinXp,
    nextLevelXp,
    xpIntoLevel,
    xpNeededForNext,
    progressPercent,
    tierIndex: tierMeta.tierIndex,
    tierName: tierMeta.tierName,
    badgeGradient: tierMeta.badgeGradient,
    tierMeta,
  };
}

export function getUserWealthInfo(user?: Partial<User> | null): LevelProgressInfo {
  const xp =
    typeof user?.wealthXp === 'number' && !isNaN(user.wealthXp)
      ? Math.max(0, Math.floor(user.wealthXp))
      : 0;
  return getLevelProgress(xp, 'wealth');
}

export function getUserCharismaInfo(user?: Partial<User> | null): LevelProgressInfo {
  const fallback =
    typeof user?.diamonds === 'number' && !isNaN(user.diamonds)
      ? Math.max(0, Math.floor(user.diamonds))
      : 0;
  const xp =
    typeof user?.charismaXp === 'number' && !isNaN(user.charismaXp)
      ? Math.max(0, Math.floor(user.charismaXp))
      : fallback;
  return getLevelProgress(xp, 'charisma');
}
