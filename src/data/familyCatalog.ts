export const FAMILY_CREATE_COST = 5_000_000;

export interface FamilyPalaceTier {
  level: number;
  title: string;
  minSupportCoins: number;
  maxMembers: number;
  treasuryCashbackPct: number;
  accentFrom: string;
  accentTo: string;
  perks: string[];
}

export const FAMILY_PALACE_TIERS: FamilyPalaceTier[] = [
  {
    level: 1,
    title: 'قصر التأسيس',
    minSupportCoins: 0,
    maxMembers: 40,
    treasuryCashbackPct: 3,
    accentFrom: '#7C3AED',
    accentTo: '#5B21B6',
    perks: [
      'معرف عائلة رسمي (ID) قابل للبحث والانضمام من أي مستخدم',
      'سعة استيعاب حتى 40 عضواً داخل القصر',
      'استرداد 3% من دعم العائلة في خزينة القصر لتوزيعه أو سحبه',
    ],
  },
  {
    level: 2,
    title: 'قصر الفرسان',
    minSupportCoins: 5_000_000,
    maxMembers: 80,
    treasuryCashbackPct: 5,
    accentFrom: '#2563EB',
    accentTo: '#4338CA',
    perks: [
      'توسعة سعة العائلة إلى 80 عضواً',
      'ارتفاع عائد خزينة الدعم إلى 5% كوينز',
      'فتح هدايا الدعم الفردية لأعضاء العائلة',
    ],
  },
  {
    level: 3,
    title: 'قصر الأمراء',
    minSupportCoins: 20_000_000,
    maxMembers: 150,
    treasuryCashbackPct: 7,
    accentFrom: '#D97706',
    accentTo: '#B45309',
    perks: [
      'توسعة سعة العائلة إلى 150 عضواً',
      'ارتفاع عائد خزينة الدعم إلى 7% كوينز',
      'شارة القصر المميزة في ملفات الأعضاء ونتائج البحث',
    ],
  },
  {
    level: 4,
    title: 'قصر الأساطير',
    minSupportCoins: 60_000_000,
    maxMembers: 250,
    treasuryCashbackPct: 9,
    accentFrom: '#DB2777',
    accentTo: '#7C3AED',
    perks: [
      'توسعة سعة العائلة إلى 250 عضواً',
      'ارتفاع عائد خزينة الدعم إلى 9% كوينز',
      'تفعيل مكافآت الداعمين الفاخرة من الإطارات والدخوليات',
    ],
  },
  {
    level: 5,
    title: 'القصر الإمبراطوري',
    minSupportCoins: 150_000_000,
    maxMembers: 400,
    treasuryCashbackPct: 12,
    accentFrom: '#F59E0B',
    accentTo: '#7C2D12',
    perks: [
      'سعة ملكية كبرى تصل إلى 400 عضو',
      'أعلى عائد لخزينة الدعم بنسبة 12% كوينز',
      'أولوية الصدارة في قائمة القصور الحقيقية بالتطبيق',
    ],
  },
];

export interface FamilySupportMilestone {
  id: string;
  order: number;
  requiredSupportCoins: number;
  title: string;
  subtitle: string;
  rewardCoins: number;
  frameId?: string;
  entranceId?: string;
  rewardSummary: string;
}

export const FAMILY_SUPPORT_MILESTONES: FamilySupportMilestone[] = [
  {
    id: 'fam_gift_1',
    order: 1,
    requiredSupportCoins: 250_000,
    title: 'هدية بداية الدعم',
    subtitle: 'ادعم بـ 250,000 كوينز داخل غرفة مؤسس العائلة',
    rewardCoins: 25_000,
    rewardSummary: '25,000 كوينز فورية',
  },
  {
    id: 'fam_gift_2',
    order: 2,
    requiredSupportCoins: 1_500_000,
    title: 'وسام داعم القصر',
    subtitle: 'ادعم بـ 1,500,000 كوينز داخل غرفة مؤسس العائلة',
    rewardCoins: 150_000,
    frameId: 'svga_violet_scroll',
    rewardSummary: '150,000 كوينز + إطار أجنحة النور الذهبية',
  },
  {
    id: 'fam_gift_3',
    order: 3,
    requiredSupportCoins: 5_000_000,
    title: 'كنز النخبة الملكي',
    subtitle: 'ادعم بـ 5,000,000 كوينز داخل غرفة مؤسس العائلة',
    rewardCoins: 550_000,
    frameId: 'svga_couple_crown',
    rewardSummary: '550,000 كوينز + إطار تاج القلوب الملكي',
  },
  {
    id: 'fam_gift_4',
    order: 4,
    requiredSupportCoins: 20_000_000,
    title: 'موكب القصر الإمبراطوري',
    subtitle: 'ادعم بـ 20,000,000 كوينز داخل غرفة مؤسس العائلة',
    rewardCoins: 2_500_000,
    entranceId: 'rocket_ent_carriage',
    rewardSummary: '2,500,000 كوينز + دخولية عربة القصر الملكية',
  },
];

export function getFamilyPalaceTier(supportCoins: number): FamilyPalaceTier {
  const safeSupport = Math.max(0, Number(supportCoins) || 0);
  let matched = FAMILY_PALACE_TIERS[0];
  for (const tier of FAMILY_PALACE_TIERS) {
    if (safeSupport >= tier.minSupportCoins) {
      matched = tier;
    }
  }
  return matched;
}

export function getNextFamilyPalaceTier(supportCoins: number): FamilyPalaceTier | null {
  const current = getFamilyPalaceTier(supportCoins);
  return FAMILY_PALACE_TIERS.find((t) => t.level === current.level + 1) || null;
}
